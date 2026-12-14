import {
  addSemanticAssistantCandidates, isAssistantMatchCurrent, prepareAssistantContext, prepareLocalQwenEvidence
} from "./assistant-context.js";
import { LOCAL_QWEN_LIMITS, LocalQwenError, describeLocalQwenFailure } from "./assistant-local-qwen.js";
import { normalizeAssistantAnswer } from "./assistant-evidence.js";
import { buildSearchResponse } from "./search-utils.js";

export const ASSISTANT_SERVICE_VERSION = 1;
export const ASSISTANT_OUTCOMES = Object.freeze(["answered", "cancelled", "stale", "error", "busy"]);
export const ASSISTANT_PHASES = Object.freeze(["semantic-search", "generating", "idle"]);

const DEFAULT_STATUS = "Réponse affichée dans la conversation.";
const STALE_STATUS = "Une source a changé pendant la génération. La réponse périmée n’a pas été affichée ; votre question est conservée. Relancez-la pour actualiser les preuves.";
const CANCELLED_STATUS = "Rédaction annulée. Votre question est conservée ; vous pouvez la modifier ou réessayer.";
const QWEN_STATUS_LABELS = {
  answered: "RÉPONSE RÉDIGÉE SUR VOTRE APPAREIL · CITATIONS CONTRÔLÉES",
  abstained: "RÉPONSE RÉDIGÉE · ABSTENTION À VÉRIFIER",
  clarification: "RÉPONSE RÉDIGÉE · PRÉCISION DEMANDÉE",
  conflict: "RÉPONSE RÉDIGÉE · CONFLIT À VÉRIFIER"
};

function withLocalQwenAnswer(response, evidence, generated) {
  const displayClaims = generated.status === "abstained" ? [] : generated.claims;
  const quotesByEvidence = new Map(evidence.map(item => [item.id, new Set()]));
  const matchesByIdentity = new Map();
  for (const claim of displayClaims) {
    for (const citation of claim.citations) quotesByEvidence.get(citation.evidenceId)?.add(citation.quote);
  }
  for (const item of evidence) {
    const key = JSON.stringify([item.match.sourceId, item.match.accountRef, item.match.itemId]);
    if (!matchesByIdentity.has(key)) {
      matchesByIdentity.set(key, { ...item.match, evidence: item.text, evidenceTexts: [], modelQuotes: [] });
    }
    const match = matchesByIdentity.get(key);
    if (!match.evidenceTexts.includes(item.text)) match.evidenceTexts.push(item.text);
    for (const quote of quotesByEvidence.get(item.id) || []) {
      if (!match.modelQuotes.includes(quote)) match.modelQuotes.push(quote);
    }
  }
  return {
    ...response,
    label: QWEN_STATUS_LABELS[generated.status],
    matches: [...matchesByIdentity.values()],
    modelAnswer: {
      ...generated,
      claims: displayClaims,
      displayText: generated.status === "abstained"
        ? "Les passages vérifiés sélectionnés ne suffisent pas à répondre."
        : generated.status === "clarification"
          ? "Plusieurs sujets peuvent correspondre. Précisez le document ou le sujet recherché."
          : displayClaims.length
            ? displayClaims.map(claim => claim.text).join("\n")
            : "Le modèle n’a pas fourni de réponse vérifiable."
    }
  };
}

/**
 * Point d'entrée unique des questions de l'Assistant. Les moteurs sont injectés :
 * - `session`, `getDocuments`, `getSourceStatuses` : index documentaire partagé ;
 * - `rankExamples(question)` : exemples fictifs quand aucun fichier personnel n'est chargé ;
 * - `semanticSearch(question)` (facultatif) : candidats sémantiques locaux ;
 * - `memory.answer({ question, signal })` (facultatif) : réponse de la mémoire familiale, ou null ;
 * - `qwen` : `isSupported`, `getBlockedMessage`, `describeUnavailable` (motif quand le moteur n'est pas pris en charge), `generate`, `onFailure`.
 * Le service n'écrit aucune donnée et ne modifie ni filtres ni résultats des autres vues.
 */
export function createAssistantService({
  session,
  getDocuments,
  getSourceStatuses = () => [],
  rankExamples = () => [],
  semanticSearch = null,
  memory = null,
  qwen = {},
  getAccess = null,
  logger = console
} = {}) {
  if (!session || typeof session.getRevision !== "function" || typeof getDocuments !== "function") {
    throw new TypeError("Le service de l'Assistant exige l'index partagé et la liste des documents.");
  }
  if (semanticSearch !== null && typeof semanticSearch !== "function") {
    throw new TypeError("La recherche sémantique du service de l'Assistant doit être une fonction.");
  }
  if (memory !== null && typeof memory?.answer !== "function") {
    throw new TypeError("L'adaptateur mémoire du service de l'Assistant doit exposer answer().");
  }
  if (getAccess !== null && typeof getAccess !== "function") {
    throw new TypeError("Le contrôle d'accès du service de l'Assistant doit être une fonction.");
  }
  // Droits : sans contrôle injecté, toutes les fonctions sont accordées. Un refus ne supprime ni ne masque
  // aucune donnée : il retire seulement l'usage de la fonction concernée, avec son motif.
  const accessFor = capabilityId => (getAccess ? getAccess(capabilityId) : { status: "granted", message: "" });
  const model = {
    isSupported: () => false,
    getBlockedMessage: () => null,
    describeUnavailable: () => null,
    generate: async () => { throw new LocalQwenError("Aucun modèle local n'est configuré."); },
    onFailure: () => {},
    ...qwen
  };

  let sequence = 0;
  let active = null;

  function isContextCurrent(context) {
    if (!context || context.scope.corpusRevision !== session.getRevision()) return false;
    const documents = getDocuments();
    return context.matches.every(match => isAssistantMatchCurrent(match, documents, session));
  }

  async function buildDocumentResponse(question, request, notify) {
    const documents = getDocuments();
    if (!documents.length) {
      const matches = rankExamples(question);
      return { ...buildSearchResponse(matches), matches: matches.slice(0, 2) };
    }
    let context = prepareAssistantContext({ session, question, documents });
    context.scope.sourceStatuses = getSourceStatuses();
    if (context.status === "clarification" || context.status === "stale") {
      return { status: context.status, label: "UNE PRÉCISION EST NÉCESSAIRE",
        answer: context.clarification, matches: [], context };
    }
    let semanticStatus;
    let semanticError = null;
    if (semanticSearch) {
      notify("semantic-search");
      const result = await semanticSearch(question);
      if (request.controller.signal.aborted) return null;
      if (result.semanticStatus === "unavailable") {
        semanticStatus = "unavailable";
        semanticError = result.semanticError;
        if (context.scope.corpusRevision !== session.getRevision()) {
          context = { ...context, matches: [], status: "stale",
            clarification: "L'index a changé. Relancez la question pour actualiser les sources." };
        }
      } else {
        context = addSemanticAssistantCandidates(context, {
          session, question, documents, candidates: result.semanticCandidates
        });
        semanticStatus = context.status === "stale" || context.status === "clarification" ? context.status : "ready";
      }
    }
    if (context.status === "clarification" || context.status === "stale") {
      return { status: context.status, label: "UNE PRÉCISION EST NÉCESSAIRE",
        answer: context.clarification, matches: [], context, semanticStatus, semanticError };
    }
    return {
      ...buildSearchResponse(context.matches),
      matches: context.matches.slice(0, 2),
      context,
      semanticStatus,
      semanticError,
      semanticCandidateCount: context.matches.filter(match => match.semanticCandidate).length
    };
  }

  function describeModelSkip(question, response) {
    if (Array.from(question).length > LOCAL_QWEN_LIMITS.questionCharacters) {
      return `La réponse rédigée n’a pas été demandée : la question dépasse la limite de ${LOCAL_QWEN_LIMITS.questionCharacters} caractères. Réponse issue des règles locales.`;
    }
    const ambiguous = response.status === "ambiguous" || response.context?.status === "clarification" ||
      response.context?.matches?.some(match => match.ambiguous);
    if (ambiguous) return "La réponse rédigée n’a pas été demandée : la recherche locale a détecté plusieurs réponses ou sujets possibles.";
    return response.context?.matches?.some(match => typeof match.exactFact === "string" && match.exactFact.trim())
      ? "La réponse rédigée n’a pas été demandée : aucun passage vérifié admissible ne peut être traité sans transmettre le document complet ni dépasser les limites."
      : "La réponse rédigée n’a pas été demandée : aucun extrait textuel vérifié et pertinent n’a été trouvé.";
  }

  async function run(question, request, notify) {
    if (memory) {
      const remembered = await memory.answer({ question, signal: request.controller.signal });
      if (request.controller.signal.aborted) return { outcome: "cancelled", statusMessage: CANCELLED_STATUS };
      if (remembered) {
        const response = { ...remembered, source: "memory" };
        response.assistant = normalizeAssistantAnswer(response);
        return { outcome: "answered", response, statusMessage: remembered.statusMessage ?? DEFAULT_STATUS };
      }
    }
    let response = await buildDocumentResponse(question, request, notify);
    if (!response) return { outcome: "cancelled", statusMessage: CANCELLED_STATUS };
    let modelEvidence = null;
    let generated = null;

    const semanticNotice = response.semanticStatus === "unavailable"
      ? `Recherche sémantique locale indisponible : ${response.semanticError} Réponse fondée sur les résultats lexicaux.`
      : null;
    let statusMessage = semanticNotice ?? (response.semanticCandidateCount
      ? "Pistes sémantiques ajoutées aux sources à vérifier ; le score ne constitue pas une preuve."
      : response.semanticStatus === "ready"
        ? "Aucune piste sémantique supplémentaire au seuil exploratoire ; résultats lexicaux conservés."
        : DEFAULT_STATUS);

    let fallback = { reason: "model-absent", message: model.describeUnavailable()
      ? `${model.describeUnavailable()} Réponse issue des règles locales.`
      : "Aucun modèle local n’est actif : réponse issue des règles locales." };
    const writing = model.isSupported() ? accessFor("enrichment-written-answers") : null;
    if (writing && !["granted", "unavailable"].includes(writing.status)) {
      // Réponses rédigées : avantage Premium ; l'Essentielle garde la réponse sourcée par règles locales.
      statusMessage = `${writing.message} Réponse issue des règles locales.`;
      fallback = { reason: "premium", message: statusMessage };
    } else if (model.isSupported()) {
      const tooLong = Array.from(question).length > LOCAL_QWEN_LIMITS.questionCharacters;
      const evidence = tooLong ? [] : prepareLocalQwenEvidence(response, { allowVerifiedExcerpts: true });
      const blocked = evidence.length ? model.getBlockedMessage() : null;
      if (!evidence.length) {
        statusMessage = describeModelSkip(question, response);
        fallback = { reason: tooLong ? "question-too-long" : "no-admissible-evidence", message: statusMessage };
      } else if (blocked) {
        statusMessage = `${blocked} Réponse issue des règles locales.`;
        fallback = { reason: "model-blocked", message: statusMessage };
      } else {
        request.context = response.context;
        notify("generating");
        try {
          const output = await model.generate({ question, evidence, signal: request.controller.signal });
          if (!isContextCurrent(response.context)) {
            throw new LocalQwenError("Une source a changé pendant la génération. Relancez la question pour actualiser les preuves.");
          }
          const checked = normalizeAssistantAnswer(response, { modelEvidence: evidence, generated: output });
          if (checked.status === "error") {
            throw new LocalQwenError("Les preuves ou citations de la réponse rédigée sont incomplètes ; elle a été refusée.", "invalid-output");
          }
          modelEvidence = evidence;
          generated = output;
          fallback = null;
          response = withLocalQwenAnswer(response, evidence, output);
          statusMessage = "Réponse rédigée sur votre appareil affichée. Les citations sont contrôlées mot à mot ; relisez les passages source avant toute décision.";
        } catch (error) {
          // Annulation et sources modifiées ont leur issue dédiée ; une panne du modèle garde la réponse locale.
          if (!(error instanceof LocalQwenError) || request.controller.signal.aborted ||
              !isContextCurrent(response.context)) throw error;
          logger.error("Réponses rédigées indisponibles pour l'Assistant :", error);
          model.onFailure(error);
          statusMessage = `La réponse rédigée n’a pas pu être préparée : ${describeLocalQwenFailure(error)} Réponse issue des règles locales.`;
          fallback = { reason: error.code === "timeout" ? "timeout" : error.code === "invalid-output" ? "invalid-output" : "model-error",
            message: statusMessage };
        }
      }
    }
    if (semanticNotice && !statusMessage.includes("Recherche sémantique locale indisponible")) {
      statusMessage += ` ${semanticNotice}`;
    }
    response.assistant = { ...normalizeAssistantAnswer(response, { modelEvidence, generated, isCurrent: isContextCurrent }), fallback };
    // Comparaison de documents : Assistant enrichi. Sans ce droit, la réponse sourcée reste intacte ; seule
    // la comparaison est retirée, avec son motif.
    if (response.assistant.comparison) {
      const comparison = accessFor("assistant-enriched");
      if (comparison.status !== "granted") {
        response.assistant = { ...response.assistant, comparison: null,
          locked: { capabilityId: "assistant-enriched", feature: "comparison", message: comparison.message } };
      }
    }
    return { outcome: "answered", response, statusMessage };
  }

  return {
    version: ASSISTANT_SERVICE_VERSION,

    async ask(rawQuestion, { onPhase = () => {} } = {}) {
      if (typeof rawQuestion !== "string" || !rawQuestion.trim()) {
        throw new TypeError("Une question non vide est requise.");
      }
      if (active) {
        return { version: ASSISTANT_SERVICE_VERSION, requestId: active.id, outcome: "busy",
          statusMessage: "Une question est déjà en cours de traitement." };
      }
      const request = { id: ++sequence, controller: new AbortController(), context: null };
      active = request;
      const notify = phase => { if (active === request) onPhase(phase); };
      let result;
      try {
        result = await run(rawQuestion.trim(), request, notify);
      } catch (error) {
        if (request.context && !isContextCurrent(request.context)) {
          result = { outcome: "stale", statusMessage: STALE_STATUS };
        } else if (request.controller.signal.aborted) {
          result = { outcome: "cancelled", statusMessage: CANCELLED_STATUS };
        } else {
          logger.error("Impossible de préparer la réponse de l'assistant :", error);
          result = {
            outcome: "error",
            error,
            statusMessage: error instanceof LocalQwenError
              ? `La réponse rédigée n’a pas pu être préparée : ${describeLocalQwenFailure(error)} Votre question est conservée ; vous pouvez réessayer.`
              : "La réponse n’a pas pu être préparée. Votre question est conservée ; vous pouvez réessayer."
          };
        }
      } finally {
        if (active === request) active = null;
        onPhase("idle");
      }
      return { version: ASSISTANT_SERVICE_VERSION, requestId: request.id, ...result };
    },

    cancel() {
      if (!active) return false;
      active.controller.abort();
      return true;
    },

    /** Annule la requête en cours si les sources de son contexte ont changé. */
    abortIfStale() {
      if (active?.context && !isContextCurrent(active.context)) {
        active.controller.abort();
        return true;
      }
      return false;
    },

    isContextCurrent,
    isBusy: () => active !== null
  };
}
