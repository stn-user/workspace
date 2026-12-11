import test from "node:test";
import assert from "node:assert/strict";
import {
  classifyVisualSearchBenchmark,
  qualifyVisualSearchPreflight,
  rankVisualEmbeddings,
  VISUAL_SEARCH_MODEL,
  VISUAL_SEARCH_THRESHOLDS
} from "../visual-search-policy.js";

const gibibyte = 1024 ** 3;

function benchmark(overrides = {}) {
  return {
    completed: true,
    totalMemoryBytes: 8 * gibibyte,
    initialAvailableMemoryBytes: 2 * gibibyte,
    minimumAvailableMemoryBytes: 1.7 * gibibyte,
    memoryGrowthBytes: 0.3 * gibibyte,
    modelLoadMs: 5000,
    imageEncodingMs: [1800, 2000],
    textEncodingMs: [1200, 1500],
    stable: true,
    errors: 0,
    rendererLost: false,
    lowMemory: false,
    durationMs: 15000,
    ...overrides
  };
}

test("prequalification fails closed when measurements or minimum resources are missing", () => {
  assert.equal(qualifyVisualSearchPreflight(null).reason, "measurement-unavailable");
  assert.equal(qualifyVisualSearchPreflight({ runtimeAvailable: false }).compatible, false);
  assert.equal(qualifyVisualSearchPreflight({
    runtimeAvailable: true,
    totalMemoryBytes: 8 * gibibyte,
    availableMemoryBytes: 2 * gibibyte,
    availableStorageBytes: VISUAL_SEARCH_MODEL.sizeBytes
  }).reason, "insufficient-storage");
  assert.equal(qualifyVisualSearchPreflight({
    runtimeAvailable: true,
    totalMemoryBytes: 8 * gibibyte,
    availableMemoryBytes: 2 * gibibyte,
    availableStorageBytes: null
  }, { requireModelStorage: false }).tier, "compatible");
});

test("prequalification assigns compatible and limited tiers from measured resources", () => {
  const resources = {
    runtimeAvailable: true,
    totalMemoryBytes: 8 * gibibyte,
    availableMemoryBytes: 2 * gibibyte,
    availableStorageBytes: 2 * gibibyte,
    lowMemory: false
  };
  assert.deepEqual(qualifyVisualSearchPreflight(resources), {
    compatible: true,
    tier: "compatible",
    reason: null
  });
  assert.equal(qualifyVisualSearchPreflight({
    ...resources,
    totalMemoryBytes: 6 * gibibyte,
    availableMemoryBytes: 1.5 * gibibyte
  }).tier, "limited");
  assert.equal(qualifyVisualSearchPreflight({ ...resources, lowMemory: true }).reason, "low-memory");
});

test("benchmark classification accepts both tiers and rejects unstable or slow runtime", () => {
  assert.equal(classifyVisualSearchBenchmark(benchmark()).tier, "compatible");
  assert.equal(classifyVisualSearchBenchmark(benchmark({
    totalMemoryBytes: 6 * gibibyte,
    initialAvailableMemoryBytes: 1.7 * gibibyte,
    minimumAvailableMemoryBytes: 1.1 * gibibyte,
    memoryGrowthBytes: 0.6 * gibibyte,
    modelLoadMs: 15000,
    imageEncodingMs: [6000, 7000],
    textEncodingMs: [4000, 4500]
  })).tier, "limited");
  assert.equal(classifyVisualSearchBenchmark(benchmark({
    imageEncodingMs: [1000],
    durationMs: VISUAL_SEARCH_THRESHOLDS.maximumQualificationMs + 1
  })).tier, "incompatible");
  assert.equal(classifyVisualSearchBenchmark(benchmark({ stable: false })).tier, "incompatible");
  assert.equal(classifyVisualSearchBenchmark(benchmark({
    imageEncodingMs: [1000, 2000]
  })).reason, "unstable-runtime");
});

test("cosine ranking is descending, deterministic, and rejects invalid vectors", () => {
  const candidates = [
    { photo: "orthogonal", vector: [0, 1] },
    { photo: "closest", vector: [0.8, 0.2] },
    { photo: "same", vector: [1, 0] }
  ];
  const ranked = rankVisualEmbeddings([1, 0], candidates);
  assert.deepEqual(ranked.map(item => item.photo), ["same", "closest", "orthogonal"]);
  assert.ok(ranked[0].similarity > ranked[1].similarity);
  assert.throws(() => rankVisualEmbeddings([1, 0], [{ vector: [1] }]), TypeError);
  assert.throws(() => rankVisualEmbeddings([0, 0], []), TypeError);
});
