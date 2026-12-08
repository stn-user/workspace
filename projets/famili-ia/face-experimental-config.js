export const FACE_EXPERIMENTAL_DEFAULT_ENABLED = false;
export const FACE_EXPERIMENTAL_ENABLED = import.meta.env?.MODE !== "face-e5"
  && import.meta.env?.DEV === true
  && import.meta.env?.VITE_FACE_EXPERIMENTAL_ENABLED === "true";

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
