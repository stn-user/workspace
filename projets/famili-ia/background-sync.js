import { readFileContent } from "./local-files.js";
import { addDocument, getCurrentUser, getDocuments } from "./state.js";
import { createContentProvenance } from "./content-index.js";

function localExtractionMethod(filename) {
  const extension = filename.split(".").pop().toLowerCase();
  return extension === "pdf" ? "local-pdf" : ["doc", "docx"].includes(extension) ? "local-word" : "local-text";
}

async function localFileContentHash(file) {
  if (!globalThis.crypto?.subtle?.digest || typeof file.arrayBuffer !== "function") {
    throw new Error("Le calcul d’empreinte SHA-256 est indisponible dans ce contexte.");
  }
  const digest = await globalThis.crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return `sha256:${Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("")}`;
}

function localDocumentHashes(documents) {
  return new Set(documents
    .filter(document => document.isLocal === true)
    .flatMap(document => [document.sourceContentHash, document.photoMetadata?.contentHash])
    .filter(hash => typeof hash === "string" && /^sha256:[a-f0-9]{64}$/i.test(hash))
    .map(hash => hash.toLowerCase()));
}

// Photo locale déjà indexée pour cette empreinte : sert à rattacher de nouveau sa copie à la session.
function indexedPhotoDocument(documents, hash) {
  return documents.find(document => document.isLocal === true && document.photoMetadata
    && [document.sourceContentHash, document.photoMetadata?.contentHash]
      .some(candidate => typeof candidate === "string" && candidate.toLowerCase() === hash)) ?? null;
}

export class BackgroundSyncWorker {
  constructor(files, onProgress, {
    initialOutcomes = [],
    fileIndexes = [],
    onDocument = null,
    onSourceFile = null,
    readFileContentFn = readFileContent,
    addDocumentFn = addDocument,
    getDocumentsFn = getDocuments,
    createContentProvenanceFn = createContentProvenance
  } = {}) {
    if (!Array.isArray(files)) throw new TypeError("L’import doit partir d’une sélection explicite de fichiers.");
    this.files = files.map((file, index) => ({
      file,
      order: fileIndexes[index] ?? initialOutcomes.length + index
    }));
    this.onProgress = onProgress;
    this.onDocument = onDocument;
    this.onSourceFile = onSourceFile;
    this.initialOutcomes = initialOutcomes;
    this.readFileContent = readFileContentFn;
    this.addDocument = addDocumentFn;
    this.getDocuments = getDocumentsFn;
    this.createContentProvenance = createContentProvenanceFn;
    this.isRunning = false;
    this.isPaused = false;
  }

  async start() {
    if (this.isRunning) return;
    this.isRunning = true;
    console.log("Démarrage de l’import local explicitement sélectionné.");

    try {
      return await this.indexSelectedFiles();
    } catch (error) {
      console.error("Erreur critique durant l’import local :", error);
      this.onProgress?.({
        status: "error",
        message: error instanceof Error ? error.message : "Erreur inattendue pendant l’indexation."
      });
      throw error;
    } finally {
      this.isRunning = false;
    }
  }

  async indexSelectedFiles() {
    const batches = this.partitionFiles(this.files, 5);
    const totalFiles = this.files.length + this.initialOutcomes.length;
    const outcomes = this.initialOutcomes.map(outcome => ({ ...outcome }));
    let processed = outcomes.length;
    let imported = 0;
    let ignored = outcomes.filter(outcome => outcome.status === "ignored").length;
    let failed = 0;
    let metadataWarnings = 0;
    let thumbnailWarnings = 0;
    const indexedHashes = localDocumentHashes(this.getDocuments());

    this.onProgress?.({
      status: "indexing",
      progress: totalFiles ? Math.round((processed / totalFiles) * 100) : 100,
      processed,
      imported,
      ignored,
      failed,
      metadataWarnings,
      thumbnailWarnings,
      total: totalFiles,
      outcomes: [...outcomes]
    });

    for (const batch of batches) {
      if (!this.isRunning) break;
      while (this.isPaused && this.isRunning) {
        await new Promise(resolve => setTimeout(resolve, 1000));
      }

      const groups = new Map();
      for (const entry of batch) {
        if (!this.isRunning) break;
        try {
          const hash = await localFileContentHash(entry.file);
          if (!groups.has(hash)) groups.set(hash, []);
          groups.get(hash).push({ ...entry, hash });
        } catch (error) {
          failed += 1;
          processed += 1;
          outcomes.push({
            order: entry.order,
            name: entry.file.name || "Fichier sans nom",
            status: "failed",
            reason: error instanceof Error ? error.message : "Impossible de calculer l’empreinte du fichier."
          });
        }
      }

      const uniqueFiles = [];
      for (const [hash, group] of groups) {
        if (indexedHashes.has(hash)) {
          // Après un redémarrage, la copie de session a disparu : la même photo rechoisie lui est rattachée,
          // sans nouvelle indexation ni écriture.
          const known = this.onSourceFile ? indexedPhotoDocument(this.getDocuments(), hash) : null;
          for (const entry of group) {
            if (known) this.onSourceFile(known, entry.file);
            ignored += 1;
            processed += 1;
            outcomes.push({
              order: entry.order,
              name: entry.file.name,
              status: "ignored",
              reason: known
                ? "Contenu identique à une copie locale déjà indexée. La copie est de nouveau disponible dans cette session pour l'identification."
                : "Contenu identique à une copie locale déjà indexée."
            });
          }
          continue;
        }
        const [first, ...duplicates] = group;
        uniqueFiles.push({ hash, first, duplicates });
      }

      await Promise.all(uniqueFiles.map(async ({ hash, first, duplicates }) => {
        if (!this.isRunning) return;
        const { file } = first;
        let outcome;
        try {
          const parsed = await this.readFileContent(file, file.name);
          const id = `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
          let photoMetadata;
          let photoThumbnail;
          if (/\.(jpg|jpeg|png)$/i.test(file.name)) {
            const { extractPhotoMetadata } = await import("./photo-exif.js");
            const extraction = await extractPhotoMetadata(file, id, {
              includeLocation: getCurrentUser().privacy?.photoLocationConsent === true
            });
            photoMetadata = extraction.metadata;
            metadataWarnings += extraction.issues.length;
            if (extraction.issues.length > 0) {
              console.warn(`Métadonnées photo incomplètes pour ${file.name}:`, extraction.issues);
            }
            try {
              const { generatePhotoThumbnail } = await import("./photo-thumbnails.js");
              photoThumbnail = await generatePhotoThumbnail(file);
            } catch (error) {
              thumbnailWarnings += 1;
              console.warn(`Vignette indisponible pour ${file.name}:`, error);
            }
          }

          const extension = file.name.split(".").pop().toLowerCase();
          const type = extension === "pdf" ? "PDF"
            : extension === "md" ? "Markdown"
            : ["jpg", "jpeg", "png"].includes(extension) ? "Image"
            : "Texte";
          const document = {
            id,
            name: file.name,
            type,
            date: "Session locale",
            keywords: "",
            summary: "",
            content: parsed.rawText,
            sourceContentHash: hash,
            alertType: parsed.context.type,
            expiryDate: parsed.context.expiryDate,
            expiryDateEvidence: parsed.context.expiryDateEvidence,
            provider: parsed.context.provider,
            isLocal: true,
            ...(file.webkitRelativePath ? { sourceDir: file.webkitRelativePath } : {}),
            ...(photoMetadata ? { photoMetadata, importedAt: new Date().toISOString() } : {}),
            ...(photoThumbnail ? { photoThumbnail } : {})
          };

          const provenance = await this.createContentProvenance(
            document, parsed.extractedSegments, localExtractionMethod(file.name)
          );
          if (provenance) document.contentProvenance = provenance;
          await this.addDocument(document);
          this.onDocument?.(document, parsed.extractedSegments);
          if (photoMetadata) this.onSourceFile?.(document, file);
          indexedHashes.add(hash);
          imported += 1;
          outcome = { status: "indexed" };
        } catch (error) {
          failed += 1;
          console.error(`Erreur lors de l'indexation de ${file.name}:`, error);
          outcome = {
            status: "failed",
            reason: error instanceof Error ? error.message : "Erreur inattendue pendant l’indexation."
          };
        }

        processed += 1;
        outcomes.push({
          order: first.order,
          name: file.name || "Fichier sans nom",
          ...outcome
        });
        for (const duplicate of duplicates) {
          ignored += 1;
          processed += 1;
          outcomes.push({
            order: duplicate.order,
            name: duplicate.file.name,
            status: "ignored",
            reason: outcome.status === "indexed"
              ? `Contenu identique à « ${file.name} » ; une seule copie a été indexée.`
              : `Contenu identique à « ${file.name} » ; le premier exemplaire a échoué.`
          });
        }
      }));

      this.onProgress?.({
        status: "indexing",
        progress: totalFiles ? Math.round((processed / totalFiles) * 100) : 100,
        processed,
        imported,
        ignored,
        failed,
        metadataWarnings,
        thumbnailWarnings,
        total: totalFiles,
        outcomes: [...outcomes]
      });
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    if (!this.isRunning) {
      const handledOrders = new Set(outcomes.map(outcome => outcome.order));
      this.files.forEach(({ file, order }) => {
        if (handledOrders.has(order)) return;
        outcomes.push({
          order,
          name: file.name || "Fichier sans nom",
          status: "interrupted",
          reason: "Non traité : l’import a été arrêté avant sa lecture."
        });
      });
    }

    const status = processed === totalFiles ? "completed" : "stopped";
    const result = {
      status,
      processed,
      imported,
      ignored,
      failed,
      metadataWarnings,
      thumbnailWarnings,
      total: totalFiles,
      outcomes: outcomes.sort((first, second) => (first.order ?? 0) - (second.order ?? 0))
    };
    this.onProgress?.({
      ...result,
      progress: totalFiles ? Math.round((processed / totalFiles) * 100) : 100
    });
    return result;
  }

  partitionFiles(files, batchSize = 5) {
    const batches = [];
    for (let index = 0; index < files.length; index += batchSize) {
      batches.push(files.slice(index, index + batchSize));
    }
    return batches;
  }

  pause() {
    this.isPaused = true;
  }

  resume() {
    this.isPaused = false;
  }

  stop() {
    this.isRunning = false;
  }
}
