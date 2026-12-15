/**
 * Service de mémoire familiale : retrouver des souvenirs (photos) à partir d'une personne,
 * de plusieurs personnes, d'un groupe, d'un événement, d'un lieu saisi ou d'une période.
 *
 * Responsabilités : lecture seule, locale et déterministe. Aucun modèle IA, aucun réseau,
 * aucune écriture, aucune dépendance au moteur facial. Même requête structurée → mêmes
 * résultats quel que soit l'appelant (Recherche, Assistant enrichi, parcours futurs).
 *
 * Sources lues par ports injectés :
 * - getPhotos()            : photos de l'inventaire, avec annotations manuelles et faits datés ;
 * - getMembers()           : profils Famille (identité stable des personnes) ;
 * - getGroups()            : groupes nommés { id, label, memberIds } ;
 * - getFaceAssociations()  : (facultatif) associations face-match confirmées ; enrichissement
 *                            seulement : absent, désactivé ou en erreur, la recherche reste
 *                            exacte sur les annotations manuelles ;
 * - getEventCatalog(), getPlaceCatalog() : (facultatifs) synonymes d'événements et lieux connus,
 *                            par défaut déduits des annotations des photos.
 *
 * Chaque résultat conserve la provenance de chaque critère (`manual`, `metadata`,
 * `face-match`). Aucun score, vecteur, gabarit ni empreinte n'est exposé.
 */

import { isFaceAuthorizationActive } from './face-profile-references.js';
import { describeVaultFailure } from './face-vault-schema.js';
import { isPhotoDocument } from './photo-annotations.js';
import { interpretMomentsLifeQuery } from './moments-life-query.js';
import { remainingQueryTerms } from './unified-index-query.js';
import {
  comparePhotos,
  getCaptureDate,
  getCaptureDateEvidence,
  getEventTags,
  getImportedDate,
  getPersonIds,
  getPhotoCatalog,
  getUserPlace,
  normalizeText
} from './moments-life-search.js';

export const MEMORY_PROVENANCE = Object.freeze({
  MANUAL: 'manual',
  METADATA: 'metadata',
  FACE_MATCH: 'face-match'
});

export const MEMORY_INVALID_REASONS = Object.freeze([
  'no-criteria', 'unknown-person', 'unknown-group', 'invalid-query'
]);

export class FamilyMemoryError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'FamilyMemoryError';
    this.code = code;
  }
}

/**
 * Classe une requête structurée selon la frontière du catalogue : un seul critère (une personne,
 * un lieu, un événement ou une date) relève de la recherche de souvenirs Essentielle ; plusieurs
 * personnes, un groupe, une période ou des critères croisés relèvent de l'exploration avancée.
 */
export function classifyMemoryQuery(query) {
  const personCount = Array.isArray(query?.personIds) ? new Set(query.personIds).size : 0;
  const hasGroup = query?.groupId !== undefined;
  const reasons = [];
  if (hasGroup) reasons.push('group');
  if (personCount > 1) reasons.push('multi-person');
  const period = query?.period;
  if (period && (period.from !== undefined || period.toExclusive !== undefined)) reasons.push('period-range');
  const criteria = [
    personCount > 0 || hasGroup ? 'person' : null,
    query?.eventTag !== undefined ? 'event' : null,
    query?.placeLabel !== undefined ? 'place' : null,
    period ? 'period' : null
  ].filter(Boolean);
  if (criteria.length > 1) reasons.push('cross-criteria');
  const advanced = reasons.length > 0;
  return { advanced, reasons, capabilityId: advanced ? 'family-exploration-search' : 'memory-search-criteria' };
}

const isNonEmptyString = value => typeof value === 'string' && value.trim() !== '';
// Origine d'une identification de personne : saisie par l'utilisateur, identifiée par Famili-IA, ou corrigée.
export const MEMORY_ORIGINS = Object.freeze(['manual', 'identified', 'corrected']);

function matchesOrigin(entry, origin) {
  if (origin === undefined) return true;
  if (origin === 'manual') return entry.provenance.includes(MEMORY_PROVENANCE.MANUAL);
  if (origin === 'corrected') return entry.face?.source === 'corrected';
  return entry.provenance.includes(MEMORY_PROVENANCE.FACE_MATCH) && entry.face?.source !== 'corrected';
}
// Mots de liaison du langage naturel familial, sans valeur de recherche propre.
const MEMORY_CONNECTIVES = ['ou', 'et', 'entre', 'depuis', 'apres', 'avant', 'jusqu', 'moins', 'ensemble', 'tous', 'toutes', 'deux', 'trois', 'quatre', 'cinq', 'groupe'];
const CONFIDENCE_LABELS = { high: 'Élevé', medium: 'Modéré', low: 'À vérifier' };

function stripHashPrefix(value) {
  return typeof value === 'string' ? value.replace(/^sha256:/, '').toLowerCase() : '';
}

function normalizePeriod(period) {
  if (period === undefined || period === null) return null;
  if (typeof period !== 'object' || Array.isArray(period)) throw new TypeError('La période est invalide.');
  const basis = period.basis ?? 'capture';
  if (!['capture', 'import'].includes(basis)) throw new TypeError('La base de la période est invalide.');
  const normalized = { basis };
  if (period.year !== undefined) {
    if (!Number.isInteger(period.year) || period.year < 1 || period.year > 9999) {
      throw new TypeError("L'année est invalide.");
    }
    normalized.year = period.year;
  }
  for (const field of ['date', 'from', 'toExclusive']) {
    if (period[field] === undefined) continue;
    if (typeof period[field] !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(period[field])) {
      throw new TypeError(`La date « ${field} » est invalide.`);
    }
    normalized[field] = period[field];
  }
  if (Object.keys(normalized).length === 1) throw new TypeError('La période est vide.');
  return normalized;
}

function matchesPeriod(photo, period) {
  const date = period.basis === 'import' ? getImportedDate(photo) : getCaptureDate(photo);
  if (!date) return false;
  if (period.year !== undefined && date.slice(0, 4) !== String(period.year).padStart(4, '0')) return false;
  if (period.date !== undefined && date !== period.date) return false;
  if (period.from !== undefined && date < period.from) return false;
  if (period.toExclusive !== undefined && date >= period.toExclusive) return false;
  return true;
}

function assessConfidence(photo, query, usedFaceOnly) {
  let level = 'high';
  const reasons = [];
  const lower = next => {
    if (next === 'low' || (next === 'medium' && level === 'high')) level = next;
  };

  const usesAnnotations = query.personIds.length > 0 || query.eventTag !== undefined || query.placeLabel !== undefined;
  if (usesAnnotations && photo.photoAnnotations && photo.photoAnnotations.source !== 'user' && !usedFaceOnly) {
    lower('low');
    reasons.push("La provenance des annotations manuelles n'est pas confirmée.");
  }
  if (usedFaceOnly) {
    lower('medium');
    reasons.push("Une personne provient d'une association faciale confirmée, hors annotations manuelles.");
  }
  if (query.period?.basis === 'capture') {
    const evidence = getCaptureDateEvidence(photo);
    const source = evidence.source;
    if (evidence.conflictingFactIds.length) {
      lower('medium');
      reasons.push('Des dates de prise de vue contradictoires restent à vérifier.');
    }
    if (source === 'user') {
      reasons.push('La date de prise de vue a été corrigée manuellement.');
    } else if (['exif', 'provider'].includes(source)) {
      if (Number.isInteger(evidence.value?.offsetMinutes)) {
        reasons.push('La date de prise de vue vient des métadonnées avec un fuseau connu.');
      } else {
        lower('medium');
        reasons.push('La date de prise de vue vient des métadonnées, mais son fuseau est inconnu.');
      }
    } else if (source !== null) {
      lower('medium');
      reasons.push('La date de prise de vue provient de données anciennes, estimées ou à vérifier.');
    } else {
      lower('low');
      reasons.push('La provenance de la date de prise de vue est inconnue.');
    }
  }
  return { level, label: CONFIDENCE_LABELS[level], reasons };
}

export function createFamilyMemoryService({
  getPhotos,
  getMembers,
  getGroups = () => [],
  getFaceAssociations = null,
  getEventCatalog = null,
  getPlaceCatalog = null,
  getAccess = null
} = {}) {
  if (typeof getPhotos !== 'function' || typeof getMembers !== 'function' || typeof getGroups !== 'function') {
    throw new TypeError('Le service de mémoire familiale exige les ports photos, membres et groupes.');
  }
  if (getFaceAssociations !== null && typeof getFaceAssociations !== 'function') {
    throw new TypeError("Le port des associations faciales doit être une fonction.");
  }
  for (const port of [getEventCatalog, getPlaceCatalog, getAccess]) {
    if (port !== null && typeof port !== 'function') throw new TypeError('Les ports facultatifs doivent être des fonctions.');
  }

  function readSources() {
    const members = getMembers().filter(member => member && isNonEmptyString(member.id));
    const groups = getGroups().filter(group => group && isNonEmptyString(group.id) && Array.isArray(group.memberIds));
    const photos = getPhotos().filter(photo => photo && isNonEmptyString(photo.id) && isPhotoDocument(photo));
    return { members, groups, photos };
  }

  /** Associations faciales utilisables : profil existant et autorisation active, photo connue. */
  async function readFaceLinks(photos, members) {
    if (!getFaceAssociations) return { status: 'unavailable', links: new Map() };
    let records;
    try {
      records = await getFaceAssociations();
    } catch (error) {
      // Seul le code de la panne est conservé, jamais son détail technique.
      return { status: 'error', code: typeof error?.code === 'string' ? error.code : null, links: new Map() };
    }
    const photoByHash = new Map();
    for (const photo of photos) {
      const hash = stripHashPrefix(photo.sourceContentHash);
      if (hash) photoByHash.set(hash, photo.id);
    }
    const activeProfiles = new Set(members.filter(isFaceAuthorizationActive).map(member => member.id));
    // Provenance retenue par personne et par photo : corrigée > confirmée > automatique.
    const rank = { corrected: 3, confirmed: 2, auto: 1 };
    const links = new Map();
    for (const record of Array.isArray(records) ? records : []) {
      const photoId = photoByHash.get(stripHashPrefix(record?.documentId));
      if (!photoId || !activeProfiles.has(record?.profileId)) continue;
      if (!links.has(photoId)) links.set(photoId, new Map());
      const source = rank[record.source] ? record.source : 'confirmed';
      const known = links.get(photoId).get(record.profileId);
      if (known && rank[known.source] >= rank[source]) continue;
      links.get(photoId).set(record.profileId, {
        source,
        confidence: record.confidence === 'high' || record.confidence === 'medium' ? record.confidence : null,
        date: typeof record.createdAt === 'string' ? record.createdAt.slice(0, 10) : null
      });
    }
    return { status: 'enabled', links };
  }

  function validate(rawQuery, { members, groups }) {
    if (!rawQuery || typeof rawQuery !== 'object' || Array.isArray(rawQuery)) {
      return { invalid: 'invalid-query' };
    }
    let period;
    try {
      period = normalizePeriod(rawQuery.period);
    } catch {
      return { invalid: 'invalid-query' };
    }
    const requestedIds = rawQuery.personIds ?? [];
    if (!Array.isArray(requestedIds) || requestedIds.some(id => typeof id !== 'string')) {
      return { invalid: 'invalid-query' };
    }
    const personMatch = rawQuery.personMatch ?? 'all';
    if (!['all', 'any'].includes(personMatch)) return { invalid: 'invalid-query' };

    const memberById = new Map(members.map(member => [member.id, member]));
    const origin = rawQuery.origin;
    if (origin !== undefined && !MEMORY_ORIGINS.includes(origin)) return { invalid: 'invalid-query' };
    const personIds = [...new Set(requestedIds)];
    if (personIds.some(id => !memberById.has(id))) return { invalid: 'unknown-person' };
    // Une origine sans personne désigne « n'importe quelle personne » avec cette origine.
    const originOnly = origin !== undefined && personIds.length === 0 && rawQuery.groupId === undefined;
    if (originOnly) personIds.push(...memberById.keys());

    let group = null;
    if (rawQuery.groupId !== undefined) {
      group = groups.find(entry => entry.id === rawQuery.groupId) ?? null;
      if (!group) return { invalid: 'unknown-group' };
      for (const id of group.memberIds) if (memberById.has(id) && !personIds.includes(id)) personIds.push(id);
      if (group.memberIds.length === 0 || !group.memberIds.some(id => memberById.has(id))) {
        return { invalid: 'unknown-group' };
      }
    }
    const eventTag = isNonEmptyString(rawQuery.eventTag) ? rawQuery.eventTag : undefined;
    const placeLabel = isNonEmptyString(rawQuery.placeLabel) ? rawQuery.placeLabel : undefined;
    if (rawQuery.eventTag !== undefined && eventTag === undefined) return { invalid: 'invalid-query' };
    if (rawQuery.placeLabel !== undefined && placeLabel === undefined) return { invalid: 'invalid-query' };

    const personBirth = rawQuery.personBirth;
    if (personBirth !== undefined && (typeof personBirth !== 'object' || personBirth === null)) {
      return { invalid: 'invalid-query' };
    }
    let limit = rawQuery.limit;
    if (limit !== undefined && (!Number.isInteger(limit) || limit < 1)) return { invalid: 'invalid-query' };

    if (!personIds.length && !eventTag && !placeLabel && !period) return { invalid: 'no-criteria' };
    return {
      query: { personIds, personMatch: originOnly ? 'any' : personMatch, group, eventTag, placeLabel, period, personBirth, limit, origin },
      memberById
    };
  }

  function matchesBirth(query, memberById) {
    if (!query.personBirth) return true;
    const member = memberById.get(query.personIds[0]);
    const birthDate = typeof member?.birthDate === 'string' ? member.birthDate : null;
    if (query.personBirth.year !== undefined && birthDate?.slice(0, 4) !== String(query.personBirth.year)) return false;
    if (query.personBirth.date !== undefined && birthDate !== query.personBirth.date) return false;
    return true;
  }

  function personProvenance(photo, personId, faceLinks) {
    const provenance = [];
    if (getPersonIds(photo).includes(personId)) provenance.push(MEMORY_PROVENANCE.MANUAL);
    if (faceLinks.get(photo.id)?.has(personId)) provenance.push(MEMORY_PROVENANCE.FACE_MATCH);
    return provenance;
  }

  function buildCoverage(photos, faceState) {
    const count = predicate => photos.filter(predicate).length;
    return {
      photosTotal: photos.length,
      withPeople: count(photo => getPersonIds(photo).length > 0),
      withEvent: count(photo => getEventTags(photo).length > 0),
      withPlace: count(photo => getUserPlace(photo) !== null),
      withCaptureDate: count(photo => getCaptureDate(photo) !== null),
      withImportDate: count(photo => getImportedDate(photo) !== null),
      faceMatch: faceState.status,
      faceMatchCode: faceState.code ?? null,
      withFaceMatch: faceState.links.size
    };
  }

  function buildLimits(query, coverage) {
    const notes = [];
    const missing = (label, present) => {
      const gap = coverage.photosTotal - present;
      if (gap > 0) notes.push(`${gap} photo${gap > 1 ? 's' : ''} sur ${coverage.photosTotal} ${gap > 1 ? "n'ont" : "n'a"} ${label} : ${gap > 1 ? 'elles ne peuvent' : 'elle ne peut'} pas apparaître pour ce critère.`);
    };
    if (query.personIds.length) missing('aucune personne annotée', coverage.withPeople);
    if (query.eventTag !== undefined) missing('aucun événement annoté', coverage.withEvent);
    if (query.placeLabel !== undefined) missing('aucun lieu saisi', coverage.withPlace);
    if (query.period?.basis === 'capture') missing('aucune date de prise de vue exploitable', coverage.withCaptureDate);
    if (query.period?.basis === 'import') missing("aucune date d'import", coverage.withImportDate);
    if (coverage.faceMatch === 'error') {
      notes.push(`Les associations faciales n'ont pas pu être lues (${describeVaultFailure(coverage.faceMatchCode).replace(/\.$/, '')}) : seuls les critères manuels sont utilisés.`);
    }
    return notes;
  }

  /** Recherche structurée : point d'entrée commun à tous les appelants. */
  async function search(rawQuery) {
    const sources = readSources();
    const checked = validate(rawQuery, sources);
    if (checked.invalid) {
      return { status: 'invalid', reason: checked.invalid, results: [], coverage: null, limits: [] };
    }
    const { query, memberById } = checked;
    // Droits : appliqués ici, point unique de passage, pour tous les appelants. Aucune donnée n'est lue
    // avant l'accord ; un refus ne supprime ni ne masque rien et ne touche pas aux autres fonctions.
    const requires = classifyMemoryQuery(rawQuery);
    const access = getAccess ? getAccess(requires.capabilityId) : null;
    if (access && access.status !== 'granted') {
      return {
        status: 'locked', reason: access.reason ?? access.status, message: access.message ?? '',
        capabilityId: requires.capabilityId, requires, results: [], coverage: null, limits: []
      };
    }
    const faceState = query.personIds.length
      ? await readFaceLinks(sources.photos, sources.members)
      : { status: getFaceAssociations ? 'unused' : 'unavailable', links: new Map() };

    const results = [];
    for (const photo of sources.photos) {
      const matches = [];
      let faceOnly = false;

      if (query.personIds.length) {
        const perPerson = query.personIds.map(personId => ({
          personId,
          provenance: personProvenance(photo, personId, faceState.links),
          face: faceState.links.get(photo.id)?.get(personId) ?? null
        }));
        const present = perPerson.filter(entry => entry.provenance.length > 0 && matchesOrigin(entry, query.origin));
        const accepted = query.personMatch === 'all' ? present.length === perPerson.length : present.length > 0;
        if (!accepted) continue;
        if (!matchesBirth(query, memberById)) continue;
        for (const entry of present) {
          matches.push({
            criterion: 'person',
            personId: entry.personId,
            provenance: entry.provenance,
            ...(entry.face ? { face: { ...entry.face } } : {})
          });
        }
        faceOnly = present.some(entry => !entry.provenance.includes(MEMORY_PROVENANCE.MANUAL));
        if (query.group) matches.push({ criterion: 'group', groupId: query.group.id, provenance: [MEMORY_PROVENANCE.MANUAL] });
      }
      if (query.eventTag !== undefined) {
        const tag = getEventTags(photo).find(entry => normalizeText(entry) === normalizeText(query.eventTag));
        if (tag === undefined) continue;
        matches.push({ criterion: 'event', value: tag, provenance: [MEMORY_PROVENANCE.MANUAL] });
      }
      if (query.placeLabel !== undefined) {
        const place = getUserPlace(photo);
        if (place === null || normalizeText(place) !== normalizeText(query.placeLabel)) continue;
        matches.push({ criterion: 'place', value: place, provenance: [MEMORY_PROVENANCE.MANUAL] });
      }
      if (query.period) {
        if (!matchesPeriod(photo, query.period)) continue;
        const evidence = query.period.basis === 'capture' ? getCaptureDateEvidence(photo) : null;
        matches.push({
          criterion: 'period',
          basis: query.period.basis,
          value: query.period.basis === 'capture' ? getCaptureDate(photo) : getImportedDate(photo),
          provenance: [evidence?.source === 'user' ? MEMORY_PROVENANCE.MANUAL : MEMORY_PROVENANCE.METADATA]
        });
      }
      results.push({ photo, matches, confidence: assessConfidence(photo, query, faceOnly) });
    }

    results.sort((first, second) => comparePhotos(first.photo, second.photo));
    const limited = query.limit ? results.slice(0, query.limit) : results;
    const coverage = buildCoverage(sources.photos, faceState);
    return {
      status: limited.length === 0 ? 'not-found' : 'results',
      reason: null,
      resolved: {
        persons: query.personIds.map(id => ({ id, name: memberById.get(id).name ?? memberById.get(id).displayName ?? '' })),
        personMatch: query.personMatch,
        origin: query.origin ?? null,
        group: query.group ? { id: query.group.id, label: query.group.label, memberIds: [...query.group.memberIds] } : null
      },
      results: limited.map((entry, index) => ({
        photoId: entry.photo.id,
        photo: entry.photo,
        rank: index + 1,
        matches: entry.matches,
        confidence: entry.confidence
      })),
      totalMatches: results.length,
      coverage,
      limits: buildLimits(query, coverage)
    };
  }

  /**
   * Traduit les filtres interprétés en requête structurée : unique point de passage du langage
   * naturel vers `search`. L'interpréteur ne contient aucune logique de recherche.
   */
  function toMemoryQuery(filters) {
    const query = {};
    const ids = [...(filters.personIds ?? []), ...(filters.personId ? [filters.personId] : [])];
    if (ids.length) query.personIds = ids;
    if (filters.personMatch !== undefined) query.personMatch = filters.personMatch;
    if (filters.groupId !== undefined) query.groupId = filters.groupId;
    if (filters.eventTag !== undefined) query.eventTag = filters.eventTag;
    if (filters.placeLabel !== undefined) query.placeLabel = filters.placeLabel;

    const capture = {};
    const imported = {};
    const copy = (target, mapping) => {
      for (const [key, field] of Object.entries(mapping)) if (filters[key] !== undefined) target[field] = filters[key];
    };
    copy(capture, { captureYear: 'year', captureLocalDate: 'date', captureDateStart: 'from', captureDateEndExclusive: 'toExclusive' });
    copy(imported, { importYear: 'year', importLocalDate: 'date', importDateStart: 'from', importDateEndExclusive: 'toExclusive' });
    if (Object.keys(capture).length && Object.keys(imported).length) {
      // Deux bases de date dans une même question : demander une précision plutôt que d'en ignorer une.
      return { ambiguousPeriod: true };
    }
    if (Object.keys(capture).length) query.period = { basis: 'capture', ...capture };
    if (Object.keys(imported).length) query.period = { basis: 'import', ...imported };
    if (filters.memberBirthYear !== undefined || filters.memberBirthDate !== undefined) {
      query.personBirth = {
        ...(filters.memberBirthYear !== undefined ? { year: filters.memberBirthYear } : {}),
        ...(filters.memberBirthDate !== undefined ? { date: filters.memberBirthDate } : {})
      };
    }
    return query;
  }

  /**
   * Empreinte courte des sources lues (annotations, dates, profils, groupes) : change dès qu'une
   * correction peut modifier un résultat. Sert à signaler une réponse périmée, sans rien exposer.
   */
  function revision() {
    const { members, groups, photos } = readSources();
    const text = JSON.stringify([
      photos.map(photo => [photo.id, photo.photoAnnotations ?? null, photo.photoMetadata?.captureDate ?? null,
        photo.photoFacts ?? null, photo.importedAt ?? null, photo.sourceContentHash ?? null]),
      members.map(member => [member.id, member.name ?? null, member.birthDate ?? null, member.faceAuthorization?.status ?? null]),
      groups
    ]);
    let hash = 5381;
    for (let index = 0; index < text.length; index += 1) hash = ((hash * 33) ^ text.charCodeAt(index)) >>> 0;
    return `memory-${hash.toString(16)}-${photos.length}`;
  }

  /**
   * Interprétation seule (synchrone, sans recherche) : produit la requête structurée ou une
   * demande de précision, plus les termes de la question que l'interprétation n'a pas utilisés.
   * Un appelant ne doit déléguer au service que les questions entièrement interprétées.
   */
  function interpret(text) {
    const { members, groups, photos } = readSources();
    const catalog = getPhotoCatalog(photos);
    const interpretation = interpretMomentsLifeQuery(text, {
      members: members.map(member => ({ ...member, displayName: member.displayName ?? member.name ?? '' })),
      groups,
      extended: true,
      places: getPlaceCatalog ? getPlaceCatalog() : catalog.places,
      events: getEventCatalog ? getEventCatalog() : catalog.events
    });
    const remainingTerms = typeof text === 'string'
      ? remainingQueryTerms(text, interpretation.explanations, MEMORY_CONNECTIVES)
      : '';
    if (interpretation.status === 'clarification') {
      return {
        status: 'clarification',
        clarificationReason: interpretation.clarificationReason,
        explanations: interpretation.explanations,
        remainingTerms
      };
    }
    const query = toMemoryQuery(interpretation.filters);
    if (query.ambiguousPeriod) {
      return { status: 'clarification', clarificationReason: 'period-basis-ambiguous', explanations: interpretation.explanations, remainingTerms };
    }
    return {
      status: 'ready', query, requires: classifyMemoryQuery(query),
      explanations: interpretation.explanations, interpretedFilters: interpretation.filters, remainingTerms
    };
  }

  /** Question en langage naturel : `interpret` puis `search`, comme tout autre appelant. */
  async function searchText(text) {
    const plan = interpret(text);
    if (plan.status === 'clarification') {
      return {
        status: 'clarification',
        clarificationReason: plan.clarificationReason,
        explanations: plan.explanations,
        results: [],
        coverage: null,
        limits: []
      };
    }
    const result = await search(plan.query);
    return { ...result, explanations: plan.explanations, interpretedFilters: plan.interpretedFilters, query: plan.query };
  }

  return { search, searchText, interpret, revision };
}
