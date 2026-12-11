import { isPhotoDocument } from "./photo-annotations.js";

export const ASSISTANT_ANSWER_STATUSES = Object.freeze([
  "answered", "clarification", "no-evidence", "conflict", "stale", "error"
]);

const MODEL_STATUS = { answered: "answered", abstained: "no-evidence", clarification: "clarification", conflict: "conflict" };
const SEARCH_STATUS = { "not-found": "no-evidence", "fact-not-found": "no-evidence", excerpt: "no-evidence", ambiguous: "conflict" };

function hasText(value) {
  return typeof value === "string" && Boolean(value.trim());
}

function describeSourceLink(match) {
  const hasCopy = typeof match.document?.content === "string" && Boolean(match.document.content.trim());
  return { kind: hasCopy ? "copy" : "search", sourceId: match.sourceId ?? null,
    accountRef: match.accountRef ?? null, itemId: match.itemId ?? null };
}

function describeEvidence(match, { id, text, kind, scope }) {
  return {
    id,
    kind,
    text,
    name: match.document?.name ?? match.name ?? null,
    sourceId: match.sourceId ?? null,
    accountRef: match.accountRef ?? null,
    itemId: match.itemId ?? null,
    provenance: match.provenance ?? null,
    revision: match.revision ?? (scope ? `index-${scope.corpusRevision}` : null),
    sourceLink: describeSourceLink(match)
  };
}

function isComplete(item) {
  return hasText(item?.id) && hasText(item.text) && hasText(item.provenance) && hasText(item.revision) &&
    hasText(item.itemId) && Boolean(item.sourceLink);
}

/**
 * Liste normalisée des preuves d'une réponse. Une preuve est un passage littéral du
 * texte vérifié d'une source ; une photo ne fournit que ses annotations enregistrées.
 */
export function collectAssistantEvidence(response, modelEvidence = null) {
  const scope = response?.context?.scope;
  if (modelEvidence) {
    return modelEvidence.map(item => describeEvidence(item.match, {
      id: item.id, text: item.text, scope,
      kind: isPhotoDocument(item.match.document) ? "annotation" : "fact"
    }));
  }
  const items = [];
  for (const match of response?.matches ?? []) {
    const text = match.exactFact || match.evidence;
    if (!hasText(text) || !Array.isArray(match.segments) || !match.segments.some(segment => segment.includes(text))) continue;
    items.push(describeEvidence(match, {
      id: `evidence-${items.length + 1}`, text, scope,
      kind: isPhotoDocument(match.document) ? "annotation" : match.exactFact ? "fact" : "excerpt"
    }));
  }
  return items;
}

function collectCitations(generated, evidence) {
  const byId = new Map(evidence.map(item => [item.id, item]));
  const citations = [];
  for (const claim of generated.claims ?? []) {
    for (const citation of claim.citations ?? []) {
      const item = byId.get(citation.evidenceId);
      if (!item || !hasText(citation.quote) || !item.text.includes(citation.quote)) return null;
      citations.push({ evidenceId: item.id, quote: citation.quote, claim: claim.text });
    }
  }
  return citations;
}

/**
 * Statut normalisé d'une réponse. Seul `answered` autorise une réponse factuelle, et
 * seulement si chaque preuve est complète (provenance, révision, lien de source) et
 * chaque citation littérale. Sinon la réponse est rétrogradée avec un état explicite.
 */
export function normalizeAssistantAnswer(response, { modelEvidence = null, generated = null, isCurrent = () => true } = {}) {
  const evidence = Array.isArray(response?.evidence) ? response.evidence : collectAssistantEvidence(response, modelEvidence);
  const base = { evidence, citations: [] };
  const context = response?.context;

  if (context && !isCurrent(context)) return { ...base, status: "stale" };
  if (context?.status === "stale") return { ...base, status: "stale" };
  if (context?.status === "clarification") return { ...base, status: "clarification" };
  if (context?.status === "no-evidence") return { ...base, status: "no-evidence" };
  if (context?.matches?.some(match => match.ambiguous)) return { ...base, status: "conflict" };

  let status;
  if (generated) {
    status = MODEL_STATUS[generated.status] ?? "error";
    if (["answered", "conflict"].includes(status)) {
      const citations = collectCitations(generated, evidence);
      if (!citations || !citations.length) return { ...base, status: "error" };
      base.citations = citations;
      if (status === "conflict" && new Set(citations.map(item => item.evidenceId)).size < 2) {
        return { ...base, status: "error" };
      }
    }
  } else {
    status = ASSISTANT_ANSWER_STATUSES.includes(response?.status) ? response.status
      : SEARCH_STATUS[response?.status] ?? (response?.status === "supported" ? "answered" : "no-evidence");
  }
  if (status === "answered" && (!evidence.length || !evidence.every(isComplete))) {
    return { ...base, status: "no-evidence" };
  }
  return { ...base, status };
}
