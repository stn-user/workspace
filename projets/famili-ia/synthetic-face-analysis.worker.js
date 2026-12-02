import { createFaceEngineAdapter } from "./face-engine-contract.js";
import { suggestProfileMatch } from "./face-matching.js";
import { createSyntheticFaceEngine } from "./synthetic-face-engine.js";

let profiles = null;
let thresholds = null;
let engine = null;

async function handleMessage({ data }) {
  const requestId = data && Number.isSafeInteger(data.requestId) ? data.requestId : null;
  try {
    if (!data || typeof data !== "object") {
      throw new TypeError("Le message du worker est invalide.");
    }

    if (data.type === "initialize") {
      if (profiles !== null) {
        throw new Error("Le worker d'analyse synthétique est déjà initialisé.");
      }
      if (!Array.isArray(data.profiles)) {
        throw new TypeError("Les profils synthétiques doivent être une liste.");
      }
      profiles = data.profiles;
      thresholds = data.thresholds;
      engine = createFaceEngineAdapter(createSyntheticFaceEngine());
      self.postMessage({ type: "ready" });
      return;
    }

    if (data.type !== "analyze" || !Number.isSafeInteger(data.requestId) || data.requestId < 1) {
      throw new TypeError("Le message du worker ne respecte pas le protocole.");
    }
    if (profiles === null) {
      throw new Error("Le worker d'analyse synthétique n'est pas initialisé.");
    }
    if (typeof data.itemId !== "string" || !data.itemId.trim()) {
      throw new TypeError("L'élément synthétique doit avoir un identifiant.");
    }

    const signal = new AbortController().signal;
    const detections = await engine.detectFaces(data.image, { signal });
    const faces = [];
    for (const detection of detections) {
      const embedding = await engine.createEmbedding(data.image, detection, { signal });
      faces.push({
        faceId: detection.faceId,
        match: suggestProfileMatch(embedding, profiles, thresholds)
      });
    }
    self.postMessage({ type: "result", requestId, itemId: data.itemId, result: { faces } });
  } catch (error) {
    const details = {
      name: error instanceof Error ? error.name : "Error",
      message: error instanceof Error ? error.message : "Erreur inconnue du worker."
    };
    if (data?.type === "initialize") {
      self.postMessage({ type: "init-error", error: details });
      return;
    }
    self.postMessage({ type: "result", requestId, error: details });
  }
}

self.addEventListener("message", event => {
  void handleMessage(event);
});
