import { createProvenancePill } from "./ui-components.js";

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/**
 * Personnes d'une photo avec leur provenance (fiche photo, R7) et correction en un geste :
 * « Ce n'est pas X » puis « C'est qui ? » (un autre membre autorisé, ou « Une autre personne »).
 * Toucher la bonne personne corrige aussitôt ; la correction prime sur les analyses futures.
 *
 * entries : [{ profileId, name, kind: 'manual' | 'identified' | 'corrected', text, wrongable }] ;
 * choices : membres proposés pour la correction [{ id, name }] ;
 * onCorrect(entry, rightProfileId | null) renvoie une promesse. Contenu inséré en texte.
 */
export function renderPhotoPeople(root, { entries, choices = [], onCorrect }) {
  if (entries.length === 0) {
    root.replaceChildren(element("p", "household-note", "Aucune personne identifiée ou associée pour le moment."));
    return;
  }
  const list = element("ul", "photo-people");
  for (const entry of entries) {
    const item = element("li", "photo-person");
    item.dataset.photoPerson = entry.profileId;
    item.dataset.provenance = entry.kind;
    const head = element("div", "photo-person__head");
    head.append(element("b", "", entry.name), createProvenancePill(entry.kind));
    item.append(head, element("small", "photo-person__text", entry.text));
    if (entry.wrongable) {
      const wrong = element("button", "ui-button ui-button--text", `Ce n'est pas ${entry.name}`);
      wrong.type = "button";
      wrong.dataset.photoWrong = "";
      const chooser = element("div", "photo-person__choices");
      chooser.hidden = true;
      chooser.setAttribute("role", "group");
      chooser.setAttribute("aria-label", `Ce n'est pas ${entry.name}. C'est qui ?`);
      chooser.append(element("b", "", `Ce n'est pas ${entry.name}. C'est qui ?`));
      const options = [
        ...choices.filter(choice => choice.id !== entry.profileId).map(choice => ({ id: choice.id, label: choice.name })),
        { id: null, label: "Une autre personne" }
      ];
      for (const option of options) {
        const button = element("button", "ui-photo-tab", option.label);
        button.type = "button";
        button.dataset.photoRight = option.id ?? "";
        button.addEventListener("click", async () => {
          chooser.querySelectorAll("button").forEach(other => { other.disabled = true; });
          try {
            await onCorrect(entry, option.id);
          } finally {
            chooser.querySelectorAll("button").forEach(other => { other.disabled = false; });
          }
        });
        chooser.append(button);
      }
      wrong.addEventListener("click", () => {
        chooser.hidden = !chooser.hidden;
        wrong.setAttribute("aria-expanded", String(!chooser.hidden));
        if (!chooser.hidden) chooser.querySelector("button")?.focus();
      });
      wrong.setAttribute("aria-expanded", "false");
      item.append(wrong, chooser);
    }
    list.append(item);
  }
  root.replaceChildren(list);
}
