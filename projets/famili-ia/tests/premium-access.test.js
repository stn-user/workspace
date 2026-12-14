import assert from "node:assert/strict";
import test from "node:test";
import { createPremiumAccess } from "../premium-access.js";
import { CAPABILITIES, ENTITLEMENT_STATES, LOCAL_CAPABILITIES } from "../premium-products.js";
import { createEntitlementService } from "../entitlement-service.js";
import { classifyMemoryQuery } from "../family-memory-service.js";

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 11, 12, 12, 0, 0);
const RESPONSES = {
  free: { status: "none", productId: null },
  pending: { status: "pending", productId: "premium-monthly" },
  active: { status: "active", productId: "premium-monthly", periodEnd: new Date(NOW + 30 * DAY).toISOString(), autoRenew: true },
  grace: { status: "grace", productId: "premium-monthly", periodEnd: new Date(NOW + 3 * DAY).toISOString() },
  expired: { status: "expired", productId: "premium-monthly" },
  error: new Error("Boutique indisponible.")
};

async function accessFor(state, { enforced = true, local = {} } = {}) {
  const service = createEntitlementService({
    adapter: { platform: "web", queryEntitlement: async () => { if (RESPONSES[state] instanceof Error) throw RESPONSES[state]; return RESPONSES[state]; } },
    now: () => NOW
  });
  await service.refresh();
  return createPremiumAccess({ entitlement: service, enforced, getLocal: () => local });
}

test("chaque état garde l'Essentielle, les données, l'export et la suppression accessibles", async () => {
  for (const state of ENTITLEMENT_STATES) {
    const access = await accessFor(state);
    assert.equal(access.overview().state, state);
    for (const entry of CAPABILITIES.filter(item => item.tier === "essential")) {
      const result = access.check(entry.id);
      assert.equal(result.status, "granted", `${entry.id} / ${state}`);
    }
    for (const entry of CAPABILITIES) assert.equal(access.check(entry.id).existingDataAccessible, true, `${entry.id} / ${state}`);
  }
});

test("le Premium suit le droit : ouvert en actif et en grâce, fermé ailleurs, suspendu après la fin", async () => {
  const expected = { free: "locked", pending: "locked", active: "granted", grace: "granted", expired: "suspended", error: "locked" };
  for (const [state, status] of Object.entries(expected)) {
    const access = await accessFor(state);
    assert.equal(access.check("family-exploration-search").status, status, state);
    assert.equal(access.check("assistant-enriched").status, status, state);
  }
});

test("un appareil sans enrichissements garde le Premium actif et rend seuls les avantages complémentaires indisponibles", async () => {
  const noLocal = await accessFor("active", { local: {} });
  assert.equal(noLocal.check("assistant-enriched").status, "granted");
  assert.equal(noLocal.check("enrichment-written-answers").status, "unavailable");
  assert.equal(noLocal.check("enrichment-visual-search").status, "unavailable");
  const capable = await accessFor("active", { local: { [LOCAL_CAPABILITIES.WRITING]: true, [LOCAL_CAPABILITIES.VISUAL]: true } });
  assert.equal(capable.check("enrichment-written-answers").status, "granted");
  assert.equal(capable.check("enrichment-visual-search").status, "granted");
});

test("sans application des droits, tout est accordé et l'écran le dit", async () => {
  const access = await accessFor("free", { enforced: false });
  assert.equal(access.check("assistant-enriched").status, "granted");
  const view = access.overview();
  assert.equal(view.stateLabel, "Toutes les fonctions incluses");
  assert.equal(view.groups.flatMap(group => group.items).every(item => item.status === "granted"), true);
});

test("la vue d'ensemble n'annonce pas les fonctions non annoncées et garde le détail après expiration", async () => {
  const view = (await accessFor("expired")).overview();
  const ids = view.groups.flatMap(group => group.items.map(item => item.id));
  assert.equal(ids.includes("enrichment-person-suggestions"), false);
  assert.ok(view.afterExpiration);
  assert.match(view.summary, /données et l'Essentielle restent accessibles/);
});

test("la classification des requêtes mémoire n'ajoute aucune frontière : un critère est Essentielle, le reste Premium", () => {
  const simple = [{ personIds: ["u-alex"] }, { period: { year: 2024 } }, { eventTag: "Vacances" }];
  for (const query of simple) assert.equal(classifyMemoryQuery(query).capabilityId, "memory-search-criteria", JSON.stringify(query));
  const advanced = [
    { personIds: ["u-alex", "u-mina"] },
    { groupId: "g-1" },
    { personIds: ["u-alex"], period: { year: 2024 } },
    { period: { from: "2024-01-01", toExclusive: "2024-03-01" } }
  ];
  for (const query of advanced) assert.equal(classifyMemoryQuery(query).capabilityId, "family-exploration-search", JSON.stringify(query));
});
