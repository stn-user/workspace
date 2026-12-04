import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { createFaceEnrollment } from "../face-enrollment.js";
import { createFaceMatchReview, createMemoryAssociationStore } from "../face-match-review.js";
import { createFacePurge } from "../face-purge.js";
import { createFaceRevocation, createFaceTaskRegistry } from "../face-revocation.js";
import { createDisabledFaceVault, createFaceVault } from "../face-vault.js";
import { isFaceAuthorizationActive } from "../face-profile-references.js";
import { createInsecureTestSealer, createMemoryVaultAdapter } from "./helpers/fake-face-vault.js";

const box = { x: 0, y: 0, width: 5, height: 5 };
const candidate = (faceId, profileId) => ({ faceId, box, match: { status: "candidate", profileId } });
const template = value => ({ engine: "synthetic-engine@1", values: [value, 0.5] });

async function setup({} = {}) {
  const vault = undefined;
  const family = { "u-a": {}, "u-b": {}, "u-c": {} };
  const manualAnnotations = { "doc-1": ["u-a", "u-b"], "doc-2": ["u-a"] };
  const originalReads = [];
  const profiles = {
    get: id => family[id],
    setAuthorization: async (id, authorization) => { if (family[id]) family[id] = { ...family[id], faceAuthorization: authorization }; }
  };
  const realVault = vault ?? createFaceVault({ adapter: createMemoryVaultAdapter(), sealer: createInsecureTestSealer() });
  const review = createFaceMatchReview({
    store: createMemoryAssociationStore(),
    qualified: () => true,
    isProfileActive: id => isFaceAuthorizationActive(family[id]),
    annotations: { assign: async (documentId, profileId) => { manualAnnotations[documentId] = [...(manualAnnotations[documentId] ?? []), profileId]; } }
  });
  const enrollment = createFaceEnrollment({
    profiles, vault: realVault, extractTemplate: async () => template(1), createReferenceId: (() => { let n = 0; return () => `r${++n}`; })()
  });
  const tasks = createFaceTaskRegistry();
  const purge = createFacePurge({ vault: realVault, review });
  const revocation = createFaceRevocation({
    enrollment, purge, tasks,
    listMembers: () => Object.entries(family).map(([id, member]) => ({ id, ...member })),
    isAuthorized: isFaceAuthorizationActive
  });
  const file = { type: "image/png", size: 4, arrayBuffer: async () => { originalReads.push(1); return new ArrayBuffer(4); } };
  for (const id of ["u-a", "u-b", "u-c"]) {
    await enrollment.authorize(id);
    await enrollment.enroll({ profileId: id, file });
  }
  originalReads.length = 0;
  review.recordAnalysis({ documentId: "doc-1", faces: [candidate("f1", "u-a"), candidate("f2", "u-b")] });
  review.recordAnalysis({ documentId: "doc-2", faces: [candidate("f1", "u-a")] });
  await review.correct({ documentId: "doc-2", wrongProfileId: "u-a" }); // tombstone u-a/doc-2
  const manualBefore = structuredClone(manualAnnotations);
  return { family, manualAnnotations, manualBefore, vault: realVault, review, enrollment, tasks, revocation, originalReads };
}

const profilesOfAssociations = review => review.listProfileIds().sort();

test("le retrait invalide le profil, purge ses références et associations, laisse les autres et les annotations manuelles", async () => {
  const ctx = await setup();
  assert.deepEqual(profilesOfAssociations(ctx.review), ["u-a", "u-b"]);

  const outcome = await ctx.revocation.withdraw("u-a");
  assert.deepEqual(outcome, { cancelledTasks: 0, vaultReferences: 1, associations: 2, errors: [] });
  assert.equal(ctx.family["u-a"].faceAuthorization.status, "withdrawn");
  assert.deepEqual(await ctx.vault.listProfileIds(), ["u-b", "u-c"]);
  assert.deepEqual(profilesOfAssociations(ctx.review), ["u-b"]);
  assert.equal(ctx.review.listForDocument("doc-1").associations.length, 1);
  assert.deepEqual(ctx.manualAnnotations, ctx.manualBefore);
  assert.equal(ctx.originalReads.length, 0);
});

test("l'invalidation précède l'arrêt des tâches et la purge ; une tâche en cours est annulée et attendue", async () => {
  const ctx = await setup();
  const events = [];
  const originalInvalidate = ctx.enrollment.invalidateAuthorization.bind(ctx.enrollment);
  ctx.enrollment.invalidateAuthorization = async id => { events.push("invalidate"); return originalInvalidate(id); };
  let release;
  const completion = new Promise(resolve => { release = resolve; });
  ctx.tasks.track({ cancel: () => events.push("cancel") }, completion.then(() => events.push("task-finished")));
  const originalRemove = ctx.vault.removeProfile.bind(ctx.vault);
  ctx.vault.removeProfile = async id => { events.push("purge-vault"); return originalRemove(id); };

  const pending = ctx.revocation.withdraw("u-b");
  await new Promise(resolve => setTimeout(resolve, 10));
  assert.deepEqual(events, ["invalidate", "cancel"]);
  release();
  const outcome = await pending;
  assert.deepEqual(events, ["invalidate", "cancel", "task-finished", "purge-vault"]);
  assert.equal(outcome.cancelledTasks, 1);
  assert.equal(ctx.tasks.activeCount, 0);
});

test("après retrait, un résultat tardif ne crée aucune association pour le profil retiré", async () => {
  const ctx = await setup();
  await ctx.revocation.withdraw("u-a");
  const summary = ctx.review.recordAnalysis({ documentId: "doc-9", faces: [candidate("f1", "u-a")] });
  assert.deepEqual(summary, { associated: 0, unknown: 1, ambiguous: 0 });
  assert.deepEqual(profilesOfAssociations(ctx.review), ["u-b"]);
});

test("la suppression d'un membre purge ses dérivés par identifiant, sans toucher aux annotations manuelles", async () => {
  const ctx = await setup();
  delete ctx.family["u-b"];
  const outcome = await ctx.revocation.onMemberDeleted("u-b");
  assert.deepEqual(outcome, { cancelledTasks: 0, vaultReferences: 1, associations: 1, errors: [] });
  assert.deepEqual(await ctx.vault.listProfileIds(), ["u-a", "u-c"]);
  assert.deepEqual(profilesOfAssociations(ctx.review), ["u-a"]);
  assert.deepEqual(ctx.manualAnnotations, ctx.manualBefore);
});

test("le nettoyage purge les profils orphelins ou sans autorisation active, et se rejoue sans effet", async () => {
  const ctx = await setup();
  delete ctx.family["u-c"];
  await ctx.enrollment.invalidateAuthorization("u-b");

  const first = await ctx.revocation.cleanup();
  assert.deepEqual(first, { profiles: 2, vaultReferences: 2, associations: 1, errors: [] });
  assert.deepEqual(await ctx.vault.listProfileIds(), ["u-a"]);
  assert.deepEqual(profilesOfAssociations(ctx.review), ["u-a"]);
  assert.deepEqual(await ctx.revocation.cleanup(), { profiles: 0, vaultReferences: 0, associations: 0, errors: [] });
  assert.deepEqual(ctx.manualAnnotations, ctx.manualBefore);
});

test("une panne du coffre est signalée, l'autre étape est tentée, et le nettoyage reprend ensuite", async () => {
  const ctx = await setup();
  const originalRemove = ctx.vault.removeProfile.bind(ctx.vault);
  ctx.vault.removeProfile = async () => { throw Object.assign(new Error("secret detail"), { code: "storage-failed" }); };

  const outcome = await ctx.revocation.withdraw("u-a");
  assert.deepEqual(outcome.errors, [{ step: "vault", code: "storage-failed" }]);
  assert.equal(outcome.associations, 2);
  assert.equal(JSON.stringify(outcome).includes("secret"), false);
  assert.equal(ctx.family["u-a"].faceAuthorization.status, "withdrawn");

  ctx.vault.removeProfile = originalRemove;
  const cleanup = await ctx.revocation.cleanup();
  assert.equal(cleanup.vaultReferences, 1);
  assert.deepEqual(await ctx.vault.listProfileIds(), ["u-b", "u-c"]);
});

test("le coffre désactivé ne bloque pas la purge des associations", async () => {
  const review = createFaceMatchReview({ store: createMemoryAssociationStore(), qualified: () => true, isProfileActive: () => true });
  review.recordAnalysis({ documentId: "doc-1", faces: [candidate("f1", "u-a")] });
  const purge = createFacePurge({ vault: createDisabledFaceVault(), review });
  assert.deepEqual(await purge.purgeProfile("u-a"), { vaultReferences: 0, associations: 1, errors: [] });
  assert.deepEqual(await purge.purgeProfile("u-a"), { vaultReferences: 0, associations: 0, errors: [] });
});

test("seules les données de provenance face-match sont purgées", () => {
  const store = createMemoryAssociationStore();
  store.save({
    version: 1,
    reviews: [],
    associations: [
      { documentId: "d1", profileId: "u-a", origin: "face-match", state: "active", createdAt: "2026-12-04T00:00:00.000Z" },
      { documentId: "d1", profileId: "u-a", origin: "user", state: "active", createdAt: "2026-12-04T00:00:00.000Z" }
    ]
  });
  const review = createFaceMatchReview({ store, isProfileActive: () => true });
  assert.equal(review.purgeProfile("u-a"), 1);
  assert.deepEqual(store.load().associations.map(entry => entry.origin), ["user"]);
  assert.deepEqual(review.listProfileIds(), []);
});

test("les modules de purge n'ont accès ni aux annotations, ni aux fichiers, ni au réseau", async () => {
  for (const file of ["face-purge.js", "face-revocation.js"]) {
    const source = (await readFile(fileURLToPath(new URL(`../${file}`, import.meta.url)), "utf8"))
      .replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
    assert.equal(/^\s*import\s/m.test(source), false, `${file} ne doit rien importer`);
    for (const forbidden of ["photoAnnotations", "annotations", "fetch(", "Filesystem", "unlink", "indexedDB", "localStorage", "state.js"]) {
      assert.equal(source.includes(forbidden), false, `${file} ne doit pas référencer ${forbidden}`);
    }
  }
});

test("le registre de tâches annule toutes les tâches et attend leur fin, même en cas d'échec", async () => {
  const tasks = createFaceTaskRegistry();
  const cancelled = [];
  let rejectTask;
  tasks.track({ cancel: () => cancelled.push("a") }, new Promise((_, reject) => { rejectTask = reject; }));
  tasks.track({ cancel: () => cancelled.push("b") }, Promise.resolve());
  const waiting = tasks.cancelAllAndWait();
  rejectTask(new Error("task failed"));
  assert.equal(await waiting, 2);
  assert.deepEqual(cancelled.sort(), ["a", "b"]);
  assert.equal(tasks.activeCount, 0);
});

test("le coffre liste les profils sans déchiffrer de gabarit", async () => {
  const vault = createFaceVault({ adapter: createMemoryVaultAdapter(), sealer: { seal: async () => ({}), open: async () => { throw new Error("must not open"); } } });
  await vault.putReference("u-a", "r1", template(1));
  await vault.putReference("u-a", "r2", template(2));
  await vault.putReference("u-b", "r1", template(3));
  assert.deepEqual((await vault.listProfileIds()).sort(), ["u-a", "u-b"]);
});
