import assert from "node:assert/strict";
import test from "node:test";
import { createDisabledFaceVault, createFaceVault, FaceVaultError } from "../face-vault.js";
import { FACE_VAULT_SCHEMA_VERSION } from "../face-vault-schema.js";
import { createFaceEnrollment } from "../face-enrollment.js";
import { createActiveFaceAuthorization } from "../face-profile-references.js";
import {
  createInsecureTestSealer,
  createMemoryVaultAdapter,
  TEST_KEY
} from "./helpers/fake-face-vault.js";

const MARKER = 424242.125;
const template = (marker = MARKER) => ({ engine: "synthetic-engine", values: [marker, 0.5, -0.25] });

function setup(options = {}) {
  const adapter = options.adapter ?? createMemoryVaultAdapter(options.snapshot ?? null);
  const vault = createFaceVault({
    adapter,
    sealer: options.sealer ?? createInsecureTestSealer(),
    migrations: options.migrations
  });
  return { adapter, vault };
}

const authorizedOnly = ids => id => ids.includes(id);

test("les références sont séparées par profil et seuls les profils autorisés sont lus", async () => {
  const { vault } = setup();
  await vault.putReference("u-a", "r1", template(1));
  await vault.putReference("u-b", "r1", template(2));
  await vault.putReference("u-a", "r2", template(3));

  const readA = await vault.readCandidateTemplates({ profileIds: ["u-a", "u-b"], isAuthorized: authorizedOnly(["u-a"]) });
  assert.deepEqual(readA.map(entry => [entry.profileId, entry.referenceId, entry.values[0]]), [
    ["u-a", "r1", 1], ["u-a", "r2", 3]
  ]);
  assert.deepEqual(await vault.readCandidateTemplates({ profileIds: ["u-a"], isAuthorized: () => false }), []);
  assert.deepEqual(await vault.readCandidateTemplates({ profileIds: ["u-a"], isAuthorized: () => "yes" }), []);
  assert.equal(await vault.countReferences("u-a"), 2);

  readA[0].values[0] = 999;
  const again = await vault.readCandidateTemplates({ profileIds: ["u-a"], isAuthorized: () => true });
  assert.equal(again[0].values[0], 1);
});

test("le stockage ne contient ni gabarit ni clé en clair", async () => {
  const { adapter, vault } = setup();
  await vault.putReference("u-a", "r1", template());
  const serialized = JSON.stringify(adapter.raw());
  assert.equal(serialized.includes(String(MARKER)), false);
  assert.equal(serialized.includes("synthetic-engine"), false);
  assert.equal(serialized.includes(TEST_KEY), false);
  assert.equal(adapter.raw().schemaVersion, FACE_VAULT_SCHEMA_VERSION);
  assert.equal(JSON.stringify(vault).includes(TEST_KEY), false);
});

test("les associations confirmées sont scellées, filtrées par autorisation et purgées avec le profil", async () => {
  const { adapter, vault } = setup();
  const documentId = "a".repeat(64);
  const association = {
    documentId,
    faceNumber: 1,
    profileId: "u-a",
    createdAt: "2026-12-08T12:00:00.000Z"
  };
  await vault.putAssociation(association);
  await vault.putReference("u-a", "r1", template(1));

  const stored = JSON.stringify(adapter.raw());
  assert.equal(stored.includes(association.createdAt), false);
  assert.equal(stored.includes("face-match"), false);
  assert.equal(stored.includes(String(MARKER)), false);
  assert.equal(adapter.raw().schemaVersion, FACE_VAULT_SCHEMA_VERSION);
  assert.deepEqual(await vault.readAssociations({
    profileIds: ["u-a"],
    isAuthorized: () => true
  }), [{
    schemaVersion: 1,
    ...association,
    origin: "face-match"
  }]);
  assert.deepEqual(await vault.readAssociations({
    profileIds: ["u-a"],
    isAuthorized: () => false
  }), []);

  assert.equal(await vault.removeProfile("u-a"), 1);
  assert.deepEqual(await vault.readAssociations({
    profileIds: ["u-a"],
    isAuthorized: () => true
  }), []);
});

test("une purge complète efface réellement les références et associations", async () => {
  const { adapter, vault } = setup();
  await vault.putReference("u-a", "r1", template());
  await vault.putAssociation({
    documentId: "b".repeat(64),
    faceNumber: 1,
    profileId: "u-a",
    createdAt: "2026-12-08T12:00:00.000Z"
  });
  assert.deepEqual(await vault.clear(), { removedTemplates: 1, removedAssociations: 1 });
  assert.deepEqual(adapter.raw().entries, {});
  assert.deepEqual(adapter.raw().associations, {});
  assert.deepEqual(await vault.clear(), { removedTemplates: 0, removedAssociations: 0 });
});

test("une entrée altérée ou déplacée vers un autre profil échoue fermée", async () => {
  const { adapter, vault } = setup();
  await vault.putReference("u-a", "r1", template(1));
  await vault.putReference("u-b", "r1", template(2));
  const ids = { profileIds: ["u-a", "u-b"], isAuthorized: () => true };

  adapter.tamper(raw => {
    raw.entries["u-a/r1"].sealed = raw.entries["u-b/r1"].sealed;
  });
  await assert.rejects(
    setup({ adapter }).vault.readCandidateTemplates(ids),
    error => error.code === "corrupted"
  );

  const payloadAdapter = createMemoryVaultAdapter();
  await setup({ adapter: payloadAdapter }).vault.putReference("u-a", "r1", template(1));
  payloadAdapter.tamper(raw => { raw.entries["u-a/r1"].sealed.payload = "AAAA"; });
  await assert.rejects(
    setup({ adapter: payloadAdapter }).vault.readCandidateTemplates({ profileIds: ["u-a"], isAuthorized: () => true }),
    error => error instanceof FaceVaultError && error.code === "corrupted"
  );
});

test("une clé incorrecte ne lit rien", async () => {
  const adapter = createMemoryVaultAdapter();
  await createFaceVault({ adapter, sealer: createInsecureTestSealer() }).putReference("u-a", "r1", template());
  const wrongKey = createFaceVault({ adapter, sealer: createInsecureTestSealer("another-synthetic-key") });
  await assert.rejects(
    wrongKey.readCandidateTemplates({ profileIds: ["u-a"], isAuthorized: () => true }),
    error => error.code === "corrupted"
  );
});

test("les gabarits et identifiants invalides sont refusés sans écriture", async () => {
  const { adapter, vault } = setup();
  for (const bad of [null, {}, { engine: "", values: [1] }, { engine: "e", values: [] }, { engine: "e", values: [NaN] }, { engine: "e", values: ["1"] }]) {
    await assert.rejects(vault.putReference("u-a", "r1", bad), error => error.code === "invalid-template");
  }
  await assert.rejects(vault.putReference("../x", "r1", template()), error => error.code === "invalid-id");
  assert.equal(adapter.saves, 0);
});

test("une panne d'écriture ne modifie rien et le coffre reste utilisable", async () => {
  const { adapter, vault } = setup();
  await vault.putReference("u-a", "r1", template(1));
  adapter.failNextSave = true;
  await assert.rejects(vault.putReference("u-a", "r2", template(2)), error => error.code === "storage-failed");
  assert.equal(await vault.countReferences("u-a"), 1);
  assert.equal(Object.keys(adapter.raw().entries).length, 1);
  await vault.putReference("u-a", "r2", template(2));
  assert.equal(await vault.countReferences("u-a"), 2);
});

test("le retrait est idempotent et ne touche que le profil visé", async () => {
  const { vault } = setup();
  await vault.putReference("u-a", "r1", template(1));
  await vault.putReference("u-a", "r2", template(2));
  await vault.putReference("u-b", "r1", template(3));

  assert.equal(await vault.removeReference("u-a", "r1"), true);
  assert.equal(await vault.removeReference("u-a", "r1"), false);
  assert.equal(await vault.removeProfile("u-a"), 1);
  assert.equal(await vault.removeProfile("u-a"), 0);
  assert.equal(await vault.countReferences("u-a"), 0);
  assert.equal(await vault.countReferences("u-b"), 1);
});

test("une migration interrompue laisse l'original intact puis reprend", async () => {
  const legacy = { schemaVersion: 0, entries: {} };
  const adapter = createMemoryVaultAdapter(legacy);
  const migrations = { 0: snapshot => ({ ...snapshot, schemaVersion: 1 }) };

  adapter.failNextSave = true;
  const failing = createFaceVault({ adapter, sealer: createInsecureTestSealer(), migrations });
  await assert.rejects(failing.countReferences("u-a"), error => error.code === "storage-failed");
  assert.deepEqual(adapter.raw(), legacy);

  assert.equal(await failing.countReferences("u-a"), 0);
  assert.equal(adapter.raw().schemaVersion, FACE_VAULT_SCHEMA_VERSION);
});

test("le coffre version 1 migre ses références existantes sans les perdre", async () => {
  const adapter = createMemoryVaultAdapter({ schemaVersion: 1, entries: {} });
  const vault = createFaceVault({ adapter, sealer: createInsecureTestSealer() });
  assert.equal(await vault.countReferences("u-a"), 0);
  assert.equal(adapter.raw().schemaVersion, FACE_VAULT_SCHEMA_VERSION);
  assert.deepEqual(adapter.raw().associations, {});
});

test("version inconnue, migration absente ou coffre illisible sont refusés", async () => {
  for (const [snapshot, code] of [
    [{ schemaVersion: FACE_VAULT_SCHEMA_VERSION + 1, entries: {} }, "unsupported-version"],
    [{ schemaVersion: 0, entries: {} }, "unsupported-version"],
    [{ entries: {} }, "corrupted"],
    [{ schemaVersion: 1, entries: [] }, "corrupted"]
  ]) {
    const { vault } = setup({ snapshot });
    await assert.rejects(vault.countReferences("u-a"), error => error.code === code);
  }
});

test("le coffre par défaut refuse toute écriture mais accepte les retraits", async () => {
  const vault = createDisabledFaceVault();
  await assert.rejects(vault.putReference("u-a", "r1", template()), error => error.code === "disabled");
  assert.equal(await vault.removeProfile("u-a"), 0);
  assert.deepEqual(await vault.readCandidateTemplates({ profileIds: ["u-a"], isAuthorized: () => true }), []);

  const family = { "u-a": {} };
  const enrollment = createFaceEnrollment({
    profiles: {
      get: id => family[id],
      setAuthorization: async (id, authorization) => { family[id] = { faceAuthorization: authorization }; }
    },
    vault,
    extractTemplate: async () => template()
  });
  await enrollment.authorize("u-a");
  const file = { type: "image/png", size: 4, arrayBuffer: async () => new ArrayBuffer(4) };
  await assert.rejects(enrollment.enroll({ profileId: "u-a", file }), error => error.code === "disabled");
  assert.equal(JSON.stringify(family).includes(String(MARKER)), false);
  await enrollment.withdrawAuthorization("u-a");
  assert.equal(family["u-a"].faceAuthorization.status, "withdrawn");
});

test("l'enrôlement et le coffre fictif fonctionnent ensemble, sans trace dans l'état", async () => {
  const { vault } = setup();
  const family = { "u-a": {} };
  const enrollment = createFaceEnrollment({
    profiles: {
      get: id => family[id],
      setAuthorization: async (id, authorization) => { family[id] = { faceAuthorization: authorization }; }
    },
    vault,
    extractTemplate: async () => template()
  });
  await enrollment.authorize("u-a");
  const file = { type: "image/jpeg", size: 4, arrayBuffer: async () => new ArrayBuffer(4) };
  const reference = await enrollment.enroll({ profileId: "u-a", file });
  assert.equal(await vault.countReferences("u-a"), 1);
  assert.equal(JSON.stringify([family, reference]).includes(String(MARKER)), false);
  assert.equal(createActiveFaceAuthorization().status, "active");

  await enrollment.withdrawAuthorization("u-a");
  assert.equal(await vault.countReferences("u-a"), 0);
  assert.deepEqual(
    await vault.readCandidateTemplates({ profileIds: ["u-a"], isAuthorized: id => family[id]?.faceAuthorization?.status === "active" }),
    []
  );
});

test("un rejet d'association est scellé, remplace l'association du visage et part avec le profil", async () => {
  const { adapter, vault } = setup();
  const documentId = "b".repeat(64);
  const base = { documentId, faceNumber: 2, profileId: "u-a", createdAt: "2026-12-12T12:00:00.000Z" };
  await vault.putAssociation(base);
  await vault.putAssociation({ ...base, state: "rejected" });

  const read = () => vault.readAssociations({ profileIds: ["u-a"], isAuthorized: () => true });
  assert.deepEqual((await read()).map(record => record.state), ["rejected"]);
  assert.equal(JSON.stringify(adapter.raw()).includes("rejected"), false);
  await assert.rejects(vault.putAssociation({ ...base, state: "active-ish" }), error => error.code === "invalid-association");

  assert.equal(await vault.removeProfile("u-a"), 0);
  assert.deepEqual(await read(), []);
});

test("la provenance, l'analyse et le niveau de confiance sont scellés ; écriture et retrait groupés ; valeurs invalides refusées", async () => {
  const { adapter, vault } = setup();
  const base = { faceNumber: 1, profileId: "u-a", createdAt: "2026-12-12T12:00:00.000Z" };
  const first = "c".repeat(64);
  const second = "d".repeat(64);
  await vault.putAssociations([
    { ...base, documentId: first, source: "auto", analysisId: "analysis-1", confidence: "high" },
    { ...base, documentId: second, source: "auto", analysisId: "analysis-1", confidence: "high" }
  ]);
  const read = () => vault.readAssociations({ profileIds: ["u-a"], isAuthorized: () => true });
  assert.deepEqual((await read()).map(record => [record.source, record.analysisId, record.confidence]),
    [["auto", "analysis-1", "high"], ["auto", "analysis-1", "high"]]);
  assert.equal(JSON.stringify(adapter.raw()).includes("analysis-1"), false);
  await assert.rejects(vault.putAssociation({ ...base, documentId: first, source: "manual" }), error => error.code === "invalid-association");
  await assert.rejects(vault.putAssociation({ ...base, documentId: first, confidence: 0.9 }), error => error.code === "invalid-association");
  assert.equal(await vault.removeAssociations([{ documentId: first, faceNumber: 1 }, { documentId: second, faceNumber: 1 }]), 2);
  assert.deepEqual(await read(), []);
});

test("D-R6 : les empreintes des photos analysées sont scellées, idempotentes, invalides refusées et purgées avec la dernière référence", async () => {
  const { adapter, vault } = setup();
  const first = "a".repeat(64);
  const second = "b".repeat(64);
  assert.equal(await vault.addAnalyzedPhotos([first]), 0, "sans référence, rien n'est conservé");
  await vault.putReference("u-a", "r1", template());
  await vault.putReference("u-b", "r1", template(2));
  assert.equal(await vault.addAnalyzedPhotos([first, second]), 2);
  assert.equal(await vault.addAnalyzedPhotos([first]), 0);
  assert.deepEqual((await vault.readAnalyzedPhotos()).sort(), [first, second]);
  assert.equal(JSON.stringify(adapter.raw()).includes(first), false);
  await assert.rejects(vault.addAnalyzedPhotos(["photo.jpg"]), error => error.code === "invalid-analyzed");

  await vault.removeProfile("u-a");
  assert.equal((await vault.readAnalyzedPhotos()).length, 2);
  await vault.removeReference("u-b", "r1");
  assert.deepEqual(await vault.readAnalyzedPhotos(), []);
  assert.equal("analyzed" in adapter.raw(), false);
});

test("D-R6 : la réanalyse globale et « Tout supprimer » effacent les empreintes ; une liste altérée échoue fermée", async () => {
  const { adapter, vault } = setup();
  const hash = "c".repeat(64);
  await vault.putReference("u-a", "r1", template());
  await vault.addAnalyzedPhotos([hash]);
  assert.equal(await vault.clearAnalyzedPhotos(), true);
  assert.equal(await vault.clearAnalyzedPhotos(), false);

  await vault.addAnalyzedPhotos([hash]);
  assert.deepEqual(await vault.clear(), { removedTemplates: 1, removedAssociations: 0 });
  assert.equal("analyzed" in adapter.raw(), false);

  await vault.putReference("u-a", "r1", template());
  await vault.addAnalyzedPhotos([hash]);
  adapter.tamper(snapshot => { snapshot.analyzed.sealed.payload = Buffer.from("altéré").toString("base64"); });
  const fresh = createFaceVault({ adapter, sealer: createInsecureTestSealer() });
  await assert.rejects(fresh.readAnalyzedPhotos(), error => error.code === "corrupted");
  assert.deepEqual(await createDisabledFaceVault().readAnalyzedPhotos(), []);
});

test("D-R7 : propositions en attente scellées, sans score, filtrées par autorisation, remplacées par photo et purgées avec le profil", async () => {
  const { adapter, vault } = setup();
  const a = "a".repeat(64);
  const b = "b".repeat(64);
  const item = (documentId, faceNumber, profileId = "u-a", confidence = "medium") => ({ documentId, faceNumber, profileId, confidence });
  assert.equal(await vault.setPendingProposals({ documentIds: [a], proposals: [item(a, 1)] }), 0, "sans référence, rien n'est conservé");
  await vault.putReference("u-a", "r1", template());
  await vault.putReference("u-b", "r1", template(2));
  assert.equal(await vault.setPendingProposals({ documentIds: [a, b], proposals: [item(a, 1), item(a, 2, "u-b"), item(b, 1)] }), 3);
  assert.equal(JSON.stringify(adapter.raw()).includes(a), false);
  const read = ids => vault.readPendingProposals({ profileIds: ["u-a", "u-b"], isAuthorized: id => ids.includes(id) });
  assert.equal((await read(["u-a", "u-b"])).length, 3);
  assert.deepEqual((await read(["u-b"])).map(entry => entry.profileId), ["u-b"]);

  assert.equal(await vault.setPendingProposals({ documentIds: [a], proposals: [item(a, 1, "u-b", "high")] }), 1);
  assert.deepEqual((await read(["u-a", "u-b"])).map(entry => `${entry.documentId[0]}${entry.faceNumber}${entry.profileId}${entry.confidence}`).sort(),
    ["a1u-bhigh", "b1u-amedium"]);
  await assert.rejects(vault.setPendingProposals({ documentIds: [a], proposals: [{ ...item(a, 1), score: 0.9 }] }), error => error.code === "invalid-pending");
  await assert.rejects(vault.setPendingProposals({ documentIds: [a], proposals: [item("photo.jpg", 1)] }), error => error.code === "invalid-pending");

  assert.equal(await vault.removePendingProposals([{ documentId: a, faceNumber: 1 }]), 1);
  assert.equal(await vault.removePendingProposals([{ documentId: a, faceNumber: 1 }]), 0);
  await vault.setPendingProposals({ documentIds: [a], proposals: [item(a, 1, "u-b")] });
  await vault.removeProfile("u-b");
  assert.deepEqual((await read(["u-a", "u-b"])).map(entry => entry.profileId), ["u-a"]);
  await vault.removeProfile("u-a");
  assert.equal("pending" in adapter.raw(), false);
  assert.deepEqual(await createDisabledFaceVault().readPendingProposals({ profileIds: [], isAuthorized: () => true }), []);
});
