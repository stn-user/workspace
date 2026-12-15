import { createActionCard, createPhotoTabs, createThumbnailGrid, formatCount } from "./ui-components.js";

export const MEMBER_PHOTO_TABS = Object.freeze([
  { id: "auto", label: "Reconnues" },
  { id: "manual", label: "Saisies par vous" },
  { id: "corrected", label: "Corrigées" }
]);
export const MEMBER_PHOTO_PAGE_SIZE = 24;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function actionRow({ label, hint, onClick, dataset }) {
  const row = element("button", "ui-button ui-button--secondary family-member-row");
  row.type = "button";
  const copy = element("span", "family-member-row__copy");
  copy.append(element("b", "", label));
  if (hint) copy.append(element("small", "", hint));
  row.append(copy);
  if (dataset) row.dataset.memberAction = dataset;
  row.addEventListener("click", onClick);
  return row;
}

/**
 * Fiche membre en écran plein (R3) : portrait, groupes, état d'identification, photos par origine, gestion.
 * `identification` vaut null dans le build standard (aucune identification n'est proposée) ; sinon
 * { configured, label, detail, authorization, references }. Les rappels `on*` branchent les actions de l'application.
 * Contenu inséré en texte ; l'image de la fiche n'est jamais présentée comme une référence de reconnaissance.
 */
export function renderMemberView(root, {
  member,
  groupNames = [],
  identification = null,
  photos = { auto: [], manual: [], corrected: [] },
  thumbnailFor = () => null,
  renderAvatar = () => {},
  onOpenPhoto = () => {},
  onEdit = () => {},
  onRecognize = () => {},
  onReplace = () => {},
  onStop = () => {},
  initialTab
} = {}) {
  const view = { tab: initialTab ?? (identification?.configured ? "auto" : "manual"), limit: MEMBER_PHOTO_PAGE_SIZE };

  function paint() {
    const children = [];

    const head = element("div", "family-member-head");
    const avatar = element("div", "member-avatar");
    avatar.setAttribute("aria-hidden", "true");
    renderAvatar(avatar);
    const identity = element("div", "family-member-head__text");
    identity.append(element("b", "", member.name));
    if (groupNames.length) {
      const groups = element("span", "family-member-groups");
      groupNames.forEach(name => groups.append(element("span", "ui-provenance", name)));
      identity.append(groups);
    }
    head.append(avatar, identity);
    children.push(head);

    if (identification) {
      const card = identification.configured
        ? createActionCard({ state: "ok", title: `Famili-IA reconnaît ${member.name}`, text: identification.detail })
        : createActionCard({
          state: "neutral",
          title: `Famili-IA ne reconnaît pas encore ${member.name}`,
          text: `Avec son accord, Famili-IA retrouvera ${member.name} dans vos photos.`,
          actionLabel: `Reconnaître ${member.name}`,
          onAction: onRecognize
        });
      card.element.dataset.memberIdentification = identification.configured ? "configured" : "unconfigured";
      children.push(card.element);
    }

    const heading = element("h2", "section", "Photos");
    heading.id = "family-member-photos-title";
    children.push(heading);
    const tabs = createPhotoTabs({
      label: `Photos de ${member.name}`,
      selected: view.tab,
      tabs: MEMBER_PHOTO_TABS.map(tab => ({ ...tab, count: photos[tab.id]?.length ?? 0 })),
      onSelect: id => { view.tab = id; view.limit = MEMBER_PHOTO_PAGE_SIZE; paint(); restoreTabFocus(id); }
    });
    children.push(tabs);

    const items = photos[view.tab] ?? [];
    if (items.length === 0) {
      children.push(element("p", "household-note", "Aucune photo dans cette catégorie pour le moment."));
    } else {
      const visible = items.slice(0, view.limit);
      children.push(createThumbnailGrid({
        label: `Photos de ${member.name}`,
        items: visible.map(item => ({ id: item.id, label: item.label, src: thumbnailFor(item) })),
        onOpen: ({ id }) => {
          const item = items.find(entry => entry.id === id);
          if (item?.document) onOpenPhoto(item);
        }
      }));
      if (items.length > visible.length) {
        const more = element("button", "ui-button ui-button--secondary", `Afficher plus (${formatCount(items.length - visible.length, "photo restante", "photos restantes")})`);
        more.type = "button";
        more.dataset.memberMore = "";
        more.addEventListener("click", () => { view.limit += MEMBER_PHOTO_PAGE_SIZE; paint(); root.querySelector("[data-member-more]")?.focus(); });
        children.push(more);
      }
    }

    children.push(element("h2", "section", "Gérer"));
    children.push(actionRow({ label: "Modifier la fiche", hint: "Nom, portrait", onClick: onEdit, dataset: "edit" }));
    if (identification?.configured) {
      children.push(actionRow({ label: "Remplacer la photo de référence", hint: "Si la reconnaissance se trompe souvent", onClick: onReplace, dataset: "replace" }));
    }
    if (identification && (identification.configured || identification.authorization === "active")) {
      const stop = element("button", "ui-button ui-button--danger", `Arrêter de reconnaître ${member.name}`);
      stop.type = "button";
      stop.dataset.memberAction = "stop";
      stop.addEventListener("click", onStop);
      children.push(stop);
    }
    children.push(element("p", "household-note", `L'image de la fiche illustre seulement la fiche : elle n'est jamais utilisée pour reconnaître ${member.name}.`));
    root.replaceChildren(...children);
  }

  function restoreTabFocus(id) {
    root.querySelector(`[data-tab="${id}"]`)?.focus();
  }

  paint();
  return { repaint: paint };
}
