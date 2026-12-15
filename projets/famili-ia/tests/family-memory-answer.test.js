import assert from "node:assert/strict";
import test from "node:test";
import { createAssistantService } from "../assistant-service.js";
import { createFamilyMemoryAnswerPort, planMemoryQuestion } from "../family-memory-answer.js";
import { createFamilyMemoryService } from "../family-memory-service.js";
import {
  describeMemoryCoverage,
  memoryClarificationMessage,
  toTimelineItems
} from "../family-memory-presentation.js";
import { createUnifiedIndexQuery } from "../unified-index-query.js";
import { IndexSession } from "../index-session.js";
import { getPhotoTimelineDateInfo, getTimelineDateLabel } from "../photo-timeline.js";

const HASH = "e".repeat(64);
const active = { status: "active", noticeVersion: "v1", timestamp: "2026-12-01T00:00:00.000Z" };
const members = [
  { id: "u-alex", name: "Alex", faceAuthorization: active },
  { id: "u-mina", name: "Mina", faceAuthorization: active },
  { id: "u-sam", name: "Sam" }
];
const groups = [{ id: "g-cousins", label: "Les cousins", memberIds: ["u-alex", "u-mina"] }];
const annotations = (personIds, eventTags = [], extra = {}) => ({
  schemaVersion: 1, personIds, eventTags, captureDateOverride: null, placeLabel: null, placeSource: null, source: "user", ...extra
});
const dated = localDateTime => ({
  captureDate: { raw: localDateTime, localDateTime, offsetMinutes: 60, source: { kind: "exif", field: "DateTimeOriginal" } }
});
const photo = (id, extra) => ({ id, name: `${id}.jpg`, type: "Image", isLocal: true, importedAt: "2025-01-02T10:00:00Z", ...extra });
const basePhotos = [
  photo("p1", { photoAnnotations: annotations(["u-alex", "u-mina"], ["Vacances"]), photoMetadata: dated("2024-07-14T10:00:00") }),
  photo("p2", { photoAnnotations: annotations(["u-alex"]), photoMetadata: dated("2024-08-01T10:00:00") }),
  photo("p3", { photoAnnotations: annotations(["u-mina"]), photoMetadata: dated("2023-05-05T10:00:00") }),
  photo("p4", { sourceContentHash: `sha256:${HASH}`, photoAnnotations: annotations([]), photoMetadata: dated("2024-09-09T10:00:00") })
];

function setup({ photos = basePhotos, faces = null, qwen, documents = [] } = {}) {
  let currentPhotos = photos;
  const memory = createFamilyMemoryService({
    getPhotos: () => currentPhotos, getMembers: () => members, getGroups: () => groups, getFaceAssociations: faces
  });
  const getLegacyRequest = question => createUnifiedIndexQuery(question, { members, photos: currentPhotos });
  const port = createFamilyMemoryAnswerPort({
    memory, getMembers: () => members, getGroups: () => groups, getLegacyRequest,
    getCorpusRevision: () => session.getRevision()
  });
  const session = new IndexSession();
  const modelCalls = [];
  const service = createAssistantService({
    session, getDocuments: () => documents, rankExamples: () => [], memory: port,
    qwen: qwen ?? { isSupported: () => true, generate: async input => { modelCalls.push(input); return { status: "abstained", answer: "", claims: [] }; } }
  });
  return { service, port, memory, getLegacyRequest, modelCalls, setPhotos: next => { currentPhotos = next; } };
}

// Chemin de la Recherche : même plan, même service, mêmes fonctions de présentation.
async function searchPath({ memory, getLegacyRequest }, question) {
  const plan = planMemoryQuestion(question, { memory, getLegacyRequest });
  if (!plan || plan.status === "clarification") return { plan };
  const result = await memory.search(plan.query);
  const items = toTimelineItems(result, { members, groups, explanations: plan.explanations });
  return { plan, result, items, coverage: describeMemoryCoverage(result) };
}

const QUESTIONS = [
  "Les photos d'Alex",
  "Les photos d'Alex et Mina ensemble",
  "Les photos d'Alex ou Mina",
  "Les photos des cousins",
  "Les photos de Mina entre 2023 et 2024",
  "Les photos d'Alex en vacances",
  "Les photos de Sam",
  "Les photos prises en juillet 2024"
];

test("une même question donne les mêmes résultats, preuves et limites dans la Recherche et dans l'Assistant", async () => {
  const context = setup();
  for (const question of QUESTIONS) {
    const reference = await searchPath(context, question);
    const answered = await context.service.ask(question);
    const { response } = answered;
    assert.equal(response.source, "memory", question);
    if (reference.result.status === "not-found") {
      assert.equal(response.assistant.status, "no-evidence", question);
      assert.deepEqual(response.memory.items, [], question);
      assert.deepEqual(response.memory.coverage, reference.coverage, question);
      continue;
    }
    assert.equal(response.assistant.status, "answered", question);
    const expected = reference.items.slice(0, 5).map(item => ({
      photoId: item.photo.id,
      name: item.photo.name,
      dateLabel: getTimelineDateLabel(getPhotoTimelineDateInfo(item.photo)),
      lines: item.memory.lines.map(line => ({
        text: line.text,
        provenance: line.provenance,
        provenanceKind: line.provenanceKind,
        provenanceLabel: line.provenanceLabel,
        faceOnly: line.faceOnly
      })),
      faceOnly: item.memory.faceOnly,
      confidence: item.memory.confidence
    }));
    assert.deepEqual(response.memory.items, expected, question);
    assert.deepEqual(response.memory.coverage, reference.coverage, question);
    assert.equal(response.memory.total, reference.result.totalMatches, question);
    assert.equal(response.memory.question, question);
  }
});

test("la réponse est traçable : preuves complètes par photo et par critère, sans appeler le modèle", async () => {
  const { service, modelCalls } = setup();
  const { response } = await service.ask("Les photos d'Alex et Mina ensemble");
  assert.equal(modelCalls.length, 0);
  const { assistant } = response;
  assert.equal(assistant.status, "answered");
  assert.equal(response.label, "MÉMOIRE FAMILIALE · 1 PHOTO TROUVÉE");
  assert.deepEqual(assistant.evidence.map(item => [item.itemId, item.kind, item.text]), [
    ["p1", "annotation", "Alex — annotation manuelle de cette photo"],
    ["p1", "annotation", "Mina — annotation manuelle de cette photo"]
  ]);
  for (const item of assistant.evidence) {
    assert.equal(item.provenance.length > 0 && item.revision.startsWith("memory-"), true);
    assert.deepEqual(item.sourceLink, { kind: "search", sourceId: "local", accountRef: null, itemId: "p1" });
  }
  assert.match(response.answer, /Je ne décris pas le contenu des photos/);
  assert.equal(/score|gabarit|sha256/i.test(JSON.stringify(response.memory)), false);
});

test("une demande de précision est identique à celle de la Recherche et ne lance ni recherche ni modèle", async () => {
  const { service, modelCalls } = setup();
  for (const [question, reason] of [
    ["Les photos d'Alex et Mina", "person-combination-ambiguous"],
    ["Les photos de Mina entre 2025 et 2023", "invalid-period"],
    ["Les photos de l'anniversaire d'Alex", "event-not-annotated"]
  ]) {
    const { response } = await service.ask(question);
    assert.equal(response.assistant.status, "clarification", question);
    assert.equal(response.answer, memoryClarificationMessage(reason), question);
    assert.deepEqual(response.memory.items, [], question);
  }
  assert.equal(modelCalls.length, 0);
});

test("l'absence de résultat et les limites de couverture sont explicites", async () => {
  const { service } = setup();
  const { response } = await service.ask("Les photos de Sam");
  assert.equal(response.assistant.status, "no-evidence");
  assert.match(response.answer, /Aucune photo ne correspond/);
  assert.equal(response.assistant.evidence.length, 0);
  assert.equal(response.memory.coverage.limits.some(note => note.includes("1 photo sur 4 n'a aucune personne annotée")), true);
  assert.match(response.memory.coverage.summary, /0 photos trouvées sur 4/);
  assert.match(response.answer, /Photos indexées dans Famili-IA : 4\./);
});

test("une association faciale seule est un enrichissement signalé, jamais une annotation", async () => {
  const faces = async () => [{ documentId: HASH, faceNumber: 1, profileId: "u-alex", score: 0.97 }];
  const { service, modelCalls } = setup({ faces });
  const { response } = await service.ask("Les photos d'Alex");
  const faceOnly = response.memory.items.find(item => item.photoId === "p4");
  assert.equal(faceOnly.faceOnly, true);
  assert.match(faceOnly.lines[0].text, /Identifiée par Famili-IA, confirmée par vous ; aucune annotation manuelle de cette personne/);
  assert.equal(faceOnly.lines[0].provenanceKind, "identified");
  assert.match(response.answer, /1 photo trouvée uniquement grâce à une identification de Famili-IA/);
  const proof = response.assistant.evidence.find(item => item.itemId === "p4");
  assert.deepEqual([proof.kind, proof.provenance], ["enrichment", "Identifiée par Famili-IA"]);
  assert.equal(response.memory.items.filter(item => item.faceOnly).length, 1);
  assert.equal(JSON.stringify(response).includes("0.97") || JSON.stringify(response).includes(HASH), false);
  assert.equal(modelCalls.length, 0);

  const without = (await setup().service.ask("Les photos d'Alex")).response;
  assert.equal(without.memory.items.some(item => item.photoId === "p4"), false);
  assert.match(without.memory.coverage.faceNote, /non utilisées/);
});

test("seules les questions photo entièrement interprétées relèvent de la mémoire ; le reste va aux documents", async () => {
  const context = setup({ documents: [] });
  for (const question of [
    "Quel est le montant de la piscine ?",
    "Les photos de plage",
    "Où sont mes photos de mariage ?",
    "Les photos prises à 48.8566, 2.3522",
    "Raconte-moi un souvenir"
  ]) {
    assert.equal(await context.port.answer({ question }), null, question);
  }
  assert.equal(planMemoryQuestion("Les photos d'Alex", context)?.status, "ready");
});

test("une réponse mémoire se périme dès qu'une annotation change", async () => {
  const context = setup();
  const { response } = await context.service.ask("Les photos d'Alex");
  assert.equal(response.memory.revision, context.memory.revision());
  context.setPhotos(basePhotos.map(entry => (entry.id === "p2"
    ? { ...entry, photoAnnotations: annotations(["u-mina"]) } : entry)));
  assert.notEqual(response.memory.revision, context.memory.revision());
  const refreshed = (await context.service.ask("Les photos d'Alex")).response;
  assert.deepEqual(refreshed.memory.items.map(item => item.photoId), ["p1"]);
});

test("l'adaptateur valide ses dépendances et respecte l'annulation", async () => {
  assert.throws(() => createFamilyMemoryAnswerPort({}), TypeError);
  const { port } = setup();
  const controller = new AbortController();
  controller.abort();
  assert.equal(await port.answer({ question: "Les photos d'Alex", signal: controller.signal }), null);
});
