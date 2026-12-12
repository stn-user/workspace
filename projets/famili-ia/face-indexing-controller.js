import { runConsentedFaceAnalysisTask } from "./face-consent.js";
import { createFacePhotoSource, FACE_TASK_MAX_BYTES } from "./face-photo-source.js";

const TERMINAL_STATES = new Set(["completed", "cancelled", "refused", "failed"]);

export class FaceIndexingError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "FaceIndexingError";
    this.code = code;
  }
}

/**
 * Orchestre une tâche d'indexation faciale locale : sélections successives, accord de la tâche
 * (lot 1), lecture et décodage paresseux, worker (lot 4), progression, annulation et nettoyage.
 * Un contrôleur = une tâche : une nouvelle tâche exige un nouveau contrôleur et un nouvel accord.
 * Ports injectés :
 * - consent, ask : service d'accord et fonction de demande (dialogue) du lot 1 ;
 * - analyzer : { analyzeItem(item, { signal }) } (worker) ;
 * - decodeImage(blob, { signal }) : décodeur borné ;
 * - prepare({ signal }) : préparation asynchrone de l'analyseur, après l'accord et avant toute lecture ;
 * - loadProfiles() : profils autorisés pour le rapprochement, appelé seulement après l'accord ;
 * - dispose() : libération des ressources externes (ex. fermeture du worker).
 * - onStep({ step }) : étapes réellement atteintes (preparing, loading-references, analyzing).
 * Ordre : accord -> prepare -> profils -> read/décodage/analyse séquentiels -> libération de la source -> dispose.
 * Un refus ne consomme pas l'itérateur, donc n'appelle ni prepare, ni les profils, ni read.
 */
export function createFaceIndexingController({
  consent,
  ask,
  analyzer,
  decodeImage,
  prepare = async () => {},
  loadProfiles = async () => [],
  dispose = async () => {},
  maxBytes = FACE_TASK_MAX_BYTES,
  onState = () => {},
  onProgress = () => {},
  onResult = () => {},
  onStep = () => {}
}) {
  if (typeof analyzer?.analyzeItem !== "function" || typeof decodeImage !== "function") {
    throw new TypeError("Un analyseur et un décodeur d'image sont requis.");
  }
  if (typeof prepare !== "function") {
    throw new TypeError("La préparation de l'analyseur doit être une fonction.");
  }
  const source = createFacePhotoSource({ maxBytes });
  const cancelController = new AbortController();
  let state = "idle";
  let started = false;
  let cleanupError = null;

  function setState(next) {
    state = next;
    onState({ state: next });
  }

  async function* items(isCancelled) {
    onStep({ step: "preparing" });
    await prepare({ signal: cancelController.signal });
    onStep({ step: "loading-references" });
    const profiles = await loadProfiles();
    onStep({ step: "analyzing" });
    let bytesRead = 0;
    for (const descriptor of source.entries()) {
      if (isCancelled()) return;
      let image = null;
      let error = null;
      try {
        const blob = await descriptor.read();
        if (!blob || blob.size > descriptor.size) {
          error = "size-mismatch";
        } else if ((bytesRead += blob.size) > maxBytes) {
          error = "task-size-limit";
        } else {
          image = await decodeImage(blob, { signal: cancelController.signal });
        }
      } catch (readError) {
        if (readError?.name === "AbortError") throw readError;
        error = typeof readError?.code === "string" ? readError.code : "read-failed";
      }
      yield { id: descriptor.id, image, profiles, error };
    }
  }

  return {
    get state() {
      return state;
    },
    get cleanupError() {
      return cleanupError;
    },
    get selectedCount() {
      return source.count;
    },
    get selectedBytes() {
      return source.totalBytes;
    },

    // Sélections successives : aucun fichier n'est lu avant l'accord.
    addSelection(descriptors) {
      if (started) throw new FaceIndexingError("already-started", "La tâche a déjà démarré.");
      if (state === "idle") setState("selecting");
      return source.addSelection(descriptors);
    },

    cancel() {
      cancelController.abort();
    },

    async start({ taskId, scopeLabel }) {
      if (started || TERMINAL_STATES.has(state)) {
        throw new FaceIndexingError("already-used", "Une nouvelle tâche exige un nouveau contrôleur et un nouvel accord.");
      }
      started = true;
      const total = source.seal();
      if (total === 0) {
        setState("failed");
        throw new FaceIndexingError("empty-selection", "Aucune photo valide n'est sélectionnée.");
      }
      const summary = { total, skipped: 0 };
      try {
        const result = await runConsentedFaceAnalysisTask({
          consent,
          taskId,
          scopeLabel,
          ask,
          signal: cancelController.signal,
          items: items(() => cancelController.signal.aborted),
          totalItems: total,
          async analyzeItem(item, context) {
            if (item.error) return { status: "skipped", reason: item.error };
            const analysis = await analyzer.analyzeItem(
              { id: item.id, image: item.image, profiles: item.profiles },
              { signal: context.signal }
            );
            item.image = null;
            return analysis;
          },
          onResult(entry) {
            if (entry.result?.status === "skipped") summary.skipped += 1;
            onResult(entry);
          },
          onProgress,
          onState: update => setState(update.state)
        });
        return { ...result, skipped: summary.skipped };
      } finally {
        source.release();
        try {
          await dispose();
        } catch (error) {
          cleanupError = error;
        }
      }
    }
  };
}
