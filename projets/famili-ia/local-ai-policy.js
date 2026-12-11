// Politique d'activation de l'IA locale Android (Phase 7bis) : paliers, profils d'inférence et décisions.
// Les seuils sont des valeurs initiales configurables ; ils ne certifient aucun modèle d'appareil et
// doivent être calibrés sur des mesures réelles.
const GIBIBYTE = 1024 ** 3;

export const LOCAL_AI_POLICY_VERSION = 1;
export const LOCAL_AI_MODEL_ID = "Qwen3-1.7B-Q8_0";
export const LOCAL_AI_MODEL_SIZE_BYTES = 1_834_426_016;

// Niveaux PowerManager.THERMAL_STATUS_* : 0 aucun, 1 léger, 2 modéré, 3 sévère, 4 critique.
export const LOCAL_AI_THRESHOLDS = Object.freeze({
  prequalification: Object.freeze({
    // Calibré sur mesures (Tab A8 et émulateur) : le moteur atteint ~2,4 Gio de PSS ; avec la marge minimale
    // du palier limité (0,75 Gio), il faut environ 3,2 Gio disponibles avant le chargement.
    minimumAvailableMemoryBytes: 3.2 * GIBIBYTE,
    minimumAvailableStorageBytes: Math.ceil(LOCAL_AI_MODEL_SIZE_BYTES * 1.2),
    maximumThermalStatus: 2
  }),
  compatible: Object.freeze({
    firstResponseMs: 5_000,
    simpleCompleteMs: 10_000,
    documentaryCompleteMs: 15_000,
    minimumRemainingMemoryBytes: 1 * GIBIBYTE,
    maximumThermalStatus: 1
  }),
  limited: Object.freeze({
    firstResponseMs: 10_000,
    simpleCompleteMs: 20_000,
    documentaryCompleteMs: 30_000,
    minimumRemainingMemoryBytes: 0.75 * GIBIBYTE,
    maximumThermalStatus: 2
  }),
  maximumQualificationMs: 90_000,
  qualificationValidityMs: 30 * 24 * 60 * 60 * 1000,
  allowUnvalidatedProfiles: false
});

// Un profil n'est activable que s'il a été validé fonctionnellement (citations, abstention, annulation).
// Le profil réduit n'a pas encore été validé sur appareil : il reste inactif tant que la configuration
// n'autorise pas explicitement les profils non validés.
export const LOCAL_AI_PROFILES = Object.freeze({
  compatible: Object.freeze({
    id: "reference-q8",
    tier: "compatible",
    model: LOCAL_AI_MODEL_ID,
    maxEvidencePassages: 4,
    maxTokens: 192,
    validated: true
  }),
  limited: Object.freeze({
    id: "reduced-context-q8",
    tier: "limited",
    model: LOCAL_AI_MODEL_ID,
    maxEvidencePassages: 2,
    maxTokens: 192,
    validated: false
  })
});

function isNonNegativeFinite(value) {
  return Number.isFinite(value) && value >= 0;
}

function hasMemoryMeasurements(snapshot) {
  return snapshot && isNonNegativeFinite(snapshot.totalMemoryBytes) &&
    isNonNegativeFinite(snapshot.availableMemoryBytes) &&
    Number.isInteger(snapshot.thermalStatus) && snapshot.thermalStatus >= 0;
}

/** Vérifie les ressources avant tout benchmark ; une mesure absente échoue de manière explicite. */
export function prequalifyLocalAi(snapshot, { thresholds = LOCAL_AI_THRESHOLDS, requireModelStorage = false } = {}) {
  const limits = thresholds.prequalification;
  if (!hasMemoryMeasurements(snapshot) || (requireModelStorage && !isNonNegativeFinite(snapshot.availableStorageBytes))) {
    return { ok: false, reason: "measurement-unavailable" };
  }
  if (snapshot.lowMemory === true) return { ok: false, reason: "low-memory" };
  if (snapshot.thermalStatus > limits.maximumThermalStatus) return { ok: false, reason: "thermal" };
  if (snapshot.availableMemoryBytes < limits.minimumAvailableMemoryBytes) {
    return { ok: false, reason: "insufficient-memory" };
  }
  if (requireModelStorage && snapshot.availableStorageBytes < limits.minimumAvailableStorageBytes) {
    return { ok: false, reason: "insufficient-storage" };
  }
  return { ok: true, reason: null };
}

function fitsTier(result, tier, snapshotMemory) {
  return result.coldSimple.firstResponseMs <= tier.firstResponseMs &&
    result.coldSimple.completeMs <= tier.simpleCompleteMs &&
    result.warmSimple.completeMs <= tier.simpleCompleteMs &&
    result.warmDocumentary.firstResponseMs <= tier.firstResponseMs &&
    result.warmDocumentary.completeMs <= tier.documentaryCompleteMs &&
    snapshotMemory.minimumAvailableMemoryBytes >= tier.minimumRemainingMemoryBytes &&
    snapshotMemory.maximumThermalStatus <= tier.maximumThermalStatus;
}

function validScenario(scenario) {
  return scenario && isNonNegativeFinite(scenario.firstResponseMs) &&
    isNonNegativeFinite(scenario.completeMs) && scenario.citationsValid === true;
}

/**
 * Classe un benchmark terminé. Toute mesure manquante, erreur, citation invalide, pression mémoire ou
 * surchauffe classe l'appareil « incompatible ».
 */
export function classifyLocalAiBenchmark(result, { thresholds = LOCAL_AI_THRESHOLDS } = {}) {
  if (!result || result.completed !== true || result.errors !== 0 ||
      !validScenario(result.coldSimple) || !validScenario(result.warmDocumentary) || !validScenario(result.warmSimple) ||
      !isNonNegativeFinite(result.minimumAvailableMemoryBytes) ||
      !Number.isInteger(result.maximumThermalStatus) || result.maximumThermalStatus < 0 ||
      !isNonNegativeFinite(result.durationMs)) {
    return { tier: "incompatible", reason: "qualification-failed" };
  }
  if (result.lowMemory === true) return { tier: "incompatible", reason: "low-memory" };
  if (result.durationMs > thresholds.maximumQualificationMs) {
    return { tier: "incompatible", reason: "qualification-too-long" };
  }
  const memory = {
    minimumAvailableMemoryBytes: result.minimumAvailableMemoryBytes,
    maximumThermalStatus: result.maximumThermalStatus
  };
  if (fitsTier(result, thresholds.compatible, memory)) return { tier: "compatible", reason: null };
  if (fitsTier(result, thresholds.limited, memory)) return { tier: "limited", reason: null };
  return { tier: "incompatible", reason: "threshold-exceeded" };
}

/** Sélectionne le profil du palier parmi les seuls profils validés (sauf autorisation explicite). */
export function selectLocalAiProfile(tier, { profiles = LOCAL_AI_PROFILES, thresholds = LOCAL_AI_THRESHOLDS } = {}) {
  const profile = profiles[tier];
  if (!profile) return null;
  return profile.validated || thresholds.allowUnvalidatedProfiles ? profile : null;
}

/** Une qualification enregistrée reste valable pour la même politique, le même modèle et une durée limitée. */
export function isLocalAiQualificationCurrent(record, { now = Date.now(), thresholds = LOCAL_AI_THRESHOLDS } = {}) {
  if (!record || record.policyVersion !== LOCAL_AI_POLICY_VERSION || record.model !== LOCAL_AI_MODEL_ID) return false;
  const qualifiedAt = Date.parse(record.qualifiedAt);
  return Number.isFinite(qualifiedAt) && now - qualifiedAt >= 0 && now - qualifiedAt <= thresholds.qualificationValidityMs;
}

/** Contrôle de pression avant et pendant une génération. Retourne une raison, ou null si tout va bien. */
export function getLocalAiRuntimePressure(snapshot, tier, { thresholds = LOCAL_AI_THRESHOLDS } = {}) {
  const limits = thresholds[tier];
  if (!limits || !hasMemoryMeasurements(snapshot)) return "measurement-unavailable";
  if (snapshot.lowMemory === true || snapshot.availableMemoryBytes < limits.minimumRemainingMemoryBytes) {
    return "memory-pressure";
  }
  if (snapshot.thermalStatus > limits.maximumThermalStatus) return "thermal";
  return null;
}

const PRESSURE_MESSAGES = Object.freeze({
  "measurement-unavailable": "Les ressources de l'appareil ne peuvent pas être mesurées.",
  "memory-pressure": "La mémoire disponible est insuffisante pour le moment.",
  thermal: "L'appareil est trop chaud pour le moment."
});

export function describeLocalAiPressure(reason) {
  return PRESSURE_MESSAGES[reason] ?? PRESSURE_MESSAGES["measurement-unavailable"];
}

export const LOCAL_AI_UNAVAILABLE_MESSAGE =
  "IA locale indisponible pour le moment. Les ressources de cet appareil ne permettent pas actuellement de garantir une réponse suffisamment rapide et stable. Vous pouvez continuer à utiliser la recherche et les réponses issues des règles locales.";
