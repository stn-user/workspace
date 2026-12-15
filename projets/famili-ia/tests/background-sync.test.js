import test from "node:test";
import assert from "node:assert/strict";
import { BackgroundSyncWorker } from "../background-sync.js";

function namedFile(name, content) {
  const file = new Blob([content], { type: "text/plain" });
  Object.defineProperty(file, "name", { value: name });
  return file;
}

function createWorker(files, documents, options = {}) {
  const { onProgress = () => {}, ...workerOptions } = options;
  return new BackgroundSyncWorker(files, onProgress, {
    getDocumentsFn: () => documents,
    addDocumentFn: async document => documents.push(document),
    readFileContentFn: async file => {
      if (file.name === "echec.txt") throw new Error("Lecture impossible.");
      return {
        rawText: await file.text(),
        extractedSegments: [await file.text()],
        context: { type: null, expiryDate: null, expiryDateEvidence: null, provider: null }
      };
    },
    createContentProvenanceFn: async () => null,
    ...workerOptions
  });
}

test("les imports explicites exposent les doublons, erreurs et fichiers ignorés par nom", async () => {
  const documents = [];
  const worker = createWorker([
    namedFile("facture.txt", "contenu fictif"),
    namedFile("copie.txt", "contenu fictif"),
    namedFile("echec.txt", "contenu en échec")
  ], documents, {
    initialOutcomes: [{
      order: 0,
      name: "non-pris-en-charge.exe",
      status: "ignored",
      reason: "Format non pris en charge."
    }],
    fileIndexes: [1, 2, 3]
  });

  const result = await worker.start();

  assert.equal(result.status, "completed");
  assert.equal(result.total, 4);
  assert.equal(result.processed, 4);
  assert.equal(result.imported, 1);
  assert.equal(result.ignored, 2);
  assert.equal(result.failed, 1);
  assert.equal(documents.length, 1);
  assert.match(documents[0].sourceContentHash, /^sha256:[a-f0-9]{64}$/);
  assert.deepEqual(result.outcomes.map(({ name, status }) => [name, status]), [
    ["non-pris-en-charge.exe", "ignored"],
    ["facture.txt", "indexed"],
    ["copie.txt", "ignored"],
    ["echec.txt", "failed"]
  ]);
  assert.equal(result.outcomes[3].reason, "Lecture impossible.");
});

test("une copie identique déjà persistée localement n'est pas réindexée", async () => {
  const documents = [];
  const first = createWorker([namedFile("premier.txt", "même contenu")], documents);
  await first.start();

  const second = createWorker([namedFile("renommé.txt", "même contenu")], documents);
  const result = await second.start();

  assert.equal(result.imported, 0);
  assert.equal(result.ignored, 1);
  assert.equal(result.outcomes[0].status, "ignored");
  assert.match(result.outcomes[0].reason, /déjà indexée/);
  assert.equal(documents.length, 1);
});

test("une photo déjà indexée, rechoisie après un redémarrage, retrouve sa copie de session sans réindexation", async () => {
  const content = "contenu photo fictif";
  const digest = await globalThis.crypto.subtle.digest("SHA-256", await namedFile("x", content).arrayBuffer());
  const hash = `sha256:${Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("")}`;
  const documents = [{ id: "local-photo", isLocal: true, sourceContentHash: hash, photoMetadata: { contentHash: hash } }];
  const attached = [];
  const worker = createWorker([namedFile("photo.txt", content), namedFile("autre.txt", "autre contenu")], documents, {
    onSourceFile: (document, file) => attached.push([document.id, file.name])
  });

  const result = await worker.start();

  assert.equal(result.ignored, 1);
  assert.equal(result.imported, 1);
  assert.deepEqual(attached, [["local-photo", "photo.txt"]]);
  assert.match(result.outcomes.find(outcome => outcome.name === "photo.txt").reason, /déjà indexée.*de nouveau disponible/);
  assert.equal(documents.length, 2);
});

test("le worker refuse un démarrage sans sélection explicite", () => {
  assert.throws(() => new BackgroundSyncWorker(null, () => {}), /sélection explicite/);
});

test("un arrêt avant lecture laisse chaque fichier en état non traité", async () => {
  const worker = createWorker([namedFile("a.txt", "contenu fictif")], [], {
    onProgress: progress => {
      if (progress.status === "indexing") worker.stop();
    }
  });

  const result = await worker.start();

  assert.equal(result.status, "stopped");
  assert.equal(result.processed, 0);
  assert.equal(result.outcomes[0].status, "interrupted");
  assert.match(result.outcomes[0].reason, /arrêté avant sa lecture/);
});

test("partitionne les imports locaux au-delà de l'ancien plafond de cinquante fichiers", () => {
  const files = Array.from({ length: 51 }, (_, index) => ({ name: `document-${index}.txt` }));
  const worker = new BackgroundSyncWorker(files, () => {});

  const batches = worker.partitionFiles(worker.files, 5);

  assert.equal(batches.length, 11);
  assert.equal(batches.flat().length, files.length);
  assert.equal(batches.at(-1).length, 1);
});
