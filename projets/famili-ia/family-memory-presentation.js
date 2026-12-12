/**
 * Présentation des résultats de la mémoire familiale : transforme un résultat de
 * `family-memory-service` en textes lisibles (provenance, données utilisées, limites) et en
 * entrées de timeline. Aucune règle de recherche ici : tout vient du service.
 */

import { getPhotoTimelineDateInfo, getTimelineDateLabel } from './photo-timeline.js';

const personName = (members, id) => members.find(member => member.id === id)?.name ?? 'Personne';

function describePersonLine(match, members) {
  const name = personName(members, match.personId);
  const manual = match.provenance.includes('manual');
  const face = match.provenance.includes('face-match');
  let text;
  if (manual && face) text = `${name} — annotation manuelle, confirmée aussi par une association faciale`;
  else if (manual) text = `${name} — annotation manuelle de cette photo`;
  else text = `${name} — enrichissement : association faciale confirmée par vous, sans annotation manuelle de cette personne`;
  return {
    kind: 'person',
    text,
    provenance: match.provenance,
    faceOnly: !manual && face,
    action: { type: 'person', id: match.personId, label: name, query: `Photos de ${name}` }
  };
}

function describePeriodLine(match, photo) {
  const info = getPhotoTimelineDateInfo(photo);
  if (match.basis === 'import') {
    return { kind: 'period', text: `Importée dans Famili-IA le ${match.value} — date d'import`, provenance: match.provenance, faceOnly: false, action: null };
  }
  const corrected = match.provenance.includes('manual');
  const label = getTimelineDateLabel(info);
  return {
    kind: 'period',
    text: `${label}${corrected ? (label.includes('corrigée manuellement') ? '' : ' — corrigée manuellement') : ' — métadonnée de la photo'}`,
    provenance: match.provenance,
    faceOnly: false,
    action: null
  };
}

/** Explique un résultat : une ligne par critère, avec sa provenance et son éventuelle action de navigation. */
export function describeMemoryResult(entry, { members = [], groups = [], personMatch = 'all' } = {}) {
  const lines = entry.matches.map(match => {
    if (match.criterion === 'person') return describePersonLine(match, members);
    if (match.criterion === 'group') {
      const group = groups.find(item => item.id === match.groupId);
      const label = group?.label ?? 'Groupe';
      return {
        kind: 'group',
        text: `Groupe « ${label} » — ${personMatch === 'any' ? 'au moins un membre est présent' : 'tous les membres sont présents'}`,
        provenance: match.provenance,
        faceOnly: false,
        action: { type: 'group', id: match.groupId, label, query: `Photos ${label}` }
      };
    }
    if (match.criterion === 'event') {
      return {
        kind: 'event', text: `Événement « ${match.value} » — saisi manuellement`, provenance: match.provenance, faceOnly: false,
        action: { type: 'event', id: match.value, label: match.value, query: `Photos ${match.value}` }
      };
    }
    if (match.criterion === 'place') {
      return { kind: 'place', text: `Lieu « ${match.value} » — saisi manuellement`, provenance: match.provenance, faceOnly: false, action: null };
    }
    return describePeriodLine(match, entry.photo);
  });
  return {
    photoId: entry.photoId,
    lines,
    faceOnly: lines.some(line => line.faceOnly),
    confidence: entry.confidence
  };
}

/** Données réellement utilisées et limites de couverture, en phrases. */
export function describeMemoryCoverage(result) {
  const coverage = result.coverage;
  if (!coverage) return { summary: '', usedData: [], limits: [] };
  const faceOnlyCount = result.results.filter(entry => entry.matches.some(match =>
    match.criterion === 'person' && !match.provenance.includes('manual') && match.provenance.includes('face-match'))).length;
  const used = [];
  const has = predicate => result.results.some(entry => entry.matches.some(predicate));
  if (has(match => match.provenance.includes('manual'))) used.push('annotations manuelles (personnes, événements, lieux, dates corrigées)');
  if (has(match => match.provenance.includes('metadata'))) used.push('dates des métadonnées des photos');
  if (has(match => match.provenance.includes('face-match'))) used.push('associations faciales confirmées (enrichissement)');
  const faceState = {
    enabled: `Associations faciales lues : ${coverage.withFaceMatch} photo${coverage.withFaceMatch === 1 ? '' : 's'} concernée${coverage.withFaceMatch === 1 ? '' : 's'}.`,
    error: "Associations faciales illisibles : seules les annotations manuelles ont été utilisées.",
    unavailable: 'Associations faciales non utilisées (fonction désactivée ou indisponible).',
    unused: ''
  }[coverage.faceMatch] ?? '';
  const total = result.totalMatches ?? result.results.length;
  return {
    summary: `${total} photo${total === 1 ? '' : 's'} trouvée${total === 1 ? '' : 's'} sur ${coverage.photosTotal} photo${coverage.photosTotal === 1 ? '' : 's'} indexée${coverage.photosTotal === 1 ? '' : 's'} dans Famili-IA.`,
    usedData: used,
    faceNote: faceState,
    faceOnlyNote: faceOnlyCount
      ? `${faceOnlyCount} photo${faceOnlyCount === 1 ? '' : 's'} trouvée${faceOnlyCount === 1 ? '' : 's'} uniquement grâce à une association faciale : aucune annotation manuelle de cette personne.`
      : '',
    limits: result.limits
  };
}

/** Entrées compatibles avec `groupPhotosForTimeline` et le rendu des cartes photo. */
export function toTimelineItems(result, { members = [], groups = [], explanations = [], sourceLabelFor = () => '', lastCheckFor = () => null } = {}) {
  const personMatch = result.resolved?.personMatch ?? 'all';
  return result.results.map(entry => ({
    photo: entry.photo,
    rank: entry.rank,
    reasons: explanations,
    sourceLabel: sourceLabelFor(entry.photo),
    lastCheck: lastCheckFor(entry.photo),
    confidence: entry.confidence,
    memory: describeMemoryResult(entry, { members, groups, personMatch })
  }));
}
