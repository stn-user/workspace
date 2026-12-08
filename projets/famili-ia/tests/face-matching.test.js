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
    candidates: [
      { profileId: "profile-a", score: 1 },
      { profileId: "profile-b", score: 0 }
    ]
  });
});

test("keeps below-threshold and ambiguous vectors unknown", () => {
  assert.deepEqual(suggestProfileMatch([-1, 0], [
    { id: "profile-a", embeddings: [[1, 0]] }
  ], syntheticThresholds), {
    status: "unknown",
    reason: "below-threshold",
    score: -1,
    candidates: [{ profileId: "profile-a", score: -1 }]
  });

  const ambiguous = suggestProfileMatch([1, 0], [
    { id: "profile-a", embeddings: [[1, 0]] },
    { id: "profile-b", embeddings: [[0.99, 0.1]] },
    { id: "profile-c", embeddings: [[-0.5, Math.sqrt(0.75)]] }
  ], { minimumSimilarity: 0.9, minimumMargin: 2 });
  assert.equal(ambiguous.status, "unknown");
  assert.equal(ambiguous.reason, "ambiguous");
  assert.equal(ambiguous.score, 1);
  assert.deepEqual(ambiguous.candidateProfileIds, ["profile-a", "profile-b"]);
  assert.deepEqual(ambiguous.candidates.map(candidate => candidate.profileId), [
    "profile-a", "profile-b", "profile-c"
  ]);
  assert.ok(Math.abs(ambiguous.candidates[1].score - 0.99494) < 0.00001);
  assert.ok(Math.abs(ambiguous.candidates[2].score + 0.5) < 0.00001);
});

test("returns unknown when no profiles are enrolled", () => {
  assert.deepEqual(suggestProfileMatch([1, 0], [], syntheticThresholds), {
    status: "unknown",
    reason: "no-enrolled-profiles",
    score: null,
    candidates: []
  });
});

test("retains up to three raw-score candidates regardless of provisional similarity threshold", () => {
  const result = suggestProfileMatch([1, 0], [
    { id: "profile-a", embeddings: [[0.8, 0.6]] },
    { id: "profile-b", embeddings: [[0.7, Math.sqrt(0.51)]] },
    { id: "profile-c", embeddings: [[0.6, 0.8]] },
    { id: "profile-d", embeddings: [[0.5, Math.sqrt(0.75)]] }
  ], syntheticThresholds);
  assert.equal(result.status, "unknown");
  assert.deepEqual(result.candidates.map(candidate => candidate.profileId), [
    "profile-a", "profile-b", "profile-c"
  ]);
  assert.deepEqual(result.candidates.map(candidate => candidate.score), [0.8, 0.7, 0.6]);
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
