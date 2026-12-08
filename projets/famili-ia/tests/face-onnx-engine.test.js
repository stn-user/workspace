import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { after, before, test } from "node:test";
import {
  createYuNetSFaceEngine,
  FACE_YUNET_MAX_DETECTIONS
} from "../face-onnx-engine.js";
import {
  createSyntheticFaceImage,
  duplicateSyntheticImageHorizontally
} from "./fixtures/synthetic-face-image.js";

const modelDirectory = new URL("./fixtures/face-models/", import.meta.url);
let engine;
let yunetModel;
let sfaceModel;

function createSyntheticImage(width, height) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * 4;
      data[offset] = (x * 17 + y * 3) % 256;
      data[offset + 1] = (x * 5 + y * 11) % 256;
      data[offset + 2] = (x * 7 + y * 13) % 256;
      data[offset + 3] = 255;
    }
  }
  return { width, height, data };
}

before(async () => {
  [yunetModel, sfaceModel] = await Promise.all([
    readFile(fileURLToPath(new URL("face_detection_yunet_2023mar.onnx", modelDirectory))),
    readFile(fileURLToPath(new URL("face_recognition_sface_2021dec.onnx", modelDirectory)))
  ]);
  engine = await createYuNetSFaceEngine({
    yunetModel,
    sfaceModel,
    detectorThreshold: 0.9,
    nmsThreshold: 0.3
  });
});

after(async () => {
  await engine?.dispose();
});

test("the ONNX fixtures match their pinned SHA-256 digests", () => {
  assert.equal(
    createHash("sha256").update(yunetModel).digest("hex"),
    "8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4"
  );
  assert.equal(
    createHash("sha256").update(sfaceModel).digest("hex"),
    "0ba9fbfa01b5270c96627c4ef784da859931e02f04419c829e83484087c34e79"
  );
});

test("YuNet runs on synthetic RGBA pixels and returns valid detections", async () => {
  const image = createSyntheticImage(320, 240);
  const faces = await engine.detectFaces(image, { signal: new AbortController().signal });

  assert.ok(Array.isArray(faces));
  for (const face of faces) {
    assert.ok(face.box.x >= 0 && face.box.x + face.box.width <= image.width);
    assert.ok(face.box.y >= 0 && face.box.y + face.box.height <= image.height);
    assert.equal(face.landmarks.length, 5);
    assert.ok(face.landmarks.every(point => Number.isFinite(point.x) && Number.isFinite(point.y)));
  }
});

test("YuNet maps two synthetic detections on a padded image and SFace embeds both", async () => {
  const syntheticEngine = await createYuNetSFaceEngine({
    yunetModel,
    sfaceModel,
    detectorThreshold: 0.3,
    nmsThreshold: 0.3
  });
  try {
    const image = duplicateSyntheticImageHorizontally(createSyntheticFaceImage());
    const faces = await syntheticEngine.detectFaces(image, { signal: new AbortController().signal });
    assert.equal(faces.length, 2);
    const centers = faces.map(face => face.box.x + face.box.width / 2).sort((a, b) => a - b);
    assert.ok(centers[0] < image.width / 2);
    assert.ok(centers[1] > image.width / 2);

    for (const face of faces) {
      assert.ok(face.box.x >= 0 && face.box.x + face.box.width <= image.width);
      assert.ok(face.box.y >= 0 && face.box.y + face.box.height <= image.height);
      assert.equal(face.landmarks.length, 5);
      const embedding = await syntheticEngine.createEmbedding(image, face, {
        signal: new AbortController().signal
      });
      assert.equal(embedding.length, 128);
      assert.ok([...embedding].every(Number.isFinite));
    }
  } finally {
    await syntheticEngine.dispose();
  }
});

test("YuNet applies an explicit cap without exceeding its anchor count", async () => {
  assert.equal(FACE_YUNET_MAX_DETECTIONS, 8400);
  const limitedEngine = await createYuNetSFaceEngine({
    yunetModel,
    sfaceModel,
    detectorThreshold: 0.3,
    nmsThreshold: 0.3,
    maxDetections: 1
  });
  try {
    const image = duplicateSyntheticImageHorizontally(createSyntheticFaceImage());
    const faces = await limitedEngine.detectFaces(image, {
      signal: new AbortController().signal
    });
    assert.equal(faces.length, 1);
  } finally {
    await limitedEngine.dispose();
  }
});

test("SFace aligns a synthetic crop and returns a finite 128-value embedding", async () => {
  const image = createSyntheticImage(160, 160);
  const landmarks = [
    [38.2946, 51.6963],
    [73.5318, 51.5014],
    [56.0252, 71.7366],
    [41.5493, 92.3655],
    [70.7299, 92.2041]
  ].map(([x, y]) => ({ x: x / 112, y: y / 112 }));
  const embedding = await engine.createEmbedding(image, {
    faceId: "synthetic-face",
    box: { x: 20, y: 20, width: 120, height: 120 },
    landmarks
  }, {
    signal: new AbortController().signal
  });

  assert.ok(embedding instanceof Float32Array);
  assert.equal(embedding.length, 128);
  assert.ok([...embedding].every(Number.isFinite));
  assert.ok(Math.hypot(...embedding) > 0);
});

test("the ONNX adapter rejects invalid pixel buffers and requires explicit thresholds", async () => {
  await assert.rejects(engine.detectFaces({
    width: 2,
    height: 2,
    data: new Uint8ClampedArray(3)
  }, {
    signal: new AbortController().signal
  }), /pixels RGBA/);

  await assert.rejects(createYuNetSFaceEngine({
    yunetModel: new Uint8Array([1]),
    sfaceModel: new Uint8Array([1]),
    nmsThreshold: 0.3
  }), /seuil YuNet/);
  await assert.rejects(createYuNetSFaceEngine({
    yunetModel: new Uint8Array([1]),
    sfaceModel: new Uint8Array([1]),
    detectorThreshold: 0.3,
    nmsThreshold: 0.3,
    maxDetections: 0
  }), /limite YuNet/);
});
