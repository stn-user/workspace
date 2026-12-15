import { createThumbnailGrid, formatCount } from "./ui-components.js";

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/**
 * Écran « À confirmer » (R6) : une grille de vignettes par personne. Toutes les photos sont bonnes par défaut ; toucher une
 * vignette l'écarte (`aria-pressed="true"` = écartée). Un seul bouton confirme le groupe ; « Plus tard » conserve les
 * propositions (D-R7). Aucun score ni nom de fichier n'est affiché en dehors de l'étiquette accessible de la vignette.
 *
 * groups : [{ profileId, name, items: [{ key, label, src }] }] ; `onConfirm(profileId, excludedKeys)` et
 * `onReject(profileId)` renvoient une promesse ; `onLater()` et `onBack()` quittent l'écran.
 */
export function renderReviewScreen(root, { groups, onConfirm, onReject, onLater, onBack }) {
  if (groups.length === 0) {
    const empty = element("div", "ui-action-card");
    empty.dataset.state = "ok";
    empty.dataset.reviewEmpty = "";
    empty.append(
      element("b", "ui-action-card__title", "Rien à confirmer"),
      element("p", "ui-action-card__text", "Les prochaines propositions apparaîtront ici après une analyse.")
    );
    const back = element("button", "ui-button ui-button--primary", "Retour à Identification");
    back.type = "button";
    back.addEventListener("click", onBack);
    empty.append(back);
    root.replaceChildren(empty);
    return;
  }

  const children = [element("p", "household-note",
    "Toutes ces photos semblent montrer la bonne personne. Touchez celles qui ne la montrent pas : elles seront écartées et ne seront plus proposées.")];

  for (const group of groups) {
    const section = element("section", "review-group");
    section.dataset.reviewGroup = group.profileId;
    section.setAttribute("aria-label", `${group.name} : ${formatCount(group.items.length, "photo à confirmer", "photos à confirmer")}`);
    const head = element("div", "review-group__head");
    head.append(element("b", "", group.name), element("small", "", formatCount(group.items.length, "photo à confirmer", "photos à confirmer")));

    const excluded = new Set();
    const grid = createThumbnailGrid({
      label: `Photos à confirmer pour ${group.name}`,
      selectable: true,
      items: group.items.map(item => ({ id: item.key, label: `${item.label} : ce n'est pas ${group.name}`, src: item.src })),
      onChange: set => { excluded.clear(); set.forEach(key => excluded.add(key)); paint(); }
    });

    const main = element("button", "ui-button ui-button--primary review-group__confirm");
    main.type = "button";
    main.dataset.reviewConfirm = "";
    const reject = element("button", "ui-button ui-button--text", `Aucune de ces photos n'est ${group.name}`);
    reject.type = "button";
    reject.dataset.reviewReject = "";

    function paint() {
      const kept = group.items.length - excluded.size;
      main.textContent = kept > 0
        ? `Confirmer ${formatCount(kept, "photo", "photos")}${excluded.size ? ` · ${excluded.size} écartée${excluded.size > 1 ? "s" : ""}` : ""}`
        : `Aucune de ces photos n'est ${group.name}`;
      reject.hidden = kept === 0;
    }
    paint();

    const run = async action => {
      main.disabled = reject.disabled = true;
      try {
        await action();
      } finally {
        main.disabled = reject.disabled = false;
      }
    };
    main.addEventListener("click", () => run(() => onConfirm(group.profileId, [...excluded])));
    reject.addEventListener("click", () => run(() => onReject(group.profileId)));
    section.append(head, grid, main, reject);
    children.push(section);
  }

  const later = element("button", "ui-button ui-button--text", "Plus tard");
  later.type = "button";
  later.dataset.reviewLater = "";
  later.addEventListener("click", onLater);
  children.push(later);
  root.replaceChildren(...children);
}
