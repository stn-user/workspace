import { describeMemberState } from "./identification-state.js";
import { createActionCard } from "./ui-components.js";

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/**
 * Hub Identification (R5) : une seule action principale selon l'état, progression avec annulation, trois chiffres,
 * relance, annulation de l'analyse, personnes (renvoi vers leur fiche). `derived` vient de `deriveIdentificationState`.
 * Contenu inséré en texte ; aucun nom de photo ni score n'est affiché ici.
 */
export function renderIdentificationHub(root, { derived, hasAnalysis, onAction, onPerson, onRerun, onCancelAnalysis, onCancelRun }) {
  const children = [];
  const cardState = derived.state === "done" ? "ok" : derived.state === "running" ? "busy" : "neutral";
  const card = createActionCard({
    state: cardState,
    title: derived.title,
    text: derived.state === "running" ? derived.progress.text : derived.text,
    actionLabel: derived.actionLabel,
    onAction: () => onAction(derived.primaryAction),
    secondaryLabel: derived.state === "running" ? derived.actionLabel : undefined,
    onSecondary: derived.state === "running" ? onCancelRun : undefined
  });
  card.element.dataset.identificationState = derived.state;
  if (derived.state === "running") {
    const bar = element("progress", "ui-progress");
    bar.max = Math.max(derived.progress.total, 1);
    bar.value = derived.progress.completed;
    bar.setAttribute("aria-label", "Avancement de l'analyse");
    bar.dataset.identificationProgress = "";
    card.element.insertBefore(bar, card.element.querySelector("button"));
  }
  children.push(card.element);

  if (derived.showSummary) {
    const stats = element("div", "identification-stats");
    stats.dataset.identificationStats = "";
    const entries = [
      ["recognized", derived.counters.recognized, "Reconnues"],
      ["toConfirm", derived.counters.toConfirm, "À confirmer"],
      ["unknown", derived.counters.unknown, "Non reconnues"]
    ];
    for (const [key, value, label] of entries) {
      const cell = element("div", "identification-stat");
      cell.dataset.stat = key;
      cell.append(element("b", "", value === null ? "—" : String(value)), element("small", "", label));
      stats.append(cell);
    }
    children.push(stats);
    const links = element("div", "identification-links");
    const rerun = element("button", "ui-button ui-button--text", "Relancer l'analyse");
    rerun.type = "button";
    rerun.dataset.identificationAction = "rerun";
    rerun.addEventListener("click", onRerun);
    links.append(rerun);
    if (hasAnalysis) {
      const cancel = element("button", "ui-button ui-button--text", "Annuler cette analyse");
      cancel.type = "button";
      cancel.dataset.identificationAction = "cancel-analysis";
      cancel.addEventListener("click", onCancelAnalysis);
      links.append(cancel);
    }
    children.push(links);
  }

  const heading = element("h2", "section", "Personnes");
  children.push(heading);
  const list = element("div", "identification-people");
  if (derived.people.length === 0) list.append(element("p", "household-note", "Aucune personne admissible pour le moment."));
  for (const person of derived.people) {
    const row = element("button", "ui-button ui-button--secondary family-member-row");
    row.type = "button";
    row.dataset.identificationPerson = person.id;
    const copy = element("span", "family-member-row__copy");
    copy.append(element("b", "", person.name), element("small", "", describeMemberState(person).label));
    row.append(copy);
    row.addEventListener("click", () => onPerson(person.id));
    list.append(row);
  }
  children.push(list);
  root.replaceChildren(...children);
}

/** Met à jour la progression sans reconstruire le hub (appelé à chaque photo analysée). */
export function updateHubProgress(root, progress) {
  const bar = root.querySelector("[data-identification-progress]");
  if (!bar || !progress) return false;
  bar.max = Math.max(progress.total, 1);
  bar.value = progress.completed;
  const text = root.querySelector(".ui-action-card__text");
  if (text) text.textContent = progress.text;
  return true;
}
