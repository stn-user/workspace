import {
  ANALYZED_CONTEXT,
  PENDING_CONTEXT,
  assertVaultId,
  associationKey,
  createAnalyzedRecord,
  createAssociationRecord,
  createPendingRecord,
  createRecord,
  entryKey,
  FaceVaultError,
  migrateSnapshot,
  validateAnalyzedRecord,
  validateAssociationRecord,
  validatePendingRecord,
  validateRecord
} from "./face-vault-schema.js";

export { FaceVaultError } from "./face-vault-schema.js";

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const DEFAULT_MIGRATIONS = {
  1: snapshot => ({ ...snapshot, schemaVersion: 2, associations: {} })
};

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
    const migration = migrateSnapshot(stored, { ...DEFAULT_MIGRATIONS, ...migrations });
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

  function cloneAssociations() {
    return { ...snapshot.associations };
  }

  // Empreintes SHA-256 des photos déjà analysées : un seul bloc scellé, sans nom ni score (D-R6).
  // Champ facultatif de l'instantané : les coffres antérieurs restent valides sans migration.
  async function readAnalyzedSet() {
    const stored = snapshot.analyzed;
    if (!stored) return new Set();
    try {
      const bytes = await sealer.open(stored.sealed, ANALYZED_CONTEXT);
      return new Set(validateAnalyzedRecord(JSON.parse(decoder.decode(bytes))));
    } catch (error) {
      if (error instanceof FaceVaultError) throw error;
      throw new FaceVaultError("corrupted", "La liste des photos analysées est altérée ou illisible.");
    }
  }

  async function sealAnalyzedSet(hashes) {
    try {
      return await sealer.seal(encoder.encode(JSON.stringify(createAnalyzedRecord([...hashes]))), ANALYZED_CONTEXT);
    } catch (error) {
      if (error instanceof FaceVaultError) throw error;
      throw new FaceVaultError("seal-failed", "Impossible de protéger la liste des photos analysées ; rien n'a été enregistré.");
    }
  }

  // Sans aucune référence, les empreintes analysées et les propositions en attente n'ont plus de raison d'être.
  function withoutAnalyzedIfNoReference(next) {
    if (Object.keys(next.entries).length > 0 || (!next.analyzed && !next.pending)) return next;
    const { analyzed, pending, ...rest } = next;
    return rest;
  }

  async function readPendingItems() {
    const stored = snapshot.pending;
    if (!stored) return [];
    try {
      const bytes = await sealer.open(stored.sealed, PENDING_CONTEXT);
      return validatePendingRecord(JSON.parse(decoder.decode(bytes)));
    } catch (error) {
      if (error instanceof FaceVaultError) throw error;
      throw new FaceVaultError("corrupted", "La liste des propositions en attente est altérée ou illisible.");
    }
  }

  async function sealPending(items) {
    try {
      return await sealer.seal(encoder.encode(JSON.stringify(createPendingRecord(items))), PENDING_CONTEXT);
    } catch (error) {
      if (error instanceof FaceVaultError) throw error;
      throw new FaceVaultError("seal-failed", "Impossible de protéger les propositions en attente ; rien n'a été enregistré.");
    }
  }

  async function commitPending(items) {
    if (items.length === 0) {
      const { pending, ...rest } = snapshot;
      await commit(rest);
      return;
    }
    await commit({ ...snapshot, pending: { sealed: await sealPending(items) } });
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

  async function unsealAssociation(key, entry) {
    try {
      const context = `association:${key}`;
      const bytes = await sealer.open(entry.sealed, context);
      return validateAssociationRecord(
        JSON.parse(decoder.decode(bytes)),
        entry.documentId,
        entry.faceNumber,
        entry.profileId
      );
    } catch (error) {
      if (error instanceof FaceVaultError) throw error;
      throw new FaceVaultError("corrupted", "Une association du coffre est altérée ou illisible.");
    }
  }

  function putAssociations(inputs) {
    return serialize(async () => {
      if (!Array.isArray(inputs) || inputs.length === 0) throw new TypeError("Aucune association à enregistrer.");
      const prepared = inputs.map(input => ({
        key: associationKey(input.documentId, input.faceNumber),
        record: createAssociationRecord(input)
      }));
      await ensureLoaded();
      const associations = cloneAssociations();
      for (const { key, record } of prepared) {
        let sealed;
        try {
          sealed = await sealer.seal(encoder.encode(JSON.stringify(record)), `association:${key}`);
        } catch (error) {
          if (error instanceof FaceVaultError) throw error;
          throw new FaceVaultError("seal-failed", "Impossible de protéger l'association ; rien n'a été enregistré.");
        }
        associations[key] = {
          documentId: record.documentId,
          faceNumber: record.faceNumber,
          profileId: record.profileId,
          sealed
        };
      }
      await commit({ ...snapshot, associations });
      return prepared.map(({ record }) => ({
        documentId: record.documentId,
        faceNumber: record.faceNumber,
        profileId: record.profileId,
        ...(record.state === undefined ? {} : { state: record.state })
      }));
    });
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
        await commit({ ...snapshot, entries });
        return { profileId, referenceId };
      });
    },

    putAssociation(input) {
      return putAssociations([input]).then(([written]) => written);
    },

    // Écriture groupée en un seul enregistrement atomique du coffre (analyses de plusieurs centaines de photos).
    putAssociations(inputs) {
      return putAssociations(inputs);
    },

    readAssociations({ profileIds, isAuthorized }) {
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
        const records = [];
        for (const [key, entry] of Object.entries(snapshot.associations)) {
          if (!entry || typeof entry !== "object"
            || associationKey(entry.documentId, entry.faceNumber) !== key
            || typeof entry.profileId !== "string") {
            throw new FaceVaultError("corrupted", "Une association du coffre a des métadonnées invalides.");
          }
          assertVaultId(entry.profileId, "Identifiant de profil");
          if (!allowed.has(entry.profileId)) continue;
          const record = await unsealAssociation(key, entry);
          records.push({ ...record });
        }
        return records;
      });
    },

    removeAssociation(documentId, faceNumber) {
      return serialize(async () => {
        const key = associationKey(documentId, faceNumber);
        await ensureLoaded();
        if (!(key in snapshot.associations)) return false;
        const associations = cloneAssociations();
        delete associations[key];
        await commit({ ...snapshot, associations });
        return true;
      });
    },

    // Retrait groupé en un seul enregistrement ; retourne le nombre d'associations retirées.
    removeAssociations(items) {
      return serialize(async () => {
        const keys = items.map(({ documentId, faceNumber }) => associationKey(documentId, faceNumber));
        await ensureLoaded();
        const associations = cloneAssociations();
        let removed = 0;
        for (const key of keys) {
          if (key in associations) {
            delete associations[key];
            removed += 1;
          }
        }
        if (removed) await commit({ ...snapshot, associations });
        return removed;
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

    // Photos déjà analysées par le moteur : ajout idempotent, empreintes SHA-256 hexadécimales seulement.
    addAnalyzedPhotos(hashes) {
      return serialize(async () => {
        const incoming = createAnalyzedRecord(hashes).hashes;
        await ensureLoaded();
        if (Object.keys(snapshot.entries).length === 0 || incoming.length === 0) return 0;
        const known = await readAnalyzedSet();
        const added = incoming.filter(hash => !known.has(hash)).length;
        if (added === 0) return 0;
        const sealed = await sealAnalyzedSet([...known, ...incoming]);
        await commit({ ...snapshot, analyzed: { sealed } });
        return added;
      });
    },

    readAnalyzedPhotos() {
      return serialize(async () => {
        await ensureLoaded();
        return [...await readAnalyzedSet()];
      });
    },

    // Idempotent : « Relancer l'analyse » sur toutes les photos oublie les empreintes.
    clearAnalyzedPhotos() {
      return serialize(async () => {
        await ensureLoaded();
        if (!snapshot.analyzed) return false;
        const { analyzed, ...rest } = snapshot;
        await commit(rest);
        return true;
      });
    },

    // Propositions « Plus tard » (D-R7) : remplace celles des photos indiquées ; sans référence, rien n'est conservé.
    setPendingProposals({ documentIds, proposals }) {
      return serialize(async () => {
        if (!Array.isArray(documentIds) || !Array.isArray(proposals)) throw new TypeError("Propositions en attente invalides.");
        const incoming = createPendingRecord(proposals).items;
        const replaced = new Set(documentIds);
        await ensureLoaded();
        if (Object.keys(snapshot.entries).length === 0) return 0;
        const kept = (await readPendingItems()).filter(item => !replaced.has(item.documentId));
        await commitPending([...kept, ...incoming]);
        return incoming.length;
      });
    },

    readPendingProposals({ profileIds, isAuthorized }) {
      return serialize(async () => {
        if (!Array.isArray(profileIds) || typeof isAuthorized !== "function") {
          throw new TypeError("Les profils et le contrôle d'autorisation sont requis.");
        }
        await ensureLoaded();
        const allowed = new Set(profileIds.filter(profileId => isAuthorized(profileId) === true));
        return (await readPendingItems()).filter(item => allowed.has(item.profileId)).map(item => ({ ...item }));
      });
    },

    // Validation, correction ou rejet : retire les propositions traitées ; retourne le nombre retiré.
    removePendingProposals(items) {
      return serialize(async () => {
        const keys = new Set(items.map(({ documentId, faceNumber }) => `${documentId}/${faceNumber}`));
        await ensureLoaded();
        if (!snapshot.pending) return 0;
        const current = await readPendingItems();
        const kept = current.filter(item => !keys.has(`${item.documentId}/${item.faceNumber}`));
        if (kept.length === current.length) return 0;
        await commitPending(kept);
        return current.length - kept.length;
      });
    },

    removeReference(profileId, referenceId) {
      return serialize(async () => {
        const key = entryKey(profileId, referenceId);
        await ensureLoaded();
        if (!(key in snapshot.entries)) return false;
        const entries = cloneEntries();
        delete entries[key];
        await commit(withoutAnalyzedIfNoReference({ ...snapshot, entries }));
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
        const associations = cloneAssociations();
        let removed = 0;
        let removedAssociations = 0;
        for (const [key, entry] of Object.entries(entries)) {
          if (entry.profileId === profileId) {
            delete entries[key];
            removed += 1;
          }
        }
        for (const [key, association] of Object.entries(associations)) {
          if (association.profileId === profileId) {
            delete associations[key];
            removedAssociations += 1;
          }
        }
        if (removed || removedAssociations) {
          let next = { ...snapshot, entries, associations };
          if (snapshot.pending) {
            const current = await readPendingItems();
            const kept = current.filter(item => item.profileId !== profileId);
            if (kept.length !== current.length) {
              if (kept.length === 0) {
                const { pending, ...rest } = next;
                next = rest;
              } else {
                next = { ...next, pending: { sealed: await sealPending(kept) } };
              }
            }
          }
          await commit(withoutAnalyzedIfNoReference(next));
        }
        return removed;
      });
    },

    clear() {
      return serialize(async () => {
        await ensureLoaded();
        const removedTemplates = Object.keys(snapshot.entries).length;
        const removedAssociations = Object.keys(snapshot.associations).length;
        if (removedTemplates || removedAssociations || snapshot.analyzed || snapshot.pending) {
          await commit({ schemaVersion: snapshot.schemaVersion, entries: {}, associations: {} });
        }
        return { removedTemplates, removedAssociations };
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
    async putAssociation() {
      throw new FaceVaultError("disabled", "Le coffre biométrique n'est pas activé dans le parcours produit.");
    },
    async readCandidateTemplates() {
      return [];
    },
    async readAssociations() {
      return [];
    },
    async countReferences() {
      return 0;
    },
    async addAnalyzedPhotos() {
      return 0;
    },
    async readAnalyzedPhotos() {
      return [];
    },
    async clearAnalyzedPhotos() {
      return false;
    },
    async setPendingProposals() {
      return 0;
    },
    async readPendingProposals() {
      return [];
    },
    async removePendingProposals() {
      return 0;
    },
    async listProfileIds() {
      return [];
    },
    async removeReference() {
      return false;
    },
    async removeAssociation() {
      return false;
    },
    async removeProfile() {
      return 0;
    },
    async clear() {
      return { removedTemplates: 0, removedAssociations: 0 };
    }
  };
}
