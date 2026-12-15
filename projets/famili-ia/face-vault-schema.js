export const FACE_VAULT_SCHEMA_VERSION = 2;
export const FACE_VAULT_TEMPLATE_RECORD_VERSION = 1;
export const FACE_VAULT_ASSOCIATION_ORIGIN = "face-match";
export const FACE_VAULT_MAX_TEMPLATE_VALUES = 4096;

export class FaceVaultError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "FaceVaultError";
    this.code = code;
  }
}

const ID_PATTERN = /^[A-Za-z0-9._:-]{1,128}$/;

const VAULT_FAILURE_MESSAGES = Object.freeze({
  disabled: "Le coffre biométrique n'est pas activé dans cette version.",
  "key-unavailable": "La clé du coffre est indisponible ; un nouvel enrôlement sera nécessaire.",
  corrupted: "Une entrée du coffre est illisible ou altérée.",
  "unsupported-version": "Le coffre a été créé par une version plus récente de l'application.",
  "storage-failed": "Le stockage local du coffre est inaccessible.",
  "open-failed": "Le coffre n'a pas pu lire une entrée protégée.",
  "seal-failed": "Le coffre n'a pas pu protéger une entrée.",
  "unsupported-platform": "Le coffre persistant n'est disponible que sur Android."
});

/** Motif lisible d'une panne du coffre ; le détail technique n'est jamais repris. */
export function describeVaultFailure(code) {
  return VAULT_FAILURE_MESSAGES[code] ?? "Le coffre est indisponible.";
}

export function assertVaultId(value, label) {
  if (typeof value !== "string" || !ID_PATTERN.test(value)) {
    throw new FaceVaultError("invalid-id", `${label} invalide.`);
  }
  return value;
}

export function entryKey(profileId, referenceId) {
  assertVaultId(profileId, "Identifiant de profil");
  assertVaultId(referenceId, "Identifiant de référence");
  return `${profileId}/${referenceId}`;
}

/** Gabarit logique : moteur + valeurs numériques. Le format définitif reste à décider (FACE-012). */
export function validateTemplate(template) {
  const values = template?.values;
  if (!template || typeof template !== "object"
    || typeof template.engine !== "string" || !template.engine.trim()
    || !Array.isArray(values)
    || values.length < 1 || values.length > FACE_VAULT_MAX_TEMPLATE_VALUES
    || !values.every(value => typeof value === "number" && Number.isFinite(value))) {
    throw new FaceVaultError("invalid-template", "Le gabarit à enregistrer est invalide.");
  }
  return { engine: template.engine, values: [...values] };
}

export function createRecord(profileId, referenceId, template) {
  const { engine, values } = validateTemplate(template);
  entryKey(profileId, referenceId);
  return { schemaVersion: FACE_VAULT_TEMPLATE_RECORD_VERSION, profileId, referenceId, engine, values };
}

export function validateRecord(record, expectedProfileId, expectedReferenceId) {
  const keys = record && typeof record === "object" ? Object.keys(record).sort().join(",") : "";
  if (keys !== "engine,profileId,referenceId,schemaVersion,values"
    || record.schemaVersion !== FACE_VAULT_TEMPLATE_RECORD_VERSION
    || record.profileId !== expectedProfileId
    || record.referenceId !== expectedReferenceId) {
    throw new FaceVaultError("corrupted", "Une entrée du coffre est invalide ou ne correspond pas à son emplacement.");
  }
  try {
    validateTemplate(record);
  } catch {
    throw new FaceVaultError("corrupted", "Une entrée du coffre est invalide ou ne correspond pas à son emplacement.");
  }
  return record;
}

export function associationKey(documentId, faceNumber) {
  assertVaultId(documentId, "Identifiant de photo");
  if (!Number.isSafeInteger(faceNumber) || faceNumber < 1) {
    throw new FaceVaultError("invalid-id", "Numéro de visage invalide.");
  }
  return `${documentId}/${faceNumber}`;
}

export const FACE_VAULT_ASSOCIATION_STATES = ["rejected"];
// Provenance d'une association : automatique (palier 1), confirmée (palier 2) ou corrigée par l'utilisateur.
// Un enregistrement sans `source` (antérieur) vaut « confirmée ».
export const FACE_VAULT_ASSOCIATION_SOURCES = ["auto", "confirmed", "corrected"];
export const FACE_VAULT_ASSOCIATION_CONFIDENCES = ["high", "medium"];

const REQUIRED_ASSOCIATION_KEYS = ["createdAt", "documentId", "faceNumber", "origin", "profileId", "schemaVersion"];
const OPTIONAL_ASSOCIATION_KEYS = ["analysisId", "confidence", "source", "state"];

// Les champs facultatifs ne sont écrits que s'ils sont fournis : un enregistrement simple garde son format antérieur.
// Aucun score ni gabarit : seul un niveau de confiance (`high` ou `medium`) est conservé.
export function createAssociationRecord({ documentId, faceNumber, profileId, createdAt, state, source, analysisId, confidence }) {
  associationKey(documentId, faceNumber);
  assertVaultId(profileId, "Identifiant de profil");
  if (typeof createdAt !== "string" || !Number.isFinite(Date.parse(createdAt))) {
    throw new FaceVaultError("invalid-association", "L'horodatage de l'association est invalide.");
  }
  if (state !== undefined && !FACE_VAULT_ASSOCIATION_STATES.includes(state)) {
    throw new FaceVaultError("invalid-association", "L'état de l'association est invalide.");
  }
  if (source !== undefined && !FACE_VAULT_ASSOCIATION_SOURCES.includes(source)) {
    throw new FaceVaultError("invalid-association", "La provenance de l'association est invalide.");
  }
  if (confidence !== undefined && !FACE_VAULT_ASSOCIATION_CONFIDENCES.includes(confidence)) {
    throw new FaceVaultError("invalid-association", "Le niveau de confiance de l'association est invalide.");
  }
  if (analysisId !== undefined) assertVaultId(analysisId, "Identifiant d'analyse");
  return {
    schemaVersion: 1,
    documentId,
    faceNumber,
    profileId,
    origin: FACE_VAULT_ASSOCIATION_ORIGIN,
    createdAt,
    ...(state === undefined ? {} : { state }),
    ...(source === undefined ? {} : { source }),
    ...(analysisId === undefined ? {} : { analysisId }),
    ...(confidence === undefined ? {} : { confidence })
  };
}

export function validateAssociationRecord(record, documentId, faceNumber, profileId) {
  const keyList = record && typeof record === "object" ? Object.keys(record) : [];
  if (!REQUIRED_ASSOCIATION_KEYS.every(key => keyList.includes(key))
    || !keyList.every(key => REQUIRED_ASSOCIATION_KEYS.includes(key) || OPTIONAL_ASSOCIATION_KEYS.includes(key))
    || record.schemaVersion !== 1
    || record.documentId !== documentId
    || record.faceNumber !== faceNumber
    || record.profileId !== profileId
    || record.origin !== FACE_VAULT_ASSOCIATION_ORIGIN) {
    throw new FaceVaultError("corrupted", "Une association du coffre est invalide ou ne correspond pas à son emplacement.");
  }
  try {
    createAssociationRecord(record);
  } catch {
    throw new FaceVaultError("corrupted", "Une association du coffre est invalide ou ne correspond pas à son emplacement.");
  }
  return record;
}

// Photos déjà analysées (D-R6) : empreintes SHA-256 hexadécimales seulement, aucun nom, aucune photo, aucun score.
export const ANALYZED_CONTEXT = "analyzed-photos";
const ANALYZED_RECORD_VERSION = 1;
const SHA256_HEX = /^[0-9a-f]{64}$/;

function assertAnalyzedHashes(hashes) {
  if (!Array.isArray(hashes) || !hashes.every(hash => typeof hash === "string" && SHA256_HEX.test(hash))) {
    throw new FaceVaultError("invalid-analyzed", "Une empreinte de photo analysée est invalide.");
  }
  return [...new Set(hashes)].sort();
}

export function createAnalyzedRecord(hashes) {
  return { schemaVersion: ANALYZED_RECORD_VERSION, hashes: assertAnalyzedHashes(hashes) };
}

export function validateAnalyzedRecord(record) {
  const keys = record && typeof record === "object" ? Object.keys(record).sort().join(",") : "";
  if (keys !== "hashes,schemaVersion" || record.schemaVersion !== ANALYZED_RECORD_VERSION) {
    throw new FaceVaultError("corrupted", "La liste des photos analysées est invalide.");
  }
  try {
    return assertAnalyzedHashes(record.hashes);
  } catch {
    throw new FaceVaultError("corrupted", "La liste des photos analysées est invalide.");
  }
}

// Propositions « Plus tard » (D-R7) : empreinte SHA-256 de la photo, numéro de visage, personne et niveau de confiance ;
// jamais de score, de nom de photo ni de gabarit. Un bloc scellé distinct, facultatif.
export const PENDING_CONTEXT = "pending-proposals";
const PENDING_RECORD_VERSION = 1;

export function createPendingRecord(items) {
  if (!Array.isArray(items)) throw new FaceVaultError("invalid-pending", "Une proposition en attente est invalide.");
  const byKey = new Map();
  for (const item of items) {
    const keys = item && typeof item === "object" ? Object.keys(item).sort().join(",") : "";
    if (keys !== "confidence,documentId,faceNumber,profileId"
      || typeof item.documentId !== "string" || !SHA256_HEX.test(item.documentId)
      || !Number.isSafeInteger(item.faceNumber) || item.faceNumber < 1
      || !FACE_VAULT_ASSOCIATION_CONFIDENCES.includes(item.confidence)) {
      throw new FaceVaultError("invalid-pending", "Une proposition en attente est invalide.");
    }
    assertVaultId(item.profileId, "Identifiant de profil");
    byKey.set(`${item.documentId}/${item.faceNumber}`, {
      documentId: item.documentId, faceNumber: item.faceNumber, profileId: item.profileId, confidence: item.confidence
    });
  }
  return { schemaVersion: PENDING_RECORD_VERSION, items: [...byKey.values()].sort((left, right) =>
    left.documentId.localeCompare(right.documentId) || left.faceNumber - right.faceNumber) };
}

export function validatePendingRecord(record) {
  const keys = record && typeof record === "object" ? Object.keys(record).sort().join(",") : "";
  if (keys !== "items,schemaVersion" || record.schemaVersion !== PENDING_RECORD_VERSION) {
    throw new FaceVaultError("corrupted", "La liste des propositions en attente est invalide.");
  }
  try {
    return createPendingRecord(record.items).items;
  } catch {
    throw new FaceVaultError("corrupted", "La liste des propositions en attente est invalide.");
  }
}

export function createEmptySnapshot() {
  return { schemaVersion: FACE_VAULT_SCHEMA_VERSION, entries: {}, associations: {} };
}

/**
 * Migre un instantané vers la version courante, en mémoire seulement : l'appelant
 * le persiste ensuite en une écriture atomique, l'original reste intact en cas d'échec.
 * `migrations[n]` convertit un instantané de version n en version n + 1.
 */
export function migrateSnapshot(snapshot, migrations = {}) {
  if (snapshot === null || snapshot === undefined) return { snapshot: createEmptySnapshot(), migrated: false };
  let current = snapshot;
  let migrated = false;
  if (!current || typeof current !== "object" || !Number.isInteger(current.schemaVersion)) {
    throw new FaceVaultError("corrupted", "Le coffre est illisible.");
  }
  if (current.schemaVersion > FACE_VAULT_SCHEMA_VERSION) {
    throw new FaceVaultError("unsupported-version", "Le coffre a été créé par une version plus récente.");
  }
  while (current.schemaVersion < FACE_VAULT_SCHEMA_VERSION) {
    const step = migrations[current.schemaVersion];
    if (typeof step !== "function") {
      throw new FaceVaultError("unsupported-version", "Aucune migration n'est disponible pour ce coffre.");
    }
    const next = step(structuredClone(current));
    if (!next || next.schemaVersion !== current.schemaVersion + 1) {
      throw new FaceVaultError("corrupted", "La migration du coffre a produit un résultat invalide.");
    }
    current = next;
    migrated = true;
  }
  if (!current.entries || typeof current.entries !== "object" || Array.isArray(current.entries)
    || !current.associations || typeof current.associations !== "object" || Array.isArray(current.associations)) {
    throw new FaceVaultError("corrupted", "Le coffre est illisible.");
  }
  return { snapshot: current, migrated };
}
