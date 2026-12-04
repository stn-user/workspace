// Empreintes des artefacts de test épinglés (voir tests/fixtures/face-models/README.md).
// Ce manifeste ne les embarque pas : le build produit reste sans poids ni runtime (FACE-007).
export const FACE_MODEL_MANIFEST = Object.freeze({
  yunet: Object.freeze({
    file: "face_detection_yunet_2023mar.onnx",
    bytes: 232589,
    sha256: "8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4"
  }),
  sface: Object.freeze({
    file: "face_recognition_sface_2021dec.onnx",
    bytes: 38696353,
    sha256: "0ba9fbfa01b5270c96627c4ef784da859931e02f04419c829e83484087c34e79"
  })
});

export class FaceModelIntegrityError extends Error {
  constructor(message) {
    super(message);
    this.name = "FaceModelIntegrityError";
  }
}

async function sha256Hex(buffer) {
  const digest = await globalThis.crypto.subtle.digest("SHA-256", buffer);
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * Charge les deux modèles via `fetchModel(fichier) -> ArrayBuffer` (local, fourni par l'appelant)
 * et refuse tout artefact dont la taille ou l'empreinte SHA-256 diffère du manifeste.
 */
export async function loadVerifiedFaceModels({ fetchModel, manifest = FACE_MODEL_MANIFEST }) {
  if (typeof fetchModel !== "function") throw new TypeError("Un chargeur local de modèles est requis.");
  const models = {};
  for (const [name, entry] of Object.entries(manifest)) {
    const buffer = await fetchModel(entry.file);
    if (!(buffer instanceof ArrayBuffer) || buffer.byteLength !== entry.bytes
      || await sha256Hex(buffer) !== entry.sha256) {
      throw new FaceModelIntegrityError(`Le modèle ${name} ne correspond pas au manifeste ; chargement refusé.`);
    }
    models[`${name}Model`] = buffer;
  }
  return models;
}
