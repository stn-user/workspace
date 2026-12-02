import { createYuNetSFaceEngine } from "./face-onnx-engine.js";
import {
  suggestProfileMatch,
  validateFaceMatchThresholds
} from "./face-matching.js";

let engine = null;
let matchingThresholds = null;
let initializing = false;
let analyzing = false;

function serializeMatch(match) {
  if (match.status === "candidate") {
    return {
      status: match.status,
      profileId: match.profileId,
      requiresHumanConfirmation: true
    };
  }
  return {
    status: match.status,
    reason: match.reason,
    ...(match.candidateProfileIds
      ? { candidateProfileIds: match.candidateProfileIds }
      : {})
  };
}

self.addEventListener("message", async ({ data }) => {
  const requestId = data?.requestId;
  try {
    if (typeof requestId !== "string" || !requestId.trim()) {
      throw new TypeError("Chaque commande du worker doit avoir un identifiant de requête.");
    }

    if (data?.type === "initialize") {
      if (engine || initializing) throw new Error("Le moteur facial est déjà initialisé ou en cours d'initialisation.");
      validateFaceMatchThresholds(data.matchingThresholds);
      initializing = true;
      try {
        engine = await createYuNetSFaceEngine({
          yunetModel: data.yunetModel,
          sfaceModel: data.sfaceModel,
          detectorThreshold: data.detectorThreshold,
          nmsThreshold: data.nmsThreshold
        });
        matchingThresholds = {
          minimumSimilarity: data.matchingThresholds.minimumSimilarity,
          minimumMargin: data.matchingThresholds.minimumMargin
        };
      } finally {
        initializing = false;
      }
      self.postMessage({ type: "ready", requestId });
      return;
    }

    if (data?.type === "analyze") {
      if (!engine) throw new Error("Le moteur facial n'est pas initialisé.");
      if (initializing || analyzing) throw new Error("Le worker ne peut traiter qu'un élément à la fois.");
      if (typeof data.itemId !== "string" || !data.itemId.trim()) {
        throw new TypeError("L'élément à analyser doit avoir un identifiant.");
      }
      if (!Array.isArray(data.profiles)) {
        throw new TypeError("Les profils de référence doivent être fournis pour cette analyse.");
      }

      analyzing = true;
      try {
        const signal = new AbortController().signal;
        const detectionPromise = engine.detectFaces(data.image, { signal });
        self.postMessage({ type: "analysis-started", requestId, itemId: data.itemId });
        const faces = await detectionPromise;
        const results = [];
        for (const face of faces) {
          const embedding = await engine.createEmbedding(data.image, face, { signal });
          results.push({
            faceId: face.faceId,
            box: face.box,
            match: serializeMatch(suggestProfileMatch(
              embedding,
              data.profiles,
              matchingThresholds
            ))
          });
        }
        self.postMessage({
          type: "result",
          requestId,
          itemId: data.itemId,
          faces: results
        });
      } finally {
        analyzing = false;
      }
      return;
    }

    if (data?.type === "close") {
      if (!engine || initializing || analyzing) {
        throw new Error("Le worker ne peut pas être fermé maintenant.");
      }
      const currentEngine = engine;
      engine = null;
      matchingThresholds = null;
      await currentEngine.dispose();
      self.postMessage({ type: "closed", requestId });
      return;
    }

    throw new TypeError("Commande inconnue pour le worker facial.");
  } catch (error) {
    self.postMessage({
      type: "error",
      requestId,
      error: {
        name: typeof error?.name === "string" ? error.name : "Error",
        message: typeof error?.message === "string" ? error.message : "Erreur du worker facial."
      }
    });
  }
});
