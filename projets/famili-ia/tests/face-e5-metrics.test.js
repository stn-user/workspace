import assert from "node:assert/strict";
import { test } from "node:test";
import { summarizeFaceE5Batch } from "../face-e5-metrics.js";

function image(index, overrides = {}) {
  return {
    index,
    fileReadMs: 1,
    imageDecodeMs: 2,
    canvasDrawMs: 1,
    pixelReadbackMs: 1,
    decoderOtherMs: 0,
    yunetMs: 5,
    sfaceMs: 3,
    workerProcessingMs: 10,
    workerRoundTripMs: 12,
    progressUiMs: 1,
    endToEndMs: 30,
    ...overrides
  };
}

test("the E.5 profile reports per-image statistics and exclusive ranked stage shares", () => {
  const metrics = summarizeFaceE5Batch({
    images: [
      image(1, { endToEndMs: 20 }),
      image(2, { fileReadMs: 3, endToEndMs: 30 }),
      image(3, { imageDecodeMs: 8, endToEndMs: 40 })
    ],
    batchMs: 140,
    workerCleanupMs: 5,
    uiStateMs: 1
  });

  assert.equal(metrics.imageCount, 3);
  assert.equal(metrics.meanPerImageMs, 30);
  assert.equal(metrics.medianPerImageMs, 30);
  assert.equal(metrics.perImage.length, 3);
  assert.equal(metrics.stages[0].rank, 1);
  assert.ok(metrics.stages[0].totalMs >= metrics.stages[1].totalMs);
  assert.ok(Math.abs(metrics.stages.reduce((total, stage) => total + stage.percentOfBatch, 0) - 100) < 0.2);
  assert.equal(metrics.timingResidualAnomaly, false);
});

test("a no-face image leaves SFace time at zero without hiding the unassigned residual", () => {
  const metrics = summarizeFaceE5Batch({
    images: [image(1, {
      sfaceMs: 0,
      workerProcessingMs: 5,
      workerRoundTripMs: 6,
      endToEndMs: 12
    })],
    batchMs: 20,
    workerCleanupMs: 2,
    uiStateMs: 0
  });
  const sface = metrics.stages.find(stage => stage.key === "sfaceMs");

  assert.equal(sface.totalMs, 0);
  assert.equal(metrics.timingResidualMs, 6);
  assert.equal(metrics.timingResidualAnomaly, false);
});
