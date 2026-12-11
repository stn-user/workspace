/**
 * Contrats des groupes de mémoire familiale (Lot B).
 *
 * Une personne est identifiée par l'ID de son profil Famille ; un groupe nommé ne
 * contient que son ID, un libellé et des IDs de membres. Aucun gabarit, document
 * ou autorisation n'est porté par un groupe.
 */

export const MEMORY_GROUP_STORE = 'family_memory_groups';
export const MEMORY_GROUP_LABEL_MAX_LENGTH = 80;

const GROUP_FIELDS = new Set(['id', 'label', 'memberIds']);

export function createMemoryGroupId() {
  const random = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `group-${random}`;
}

export function normalizeMemoryGroupLabel(label) {
  if (typeof label !== 'string') throw new TypeError('Le libellé du groupe est obligatoire.');
  const normalized = label.trim().replace(/\s+/g, ' ');
  if (!normalized) throw new TypeError('Le libellé du groupe est obligatoire.');
  if (normalized.length > MEMORY_GROUP_LABEL_MAX_LENGTH) {
    throw new TypeError(`Le libellé du groupe ne peut pas dépasser ${MEMORY_GROUP_LABEL_MAX_LENGTH} caractères.`);
  }
  return normalized;
}

/**
 * Valide un groupe et retourne sa forme persistable.
 * Rejette tout ID de membre absent de `validMemberIds` et tout champ inattendu.
 */
export function normalizeMemoryGroup(group, validMemberIds) {
  if (!group || typeof group !== 'object' || Array.isArray(group)) {
    throw new TypeError('Le groupe est invalide.');
  }
  const unknownField = Object.keys(group).find(field => !GROUP_FIELDS.has(field));
  if (unknownField) throw new TypeError(`Champ de groupe non pris en charge : ${unknownField}.`);
  if (typeof group.id !== 'string' || !group.id.trim()) throw new TypeError("L'identifiant du groupe est obligatoire.");
  if (!Array.isArray(group.memberIds)) throw new TypeError('Les membres du groupe doivent former une liste.');

  const known = new Set(validMemberIds);
  const memberIds = [];
  for (const memberId of group.memberIds) {
    if (typeof memberId !== 'string' || !known.has(memberId)) {
      throw new TypeError("Un membre du groupe n'existe pas dans la famille.");
    }
    if (!memberIds.includes(memberId)) memberIds.push(memberId);
  }
  return { id: group.id, label: normalizeMemoryGroupLabel(group.label), memberIds };
}

/** Retire un membre de tous les groupes ; ne retourne que les groupes modifiés. */
export function removeMemberFromMemoryGroups(groups, memberId) {
  return groups
    .filter(group => group.memberIds.includes(memberId))
    .map(group => ({ ...group, memberIds: group.memberIds.filter(id => id !== memberId) }));
}

/** Restaure les groupes stockés : écarte les enregistrements invalides et les membres disparus. */
export function restoreMemoryGroups(storedGroups, validMemberIds) {
  const known = new Set(validMemberIds);
  const groups = [];
  const repaired = [];
  const invalid = [];
  for (const stored of storedGroups) {
    try {
      const memberIds = Array.isArray(stored?.memberIds) ? stored.memberIds.filter(id => known.has(id)) : stored?.memberIds;
      const group = normalizeMemoryGroup({ id: stored?.id, label: stored?.label, memberIds }, validMemberIds);
      groups.push(group);
      if (JSON.stringify(group) !== JSON.stringify({ id: stored.id, label: stored.label, memberIds: stored.memberIds })) {
        repaired.push(group);
      }
    } catch {
      invalid.push(stored?.id ?? null);
    }
  }
  return { groups, repaired, invalid };
}
