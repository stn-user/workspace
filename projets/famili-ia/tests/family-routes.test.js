import assert from "node:assert/strict";
import test from "node:test";
import { buildFamilyPath, familyBackTarget, parseFamilyRoute } from "../family-routes.js";

test("les routes de Famille sont reconnues, l'alias #/famille et les routes inconnues désignent l'accueil", () => {
  assert.deepEqual(parseFamilyRoute([]), { screen: "home" });
  assert.deepEqual(parseFamilyRoute(["membre", "u-1"]), { screen: "membre", id: "u-1" });
  assert.deepEqual(parseFamilyRoute(["identification"]), { screen: "identification" });
  assert.deepEqual(parseFamilyRoute(["identification", "a-confirmer"]), { screen: "a-confirmer" });
  assert.deepEqual(parseFamilyRoute(["groupes"]), { screen: "groupes" });
  for (const unknown of [["membre"], ["membre", "a", "b"], ["identification", "autre"], ["inconnu"], ["groupes", "x"]]) {
    assert.deepEqual(parseFamilyRoute(unknown), { screen: "home" });
  }
});

test("l'identifiant d'un membre est encodé dans le chemin et décodé à la lecture", () => {
  const id = "a/b c?d#é";
  const hash = buildFamilyPath({ screen: "membre", id });
  assert.equal(hash, `#/famille/membre/${encodeURIComponent(id)}`);
  const segments = hash.replace("#/", "").split("/").slice(1);
  assert.deepEqual(parseFamilyRoute(segments), { screen: "membre", id });
  assert.deepEqual(parseFamilyRoute(["membre", "%E0%A4%A"]), { screen: "home" });
});

test("chaque écran produit son chemin et son écran de retour", () => {
  assert.equal(buildFamilyPath(), "#/famille");
  assert.equal(buildFamilyPath({ screen: "membre" }), "#/famille");
  assert.equal(buildFamilyPath({ screen: "identification" }), "#/famille/identification");
  assert.equal(buildFamilyPath({ screen: "a-confirmer" }), "#/famille/identification/a-confirmer");
  assert.equal(buildFamilyPath({ screen: "groupes" }), "#/famille/groupes");
  assert.equal(familyBackTarget("home"), null);
  assert.equal(familyBackTarget("membre"), "home");
  assert.equal(familyBackTarget("a-confirmer"), "identification");
  assert.equal(familyBackTarget("identification"), "home");
  assert.equal(familyBackTarget("groupes"), "home");
});
