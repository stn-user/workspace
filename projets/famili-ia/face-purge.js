/**
 * Purge des dérivés faciaux d'un profil : références du coffre et associations de provenance
 * « face-match ». Ce module ne reçoit aucun accès aux annotations de l'utilisateur, aux fichiers
 * ni aux sources : il ne peut donc ni supprimer un original ni une annotation manuelle.
 * Opérations idempotentes ; l'effacement physique sur mémoire flash n'est pas garanti.
 * - vault : { listProfileIds(), removeProfile(id) } ;
 * - review : { listProfileIds(), purgeProfile(id) }.
 */
export function createFacePurge({ vault, review }) {
  for (const [name, port, methods] of [
    ["vault", vault, ["listProfileIds", "removeProfile"]],
    ["review", review, ["listProfileIds", "purgeProfile"]]
  ]) {
    if (!methods.every(method => typeof port?.[method] === "function")) {
      throw new TypeError(`L'interface ${name} est incomplète.`);
    }
  }

  async function purgeProfile(profileId) {
    // Les deux étapes sont tentées même si la première échoue ; l'échec est signalé.
    const outcome = { vaultReferences: 0, associations: 0, errors: [] };
    try {
      outcome.vaultReferences = await vault.removeProfile(profileId);
    } catch (error) {
      outcome.errors.push({ step: "vault", code: error?.code ?? "unknown" });
    }
    try {
      outcome.associations = review.purgeProfile(profileId);
    } catch (error) {
      outcome.errors.push({ step: "associations", code: error?.code ?? "unknown" });
    }
    return outcome;
  }

  return {
    purgeProfile,

    // Nettoyage : purge tout profil du coffre ou du registre qui n'est pas dans `keepProfileIds`.
    async purgeExcept(keepProfileIds) {
      const keep = new Set(keepProfileIds);
      const candidates = new Set();
      const errors = [];
      for (const [step, port] of [["vault", vault], ["associations", review]]) {
        try {
          for (const id of await port.listProfileIds()) if (!keep.has(id)) candidates.add(id);
        } catch (error) {
          errors.push({ step, code: error?.code ?? "unknown" });
        }
      }
      const total = { profiles: 0, vaultReferences: 0, associations: 0, errors };
      for (const id of candidates) {
        const outcome = await purgeProfile(id);
        total.profiles += 1;
        total.vaultReferences += outcome.vaultReferences;
        total.associations += outcome.associations;
        total.errors.push(...outcome.errors);
      }
      return total;
    }
  };
}
