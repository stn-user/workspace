import { MAX_PHOTO_FILE_SIZE } from "./photo-exif.js";

// Plafond de photos source par tâche, tous éléments confondus (FACE-010).
export const FACE_TASK_MAX_BYTES = 500 * 1024 * 1024;
export const FACE_SOURCE_MIME_TYPES = ["image/jpeg", "image/png"];

export class FacePhotoSourceError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "FacePhotoSourceError";
    this.code = code;
  }
}

/**
 * Descripteur de photo choisie par l'utilisateur : { id, size, type, read() }.
 * `read()` ne doit être appelé qu'après l'accord de la tâche ; ce module ne lit jamais d'octets.
 */
export function describeFiles(files, createId = (file, index) => `file-${index + 1}`) {
  return Array.from(files, (file, index) => ({
    id: createId(file, index),
    size: file.size,
    type: file.type,
    read: async () => file
  }));
}

/**
 * Accumule des sélections successives dans une même tâche sans lire aucun fichier.
 * Une photo invalide ou hors budget est refusée individuellement avec un code, sans nom ni contenu.
 */
export function createFacePhotoSource({ maxBytes = FACE_TASK_MAX_BYTES, maxFileBytes = MAX_PHOTO_FILE_SIZE } = {}) {
  const descriptors = [];
  const ids = new Set();
  let totalBytes = 0;
  let sealed = false;

  function rejectionFor(descriptor) {
    if (!descriptor || typeof descriptor.read !== "function"
      || typeof descriptor.id !== "string" || !descriptor.id.trim()) return "invalid-descriptor";
    if (ids.has(descriptor.id)) return "duplicate";
    if (!FACE_SOURCE_MIME_TYPES.includes(descriptor.type)) return "unsupported-type";
    if (!Number.isSafeInteger(descriptor.size) || descriptor.size <= 0 || descriptor.size > maxFileBytes) {
      return "invalid-size";
    }
    if (totalBytes + descriptor.size > maxBytes) return "task-size-limit";
    return null;
  }

  return {
    addSelection(selection) {
      if (sealed) throw new FacePhotoSourceError("sealed", "La sélection est close pour cette tâche.");
      const rejected = [];
      let added = 0;
      for (const descriptor of selection) {
        const code = rejectionFor(descriptor);
        if (code) {
          rejected.push({ id: typeof descriptor?.id === "string" ? descriptor.id : null, code });
          continue;
        }
        descriptors.push({ id: descriptor.id, size: descriptor.size, type: descriptor.type, read: descriptor.read });
        ids.add(descriptor.id);
        totalBytes += descriptor.size;
        added += 1;
      }
      return { added, rejected };
    },
    get count() {
      return descriptors.length;
    },
    get totalBytes() {
      return totalBytes;
    },
    // Ferme la sélection : le nombre d'éléments devient le total déclaré de la tâche.
    seal() {
      sealed = true;
      return descriptors.length;
    },
    // Descripteurs seulement ; aucun octet n'est lu ici.
    entries() {
      return [...descriptors];
    },
    release() {
      descriptors.length = 0;
      ids.clear();
      totalBytes = 0;
      sealed = true;
    }
  };
}
