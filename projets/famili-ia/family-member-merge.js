/**
 * Fusion de profils Famille (B-02) : fonctions pures, sans accès au stockage.
 *
 * Seuls le nom et la date de naissance peuvent entrer en conflit ; le profil cible
 * conserve son avatar, son rôle, son accès et ses références faciales. L'autorisation
 * faciale de la source n'est jamais reprise (voir `mergedFaceAuthorization`). Le portrait de la
 * cible est conservé ; celui de la source n'est repris que si la cible n'en a pas.
 */

import { normalizePhotoAnnotations } from './photo-annotations.js';
import { createWithdrawnFaceAuthorization, isFaceAuthorizationActive } from './face-profile-references.js';
import { getMemberPortraitDataUrl } from './member-portrait.js';

export const MERGE_CONFLICT_FIELDS = ['name', 'birthDate'];

const comparable = value => String(value ?? '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('fr');
const isBlank = value => value === null || value === undefined || String(value).trim() === '';

export class MemberMergeError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'MemberMergeError';
    this.code = code;
  }
}

function assertMergeable(source, target, currentUserId) {
  if (!source || !target) throw new MemberMergeError('missing-member', "Ce membre n'existe plus.");
  if (source.id === target.id) throw new MemberMergeError('same-member', 'Choisissez deux profils différents.');
  if (source.id === currentUserId) {
    throw new MemberMergeError('current-user', 'Votre propre profil ne peut pas être absorbé par un autre.');
  }
}

/** Liste les champs dont les deux valeurs renseignées diffèrent ; sans effet sur les données. */
export function previewMemberMerge(source, target, { currentUserId = null } = {}) {
  assertMergeable(source, target, currentUserId);
  const conflicts = MERGE_CONFLICT_FIELDS
    .filter(field => !isBlank(source[field]) && !isBlank(target[field]) && comparable(source[field]) !== comparable(target[field]))
    .map(field => ({ field, source: source[field], target: target[field] }));
  return { conflicts };
}

/** Construit le profil fusionné ; un conflit sans résolution `source` ou `target` bloque la fusion. */
export function resolveMemberMerge(source, target, resolutions = {}, options = {}) {
  const { conflicts } = previewMemberMerge(source, target, options);
  const merged = { ...target };
  for (const field of MERGE_CONFLICT_FIELDS) {
    if (isBlank(target[field]) && !isBlank(source[field])) merged[field] = source[field];
  }
  // Le portrait n'entre jamais en conflit : celui de la cible est conservé, celui de la source ne comble qu'une absence.
  if (!getMemberPortraitDataUrl(target)) {
    if (getMemberPortraitDataUrl(source)) merged.portrait = source.portrait;
    else delete merged.portrait;
  }
  for (const { field } of conflicts) {
    const choice = resolutions[field];
    if (choice !== 'source' && choice !== 'target') {
      throw new MemberMergeError('unresolved-conflict', 'Résolvez chaque conflit avant de fusionner.');
    }
    merged[field] = choice === 'source' ? source[field] : target[field];
  }
  return merged;
}

/** Une nouvelle autorisation est exigée : l'autorisation active du profil cible est retirée. */
export function mergedFaceAuthorization(target, now = () => Date.now()) {
  if (!isFaceAuthorizationActive(target)) return target.faceAuthorization;
  return createWithdrawnFaceAuthorization({ previous: target.faceAuthorization, now });
}

/** Remplace la source par la cible dans les annotations ; retourne null si la photo n'y référence pas la source. */
export function remapPhotoAnnotations(annotations, sourceId, targetId, validMemberIds) {
  if (!annotations?.personIds?.includes(sourceId)) return null;
  const normalized = normalizePhotoAnnotations(annotations, validMemberIds);
  const personIds = [...new Set(normalized.personIds.map(id => (id === sourceId ? targetId : id)))];
  return { ...normalized, personIds };
}

export function remapAlertAssignee(alert, sourceId, targetId, currentUserId) {
  if (alert.assigneeId !== sourceId) return null;
  const { assigneeId, ...rest } = alert;
  return targetId === currentUserId ? rest : { ...rest, assigneeId: targetId };
}

export function remapMemoryGroup(group, sourceId, targetId) {
  if (!group.memberIds.includes(sourceId)) return null;
  return { ...group, memberIds: [...new Set(group.memberIds.map(id => (id === sourceId ? targetId : id)))] };
}
