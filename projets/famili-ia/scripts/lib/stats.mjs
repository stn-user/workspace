// Statistiques de banc : médiane, dispersion et comparaison A/B robustes pour de petits échantillons.
export function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  if (!sorted.length) return null;
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

export function mean(values) {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
}

/** Écart-type d'échantillon (n − 1) ; null sous deux valeurs. */
export function stdev(values) {
  if (values.length < 2) return null;
  const average = mean(values);
  return Math.sqrt(values.reduce((sum, value) => sum + (value - average) ** 2, 0) / (values.length - 1));
}

const round = (value, digits = 3) => (Number.isFinite(value) ? Number(value.toFixed(digits)) : null);

/** Résumé d'une métrique : n, médiane, min, max, écart-type et coefficient de variation (écart-type / moyenne). */
export function summarize(values) {
  const finite = values.filter(Number.isFinite);
  if (!finite.length) return { n: 0, median: null, min: null, max: null, stdev: null, cv: null };
  const average = mean(finite);
  const deviation = stdev(finite);
  return {
    n: finite.length,
    median: round(median(finite)),
    min: round(Math.min(...finite)),
    max: round(Math.max(...finite)),
    stdev: round(deviation),
    cv: deviation === null || average === 0 ? null : round(deviation / Math.abs(average), 4)
  };
}

/**
 * Compare deux séries (B par rapport à A). Une différence n'est « claire » que si les plages [min, max] ne se
 * chevauchent pas ET si l'écart des médianes dépasse le plancher de bruit (mesuré par une paire A/A).
 */
export function compare(a, b, { noiseFloor = 0.15 } = {}) {
  const left = summarize(a);
  const right = summarize(b);
  if (!left.n || !right.n || !left.median) return { ratio: null, clear: false, reason: "données insuffisantes" };
  const ratio = right.median / left.median;
  const disjoint = right.min > left.max || right.max < left.min;
  const beyondNoise = Math.abs(ratio - 1) > noiseFloor;
  return {
    ratio: round(ratio, 3),
    clear: disjoint && beyondNoise,
    disjointRanges: disjoint,
    beyondNoise,
    reason: disjoint && beyondNoise ? "différence nette" : disjoint ? "plages disjointes mais écart sous le bruit" : "plages qui se chevauchent"
  };
}

/** Plancher de bruit : écart relatif maximal entre les médianes de blocs répétés d'une même configuration. */
export function noiseFloorFrom(blocks) {
  const medians = blocks.map(median).filter(Number.isFinite);
  if (medians.length < 2) return null;
  const base = median(medians);
  return round(Math.max(...medians.map(value => Math.abs(value / base - 1))), 4);
}
