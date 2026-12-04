export const FACE_WORKER_PROTOCOL_VERSION = 1;

export const FACE_WORKER_COMMANDS = ["initialize", "analyze", "enroll-reference", "close"];

// Aucune réponse d'analyse ne doit transporter un vecteur, un gabarit ou des pixels.
const FORBIDDEN_ANALYSIS_KEYS = new Set([
  "embedding", "embeddings", "vector", "values", "template", "pixels", "image", "data", "landmarks"
]);

export class FaceWorkerProtocolError extends Error {
  constructor(message) {
    super(message);
    this.name = "FaceWorkerProtocolError";
  }
}

export function withProtocolVersion(message) {
  return { protocolVersion: FACE_WORKER_PROTOCOL_VERSION, ...message };
}

export function assertProtocolVersion(message) {
  if (!message || typeof message !== "object" || message.protocolVersion !== FACE_WORKER_PROTOCOL_VERSION) {
    throw new FaceWorkerProtocolError("Version de protocole du worker facial non prise en charge.");
  }
}

function assertNoForbiddenKeys(value, path = "résultat") {
  if (Array.isArray(value)) {
    value.forEach((entry, index) => assertNoForbiddenKeys(entry, `${path}[${index}]`));
    return;
  }
  if (!value || typeof value !== "object") return;
  for (const [key, entry] of Object.entries(value)) {
    if (FORBIDDEN_ANALYSIS_KEYS.has(key)) {
      throw new FaceWorkerProtocolError(`Le ${path} ne doit pas contenir de donnée biométrique (${key}).`);
    }
    assertNoForbiddenKeys(entry, `${path}.${key}`);
  }
}

/** Garde de sortie : seuls identifiant, boîte et statut de rapprochement quittent le worker. */
export function assertAnalysisResultSafe(faces) {
  if (!Array.isArray(faces)) throw new FaceWorkerProtocolError("Résultat d'analyse invalide.");
  assertNoForbiddenKeys(faces);
}

/**
 * Gabarit de référence : seule sortie vectorielle du worker, réservée à la commande
 * `enroll-reference`, destinée au coffre (FACE-008). Les vecteurs analysés restent dans le worker.
 */
export function assertReferenceTemplate(template) {
  const keys = template && typeof template === "object" ? Object.keys(template).sort().join(",") : "";
  if (keys !== "engine,values" || typeof template.engine !== "string" || !template.engine.trim()
    || !Array.isArray(template.values) || template.values.length === 0
    || !template.values.every(value => typeof value === "number" && Number.isFinite(value))) {
    throw new FaceWorkerProtocolError("Gabarit de référence invalide.");
  }
}
