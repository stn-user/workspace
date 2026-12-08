import assert from "node:assert/strict";
import test from "node:test";
import { createAndroidFaceVault } from "../face-vault-android.js";
import { FaceVaultError } from "../face-vault.js";
import { FACE_VAULT_SCHEMA_VERSION } from "../face-vault-schema.js";

const MARKER = 987654.25;
const template = { engine: "synthetic-engine", values: [MARKER, -0.5, 0.125] };

function createMockPlugin() {
  let snapshot = null;
  const contexts = new Map();
  return {
    async loadSnapshot() {
      return { snapshot };
    },
    async saveSnapshot(input) {
      snapshot = input.snapshot;
    },
    async seal({ plaintext, context }) {
      contexts.set(plaintext, context);
      return { version: 1, iv: "AA==", ciphertext: plaintext };
    },
    async open({ sealed, context }) {
      if (contexts.get(sealed.ciphertext) !== context) {
        throw Object.assign(new Error("synthetic authentication failure"), { code: "INTEGRITY_FAILURE" });
      }
      return { plaintext: sealed.ciphertext };
    },
    getSnapshot() {
      return snapshot;
    }
  };
}

test("the Android adapter stores and reloads a vault through a mocked native provider", async () => {
  const plugin = createMockPlugin();
  const vault = createAndroidFaceVault({ plugin, platform: "android" });

  await vault.putReference("profile-1", "reference-1", template);
  const association = {
    documentId: "a".repeat(64),
    faceNumber: 1,
    profileId: "profile-1",
    createdAt: "2026-12-08T12:00:00.000Z"
  };
  await vault.putAssociation(association);
  const serialized = plugin.getSnapshot();
  assert.equal(serialized.includes(String(MARKER)), false);
  assert.equal(JSON.parse(serialized).schemaVersion, FACE_VAULT_SCHEMA_VERSION);

  const reopenedVault = createAndroidFaceVault({ plugin, platform: "android" });
  const [stored] = await reopenedVault.readCandidateTemplates({
    profileIds: ["profile-1"],
    isAuthorized: () => true
  });
  assert.equal(stored.values[0], MARKER);
  assert.deepEqual(await reopenedVault.readAssociations({
    profileIds: ["profile-1"],
    isAuthorized: () => true
  }), [{ schemaVersion: 1, ...association, origin: "face-match" }]);
});

test("the native provider is limited to Android", () => {
  assert.throws(
    () => createAndroidFaceVault({ plugin: createMockPlugin(), platform: "web" }),
    error => error instanceof FaceVaultError && error.code === "unsupported-platform"
  );
});

test("a missing Keystore key remains an explicit vault error", async () => {
  const plugin = createMockPlugin();
  const vault = createAndroidFaceVault({ plugin, platform: "android" });
  await vault.putReference("profile-1", "reference-1", template);
  plugin.open = async () => {
    throw Object.assign(new Error("synthetic missing key"), { code: "KEY_UNAVAILABLE" });
  };

  await assert.rejects(
    vault.readCandidateTemplates({ profileIds: ["profile-1"], isAuthorized: () => true }),
    error => error instanceof FaceVaultError && error.code === "key-unavailable"
  );
});
