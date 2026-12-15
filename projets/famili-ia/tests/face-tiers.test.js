import assert from "node:assert/strict";
import test from "node:test";
import { FACE_TIER_THRESHOLDS, classifyFaceTier } from "../face-tiers.js";

const candidates = (...scores) => scores.map((score, index) => ({ profileId: `p${index + 1}`, score }));

test("FACE-011 : seuils provisoires des paliers", () => {
  assert.deepEqual(FACE_TIER_THRESHOLDS.automatic, { minimumSimilarity: 0.6, minimumMargin: 0.1 });
  assert.deepEqual(FACE_TIER_THRESHOLDS.review, { minimumSimilarity: 0.35, minimumMargin: 0.05 });
});

test("palier 1 aux bornes : similarité 0,60 et marge 0,10 inclus", () => {
  assert.equal(classifyFaceTier(candidates(0.6, 0.5)).tier, "automatic");
  assert.equal(classifyFaceTier(candidates(0.7, 0.6)).tier, "automatic");
  assert.equal(classifyFaceTier(candidates(0.8)).tier, "automatic");
  assert.equal(classifyFaceTier(candidates(0.59, 0.2)).tier, "review");
  assert.equal(classifyFaceTier(candidates(0.8, 0.75)).tier, "review");
});

test("palier 2 aux bornes : similarité 0,35 et marge 0,05 inclus ; sinon inconnu", () => {
  assert.equal(classifyFaceTier(candidates(0.35, 0.3)).tier, "review");
  assert.equal(classifyFaceTier(candidates(0.349, 0.1)).tier, "unknown");
  assert.equal(classifyFaceTier(candidates(0.5, 0.46)).tier, "unknown");
  assert.deepEqual(classifyFaceTier([]), { tier: "unknown", profileId: null, margin: null });
});

test("le meilleur candidat est retenu quel que soit l'ordre fourni", () => {
  assert.equal(classifyFaceTier([{ profileId: "x", score: 0.2 }, { profileId: "y", score: 0.9 }]).profileId, "y");
});
