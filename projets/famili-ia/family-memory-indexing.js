/**
 * Sélection des photos locales pour l'indexation de la mémoire familiale (B-04).
 *
 * Le moteur ne dépend d'aucun `File` natif : il consomme des fournisseurs d'octets
 * (`AssetProvider`) interrogés seulement après l'accord de la tâche. Le fournisseur de
 * session garde une référence mémoire du fichier importé ; aucun octet n'est copié ni persisté.
 * D'autres adaptateurs (OneDrive, Google Drive, stockage Android) pourront implémenter le
 * même contrat sans modifier le moteur ; aucun n'est fourni ici, donc aucun scope n'est élargi.
 *
 * Contrat AssetProvider :
 *   id: string
 *   has(assetId): boolean
 *   describe(assetId): { size, type } | null     (sans lire d'octets)
 *   read(assetId): Promise<{ arrayBuffer(): Promise<ArrayBuffer> }>
 *   release?(assetId), clear?()
 */

import { isPhotoDocument } from './photo-annotations.js';
import { MAX_PHOTO_FILE_SIZE } from './photo-exif.js';
import { FACE_SOURCE_MIME_TYPES } from './face-photo-source.js';

export const SESSION_FILE_PROVIDER_ID = 'session-file';

export const NON_INDEXABLE_REASONS = Object.freeze({
  'not-local': "Source non locale : hors du périmètre de l'indexation.",
  'bytes-unavailable': "La copie n'est plus disponible dans cette session : réimportez la photo.",
  'unsupported-type': 'Format non pris en charge (JPEG ou PNG).',
  'invalid-size': 'Taille de fichier non acceptée.'
});

export class AssetProviderError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'AssetProviderError';
    this.code = code;
  }
}

const normalizeType = type => {
  const value = String(type ?? '').toLowerCase().split(';')[0].trim();
  return value === 'image/jpg' ? 'image/jpeg' : value;
};

/** Références mémoire de fichiers importés pendant la session active ; jamais sérialisées. */
export function createSessionFileProvider() {
  const files = new Map();
  return {
    id: SESSION_FILE_PROVIDER_ID,
    register(assetId, file) {
      if (typeof assetId !== 'string' || !assetId || typeof file?.arrayBuffer !== 'function') {
        throw new TypeError('Fichier de session invalide.');
      }
      files.set(assetId, file);
    },
    has: assetId => files.has(assetId),
    describe(assetId) {
      const file = files.get(assetId);
      return file ? { size: file.size, type: normalizeType(file.type) } : null;
    },
    async read(assetId) {
      const file = files.get(assetId);
      if (!file) throw new AssetProviderError('unavailable', "La copie n'est plus disponible dans cette session.");
      return file;
    },
    release: assetId => files.delete(assetId),
    // Libère les références de photos qui ne sont plus dans l'inventaire.
    retainOnly(assetIds) {
      const keep = new Set(assetIds);
      for (const id of [...files.keys()]) if (!keep.has(id)) files.delete(id);
    },
    clear: () => files.clear(),
    get size() {
      return files.size;
    }
  };
}

export function createAssetProviderRegistry(providers = []) {
  const list = [...providers];
  for (const provider of list) {
    if (!['has', 'describe', 'read'].every(method => typeof provider?.[method] === 'function')
      || typeof provider.id !== 'string') {
      throw new TypeError("Fournisseur d'octets invalide.");
    }
  }
  const find = assetId => list.find(provider => provider.has(assetId)) ?? null;
  return {
    find,
    describe(assetId) {
      const provider = find(assetId);
      const description = provider?.describe(assetId);
      return provider && description ? { providerId: provider.id, ...description } : null;
    },
    read(assetId) {
      const provider = find(assetId);
      if (!provider) return Promise.reject(new AssetProviderError('unavailable', "La copie n'est pas disponible."));
      return provider.read(assetId);
    }
  };
}

function isLocalInventoryDocument(document) {
  return document.isLocal === true && !document.driveDemo
    && !document.driveSource && !document.oneDriveSource && !document.dropboxSource;
}

/**
 * Classe les photos de l'inventaire sans lire d'octets.
 * Les documents qui ne sont pas des photos sont ignorés ; chaque photo exclue porte un code de motif.
 */
export function listIndexablePhotos(documents, registry) {
  const indexable = [];
  const nonIndexable = [];
  for (const document of documents) {
    if (!isPhotoDocument(document)) continue;
    const entry = { documentId: document.id, name: document.name || document.originalName || 'Photo' };
    if (!isLocalInventoryDocument(document)) {
      nonIndexable.push({ ...entry, reason: 'not-local' });
      continue;
    }
    const asset = registry.describe(document.id);
    if (!asset) {
      nonIndexable.push({ ...entry, reason: 'bytes-unavailable' });
    } else if (!FACE_SOURCE_MIME_TYPES.includes(asset.type)) {
      nonIndexable.push({ ...entry, reason: 'unsupported-type' });
    } else if (!Number.isSafeInteger(asset.size) || asset.size <= 0 || asset.size > MAX_PHOTO_FILE_SIZE) {
      nonIndexable.push({ ...entry, reason: 'invalid-size' });
    } else {
      indexable.push({ ...entry, size: asset.size, type: asset.type, providerId: asset.providerId });
    }
  }
  return { indexable, nonIndexable };
}

/**
 * Descripteurs pour le contrôleur d'indexation : seules les photos indexables sont acceptées,
 * et `read()` n'interroge le fournisseur qu'au moment du traitement, après l'accord de la tâche.
 */
export function createSelectionDescriptors(documentIds, documents, registry) {
  const { indexable } = listIndexablePhotos(documents, registry);
  const byId = new Map(indexable.map(entry => [entry.documentId, entry]));
  const unique = [...new Set(documentIds)];
  const unavailable = unique.find(id => !byId.has(id));
  if (unavailable !== undefined) {
    throw new AssetProviderError('not-indexable', "Une photo sélectionnée n'est pas indexable.");
  }
  return unique.map(id => {
    const { size, type } = byId.get(id);
    return { id, size, type, read: () => registry.read(id) };
  });
}
