const env = import.meta.env ?? {};

export const FACE_EXPERIMENTAL_DEFAULT_ENABLED = false;
// Indicateur de build, désactivé par défaut : `VITE_FACE_MEMORY=1` raccorde le parcours à
// l'application ; le build `face-test` reste actif (FACE-033).
export const FACE_MEMORY_FLAG_ENABLED = env.VITE_FACE_MEMORY === "1";
export const FACE_EXPERIMENTAL_ENABLED = env.MODE === "face-test" || FACE_MEMORY_FLAG_ENABLED;

// Les poids ne sont jamais embarqués par le build standard (FACE-007) : ils doivent être servis
// localement à cette adresse, et leurs empreintes sont vérifiées par le manifeste.
export const FACE_MODEL_BASE_URL = env.MODE === "face-test"
  ? "/tests/fixtures/face-models"
  : String(env.VITE_FACE_MODEL_BASE_URL ?? "/models/face").replace(/\/+$/, "");

export const FACE_EXPERIMENTAL_ENGINE_ID =
  "yunet-sface-onnxruntime-web@yunet-2023mar+sface-2021dec-ort-web-1.31.1";

// Valeurs exploratoires isolées de FACE-030 ; elles ne sont ni calibrées ni qualifiées.
export const FACE_EXPERIMENTAL_CONFIG = Object.freeze({
  enabled: FACE_EXPERIMENTAL_ENABLED,
  detectorThreshold: 0.35,
  nmsThreshold: 0.35,
  matchingThresholds: Object.freeze({
    minimumSimilarity: 0.75,
    minimumMargin: 0.1
  }),
  thresholdsStatus: "provisional-not-calibrated"
});
