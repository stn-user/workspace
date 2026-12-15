// Paliers d'identification provisoires de FACE-011 (décision du 15 décembre 2026). Ils servent
// l'intégration produit et les essais élargis ; ils ne constituent pas une qualification statistique.
export const FACE_TIER_AUTOMATIC = "automatic";
export const FACE_TIER_REVIEW = "review";
export const FACE_TIER_UNKNOWN = "unknown";

export const FACE_TIER_THRESHOLDS = Object.freeze({
  automatic: Object.freeze({ minimumSimilarity: 0.6, minimumMargin: 0.1 }),
  review: Object.freeze({ minimumSimilarity: 0.35, minimumMargin: 0.05 }),
  status: "provisional-face-011"
});

// Tolérance pour que 0,70 − 0,60 vaille bien la marge de 0,10 malgré l'arrondi binaire.
const EPSILON = 1e-9;
const meets = (score, margin, limits) =>
  score >= limits.minimumSimilarity - EPSILON && margin >= limits.minimumMargin - EPSILON;

/**
 * Classe un visage d'après les meilleurs candidats bruts (avant tout filtre de rejet), triés par
 * score décroissant. Sans concurrent, la marge est considérée comme satisfaite.
 */
export function classifyFaceTier(candidates, thresholds = FACE_TIER_THRESHOLDS) {
  const ranked = (Array.isArray(candidates) ? candidates : [])
    .filter(candidate => typeof candidate?.profileId === "string" && Number.isFinite(candidate.score))
    .sort((left, right) => right.score - left.score);
  if (ranked.length === 0) return { tier: FACE_TIER_UNKNOWN, profileId: null, margin: null };
  const [best, runnerUp] = ranked;
  const margin = runnerUp ? best.score - runnerUp.score : Number.POSITIVE_INFINITY;
  const result = { profileId: best.profileId, margin: Number.isFinite(margin) ? margin : null };
  if (meets(best.score, margin, thresholds.automatic)) return { tier: FACE_TIER_AUTOMATIC, ...result };
  if (meets(best.score, margin, thresholds.review)) return { tier: FACE_TIER_REVIEW, ...result };
  return { tier: FACE_TIER_UNKNOWN, profileId: null, margin: result.margin };
}
