export class FaceReferenceError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "FaceReferenceError";
    this.code = code;
  }
}

/**
 * Calcule le gabarit d'une photo de référence seulement si le détecteur y trouve
 * exactement un visage. Le compte est établi avant tout calcul d'embedding.
 * Limite : la garantie porte sur les visages détectés au seuil du détecteur ; un visage
 * non détecté ne peut pas être exclu.
 * `engine` suit le contrat de face-engine-contract.js.
 */
export async function extractReferenceTemplate({ engine, image, signal }) {
  const faces = await engine.detectFaces(image, { signal });
  if (faces.length === 0) {
    throw new FaceReferenceError("no-face", "Aucun visage détecté sur la photo de référence.");
  }
  if (faces.length > 1) {
    throw new FaceReferenceError(
      "multiple-faces",
      "Plusieurs visages détectés : la photo de référence doit n'en contenir qu'un."
    );
  }
  const embedding = await engine.createEmbedding(image, faces[0], { signal });
  const values = Array.from(embedding);
  embedding.fill(0);
  return { engine: `${engine.id}@${engine.version}`, values };
}

/**
 * Regroupe les gabarits du coffre en profils pour le rapprochement. Un gabarit produit
 * par un autre moteur ou une autre version est refusé plutôt que comparé.
 */
export function toMatchingProfiles(templates, expectedEngine) {
  const byProfile = new Map();
  for (const template of templates) {
    if (template.engine !== expectedEngine) {
      throw new FaceReferenceError("engine-mismatch", "Un gabarit de référence provient d'un autre moteur.");
    }
    if (!byProfile.has(template.profileId)) byProfile.set(template.profileId, []);
    byProfile.get(template.profileId).push([...template.values]);
  }
  return [...byProfile].map(([id, embeddings]) => ({ id, embeddings }));
}

/**
 * Relie l'enrôlement (octets du fichier) au worker (pixels RGBA) : `decodeImage` est fourni
 * par l'appelant (décodeur borné du lot 5). Les pixels sont transférés puis détachés.
 */
export function createWorkerTemplateExtractor({ analyzer, decodeImage }) {
  if (typeof analyzer?.extractReferenceTemplate !== "function" || typeof decodeImage !== "function") {
    throw new TypeError("Le worker facial et un décodeur d'image sont requis.");
  }
  return async (bytes, { signal } = {}) => {
    const image = await decodeImage(bytes, { signal });
    return analyzer.extractReferenceTemplate({ id: "reference", image }, { signal });
  };
}

/**
 * Lit dans le coffre uniquement les profils à autorisation active ;
 * `members` est l'état familial (métadonnées d'autorisation seulement).
 */
export async function readAuthorizedMatchingProfiles({ vault, members, expectedEngine, isAuthorized }) {
  const authorizedIds = new Set(members.filter(isAuthorized).map(member => member.id));
  const templates = await vault.readCandidateTemplates({
    profileIds: [...authorizedIds],
    isAuthorized: profileId => authorizedIds.has(profileId)
  });
  return toMatchingProfiles(templates, expectedEngine);
}
