// Routes de Famille : #/famille (alias conservé), #/famille/membre/<id>, #/famille/identification,
// #/famille/identification/a-confirmer et #/famille/groupes. Module sans DOM.

export const FAMILY_SCREENS = Object.freeze({
  home: { title: "Famille", back: null },
  membre: { title: "Fiche membre", back: "home" },
  identification: { title: "Identification", back: "home" },
  "a-confirmer": { title: "À confirmer", back: "identification" },
  groupes: { title: "Groupes", back: "home" }
});

function decodeSegment(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

/** Écran de Famille désigné par les segments qui suivent « famille » ; toute route inconnue retombe sur l'accueil de Famille. */
export function parseFamilyRoute(segments = []) {
  const [first, second, ...rest] = segments.filter(Boolean);
  if (first === "membre" && second !== undefined && rest.length === 0) {
    const id = decodeSegment(second);
    return id ? { screen: "membre", id } : { screen: "home" };
  }
  if (first === "identification" && second === undefined) return { screen: "identification" };
  if (first === "identification" && second === "a-confirmer" && rest.length === 0) return { screen: "a-confirmer" };
  if (first === "groupes" && second === undefined) return { screen: "groupes" };
  return { screen: "home" };
}

/** Chemin de hash d'un écran de Famille, sans paramètre de requête. */
export function buildFamilyPath({ screen = "home", id } = {}) {
  switch (screen) {
    case "membre":
      return id ? `#/famille/membre/${encodeURIComponent(id)}` : "#/famille";
    case "identification":
      return "#/famille/identification";
    case "a-confirmer":
      return "#/famille/identification/a-confirmer";
    case "groupes":
      return "#/famille/groupes";
    default:
      return "#/famille";
  }
}

/** Écran de retour : null sur l'accueil de Famille. */
export function familyBackTarget(screen) {
  return FAMILY_SCREENS[screen]?.back ?? null;
}
