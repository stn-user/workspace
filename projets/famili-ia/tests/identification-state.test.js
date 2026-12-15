import assert from "node:assert/strict";
import test from "node:test";
import {
  describeMemberState,
  describeReferenceFailure,
  deriveIdentificationState,
  normalizePhotoHash,
  plural,
  readIdentificationInputs,
  selectAnalysisScope,
  selectMemberPhotos
} from "../identification-state.js";

const hash = char => char.repeat(64);
const person = (id, overrides = {}) => ({ id, name: id, authorization: "active", references: 1, identified: 0, ...overrides });
const group = count => ({ profileId: "u-a", items: Array.from({ length: count }, (_, index) => ({ photoId: `p${index}`, faceNumber: 1, confidence: "medium" })) });
const analysis = (overrides = {}) => ({ analysisId: "analysis-1", automatic: 2, review: 0, unknown: 3, ...overrides });

test("D-R6 : « nouvelles » = jamais analysées ; un réimport à l'identique n'est pas nouveau ; la réanalyse globale est explicite", () => {
  const photos = [
    { id: "a", hash: `sha256:${hash("a")}`, importId: "i1" },
    { id: "a-reimport", hash: hash("a"), importId: "i2" },
    { id: "b", hash: `sha256:${hash("b")}`, importId: "i2" },
    { id: "sans-empreinte", importId: "i2" }
  ];
  const analyzedHashes = [hash("a")];
  const news = selectAnalysisScope({ photos, analyzedHashes });
  assert.deepEqual(news.photoIds, ["b", "sans-empreinte"]);
  assert.deepEqual([news.total, news.newCount, news.alreadyAnalyzed], [2, 2, 2]);
  assert.deepEqual(selectAnalysisScope({ photos, analyzedHashes, scope: "all" }).photoIds, ["a", "a-reimport", "b", "sans-empreinte"]);
  assert.deepEqual(selectAnalysisScope({ photos, analyzedHashes, scope: "import", importId: "i2" }).photoIds, ["a-reimport", "b", "sans-empreinte"]);
  assert.deepEqual(selectAnalysisScope({ photos, analyzedHashes, scope: "selection", selectedIds: ["a"] }).photoIds, ["a"]);
  assert.deepEqual(selectAnalysisScope({ photos, analyzedHashes, scope: "import" }).photoIds, []);
  assert.throws(() => selectAnalysisScope({ scope: "toutes" }), TypeError);
  assert.equal(normalizePhotoHash("SHA256:" + hash("A")), hash("a"));
  assert.equal(normalizePhotoHash("photo.jpg"), null);
});

test("quatre états plus « en cours », dérivés de façon déterministe", () => {
  const photos = [{ id: "a", hash: hash("a") }, { id: "b", hash: hash("b") }];
  const base = { members: [person("u-a")], photos };
  assert.equal(deriveIdentificationState({ ...base, members: [] }).state, "none");
  assert.equal(deriveIdentificationState({ ...base, members: [person("u-a", { references: 0 })] }).state, "none");
  assert.equal(deriveIdentificationState({ ...base, members: [person("u-a", { authorization: "withdrawn" })] }).state, "none");
  assert.equal(deriveIdentificationState(base).state, "ready");
  assert.equal(deriveIdentificationState({ ...base, analysis: analysis(), analyzedHashes: [hash("a")] }).state, "ready");
  assert.equal(deriveIdentificationState({ ...base, analysis: analysis(), analyzedHashes: [hash("a"), hash("b")] }).state, "done");
  assert.equal(deriveIdentificationState({ ...base, analyzedHashes: [hash("a"), hash("b")], reviewGroups: [group(2)] }).state, "review");
  assert.equal(deriveIdentificationState({ ...base, running: true, reviewGroups: [group(1)] }).state, "running");
  assert.deepEqual(deriveIdentificationState(base), deriveIdentificationState(structuredClone(base)));
});

test("D-R7 : après redémarrage (aucune analyse en session), les groupes en attente restent à confirmer", () => {
  const derived = deriveIdentificationState({
    members: [person("u-a")],
    analysis: null,
    analyzedHashes: [hash("a")],
    reviewGroups: [group(3)],
    photos: [{ id: "a", hash: hash("a") }]
  });
  assert.equal(derived.state, "review");
  assert.equal(derived.counters.toConfirm, 3);
  assert.equal(derived.counters.unknown, null);
  assert.equal(derived.title, "3 photos à confirmer");
});

test("les compteurs égalent le résumé d'analyse et les textes respectent le singulier et le pluriel", () => {
  const derived = deriveIdentificationState({
    members: [person("u-a")],
    analysis: analysis({ unknown: 4 }),
    analyzedHashes: [hash("a")],
    associations: [{}, {}, {}],
    reviewGroups: [group(1)],
    photos: [{ id: "a", hash: hash("a") }]
  });
  assert.deepEqual(derived.counters, { recognized: 3, toConfirm: 1, unknown: 4 });
  assert.equal(derived.showSummary, true);
  assert.equal(derived.title, "1 photo à confirmer");
  assert.equal(derived.actionLabel, "Confirmer le groupe");
  assert.equal(deriveIdentificationState({ members: [person("u-a")], reviewGroups: [group(1), group(1)] }).actionLabel, "Confirmer les groupes");

  const ready = n => deriveIdentificationState({ members: [person("u-a")], photos: Array.from({ length: n }, (_, i) => ({ id: `p${i}` })) });
  assert.equal(ready(1).actionLabel, "Analyser 1 nouvelle photo");
  assert.equal(ready(1).text, "1 nouvelle photo peut être analysée, sur cet appareil.");
  assert.equal(ready(120).actionLabel, "Analyser 120 nouvelles photos");
  assert.equal(ready(120).text, "120 nouvelles photos peuvent être analysées, sur cet appareil.");
  assert.equal(ready(0).primaryAction, null);
  assert.equal(plural(0, "photo", "photos"), "0 photos");
  assert.equal(plural(Number.NaN, "photo", "photos"), "0 photos");
});

test("action principale et progression selon l'état", () => {
  const done = deriveIdentificationState({ members: [person("u-a")], analysis: analysis(), analyzedHashes: [hash("a")], photos: [{ id: "a", hash: hash("a") }] });
  assert.deepEqual([done.state, done.primaryAction, done.actionLabel], ["done", "rerun", "Analyser de nouveau"]);
  assert.equal(deriveIdentificationState({ members: [] }).primaryAction, "recognize");

  const running = deriveIdentificationState({ members: [person("u-a")], running: true, progress: { completed: 30, total: 120 } });
  assert.deepEqual(running.progress, { completed: 30, total: 120, percent: 25, text: "30 sur 120 photos · sur cet appareil" });
  assert.equal(running.primaryAction, "cancel");
  assert.equal(running.showSummary, false);
  assert.equal(deriveIdentificationState({ members: [person("u-a")], running: true, progress: { completed: 9, total: 3 } }).progress.completed, 3);
});

test("la lecture de la session n'écrit rien et ne retient ni score ni nom de photo", async () => {
  const calls = [];
  const session = {
    getMemberStatuses: async () => { calls.push("members"); return [person("u-a")]; },
    listAssociations: async () => { calls.push("associations"); return []; },
    getAnalyzedPhotoHashes: async () => { calls.push("analyzed"); return [hash("a")]; },
    describeWithdrawal: async () => { calls.push("impact"); return { references: 1, identifications: 0, corrections: 0 }; },
    getLastAnalysis: () => analysis(),
    getReviewGroups: () => []
  };
  const inputs = await readIdentificationInputs(session, { photos: [{ id: "a", hash: hash("a") }] });
  assert.deepEqual(calls.sort(), ["analyzed", "associations", "impact", "members"]);
  const derived = deriveIdentificationState(inputs);
  assert.equal(derived.state, "done");
  assert.deepEqual(derived.deleteAllImpact, { references: 1, identifications: 0, corrections: 0 });
  assert.equal(/score|gabarit|\.jpg/i.test(JSON.stringify(derived)), false);
});

test("R3 : état d'un membre « À configurer » ou « N photos reconnues »", () => {
  assert.deepEqual(describeMemberState(undefined), { configured: false, label: "À configurer", detail: "Famili-IA ne reconnaît pas encore cette personne." });
  assert.equal(describeMemberState(person("u-a", { authorization: "withdrawn" })).label, "À configurer");
  assert.equal(describeMemberState(person("u-a", { references: 0 })).label, "À configurer");
  assert.equal(describeMemberState(person("u-a")).label, "Prêt à retrouver dans vos photos");
  assert.equal(describeMemberState(person("u-a", { identified: 1 })).label, "1 photo reconnue");
  assert.equal(describeMemberState(person("u-a", { identified: 9 })).detail, "9 photos reconnues · photo de référence prête");
});

test("R3 : photos d'un membre par origine, sans doublon et sans exposer l'empreinte", () => {
  const documents = [
    { id: "d1", name: "plage.jpg", sourceContentHash: `sha256:${hash("a")}`, photoAnnotations: { personIds: ["u-a", "u-b"] } },
    { id: "d2", name: "noel.jpg", sourceContentHash: `sha256:${hash("b")}`, photoAnnotations: { personIds: ["u-b"] } }
  ];
  const associations = [
    { documentId: hash("a"), faceNumber: 1, profileId: "u-a", source: "auto" },
    { documentId: hash("a"), faceNumber: 2, profileId: "u-a", source: "confirmed" },
    { documentId: hash("b"), faceNumber: 1, profileId: "u-a", source: "corrected" },
    { documentId: hash("c"), faceNumber: 1, profileId: "u-a", source: "confirmed" },
    { documentId: hash("a"), faceNumber: 1, profileId: "u-b", source: "auto" }
  ];
  const photos = selectMemberPhotos({ memberId: "u-a", documents, associations });
  assert.deepEqual(photos.auto.map(item => item.label), ["plage.jpg", "Photo hors de cette session"]);
  assert.deepEqual(photos.manual.map(item => item.label), ["plage.jpg"]);
  assert.deepEqual(photos.corrected.map(item => item.label), ["noel.jpg"]);
  assert.equal(photos.auto[1].document, null);
  assert.equal(photos.auto.length, 2, "une photo n'apparaît qu'une fois par origine");
});

test("R4 : chaque échec de référence dit quoi faire, sans détail technique", () => {
  assert.match(describeReferenceFailure({ code: "no-face" }), /Choisissez une photo de face/);
  assert.match(describeReferenceFailure({ code: "multiple-faces" }), /apparaît seule/);
  for (const code of ["too-large", "decode-failed", "unavailable"]) assert.match(describeReferenceFailure({ code }), /Choisissez une autre photo|réimportez/);
  assert.match(describeReferenceFailure({ code: "not-authorized" }), /Cochez son accord/);
  assert.match(describeReferenceFailure({ code: "consent-refused" }), /aucune photo n'a été lue/);
  assert.equal(describeReferenceFailure({ code: "autre", message: "Message métier." }), "Message métier.");
  assert.match(describeReferenceFailure(null), /Réessayez/);
});
