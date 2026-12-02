function createAbortError() {
  return new DOMException("Analyse photo arrêtée.", "AbortError");
}

function validateSignal(signal) {
  if (!signal || typeof signal.aborted !== "boolean" || typeof signal.addEventListener !== "function") {
    throw new TypeError("Un signal d'annulation doit être fourni au moteur.");
  }
}

function throwIfAborted(signal) {
  if (signal.aborted) throw createAbortError();
}

function validateDetection(value, index) {
  const label = `Le visage détecté ${index + 1}`;
  if (!value || typeof value !== "object" || typeof value.faceId !== "string" || !value.faceId.trim()) {
    throw new TypeError(`${label} doit avoir un identifiant.`);
  }
  const box = value.box;
  if (!box || !["x", "y", "width", "height"].every(key => Number.isFinite(box[key]))
    || box.width <= 0 || box.height <= 0) {
    throw new TypeError(`${label} doit fournir une boîte valide.`);
  }
  if (!Array.isArray(value.landmarks) || value.landmarks.length !== 5
    || value.landmarks.some(point => !point || !Number.isFinite(point.x) || !Number.isFinite(point.y))) {
    throw new TypeError(`${label} doit fournir cinq points faciaux normalisés.`);
  }
  return {
    faceId: value.faceId,
    box: { x: box.x, y: box.y, width: box.width, height: box.height },
    landmarks: value.landmarks.map(({ x, y }) => ({ x, y }))
  };
}

function normalizeEmbedding(value) {
  if (!Array.isArray(value) && !(value instanceof Float32Array) && !(value instanceof Float64Array)) {
    throw new TypeError("L'embedding doit être un vecteur numérique.");
  }
  if (value.length === 0 || !Array.from(value).every(Number.isFinite)) {
    throw new TypeError("L'embedding doit contenir des valeurs finies.");
  }
  const embedding = Float32Array.from(value);
  const normSquared = embedding.reduce((sum, component) => sum + component * component, 0);
  if (!Array.from(embedding).every(Number.isFinite) || !Number.isFinite(normSquared) || normSquared === 0) {
    throw new TypeError("L'embedding ne peut pas être nul ou hors limites.");
  }
  return embedding;
}

export function createFaceEngineAdapter(adapter) {
  if (!adapter || typeof adapter !== "object"
    || typeof adapter.id !== "string" || !adapter.id.trim()
    || typeof adapter.version !== "string" || !adapter.version.trim()
    || typeof adapter.detectFaces !== "function"
    || typeof adapter.createEmbedding !== "function"
    || (adapter.dispose !== undefined && typeof adapter.dispose !== "function")) {
    throw new TypeError("Le moteur doit déclarer son identifiant, sa version, la détection et la création d'embeddings.");
  }

  let disposed = false;
  function ensureActive() {
    if (disposed) throw new Error("Le moteur facial est fermé.");
  }

  return Object.freeze({
    id: adapter.id,
    version: adapter.version,
    async detectFaces(image, { signal } = {}) {
      ensureActive();
      validateSignal(signal);
      if (image == null) throw new TypeError("Une image décodée doit être fournie au moteur.");
      throwIfAborted(signal);
      const detections = await adapter.detectFaces(image, { signal });
      throwIfAborted(signal);
      if (!Array.isArray(detections)) {
        throw new TypeError("Le moteur doit renvoyer une liste de visages détectés.");
      }
      const seenFaceIds = new Set();
      return detections.map((detection, index) => {
        const normalized = validateDetection(detection, index);
        if (seenFaceIds.has(normalized.faceId)) {
          throw new TypeError(`Identifiant de visage détecté en double : ${normalized.faceId}.`);
        }
        seenFaceIds.add(normalized.faceId);
        return normalized;
      });
    },
    async createEmbedding(image, face, { signal } = {}) {
      ensureActive();
      validateSignal(signal);
      if (image == null) throw new TypeError("Une image décodée doit être fournie au moteur.");
      throwIfAborted(signal);
      const normalizedFace = validateDetection(face, 0);
      const embedding = await adapter.createEmbedding(image, normalizedFace, { signal });
      throwIfAborted(signal);
      return normalizeEmbedding(embedding);
    },
    async dispose() {
      if (disposed) return;
      disposed = true;
      if (adapter.dispose) await adapter.dispose();
    }
  });
}
