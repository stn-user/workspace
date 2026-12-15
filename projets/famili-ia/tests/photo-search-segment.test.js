import assert from "node:assert/strict";
import test from "node:test";
import {
  availableOrigins,
  buildPhotoFilterPlan,
  describePhotoCoverage,
  mergePhotoFilters
} from "../photo-search-segment.js";

const members = [{ id: "u-a", name: "Nora" }, { id: "u-b", name: "Alex" }];

test("les filtres personne et origine produisent un plan structuré expliqué, ou rien", () => {
  assert.equal(buildPhotoFilterPlan({ members }), null);
  assert.equal(buildPhotoFilterPlan({ members, personId: "u-inconnu" }), null);
  assert.equal(buildPhotoFilterPlan({ members, origin: "inventée" }), null);
  assert.deepEqual(buildPhotoFilterPlan({ members, personId: "u-a" }), {
    status: "ready", query: { personIds: ["u-a"] }, explanations: [{ criterion: "person", phrase: "Photos de Nora" }]
  });
  assert.deepEqual(buildPhotoFilterPlan({ members, origin: "corrected" }), {
    status: "ready", query: { origin: "corrected" }, explanations: [{ criterion: "origin", phrase: "Origine : Corrigées" }]
  });
  const both = buildPhotoFilterPlan({ members, personId: "u-b", origin: "identified" });
  assert.deepEqual(both.query, { personIds: ["u-b"], origin: "identified" });
  assert.deepEqual(both.explanations.map(item => item.phrase), ["Photos de Alex", "Origine : Identifiées"]);
});

test("les filtres s'ajoutent à une question interprétée sans la dénaturer", () => {
  const plan = { status: "ready", query: { personIds: ["u-a"], eventTag: "vacances" }, explanations: [{ phrase: "personne : Nora" }] };
  const filters = buildPhotoFilterPlan({ members, personId: "u-b", origin: "manual" });
  const merged = mergePhotoFilters(plan, filters);
  assert.deepEqual(merged.query, { personIds: ["u-a", "u-b"], eventTag: "vacances", origin: "manual" });
  assert.equal(merged.explanations.length, 3);
  assert.equal(plan.query.personIds.length, 1, "le plan d'origine n'est pas modifié");
  assert.equal(mergePhotoFilters(plan, null), plan);
  const clarification = { status: "clarification" };
  assert.equal(mergePhotoFilters(clarification, filters), clarification);
});

test("origines proposées et couverture honnête", () => {
  assert.deepEqual(availableOrigins({ faceAvailable: false }).map(origin => origin.id), ["manual"]);
  assert.deepEqual(availableOrigins({ faceAvailable: true }).map(origin => origin.id), ["manual", "identified", "corrected"]);
  assert.equal(describePhotoCoverage({ total: 1 }), "1 photo indexée dans Famili-IA.");
  assert.equal(describePhotoCoverage({ total: 412, analyzed: 340 }),
    "340 photos analysées sur 412. D'autres photos peuvent ne pas être analysées : elles n'apparaissent pas par identification.");
  assert.equal(describePhotoCoverage({ total: 2, analyzed: 2 }), "2 photos analysées sur 2.");
  assert.equal(describePhotoCoverage({ total: 1, analyzed: 1 }), "1 photo analysée sur 1.");
});
