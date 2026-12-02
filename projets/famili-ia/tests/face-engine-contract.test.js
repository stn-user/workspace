import assert from "node:assert/strict";
import test from "node:test";
import { createFaceEngineAdapter } from "../face-engine-contract.js";

const syntheticFace = {
  faceId: "synthetic-face-1",
  box: { x: 10, y: 12, width: 40, height: 50 },
  landmarks: [
    { x: 18, y: 25 }, { x: 40, y: 25 }, { x: 29, y: 35 },
    { x: 21, y: 45 }, { x: 37, y: 45 }
  ]
};

function fakeAdapter(overrides = {}) {
  return {
    id: "synthetic-engine",
    version: "test-1",
    async detectFaces(_image, { signal }) {
      assert.equal(signal.aborted, false);
      return [structuredClone(syntheticFace)];
    },
    async createEmbedding(_image, face, { signal }) {
      assert.equal(signal.aborted, false);
      assert.equal(face.faceId, syntheticFace.faceId);
      return new Float32Array([1, 0]);
    },
    ...overrides
  };
}

test("normalizes synthetic detections and embeddings through the adapter contract", async () => {
  const engine = createFaceEngineAdapter(fakeAdapter());
  const signal = new AbortController().signal;
  const image = { synthetic: true };

  assert.deepEqual(await engine.detectFaces(image, { signal }), [syntheticFace]);
  const embedding = await engine.createEmbedding(image, syntheticFace, { signal });
  assert.ok(embedding instanceof Float32Array);
  assert.deepEqual([...embedding], [1, 0]);
  assert.equal(engine.id, "synthetic-engine");
  assert.equal(engine.version, "test-1");
});

test("rejects incomplete engine adapters and malformed detections", async () => {
  assert.throws(() => createFaceEngineAdapter({}), /identifiant, sa version/);
  const engine = createFaceEngineAdapter(fakeAdapter({
    async detectFaces() {
      return [{ ...syntheticFace, landmarks: [] }];
    }
  }));
  await assert.rejects(engine.detectFaces({ synthetic: true }, {
    signal: new AbortController().signal
  }), /cinq points faciaux/);
});

test("rejects duplicate detections, invalid embeddings and use after disposal", async () => {
  const engine = createFaceEngineAdapter(fakeAdapter({
    async detectFaces() {
      return [syntheticFace, syntheticFace];
    },
    async createEmbedding() {
      return [0, 0];
    }
  }));
  const signal = new AbortController().signal;
  await assert.rejects(engine.detectFaces({ synthetic: true }, { signal }), /double/);
  await assert.rejects(engine.createEmbedding({ synthetic: true }, syntheticFace, { signal }), /ne peut pas être nul/);
  await engine.dispose();
  await engine.dispose();
  await assert.rejects(engine.detectFaces({ synthetic: true }, { signal }), /fermé/);
});

test("passes cancellation to the adapter and discards results after abort", async () => {
  const controller = new AbortController();
  const engine = createFaceEngineAdapter(fakeAdapter({
    async detectFaces(_image, { signal }) {
      assert.equal(signal, controller.signal);
      controller.abort();
      return [syntheticFace];
    }
  }));

  await assert.rejects(engine.detectFaces({ synthetic: true }, {
    signal: controller.signal
  }), { name: "AbortError" });
});
