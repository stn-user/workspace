/**
 * Adaptateur `memory.answer()` de l'Assistant enrichi (D-01) et planification partagée.
 *
 * L'Assistant et la Recherche décident et exécutent une question mémoire de la même façon :
 * `planMemoryQuestion` (éligibilité) puis `family-memory-service` (`interpret`, `search`), et les
 * mêmes fonctions de présentation (provenance, données utilisées, limites). Cet adaptateur ne
 * contient aucune règle de recherche : il met le résultat du service en réponse d'Assistant.
 *
 * Garanties : lecture seule ; aucune photo, annotation ni association n'est transmise à un modèle ;
 * le contenu des photos n'est jamais décrit (seulement personnes, groupe, événement, lieu, date et
 * provenance) ; une association faciale seule est signalée comme enrichissement.
 */

import { hasPhotoIntent } from './unified-index-query.js';
import {
  describeMemoryCoverage,
  describeMemoryLock,
  describeMemoryResult,
  memoryClarificationMessage
} from './family-memory-presentation.js';
import { getPhotoTimelineDateInfo, getTimelineDateLabel } from './photo-timeline.js';

export const MEMORY_ANSWER_MAX_SHOWN = 5;

/**
 * Plan d'exécution d'une question, ou null si elle ne relève pas de la mémoire familiale
 * (parcours documentaire). Même règle pour la Recherche et l'Assistant.
 */
export function planMemoryQuestion(question, { memory, getLegacyRequest }) {
  if (!hasPhotoIntent(question)) return null;
  const legacy = getLegacyRequest(question);
  if (legacy.kind === 'photo' && (legacy.filters?.coordinates || legacy.sourceIntent)) return null;
  if (legacy.kind === 'clarification' && legacy.clarificationReason === 'invalid-coordinates') return null;
  const plan = memory.interpret(question);
  if (plan.status === 'clarification') return plan.clarificationReason === 'unsupported-query' ? null : plan;
  return plan.remainingTerms ? null : plan;
}

const PROVENANCE_LABELS = Object.freeze({
  manual: 'Saisie par vous',
  metadata: 'Métadonnée de la photo',
  'face-match': 'Identifiée par Famili-IA'
});

const plural = (count, one, many) => (count === 1 ? one : many);

function provenanceLabel(line) {
  if (line.provenanceKind === 'corrected' && !line.provenance.includes('manual')) return line.provenanceLabel;
  return line.provenance.map(entry => PROVENANCE_LABELS[entry]).filter(Boolean).join(' + ') || 'Saisie par vous';
}

export function createFamilyMemoryAnswerPort({
  memory,
  getMembers,
  getGroups = () => [],
  getLegacyRequest,
  getCorpusRevision = () => 0,
  getAccess = null,
  describeSource = () => ({ sourceId: 'local', accountRef: null }),
  maxShown = MEMORY_ANSWER_MAX_SHOWN
} = {}) {
  if (typeof memory?.interpret !== 'function' || typeof memory?.search !== 'function'
    || typeof memory?.revision !== 'function' || typeof getMembers !== 'function'
    || typeof getLegacyRequest !== 'function') {
    throw new TypeError("L'adaptateur mémoire exige le service de mémoire familiale, les profils et l'interprétation de requête.");
  }
  if (getAccess !== null && typeof getAccess !== 'function') {
    throw new TypeError("Le contrôle d'accès de l'adaptateur mémoire doit être une fonction.");
  }

  const context = revision => ({
    kind: 'memory', status: 'ready', matches: [], scope: { corpusRevision: getCorpusRevision(), memoryRevision: revision }
  });

  // Réponse verrouillée : explique le motif ; la Recherche et les données restent accessibles.
  function lockedAnswer(base, revision, { capabilityId, reason, message }) {
    const answer = `${message} Vos souvenirs restent accessibles dans Recherche, selon votre offre.`;
    return {
      ...base, status: 'locked', label: 'FONCTION PREMIUM', answer, evidence: [], context: context(revision),
      statusMessage: message, memory: { ...base.memory, locked: { capabilityId, reason } }
    };
  }

  function buildEvidence(items, revision) {
    const evidence = [];
    for (const item of items) {
      const source = describeSource(item.photo);
      for (const line of item.memory.lines) {
        evidence.push({
          id: `evidence-${evidence.length + 1}`,
          kind: line.faceOnly ? 'enrichment' : 'annotation',
          text: line.text,
          name: item.photo.name || item.photo.originalName || 'Photo',
          sourceId: source.sourceId,
          accountRef: source.accountRef ?? null,
          itemId: item.photo.id,
          provenance: provenanceLabel(line),
          revision,
          sourceLink: { kind: 'search', sourceId: source.sourceId, accountRef: source.accountRef ?? null, itemId: item.photo.id }
        });
      }
    }
    return evidence;
  }

  /** Réponse à une question mémoire, ou null si elle relève du parcours documentaire. */
  async function answer({ question, signal } = {}) {
    const plan = planMemoryQuestion(question, { memory, getLegacyRequest });
    if (!plan) return null;
    const revision = memory.revision();
    const base = { source: 'memory', matches: [], memory: { question, revision, items: [], coverage: null } };

    // Les questions libres sur les souvenirs relèvent de l'Assistant enrichi (catalogue) ; la précision
    // est demandée seulement à qui peut ensuite l'utiliser.
    const enriched = getAccess ? getAccess('assistant-enriched') : null;
    if (enriched && enriched.status !== 'granted') {
      return lockedAnswer(base, revision, { capabilityId: 'assistant-enriched', reason: enriched.reason ?? enriched.status, message: enriched.message });
    }

    if (plan.status === 'clarification') {
      const message = memoryClarificationMessage(plan.clarificationReason);
      return { ...base, status: 'clarification', label: 'UNE PRÉCISION EST NÉCESSAIRE', answer: message,
        evidence: [], context: context(revision), statusMessage: message };
    }

    const result = await memory.search(plan.query);
    if (signal?.aborted) return null;
    if (result.status === 'locked') {
      return lockedAnswer(base, revision, { capabilityId: result.capabilityId, reason: result.reason, message: describeMemoryLock(result) });
    }
    const coverage = describeMemoryCoverage(result);
    base.memory.coverage = coverage;

    if (result.status === 'invalid') {
      const message = 'Cette question ne peut pas être exécutée : une personne ou un groupe a changé. Reformulez-la.';
      return { ...base, status: 'clarification', label: 'UNE PRÉCISION EST NÉCESSAIRE', answer: message,
        evidence: [], context: context(revision), statusMessage: message };
    }
    if (result.status === 'not-found') {
      const text = `Aucune photo ne correspond à ces critères parmi vos photos indexées. ${coverage.indexedNote}`;
      return { ...base, status: 'no-evidence', label: 'AUCUN SOUVENIR TROUVÉ', answer: text.trim(),
        evidence: [], context: context(revision), statusMessage: 'Aucun souvenir ne correspond ; les limites de couverture sont indiquées.' };
    }

    const members = getMembers();
    const groups = getGroups();
    const personMatch = result.resolved?.personMatch ?? 'all';
    const shown = result.results.slice(0, maxShown).map(entry => ({
      photo: entry.photo,
      memory: describeMemoryResult(entry, { members, groups, personMatch })
    }));
    const total = result.totalMatches ?? result.results.length;
    const criteria = plan.explanations.map(item => item.phrase).filter(Boolean).join(', ');
    const parts = [
      `J'ai trouvé ${total} ${plural(total, 'photo', 'photos')} dans votre mémoire familiale${criteria ? ` (critères : ${criteria})` : ''}.`,
      total > shown.length
        ? `Voici les ${shown.length} plus récentes ; ouvrez-les dans Recherche pour toutes les voir.`
        : 'Les voici.',
      "Je ne décris pas le contenu des photos : je m'appuie sur vos annotations, les dates enregistrées et les identifications de personnes (automatiques, confirmées ou corrigées)."
    ];
    if (coverage.faceOnlyNote) parts.push(coverage.faceOnlyNote);
    const items = shown.map(({ photo, memory: described }) => ({
      photoId: photo.id,
      name: photo.name || photo.originalName || 'Photo',
      dateLabel: getTimelineDateLabel(getPhotoTimelineDateInfo(photo)),
      lines: described.lines.map(line => ({
        text: line.text,
        provenance: line.provenance,
        provenanceKind: line.provenanceKind,
        provenanceLabel: line.provenanceLabel,
        faceOnly: line.faceOnly
      })),
      faceOnly: described.faceOnly,
      confidence: described.confidence
    }));
    return {
      ...base,
      status: 'answered',
      label: `MÉMOIRE FAMILIALE · ${total} ${plural(total, 'PHOTO TROUVÉE', 'PHOTOS TROUVÉES')}`,
      answer: parts.join(' '),
      evidence: buildEvidence(shown, revision),
      context: context(revision),
      statusMessage: 'Réponse de la mémoire familiale affichée dans la conversation.',
      memory: { question, revision, total, shown: shown.length, items, coverage }
    };
  }

  return { answer };
}
