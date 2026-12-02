import { createYuNetSFaceEngine } from "../../face-onnx-engine.js";
import { suggestProfileMatch } from "../../face-matching.js";

let engine;
let analyzing = false;

function validateSyntheticInput(data) {
  if (data?.synthetic !== true || !data.image || !(data.image.data instanceof Uint8ClampedArray)) {
    throw new TypeError("Le worker ONNX de test accepte uniquement des pixels synthétiques.");
  }
  if (typeof data.itemId !== "string" || !data.itemId.trim()) {
    throw new TypeError("L'élément synthétique doit avoir un identifiant.");
  }
}

async function loadFixture(fileName) {
  const response = await fetch(`/tests/fixtures/face-models/${fileName}`, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Impossible de charger la fixture ONNX (${response.status}).`);
  }
  return new Uint8Array(await response.arrayBuffer());
}

self.addEventListener("message", async ({ data }) => {
  try {
    if (data?.type === "initialize") {
      if (engine) throw new Error("Le moteur ONNX est déjà initialisé.");
      if (!Number.isFinite(data.detectorThreshold) || data.detectorThreshold <= 0 || data.detectorThreshold > 1) {
        throw new TypeError("Le seuil YuNet de test doit être compris entre 0 et 1.");
      }
      const [yunetModel, sfaceModel] = await Promise.all([
        loadFixture("face_detection_yunet_2023mar.onnx"),
        loadFixture("face_recognition_sface_2021dec.onnx")
      ]);
      engine = await createYuNetSFaceEngine({
        yunetModel,
        sfaceModel,
        detectorThreshold: data.detectorThreshold,
        nmsThreshold: 0.3
      });
      self.postMessage({ type: "ready" });
      return;
    }

    if (data?.type === "analyze") {
      if (!engine) throw new Error("Le moteur ONNX n'est pas initialisé.");
      if (analyzing) throw new Error("Le worker ONNX traite déjà un élément.");
      validateSyntheticInput(data);

      analyzing = true;
      try {
        const signal = new AbortController().signal;
        const detectionPromise = engine.detectFaces(data.image, { signal });
        self.postMessage({ type: "inference-started", itemId: data.itemId });
        const faces = await detectionPromise;
        const embeddings = [];
        let finiteEmbeddingCount = 0;
        for (const face of faces) {
          const embedding = await engine.createEmbedding(data.image, face, { signal });
          embeddings.push(embedding);
          if ([...embedding].every(Number.isFinite)) finiteEmbeddingCount += 1;
        }
        let syntheticMatch = null;
        let emptyReferenceMatch = null;
        let ambiguousMatch = null;
        if (embeddings.length > 0) {
          const thresholds = { minimumSimilarity: 0.99, minimumMargin: 0.05 };
          const reference = embeddings[0];
          const candidate = suggestProfileMatch(reference, [{
            id: "synthetic-reference",
            embeddings: [reference]
          }], thresholds);
          const unknown = suggestProfileMatch(reference, [], thresholds);
          const ambiguous = suggestProfileMatch(reference, [
            { id: "synthetic-reference-a", embeddings: [reference] },
            { id: "synthetic-reference-b", embeddings: [reference] }
          ], thresholds);
          syntheticMatch = {
            status: candidate.status,
            profileId: candidate.profileId ?? null,
            requiresHumanConfirmation: candidate.requiresHumanConfirmation ?? false
          };
          emptyReferenceMatch = {
            status: unknown.status,
            reason: unknown.reason
          };
          ambiguousMatch = {
            status: ambiguous.status,
            reason: ambiguous.reason,
            candidateProfileIds: ambiguous.candidateProfileIds
          };
        }
        self.postMessage({
          type: "result",
          itemId: data.itemId,
          detectionCount: faces.length,
          faceCenters: faces.map(face => face.box.x + face.box.width / 2),
          embeddingCount: embeddings.length,
          finiteEmbeddingCount,
          syntheticMatch,
          emptyReferenceMatch,
          ambiguousMatch
        });
      } finally {
        analyzing = false;
      }
      return;
    }

    if (data?.type === "close") {
      if (!engine || analyzing) throw new Error("Le worker ONNX ne peut pas être fermé maintenant.");
      await engine.dispose();
      engine = null;
      self.postMessage({ type: "closed" });
      return;
    }

    throw new TypeError("Commande inconnue pour le worker ONNX de test.");
  } catch (error) {
    self.postMessage({
      type: "error",
      error: {
        name: typeof error?.name === "string" ? error.name : "Error",
        message: typeof error?.message === "string" ? error.message : "Erreur ONNX inconnue."
      }
    });
  }
});
