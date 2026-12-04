import { MAX_PHOTO_FILE_SIZE } from "./photo-exif.js";

// Version de la notice d'autorisation individuelle ; sa validité juridique reste à confirmer.
export const FACE_AUTHORIZATION_NOTICE_VERSION = "2026-12-04.1";
export const FACE_REFERENCE_MIME_TYPES = ["image/jpeg", "image/png"];

const AUTHORIZATION_KEYS = ["noticeVersion", "status", "timestamp"];

export class FaceProfileError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "FaceProfileError";
    this.code = code;
  }
}

function validTimestamp(value) {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}

/**
 * Valide l'autorisation individuelle conservée dans l'état familial : statut,
 * version de notice et horodatage seulement. Toute autre clé est refusée afin
 * qu'aucune donnée biométrique ne puisse y entrer.
 */
export function normalizeFaceAuthorization(value) {
  if (value === undefined || value === null) return null;
  const keys = value && typeof value === "object" ? Object.keys(value).sort() : [];
  if (keys.join(",") !== AUTHORIZATION_KEYS.join(",")
    || !["active", "withdrawn"].includes(value.status)
    || typeof value.noticeVersion !== "string" || !value.noticeVersion
    || !validTimestamp(value.timestamp)) {
    throw new FaceProfileError("invalid-authorization", "L'autorisation individuelle est invalide.");
  }
  return { status: value.status, noticeVersion: value.noticeVersion, timestamp: value.timestamp };
}

function createAuthorization(status, noticeVersion, now) {
  const timestamp = now();
  if (!Number.isSafeInteger(timestamp) || !Number.isFinite(new Date(timestamp).getTime())) {
    throw new FaceProfileError("invalid-time", "L'horodatage de l'autorisation est invalide.");
  }
  return normalizeFaceAuthorization({ status, noticeVersion, timestamp: new Date(timestamp).toISOString() });
}

export function createActiveFaceAuthorization({
  noticeVersion = FACE_AUTHORIZATION_NOTICE_VERSION,
  now = () => Date.now()
} = {}) {
  return createAuthorization("active", noticeVersion, now);
}

export function createWithdrawnFaceAuthorization({ previous, now = () => Date.now() } = {}) {
  const current = normalizeFaceAuthorization(previous);
  if (!current) throw new FaceProfileError("not-authorized", "Aucune autorisation à retirer.");
  return createAuthorization("withdrawn", current.noticeVersion, now);
}

export function isFaceAuthorizationActive(member) {
  try {
    return normalizeFaceAuthorization(member?.faceAuthorization)?.status === "active";
  } catch {
    return false;
  }
}

/** Seuls les profils à autorisation active peuvent être candidats à un rapprochement. */
export function selectFaceCandidateProfileIds(members) {
  return (Array.isArray(members) ? members : [])
    .filter(isFaceAuthorizationActive)
    .map(member => member.id);
}

export function validateFaceReferenceFile(file) {
  if (!file || typeof file.arrayBuffer !== "function") {
    throw new FaceProfileError("invalid-file", "Sélectionnez une photo de référence.");
  }
  if (!FACE_REFERENCE_MIME_TYPES.includes(file.type)) {
    throw new FaceProfileError("unsupported-type", "La photo de référence doit être au format JPEG ou PNG.");
  }
  if (!Number.isFinite(file.size) || file.size <= 0 || file.size > MAX_PHOTO_FILE_SIZE) {
    throw new FaceProfileError("invalid-size", "La taille de la photo de référence n'est pas acceptée.");
  }
}
