import { get, put } from "./db.js";
import { LocalQwenError, validateLocalQwenOutput } from "./assistant-local-qwen.js";
import {
  classifyLocalAiBenchmark,
  describeLocalAiPressure,
  getLocalAiRuntimePressure,
  isLocalAiQualificationCurrent,
  LOCAL_AI_MODEL_ID,
  LOCAL_AI_POLICY_VERSION,
  LOCAL_AI_THRESHOLDS,
  LOCAL_AI_UNAVAILABLE_MESSAGE,
  prequalifyLocalAi,
  selectLocalAiProfile
} from "./local-ai-policy.js";

const STATE_ID = "local-ai-qualification";

// Corpus exclusivement synthétique : aucune donnée de l'utilisateur n'est utilisée pendant la qualification.
const SIMPLE_SCENARIO = Object.freeze({
  question: "Quel est le montant total de la facture ?",
  evidence: [{ id: "qualification-1", text: "Facture fictive n° 0001. Montant total : 321 euros TTC.", verified: true }],
  expectedStatus: "answered"
});
const DOCUMENTARY_SCENARIO = Object.freeze({
  question: "Quelle est la durée de la garantie du lave-linge ?",
  evidence: [
    { id: "qualification-1", text: "Facture fictive n° 0002 du 12 mars 2026. Montant total : 540 euros TTC.", verified: true },
    { id: "qualification-2", text: "Lave-linge fictif. Durée de la garantie : 24 mois à compter de la date d'achat.", verified: true },
    { id: "qualification-3", text: "Contrat fictif d'assurance habitation. Échéance annuelle le 1er septembre.", verified: true },
    { id: "qualification-4", text: "Notice fictive du sèche-linge. Capacité du tambour : 8 kg.", verified: true }
  ],
  expectedStatus: "answered"
});

export const LOCAL_AI_QUALIFICATION_SCENARIOS = Object.freeze({ simple: SIMPLE_SCENARIO, documentary: DOCUMENTARY_SCENARIO });

const MESSAGES = Object.freeze({
  "needs-qualification": "L'IA locale n'a pas encore été vérifiée sur cet appareil. La vérification est locale, utilise seulement des textes fictifs et peut être annulée.",
  prequalifying: "Vérification locale des ressources de cet appareil…",
  qualifying: "Vérification locale de l'IA : quelques questions fictives sont traitées sur cet appareil.",
  active: "IA locale disponible. Les réponses restent vérifiées par leurs citations.",
  limited: "IA locale disponible avec limites : moins de passages sont utilisés pour garder une réponse rapide et stable.",
  unavailable: LOCAL_AI_UNAVAILABLE_MESSAGE
});

const REASON_MESSAGES = Object.freeze({
  "model-not-ready": "Le modèle n'est pas encore prêt.",
  "measurement-unavailable": "Les ressources de cet appareil ne peuvent pas être mesurées de façon fiable.",
  "low-memory": "L'appareil manque de mémoire pour le moment. Fermez d'autres applications puis relancez la vérification.",
  thermal: "L'appareil est trop chaud pour le moment. Laissez-le refroidir puis relancez la vérification.",
  "insufficient-memory": "La mémoire disponible est insuffisante pour le moment. Fermez d'autres applications puis relancez la vérification.",
  "no-validated-profile": "Aucun profil d'inférence validé n'est disponible pour ce palier.",
  "threshold-exceeded": "Les temps de réponse mesurés dépassent les limites prévues.",
  "qualification-failed": "La vérification n'a pas pu se terminer correctement.",
  "qualification-too-long": "La vérification a dépassé sa durée maximale."
});

// Raisons liées à un état passager de l'appareil : elles ne sont pas conservées comme décision.
const TRANSIENT_REASONS = new Set(["low-memory", "thermal", "insufficient-memory", "measurement-unavailable", "model-not-ready"]);

function isAbort(error) {
  return error instanceof LocalQwenError && /annulée/.test(error.message);
}

export function describeLocalAiState(state, reason = null) {
  const base = MESSAGES[state] ?? MESSAGES.unavailable;
  const detail = state === "unavailable" && reason ? REASON_MESSAGES[reason] : null;
  return detail ? `${base} Détail : ${detail}` : base;
}

/**
 * Qualification locale de l'IA Android (Phase 7bis).
 * @param {object} options
 * @param {object} options.engine moteur Android (`runGeneration`, `getStatus`)
 * @param {() => Promise<object>} options.getSnapshot mesures de ressources (mémoire, stockage, thermique)
 */
export function createLocalAiController({
  engine,
  getSnapshot,
  store = { get, put },
  thresholds = LOCAL_AI_THRESHOLDS,
  now = () => Date.now(),
  clock = () => performance.now()
} = {}) {
  if (!engine || typeof getSnapshot !== "function") throw new TypeError("Contrôleur d'IA locale invalide.");

  let state = "needs-qualification";
  let tier = null;
  let profile = null;
  let reason = null;
  let qualificationController = null;
  const listeners = new Set();

  function publish(next) {
    ({ state = state, tier = tier, profile = profile, reason = reason } = next);
    const view = getView();
    for (const listener of listeners) listener(view);
  }

  function getView() {
    return {
      state,
      tier,
      profileId: profile?.id ?? null,
      reason,
      message: describeLocalAiState(state, reason),
      active: state === "active" || state === "limited"
    };
  }

  async function persist(record) {
    await store.put("source_sync", { id: STATE_ID, policyVersion: LOCAL_AI_POLICY_VERSION, model: LOCAL_AI_MODEL_ID, ...record });
  }

  /** Restaure une qualification encore valable ; sinon, la vérification reste à faire. */
  async function load() {
    const record = await store.get("source_sync", STATE_ID).catch(() => null);
    if (!isLocalAiQualificationCurrent(record, { now: now(), thresholds })) {
      publish({ state: "needs-qualification", tier: null, profile: null, reason: null });
      return getView();
    }
    const selected = selectLocalAiProfile(record.tier, { thresholds });
    if (selected && selected.id === record.profileId) {
      publish({ state: record.tier === "compatible" ? "active" : "limited", tier: record.tier, profile: selected, reason: null });
    } else {
      publish({ state: "unavailable", tier: record.tier, profile: null, reason: record.reason ?? "no-validated-profile" });
    }
    return getView();
  }

  async function runScenario(scenario, { signal, remainingMs, tierLimits, samples }) {
    const startedAt = clock();
    const result = await engine.runGeneration({
      question: scenario.question,
      evidence: scenario.evidence,
      signal,
      timeoutMs: Math.max(1_000, Math.min(remainingMs, tierLimits)),
      monitor: async () => {
        const snapshot = await getSnapshot();
        samples.push(snapshot);
        const pressure = getLocalAiRuntimePressure(snapshot, "limited", { thresholds });
        return pressure ? describeLocalAiPressure(pressure) : null;
      }
    });
    const completeMs = clock() - startedAt;
    let citationsValid = false;
    try {
      citationsValid = validateLocalQwenOutput(result.text, scenario.evidence).status === scenario.expectedStatus;
    } catch {
      citationsValid = false;
    }
    const firstTokenMs = Number.isFinite(result.firstTokenMs) ? result.firstTokenMs : NaN;
    return {
      firstResponseMs: (Number.isFinite(result.modelLoadMs) ? result.modelLoadMs : 0) + firstTokenMs,
      completeMs,
      citationsValid
    };
  }

  /**
   * Vérification explicite, locale et annulable. Les états passagers (mémoire, chaleur) ne sont pas conservés.
   * @returns {Promise<object>} vue d'état
   */
  async function qualify({ signal } = {}) {
    if (qualificationController) throw new LocalQwenError("Une vérification de l'IA locale est déjà en cours.");
    qualificationController = new AbortController();
    const relayAbort = () => qualificationController?.abort();
    signal?.addEventListener("abort", relayAbort, { once: true });
    const innerSignal = qualificationController.signal;
    const previous = getView();
    const startedAt = clock();

    const finishUnavailable = async (failure, persistent) => {
      if (persistent && !TRANSIENT_REASONS.has(failure)) {
        await persist({ tier: "incompatible", profileId: null, reason: failure, qualifiedAt: new Date(now()).toISOString() });
      }
      publish({ state: "unavailable", tier: "incompatible", profile: null, reason: failure });
      return getView();
    };

    try {
      publish({ state: "prequalifying", reason: null });
      const modelStatus = await engine.getStatus().catch(() => null);
      if (modelStatus?.state !== "ready") return await finishUnavailable("model-not-ready", false);

      const initialSnapshot = await getSnapshot().catch(() => null);
      const prequalification = prequalifyLocalAi(initialSnapshot, { thresholds });
      if (!prequalification.ok) return await finishUnavailable(prequalification.reason, false);

      publish({ state: "qualifying" });
      const samples = [initialSnapshot];
      const tierBudget = {
        simple: thresholds.limited.simpleCompleteMs,
        documentary: thresholds.limited.documentaryCompleteMs
      };
      const budget = () => thresholds.maximumQualificationMs - (clock() - startedAt);
      let benchmark;
      try {
        const coldSimple = await runScenario(SIMPLE_SCENARIO, {
          signal: innerSignal, remainingMs: budget(), tierLimits: tierBudget.simple, samples
        });
        const warmDocumentary = await runScenario(DOCUMENTARY_SCENARIO, {
          signal: innerSignal, remainingMs: budget(), tierLimits: tierBudget.documentary, samples
        });
        const warmSimple = await runScenario(SIMPLE_SCENARIO, {
          signal: innerSignal, remainingMs: budget(), tierLimits: tierBudget.simple, samples
        });
        samples.push(await getSnapshot());
        benchmark = {
          completed: true,
          errors: 0,
          coldSimple,
          warmDocumentary,
          warmSimple,
          minimumAvailableMemoryBytes: Math.min(...samples.map(sample => sample.availableMemoryBytes)),
          maximumThermalStatus: Math.max(...samples.map(sample => sample.thermalStatus)),
          lowMemory: samples.some(sample => sample.lowMemory === true),
          durationMs: clock() - startedAt
        };
      } catch (error) {
        if (innerSignal.aborted || isAbort(error)) throw error;
        // Délai dépassé, pression mémoire/thermique ou erreur native : le palier ne peut pas être garanti.
        const slow = /délai/.test(error?.message ?? "");
        const pressure = /mémoire|chaud/.test(error?.message ?? "");
        const failure = slow ? "threshold-exceeded" : pressure ? (/chaud/.test(error.message) ? "thermal" : "low-memory") : "qualification-failed";
        return await finishUnavailable(failure, true);
      }

      const classification = classifyLocalAiBenchmark(benchmark, { thresholds });
      if (classification.tier === "incompatible") {
        await persist({ tier: "incompatible", profileId: null, reason: classification.reason, benchmark, qualifiedAt: new Date(now()).toISOString() });
        publish({ state: "unavailable", tier: "incompatible", profile: null, reason: classification.reason });
        return getView();
      }
      const selected = selectLocalAiProfile(classification.tier, { thresholds });
      const record = {
        tier: classification.tier,
        profileId: selected?.id ?? null,
        reason: selected ? null : "no-validated-profile",
        benchmark,
        qualifiedAt: new Date(now()).toISOString()
      };
      await persist(record);
      if (!selected) {
        publish({ state: "unavailable", tier: classification.tier, profile: null, reason: "no-validated-profile" });
      } else {
        publish({ state: classification.tier === "compatible" ? "active" : "limited", tier: classification.tier, profile: selected, reason: null });
      }
      return getView();
    } catch (error) {
      if (innerSignal.aborted || isAbort(error)) {
        publish({
          state: previous.state === "prequalifying" || previous.state === "qualifying" ? "needs-qualification" : previous.state,
          reason: previous.reason
        });
        return getView();
      }
      throw error;
    } finally {
      signal?.removeEventListener("abort", relayAbort);
      qualificationController = null;
    }
  }

  function cancelQualification() {
    qualificationController?.abort();
  }

  /** Porte d'activation consommée par le moteur Android. */
  const gate = {
    getProfile: () => (state === "active" || state === "limited" ? profile : null),
    explainUnavailable: () => describeLocalAiState(state, reason),
    async checkPressure() {
      if (!profile || !tier || tier === "incompatible") return null;
      let snapshot;
      try {
        snapshot = await getSnapshot();
      } catch {
        return describeLocalAiPressure("measurement-unavailable");
      }
      const pressure = getLocalAiRuntimePressure(snapshot, tier, { thresholds });
      return pressure ? describeLocalAiPressure(pressure) : null;
    }
  };

  return {
    gate,
    load,
    qualify,
    cancelQualification,
    getView,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }
  };
}
