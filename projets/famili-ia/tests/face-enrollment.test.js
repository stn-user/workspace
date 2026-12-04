import assert from "node:assert/strict";
import test from "node:test";
import { createFaceEnrollment } from "../face-enrollment.js";
import {
  createActiveFaceAuthorization,
  FaceProfileError,
  normalizeFaceAuthorization,
  selectFaceCandidateProfileIds
} from "../face-profile-references.js";

const TEMPLATE_MARKER = "SYNTHETIC-TEMPLATE-MARKER";
const PHOTO_MARKER = "SYNTHETIC-PHOTO-MARKER";

function syntheticFile({ type = "image/jpeg", size = 8 } = {}) {
  const bytes = new Uint8Array(size).fill(7);
  return { type, size: bytes.length, arrayBuffer: async () => bytes.buffer, marker: PHOTO_MARKER };
}

function setup({ extractTemplate, members = { "u-a": {}, "u-b": { name: "Synthetic B" } } } = {}) {
  const family = structuredClone(members);
  const stored = new Map();
  const reads = [];
  const profiles = {
    get: id => family[id],
    setAuthorization: async (id, authorization) => {
      family[id] = { ...family[id], faceAuthorization: normalizeFaceAuthorization(authorization) };
    }
  };
  const vault = {
    putReference: async (profileId, referenceId, template) => {
      stored.set(`${profileId}/${referenceId}`, template);
    },
    removeReference: async (profileId, referenceId) => stored.delete(`${profileId}/${referenceId}`),
    removeProfile: async profileId => {
      for (const key of [...stored.keys()]) if (key.startsWith(`${profileId}/`)) stored.delete(key);
    }
  };
  const enrollment = createFaceEnrollment({
    profiles,
    vault,
    extractTemplate: extractTemplate ?? (async (bytes) => {
      reads.push(bytes.byteLength);
      return { vector: [1, 0], marker: TEMPLATE_MARKER };
    }),
    createReferenceId: (() => { let n = 0; return () => `ref-${++n}`; })()
  });
  return { enrollment, family, stored, reads };
}

test("un profil sans autorisation active n'est jamais candidat ni enrôlable", async () => {
  const { enrollment, family, stored, reads } = setup();
  await assert.rejects(
    enrollment.enroll({ profileId: "u-a", file: syntheticFile() }),
    error => error instanceof FaceProfileError && error.code === "not-authorized"
  );
  assert.deepEqual([reads, [...stored.keys()]], [[], []]);
  assert.deepEqual(selectFaceCandidateProfileIds(Object.values(family)), []);

  await enrollment.authorize("u-a");
  await enrollment.withdrawAuthorization("u-a");
  assert.equal(family["u-a"].faceAuthorization.status, "withdrawn");
  assert.deepEqual(selectFaceCandidateProfileIds([{ id: "u-a", ...family["u-a"] }]), []);
});

test("l'enrôlement exige une photo valide et n'enregistre que dans le coffre", async () => {
  const { enrollment, family, stored } = setup();
  await enrollment.authorize("u-a");
  for (const file of [syntheticFile({ type: "image/gif" }), syntheticFile({ size: 0 }), null]) {
    await assert.rejects(enrollment.enroll({ profileId: "u-a", file }), FaceProfileError);
  }
  assert.equal(stored.size, 0);

  const reference = await enrollment.enroll({ profileId: "u-a", file: syntheticFile() });
  assert.deepEqual(reference, { profileId: "u-a", referenceId: "ref-1" });
  assert.equal(stored.size, 1);
  const serializedState = JSON.stringify(family);
  assert.equal(serializedState.includes(TEMPLATE_MARKER), false);
  assert.equal(serializedState.includes(PHOTO_MARKER), false);
  assert.deepEqual(Object.keys(family["u-a"].faceAuthorization).sort(), ["noticeVersion", "status", "timestamp"]);
});

test("annuler avant le coffre n'écrit rien", async () => {
  const controller = new AbortController();
  const { enrollment, stored } = setup({
    extractTemplate: async () => { controller.abort(); return { marker: TEMPLATE_MARKER }; }
  });
  await enrollment.authorize("u-a");
  await assert.rejects(
    enrollment.enroll({ profileId: "u-a", file: syntheticFile(), signal: controller.signal }),
    error => error.name === "AbortError" && error.code === "cancelled"
  );
  assert.equal(stored.size, 0);

  const alreadyAborted = new AbortController();
  alreadyAborted.abort();
  await assert.rejects(enrollment.enroll({ profileId: "u-a", file: syntheticFile(), signal: alreadyAborted.signal }));
  assert.equal(stored.size, 0);
});

test("un retrait pendant le calcul empêche l'écriture de la référence", async () => {
  let enrollment;
  const setupResult = setup({
    extractTemplate: async () => {
      await enrollment.withdrawAuthorization("u-a");
      return { marker: TEMPLATE_MARKER };
    }
  });
  enrollment = setupResult.enrollment;
  await enrollment.authorize("u-a");
  await assert.rejects(
    enrollment.enroll({ profileId: "u-a", file: syntheticFile() }),
    error => error.code === "not-authorized"
  );
  assert.equal(setupResult.stored.size, 0);
});

test("le retrait supprime les références du profil et laisse celles des autres", async () => {
  const { enrollment, stored } = setup();
  await enrollment.authorize("u-a");
  await enrollment.authorize("u-b");
  await enrollment.enroll({ profileId: "u-a", file: syntheticFile() });
  const second = await enrollment.enroll({ profileId: "u-a", file: syntheticFile() });
  await enrollment.enroll({ profileId: "u-b", file: syntheticFile() });

  await enrollment.removeReference("u-a", second.referenceId);
  assert.deepEqual([...stored.keys()].sort(), ["u-a/ref-1", "u-b/ref-3"]);
  await enrollment.withdrawAuthorization("u-a");
  assert.deepEqual([...stored.keys()], ["u-b/ref-3"]);
});

test("l'autorisation refuse toute clé hors statut, version et horodatage", () => {
  const valid = createActiveFaceAuthorization({ now: () => Date.UTC(2026, 11, 4) });
  assert.equal(normalizeFaceAuthorization(valid).status, "active");
  assert.throws(() => normalizeFaceAuthorization({ ...valid, embedding: [1] }), FaceProfileError);
  assert.throws(() => normalizeFaceAuthorization({ ...valid, status: "pending" }), FaceProfileError);
  assert.equal(normalizeFaceAuthorization(undefined), null);
});
