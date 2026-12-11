export const VISUAL_SEARCH_MODEL = Object.freeze({
  id: "onnx-community/siglip2-base-patch16-224-ONNX",
  revision: "dedd1e35000301332db9d8d769b3c0f9d5af72ad",
  dtype: "q4f16",
  sizeBytes: 531831577
});

export const VISUAL_SEARCH_THRESHOLDS = Object.freeze({
  prequalification: Object.freeze({
    minimumRamBytes: 6 * 1024 ** 3,
    minimumAvailableMemoryBytes: 1536 * 1024 ** 2,
    minimumAvailableStorageBytes: 1024 * 1024 ** 2
  }),
  compatible: Object.freeze({
    minimumRamBytes: 8 * 1024 ** 3,
    minimumAvailableMemoryBytes: 2 * 1024 ** 3,
    minimumRemainingMemoryBytes: 1536 * 1024 ** 2,
    maximumMemoryGrowthBytes: 768 * 1024 ** 2,
    maximumModelLoadMs: 10000,
    maximumImageEncodingMs: 2500,
    maximumTextEncodingMs: 2000
  }),
  limited: Object.freeze({
    minimumRamBytes: 6 * 1024 ** 3,
    minimumAvailableMemoryBytes: 1536 * 1024 ** 2,
    minimumRemainingMemoryBytes: 1024 * 1024 ** 2,
    maximumMemoryGrowthBytes: 1024 * 1024 ** 2,
    maximumModelLoadMs: 20000,
    maximumImageEncodingMs: 8000,
    maximumTextEncodingMs: 5000
  }),
  maximumQualificationMs: 60000,
  maximumRunVariationRatio: 0.5,
  stabilityRuns: 2
});

function isNonNegativeFinite(value) {
  return Number.isFinite(value) && value >= 0;
}

export function qualifyVisualSearchPreflight(snapshot, {
  thresholds = VISUAL_SEARCH_THRESHOLDS,
  requireModelStorage = true
} = {}) {
  if (!snapshot || snapshot.runtimeAvailable !== true ||
      !isNonNegativeFinite(snapshot.totalMemoryBytes) ||
      !isNonNegativeFinite(snapshot.availableMemoryBytes) ||
      (requireModelStorage && !isNonNegativeFinite(snapshot.availableStorageBytes))) {
    return { compatible: false, tier: "incompatible", reason: "measurement-unavailable" };
  }
  if (snapshot.lowMemory === true) {
    return { compatible: false, tier: "incompatible", reason: "low-memory" };
  }
  if (snapshot.totalMemoryBytes < thresholds.prequalification.minimumRamBytes) {
    return { compatible: false, tier: "incompatible", reason: "insufficient-ram" };
  }
  if (snapshot.availableMemoryBytes < thresholds.prequalification.minimumAvailableMemoryBytes) {
    return { compatible: false, tier: "incompatible", reason: "insufficient-free-memory" };
  }
  if (requireModelStorage && snapshot.availableStorageBytes <
      Math.max(thresholds.prequalification.minimumAvailableStorageBytes, VISUAL_SEARCH_MODEL.sizeBytes * 1.2)) {
    return { compatible: false, tier: "incompatible", reason: "insufficient-storage" };
  }

  const tier = snapshot.totalMemoryBytes >= thresholds.compatible.minimumRamBytes &&
    snapshot.availableMemoryBytes >= thresholds.compatible.minimumAvailableMemoryBytes
    ? "compatible"
    : "limited";
  return { compatible: true, tier, reason: null };
}

function maximum(values) {
  return Math.max(...values);
}

function runsAreStable(values, maximumVariationRatio) {
  const minimum = Math.min(...values);
  const highest = maximum(values);
  return highest <= minimum * (1 + maximumVariationRatio);
}

export function classifyVisualSearchBenchmark(result, {
  thresholds = VISUAL_SEARCH_THRESHOLDS
} = {}) {
  if (!result || result.completed !== true ||
      !isNonNegativeFinite(result.modelLoadMs) ||
      !Array.isArray(result.imageEncodingMs) ||
      !Array.isArray(result.textEncodingMs) ||
      result.imageEncodingMs.length < thresholds.stabilityRuns ||
      result.textEncodingMs.length < thresholds.stabilityRuns ||
      !result.imageEncodingMs.every(isNonNegativeFinite) ||
      !result.textEncodingMs.every(isNonNegativeFinite) ||
      !isNonNegativeFinite(result.memoryGrowthBytes) ||
      !isNonNegativeFinite(result.minimumAvailableMemoryBytes) ||
      !isNonNegativeFinite(result.initialAvailableMemoryBytes) ||
      result.stable !== true ||
      result.errors !== 0 ||
      result.rendererLost === true ||
      result.lowMemory === true ||
      !isNonNegativeFinite(result.durationMs) ||
      result.durationMs > thresholds.maximumQualificationMs) {
    return { tier: "incompatible", reason: "qualification-failed" };
  }
  if (!runsAreStable(result.imageEncodingMs, thresholds.maximumRunVariationRatio) ||
      !runsAreStable(result.textEncodingMs, thresholds.maximumRunVariationRatio)) {
    return { tier: "incompatible", reason: "unstable-runtime" };
  }

  const memoryGrowthBytes = Math.max(
    result.memoryGrowthBytes,
    result.initialAvailableMemoryBytes - result.minimumAvailableMemoryBytes
  );
  const fits = tier => result.totalMemoryBytes >= tier.minimumRamBytes &&
    result.initialAvailableMemoryBytes >= tier.minimumAvailableMemoryBytes &&
    result.minimumAvailableMemoryBytes >= tier.minimumRemainingMemoryBytes &&
    memoryGrowthBytes <= tier.maximumMemoryGrowthBytes &&
    result.modelLoadMs <= tier.maximumModelLoadMs &&
    maximum(result.imageEncodingMs) <= tier.maximumImageEncodingMs &&
    maximum(result.textEncodingMs) <= tier.maximumTextEncodingMs;

  if (fits(thresholds.compatible)) return { tier: "compatible", reason: null };
  if (fits(thresholds.limited)) return { tier: "limited", reason: null };
  return { tier: "incompatible", reason: "threshold-exceeded" };
}

export function rankVisualEmbeddings(queryVector, candidates) {
  if (!Array.isArray(queryVector) && !(queryVector instanceof Float32Array)) {
    throw new TypeError("Embedding de requête invalide.");
  }
  if (queryVector.length === 0) throw new TypeError("Embedding de requête vide.");

  let queryNorm = 0;
  for (const value of queryVector) {
    if (!Number.isFinite(value)) throw new TypeError("Embedding de requête non fini.");
    queryNorm += value * value;
  }
  if (queryNorm === 0) throw new TypeError("Embedding de requête nul.");

  return candidates.map(candidate => {
    const vector = candidate?.vector;
    if ((!Array.isArray(vector) && !(vector instanceof Float32Array)) ||
        vector.length !== queryVector.length) {
      throw new TypeError("Dimensions d'embedding incompatibles.");
    }
    let dot = 0;
    let norm = 0;
    for (let index = 0; index < vector.length; index += 1) {
      const value = vector[index];
      if (!Number.isFinite(value)) throw new TypeError("Embedding image non fini.");
      dot += queryVector[index] * value;
      norm += value * value;
    }
    if (norm === 0) throw new TypeError("Embedding image nul.");
    return { ...candidate, similarity: dot / Math.sqrt(queryNorm * norm) };
  }).sort((left, right) => right.similarity - left.similarity);
}
