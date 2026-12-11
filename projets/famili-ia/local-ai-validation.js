// Point d'entrée de mesure pour le lot de validation matériel (Phase 7bis).
// Chargé uniquement par un build avec VITE_LOCAL_AI_VALIDATION=1 ; jamais dans l'application standard.
import { get, put } from "./db.js";
import { validateLocalQwenOutput, buildLocalQwenMessages } from "./assistant-local-qwen.js";
import { createLocalAiController, LOCAL_AI_QUALIFICATION_SCENARIOS } from "./local-ai.js";
import { LOCAL_AI_THRESHOLDS } from "./local-ai-policy.js";
import { ANDROID_QWEN_GRAMMAR, ANDROID_QWEN_OPTIONS, buildAndroidQwenPrompt, createAndroidQwenEngine } from "./local-qwen-android.js";

const RECORD_ID = "local-ai-qualification";
const CALIBRATION_TIMEOUT_MS = 900_000;

function scaleTier(tier, scale) {
  return {
    ...tier,
    firstResponseMs: tier.firstResponseMs * scale,
    simpleCompleteMs: tier.simpleCompleteMs * scale,
    documentaryCompleteMs: tier.documentaryCompleteMs * scale
  };
}

export function installLocalAiValidationHook({ localAi, androidQwen, plugin, setSnapshotOverride }) {
  let override = null;
  let scaled = null;

  const snapshotWithOverride = async () => ({ ...(await plugin.getResourceSnapshot()), ...(override ?? {}) });

  async function sampleWhile(task, intervalMs = 1_000) {
    const samples = [];
    let stopped = false;
    const timer = intervalMs ? setInterval(async () => {
      if (stopped) return;
      try { samples.push(await plugin.getResourceSnapshot()); } catch { /* mesure ignorée */ }
    }, intervalMs) : null;
    try {
      return { value: await task(), samples };
    } finally {
      stopped = true;
      if (timer) clearInterval(timer);
    }
  }

  function summarize(samples) {
    const finite = key => samples.map(sample => sample[key]).filter(Number.isFinite);
    return {
      sampleCount: samples.length,
      minimumAvailableMemoryBytes: finite("availableMemoryBytes").length ? Math.min(...finite("availableMemoryBytes")) : null,
      maximumAppPssBytes: finite("appPssBytes").length ? Math.max(...finite("appPssBytes")) : null,
      maximumThermalStatus: finite("thermalStatus").length ? Math.max(...finite("thermalStatus")) : null,
      lowMemorySeen: samples.some(sample => sample.lowMemory === true)
    };
  }

  window.__localAiValidation = Object.freeze({
    version: 1,
    getView: () => localAi.getView(),
    load: () => localAi.load(),
    qualify: () => localAi.qualify(),
    cancelQualification: () => localAi.cancelQualification(),
    getModelStatus: () => androidQwen.getStatus(),
    /** Variante CPU sélectionnée et extensions du moteur natif, via le plugin (chemin produit). */
    nativeInfo: () => plugin.getNativeInfo(),
    ensureModel: () => androidQwen.ensureModel(),
    getSnapshot: () => plugin.getResourceSnapshot(),
    readRecord: () => get("source_sync", RECORD_ID),
    async resetQualification() {
      await put("source_sync", { id: RECORD_ID, policyVersion: 0 });
      return localAi.load();
    },
    // Injecte des valeurs de ressources (ex. mémoire disponible) pour exercer les garde-fous.
    setSnapshotOverride(values) {
      override = values ?? null;
      setSnapshotOverride(values ? () => values : null);
    },
    /**
     * Qualification avec des limites de temps multipliées par `scale` (mémoire, thermique et citations inchangés).
     * Ne vaut pas verdict produit : sert à exercer activation, profil et garde-fous sur un matériel plus lent
     * que les seuils (émulateur). Le résultat reste en mémoire et n'est pas conservé.
     */
    async qualifyScaled(scale) {
      if (!(scale >= 1)) throw new TypeError("scale doit être ≥ 1.");
      const rows = new Map();
      const thresholds = {
        ...LOCAL_AI_THRESHOLDS,
        compatible: scaleTier(LOCAL_AI_THRESHOLDS.compatible, scale),
        limited: scaleTier(LOCAL_AI_THRESHOLDS.limited, scale),
        maximumQualificationMs: LOCAL_AI_THRESHOLDS.maximumQualificationMs * scale
      };
      let engine = null;
      const controller = createLocalAiController({
        engine: { getStatus: () => engine.getStatus(), runGeneration: request => engine.runGeneration(request) },
        getSnapshot: snapshotWithOverride,
        store: { get: async (_name, id) => rows.get(id) ?? null, put: async (_name, value) => { rows.set(value.id, value); } },
        thresholds
      });
      engine = createAndroidQwenEngine(plugin, { gate: controller.gate, monitorIntervalMs: 1_000 });
      const view = await controller.qualify();
      scaled = { controller, engine, scale };
      return { scale, view, record: rows.get(RECORD_ID) ?? null };
    },
    getScaledView: () => scaled?.controller.getView() ?? null,
    /** Mesure minimale du moteur natif (comparaison de builds) : prefill et decode en jetons par seconde. */
    async microbench({ runs: runCount = 2 } = {}) {
      const scenario = LOCAL_AI_QUALIFICATION_SCENARIOS.simple;
      const nativeInfo = await plugin.getNativeInfo();
      const before = await plugin.getResourceSnapshot();
      const runs = [];
      for (const name of ["coldSimple", "warmSimple"].slice(0, runCount)) {
        const startedAt = performance.now();
        const result = await androidQwen.runGeneration({
          question: scenario.question,
          evidence: scenario.evidence,
          timeoutMs: CALIBRATION_TIMEOUT_MS
        });
        const perSecond = (tokens, ms) => (Number.isFinite(tokens) && ms > 0 ? Number((tokens / (ms / 1000)).toFixed(2)) : null);
        runs.push({
          name,
          wallMs: Math.round(performance.now() - startedAt),
          modelLoadMs: result.modelLoadMs ?? null,
          firstTokenMs: result.firstTokenMs ?? null,
          promptTokens: result.promptTokens ?? null,
          generatedTokens: result.generatedTokens ?? null,
          prefillMs: result.prefillMs ?? null,
          decodeMs: result.decodeMs ?? null,
          prefillTokensPerSecond: perSecond(result.promptTokens, result.prefillMs),
          decodeTokensPerSecond: perSecond(result.generatedTokens, result.decodeMs),
          availableMemoryBytesAfter: (await plugin.getResourceSnapshot()).availableMemoryBytes
        });
      }
      return { nativeInfo, before, runs };
    },
    /**
     * Diagnostic : même demande avec et sans grammaire GBNF, pour isoler le coût de l'échantillonnage contraint
     * (151 936 jetons de vocabulaire évalués contre la grammaire à chaque jeton).
     */
    async grammarProbe() {
      const scenario = LOCAL_AI_QUALIFICATION_SCENARIOS.simple;
      const prompt = buildAndroidQwenPrompt(buildLocalQwenMessages(scenario.question, scenario.evidence));
      const runs = [];
      for (const [name, grammar] of [["withGrammar", ANDROID_QWEN_GRAMMAR], ["withoutGrammar", ""]]) {
        const startedAt = performance.now();
        const result = await plugin.generate({ prompt, grammar, ...ANDROID_QWEN_OPTIONS });
        const perSecond = (tokens, ms) => (Number.isFinite(tokens) && ms > 0 ? Number((tokens / (ms / 1000)).toFixed(2)) : null);
        runs.push({
          name,
          wallMs: Math.round(performance.now() - startedAt),
          promptTokens: result.promptTokens ?? null,
          generatedTokens: result.generatedTokens ?? null,
          prefillMs: result.prefillMs ?? null,
          decodeMs: result.decodeMs ?? null,
          prefillTokensPerSecond: perSecond(result.promptTokens, result.prefillMs),
          decodeTokensPerSecond: perSecond(result.generatedTokens, result.decodeMs)
        });
      }
      return { runs };
    },
    /** Réponse passant par la porte d'activation de la qualification mise à l'échelle. */
    async probeScaled({ question, evidence, signal } = {}) {
      if (!scaled) throw new Error("qualifyScaled doit être appelé d'abord.");
      const startedAt = performance.now();
      try {
        const text = await scaled.engine.requestRawOutput({ question, evidence, signal });
        return { ok: true, wallMs: Math.round(performance.now() - startedAt), text };
      } catch (error) {
        return { ok: false, wallMs: Math.round(performance.now() - startedAt), error: error?.message ?? String(error) };
      }
    },
    /** Mesures brutes sans délai produit : sert uniquement à calibrer les seuils. */
    async calibrate({ sampling = true } = {}) {
      const steps = [
        ["coldSimple", LOCAL_AI_QUALIFICATION_SCENARIOS.simple],
        ["warmDocumentary", LOCAL_AI_QUALIFICATION_SCENARIOS.documentary],
        ["warmSimple", LOCAL_AI_QUALIFICATION_SCENARIOS.simple]
      ];
      const results = [];
      const before = await plugin.getResourceSnapshot();
      const { samples } = await sampleWhile(async () => {
        for (const [name, scenario] of steps) {
          const startedAt = performance.now();
          const result = await androidQwen.runGeneration({
            question: scenario.question,
            evidence: scenario.evidence,
            timeoutMs: CALIBRATION_TIMEOUT_MS
          });
          let citationsValid = false;
          try {
            citationsValid = validateLocalQwenOutput(result.text, scenario.evidence).status === scenario.expectedStatus;
          } catch { /* citation invalide */ }
          results.push({
            name,
            wallMs: Math.round(performance.now() - startedAt),
            modelLoadMs: result.modelLoadMs ?? null,
            firstTokenMs: result.firstTokenMs ?? null,
            nativeDurationMs: result.durationMs ?? null,
            generatedTokens: result.generatedTokens ?? null,
            citationsValid
          });
        }
      }, sampling ? 1_000 : null);
      const after = await plugin.getResourceSnapshot();
      return { steps: results, sampling, before, after, ...summarize(sampling ? samples : [before, after]) };
    },
    /** Une réponse passant par la porte d'activation (profil, pression mémoire/thermique). */
    async probe({ question, evidence, signal } = {}) {
      const startedAt = performance.now();
      try {
        const text = await androidQwen.requestRawOutput({ question, evidence, signal });
        return { ok: true, wallMs: Math.round(performance.now() - startedAt), text };
      } catch (error) {
        return { ok: false, wallMs: Math.round(performance.now() - startedAt), error: error?.message ?? String(error) };
      }
    }
  });
}
