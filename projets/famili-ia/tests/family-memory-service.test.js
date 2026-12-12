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
  assert.equal(result.limits.some(note => note.includes("1 photo sur 5 n'ont aucune date")), true);
});

test("les associations faciales enrichissent la recherche sans en être le cœur", async () => {
  const links = [{ documentId: HASH_A, faceNumber: 1, profileId: "u-alex" }];
  const withFaces = service({ getFaceAssociations: async () => links });
  const result = await withFaces.search({ personIds: ["u-alex"] });
  assert.deepEqual(ids(result), ["p4", "p2", "p1"]);
  const enriched = result.results.find(entry => entry.photoId === "p4");
  assert.deepEqual(enriched.matches, [{ criterion: "person", personId: "u-alex", provenance: ["face-match"] }]);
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
