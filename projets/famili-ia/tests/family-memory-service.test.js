import assert from "node:assert/strict";
import test from "node:test";
import { createFamilyMemoryService } from "../family-memory-service.js";
import { searchMomentsLife } from "../moments-life-search.js";
import { momentsLifeEvaluationCases, momentsLifeMembers, momentsLifePhotos } from "./moments-life-corpus.js";

const HASH_A = "a".repeat(64);
const HASH_B = "b".repeat(64);
const active = { status: "active", noticeVersion: "v1", timestamp: "2026-12-01T00:00:00.000Z" };

const annotations = (personIds, extra = {}) => ({
  schemaVersion: 1, personIds, eventTags: [], captureDateOverride: null, placeLabel: null, placeSource: null, source: "user", ...extra
});
const dated = (localDateTime, offsetMinutes = 60) => ({
  captureDate: { localDateTime, offsetMinutes, source: { kind: "exif", field: "DateTimeOriginal" } }
});
const photo = (id, extra = {}) => ({ id, name: `${id}.jpg`, type: "Image", isLocal: true, ...extra });

const family = [
  { id: "u-alex", name: "Alex", birthDate: "2015-03-02", faceAuthorization: active },
  { id: "u-mina", name: "Mina", birthDate: null, faceAuthorization: active },
  { id: "u-sam", name: "Sam", birthDate: null }
];
const groups = [{ id: "g-duo", label: "Alex et Mina", memberIds: ["u-alex", "u-mina"] }];
const photos = [
  photo("p1", { photoAnnotations: annotations(["u-alex", "u-mina"], { eventTags: ["Vacances"], placeLabel: "Plage", placeSource: "user" }), photoMetadata: dated("2024-07-14T10:00:00"), importedAt: "2025-01-02T10:00:00Z" }),
  photo("p2", { photoAnnotations: annotations(["u-alex"]), photoMetadata: dated("2024-08-01T10:00:00"), importedAt: "2025-01-02T10:00:00Z" }),
  photo("p3", { photoAnnotations: annotations(["u-mina"]), photoMetadata: dated("2023-05-05T10:00:00"), importedAt: "2026-02-02T10:00:00Z" }),
  photo("p4", { sourceContentHash: `sha256:${HASH_A}`, photoAnnotations: annotations([]), photoMetadata: dated("2024-09-09T10:00:00") }),
  photo("p5", { sourceContentHash: `sha256:${HASH_B}`, photoAnnotations: annotations([]) }),
  { id: "doc-1", name: "facture.pdf", type: "PDF", isLocal: true }
];

function service(overrides = {}) {
  return createFamilyMemoryService({
    getPhotos: () => photos,
    getMembers: () => family,
    getGroups: () => groups,
    ...overrides
  });
}
const ids = result => result.results.map(entry => entry.photoId);

test("une personne, plusieurs personnes (toutes ou l'une d'elles) et un groupe", async () => {
  const memory = service();
  assert.deepEqual(ids(await memory.search({ personIds: ["u-alex"] })), ["p2", "p1"]);
  assert.deepEqual(ids(await memory.search({ personIds: ["u-alex", "u-mina"] })), ["p1"]);
  assert.deepEqual(ids(await memory.search({ personIds: ["u-alex", "u-mina"], personMatch: "any" })), ["p2", "p1", "p3"]);
  const group = await memory.search({ groupId: "g-duo" });
  assert.deepEqual(ids(group), ["p1"]);
  assert.deepEqual(group.resolved.group.memberIds, ["u-alex", "u-mina"]);
  assert.equal(group.results[0].matches.some(match => match.criterion === "group"), true);
});

test("période, événement et lieu se combinent avec la provenance de chaque critère", async () => {
  const memory = service();
  const byYear = await memory.search({ period: { year: 2024 } });
  assert.deepEqual(ids(byYear), ["p4", "p2", "p1"]);
  assert.deepEqual(ids(await memory.search({ period: { from: "2024-08-01", toExclusive: "2024-09-01" } })), ["p2"]);
  assert.deepEqual(ids(await memory.search({ period: { basis: "import", year: 2026 } })), ["p3"]);

  const combined = await memory.search({ personIds: ["u-alex"], eventTag: "vacances", placeLabel: "plage", period: { year: 2024 } });
  assert.deepEqual(ids(combined), ["p1"]);
  assert.deepEqual(combined.results[0].matches.map(match => [match.criterion, match.provenance]), [
    ["person", ["manual"]], ["event", ["manual"]], ["place", ["manual"]], ["period", ["metadata"]]
  ]);
  assert.equal(combined.results[0].confidence.level, "high");
});

test("R8 : filtre d'origine (saisie, identifiée, corrigée), seul ou croisé avec une personne", async () => {
  const records = [
    { documentId: HASH_A, profileId: "u-mina", source: "auto", confidence: "high", createdAt: "2026-12-01T00:00:00Z" },
    { documentId: HASH_B, profileId: "u-mina", source: "corrected", createdAt: "2026-12-02T00:00:00Z" },
    { documentId: HASH_B, profileId: "u-alex", source: "confirmed", createdAt: "2026-12-02T00:00:00Z" }
  ];
  const memory = service({ getFaceAssociations: async () => records });
  // p1, p2 (Alex), p3 (Mina) sont saisies ; p4 est identifiée (Mina, automatique) ; p5 : Mina corrigée, Alex confirmé.
  assert.deepEqual(ids(await memory.search({ origin: "manual" })).sort(), ["p1", "p2", "p3"]);
  assert.deepEqual(ids(await memory.search({ origin: "identified" })).sort(), ["p4", "p5"]);
  assert.deepEqual(ids(await memory.search({ origin: "corrected" })), ["p5"]);
  assert.deepEqual(ids(await memory.search({ personIds: ["u-mina"], origin: "identified" })), ["p4"]);
  assert.deepEqual(ids(await memory.search({ personIds: ["u-mina"], origin: "corrected" })), ["p5"]);
  assert.deepEqual(ids(await memory.search({ personIds: ["u-alex"], origin: "manual" })), ["p2", "p1"]);
  assert.equal((await memory.search({ personIds: ["u-alex"], origin: "corrected" })).status, "not-found");
  assert.equal((await memory.search({ origin: "inconnue" })).reason, "invalid-query");
  assert.equal((await memory.search({ origin: "manual" })).resolved.origin, "manual");
  // Sans port d'identification, seules les photos saisies existent.
  assert.deepEqual(ids(await service().search({ origin: "identified" })), []);
});

test("requêtes invalides ou sans critère : aucun résultat inventé", async () => {
  const memory = service();
  assert.equal((await memory.search({})).reason, "no-criteria");
  assert.equal((await memory.search({ personIds: ["u-ghost"] })).reason, "unknown-person");
  assert.equal((await memory.search({ groupId: "g-ghost" })).reason, "unknown-group");
  assert.equal((await memory.search({ period: { year: "2024" } })).reason, "invalid-query");
  assert.equal((await memory.search(null)).reason, "invalid-query");
  const none = await memory.search({ personIds: ["u-sam"] });
  assert.deepEqual([none.status, none.results], ["not-found", []]);
});

test("la couverture réelle est annoncée avec les limites du critère utilisé", async () => {
  const result = await service().search({ personIds: ["u-sam"], period: { year: 2024 } });
  assert.equal(result.coverage.photosTotal, 5);
  assert.equal(result.coverage.withPeople, 3);
  assert.equal(result.coverage.withCaptureDate, 4);
  assert.equal(result.limits.some(note => note.includes("2 photos sur 5 n'ont aucune personne annotée")), true);
  assert.equal(result.limits.some(note => note.includes("1 photo sur 5 n'a aucune date")), true);
});

test("les associations faciales enrichissent la recherche sans en être le cœur", async () => {
  const links = [{ documentId: HASH_A, faceNumber: 1, profileId: "u-alex" }];
  const withFaces = service({ getFaceAssociations: async () => links });
  const result = await withFaces.search({ personIds: ["u-alex"] });
  assert.deepEqual(ids(result), ["p4", "p2", "p1"]);
  const enriched = result.results.find(entry => entry.photoId === "p4");
  assert.deepEqual(enriched.matches, [{ criterion: "person", personId: "u-alex", provenance: ["face-match"], face: { source: "confirmed", confidence: null, date: null } }]);
  assert.equal(enriched.confidence.level, "medium");
  assert.equal(result.coverage.faceMatch, "enabled");
  assert.equal(result.results.find(entry => entry.photoId === "p2").matches[0].provenance.includes("face-match"), false);

  // Mêmes résultats manuels sans le port, avec le port en erreur ou désactivé.
  const manualIds = ["p2", "p1"];
  assert.deepEqual(ids(await service().search({ personIds: ["u-alex"] })), manualIds);
  const failing = await service({ getFaceAssociations: async () => { throw new Error("coffre indisponible"); } })
    .search({ personIds: ["u-alex"] });
  assert.deepEqual(ids(failing), manualIds);
  assert.equal(failing.coverage.faceMatch, "error");
  assert.equal(failing.limits.some(note => note.includes("associations faciales")), true);
  assert.equal((await service().search({ personIds: ["u-alex"] })).coverage.faceMatch, "unavailable");
});

test("une panne du coffre donne un motif lisible aux limites sans exposer le détail technique", async () => {
  const keyLost = await service({
    getFaceAssociations: async () => { throw Object.assign(new Error("secret technique"), { code: "key-unavailable" }); }
  }).search({ personIds: ["u-alex"] });
  assert.equal(keyLost.coverage.faceMatchCode, "key-unavailable");
  assert.match(keyLost.limits.join(" "), /clé du coffre est indisponible/);
  assert.doesNotMatch(JSON.stringify(keyLost.limits), /secret technique/);
  assert.deepEqual(ids(keyLost), ["p2", "p1"]);
  const unknown = await service({ getFaceAssociations: async () => { throw new Error("secret technique"); } })
    .search({ personIds: ["u-alex"] });
  assert.equal(unknown.coverage.faceMatchCode, null);
  assert.match(unknown.limits.join(" "), /Le coffre est indisponible/);
});

test("un profil révoqué ou supprimé n'apparaît plus, même avec une association restante", async () => {
  const links = [
    { documentId: HASH_A, faceNumber: 1, profileId: "u-sam" },
    { documentId: HASH_B, faceNumber: 1, profileId: "u-mina" },
    { documentId: "c".repeat(64), faceNumber: 1, profileId: "u-mina" }
  ];
  const memory = service({ getFaceAssociations: async () => links });
  assert.deepEqual(ids(await memory.search({ personIds: ["u-sam"] })), []);

  const revoked = service({
    getFaceAssociations: async () => links,
    getMembers: () => family.map(member => (member.id === "u-mina" ? { ...member, faceAuthorization: { ...active, status: "withdrawn" } } : member))
  });
  assert.deepEqual(ids(await revoked.search({ personIds: ["u-mina"] })), ["p1", "p3"]);

  const deleted = service({ getFaceAssociations: async () => links, getMembers: () => family.filter(member => member.id !== "u-mina") });
  assert.equal((await deleted.search({ personIds: ["u-mina"] })).reason, "unknown-person");
});

test("le résultat n'expose ni score, ni gabarit, ni empreinte dans ses correspondances et sa couverture", async () => {
  const result = await service({ getFaceAssociations: async () => [{ documentId: HASH_A, faceNumber: 1, profileId: "u-alex", score: 0.9 }] })
    .search({ personIds: ["u-alex"] });
  const exposed = JSON.stringify({ matches: result.results.map(entry => entry.matches), coverage: result.coverage, resolved: result.resolved });
  assert.equal(/score|template|gabarit|sha256|a{64}/i.test(exposed), false);
});

test("la question en langage naturel donne les mêmes résultats que la requête structurée", async () => {
  const memory = service();
  const text = await memory.searchText("Les photos d'Alex en 2024");
  assert.equal(text.status, "results");
  assert.deepEqual(ids(text), ids(await memory.search({ personIds: ["u-alex"], period: { year: 2024 } })));
  assert.equal((await memory.searchText("")).status, "clarification");
});

test("parité avec la recherche de moments existante sur le corpus d'évaluation", async () => {
  const corpusPhotos = momentsLifePhotos.map(entry => ({
    ...entry,
    name: `${entry.id}.jpg`,
    photoAnnotations: {
      personIds: entry.personIds,
      eventTags: entry.eventTags,
      source: "user",
      ...(entry.place ? { placeLabel: entry.place.label, placeSource: entry.place.source } : {})
    },
    ...(entry.capturedAt ? { photoMetadata: { captureDate: { ...entry.capturedAt, source: { kind: "exif", field: "DateTimeOriginal" } } } } : {})
  }));
  const members = momentsLifeMembers.map(member => ({ ...member, name: member.displayName }));
  const events = [...new Map(momentsLifePhotos.flatMap(entry => entry.eventTags.map(tag => [tag, {
    tag, label: tag.replace(/-/g, " "), aliases: tag === "rentree-scolaire" ? ["première rentrée"] : []
  }]))).values()];
  const memory = createFamilyMemoryService({ getPhotos: () => corpusPhotos, getMembers: () => members, getEventCatalog: () => events });
  for (const evaluationCase of momentsLifeEvaluationCases) {
    const reference = searchMomentsLife(evaluationCase.query, { photos: corpusPhotos, members, events });
    const result = await memory.searchText(evaluationCase.query);
    assert.deepEqual(
      [result.status === "invalid" ? "not-found" : result.status, ids(result)],
      [reference.status, reference.results.map(entry => entry.photo.id)],
      evaluationCase.id
    );
  }
});

const nlGroups = [{ id: "g-cousins", label: "Les cousins", memberIds: ["u-alex", "u-mina"] }];
const nl = overrides => service({ getGroups: () => nlGroups, ...overrides });

test("langage naturel : personnes, groupe et périodes passent par la même requête structurée", async () => {
  const memory = nl();
  const cases = [
    ["Les photos d'Alex et Mina ensemble", { personIds: ["u-alex", "u-mina"], personMatch: "all" }, ["p1"]],
    ["Les photos d'Alex ou Mina", { personIds: ["u-alex", "u-mina"], personMatch: "any" }, ["p2", "p1", "p3"]],
    ["Les photos des cousins", { personIds: [], groupId: "g-cousins", personMatch: "all" }, ["p1"]],
    ["Les photos de au moins un des cousins", { groupId: "g-cousins", personMatch: "any" }, ["p2", "p1", "p3"]],
    ["Les photos de Mina entre 2023 et 2024", { personIds: ["u-mina"], period: { basis: "capture", from: "2023-01-01", toExclusive: "2025-01-01" } }, ["p1", "p3"]],
    ["Les photos de Mina depuis 2024", { personIds: ["u-mina"], period: { basis: "capture", from: "2024-01-01" } }, ["p1"]],
    ["Les photos de Mina avant 2024", { personIds: ["u-mina"], period: { basis: "capture", toExclusive: "2024-01-01" } }, ["p3"]],
    ["Les photos prises en août 2024", { period: { basis: "capture", from: "2024-08-01", toExclusive: "2024-09-01" } }, ["p2"]],
    ["Les photos entre le 14 juillet 2024 et le 1 août 2024", { period: { basis: "capture", from: "2024-07-14", toExclusive: "2024-08-02" } }, ["p2", "p1"]],
    ["Les photos importées entre 2025 et 2026", { period: { basis: "import", from: "2025-01-01", toExclusive: "2027-01-01" } }, ["p2", "p1", "p3"]],
    ["Les photos d'Alex en vacances", { personIds: ["u-alex"], eventTag: "Vacances" }, ["p1"]]
  ];
  for (const [question, structured, expected] of cases) {
    const viaText = await memory.searchText(question);
    assert.equal(viaText.status, "results", question);
    assert.deepEqual(ids(viaText), expected, question);
    const { personIds = [], ...rest } = structured;
    const direct = await memory.search({ ...(personIds.length ? { personIds } : {}), ...rest });
    assert.deepEqual(ids(direct), ids(viaText), question);
    assert.deepEqual(direct.results.map(entry => entry.matches), viaText.results.map(entry => entry.matches), question);
    assert.deepEqual(viaText.coverage, direct.coverage, question);
  }
  const group = await memory.searchText("Les photos des cousins");
  assert.deepEqual(group.resolved.group.memberIds, ["u-alex", "u-mina"]);
  assert.equal(group.explanations.some(item => item.reason === "group-all-members"), true);
});

test("langage naturel : les demandes ambiguës ou invalides demandent une précision sans rien chercher", async () => {
  const memory = nl();
  const reasons = {
    "Les photos d'Alex et Mina": "person-combination-ambiguous",
    "Les photos d'Alex ou Mina ensemble": "person-combination-ambiguous",
    "Les photos de Mina entre 2025 et 2023": "invalid-period",
    "Les photos des cousins nés en 2015": "single-person-required",
    "Raconte-moi un souvenir": "unsupported-query"
  };
  for (const [question, reason] of Object.entries(reasons)) {
    const result = await memory.searchText(question);
    assert.deepEqual([result.status, result.clarificationReason, result.results], ["clarification", reason, []], question);
  }
  const twins = createFamilyMemoryService({
    getPhotos: () => photos,
    getMembers: () => [{ id: "a1", name: "Alex" }, { id: "a2", name: "Alex" }]
  });
  assert.equal((await twins.searchText("Les photos d'Alex")).clarificationReason, "person-ambiguous");
});

test("langage naturel : une personne sans photo annotée est annoncée avec la couverture", async () => {
  const result = await nl().searchText("Les photos de Sam");
  assert.equal(result.status, "not-found");
  assert.equal(result.coverage.photosTotal, 5);
  assert.equal(result.limits.some(note => note.includes("aucune personne annotée")), true);
});

test("langage naturel : un anniversaire n'est retrouvé que par une annotation d'événement explicite", async () => {
  const question = "Les photos de l'anniversaire d'Alex";
  const without = await nl().searchText(question);
  assert.deepEqual([without.status, without.clarificationReason, without.results], ["clarification", "event-not-annotated", []]);

  const annotated = photos.map(entry => (entry.id === "p2"
    ? { ...entry, photoAnnotations: { ...entry.photoAnnotations, eventTags: ["Anniversaire"] } }
    : entry));
  const result = await nl({ getPhotos: () => annotated }).searchText(question);
  assert.deepEqual([result.status, ids(result)], ["results", ["p2"]]);
});
