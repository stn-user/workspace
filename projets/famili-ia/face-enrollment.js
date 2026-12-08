import {
  createActiveFaceAuthorization,
  createWithdrawnFaceAuthorization,
  FaceProfileError,
  isFaceAuthorizationActive,
  validateFaceReferenceFile
} from "./face-profile-references.js";

function cancelledError() {
  const error = new Error("Enrôlement annulé : aucune référence n'a été enregistrée.");
  error.name = "AbortError";
  error.code = "cancelled";
  return error;
}

/**
 * Enrôlement d'une référence faciale derrière trois interfaces injectées :
 * - profiles : { get(id), setAuthorization(id, authorization) } (métadonnées non biométriques) ;
 * - vault : { putReference(profileId, referenceId, template), removeReference(...), removeProfile(...) },
 *   template = { engine, values } (format validé par face-vault-schema.js) ;
 * - extractTemplate(bytes, { signal }) : calcul éphémère du gabarit.
 * L'original n'est jamais copié ; le gabarit ne sort que vers le coffre.
 */
export function createFaceEnrollment({
  profiles,
  vault,
  extractTemplate,
  createReferenceId = () => globalThis.crypto.randomUUID(),
  now = () => Date.now()
}) {
  for (const [name, port, methods] of [
    ["profiles", profiles, ["get", "setAuthorization"]],
    ["vault", vault, ["putReference", "removeReference", "removeProfile"]]
  ]) {
    if (!methods.every(method => typeof port?.[method] === "function")) {
      throw new TypeError(`L'interface ${name} est incomplète.`);
    }
  }
  if (typeof extractTemplate !== "function") {
    throw new TypeError("Une fonction de calcul du gabarit est requise.");
  }

  function requireActive(profileId) {
    if (!isFaceAuthorizationActive(profiles.get(profileId))) {
      throw new FaceProfileError("not-authorized", "Ce profil n'a pas d'autorisation faciale active.");
    }
  }

  return {
    async authorize(profileId) {
      if (!profiles.get(profileId)) {
        throw new FaceProfileError("unknown-profile", "Ce profil n'existe pas.");
      }
      const authorization = createActiveFaceAuthorization({ now });
      await profiles.setAuthorization(profileId, authorization);
      return authorization;
    },

    async enroll({ profileId, file, signal }) {
      requireActive(profileId);
      validateFaceReferenceFile(file);
      if (signal?.aborted) throw cancelledError();
      let bytes = await file.arrayBuffer();
      let template;
      try {
        template = await extractTemplate(bytes, { signal });
      } finally {
        bytes = null;
      }
      try {
        // L'autorisation ou l'annulation peuvent changer pendant le calcul.
        if (signal?.aborted) throw cancelledError();
        requireActive(profileId);
        const referenceId = createReferenceId();
        await vault.putReference(profileId, referenceId, template);
        return { profileId, referenceId };
      } finally {
        if (Array.isArray(template?.values)) template.values.fill(0);
      }
    },

    removeReference(profileId, referenceId) {
      return vault.removeReference(profileId, referenceId);
    },

    // Invalidation immédiate : le profil cesse d'être candidat, sans toucher au coffre.
    async invalidateAuthorization(profileId) {
      const member = profiles.get(profileId);
      const withdrawn = createWithdrawnFaceAuthorization({ previous: member?.faceAuthorization, now });
      await profiles.setAuthorization(profileId, withdrawn);
      return withdrawn;
    },

    // Invalide d'abord le profil, puis supprime ses références du coffre.
    async withdrawAuthorization(profileId) {
      const withdrawn = await this.invalidateAuthorization(profileId);
      await vault.removeProfile(profileId);
      return withdrawn;
    }
  };
}
