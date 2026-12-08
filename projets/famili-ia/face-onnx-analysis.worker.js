import { createYuNetSFaceEngine } from "./face-onnx-engine.js";
import {
  suggestProfileMatch,
  validateFaceMatchThresholds
} from "./face-matching.js";
import { extractReferenceTemplate } from "./face-engine-bridge.js";
import {
  assertAnalysisResultSafe,
  assertProtocolVersion,
  assertReferenceTemplate,
  withProtocolVersion
} from "./face-worker-protocol.js";

let engine = null;
let matchingThresholds = null;
let initializing = false;
let analyzing = false;
let timingEnabled = false;

function post(message, transfer) {
  self.postMessage(withProtocolVersion(message), transfer);
}

function serializeMatch(match) {
  return {
    status: match.status,
    reason: match.reason,
    ...(match.profileId ? { profileId: match.profileId } : {}),
    ...(Number.isFinite(match.score) ? { score: match.score } : {}),
    ...(Array.isArray(match.candidates) ? { candidates: match.candidates } : {}),
    ...(match.candidateProfileIds
      ? { candidateProfileIds: match.candidateProfileIds }
      : {})
  };
}

self.addEventListener("message", async ({ data }) => {
  const requestId = data?.requestId;
  try {
    assertProtocolVersion(data);
    if (typeof requestId !== "string" || !requestId.trim()) {
      throw new TypeError("Chaque commande du worker doit avoir un identifiant de requête.");
    }

    if (data?.type === "initialize") {
      if (engine || initializing) throw new Error("Le moteur facial est déjà initialisé ou en cours d'initialisation.");
      if (data.collectTimings !== undefined && typeof data.collectTimings !== "boolean") {
        throw new TypeError("L'option de mesure du worker doit être booléenne.");
      }
      validateFaceMatchThresholds(data.matchingThresholds);
      initializing = true;
      timingEnabled = data.collectTimings === true;
      try {
        engine = await createYuNetSFaceEngine({
          yunetModel: data.yunetModel,
          sfaceModel: data.sfaceModel,
          detectorThreshold: data.detectorThreshold,
          nmsThreshold: data.nmsThreshold,
          onInitializationTiming: timingEnabled
            ? timings => post({ type: "timing", requestId, phase: "initialize", timings })
            : undefined
        });
        matchingThresholds = {
          minimumSimilarity: data.matchingThresholds.minimumSimilarity,
          minimumMargin: data.matchingThresholds.minimumMargin
        };
      } finally {
        initializing = false;
      }
      post({ type: "ready", requestId });
      return;
    }

    if (data?.type === "enroll-reference") {
      if (!engine) throw new Error("Le moteur facial n'est pas initialisé.");
      if (initializing || analyzing) throw new Error("Le worker ne peut traiter qu'un élément à la fois.");
      analyzing = true;
      try {
        // Le contrôle « exactement un visage » précède tout calcul d'embedding.
        const template = await extractReferenceTemplate({
          engine,
          image: data.image,
          signal: new AbortController().signal
        });
        assertReferenceTemplate(template);
        post({ type: "reference-template", requestId, template });
      } finally {
        analyzing = false;
      }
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
        const workerStartedAt = timingEnabled ? performance.now() : null;
        const yunetStartedAt = timingEnabled ? performance.now() : null;
        const signal = new AbortController().signal;
        const detectionPromise = engine.detectFaces(data.image, { signal });
        post({ type: "analysis-started", requestId, itemId: data.itemId });
        const faces = await detectionPromise;
        const yunetMs = yunetStartedAt === null ? 0 : performance.now() - yunetStartedAt;
        let sfaceMs = 0;
        const results = [];
        for (const face of faces) {
          const sfaceStartedAt = timingEnabled ? performance.now() : null;
          const embedding = await engine.createEmbedding(data.image, face, { signal });
          if (sfaceStartedAt !== null) sfaceMs += performance.now() - sfaceStartedAt;
          const match = data.profiles.length === 0
            ? { status: "unknown", reason: "no-enrolled-profiles" }
            : suggestProfileMatch(embedding, data.profiles, matchingThresholds);
          results.push({
            faceId: face.faceId,
            box: face.box,
            match: serializeMatch(match)
          });
        }
        assertAnalysisResultSafe(results);
        if (workerStartedAt !== null) {
          post({
            type: "timing",
            requestId,
            phase: "analysis",
            timings: {
              yunetMs,
              sfaceMs,
              workerProcessingMs: performance.now() - workerStartedAt
            }
          });
        }
        post({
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
      post({ type: "closed", requestId });
      return;
    }

    throw new TypeError("Commande inconnue pour le worker facial.");
  } catch (error) {
    post({
      type: "error",
      requestId,
      error: {
        name: typeof error?.name === "string" ? error.name : "Error",
        code: typeof error?.code === "string" ? error.code : undefined,
        message: typeof error?.message === "string" ? error.message : "Erreur du worker facial."
      }
    });
  }
});
