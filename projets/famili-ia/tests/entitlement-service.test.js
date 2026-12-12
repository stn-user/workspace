import assert from "node:assert/strict";
import test from "node:test";
import { createEntitlementCache, createEntitlementService } from "../entitlement-service.js";
import { CAPABILITIES, ENTITLEMENT_STATES } from "../premium-products.js";

const DAY = 24 * 60 * 60 * 1000;
const T0 = Date.UTC(2026, 11, 12, 12, 0, 0);

function setup({ responses = [], withRestore = false, cacheFails = false, cacheRecord = null, offlineToleranceMs = 0 } = {}) {
  const clock = { now: T0 };
  const queue = [...responses];
  const calls = [];
  const next = async method => {
    calls.push(method);
    const item = queue.shift();
    if (item instanceof Error) throw item;
    return item;
  };
  const adapter = { platform: "android", queryEntitlement: () => next("query") };
  if (withRestore) adapter.restore = () => next("restore");
  const stored = { record: cacheRecord, writes: [], cleared: 0 };
  const cache = {
    load: async () => stored.record,
    save: async record => {
      if (cacheFails) throw new Error("disk full");
      stored.record = { id: "entitlement-cache", ...record };
      stored.writes.push(record);
    },
    clear: async () => { stored.record = null; stored.cleared += 1; }
  };
  const service = createEntitlementService({ adapter, cache, now: () => clock.now, offlineToleranceMs });
  const events = [];
  service.subscribe(event => events.push(event));
  return { service, clock, calls, stored, events, queue };
}

const iso = ms => new Date(ms).toISOString();
const active = (extra = {}) => ({ status: "active", productId: "premium-monthly", periodEnd: iso(T0 + 30 * DAY), autoRenew: true, ...extra });

test("sans cache ni vérification, l'état est gratuit et jamais fixé par l'interface", () => {
  const { service } = setup();
  const snapshot = service.getSnapshot();
  assert.deepEqual([snapshot.state, snapshot.source, snapshot.stale], ["free", "none", false]);
  assert.equal(Object.isFrozen(snapshot), true);
  assert.throws(() => { snapshot.state = "active"; }, TypeError);
  assert.equal(service.getSnapshot().state, "free");
  assert.equal("setState" in service, false);
});

test("une vérification de boutique donne le droit, l'enregistre et notifie une fois", async () => {
  const { service, stored, events } = setup({ responses: [active(), active()] });
  const snapshot = await service.refresh();
  assert.deepEqual([snapshot.state, snapshot.productId, snapshot.autoRenew, snapshot.source], ["active", "premium-monthly", true, "store"]);
  assert.equal(service.getAccess("assistant-enriched").status, "granted");
  assert.deepEqual(Object.keys(stored.writes[0]).sort(),
    ["autoRenew", "expiresAt", "lastVerifiedAt", "platform", "productId", "schemaVersion", "state"]);
  assert.deepEqual(events.map(event => [event.reason, event.previousState, event.snapshot.state]), [["refresh", "free", "active"]]);
  await service.refresh();
  assert.equal(events.length, 1);
});

test("la restauration met à jour le droit, avec l'adaptateur dédié ou à défaut la requête", async () => {
  const dedicated = setup({ withRestore: true, responses: [active({ productId: "premium-yearly" })] });
  const restored = await dedicated.service.restore();
  assert.deepEqual([restored.state, restored.productId, dedicated.calls], ["active", "premium-yearly", ["restore"]]);
  assert.equal(dedicated.events[0].reason, "restore");

  const fallback = setup({ responses: [active()] });
  await fallback.service.restore();
  assert.deepEqual(fallback.calls, ["query"]);
});

test("une période écoulée, une grâce, une attente d'achat et l'absence d'achat sont distinguées", async () => {
  const cases = [
    [{ status: "none", productId: null }, "free"],
    [{ status: "pending", productId: "premium-monthly" }, "pending"],
    [{ status: "grace", productId: "premium-monthly", periodEnd: iso(T0 + 3 * DAY) }, "grace"],
    [{ status: "expired", productId: "premium-yearly" }, "expired"],
    [{ status: "active", productId: "premium-monthly", periodEnd: iso(T0 - 1000) }, "expired"]
  ];
  for (const [response, expected] of cases) {
    const { service } = setup({ responses: [response] });
    assert.equal((await service.refresh()).state, expected, JSON.stringify(response));
  }
  const pending = setup({ responses: [{ status: "pending", productId: "premium-monthly" }] });
  await pending.service.refresh();
  assert.equal(pending.service.getAccess("assistant-enriched").status, "locked");
  assert.equal(pending.service.getAccess("assistant-enriched").reason, "purchase-pending");
});

test("une réponse hors contrat est refusée sans écraser le dernier droit vérifié", async () => {
  const { service, stored } = setup({ responses: [
    active(),
    { status: "gold", productId: "premium-monthly" },
    { status: "active", productId: "premium-weekly" },
    { status: "active", productId: null },
    "oups"
  ] });
  await service.refresh();
  const written = stored.writes.length;
  for (const code of ["invalid-store-response", "invalid-store-response", "invalid-store-response", "invalid-store-response"]) {
    const snapshot = await service.refresh();
    assert.equal(snapshot.lastError, code);
    assert.deepEqual([snapshot.state, snapshot.stale], ["active", true]);
  }
  assert.equal(stored.writes.length, written);
});

test("hors ligne : le droit en cache reste honoré jusqu'à la fin de période connue, puis passe à l'erreur de vérification", async () => {
  const { service, clock } = setup({ responses: [active(), new Error("hors ligne"), new Error("hors ligne")] });
  await service.refresh();
  const failed = await service.refresh();
  assert.deepEqual([failed.state, failed.stale, failed.lastError], ["active", true, "store-unavailable"]);
  assert.equal(service.getAccess("assistant-enriched").status, "granted");

  clock.now = T0 + 31 * DAY;
  const lapsed = service.getSnapshot();
  assert.equal(lapsed.state, "error");
  assert.equal(service.getAccess("assistant-enriched").reason, "store-unavailable");
  assert.equal(service.getAccess("data-access").status, "granted");
});

test("une résiliation demandée garde le droit jusqu'à la fin, puis l'expire", async () => {
  const { service, clock } = setup({ responses: [active({ autoRenew: false })] });
  const snapshot = await service.refresh();
  assert.deepEqual([snapshot.state, snapshot.autoRenew], ["active", false]);
  clock.now = T0 + 31 * DAY;
  assert.equal(service.getSnapshot().state, "expired");
  assert.equal(service.getAccess("assistant-enriched").status, "suspended");
});

test("la tolérance hors ligne prolonge seulement si elle est configurée", async () => {
  const { service, clock } = setup({ responses: [active()], offlineToleranceMs: 2 * DAY });
  await service.refresh();
  clock.now = T0 + 31 * DAY;
  assert.equal(service.getSnapshot().state, "active");
  clock.now = T0 + 33 * DAY;
  assert.equal(service.getSnapshot().state, "error");
});

test("sans cache ni réponse, un échec donne l'état d'erreur ; l'Essentielle et les données restent accordées", async () => {
  const { service } = setup({ responses: [new Error("boutique indisponible")] });
  const snapshot = await service.refresh();
  assert.deepEqual([snapshot.state, snapshot.lastError], ["error", "store-unavailable"]);
  assert.equal(service.getAccess("assistant-enriched").status, "locked");
  assert.equal(service.getAccess("family-profiles").status, "granted");
  assert.equal(service.getAccess("data-access").existingDataAccessible, true);
});

test("le cache est relu au démarrage ; un cache altéré, ancien ou d'une autre plateforme est ignoré", async () => {
  const record = { id: "entitlement-cache", schemaVersion: 1, platform: "android", state: "active", productId: "premium-monthly",
    expiresAt: iso(T0 + 5 * DAY), autoRenew: true, lastVerifiedAt: iso(T0 - DAY) };
  const loaded = setup({ cacheRecord: record });
  const snapshot = await loaded.service.load();
  assert.deepEqual([snapshot.state, snapshot.source, snapshot.stale], ["active", "cache", true]);
  assert.deepEqual(loaded.calls, [], "aucune requête de boutique au chargement");

  for (const bad of [
    { ...record, platform: "web" },
    { ...record, state: "platinum" },
    { ...record, extra: true },
    { ...record, productId: "premium-weekly" },
    { ...record, expiresAt: "demain" },
    { ...record, schemaVersion: 2 },
    "texte"
  ]) {
    const ignored = setup({ cacheRecord: bad });
    assert.equal((await ignored.service.load()).state, "free", JSON.stringify(bad));
  }
});

test("un cache non lisible ou non inscriptible n'empêche ni le droit ni la lecture", async () => {
  const failingWrite = setup({ responses: [active()], cacheFails: true });
  const snapshot = await failingWrite.service.refresh();
  assert.deepEqual([snapshot.state, snapshot.cacheError], ["active", "cache-write-failed"]);

  const adapter = { platform: "web", queryEntitlement: async () => active() };
  const service = createEntitlementService({
    adapter, cache: { load: async () => { throw new Error("illisible"); }, save: async () => {}, clear: async () => {} }
  });
  assert.deepEqual([(await service.load()).state, service.getSnapshot().cacheError], ["free", "cache-read-failed"]);
});

test("le service ne touche qu'à son enregistrement de cache : aucune donnée n'est lue, écrite ou supprimée", async () => {
  const touched = [];
  const records = new Map();
  const cache = createEntitlementCache({
    get: async id => { touched.push(["get", id]); return records.get(id) ?? null; },
    put: async record => { touched.push(["put", record.id]); records.set(record.id, record); },
    remove: async id => { touched.push(["remove", id]); records.delete(id); }
  });
  const responses = [active(), { status: "expired", productId: "premium-monthly" }, { status: "none", productId: null }];
  const service = createEntitlementService({ adapter: { platform: "android", queryEntitlement: async () => responses.shift() }, cache });
  await service.load();
  await service.refresh();
  await service.refresh();
  await service.restore();
  await service.clear();
  assert.equal(touched.every(([, id]) => id === "entitlement-cache"), true);
  assert.deepEqual(touched.map(([operation]) => operation), ["get", "put", "put", "put", "remove"]);
});

test("restauration et expiration ne verrouillent jamais consultation, export, suppression ni l'Essentielle", async () => {
  const states = [
    { status: "none", productId: null }, { status: "pending", productId: "premium-monthly" },
    active(), { status: "grace", productId: "premium-monthly", periodEnd: iso(T0 + DAY) },
    { status: "expired", productId: "premium-monthly" }
  ];
  for (const response of states) {
    const { service } = setup({ responses: [response] });
    await service.restore();
    for (const entry of CAPABILITIES.filter(item => item.tier === "essential")) {
      assert.equal(service.getAccess(entry.id).status, "granted", `${entry.id}/${response.status}`);
    }
    assert.equal(service.getAccess("data-access").existingDataAccessible, true);
  }
  const failing = setup({ responses: [new Error("x")] });
  await failing.service.refresh();
  assert.equal(failing.service.getAccess("data-access").status, "granted");
  assert.equal(ENTITLEMENT_STATES.includes(failing.service.getSnapshot().state), true);
});

test("les vérifications simultanées partagent une seule requête ; l'annulation ne change rien", async () => {
  let resolveQuery;
  let calls = 0;
  const adapter = {
    platform: "web",
    queryEntitlement: () => { calls += 1; return new Promise(resolve => { resolveQuery = resolve; }); }
  };
  const service = createEntitlementService({ adapter, now: () => T0 });
  const first = service.refresh();
  const second = service.refresh();
  assert.equal(first, second);
  resolveQuery(active());
  assert.equal((await first).state, "active");
  assert.equal(calls, 1);

  const controller = new AbortController();
  controller.abort();
  await assert.rejects(service.refresh({ signal: controller.signal }), error => error.name === "AbortError");
  assert.equal(service.getSnapshot().state, "active");
});

test("l'abonnement, l'écouteur et l'effacement du cache respectent leur contrat", async () => {
  const { service, stored, events } = setup({ responses: [active()] });
  const seen = [];
  const unsubscribe = service.subscribe(event => seen.push(event.reason));
  service.subscribe(() => { throw new Error("écouteur défaillant"); });
  await service.refresh();
  unsubscribe();
  const cleared = await service.clear();
  assert.deepEqual([cleared.state, stored.cleared, seen], ["free", 1, ["refresh"]]);
  assert.equal(events.at(-1).reason, "clear");
  assert.throws(() => service.subscribe("x"), TypeError);
  assert.throws(() => createEntitlementService({}), TypeError);
  assert.throws(() => createEntitlementService({ adapter: { platform: "ios", queryEntitlement() {} } }), TypeError);
  assert.throws(() => createEntitlementService({ adapter: { platform: "web", queryEntitlement() {} }, offlineToleranceMs: -1 }), RangeError);
});
