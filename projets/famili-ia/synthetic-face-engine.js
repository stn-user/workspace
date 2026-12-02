function getSyntheticFaces(image) {
  if (!image || image.type !== "synthetic-face-fixture" || !Array.isArray(image.faces)) {
    throw new TypeError("Le moteur synthétique accepte uniquement des fixtures de test.");
  }
  return image.faces;
}

function throwIfAborted(signal) {
  if (signal.aborted) {
    throw new DOMException("Analyse photo arrêtée.", "AbortError");
  }
}

export function createSyntheticFaceEngine() {
  return {
    id: "synthetic-face-engine",
    version: "test-1",
    async detectFaces(image, { signal }) {
      throwIfAborted(signal);
      return getSyntheticFaces(image).map(({ faceId, box, landmarks }) => ({ faceId, box, landmarks }));
    },
    async createEmbedding(image, face, { signal }) {
      throwIfAborted(signal);
      const fixture = getSyntheticFaces(image).find(candidate => candidate.faceId === face.faceId);
      if (!fixture) {
        throw new Error(`Le visage synthétique ${face.faceId} n'existe pas dans cette fixture.`);
      }
      return fixture.embedding;
    }
  };
}
