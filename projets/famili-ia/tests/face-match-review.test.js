import assert from "node:assert/strict";
import test from "node:test";
import {
  createFaceMatchReview,
  createMemoryAssociationStore,
  FACE_AUTOMATIC_ASSOCIATIONS_QUALIFIED,
  FaceReviewError
} from "../face-match-review.js";
import { FaceWorkerProtocolError } from "../face-worker-protocol.js";

const box = { x: 0, y: 0, width: 10, height: 10 };
const candidate = (faceId, profileId) => ({ faceId, box, match: { status: "candidate", profileId } });
const unknown = (faceId, reason = "below-threshold") => ({ faceId, box, match: { status: "unknown", reason } });
const ambiguous = faceId => ({ faceId, box, match: { status: "unknown", reason: "ambiguous", candidateProfileIds: ["u-a", "u-b"] } });

function setup({ qualified = true, active = ["u-a", "u-b"], store = createMemoryAssociationStore() } = {}) {
  const assigned = [];
  const activeProfiles = new Set(active);
  const review = createFaceMatchReview({
    store,
    qualified: () => qualified,
    isProfileActive: id => activeProfiles.has(id),
    annotations: { assign: async (documentId, profileId) => { assigned.push([documentId, profileId]); } },
    now: () => Date.UTC(2026, 11, 4, 12)
  });
  return { review, assigned, store, activeProfiles };
}

test("tant que E.4 n'est pas qualifiée, aucune association n'est écrite et aucun profil n'est retenu", () => {
  assert.equal(FACE_AUTOMATIC_ASSOCIATIONS_QUALIFIED, false);
  const store = createMemoryAssociationStore();
  const review = createFaceMatchReview({ store, isProfileActive: () => true });
  const summary = review.recordAnalysis({ documentId: "doc-1", faces: [candidate("f1", "u-a"), ambiguous("f2")] });
  assert.deepEqual(summary, { associated: 0, unknown: 1, ambiguous: 1 });
  assert.deepEqual(review.listForDocument("doc-1").associations, []);
  const serialized = JSON.stringify(store.load());
  assert.equal(serialized.includes("u-a"), false);
  assert.equal(serialized.includes("u-b"), false);
});

test("après qualification, un profil actif est associé avec la provenance face-match, sans score", () => {
  const { review, store } = setup();
  const summary = review.recordAnalysis({ documentId: "doc-1", faces: [candidate("f1", "u-a"), candidate("f2", "u-a"), unknown("f3")] });
  assert.deepEqual(summary, { associated: 2, unknown: 1, ambiguous: 0 });
  const listed = review.listForDocument("doc-1");
  assert.equal(listed.associations.length, 1);
  assert.deepEqual(Object.keys(listed.associations[0]).sort(), ["createdAt", "origin", "profileId"]);
  assert.equal(listed.associations[0].origin, "face-match");
  assert.equal(listed.unknownCount, 1);
  const serialized = JSON.stringify(store.load());
  for (const key of ["score", "embedding", "values", "template", "box"]) assert.equal(serialized.includes(`"${key}"`), false);
});

test("un profil inactif n'est jamais associé ; l'ambiguïté et l'inconnu restent sans attribution", () => {
  const { review, assigned } = setup({ active: ["u-b"] });
  const summary = review.recordAnalysis({
    documentId: "doc-1",
    faces: [candidate("f1", "u-a"), ambiguous("f2"), unknown("f3", "no-enrolled-profiles")]
  });
  assert.deepEqual(summary, { associated: 0, unknown: 2, ambiguous: 1 });
  assert.deepEqual(review.listForDocument("doc-1"), {
    documentId: "doc-1", associations: [], unknownCount: 2, ambiguousCount: 1
  });
  assert.deepEqual(assigned, []);
});

test("toute donnée biométrique dans un résultat est refusée", () => {
  const { review } = setup();
  assert.throws(
    () => review.recordAnalysis({ documentId: "d", faces: [{ faceId: "f", box, match: { status: "unknown", embedding: [1] } }] }),
    FaceWorkerProtocolError
  );
  assert.throws(() => review.recordAnalysis({ documentId: "d", faces: [{ box }] }), TypeError);
  assert.deepEqual(review.listDocuments(), []);
});

test("supprimer une association est réversible ; l'annotation manuelle n'est jamais touchée", () => {
  const { review, assigned } = setup();
  review.recordAnalysis({ documentId: "doc-1", faces: [candidate("f1", "u-a")] });
  const { undo } = review.remove("doc-1", "u-a");
  assert.deepEqual(review.listForDocument("doc-1").associations, []);
  undo();
  undo();
  assert.equal(review.listForDocument("doc-1").associations.length, 1);
  assert.throws(() => review.remove("doc-1", "u-zzz"), error => error.code === "not-found");
  assert.deepEqual(assigned, []);
});

test("corriger rejette l'association, bloque sa recréation et attribue la bonne personne manuellement", async () => {
  const { review, assigned } = setup();
  review.recordAnalysis({ documentId: "doc-1", faces: [candidate("f1", "u-a")] });
  await review.correct({ documentId: "doc-1", wrongProfileId: "u-a", rightProfileId: "u-b" });
  assert.deepEqual(assigned, [["doc-1", "u-b"]]);
  assert.deepEqual(review.listForDocument("doc-1").associations, []);

  const summary = review.recordAnalysis({ documentId: "doc-1", faces: [candidate("f1", "u-a")] });
  assert.deepEqual(summary, { associated: 0, unknown: 1, ambiguous: 0 });
  assert.deepEqual(review.listForDocument("doc-1").associations, []);
});

test("un échec de l'attribution manuelle annule la correction", async () => {
  const store = createMemoryAssociationStore();
  const review = createFaceMatchReview({
    store, qualified: () => true, isProfileActive: () => true,
    annotations: { assign: async () => { throw new Error("annotation failed"); } }
  });
  review.recordAnalysis({ documentId: "doc-1", faces: [candidate("f1", "u-a")] });
  await assert.rejects(review.correct({ documentId: "doc-1", wrongProfileId: "u-a", rightProfileId: "u-b" }), /annotation failed/);
  assert.equal(review.listForDocument("doc-1").associations.length, 1);
});

test("les corrections invalides sont refusées sans modification", async () => {
  const { review } = setup();
  review.recordAnalysis({ documentId: "doc-1", faces: [candidate("f1", "u-a")] });
  await assert.rejects(review.correct({ documentId: "doc-1", wrongProfileId: "u-a", rightProfileId: "u-a" }), TypeError);
  await assert.rejects(review.correct({ documentId: "doc-1", wrongProfileId: "u-x" }), error => error.code === "not-found");
  const noPort = createFaceMatchReview({ qualified: () => true, isProfileActive: () => true });
  await assert.rejects(noPort.assignManually({ documentId: "d", profileId: "u-a" }), error => error instanceof FaceReviewError && error.code === "no-annotation-port");
  assert.equal(review.listForDocument("doc-1").associations.length, 1);
});

test("un visage ambigu se départage par attribution manuelle explicite", async () => {
  const { review, assigned } = setup();
  review.recordAnalysis({ documentId: "doc-1", faces: [ambiguous("f1")] });
  assert.equal(assigned.length, 0);
  await review.assignManually({ documentId: "doc-1", profileId: "u-b" });
  assert.deepEqual(assigned, [["doc-1", "u-b"]]);
});

test("le retrait de l'autorisation masque les associations du profil", () => {
  const { review, activeProfiles } = setup();
  review.recordAnalysis({ documentId: "doc-1", faces: [candidate("f1", "u-a")] });
  activeProfiles.delete("u-a");
  assert.deepEqual(review.listForDocument("doc-1").associations, []);
  assert.deepEqual(review.listDocuments(), []);
});

test("une panne du magasin ne modifie rien", () => {
  const base = createMemoryAssociationStore();
  let failing = false;
  const store = { load: () => base.load(), save: snapshot => { if (failing) throw new Error("disk full"); base.save(snapshot); } };
  const { review } = setup({ store });
  review.recordAnalysis({ documentId: "doc-1", faces: [candidate("f1", "u-a")] });
  failing = true;
  assert.throws(() => review.recordAnalysis({ documentId: "doc-2", faces: [candidate("f1", "u-b")] }), error => error.code === "storage-failed");
  assert.throws(() => review.remove("doc-1", "u-a"), error => error.code === "storage-failed");
  failing = false;
  assert.equal(review.listForDocument("doc-1").associations.length, 1);
  assert.deepEqual(review.listForDocument("doc-2").associations, []);
});

test("un magasin illisible échoue explicitement", () => {
  const review = createFaceMatchReview({ store: { load: () => ({ version: 99 }), save() {} }, isProfileActive: () => true });
  assert.throws(() => review.listDocuments(), error => error.code === "corrupted");
});
