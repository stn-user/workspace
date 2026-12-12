import assert from "node:assert/strict";
import test from "node:test";
import { ALWAYS_AVAILABLE, describeDeviceCapabilities, describeVaultFailure } from "../device-capabilities.js";

const find = (view, id) => view.items.find(entry => entry.id === id);
const ready = { state: "ready", localAi: null };

test("modèle absent, moteur éteint et appareil sans moteur ont chacun un motif propre", () => {
  const causes = {
    "model-missing": "model-missing",
    unreachable: "engine-unreachable",
    unsupported: "device-unsupported"
  };
  for (const [state, cause] of Object.entries(causes)) {
    const writing = find(describeDeviceCapabilities({ writing: { state } }), "writing");
    assert.equal(writing.state, "unavailable", state);
    assert.equal(writing.cause, cause, state);
    assert.match(writing.remains, /règles locales/);
  }
});

test("appareil non qualifié et manque de mémoire se distinguent ; le manque de mémoire est passager", () => {
  const notQualified = find(describeDeviceCapabilities({ writing: { state: "qualification-required", localAi: { state: "needs-qualification" } } }), "writing");
  assert.equal(notQualified.cause, "not-qualified");
  assert.equal(notQualified.transient, false);
  const lowMemory = find(describeDeviceCapabilities({
    writing: { state: "qualification-required", localAi: { state: "unavailable", reason: "low-memory" } }
  }), "writing");
  assert.equal(lowMemory.cause, "low-memory");
  assert.equal(lowMemory.transient, true);
  assert.match(lowMemory.message, /mémoire/);
  const slow = find(describeDeviceCapabilities({
    writing: { state: "qualification-required", localAi: { state: "unavailable", reason: "threshold-exceeded" } }
  }), "writing");
  assert.deepEqual([slow.cause, slow.transient], ["not-qualified", false]);
});

test("un moteur prêt est disponible, avec limites si la qualification est limitée", () => {
  assert.equal(find(describeDeviceCapabilities({ writing: ready }), "writing").state, "available");
  const limited = find(describeDeviceCapabilities({ writing: { state: "ready", localAi: { state: "limited" } } }), "writing");
  assert.equal(limited.state, "limited");
});

test("la recherche visuelle explique la mémoire insuffisante et le modèle absent sans le confondre avec un choix", () => {
  const visual = status => find(describeDeviceCapabilities({ visual: status }), "visual");
  assert.deepEqual([visual({ status: "incompatible", reason: "low-memory" }).cause, visual({ status: "incompatible", reason: "low-memory" }).transient], ["low-memory", true]);
  assert.equal(visual({ status: "incompatible", reason: "model-missing" }).cause, "model-missing");
  assert.equal(visual({ status: "incompatible" }).cause, "device-incompatible");
  assert.equal(visual({ status: "user-disabled" }).state, "off");
  assert.equal(visual({ status: "indexing" }).state, "checking");
  assert.equal(visual(null).cause, "not-initialized");
});

test("une panne du coffre est explicite, sans détail technique, et laisse le reste disponible", () => {
  const faces = find(describeDeviceCapabilities({ faces: { mounted: true, vaultCode: "key-unavailable" } }), "faces");
  assert.deepEqual([faces.state, faces.cause], ["unavailable", "vault-key-unavailable"]);
  assert.match(faces.message, /clé du coffre/);
  assert.match(faces.remains, /annotations manuelles/);
  assert.equal(find(describeDeviceCapabilities({ faces: { mounted: true, vaultCode: null } }), "faces").state, "available");
  assert.equal(find(describeDeviceCapabilities({ faces: { mounted: false } }), "faces").state, "off");
  assert.equal(find(describeDeviceCapabilities({ faces: { mounted: true, vaultCode: "disabled" } }), "faces").state, "off");
  assert.equal(describeVaultFailure("inconnu"), "Le coffre est indisponible.");
  assert.doesNotMatch(describeVaultFailure("storage-failed"), /secret|stack/i);
});

test("la vue liste les fonctions dégradées et garde toujours la recherche, les annotations, l'export et la suppression", () => {
  const view = describeDeviceCapabilities({
    writing: { state: "model-missing" },
    visual: { status: "incompatible", reason: "low-memory" },
    faces: { mounted: true, vaultCode: "corrupted" }
  });
  assert.deepEqual(view.degraded, ["writing", "visual", "faces"]);
  assert.equal(view.alwaysAvailable, ALWAYS_AVAILABLE);
  for (const expected of [/Recherche/, /Annotations/, /Timeline/, /Export et suppression/]) {
    assert.ok(ALWAYS_AVAILABLE.some(text => expected.test(text)), String(expected));
  }
});
