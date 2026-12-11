import assert from "node:assert/strict";
import test from "node:test";
import { LocalQwenError } from "../assistant-local-qwen.js";
import { createLocalAiController } from "../local-ai.js";
import {
  classifyLocalAiBenchmark,
  getLocalAiRuntimePressure,
  isLocalAiQualificationCurrent,
  LOCAL_AI_MODEL_ID,
  LOCAL_AI_POLICY_VERSION,
  LOCAL_AI_THRESHOLDS,
  prequalifyLocalAi,
  selectLocalAiProfile
} from "../local-ai-policy.js";
import { createAndroidQwenEngine } from "../local-qwen-android.js";

const GIBIBYTE = 1024 ** 3;
const healthy = {
  totalMemoryBytes: 8 * GIBIBYTE,
  availableMemoryBytes: 4 * GIBIBYTE,
  availableStorageBytes: 10 * GIBIBYTE,
  lowMemory: false,
  thermalStatus: 0
};
const scenario = (firstResponseMs, completeMs, overrides = {}) => ({ firstResponseMs, completeMs, citationsValid: true, ...overrides });
const benchmark = (overrides = {}) => ({
  completed: true,
  errors: 0,
  coldSimple: scenario(4_000, 9_000),
  warmDocumentary: scenario(3_000, 12_000),
  warmSimple: scenario(2_000, 6_000),
  minimumAvailableMemoryBytes: 1.5 * GIBIBYTE,
  maximumThermalStatus: 0,
  lowMemory: false,
  durationMs: 30_000,
  ...overrides
});

test("la préqualification échoue de façon explicite sans mesure, avec peu de mémoire ou en surchauffe", () => {
  assert.equal(prequalifyLocalAi(healthy).ok, true);
  assert.equal(prequalifyLocalAi(null).reason, "measurement-unavailable");
  assert.equal(prequalifyLocalAi({ ...healthy, thermalStatus: -1 }).reason, "measurement-unavailable");
  assert.equal(prequalifyLocalAi({ ...healthy, lowMemory: true }).reason, "low-memory");
  assert.equal(prequalifyLocalAi({ ...healthy, availableMemoryBytes: 1 * GIBIBYTE }).reason, "insufficient-memory");
  assert.equal(prequalifyLocalAi({ ...healthy, thermalStatus: 3 }).reason, "thermal");
  assert.equal(prequalifyLocalAi({ ...healthy, availableStorageBytes: 1 * GIBIBYTE }, { requireModelStorage: true }).reason, "insufficient-storage");
});

test("le benchmark classe compatible, limité ou incompatible selon les temps mesurés", () => {
  assert.equal(classifyLocalAiBenchmark(benchmark()).tier, "compatible");
  assert.equal(classifyLocalAiBenchmark(benchmark({ warmDocumentary: scenario(8_000, 28_000) })).tier, "limited");
  assert.equal(classifyLocalAiBenchmark(benchmark({ coldSimple: scenario(4_000, 25_000) })).reason, "threshold-exceeded");
  assert.equal(classifyLocalAiBenchmark(benchmark({ minimumAvailableMemoryBytes: 0.5 * GIBIBYTE })).reason, "threshold-exceeded");
  assert.equal(classifyLocalAiBenchmark(benchmark({ maximumThermalStatus: 3 })).reason, "threshold-exceeded");
  assert.equal(classifyLocalAiBenchmark(benchmark({ lowMemory: true })).reason, "low-memory");
  assert.equal(classifyLocalAiBenchmark(benchmark({ durationMs: 120_000 })).reason, "qualification-too-long");
});

test("une citation invalide, une erreur ou un premier délai manquant ne qualifient jamais l'appareil", () => {
  assert.equal(classifyLocalAiBenchmark(benchmark({ warmSimple: scenario(1_000, 2_000, { citationsValid: false }) })).reason, "qualification-failed");
  assert.equal(classifyLocalAiBenchmark(benchmark({ errors: 1 })).reason, "qualification-failed");
  assert.equal(classifyLocalAiBenchmark(benchmark({ coldSimple: scenario(NaN, 2_000) })).reason, "qualification-failed");
  assert.equal(classifyLocalAiBenchmark(null).tier, "incompatible");
});

test("seuls les profils validés sont sélectionnés, sauf autorisation explicite", () => {
  assert.equal(selectLocalAiProfile("compatible")?.id, "reference-q8");
  assert.equal(selectLocalAiProfile("limited"), null);
  assert.equal(selectLocalAiProfile("limited", { thresholds: { ...LOCAL_AI_THRESHOLDS, allowUnvalidatedProfiles: true } })?.maxEvidencePassages, 2);
  assert.equal(selectLocalAiProfile("incompatible"), null);
});

test("une qualification expire ou change avec la politique et le modèle", () => {
  const now = Date.parse("2026-12-11T10:00:00Z");
  const record = { policyVersion: LOCAL_AI_POLICY_VERSION, model: LOCAL_AI_MODEL_ID, qualifiedAt: "2026-12-01T10:00:00Z" };
  assert.equal(isLocalAiQualificationCurrent(record, { now }), true);
  assert.equal(isLocalAiQualificationCurrent({ ...record, qualifiedAt: "2026-10-01T10:00:00Z" }, { now }), false);
  assert.equal(isLocalAiQualificationCurrent({ ...record, model: "autre" }, { now }), false);
  assert.equal(isLocalAiQualificationCurrent({ ...record, policyVersion: 0 }, { now }), false);
  assert.equal(isLocalAiQualificationCurrent(null, { now }), false);
});

test("la pression mémoire ou thermique est détectée pendant l'usage", () => {
  assert.equal(getLocalAiRuntimePressure(healthy, "compatible"), null);
  assert.equal(getLocalAiRuntimePressure({ ...healthy, availableMemoryBytes: 0.5 * GIBIBYTE }, "compatible"), "memory-pressure");
  assert.equal(getLocalAiRuntimePressure({ ...healthy, thermalStatus: 2 }, "compatible"), "thermal");
  assert.equal(getLocalAiRuntimePressure({ ...healthy, thermalStatus: 2 }, "limited"), null);
  assert.equal(getLocalAiRuntimePressure({ ...healthy, thermalStatus: undefined }, "compatible"), "measurement-unavailable");
});

function memoryStore() {
  const rows = new Map();
  return {
    rows,
    get: async (_name, id) => rows.get(id) ?? null,
    put: async (_name, value) => { rows.set(value.id, value); }
  };
}

const simpleText = JSON.stringify({
  status: "answered",
  answer: "Le montant est de 321 euros TTC.",
  claims: [{ text: "Montant : 321 euros TTC", citations: [{ evidenceId: "qualification-1", quote: "Montant total : 321 euros TTC" }] }]
});
const documentaryText = JSON.stringify({
  status: "answered",
  answer: "La garantie dure 24 mois.",
  claims: [{ text: "Garantie de 24 mois", citations: [{ evidenceId: "qualification-2", quote: "Durée de la garantie : 24 mois" }] }]
});

function qualificationHarness({ durations = [9_000, 12_000, 6_000], snapshot = healthy, firstTokenMs = 3_000, modelStatus = "ready" } = {}) {
  let time = 0;
  let call = 0;
  const store = memoryStore();
  const engine = {
    getStatus: async () => ({ state: modelStatus }),
    runGeneration: async ({ question, signal }) => {
      if (signal?.aborted) throw new LocalQwenError("La demande à Qwen local a été annulée.");
      const duration = durations[call++];
      if (duration instanceof Error) throw duration;
      time += duration;
      return { text: question.includes("garantie") ? documentaryText : simpleText, firstTokenMs, modelLoadMs: 500 };
    }
  };
  const controller = createLocalAiController({
    engine,
    getSnapshot: async () => snapshot,
    store,
    clock: () => time,
    now: () => Date.parse("2026-12-11T10:00:00Z")
  });
  return { controller, store, engine };
}

test("une qualification réussie active le profil de référence et la conserve", async () => {
  const { controller, store } = qualificationHarness();
  const view = await controller.qualify();
  assert.equal(view.state, "active");
  assert.equal(view.profileId, "reference-q8");
  assert.equal(controller.gate.getProfile().maxEvidencePassages, 4);
  assert.equal(store.rows.get("local-ai-qualification").tier, "compatible");
});

test("un appareil trop lent est désactivé et la décision est conservée", async () => {
  const { controller, store } = qualificationHarness({ durations: [new LocalQwenError("Qwen3 mobile n'a pas répondu dans le délai de 20 secondes.")] });
  const view = await controller.qualify();
  assert.equal(view.state, "unavailable");
  assert.equal(view.reason, "threshold-exceeded");
  assert.match(view.message, /IA locale indisponible/);
  assert.equal(controller.gate.getProfile(), null);
  assert.equal(store.rows.get("local-ai-qualification").tier, "incompatible");
});

test("le palier limité reste inactif tant que son profil n'est pas validé", async () => {
  const { controller, store } = qualificationHarness({ durations: [15_000, 25_000, 15_000], firstTokenMs: 6_000 });
  const view = await controller.qualify();
  assert.equal(view.state, "unavailable");
  assert.equal(view.tier, "limited");
  assert.equal(view.reason, "no-validated-profile");
  assert.equal(store.rows.get("local-ai-qualification").profileId, null);
});

test("un état passager (chaleur) n'est pas conservé et n'exécute aucun benchmark", async () => {
  const { controller, store } = qualificationHarness({ snapshot: { ...healthy, thermalStatus: 3 } });
  const view = await controller.qualify();
  assert.equal(view.reason, "thermal");
  assert.equal(store.rows.size, 0);
});

test("sans mesure thermique, la qualification échoue sans rien conserver", async () => {
  const { controller, store } = qualificationHarness({ snapshot: { ...healthy, thermalStatus: -1 } });
  assert.equal((await controller.qualify()).reason, "measurement-unavailable");
  assert.equal(store.rows.size, 0);
});

test("annuler la vérification n'enregistre rien et laisse la vérification à refaire", async () => {
  const { controller, store } = qualificationHarness({ durations: [new LocalQwenError("La demande à Qwen local a été annulée.")] });
  const view = await controller.qualify();
  assert.equal(view.state, "needs-qualification");
  assert.equal(store.rows.size, 0);
});

test("une qualification enregistrée est restaurée et une plus ancienne est ignorée", async () => {
  const { controller, store } = qualificationHarness();
  await controller.qualify();
  const restored = createLocalAiController({ engine: {}, getSnapshot: async () => healthy, store, now: () => Date.parse("2026-12-12T10:00:00Z") });
  assert.equal((await restored.load()).state, "active");
  const expired = createLocalAiController({ engine: {}, getSnapshot: async () => healthy, store, now: () => Date.parse("2027-03-01T10:00:00Z") });
  assert.equal((await expired.load()).state, "needs-qualification");
});

const evidence = Array.from({ length: 4 }, (_, index) => ({ id: `evidence-${index + 1}`, text: `Passage ${index + 1}`, verified: true }));
const readyPlugin = (calls, extra = {}) => ({
  getStatus: async () => ({ state: "ready", downloadedBytes: 1, totalBytes: 1 }),
  cancel: async () => { calls.cancel += 1; },
  generate: async request => { calls.generate.push(request); return { text: "{}" }; },
  ...extra
});

test("le moteur n'appelle pas Qwen sans profil actif et explique l'indisponibilité", async () => {
  const calls = { generate: [], cancel: 0 };
  const engine = createAndroidQwenEngine(readyPlugin(calls), {
    gate: { getProfile: () => null, explainUnavailable: () => "IA locale indisponible pour le moment.", checkPressure: async () => null }
  });
  await assert.rejects(engine.requestRawOutput({ question: "Question fictive", evidence }), /IA locale indisponible/);
  assert.equal(calls.generate.length, 0);
});

test("le profil actif limite les passages transmis et le budget de sortie", async () => {
  const calls = { generate: [], cancel: 0 };
  const engine = createAndroidQwenEngine(readyPlugin(calls), {
    gate: {
      getProfile: () => ({ maxEvidencePassages: 2, maxTokens: 150 }),
      explainUnavailable: () => "",
      checkPressure: async () => null
    }
  });
  await engine.requestRawOutput({ question: "Question fictive", evidence });
  const [request] = calls.generate;
  assert.equal(request.maxTokens, 150);
  assert.ok(request.prompt.includes("Passage 2"));
  assert.ok(!request.prompt.includes("Passage 3"));
});

test("une pression mémoire ou thermique avant ou pendant la génération arrête Qwen", async () => {
  const calls = { generate: [], cancel: 0 };
  const blocked = createAndroidQwenEngine(readyPlugin(calls), {
    gate: { getProfile: () => ({ maxEvidencePassages: 4, maxTokens: 192 }), explainUnavailable: () => "", checkPressure: async () => "L'appareil est trop chaud pour le moment." }
  });
  await assert.rejects(blocked.requestRawOutput({ question: "Question fictive", evidence }), /trop chaud/);
  assert.equal(calls.generate.length, 0);

  let pressure = null;
  const monitored = createAndroidQwenEngine(readyPlugin(calls, { generate: () => new Promise(() => {}) }), {
    monitorIntervalMs: 5,
    gate: {
      getProfile: () => ({ maxEvidencePassages: 4, maxTokens: 192 }),
      explainUnavailable: () => "",
      checkPressure: async () => pressure
    }
  });
  const pending = monitored.requestRawOutput({ question: "Question fictive", evidence });
  setTimeout(() => { pressure = "La mémoire disponible est insuffisante pour le moment."; }, 20);
  await assert.rejects(pending, /mémoire disponible est insuffisante/);
  assert.equal(calls.cancel, 1);
});
