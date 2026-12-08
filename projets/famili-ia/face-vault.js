import {
  assertVaultId,
  createRecord,
  entryKey,
  FaceVaultError,
  migrateSnapshot,
  validateRecord
} from "./face-vault-schema.js";

export { FaceVaultError } from "./face-vault-schema.js";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

/**
 * Coffre local des gabarits de référence. Il ne connaît aucune clé :
 * - adapter : { load() -> instantané | null, save(instantané) } ; `save` remplace tout de façon atomique ;
 * - sealer : { seal(bytes, contexte) -> valeur sérialisable, open(valeur, contexte) -> bytes },
 *   fourni par le fournisseur natif approuvé de la plateforme (FACE-012).
 * Les entrées restent scellées en mémoire ; le contexte lie chaque entrée à son profil et à sa référence.
 */
export function createFaceVault({ adapter, sealer, migrations = {} }) {
  if (typeof adapter?.load !== "function" || typeof adapter?.save !== "function"
    || typeof sealer?.seal !== "function" || typeof sealer?.open !== "function") {
    throw new TypeError("Le coffre requiert un adaptateur de stockage et un fournisseur de scellement.");
  }
  let snapshot = null;
  let queue = Promise.resolve();

  function serialize(operation) {
    const result = queue.then(operation);
    queue = result.then(() => undefined, () => undefined);
    return result;
  }

  async function ensureLoaded() {
    if (snapshot) return;
    let stored;
    try {
      stored = await adapter.load();
    } catch (error) {
      if (error instanceof FaceVaultError) throw error;
      throw new FaceVaultError("storage-failed", "Impossible de lire le coffre.");
    }
    const migration = migrateSnapshot(stored, migrations);
    if (migration.migrated) await persist(migration.snapshot);
    snapshot = migration.snapshot;
  }

  async function persist(next) {
    try {
      await adapter.save(next);
    } catch (error) {
      if (error instanceof FaceVaultError) throw error;
      throw new FaceVaultError("storage-failed", "Impossible d'écrire le coffre ; aucune modification n'a été appliquée.");
    }
  }

  async function commit(next) {
    await persist(next);
    snapshot = next;
  }

  function cloneEntries() {
    return { ...snapshot.entries };
  }

  async function unseal(key, entry) {
    try {
      const bytes = await sealer.open(entry.sealed, key);
      return validateRecord(JSON.parse(decoder.decode(bytes)), entry.profileId, entry.referenceId);
    } catch (error) {
      if (error instanceof FaceVaultError) throw error;
      throw new FaceVaultError("corrupted", "Une entrée du coffre est altérée ou illisible.");
    }
  }

  return {
    putReference(profileId, referenceId, template) {
      return serialize(async () => {
        const key = entryKey(profileId, referenceId);
        const record = createRecord(profileId, referenceId, template);
        await ensureLoaded();
        let sealed;
        try {
          sealed = await sealer.seal(encoder.encode(JSON.stringify(record)), key);
        } catch (error) {
          if (error instanceof FaceVaultError) throw error;
          throw new FaceVaultError("seal-failed", "Impossible de protéger le gabarit ; rien n'a été enregistré.");
        }
        const entries = cloneEntries();
        entries[key] = { profileId, referenceId, sealed };
        await commit({ schemaVersion: snapshot.schemaVersion, entries });
        return { profileId, referenceId };
      });
    },

    // Seuls les profils jugés autorisés par l'appelant sont lus ; échec fermé si une entrée est altérée.
    readCandidateTemplates({ profileIds, isAuthorized }) {
      return serialize(async () => {
        if (!Array.isArray(profileIds) || typeof isAuthorized !== "function") {
          throw new TypeError("Les profils et le contrôle d'autorisation sont requis.");
        }
        await ensureLoaded();
        const allowed = new Set();
        for (const profileId of profileIds) {
          assertVaultId(profileId, "Identifiant de profil");
          if (isAuthorized(profileId) === true) allowed.add(profileId);
        }
        const templates = [];
        for (const [key, entry] of Object.entries(snapshot.entries)) {
          if (!allowed.has(entry.profileId)) continue;
          const record = await unseal(key, entry);
          templates.push({
            profileId: record.profileId,
            referenceId: record.referenceId,
            engine: record.engine,
            values: [...record.values]
          });
        }
        return templates;
      });
    },

    // Métadonnée seulement : aucun gabarit n'est déchiffré.
    countReferences(profileId) {
      return serialize(async () => {
        assertVaultId(profileId, "Identifiant de profil");
        await ensureLoaded();
        return Object.values(snapshot.entries).filter(entry => entry.profileId === profileId).length;
      });
    },

    removeReference(profileId, referenceId) {
      return serialize(async () => {
        const key = entryKey(profileId, referenceId);
        await ensureLoaded();
        if (!(key in snapshot.entries)) return false;
        const entries = cloneEntries();
        delete entries[key];
        await commit({ schemaVersion: snapshot.schemaVersion, entries });
        return true;
      });
    },

    // Métadonnée seulement : identifiants des profils ayant des références, aucun gabarit déchiffré.
    listProfileIds() {
      return serialize(async () => {
        await ensureLoaded();
        return [...new Set(Object.values(snapshot.entries).map(entry => entry.profileId))];
      });
    },

    // Idempotent : supprime toutes les références d'un profil.
    removeProfile(profileId) {
      return serialize(async () => {
        assertVaultId(profileId, "Identifiant de profil");
        await ensureLoaded();
        const entries = cloneEntries();
        let removed = 0;
        for (const [key, entry] of Object.entries(entries)) {
          if (entry.profileId === profileId) {
            delete entries[key];
            removed += 1;
          }
        }
        if (removed) await commit({ schemaVersion: snapshot.schemaVersion, entries });
        return removed;
      });
    }
  };
}

/**
 * Coffre par défaut : la persistance réelle reste désactivée sans fournisseur de clé approuvé.
 * L'écriture échoue explicitement ; les retraits sont des no-op car rien n'est stocké.
 */
export function createDisabledFaceVault() {
  return {
    async putReference() {
      throw new FaceVaultError("disabled", "Le coffre biométrique n'est pas activé dans le parcours produit.");
    },
    async readCandidateTemplates() {
      return [];
    },
    async countReferences() {
      return 0;
    },
    async listProfileIds() {
      return [];
    },
    async removeReference() {
      return false;
    },
    async removeProfile() {
      return 0;
    }
  };
}
