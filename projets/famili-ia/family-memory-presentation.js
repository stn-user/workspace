/**
 * Présentation des résultats de la mémoire familiale : transforme un résultat de
 * `family-memory-service` en textes lisibles (provenance, données utilisées, limites) et en
 * entrées de timeline. Aucune règle de recherche ici : tout vient du service.
 */

import { getPhotoTimelineDateInfo, getTimelineDateLabel } from './photo-timeline.js';
import { describeVaultFailure } from './face-vault-schema.js';

const CLARIFICATION_MESSAGES = Object.freeze({
  'person-required': 'Précisez le membre de la famille concerné.',
  'person-ambiguous': 'Plusieurs personnes correspondent. Précisez le prénom ou vérifiez les profils.',
  'birth-date-required': 'La date de naissance de cette personne manque dans les profils ; renseignez-la pour rechercher par âge.',
  'year-required': "Précisez l'année pour compléter cette période.",
  'invalid-date': "La date indiquée n'est pas valide.",
  'invalid-birth-date': "La date de naissance indiquée n'est pas valide.",
  'age-out-of-range': "L'âge demandé dépasse la plage de dates prise en charge.",
  'place-ambiguous': 'Plusieurs lieux correspondent. Précisez le lieu ou vérifiez les annotations.',
  'invalid-coordinates': 'Les coordonnées doivent former une paire latitude/longitude valide.',
  'event-ambiguous': "Plusieurs événements correspondent. Précisez l'événement ou vérifiez les annotations.",
  'season-ambiguous': 'Précisez une seule saison.',
  'person-combination-ambiguous': "Précisez si vous cherchez les photos où ces personnes sont ensemble (« ensemble ») ou celles de l'une ou l'autre (« ou »).",
  'group-ambiguous': 'Plusieurs groupes correspondent. Précisez le nom du groupe.',
  'invalid-period': 'La période indiquée n\'est pas valide : la date de début doit précéder la date de fin.',
  'year-out-of-range': "L'année indiquée dépasse la plage prise en charge.",
  'single-person-required': "L'âge ou la naissance ne se recherche que pour une seule personne.",
  'event-not-annotated': "Un anniversaire n'est retrouvé que si vous avez annoté l'événement sur la photo. Annotez-le, ou cherchez par date.",
  'period-basis-ambiguous': "Précisez si la période concerne la date de prise de vue ou la date d'import."
});

/** Demande de précision unique, partagée par la Recherche et l'Assistant. */
export function memoryClarificationMessage(reason) {
  return CLARIFICATION_MESSAGES[reason] ?? 'Une précision est nécessaire pour interpréter cette recherche photo.';
}

const LOCK_FEATURES = Object.freeze({
  group: 'un groupe',
  'multi-person': 'plusieurs personnes ensemble',
  'period-range': 'une période',
  'cross-criteria': 'des critères croisés'
});

/** Motif d'un verrouillage de recherche, sans jamais laisser croire que les données sont inaccessibles. */
export function describeMemoryLock(result) {
  const reasons = result.requires?.reasons ?? [];
  const lead = result.requires?.advanced
    ? `La recherche avec ${reasons.map(reason => LOCK_FEATURES[reason]).filter(Boolean).join(', ')} fait partie de l'exploration avancée. L'offre Essentielle permet de chercher par un seul critère : une personne, un lieu, un événement ou une date. `
    : '';
  return `${lead}${result.message || "Cette fonction n'est pas disponible avec votre droit actuel."}`.trim();
}

const personName = (members, id) => members.find(member => member.id === id)?.name ?? 'Personne';

const formatDay = iso => (/^\d{4}-\d{2}-\d{2}$/.test(iso ?? '') ? iso.split('-').reverse().join('/') : null);

/** Provenance d'une identification : libellé, historique (date) et niveau de confiance lorsque pertinent. */
export function describeFaceProvenance(face) {
  const day = formatDay(face?.date);
  const on = day ? ` le ${day}` : '';
  if (face?.source === 'corrected') {
    return { kind: 'corrected', label: 'Corrigée', text: `Corrigée par vous${on} ; cette correction prime sur toute nouvelle analyse` };
  }
  if (face?.source === 'auto') {
    const confidence = face.confidence === 'medium' ? 'moyenne' : 'élevée';
    return {
      kind: 'identified',
      label: 'Identifiée par Famili-IA',
      text: `Identifiée automatiquement par Famili-IA${on} (confiance ${confidence}), non revue par vous ; vous pouvez la corriger`
    };
  }
  return {
    kind: 'identified',
    label: 'Identifiée par Famili-IA',
    text: `Identifiée par Famili-IA, confirmée par vous${on}${face?.confidence === 'medium' ? ' (confiance moyenne)' : ''}`
  };
}

function describePersonLine(match, members) {
  const name = personName(members, match.personId);
  const manual = match.provenance.includes('manual');
  const face = match.provenance.includes('face-match');
  const faceInfo = face ? describeFaceProvenance(match.face) : null;
  let text;
  if (manual && face) text = `${name} — annotation manuelle (Saisie par vous) ; ${faceInfo.text.charAt(0).toLowerCase()}${faceInfo.text.slice(1)}`;
  else if (manual) text = `${name} — annotation manuelle de cette photo`;
  else text = `${name} — ${faceInfo.text} ; aucune annotation manuelle de cette personne sur cette photo`;
  return {
    kind: 'person',
    text,
    provenance: match.provenance,
    provenanceKind: manual ? 'entered' : faceInfo.kind,
    provenanceLabel: manual ? 'Saisie par vous' : faceInfo.label,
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
  if (has(match => match.provenance.includes('face-match'))) used.push('identifications de personnes par Famili-IA (automatiques, confirmées ou corrigées)');
  const faceState = {
    enabled: `Identifications de personnes lues : ${coverage.withFaceMatch} photo${coverage.withFaceMatch === 1 ? '' : 's'} concernée${coverage.withFaceMatch === 1 ? '' : 's'}.`,
    error: `Identifications de personnes illisibles (${describeVaultFailure(coverage.faceMatchCode).replace(/\.$/, '')}) : seules les annotations manuelles ont été utilisées.`,
    unavailable: 'Identifications de personnes non utilisées (fonction désactivée ou indisponible).',
    unused: ''
  }[coverage.faceMatch] ?? '';
  const total = result.totalMatches ?? result.results.length;
  return {
    summary: `${total} photo${total === 1 ? '' : 's'} trouvée${total === 1 ? '' : 's'} sur ${coverage.photosTotal} photo${coverage.photosTotal === 1 ? '' : 's'} indexée${coverage.photosTotal === 1 ? '' : 's'} dans Famili-IA.`,
    indexedNote: `Photos indexées dans Famili-IA : ${coverage.photosTotal}.`,
    usedData: used,
    faceNote: faceState,
    faceOnlyNote: faceOnlyCount
      ? `${faceOnlyCount} photo${faceOnlyCount === 1 ? '' : 's'} trouvée${faceOnlyCount === 1 ? '' : 's'} uniquement grâce à une identification de Famili-IA : aucune annotation manuelle de cette personne.`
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
