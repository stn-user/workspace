export const FACE_VAULT_SCHEMA_VERSION = 1;
export const FACE_VAULT_MAX_TEMPLATE_VALUES = 4096;

export class FaceVaultError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "FaceVaultError";
    this.code = code;
  }
}

const ID_PATTERN = /^[A-Za-z0-9._:-]{1,128}$/;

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
  return { schemaVersion: FACE_VAULT_SCHEMA_VERSION, profileId, referenceId, engine, values };
}

export function validateRecord(record, expectedProfileId, expectedReferenceId) {
  const keys = record && typeof record === "object" ? Object.keys(record).sort().join(",") : "";
  if (keys !== "engine,profileId,referenceId,schemaVersion,values"
    || record.schemaVersion !== FACE_VAULT_SCHEMA_VERSION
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

export function createEmptySnapshot() {
  return { schemaVersion: FACE_VAULT_SCHEMA_VERSION, entries: {} };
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
  if (!current.entries || typeof current.entries !== "object" || Array.isArray(current.entries)) {
    throw new FaceVaultError("corrupted", "Le coffre est illisible.");
  }
  return { snapshot: current, migrated };
}
