import assert from "node:assert/strict";
import test from "node:test";
import {
  AFTER_EXPIRATION,
  CAPABILITIES,
  CAPABILITY_GROUPS,
  ENTITLEMENT_STATES,
  LOCAL_CAPABILITIES,
  PRODUCTS,
  STORE_PRODUCT_IDS,
  describeOffer,
  getCapability,
  getPurchasableProducts,
  isProductConfigured,
  listCapabilities,
  resolveAccess
} from "../premium-products.js";

const allLocal = Object.fromEntries(Object.values(LOCAL_CAPABILITIES).map(id => [id, true]));

test("le catalogue est cohérent : identifiants uniques, groupes connus, un plan par capacité", () => {
  const ids = CAPABILITIES.map(entry => entry.id);
  assert.equal(new Set(ids).size, ids.length);
  const groups = new Set(CAPABILITY_GROUPS.map(group => group.id));
  for (const entry of CAPABILITIES) {
    assert.ok(groups.has(entry.group), entry.id);
    assert.ok(["essential", "premium"].includes(entry.tier), entry.id);
    assert.ok(entry.label && entry.summary, entry.id);
    if (entry.requiresLocal) assert.equal(entry.tier, "premium", `${entry.id} : une dépendance matérielle ne verrouille jamais l'Essentielle`);
  }
  assert.throws(() => getCapability("inconnue"), RangeError);
  assert.deepEqual(listCapabilities({ tier: "premium" }).map(entry => entry.id), [
    "family-exploration-search", "assistant-enriched", "enrichment-written-answers",
    "enrichment-visual-search", "enrichment-person-suggestions"
  ]);
});

test("l'offre parle de valeur utilisateur : aucun modèle ni moteur n'est cité", () => {
  const text = JSON.stringify({ CAPABILITIES, groups: CAPABILITY_GROUPS, offer: describeOffer() });
  assert.equal(/yunet|sface|qwen|siglip|smolvlm|florence|ollama|onnx|llama|embedding|gabarit|biométri/i.test(text), false);
});

test("l'Essentielle reste accordée dans tous les états de droit et sur tout appareil", () => {
  for (const state of ENTITLEMENT_STATES) {
    for (const entry of listCapabilities({ tier: "essential" })) {
      const access = resolveAccess(entry.id, { entitlementState: state, local: {} });
      assert.deepEqual([access.status, access.newUseAllowed], ["granted", true], `${entry.id}/${state}`);
    }
  }
  assert.equal(getCapability("data-access").tier, "essential");
});

test("aucun état ne masque une donnée déjà locale", () => {
  for (const state of ENTITLEMENT_STATES) {
    for (const entry of CAPABILITIES) {
      assert.equal(resolveAccess(entry.id, { entitlementState: state, local: allLocal }).existingDataAccessible, true);
    }
  }
});

test("Premium : verrouillé, en attente, indisponible, actif, en grâce et expiré", () => {
  const status = (state, local = allLocal, id = "assistant-enriched") => resolveAccess(id, { entitlementState: state, local });
  assert.deepEqual([status("free").status, status("free").reason], ["locked", "premium-required"]);
  assert.deepEqual([status("pending").status, status("pending").newUseAllowed], ["locked", false]);
  assert.equal(status("error").reason, "store-unavailable");
  assert.deepEqual([status("active").status, status("grace").status], ["granted", "granted"]);
  assert.deepEqual([status("expired").status, status("expired").reason], ["suspended", "subscription-expired"]);
  assert.match(status("expired").message, /données restent accessibles/);
  assert.throws(() => resolveAccess("assistant-enriched", { entitlementState: "gold" }), RangeError);
});

test("un enrichissement dépend de l'appareil sans bloquer le reste du Premium", () => {
  const written = (local) => resolveAccess("enrichment-written-answers", { entitlementState: "active", local });
  assert.equal(written({}).status, "unavailable");
  assert.equal(written({ [LOCAL_CAPABILITIES.WRITING]: false }).status, "unavailable");
  assert.match(written({}).message, /Le reste de Famili-IA fonctionne normalement/);
  assert.equal(written({ [LOCAL_CAPABILITIES.WRITING]: true }).status, "granted");
  assert.equal(resolveAccess("assistant-enriched", { entitlementState: "active", local: {} }).status, "granted");
  assert.equal(resolveAccess("family-exploration-search", { entitlementState: "active", local: {} }).status, "granted");
});

test("une fonction non annoncée n'est ni vendue ni accordée, même avec Premium actif", () => {
  const access = resolveAccess("enrichment-person-suggestions", { entitlementState: "active", local: allLocal });
  assert.deepEqual([access.status, access.newUseAllowed], ["not-announced", false]);
  const listed = describeOffer().flatMap(plan => [
    ...plan.groups.flatMap(group => group.capabilities.map(entry => entry.id)),
    ...plan.complementary.map(entry => entry.id)
  ]);
  assert.equal(listed.includes("enrichment-person-suggestions"), false);
  assert.equal(listed.length, CAPABILITIES.length - 1);
});

test("la présentation sépare Essentielle et Premium ; les enrichissements ne sont qu'un avantage complémentaire", () => {
  const [essential, premium] = describeOffer();
  assert.deepEqual([essential.plan.label, premium.plan.label], ["Essentielle", "Premium"]);
  const essentialIds = essential.groups.flatMap(group => group.capabilities.map(entry => entry.id));
  assert.deepEqual(essentialIds, [
    "documents-reminders", "family-profiles", "photo-annotations", "memory-timeline",
    "memory-search-criteria", "family-groups", "assistant-sourced-answers", "data-access"
  ]);
  assert.deepEqual(premium.groups.flatMap(group => group.capabilities.map(entry => entry.id)),
    ["family-exploration-search", "assistant-enriched"]);
  assert.equal(premium.groups.some(group => group.group.id === "automatic-enrichments"), false);
  assert.deepEqual(premium.complementary.map(entry => entry.id), ["enrichment-written-answers", "enrichment-visual-search"]);
  assert.equal(premium.complementary.every(entry => entry.dependsOnDevice), true);
  assert.match(premium.complementaryNote, /ne conditionnent pas le Premium/);
  assert.equal(premium.groups.flatMap(group => group.capabilities).some(entry => entry.dependsOnDevice), false);
  assert.deepEqual([essential.complementary, essential.complementaryNote], [[], null]);
});

test("les décisions validées sont portées par le catalogue", () => {
  const tier = id => getCapability(id).tier;
  for (const id of ["family-groups", "assistant-sourced-answers", "memory-search-criteria", "photo-annotations", "family-profiles", "data-access"]) {
    assert.equal(tier(id), "essential", id);
  }
  for (const id of ["family-exploration-search", "assistant-enriched"]) assert.equal(tier(id), "premium", id);
  const summary = getCapability("family-exploration-search").summary;
  assert.match(summary, /plusieurs personnes/);
  assert.match(summary, /groupe dans une recherche/);
  assert.match(summary, /période/);
  assert.match(summary, /croiser/);
  assert.match(getCapability("assistant-enriched").summary, /questions libres avancées.*comparer/);
});

test("les produits mensuel et annuel existent sans prix ; aucun n'est proposable avant sa configuration", () => {
  assert.deepEqual(PRODUCTS.map(product => [product.id, product.period, product.priceSource]), [
    ["premium-monthly", "monthly", "store"], ["premium-yearly", "yearly", "store"]
  ]);
  assert.equal(PRODUCTS.some(product => "price" in product || "amount" in product || "currency" in product), false);
  for (const platform of ["android", "web"]) {
    assert.deepEqual(getPurchasableProducts(platform), []);
    assert.equal(isProductConfigured("premium-monthly", platform), false);
  }
  assert.throws(() => isProductConfigured("premium-monthly", "ios"), RangeError);
  assert.throws(() => isProductConfigured("premium-weekly", "web"), RangeError);
  assert.deepEqual(Object.keys(STORE_PRODUCT_IDS.android), PRODUCTS.map(product => product.id));
});

test("après expiration : données, export, suppression et Essentielle sont explicitement conservés", () => {
  assert.equal(AFTER_EXPIRATION.alwaysKept.some(line => /export et la suppression/.test(line)), true);
  assert.match(AFTER_EXPIRATION.suspended, /nouvelles fonctions Premium/);
  assert.equal(Object.isFrozen(CAPABILITIES) && Object.isFrozen(CAPABILITIES[0]), true);
});
