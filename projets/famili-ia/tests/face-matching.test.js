import assert from "node:assert/strict";
import test from "node:test";
import { suggestProfileMatch } from "../face-matching.js";

const syntheticThresholds = { minimumSimilarity: 0.9, minimumMargin: 0.05 };

test("suggests the closest synthetic profile without confirming the association", () => {
  assert.deepEqual(suggestProfileMatch([1, 0], [
    { id: "profile-a", embeddings: [[1, 0]] },
    { id: "profile-b", embeddings: [[0, 1]] }
  ], syntheticThresholds), {
    status: "candidate",
    profileId: "profile-a",
    score: 1,
    requiresHumanConfirmation: true
  });
});

test("keeps below-threshold and ambiguous vectors unknown", () => {
  assert.deepEqual(suggestProfileMatch([-1, 0], [
    { id: "profile-a", embeddings: [[1, 0]] }
  ], syntheticThresholds), {
    status: "unknown",
    reason: "below-threshold",
    score: -1
  });

  assert.deepEqual(suggestProfileMatch([1, 0], [
    { id: "profile-a", embeddings: [[1, 0]] },
    { id: "profile-b", embeddings: [[0.99, 0.1]] },
    { id: "profile-c", embeddings: [[-0.5, Math.sqrt(0.75)]] }
  ], { minimumSimilarity: 0.9, minimumMargin: 2 }), {
    status: "unknown",
    reason: "ambiguous",
    score: 1,
    candidateProfileIds: ["profile-a", "profile-b"]
  });
});

test("returns unknown when no profiles are enrolled", () => {
  assert.deepEqual(suggestProfileMatch([1, 0], [], syntheticThresholds), {
    status: "unknown",
    reason: "no-enrolled-profiles",
    score: null
  });
});

test("uses the strongest reference vector for a profile", () => {
  assert.equal(suggestProfileMatch([1, 0], [
    { id: "profile-a", embeddings: [[0, 1], [1, 0]] },
    { id: "profile-b", embeddings: [[0, -1]] }
  ], syntheticThresholds).profileId, "profile-a");
});

test("rejects invalid vectors, duplicate profiles, dimensions and missing thresholds", () => {
  assert.throws(() => suggestProfileMatch([0, 0], [], syntheticThresholds), /vecteur nul/);
  assert.throws(() => suggestProfileMatch([1, 0], [
    { id: "profile-a", embeddings: [[1]] }
  ], syntheticThresholds), /même dimension/);
  assert.throws(() => suggestProfileMatch([1, 0], [
    { id: "profile-a", embeddings: [[1, 0]] },
    { id: "profile-a", embeddings: [[0, 1]] }
  ], syntheticThresholds), /double/);
  assert.throws(() => suggestProfileMatch([1, 0], [], undefined), /explicitement/);
});
