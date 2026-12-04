import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { createFaceEngineAdapter } from "../face-engine-contract.js";
import {
  createWorkerTemplateExtractor,
  extractReferenceTemplate,
  FaceReferenceError,
  readAuthorizedMatchingProfiles,
  toMatchingProfiles
} from "../face-engine-bridge.js";
import {
  FACE_MODEL_MANIFEST,
  FaceModelIntegrityError,
  loadVerifiedFaceModels
} from "../face-model-manifest.js";
import {
  assertAnalysisResultSafe,
  assertProtocolVersion,
  assertReferenceTemplate,
  FACE_WORKER_PROTOCOL_VERSION,
  FaceWorkerProtocolError,
  withProtocolVersion
} from "../face-worker-protocol.js";
import { createFaceVault } from "../face-vault.js";
import { isFaceAuthorizationActive } from "../face-profile-references.js";
import { createInsecureTestSealer, createMemoryVaultAdapter } from "./helpers/fake-face-vault.js";

const landmarks = [{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 1.5, y: 2 }, { x: 1, y: 3 }, { x: 2, y: 3 }];
const detection = faceId => ({ faceId, box: { x: 0, y: 0, width: 10, height: 10 }, landmarks });

function createSpyEngine(faceCount) {
  const calls = { detect: 0, embed: 0 };
  const engine = createFaceEngineAdapter({
    id: "synthetic-engine",
    version: "1",
    async detectFaces() {
      calls.detect += 1;
      return Array.from({ length: faceCount }, (_, index) => detection(`face-${index}`));
    },
    async createEmbedding() {
      calls.embed += 1;
      return new Float32Array([0.5, -0.5, 0.25]);
    }
  });
  return { engine, calls };
}

const image = { width: 1, height: 1, data: new Uint8ClampedArray(4) };
const signal = () => new AbortController().signal;

test("aucun embedding n'est calculé sans exactement un visage détecté", async () => {
  for (const [count, code] of [[0, "no-face"], [2, "multiple-faces"], [5, "multiple-faces"]]) {
    const { engine, calls } = createSpyEngine(count);
    await assert.rejects(
      extractReferenceTemplate({ engine, image, signal: signal() }),
      error => error instanceof FaceReferenceError && error.code === code
    );
    assert.deepEqual(calls, { detect: 1, embed: 0 });
  }
});

test("un visage unique donne un gabarit {engine, values} conforme au coffre", async () => {
  const { engine, calls } = createSpyEngine(1);
  const template = await extractReferenceTemplate({ engine, image, signal: signal() });
  assert.deepEqual(calls, { detect: 1, embed: 1 });
  assert.deepEqual(template, { engine: "synthetic-engine@1", values: [0.5, -0.5, 0.25] });
  assertReferenceTemplate(template);
});

test("l'annulation interrompt l'extraction avant l'embedding", async () => {
  const { engine, calls } = createSpyEngine(1);
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(extractReferenceTemplate({ engine, image, signal: controller.signal }), { name: "AbortError" });
  assert.equal(calls.embed, 0);
});

test("l'extracteur du worker décode puis délègue sans conserver l'image", async () => {
  const requests = [];
  const extract = createWorkerTemplateExtractor({
    analyzer: { extractReferenceTemplate: async (item, options) => { requests.push([item, options]); return { engine: "e@1", values: [1] }; } },
    decodeImage: async () => image
  });
  assert.deepEqual(await extract(new ArrayBuffer(1), { signal: signal() }), { engine: "e@1", values: [1] });
  assert.equal(requests[0][0].id, "reference");
  assert.throws(() => createWorkerTemplateExtractor({ analyzer: {}, decodeImage: () => {} }), TypeError);
});

test("le protocole refuse une version inconnue et toute donnée biométrique en sortie d'analyse", () => {
  assertProtocolVersion(withProtocolVersion({ type: "x" }));
  for (const message of [{}, { protocolVersion: FACE_WORKER_PROTOCOL_VERSION + 1 }, null]) {
    assert.throws(() => assertProtocolVersion(message), FaceWorkerProtocolError);
  }
  const safe = [{ faceId: "f", box: { x: 0, y: 0, width: 1, height: 1 }, match: { status: "unknown", reason: "none" } }];
  assertAnalysisResultSafe(safe);
  for (const key of ["embedding", "vector", "values", "template", "pixels", "landmarks"]) {
    assert.throws(() => assertAnalysisResultSafe([{ ...safe[0], match: { status: "unknown", [key]: [1, 2] } }]), FaceWorkerProtocolError);
  }
  assert.throws(() => assertReferenceTemplate({ engine: "e", values: [1], extra: 1 }), FaceWorkerProtocolError);
  assert.throws(() => assertReferenceTemplate({ engine: "e", values: [NaN] }), FaceWorkerProtocolError);
});

test("les gabarits du coffre deviennent des profils, un autre moteur est refusé", () => {
  const templates = [
    { profileId: "u-a", referenceId: "r1", engine: "e@1", values: [1, 0] },
    { profileId: "u-a", referenceId: "r2", engine: "e@1", values: [0, 1] },
    { profileId: "u-b", referenceId: "r1", engine: "e@1", values: [1, 1] }
  ];
  assert.deepEqual(toMatchingProfiles(templates, "e@1"), [
    { id: "u-a", embeddings: [[1, 0], [0, 1]] },
    { id: "u-b", embeddings: [[1, 1]] }
  ]);
  assert.throws(() => toMatchingProfiles(templates, "e@2"), error => error.code === "engine-mismatch");
});

test("seuls les profils à autorisation active alimentent le rapprochement", async () => {
  const vault = createFaceVault({ adapter: createMemoryVaultAdapter(), sealer: createInsecureTestSealer() });
  for (const id of ["u-active", "u-withdrawn", "u-none"]) {
    await vault.putReference(id, "r1", { engine: "e@1", values: [1, 2] });
  }
  const stamp = { noticeVersion: "n", timestamp: "2026-12-04T10:00:00.000Z" };
  const members = [
    { id: "u-active", faceAuthorization: { status: "active", ...stamp } },
    { id: "u-withdrawn", faceAuthorization: { status: "withdrawn", ...stamp } },
    { id: "u-none" }
  ];
  const profiles = await readAuthorizedMatchingProfiles({
    vault, members, expectedEngine: "e@1", isAuthorized: isFaceAuthorizationActive
  });
  assert.deepEqual(profiles, [{ id: "u-active", embeddings: [[1, 2]] }]);
});

const modelDirectory = new URL("./fixtures/face-models/", import.meta.url);
const readModel = file => readFile(fileURLToPath(new URL(file, modelDirectory)))
  .then(buffer => buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength));

test("le chargeur vérifie taille et SHA-256 des modèles contre le manifeste", async () => {
  const models = await loadVerifiedFaceModels({ fetchModel: readModel });
  assert.equal(models.yunetModel.byteLength, FACE_MODEL_MANIFEST.yunet.bytes);
  assert.equal(models.sfaceModel.byteLength, FACE_MODEL_MANIFEST.sface.bytes);

  const tampered = async file => {
    const buffer = await readModel(file);
    new Uint8Array(buffer)[0] ^= 1;
    return buffer;
  };
  await assert.rejects(loadVerifiedFaceModels({ fetchModel: tampered }), FaceModelIntegrityError);
  await assert.rejects(loadVerifiedFaceModels({ fetchModel: async () => new ArrayBuffer(8) }), FaceModelIntegrityError);
  await assert.rejects(loadVerifiedFaceModels({ fetchModel: async () => "not a buffer" }), FaceModelIntegrityError);
  await assert.rejects(loadVerifiedFaceModels({}), TypeError);
});
