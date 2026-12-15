// Recherche › Photos (R8) : filtres personne × origine et couverture. Logique pure, sans DOM.

export const PHOTO_ORIGINS = Object.freeze([
  { id: "manual", label: "Saisies par vous" },
  { id: "identified", label: "Identifiées" },
  { id: "corrected", label: "Corrigées" }
]);

/** Origines proposées : sans identification (build standard), seules les photos saisies par l'utilisateur existent. */
export function availableOrigins({ faceAvailable }) {
  return faceAvailable ? PHOTO_ORIGINS : PHOTO_ORIGINS.filter(origin => origin.id === "manual");
}

/** Plan de recherche structuré à partir des filtres choisis, ou null s'il n'y en a aucun. */
export function buildPhotoFilterPlan({ members = [], personId = null, origin = null } = {}) {
  const person = personId ? members.find(member => member.id === personId) : null;
  if (personId && !person) return null;
  const originLabel = PHOTO_ORIGINS.find(entry => entry.id === origin)?.label ?? null;
  if (origin && !originLabel) return null;
  if (!person && !originLabel) return null;
  const query = {};
  if (person) query.personIds = [person.id];
  if (origin) query.origin = origin;
  const explanations = [
    ...(person ? [{ criterion: "person", phrase: `Photos de ${person.name}` }] : []),
    ...(originLabel ? [{ criterion: "origin", phrase: `Origine : ${originLabel}` }] : [])
  ];
  return { status: "ready", query, explanations };
}

/** Ajoute les filtres choisis à un plan interprété : personnes réunies sans doublon, origine ajoutée, critères expliqués. */
export function mergePhotoFilters(plan, filterPlan) {
  if (!filterPlan) return plan;
  if (!plan || plan.status !== "ready") return plan;
  const personIds = [...new Set([...(plan.query.personIds ?? []), ...(filterPlan.query.personIds ?? [])])];
  return {
    ...plan,
    query: { ...plan.query, ...(personIds.length ? { personIds } : {}), ...(filterPlan.query.origin ? { origin: filterPlan.query.origin } : {}) },
    explanations: [...(plan.explanations ?? []), ...filterPlan.explanations]
  };
}

/** Couverture dite honnêtement : photos analysées par l'identification sur le total des photos indexées. */
export function describePhotoCoverage({ total, analyzed = null }) {
  const count = (value, one, many) => `${value} ${value === 1 ? one : many}`;
  if (analyzed === null) return `${count(total, "photo indexée", "photos indexées")} dans Famili-IA.`;
  const rest = total - analyzed;
  return `${analyzed} ${analyzed === 1 ? "photo analysée" : "photos analysées"} sur ${total}.${rest > 0 ? " D'autres photos peuvent ne pas être analysées : elles n'apparaissent pas par identification." : ""}`;
}
