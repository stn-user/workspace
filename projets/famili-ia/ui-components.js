// Composants communs de la refonte Famille / Identification (R1). Fabriques DOM sans état global :
// tout contenu variable est inséré en texte, jamais en HTML.

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** « 1 photo » / « 3 photos » ; un nombre invalide compte comme zéro. */
export function formatCount(value, one, many) {
  const count = Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
  return `${count} ${count === 1 ? one : many}`;
}

/** Libellés de provenance, identiques dans Famille, Recherche et l'Assistant (voir describeFaceProvenance). */
export const PROVENANCE_LABELS = Object.freeze({
  manual: "Saisie par vous",
  identified: "Identifiée par Famili-IA",
  corrected: "Corrigée"
});

export function createProvenancePill(kind) {
  if (!Object.hasOwn(PROVENANCE_LABELS, kind)) throw new Error(`Provenance inconnue : ${kind}`);
  const pill = element("span", "ui-provenance", PROVENANCE_LABELS[kind]);
  pill.dataset.provenance = kind;
  return pill;
}

const ACTION_CARD_STATES = ["neutral", "ok", "busy"];

/** Carte d'action : une seule action principale ; l'état « busy » est annoncé comme statut et n'a pas de bouton principal. */
export function createActionCard({ state = "neutral", title, text, actionLabel, onAction, secondaryLabel, onSecondary }) {
  if (!ACTION_CARD_STATES.includes(state)) throw new Error(`État de carte inconnu : ${state}`);
  const card = element("div", "ui-action-card");
  card.dataset.state = state;
  if (state === "busy") card.setAttribute("role", "status");
  card.append(element("b", "ui-action-card__title", title));
  if (text) card.append(element("p", "ui-action-card__text", text));
  let button = null;
  if (actionLabel && state !== "busy") {
    button = element("button", "ui-button ui-button--primary", actionLabel);
    button.type = "button";
    if (onAction) button.addEventListener("click", onAction);
    card.append(button);
  }
  if (secondaryLabel) {
    const link = element("button", "ui-button ui-button--text", secondaryLabel);
    link.type = "button";
    if (onSecondary) link.addEventListener("click", onSecondary);
    card.append(link);
  }
  return { element: card, button };
}

/**
 * Grille de vignettes. Sélectionnable : chaque vignette est un bouton à bascule (aria-pressed) dont l'état « actif »
 * signifie « écartée » côté appelant ; sinon un clic appelle onOpen(item). Une vignette sans `src` affiche un repère neutre.
 */
export function createThumbnailGrid({ items, label, selectable = false, selected = [], onChange, onOpen }) {
  const chosen = new Set(selected);
  const list = element("ul", "ui-thumb-grid");
  if (label) list.setAttribute("aria-label", label);
  for (const item of items) {
    const cell = element("li");
    const button = element("button", "ui-thumb");
    button.type = "button";
    button.dataset.thumbId = String(item.id);
    button.setAttribute("aria-label", item.label);
    if (item.src) {
      const image = element("img");
      image.src = item.src;
      image.alt = "";
      image.loading = "lazy";
      button.append(image);
    } else {
      button.append(element("span", "ui-thumb__placeholder"));
    }
    if (selectable) {
      button.setAttribute("aria-pressed", String(chosen.has(item.id)));
      button.addEventListener("click", () => {
        if (chosen.has(item.id)) chosen.delete(item.id);
        else chosen.add(item.id);
        button.setAttribute("aria-pressed", String(chosen.has(item.id)));
        onChange?.(new Set(chosen));
      });
    } else {
      button.addEventListener("click", () => onOpen?.(item));
    }
    cell.append(button);
    list.append(cell);
  }
  return list;
}

/** Onglets de photos (Reconnues / Saisies par vous / Corrigées) : boutons à bascule, un seul actif. */
export function createPhotoTabs({ tabs, selected, label, onSelect }) {
  const group = element("div", "ui-photo-tabs");
  group.setAttribute("role", "group");
  if (label) group.setAttribute("aria-label", label);
  for (const tab of tabs) {
    const button = element("button", "ui-photo-tab", `${tab.label} · ${tab.count}`);
    button.type = "button";
    button.dataset.tab = tab.id;
    button.setAttribute("aria-pressed", String(tab.id === selected));
    button.addEventListener("click", () => {
      group.querySelectorAll("[data-tab]").forEach(other => other.setAttribute("aria-pressed", String(other === button)));
      onSelect?.(tab.id);
    });
    group.append(button);
  }
  return group;
}
