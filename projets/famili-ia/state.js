/**
 * state.js - Gestion de l'état global de l'application Famili-IA avec IndexedDB
 */

import { get, getAll, put, putConfirmedDocumentAlert, removeAlertWithSuppression, initDB, remove, purgeDatabase } from './db.js';
import { generateAlertForDoc, getAlertLevelForDate, normalizeAlertDate, normalizeAlertNotificationPreferences, refreshAlerts } from './alert-engine.js';
import { createPhotoMetadata, mergePhotoMetadata, normalizePhotoDocument } from './photo-metadata.js';
import { reconcilePhotoFactSet, removePhotoFactsAndDependents } from './photo-facts.js';
import { normalizeOptionalBirthDate } from './family-members.js';
import { normalizeOptionalMemberPortrait } from './member-portrait.js';
import { normalizeFaceAuthorization } from './face-profile-references.js';
import { validateCoverPhoto } from './cover-photo.js';
import { isPhotoDocument, normalizePhotoAnnotations, removePhotoMemberAssociation } from './photo-annotations.js';
import { createDocumentIndexRecord } from './document-index.js';
import { migrateDocumentIndexes } from './document-index-migration.js';
import { restoreContentSegments } from './content-index.js';
import { getInventoryAccountRef, getInventorySource } from './data-inventory.js';
import {
  assertDocumentAlertSource, documentAlertConfirmationSnapshot, prepareDocumentAlertAction
} from './document-alert-action.js';
import { removePhotoEmbedding } from './visual-embeddings.js';
import {
  mergedFaceAuthorization,
  remapAlertAssignee,
  remapMemoryGroup,
  remapPhotoAnnotations,
  resolveMemberMerge
} from './family-member-merge.js';
import { createEntitlementCache } from './entitlement-service.js';
import {
  MEMORY_GROUP_STORE,
  createMemoryGroupId,
  normalizeMemoryGroup,
  removeMemberFromMemoryGroups,
  restoreMemoryGroups
} from './family-memory-groups.js';

export async function alertSuppressionId(alert) {
  const dueDate = normalizeAlertDate(alert.dueDate);
  if (alert.source !== "document" || !alert.docId || !dueDate) {
    throw new Error("L'identité de cette échéance est incomplète.");
  }
  const excerpt = typeof alert.sourceExcerpt === "string" ? alert.sourceExcerpt.trim() : "";
  const input = JSON.stringify([alert.docId, dueDate, excerpt || "Échéance confirmée manuellement."]);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return `alert-suppression:${[...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("")}`;
}

export function reconcileDocumentAlerts(existingAlerts, generatedAlerts, documents = null) {
  const generatedById = new Map(generatedAlerts.map(alert => [alert.id, alert]));
  const synchronizedAlerts = existingAlerts.map(previous => {
    if (previous.source !== "document" && !generatedById.has(previous.id)
      && !previous.id?.startsWith("alert-")) return previous;
    const copies = documents?.filter(document => document.id === previous.docId);
    const current = generatedById.get(previous.id);
    const candidate = copies?.length === 1
      ? generateAlertForDoc(copies[0], new Date(), { includeUpcoming: true })
      : current;
    let sourceReview = null;
    if (copies && copies.length !== 1) sourceReview = copies.length ? "source-ambiguous" : "source-missing";
    else if (!candidate) sourceReview = "proof-unavailable";
    else if (previous.dueDate !== candidate.dueDate
      || (previous.sourceExcerpt && previous.sourceExcerpt !== candidate.sourceExcerpt)
      || (previous.sourceId && copies && previous.sourceId !== getInventorySource(copies[0]))
      || (previous.sourceContentHash && previous.sourceContentHash !== candidate.sourceContentHash)
      || (previous.sourceAccountFingerprint && previous.sourceAccountFingerprint !== candidate.sourceAccountFingerprint)
      || (previous.sourceAccountRef !== undefined && copies &&
        previous.sourceAccountRef !== getInventoryAccountRef(copies[0]))
      || (previous.documentType && previous.documentType !== candidate.documentType)) sourceReview = "source-changed";
    return {
      ...previous, source: "document", sourceReview,
      sourceContentHash: previous.sourceContentHash || (!sourceReview ? candidate?.sourceContentHash : null),
      sourceAccountFingerprint: previous.sourceAccountFingerprint || (!sourceReview ? candidate?.sourceAccountFingerprint : null)
    };
  });
  const existingIds = new Set(existingAlerts.map(alert => alert.id));
  synchronizedAlerts.push(...generatedAlerts.filter(alert => !existingIds.has(alert.id)));

  return {
    alerts: synchronizedAlerts,
    alertsToRemove: []
  };
}

async function synchronizeDocumentAlerts(documents) {
  const verifiedDocuments = [];
  for (const document of documents) {
    const content = await restoreContentSegments(document);
    const evidence = document.expiryDateEvidence;
    const missingExtractedProof = content.status === "verified" && document.expiryDateSource !== "user"
      && typeof evidence === "string" && !evidence.trim().split(/\r?\n/).every(line =>
        content.segments.join("\n").split(/\r?\n/).some(extracted => extracted.trim() === line.trim()));
    verifiedDocuments.push(content.status === "invalid" || missingExtractedProof
      ? { ...document, expiryDate: null }
      : document);
  }
  const candidates = refreshAlerts(verifiedDocuments).map(alert => ({
    ...alert,
    sourceId: getInventorySource(verifiedDocuments.find(document => document.id === alert.docId))
  }));
  const generated = [];
  for (const alert of candidates) {
    if (!await get('source_sync', await alertSuppressionId(alert))) generated.push(alert);
  }
  const { alerts: synchronizedAlerts } = reconcileDocumentAlerts(
    state.alerts,
    generated,
    verifiedDocuments
  );
  for (const alert of synchronizedAlerts.filter(alert => alert.source === "document")) await put('alerts', alert);
  state.alerts = synchronizedAlerts;
}

const defaultState = {
  currentUser: {
    id: 'u1',
    name: 'Mon espace',
    role: 'Admin',
    avatar: 'M',
    address: '',
    postalCode: '',
    city: '',
    preferences: {
      localAccess: true,
      driveConnection: false,
      alertNotifications: normalizeAlertNotificationPreferences()
    },
    privacy: {
      consentVersion: '1.0',
      telemetryEnabled: false,
      dataSharingConsent: false,
      photoLocationConsent: false,
      lastConsentDate: null
    }
  },
  family: [],
  memoryGroups: [],
  homeEquipment: [],
  alerts: [],
  documents: [],
  isDemoMode: false
};

const LEGACY_DEMO_RECORD_HASHES = {
  users: {
    u1: '33cebd9db14e65f2fbca5153b5d22eea83a9b38a61356e9e8ff60c2c4eef1566'
  },
  family: {
    u1: 'f2da34c8ca721f7d2c70cc6a0586cb519b753e3d8b9380ac1c30edd017aefc8d',
    u2: '21d7a798db2e773dc1dafb88cbd87278c2c85313b59b926ad64c0c0d190cd433',
    u3: 'c2a6f88ab1643dae678155eb4262b1eb61bb3994167d37c528d504e2c0722bf1',
    u4: 'd96485cd62faf01156eb2d77436bcc1b267ae3baed0d3cdf9fc81ccbc2b0a445',
    u5: 'c94dc4cd46b79cf6021117530017b50cf52a8323af5521b321aff229efc0a39f'
  },
  equipment: {
    'eq-piscine-pompe': '3a9ef9f161807ae81ae9a927d5a706c6437061ca24a6b44aff32908479b6da25',
    'eq-piscine-filtre': '1fc85343cc5ceda55da44a5b77913e5dc5ca82dbb01a511ce50a50a2bcbc8c2d',
    'eq-bambu-a1': 'a42a2bd9b9bdca4b5a3dbd35d1f8107845b908d4990e3f72d1007312ec6b0bc3',
    'eq-assurance-hab': 'cfd280e50ba18737dc1dbee1665173344c57d8e8c0267efeac24b9857f3fde56'
  },
  alerts: {
    a1: '7258d62875e89e4fd4667d9315a537d837ab0e812ee006c3755a3128018aee20',
    a2: '5c0a1321d6b3c51993bb899d1ccccb9d5f004d9a829fef3d0ffe69fa6fbde5d8',
    a3: '24781fe677ce6155e6029c4605a57eaa2af2f37fc5527f0b784e1d47ab0e5545',
    a4: 'aaeff19ed3d255fbb5cc054858787b49ff0a2f8afb742c44df8734d886481e8f',
    a5: '633fa3dbef314a37e6e36f761f538fdc12733cebd5467bcf884b3ec8db2f0a11'
  }
};

export function removeLegacyDirectoryScanPreferences(user) {
  const preferences = user?.preferences;
  if (!preferences || typeof preferences !== "object" || Array.isArray(preferences) ||
      (!Object.hasOwn(preferences, "enableAutoScan") && !Object.hasOwn(preferences, "scanDirectories"))) {
    return user;
  }
  const retainedPreferences = { ...preferences };
  delete retainedPreferences.enableAutoScan;
  delete retainedPreferences.scanDirectories;
  return { ...user, preferences: retainedPreferences };
}

function sortRecordKeys(value, ancestors = new WeakSet()) {
  if (!value || typeof value !== 'object') return value;
  if (ancestors.has(value)) return { circularReference: true };
  ancestors.add(value);
  const sorted = Array.isArray(value)
    ? value.map(item => sortRecordKeys(item, ancestors))
    : Object.fromEntries(Object.keys(value).sort()
      .map(key => [key, sortRecordKeys(value[key], ancestors)]));
  ancestors.delete(value);
  return sorted;
}

export async function hashLegacyRecord(record) {
  const digest = await globalThis.crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(JSON.stringify(sortRecordKeys(record)))
  );
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function removeUnmodifiedLegacyRecords(
  recordsByStore,
  expectedHashes = LEGACY_DEMO_RECORD_HASHES,
  removeRecord = remove
) {
  const hasLegacyCandidates = Object.entries(recordsByStore).some(([storeName, records]) =>
    records.some(record => record && expectedHashes[storeName]?.[record.id])
  );
  if (!hasLegacyCandidates) return recordsByStore;

  if (!globalThis.crypto?.subtle?.digest || typeof TextEncoder !== 'function') {
    console.warn('Nettoyage des anciennes données de démonstration ignoré : SHA-256 indisponible, données préservées.');
    return recordsByStore;
  }

  const retainedByStore = {};
  let removedCount = 0;
  for (const [storeName, records] of Object.entries(recordsByStore)) {
    const retained = [];
    for (const record of records) {
      const expectedHash = record && expectedHashes[storeName]?.[record.id];
      if (expectedHash && await hashLegacyRecord(record) === expectedHash) {
        await removeRecord(storeName, record.id);
        removedCount += 1;
      } else {
        retained.push(record);
      }
    }
    retainedByStore[storeName] = retained;
  }
  if (removedCount > 0) {
    console.info(`${removedCount} ancienne(s) donnée(s) de démonstration inchangée(s) retirée(s).`);
  }
  return retainedByStore;
}

function createDefaultState() {
  return {
    ...defaultState,
    currentUser: {
      ...defaultState.currentUser,
      preferences: {
        ...defaultState.currentUser.preferences,
        alertNotifications: normalizeAlertNotificationPreferences()
      },
      privacy: { ...defaultState.currentUser.privacy }
    },
    family: [],
    memoryGroups: [],
    homeEquipment: [],
    alerts: [],
    documents: []
  };
}

let state = createDefaultState();
let photoMutationQueue = Promise.resolve();

function serializePhotoMutation(operation) {
  const pending = photoMutationQueue.then(operation);
  // Keep the queue usable after a failed operation while returning that failure to its caller.
  photoMutationQueue = pending.then(() => undefined, () => undefined);
  return pending;
}

function clearPhotoLocation(document, field) {
  if (document.photoMetadata?.location?.status !== "available") return document;
  const clearedMetadata = createPhotoMetadata(document.id, {
    location: {
      status: "cleared",
      source: { kind: "user", field }
    }
  });
  return {
    ...document,
    photoMetadata: mergePhotoMetadata(document.photoMetadata, clearedMetadata)
  };
}

/**
 * Initialise l'état depuis IndexedDB ou peuple avec les défauts
 */
export async function initState() {
  let documentIndexMigrationInProgress = false;
  try {
    await initDB();
    const legacyCleanup = await removeUnmodifiedLegacyRecords({
      family: await getAll('family'),
      equipment: await getAll('equipment'),
      alerts: await getAll('alerts'),
      users: await getAll('users')
    });
    const { family, equipment, alerts, users } = legacyCleanup;
    if (users.length > 0) {
      const currentUser = users[0];
      users[0] = removeLegacyDirectoryScanPreferences(currentUser);
      if (users[0] !== currentUser) {
        await put("users", users[0]);
      }
    }
    const storedDocuments = await getAll('documents');
    const documents = [];
    for (const storedDocument of storedDocuments) {
      try {
        const document = normalizePhotoDocument(storedDocument);
        if (storedDocument.photoMetadata
          && storedDocument.photoMetadata.schemaVersion !== document.photoMetadata.schemaVersion) {
          await put('documents', document);
        }
        documents.push(document);
      } catch (error) {
        console.error(`Métadonnées photo invalides pour le document ${storedDocument?.id ?? "inconnu"}:`, error);
        documents.push(storedDocument);
      }
    }
    documentIndexMigrationInProgress = true;
    const indexedDocuments = await migrateDocumentIndexes(documents, document => put('documents', document));
    const includePhotoLocation = users[0]?.privacy?.photoLocationConsent === true;
    const photoFactDocuments = [];
    for (const document of indexedDocuments) {
      if (!isPhotoDocument(document)) {
        photoFactDocuments.push(document);
        continue;
      }
      try {
        const photoFacts = reconcilePhotoFactSet(document.photoFacts, document, {
          includeLocation: includePhotoLocation
        });
        const updatedDocument = { ...document, photoFacts };
        updatedDocument.indexRecord = await createDocumentIndexRecord(updatedDocument);
        if (JSON.stringify(document.photoFacts ?? null) !== JSON.stringify(photoFacts)) {
          await put('documents', updatedDocument);
        } else if (JSON.stringify(document.indexRecord ?? null) !== JSON.stringify(updatedDocument.indexRecord)) {
          await put('documents', updatedDocument);
        }
        photoFactDocuments.push(updatedDocument);
      } catch (error) {
        console.error(`Faits photo invalides pour le document ${document.id}:`, error);
        const recoverableDocument = { ...document };
        delete recoverableDocument.photoFacts;
        try {
          const photoFacts = reconcilePhotoFactSet(null, recoverableDocument, {
            includeLocation: includePhotoLocation
          });
          const recoveredDocument = { ...recoverableDocument, photoFacts };
          recoveredDocument.indexRecord = await createDocumentIndexRecord(recoveredDocument);
          await put('documents', recoveredDocument);
          photoFactDocuments.push(recoveredDocument);
        } catch (recoveryError) {
          console.error(`Impossible de reconstruire les faits photo du document ${document.id}:`, recoveryError);
          await put('documents', recoverableDocument);
          photoFactDocuments.push(recoverableDocument);
        }
      }
    }
    documentIndexMigrationInProgress = false;

    state.family = family;
    const restoredGroups = restoreMemoryGroups(await getAll(MEMORY_GROUP_STORE), family.map(member => member.id));
    for (const group of restoredGroups.repaired) await put(MEMORY_GROUP_STORE, group);
    if (restoredGroups.invalid.length > 0) console.error('Groupes de mémoire familiale invalides ignorés.');
    state.memoryGroups = restoredGroups.groups;
    state.homeEquipment = equipment;
    state.alerts = alerts;

    if (users.length > 0) state.currentUser = users[0];
    else await put('users', defaultState.currentUser);

    state.documents = photoFactDocuments;
    if (state.currentUser.privacy?.photoLocationConsent !== true
      && photoFactDocuments.some(document => document.photoMetadata?.location?.status === "available")) {
      await updatePhotoLocationConsent(false);
    }
    await synchronizeDocumentAlerts(photoFactDocuments);

  } catch (e) {
    console.error('Erreur lors de l\'initialisation IndexedDB:', e);
    if (documentIndexMigrationInProgress) throw e;
  }
  return state;
}

export function getCurrentUser() {
  return state.currentUser;
}

export function getFullState() {
  return state;
}

export function getFamilyMembers() {
  return state.family;
}

export function getMemoryGroups() {
  return state.memoryGroups;
}

/** Crée un groupe local ; les membres doivent exister dans Famille. */
export function addMemoryGroup({ label, memberIds = [] }) {
  return serializePhotoMutation(async () => {
    const group = normalizeMemoryGroup(
      { id: createMemoryGroupId(), label, memberIds },
      state.family.map(member => member.id)
    );
    await put(MEMORY_GROUP_STORE, group);
    state.memoryGroups.push(group);
    return group;
  });
}

export function updateMemoryGroup(group) {
  return serializePhotoMutation(async () => {
    const index = state.memoryGroups.findIndex(entry => entry.id === group?.id);
    if (index === -1) throw new Error("Ce groupe n'existe plus.");
    const updated = normalizeMemoryGroup(group, state.family.map(member => member.id));
    await put(MEMORY_GROUP_STORE, updated);
    state.memoryGroups[index] = updated;
    return updated;
  });
}

export function deleteMemoryGroup(id) {
  return serializePhotoMutation(async () => {
    await remove(MEMORY_GROUP_STORE, id);
    state.memoryGroups = state.memoryGroups.filter(group => group.id !== id);
    return state.memoryGroups;
  });
}

export function getEquipmentByCategory(category = 'tout') {
  if (category === 'tout') return state.homeEquipment;
  return state.homeEquipment.filter(eq => eq.category === category);
}

export function getEquipmentDetail(id) {
  return state.homeEquipment.find(eq => eq.id === id);
}

export function getAlerts() {
  return state.alerts;
}

export function getDocuments() {
  return state.documents;
}

/** Le portrait est un repère visuel facultatif : il n'a aucun lien avec l'autorisation ni les références faciales. */
function normalizeFamilyMemberRecord(member) {
  const normalized = { ...member, birthDate: normalizeOptionalBirthDate(member.birthDate) };
  const portrait = normalizeOptionalMemberPortrait(member.portrait);
  if (portrait) normalized.portrait = portrait;
  else delete normalized.portrait;
  return normalized;
}

export async function addFamilyMember(member) {
  const normalizedMember = normalizeFamilyMemberRecord(member);
  await put('family', normalizedMember);
  state.family.push(normalizedMember);
  return state.family;
}

export async function updateFamilyMember(member) {
  const index = state.family.findIndex(m => m.id === member.id);
  if (index !== -1) {
    const normalizedMember = normalizeFamilyMemberRecord(member);
    await put('family', normalizedMember);
    state.family[index] = normalizedMember;
  }
  return state.family;
}

/** Enregistre uniquement les métadonnées d'autorisation faciale d'un profil, jamais de gabarit. */
export async function setFaceAuthorization(memberId, authorization) {
  const index = state.family.findIndex(m => m.id === memberId);
  if (index === -1) throw new Error("Ce membre n'existe plus.");
  const updatedMember = {
    ...state.family[index],
    faceAuthorization: normalizeFaceAuthorization(authorization)
  };
  await put('family', updatedMember);
  state.family[index] = updatedMember;
  return updatedMember;
}

async function deleteFamilyMemberUnlocked(id) {
  const validMemberIds = state.family.filter(member => member.id !== id).map(member => member.id);
  const updatedDocuments = [];
  for (const document of state.documents) {
    if (!isPhotoDocument(document) || !document.photoAnnotations?.personIds?.includes(id)) continue;
    const photoAnnotations = removePhotoMemberAssociation(document.photoAnnotations, id, validMemberIds);
    const updatedDocument = { ...document, photoAnnotations };
    updatedDocument.photoFacts = reconcilePhotoFactSet(document.photoFacts, updatedDocument, {
      includeLocation: state.currentUser.privacy?.photoLocationConsent === true
    });
    updatedDocument.indexRecord = await createDocumentIndexRecord(updatedDocument);
    await put('documents', updatedDocument);
    updatedDocuments.push(updatedDocument);
  }
  const unassignedAlerts = state.alerts
    .filter(alert => alert.assigneeId === id)
    .map(({ assigneeId, ...alert }) => alert);
  for (const alert of unassignedAlerts) await put('alerts', alert);
  const updatedGroups = removeMemberFromMemoryGroups(state.memoryGroups, id);
  for (const group of updatedGroups) await put(MEMORY_GROUP_STORE, group);
  await remove('family', id);
  state.memoryGroups = state.memoryGroups.map(group => updatedGroups.find(entry => entry.id === group.id) || group);
  for (const updatedDocument of updatedDocuments) {
    const index = state.documents.findIndex(document => document.id === updatedDocument.id);
    if (index !== -1) state.documents[index] = updatedDocument;
  }
  state.alerts = state.alerts.map(alert => unassignedAlerts.find(entry => entry.id === alert.id) || alert);
  state.family = state.family.filter(m => m.id !== id);
  await notifyFamilyMemberDeleted(id);
  return state.family;
}

const familyMemberDeletionListeners = new Set();

/** Permet aux composants faciaux de purger leurs dérivés ; state.js n'importe aucun module biométrique. */
export function onFamilyMemberDeleted(listener) {
  familyMemberDeletionListeners.add(listener);
  return () => familyMemberDeletionListeners.delete(listener);
}

async function notifyFamilyMemberDeleted(id) {
  for (const listener of [...familyMemberDeletionListeners]) {
    try {
      await listener(id);
    } catch {
      // La suppression du membre n'est pas annulée ; `cleanup()` du coordinateur reprend la purge.
      console.error("La purge des dérivés faciaux d'un membre supprimé a échoué.");
    }
  }
}

export function deleteFamilyMember(id) {
  return serializePhotoMutation(() => deleteFamilyMemberUnlocked(id));
}

/**
 * Fusionne `sourceId` dans `targetId`. Tout est calculé avant la première écriture ;
 * la suppression de la source est l'écriture finale, donc une panne intermédiaire laisse
 * la source présente et la fusion relançable (les remappages sont idempotents).
 */
async function mergeFamilyMembersUnlocked(sourceId, targetId, resolutions) {
  const source = state.family.find(member => member.id === sourceId);
  const target = state.family.find(member => member.id === targetId);
  const merged = resolveMemberMerge(source, target, resolutions, { currentUserId: state.currentUser.id });
  const faceAuthorization = mergedFaceAuthorization(target);
  const mergedMember = { ...merged };
  if (faceAuthorization) mergedMember.faceAuthorization = faceAuthorization;
  else delete mergedMember.faceAuthorization;

  const memberIds = state.family.map(member => member.id);
  const updatedDocuments = [];
  for (const document of state.documents) {
    if (!isPhotoDocument(document)) continue;
    const photoAnnotations = remapPhotoAnnotations(document.photoAnnotations, sourceId, targetId, memberIds);
    if (!photoAnnotations) continue;
    const updatedDocument = { ...document, photoAnnotations };
    updatedDocument.photoFacts = reconcilePhotoFactSet(document.photoFacts, updatedDocument, {
      includeLocation: state.currentUser.privacy?.photoLocationConsent === true
    });
    updatedDocument.indexRecord = await createDocumentIndexRecord(updatedDocument);
    updatedDocuments.push(updatedDocument);
  }
  const updatedAlerts = state.alerts
    .map(alert => remapAlertAssignee(alert, sourceId, targetId, state.currentUser.id))
    .filter(Boolean);
  const updatedGroups = state.memoryGroups
    .map(group => remapMemoryGroup(group, sourceId, targetId))
    .filter(Boolean);

  for (const document of updatedDocuments) await put('documents', document);
  for (const alert of updatedAlerts) await put('alerts', alert);
  for (const group of updatedGroups) await put(MEMORY_GROUP_STORE, group);
  await put('family', mergedMember);
  await remove('family', sourceId);

  const replace = (list, updates) => list.map(item => updates.find(update => update.id === item.id) || item);
  state.documents = replace(state.documents, updatedDocuments);
  state.alerts = state.alerts.map(alert => (
    alert.assigneeId === sourceId ? updatedAlerts.find(update => update.id === alert.id) : alert
  ));
  state.memoryGroups = replace(state.memoryGroups, updatedGroups);
  state.family = state.family.filter(member => member.id !== sourceId).map(member => (member.id === targetId ? mergedMember : member));
  await notifyFamilyMemberDeleted(sourceId);
  return { member: mergedMember, family: state.family };
}

export function mergeFamilyMembers(sourceId, targetId, resolutions = {}) {
  return serializePhotoMutation(() => mergeFamilyMembersUnlocked(sourceId, targetId, resolutions));
}

async function updatePhotoAnnotationsUnlocked(documentId, annotations) {
  const index = state.documents.findIndex(document => document.id === documentId);
  if (index === -1 || !isPhotoDocument(state.documents[index])) {
    throw new TypeError("Le fichier photo à annoter est introuvable.");
  }

  const photoAnnotations = normalizePhotoAnnotations(
    annotations,
    state.family.map(member => member.id)
  );
  const updatedDocument = { ...state.documents[index], photoAnnotations };
  updatedDocument.photoFacts = reconcilePhotoFactSet(updatedDocument.photoFacts, updatedDocument, {
    includeLocation: state.currentUser.privacy?.photoLocationConsent === true
  });
  updatedDocument.indexRecord = await createDocumentIndexRecord(updatedDocument);
  await put('documents', updatedDocument);
  state.documents[index] = updatedDocument;
  return updatedDocument;
}

export function updatePhotoAnnotations(documentId, annotations) {
  return serializePhotoMutation(() => updatePhotoAnnotationsUnlocked(documentId, annotations));
}

export function addEquipment(equipment) {
  return serializePhotoMutation(async () => {
    await put('equipment', equipment);
    state.homeEquipment.push(equipment);
    return state.homeEquipment;
  });
}

export function updateEquipment(equipment) {
  return serializePhotoMutation(async () => {
    const index = state.homeEquipment.findIndex(eq => eq.id === equipment.id);
    if (index === -1) throw new Error("Cet équipement n'existe plus.");
    const updated = { ...equipment };
    if (state.homeEquipment[index].coverPhoto) updated.coverPhoto = state.homeEquipment[index].coverPhoto;
    else delete updated.coverPhoto;
    await put('equipment', updated);
    state.homeEquipment[index] = updated;
    return state.homeEquipment;
  });
}

export function deleteEquipment(id) {
  return serializePhotoMutation(async () => {
    await remove('equipment', id);
    state.homeEquipment = state.homeEquipment.filter(eq => eq.id !== id);
    return state.homeEquipment;
  });
}

export function updateEquipmentPhoto(photo, expectedEquipment, expectedUser) {
  const copy = photo === null ? null : validateCoverPhoto(photo);
  return serializePhotoMutation(async () => {
    const index = state.homeEquipment.findIndex(eq => eq === expectedEquipment);
    if (state.currentUser !== expectedUser || index === -1) {
      throw new Error("Cet équipement ou votre espace a changé. Fermez puis rouvrez le choix de photo avant de réessayer.");
    }
    const equipment = { ...state.homeEquipment[index] };
    if (copy === null) delete equipment.coverPhoto;
    else equipment.coverPhoto = copy;
    await put('equipment', equipment);
    state.homeEquipment[index] = equipment;
    return equipment;
  });
}

async function addDocumentUnlocked(document) {
  document = normalizePhotoDocument(document);
  if (isPhotoDocument(document)) {
    if (state.currentUser.privacy?.photoLocationConsent !== true) {
      document = clearPhotoLocation(document, "photoLocationConsentNotGranted");
    }
    document.photoFacts = reconcilePhotoFactSet(document.photoFacts, document, {
      includeLocation: state.currentUser.privacy?.photoLocationConsent === true
    });
  }
  document.indexRecord = await createDocumentIndexRecord(document);
  if (isPhotoDocument(document)) {
    document.photoFacts = reconcilePhotoFactSet(document.photoFacts, document, {
      includeLocation: state.currentUser.privacy?.photoLocationConsent === true
    });
  }
  const existingIndex = state.documents.findIndex(existing => existing.id === document.id);
  await put('documents', document);
  if (existingIndex === -1) state.documents.push(document);
  else state.documents[existingIndex] = document;

  // Logique de classification automatique
  if (document.type && document.provider) {
    console.log(`Auto-classification : Document ${document.originalName} classé (${document.type} - ${document.provider})`);
  }

  await synchronizeDocumentAlerts(state.documents);

  return state.documents;
}

export function addDocument(document) {
  return serializePhotoMutation(() => addDocumentUnlocked(document));
}

function dropboxCheckpointId(accountFingerprint) {
  if (typeof accountFingerprint !== "string" || !/^[0-9a-f]{64}$/i.test(accountFingerprint)) {
    throw new TypeError("Empreinte de compte Dropbox invalide.");
  }
  return `dropbox-index-${accountFingerprint}`;
}

export async function getDropboxIndexCheckpoint(accountFingerprint) {
  const id = dropboxCheckpointId(accountFingerprint);
  const checkpoint = await get('source_sync', id);
  if (!checkpoint) return null;
  if (checkpoint.sourceId !== "dropbox" || checkpoint.accountFingerprint !== accountFingerprint
    || typeof checkpoint.cursor !== "string" || !checkpoint.cursor
    || typeof checkpoint.updatedAt !== "string") {
    throw new Error("Point de reprise Dropbox local invalide.");
  }
  return checkpoint;
}

export async function saveDropboxIndexCheckpoint({ accountFingerprint, cursor }) {
  const id = dropboxCheckpointId(accountFingerprint);
  if (typeof cursor !== "string" || !cursor) throw new TypeError("Curseur de reprise Dropbox invalide.");
  const checkpoint = {
    id, sourceId: "dropbox", accountFingerprint, cursor, updatedAt: new Date().toISOString()
  };
  await put('source_sync', checkpoint);
  return checkpoint;
}

export async function clearDropboxIndexCheckpoint(accountFingerprint) {
  return remove('source_sync', dropboxCheckpointId(accountFingerprint));
}

export async function clearDropboxIndexCheckpoints() {
  const checkpoints = (await getAll('source_sync')).filter(entry =>
    typeof entry?.id === "string" && entry.id.startsWith("dropbox-index-"));
  await Promise.all(checkpoints.map(checkpoint => remove('source_sync', checkpoint.id)));
}

async function deleteDocumentUnlocked(id, { invalidateDropboxCheckpoint = true } = {}) {
  const document = state.documents.find(existing => existing.id === id);
  if (document && isPhotoDocument(document)) await removePhotoEmbedding(document);
  if (invalidateDropboxCheckpoint && document?.dropboxSource && document.dropboxAccountFingerprint) {
    await clearDropboxIndexCheckpoint(document.dropboxAccountFingerprint);
  }
  await remove('documents', id);
  state.documents = state.documents.filter(doc => doc.id !== id);
  const linkedAlert = state.alerts.find(alert => alert.docId === id && (
    alert.source === "document" || alert.id === `alert-${id}`
  ));
  if (linkedAlert) {
    await remove('alerts', linkedAlert.id);
    state.alerts = state.alerts.filter(alert => alert.id !== linkedAlert.id);
  }
  return state.documents;
}

export function deleteDocument(id, options) {
  return serializePhotoMutation(() => deleteDocumentUnlocked(id, options));
}

export async function confirmDocumentAlert(documentId) {
  const copies = state.documents.filter(document => document.id === documentId);
  if (copies.length !== 1) throw new Error("La copie source est absente ou ambiguë.");
  const document = copies[0];
  const content = await restoreContentSegments(document);
  if (content.status === "invalid") throw new Error("La preuve de la copie n'est plus vérifiable.");
  if (state.documents.find(entry => entry.id === documentId) !== document) {
    throw new Error("La copie a changé pendant la confirmation ; vérifiez-la à nouveau.");
  }
  const generated = generateAlertForDoc(document, new Date(), { includeUpcoming: true });
  const previous = state.alerts.find(alert => alert.id === generated?.id);
  if (!generated || !previous) throw new Error("L'alerte ne peut pas être confirmée avec cette copie.");
  const changedDate = previous.dueDate !== generated.dueDate;
  const confirmed = {
    ...previous, ...generated,
    sourceId: getInventorySource(document),
    sourceAccountRef: getInventoryAccountRef(document),
    sourceReview: null,
    status: previous.status || "active",
    snoozedUntil: previous.snoozedUntil,
    notificationSentFor: changedDate ? undefined : previous.notificationSentFor,
    notificationSentAt: changedDate ? undefined : previous.notificationSentAt
  };
  await updateAlert(confirmed);
  return confirmed;
}

export function correctDocumentAlert(alertId, dueDate) {
  return serializePhotoMutation(async () => {
    const previous = state.alerts.find(entry => entry.id === alertId);
    const copies = state.documents.filter(document => document.id === previous?.docId);
    if (!previous || previous.source !== "document" || copies.length !== 1) {
      throw new Error("Le rappel ou sa copie source est absent ou ambigu.");
    }
    if (normalizeAlertDate(dueDate) !== dueDate) throw new Error("La date d'échéance est invalide.");
    const current = copies[0];
    const content = await restoreContentSegments(current);
    if (content.status === "invalid") throw new Error("La preuve de la copie n'est plus vérifiable.");
    const document = { ...current, alertType: previous.documentType || current.alertType || current.type,
      expiryDate: dueDate, expiryDateSource: "user", expiryDateCorrectedManually: true,
      expiryDateEstimated: false };
    document.indexRecord = await createDocumentIndexRecord(document);
    const generated = generateAlertForDoc(document, new Date(), { includeUpcoming: true });
    if (!generated) throw new Error("Cette date ne peut pas produire de rappel.");
    const changedDate = previous.dueDate !== dueDate;
    const alert = { ...previous, ...generated, sourceId: getInventorySource(document),
      sourceAccountRef: getInventoryAccountRef(document), sourceReview: null,
      status: previous.status || "active", snoozedUntil: previous.snoozedUntil,
      notificationSentFor: changedDate ? undefined : previous.notificationSentFor,
      notificationSentAt: changedDate ? undefined : previous.notificationSentAt };
    if (state.documents.find(entry => entry.id === current.id) !== current ||
        state.alerts.find(entry => entry.id === alertId) !== previous) {
      throw new Error("La copie ou le rappel a changé ; aucune correction enregistrée.");
    }
    await putConfirmedDocumentAlert(document, alert, current, previous);
    state.documents[state.documents.indexOf(current)] = document;
    state.alerts[state.alerts.indexOf(previous)] = alert;
    return alert;
  });
}

export function confirmDocumentDeadline(proposal) {
  return serializePhotoMutation(async () => {
    const copies = state.documents.filter(document => document.id === proposal.itemId);
    if (copies.length !== 1) throw new Error("La copie source est absente ou ambiguë.");
    const current = copies[0];
    assertDocumentAlertSource(current, proposal);
    const content = await restoreContentSegments(current);
    if (content.status !== "verified") throw new Error("La preuve de la copie n'est plus vérifiable.");
    const now = new Date();
    if (!["amber", "red"].includes(getAlertLevelForDate(proposal.dueDate, proposal.documentType, now))) {
      throw new Error("Cette date ne remplit plus les conditions du moteur d'alertes.");
    }
    const previous = state.alerts.find(alert => alert.id === `alert-${current.id}`);
    const alreadyConfirmed = current.expiryDateSource === "user" &&
      current.expiryDate === proposal.dueDate && current.expiryDateEvidence === proposal.proof.excerpt &&
      current.alertType === proposal.documentType &&
      previous?.confidence === "confirmed" && !previous.sourceReview &&
      previous.dueDate === proposal.dueDate && previous.sourceExcerpt === proposal.proof.excerpt &&
      previous.documentType === proposal.documentType && previous.sourceId === proposal.sourceId &&
      previous.sourceContentHash === current.contentProvenance.hash &&
      previous.sourceAccountRef === getInventoryAccountRef(current);
    if (alreadyConfirmed) {
      const [storedDocument, storedAlert] = await Promise.all([
        get('documents', current.id), get('alerts', previous.id)
      ]);
      if (JSON.stringify(storedDocument) !== JSON.stringify(current) ||
          JSON.stringify(storedAlert) !== JSON.stringify(previous)) {
        throw new Error("La copie ou l'alerte enregistrée a changé ; actualisez avant de confirmer.");
      }
      return { document: current, alert: previous, alreadyConfirmed: true };
    }
    if (documentAlertConfirmationSnapshot(current) !== proposal.confirmationSnapshot) {
      throw new Error("Les choix d'échéance ont changé ; vérifiez à nouveau la proposition.");
    }
    const record = await createDocumentIndexRecord(current);
    const checked = prepareDocumentAlertAction(proposal, current, record, {
      sourceId: record.sourceId, accountRef: record.accountRef, itemId: record.itemId, segments: content.segments
    }, now);
    if (checked.documentType !== proposal.documentType) {
      throw new Error("La catégorie de l'alerte a changé ; vérifiez à nouveau la proposition.");
    }
    const document = { ...current, alertType: proposal.documentType,
      expiryDate: proposal.dueDate, expiryDateEvidence: proposal.proof.excerpt,
      expiryDateSource: "user", expiryDateCorrectedManually: false, expiryDateEstimated: Boolean(proposal.estimated),
      alertSourceId: proposal.sourceId };
    document.indexRecord = await createDocumentIndexRecord(document);
    const generated = generateAlertForDoc(document, now);
    if (!generated) throw new Error("L'alerte ne peut pas être créée avec cette copie.");
    const changedDate = previous?.dueDate !== generated.dueDate;
    const alert = { ...previous, ...generated, sourceId: proposal.sourceId,
      sourceAccountRef: getInventoryAccountRef(current), sourceReview: null,
      status: previous?.status || "active", snoozedUntil: previous?.snoozedUntil,
      notificationSentFor: changedDate ? undefined : previous?.notificationSentFor,
      notificationSentAt: changedDate ? undefined : previous?.notificationSentAt };
    if (state.documents.find(entry => entry.id === current.id) !== current) {
      throw new Error("La copie a changé pendant la confirmation ; aucune écriture effectuée.");
    }
    await putConfirmedDocumentAlert(document, alert, current, previous);
    state.documents[state.documents.indexOf(current)] = document;
    const alertIndex = state.alerts.findIndex(entry => entry.id === alert.id);
    if (alertIndex === -1) state.alerts.push(alert);
    else state.alerts[alertIndex] = alert;
    return { document, alert, alreadyConfirmed: false };
  });
}

export async function updateAlert(alert) {
  const index = state.alerts.findIndex(a => a.id === alert.id);
  if (index !== -1) {
    await put('alerts', alert);
    state.alerts[index] = alert;
  }
  return state.alerts;
}

export function deleteAlert(alertId) {
  return serializePhotoMutation(async () => {
    const alert = state.alerts.find(entry => entry.id === alertId);
    if (!alert) throw new Error("Ce rappel n'existe plus.");
    const suppression = alert.source === "document" && alert.docId && normalizeAlertDate(alert.dueDate)
      ? { id: await alertSuppressionId(alert) } : null;
    await removeAlertWithSuppression(alert, suppression);
    state.alerts = state.alerts.filter(entry => entry.id !== alertId);
  });
}

// Responsable d'une alerte : un seul membre, le profil courant par défaut (rien n'est stocké dans ce cas).
// Ce n'est pas un contrôle d'accès : sur un appareil partagé, chacun peut modifier l'attribution.
export function getAlertAssigneeId(alert, memberIds, currentUserId) {
  return alert?.assigneeId && memberIds.includes(alert.assigneeId) ? alert.assigneeId : currentUserId;
}

export function assignAlert(alert, memberId, memberIds, currentUserId) {
  if (memberId !== currentUserId && !memberIds.includes(memberId)) {
    throw new TypeError("Ce membre n'existe plus.");
  }
  const { assigneeId, ...rest } = alert;
  return memberId === currentUserId ? rest : { ...rest, assigneeId: memberId };
}

export async function setAlertAssignee(alertId, memberId) {
  const alert = state.alerts.find(entry => entry.id === alertId);
  if (!alert) throw new Error("Cette alerte n'existe plus.");
  return updateAlert(assignAlert(alert, memberId, state.family.map(member => member.id), state.currentUser.id));
}

export async function updateAlertNotificationPreferences(preferences) {
  const alertNotifications = normalizeAlertNotificationPreferences(preferences);
  state.currentUser.preferences = {
    ...state.currentUser.preferences,
    alertNotifications
  };
  await put('users', state.currentUser);
  return alertNotifications;
}

export function calculateAlertType(dueDate, currentType, documentType) {
  if (!dueDate) return currentType;
  const level = getAlertLevelForDate(dueDate, documentType || "assurance");
  if (level) return level;

  return "muted";
}

export async function updatePrivacyConsent(newPrivacySettings) {
  const user = {
    ...state.currentUser,
    privacy: {
      ...state.currentUser.privacy,
      ...newPrivacySettings,
      lastConsentDate: new Date().toISOString()
    }
  };
  await put('users', user);
  state.currentUser = user;
  return user.privacy;
}

export function getNameInitial(name) {
  return Array.from(name.trim())[0]?.toLocaleUpperCase('fr') || '?';
}

export function updateDisplayName(name) {
  return serializePhotoMutation(async () => {
    const user = { ...state.currentUser, name };
    if (!user.avatar || user.avatar === getNameInitial(state.currentUser.name)) user.avatar = getNameInitial(name);
    await put('users', user);
    state.currentUser = user;
  });
}

export function updateUserProfile({ name, avatar, address, postalCode, city, photoLocationConsent }) {
  return serializePhotoMutation(async () => {
    if (!photoLocationConsent || state.currentUser.privacy?.photoLocationConsent !== true) {
      await updatePhotoLocationConsentUnlocked(photoLocationConsent);
    }
    const user = { ...state.currentUser, name, avatar, address, postalCode, city };
    await put('users', user);
    state.currentUser = user;
    return user;
  });
}

async function updatePhotoLocationConsentUnlocked(enabled) {
  const photoLocationConsent = enabled === true;
  if (photoLocationConsent) {
    await updatePrivacyConsent({ photoLocationConsent: true });
    return true;
  }

  const documentsWithLocation = state.documents.filter(
    document => document.photoMetadata?.location?.status === "available"
      || document.photoFacts?.facts?.some(fact => fact.kind === "location")
  );
  if (!state.currentUser.privacy?.photoLocationConsent && documentsWithLocation.length === 0) return false;

  for (const document of documentsWithLocation) {
    let updatedDocument = clearPhotoLocation(document, "photoLocationConsentRevoked");
    if (Array.isArray(document.photoFacts?.facts)) {
      const locationIds = document.photoFacts.facts
        .filter(fact => fact.kind === "location")
        .map(fact => fact.id);
      if (locationIds.length) {
        updatedDocument = {
          ...updatedDocument,
          photoFacts: removePhotoFactsAndDependents(document.photoFacts, locationIds)
        };
      }
    }
    updatedDocument.indexRecord = await createDocumentIndexRecord(updatedDocument);
    await put('documents', updatedDocument);
    state.documents[state.documents.indexOf(document)] = updatedDocument;
  }
  await updatePrivacyConsent({ photoLocationConsent: false });
  return false;
}

export function updatePhotoLocationConsent(enabled) {
  return serializePhotoMutation(() => updatePhotoLocationConsentUnlocked(enabled));
}

export async function addLog(action, details) {
  const logEntry = {
    id: `log-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
    timestamp: new Date().toISOString(),
    action,
    details
  };
  await put('logs', logEntry);
  return logEntry;
}

/**
 * Cache local du droit d'abonnement (C-02), dans le magasin clé-valeur existant. Il ne contient
 * que le dernier état vérifié auprès de la boutique ; la purge complète des données l'efface et
 * la restauration le reconstruit.
 */
export function createEntitlementStateCache() {
  return createEntitlementCache({
    get: id => get('source_sync', id),
    put: record => put('source_sync', record),
    remove: id => remove('source_sync', id)
  });
}

async function resetStateUnlocked() {
  await purgeDatabase();
  state = createDefaultState();
  return state;
}

export function resetState() {
  return serializePhotoMutation(resetStateUnlocked);
}

/**
 * Définit l'état de mode démo (true/false).
 * Permet d'activer/désactiver l'affichage des éléments "Mode Démo" (badge, message).
 * @param {boolean} mode - true pour activer le mode démo, false pour le désactiver
 */
export function setDemoMode(mode) {
  state.isDemoMode = mode;
  return state.isDemoMode;
}

/**
 * Initialise un foyer de démonstration complet dans l'état local.
 * Utilisé par le bouton "Explorer la démo" (Phase 13.2.a)
 */
export default state;
