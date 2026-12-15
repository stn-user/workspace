import { formatCount } from "./ui-components.js";

export { formatCount };

let sheetSequence = 0;

/**
 * Feuille de confirmation destructive avec décompte : liste ce qui sera supprimé et ce qui est conservé.
 * Le focus initial est sur « Annuler » ; Échap, la fermeture ou Annuler valent refus. Renvoie true seulement si confirmé.
 * `items` est une liste de textes déjà formatés (voir formatCount) ; aucun HTML n'est interprété.
 */
export function confirmDestructiveSheet({
  title,
  intro = "Cette suppression est définitive et ne peut pas être annulée. Seront supprimés de cet appareil :",
  items = [],
  keep = "",
  confirmLabel,
  cancelLabel = "Annuler",
  container = document.body
}) {
  return new Promise(resolve => {
    const id = `ui-sheet-${++sheetSequence}`;
    const dialog = document.createElement("dialog");
    dialog.className = "ui-dialog ui-sheet";
    dialog.dataset.uiSheet = "destructive";
    dialog.setAttribute("aria-labelledby", `${id}-title`);
    const heading = document.createElement("h2");
    heading.id = `${id}-title`;
    heading.textContent = title;
    const lead = document.createElement("p");
    lead.textContent = intro;
    const list = document.createElement("ul");
    list.className = "ui-sheet__list";
    for (const text of items) {
      const item = document.createElement("li");
      item.textContent = text;
      list.append(item);
    }
    const actions = document.createElement("div");
    actions.className = "ui-sheet__actions";
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.className = "ui-button ui-button--secondary";
    cancel.textContent = cancelLabel;
    cancel.autofocus = true;
    cancel.dataset.sheetCancel = "";
    const accept = document.createElement("button");
    accept.type = "button";
    accept.className = "ui-button ui-button--danger";
    accept.textContent = confirmLabel;
    accept.dataset.sheetConfirm = "";
    actions.append(cancel, accept);
    dialog.append(heading, lead, list);
    if (keep) {
      const kept = document.createElement("p");
      kept.className = "household-note";
      kept.textContent = keep;
      dialog.append(kept);
    }
    dialog.append(actions);
    let decision = false;
    cancel.addEventListener("click", () => dialog.close());
    accept.addEventListener("click", () => { decision = true; dialog.close(); });
    dialog.addEventListener("close", () => { dialog.remove(); resolve(decision); }, { once: true });
    container.append(dialog);
    dialog.showModal();
    cancel.focus();
  });
}
