import assert from "node:assert/strict";
import test from "node:test";
import {
  createFaceConsentService,
  FaceConsentError,
  FaceConsentReceiptError,
  runConsentedFaceAnalysisTask
} from "../face-consent.js";

const SENSITIVE_MARKERS = [
  "SYNTHETIC-PHOTO-MARKER",
  "SYNTHETIC-TEMPLATE-MARKER",
  "SYNTHETIC-PROFILE-MARKER"
];

function createMemoryStorage({ setItem = () => {} } = {}) {
  const values = new Map();
  return {
    getItem: key => values.get(key) ?? null,
    setItem(key, value) {
      setItem(key, value);
      values.set(key, value);
    },
    removeItem: key => values.delete(key)
  };
}

function setup(decisions, options = {}) {
  const events = [];
  const storage = options.storage ?? createMemoryStorage();
  const consent = createFaceConsentService({
    onEvent: event => events.push(event),
    storage,
    now: options.now
  });
  const queue = [...decisions];
  const ask = async () => queue.shift();
  const reads = [];
  const results = [];
  const run = (taskId, overrides = {}) => runConsentedFaceAnalysisTask({
    consent,
    taskId,
    scopeLabel: "Photos synthétiques",
    ask,
    items: [
      { id: "a", photo: SENSITIVE_MARKERS[0], template: SENSITIVE_MARKERS[1], profile: SENSITIVE_MARKERS[2] },
      { id: "b", photo: SENSITIVE_MARKERS[0], template: SENSITIVE_MARKERS[1], profile: SENSITIVE_MARKERS[2] }
    ],
    analyzeItem: async item => {
      reads.push(item.id);
      return { status: "unknown" };
    },
    onResult: result => results.push(result),
    ...overrides
  });
  return { consent, events, reads, results, run, storage };
}

test("sans accord valide ou après refus, aucune photo n'est lue ni transmise", async () => {
  for (const decision of ["refused", undefined, true, "granted ", null]) {
    const { reads, results, run } = setup([decision]);
    const iterated = [];
    await assert.rejects(
      run("task-1", {
        items: (function* () { iterated.push("read"); yield { id: "a" }; })(),
        totalItems: 1
      }),
      error => error instanceof FaceConsentError && error.code === "refused"
    );
    assert.deepEqual([reads, results, iterated], [[], [], []]);
  }
});

test("un échec de la demande ou une annulation pendant la demande vaut refus", async () => {
  const { consent, reads, run } = setup([]);
  await assert.rejects(run("task-1", { ask: async () => { throw new Error("boom"); } }), FaceConsentError);
  const controller = new AbortController();
  await assert.rejects(run("task-2", {
    signal: controller.signal,
    ask: async () => { controller.abort(); return "granted"; }
  }), FaceConsentError);
  assert.deepEqual(reads, []);
  assert.equal(consent.isValid({ taskId: "task-2", active: true }), false);
});

test("chaque nouvelle tâche demande un nouvel accord", async () => {
  const { events, reads, run } = setup(["granted", "refused"]);
  await run("task-1");
  assert.deepEqual(reads, ["a", "b"]);
  await assert.rejects(run("task-2"), FaceConsentError);
  assert.deepEqual(reads, ["a", "b"]);
  assert.deepEqual(events.map(event => event.type), [
    "requested", "granted", "ended", "requested", "refused"
  ]);
});

test("retirer l'accord arrête la tâche avant la photo suivante", async () => {
  const { consent, reads, run } = setup(["granted"]);
  const grants = [];
  const states = [];
  const results = [];
  const original = consent.request;
  consent.request = async options => {
    const grant = await original(options);
    grants.push(grant);
    return grant;
  };
  await assert.rejects(run("task-1", {
    onState: update => states.push(update.state),
    onResult: result => results.push(result),
    analyzeItem: async item => {
      reads.push(item.id);
      consent.withdraw(grants[0]);
      await Promise.resolve();
      return { status: "unknown" };
    }
  }), error => error.name === "AbortError" && error.status === "cancelled");
  assert.deepEqual(reads, ["a"]);
  assert.deepEqual(results, []);
  assert.deepEqual(states, ["awaiting-consent", "running", "cancelled"]);
  assert.equal(consent.isValid(grants[0]), false);
});

test("annuler pendant une analyse la laisse finir, sans résultat ni nouvelle photo", async () => {
  const { consent, reads, run } = setup(["granted"]);
  const controller = new AbortController();
  let produced = 0;
  let cleaned = false;
  const results = [];
  const states = [];
  async function* source() {
    while (true) {
      produced += 1;
      yield { id: `item-${produced}` };
    }
  }
  await assert.rejects(run("task-1", {
    items: source(),
    totalItems: 5,
    signal: controller.signal,
    onState: update => states.push(update.state),
    onResult: result => results.push(result),
    analyzeItem: async item => {
      reads.push(item.id);
      controller.abort();
      await Promise.resolve();
      cleaned = true;
    }
  }), error => error.name === "AbortError" && error.status === "cancelled");
  assert.deepEqual(reads, ["item-1"]);
  assert.equal(produced, 1);
  assert.equal(cleaned, true);
  assert.deepEqual(results, []);
  assert.deepEqual(states, ["awaiting-consent", "running", "cancelled"]);
  assert.equal(consent.isValid({ taskId: "task-1", active: true }), false);
});

test("un accord terminé n'est ni valide ni réutilisable pour la même tâche", async () => {
  const consent = createFaceConsentService({ storage: createMemoryStorage() });
  let asked = 0;
  const ask = async () => { asked += 1; return "granted"; };
  const first = await consent.request({ taskId: "task-1", ask });
  consent.end(first);
  assert.equal(consent.isValid(first), false);
  assert.equal(consent.withdraw(first), false);
  const second = await consent.request({ taskId: "task-1", ask });
  assert.equal(asked, 2);
  assert.notEqual(second, first);
  assert.equal(consent.isValid(first), false);
});

test("le reçu minimal est local, horodaté, limité à la portée et expire à 90 jours", async () => {
  let now = Date.UTC(2026, 11, 4, 12);
  const { consent, run } = setup(["granted", "refused"], { now: () => now });
  await run("task-1");
  await assert.rejects(run("task-2"));

  const receipts = consent.getReceipts();
  assert.equal(receipts.length, 2);
  assert.deepEqual(Object.keys(receipts[0]).sort(), [
    "decision", "expiresAt", "noticeVersion", "scope", "timestamp"
  ]);
  assert.equal(receipts[0].decision, "accepted");
  assert.equal(receipts[1].decision, "refused");
  assert.equal(receipts[0].scope, "local-facial-indexing");
  assert.equal(Date.parse(receipts[0].expiresAt) - Date.parse(receipts[0].timestamp), 90 * 24 * 60 * 60 * 1000);
  assert.equal(receipts[0].timestamp, new Date(now).toISOString());

  now += 90 * 24 * 60 * 60 * 1000;
  assert.deepEqual(consent.getReceipts(), []);
});

test("une erreur de stockage du reçu bloque le traitement", async () => {
  const storage = createMemoryStorage({ setItem: () => { throw new Error("storage unavailable"); } });
  const { reads, run } = setup(["granted"], { storage });
  await assert.rejects(run("task-1"), FaceConsentReceiptError);
  assert.deepEqual(reads, []);
});

test("journaux, événements et reçus ne contiennent aucune donnée sensible", async () => {
  const logged = [];
  const originals = {};
  const states = [];
  for (const level of ["log", "info", "warn", "error", "debug"]) {
    originals[level] = console[level];
    console[level] = (...args) => logged.push(args);
  }
  try {
    const { consent, events, run, storage } = setup(["granted", "refused"]);
    await run("task-1", { onState: update => states.push(update) });
    await assert.rejects(run("task-2", { onState: update => states.push(update) }));
    const serialized = JSON.stringify([
      events, logged, states, consent.getReceipts(),
      storage.getItem("famili-ia-face-consent-receipts")
    ]);
    for (const marker of SENSITIVE_MARKERS) {
      assert.equal(serialized.includes(marker), false);
    }
    assert.equal(serialized.includes("Photos synthétiques"), false);
    assert.deepEqual(states, [
      { state: "awaiting-consent" }, { state: "running" }, { state: "completed" },
      { state: "awaiting-consent" }, { state: "refused" }
    ]);
    for (const event of events) {
      assert.deepEqual(Object.keys(event), ["type"]);
    }
    assert.deepEqual(logged, []);
  } finally {
    Object.assign(console, originals);
  }
});
