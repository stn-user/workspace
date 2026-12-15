import assert from "node:assert/strict";
import test from "node:test";
import { createFamilyMemoryService } from "../family-memory-service.js";
import { describeMemoryCoverage, describeMemoryResult, toTimelineItems } from "../family-memory-presentation.js";
import { groupPhotosForTimeline } from "../photo-timeline.js";

const HASH = "d".repeat(64);
const active = { status: "active", noticeVersion: "v1", timestamp: "2026-12-01T00:00:00.000Z" };
const family = [
  { id: "u-alex", name: "Alex", faceAuthorization: active },
  { id: "u-mina", name: "Mina", faceAuthorization: active }
];
const groups = [{ id: "g-duo", label: "Le duo", memberIds: ["u-alex", "u-mina"] }];
const annotations = (personIds, eventTags = []) => ({
  schemaVersion: 1, personIds, eventTags, captureDateOverride: null, placeLabel: null, placeSource: null, source: "user"
});
const dated = localDateTime => ({
  captureDate: { raw: localDateTime, localDateTime, offsetMinutes: 60, source: { kind: "exif", field: "DateTimeOriginal" } }
});
const photo = (id, extra) => ({ id, name: `${id}.jpg`, type: "Image", isLocal: true, ...extra });
const photos = [
  photo("a", { photoAnnotations: annotations(["u-alex", "u-mina"], ["Vacances"]), photoMetadata: dated("2024-07-14T10:00:00") }),
  photo("b", { photoAnnotations: annotations(["u-alex"]), photoMetadata: dated("2024-07-14T18:00:00") }),
  photo("c", { photoAnnotations: annotations(["u-mina"], ["Vacances"]), photoMetadata: dated("2024-08-02T10:00:00") }),
  photo("d", { sourceContentHash: `sha256:${HASH}`, photoAnnotations: annotations([]), photoMetadata: dated("2023-01-05T10:00:00") })
];

async function run(question, { faces = null } = {}) {
  const memory = createFamilyMemoryService({
    getPhotos: () => photos, getMembers: () => family, getGroups: () => groups, getFaceAssociations: faces
  });
  const result = await memory.searchText(question);
  return { result, items: toTimelineItems(result, { members: family, groups, explanations: result.explanations }) };
}

test("les groupes de la timeline sont exacts pour les résultats du service", async () => {
  const { result, items } = await run("Les photos d'Alex ou Mina");
  assert.equal(result.totalMatches, 3);
  const sizes = grouping => groupPhotosForTimeline(items, grouping)
    .map(group => [group.label, group.entries.map(entry => entry.result.photo.id)]);
  assert.deepEqual(sizes("day"), [
    ["vendredi 2 août 2024", ["c"]],
    ["dimanche 14 juillet 2024", ["a", "b"]]
  ]);
  assert.deepEqual(sizes("month").map(([label, ids]) => [label, ids.length]), [["Août 2024", 1], ["Juillet 2024", 2]]);
  assert.deepEqual(sizes("event"), [
    ["Vacances", ["c", "a"]],
    ["Sans événement associé", ["b"]]
  ]);
  // Chaque entrée garde son explication : le regroupement ne perd aucune provenance.
  assert.equal(items.every(item => item.memory.lines.length > 0), true);
});

test("chaque critère affiche sa provenance, personnes, groupe, événement et date corrigée", async () => {
  const corrected = photos.map(entry => (entry.id === "a"
    ? { ...entry, photoAnnotations: { ...entry.photoAnnotations, captureDateOverride: { localDateTime: "2024-07-15T10:00:00", offsetMinutes: null, source: "user" } } }
    : entry));
  const memory = createFamilyMemoryService({ getPhotos: () => corrected, getMembers: () => family, getGroups: () => groups });
  const result = await memory.search({ groupId: "g-duo", eventTag: "vacances", period: { year: 2024 } });
  const described = describeMemoryResult(result.results[0], { members: family, groups, personMatch: result.resolved.personMatch });
  const text = described.lines.map(line => line.text);
  assert.equal(text.some(line => line.startsWith("Alex — annotation manuelle")), true);
  assert.equal(text.some(line => line.startsWith("Groupe « Le duo » — tous les membres sont présents")), true);
  assert.equal(text.some(line => line.startsWith("Événement « Vacances » — saisi manuellement")), true);
  assert.equal(text.some(line => line.includes("corrigée manuellement")), true);
  assert.deepEqual(described.lines.find(line => line.kind === "event").action,
    { type: "event", id: "Vacances", label: "Vacances", query: "Photos Vacances" });
});

test("une personne trouvée uniquement par association faciale est signalée comme enrichissement", async () => {
  const { result, items } = await run("Les photos d'Alex", { faces: async () => [{ documentId: HASH, faceNumber: 1, profileId: "u-alex" }] });
  const faceOnly = items.find(item => item.photo.id === "d");
  assert.equal(faceOnly.memory.faceOnly, true);
  assert.match(faceOnly.memory.lines[0].text, /Identifiée par Famili-IA, confirmée par vous ; aucune annotation manuelle/);
  assert.equal(items.filter(item => item.memory.faceOnly).length, 1);
  assert.equal(items.find(item => item.photo.id === "a").memory.faceOnly, false);

  const coverage = describeMemoryCoverage(result);
  assert.match(coverage.faceOnlyNote, /1 photo trouvée uniquement grâce à une identification de Famili-IA/);
  assert.match(coverage.faceNote, /Identifications de personnes lues : 1 photo/);
  assert.equal(coverage.usedData.some(line => line.includes("identifications de personnes par Famili-IA")), true);
});

test("la provenance d'une identification distingue automatique, confirmée et corrigée, avec historique et confiance", async () => {
  const describe = source => run("Les photos d'Alex", {
    faces: async () => [{ documentId: HASH, faceNumber: 1, profileId: "u-alex", source, confidence: "high", createdAt: "2026-12-15T10:00:00.000Z" }]
  }).then(({ items }) => items.find(item => item.photo.id === "d").memory.lines[0]);
  const auto = await describe("auto");
  assert.match(auto.text, /Identifiée automatiquement par Famili-IA le 15\/12\/2026 \(confiance élevée\), non revue par vous/);
  assert.deepEqual([auto.provenanceKind, auto.provenanceLabel], ["identified", "Identifiée par Famili-IA"]);
  const corrected = await describe("corrected");
  assert.match(corrected.text, /Corrigée par vous le 15\/12\/2026/);
  assert.deepEqual([corrected.provenanceKind, corrected.provenanceLabel], ["corrected", "Corrigée"]);
  assert.match((await describe("confirmed")).text, /confirmée par vous le 15\/12\/2026/);
});

test("la couverture annonce les données utilisées, les limites et l'absence d'enrichissement facial", async () => {
  const { result } = await run("Les photos de Mina en 2024");
  const coverage = describeMemoryCoverage(result);
  assert.equal(coverage.summary, "2 photos trouvées sur 4 photos indexées dans Famili-IA.");
  assert.deepEqual(coverage.usedData, [
    "annotations manuelles (personnes, événements, lieux, dates corrigées)",
    "dates des métadonnées des photos"
  ]);
  assert.match(coverage.faceNote, /non utilisées/);
  assert.equal(coverage.faceOnlyNote, "");
  assert.equal(coverage.limits.some(note => note.includes("n'a aucune personne annotée")), true);
  assert.equal(JSON.stringify(coverage).match(/score|gabarit|sha256/i), null);
});
