import { plural, selectAnalysisScope } from "./identification-state.js";
import { createThumbnailGrid } from "./ui-components.js";

const PAGE = 24;
const SCOPE_LABELS = { new: "Les nouvelles", import: "Un import…", selection: "Ma sélection…", all: "Toutes" };

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** Jour d'import d'une photo (AAAA-MM-JJ), ou null : sert à regrouper « un import » sans nouvelle donnée. */
export const importKey = document_ => (typeof document_?.importedAt === "string" && /^\d{4}-\d{2}-\d{2}/.test(document_.importedAt)
  ? document_.importedAt.slice(0, 10) : null);

const formatDay = day => day.split("-").reverse().join("/");

/**
 * Feuille « Autoriser cette analyse » (R5) : périmètre, rappels, une case d'accord valable pour cette analyse seulement
 * (FACE-003) et la confirmation « aucune personne mineure » (conservée jusqu'à la levée FACE-009/018).
 * Aucune case par photo par défaut : « Ma sélection… » n'est qu'une option. Aucun octet n'est lu ici.
 * `listPhotos()` : photos indexables [{ documentId, name, hash, importId, document }].
 * Résout { scope, photoIds, noMinorsConfirmed } ou null si l'utilisateur annule.
 */
export function createAnalyzeSheet({ listPhotos, thumbnailFor = () => null, container = document.body }) {
  function open({ scope: initialScope = "new", analyzedHashes = [] } = {}) {
    return new Promise(resolve => {
      const photos = listPhotos().map(photo => ({ id: photo.documentId, hash: photo.hash, importId: photo.importId, name: photo.name, document: photo.document }));
      let scope = initialScope;
      let importId = null;
      let selected = new Set();
      let photoLimit = PAGE;
      let done = false;

      const dialog = element("dialog", "ui-dialog face-analyze");
      dialog.dataset.faceAnalyzeSheet = "";
      dialog.setAttribute("aria-labelledby", "face-analyze-title");
      const title = element("h2", "", "Autoriser cette analyse");
      title.id = "face-analyze-title";

      const scopeGroup = element("div", "face-analyze__scopes");
      scopeGroup.setAttribute("role", "group");
      scopeGroup.setAttribute("aria-label", "Photos à analyser");
      const detail = element("div", "face-analyze__detail");

      const reminders = element("ul", "ui-sheet__list");
      [
        "L'analyse se fait sur cet appareil : aucune photo n'est envoyée.",
        "Seules les personnes que vous avez enregistrées sont reconnues ; les autres visages restent non identifiés.",
        "Vous pouvez corriger, annuler cette analyse ou arrêter de reconnaître quelqu'un à tout moment."
      ].forEach(text => reminders.append(element("li", "", text)));

      const agree = document.createElement("input");
      agree.type = "checkbox";
      agree.dataset.faceAnalyzeAgree = "";
      const agreeLabel = element("label", "face-recognize__check");
      agreeLabel.append(agree, element("span", "", "J'autorise cette analyse. Mon accord ne vaut que pour cette fois."));
      const noMinors = document.createElement("input");
      noMinors.type = "checkbox";
      noMinors.dataset.faceAnalyzeNoMinors = "";
      const noMinorsLabel = element("label", "face-recognize__check");
      noMinorsLabel.append(noMinors, element("span", "", "Je confirme que les photos analysées ne montrent aucune personne mineure."));

      const cancel = element("button", "ui-button ui-button--secondary", "Annuler");
      cancel.type = "button";
      cancel.dataset.faceAnalyzeCancel = "";
      const go = element("button", "ui-button ui-button--primary");
      go.type = "button";
      go.dataset.faceAnalyzeGo = "";
      const actions = element("div", "ui-sheet__actions");
      actions.append(cancel, go);
      dialog.append(title, scopeGroup, detail, reminders, agreeLabel, noMinorsLabel, actions);

      const result = () => selectAnalysisScope({ photos, analyzedHashes, scope, importId: importId ?? undefined, selectedIds: [...selected] });

      function paintScopes() {
        const available = ["new", "import", "selection", ...(initialScope === "all" ? ["all"] : [])];
        scopeGroup.replaceChildren(...available.map(key => {
          const button = element("button", "ui-photo-tab", key === "new"
            ? `${SCOPE_LABELS.new} (${selectAnalysisScope({ photos, analyzedHashes, scope: "new" }).total})`
            : SCOPE_LABELS[key]);
          button.type = "button";
          button.dataset.scope = key;
          button.setAttribute("aria-pressed", String(key === scope));
          button.addEventListener("click", () => { scope = key; paintScopes(); paintDetail(); update(); });
          return button;
        }));
      }

      function paintDetail() {
        detail.replaceChildren();
        if (scope === "import") {
          const days = [...new Set(photos.map(photo => photo.importId).filter(Boolean))].sort().reverse();
          if (days.length === 0) {
            detail.append(element("p", "household-note", "Aucun import identifiable parmi les photos disponibles."));
            return;
          }
          const select = document.createElement("select");
          select.className = "ui-input";
          select.dataset.faceAnalyzeImport = "";
          const none = element("option", "", "Choisir un import");
          none.value = "";
          select.append(none, ...days.map(day => {
            const option = element("option", "", `Importées le ${formatDay(day)} (${plural(photos.filter(photo => photo.importId === day).length, "photo", "photos")})`);
            option.value = day;
            return option;
          }));
          select.value = importId ?? "";
          select.addEventListener("change", () => { importId = select.value || null; update(); });
          detail.append(select);
        } else if (scope === "selection") {
          if (photos.length === 0) {
            detail.append(element("p", "household-note", "Aucune photo importée disponible dans cette session."));
            return;
          }
          const grid = createThumbnailGrid({
            label: "Photos à analyser",
            selectable: true,
            selected: [...selected],
            items: photos.slice(0, photoLimit).map(photo => ({ id: photo.id, label: photo.name, src: thumbnailFor(photo) })),
            onChange: set => { selected = set; update(); }
          });
          grid.dataset.mode = "choose";
          const wrapper = element("div", "face-recognize__photos");
          wrapper.append(grid);
          detail.append(wrapper);
          if (photos.length > photoLimit) {
            const more = element("button", "ui-button ui-button--text", `Afficher plus (${plural(photos.length - photoLimit, "photo restante", "photos restantes")})`);
            more.type = "button";
            more.addEventListener("click", () => { photoLimit += PAGE; paintDetail(); });
            detail.append(more);
          }
        }
      }

      function update() {
        const { total } = result();
        go.textContent = total > 0 ? `Analyser ${plural(total, "photo", "photos")}` : "Aucune photo à analyser";
        go.disabled = total === 0 || !agree.checked || !noMinors.checked;
      }

      function close(value) {
        if (done) return;
        done = true;
        if (dialog.open) dialog.close();
        dialog.remove();
        resolve(value);
      }

      agree.addEventListener("change", update);
      noMinors.addEventListener("change", update);
      cancel.addEventListener("click", () => close(null));
      dialog.addEventListener("close", () => close(null));
      go.addEventListener("click", () => {
        if (go.disabled) return;
        const { scope: chosenScope, photoIds } = result();
        close({ scope: chosenScope, photoIds, noMinorsConfirmed: noMinors.checked });
      });

      container.append(dialog);
      paintScopes();
      paintDetail();
      update();
      dialog.showModal();
    });
  }
  return { open };
}
