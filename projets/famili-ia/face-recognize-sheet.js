import { describeReferenceFailure, plural } from "./identification-state.js";
import { createThumbnailGrid } from "./ui-components.js";

const PAGE = 24;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function checkbox(label) {
  const wrapper = element("label", "face-recognize__check");
  const input = document.createElement("input");
  input.type = "checkbox";
  wrapper.append(input, element("span", "", label));
  return { wrapper, input };
}

/**
 * Feuille « Reconnaître » (R4) : une personne, deux accords distincts (celui de la personne, puis celui de l'analyse de la
 * photo de référence), la confirmation « aucune personne mineure » (inchangée jusqu'à la levée FACE-009/018) et le choix de
 * la photo de référence. Les contrôles du moteur restent ceux de la session : profil adulte déclaré, exactement un visage
 * (FACE-021), création avant suppression de l'ancienne référence.
 *
 * - session : session d'identification ; listPhotos() : photos indexables [{ documentId, name, document }] ;
 * - readPhoto(documentId) : File de la copie de session ; thumbnailFor(photo) : aperçu local ou null ;
 * - grantNextTask() : l'accord d'analyse coché dans la feuille vaut accord de cette tâche (FACE-003), consommé une fois.
 */
export function createRecognizeSheet({ session, listPhotos, readPhoto, thumbnailFor = () => null, grantNextTask, container = document.body }) {
  async function open({ profileId = null, replace = false } = {}) {
    return new Promise(resolve => {
      const profiles = session.getEligibleProfiles();
      let selectedId = profiles.some(profile => profile.id === profileId) ? profileId : (profileId ? null : profiles[0]?.id ?? null);
      let chosen = null; // { documentId } ou { file }
      let busy = false;
      let done = false;

      const dialog = element("dialog", "ui-dialog face-recognize");
      dialog.dataset.faceRecognize = "";
      dialog.setAttribute("aria-labelledby", "face-recognize-title");
      const title = element("h2");
      title.id = "face-recognize-title";
      const intro = element("p", "household-note", "Choisissez une photo de face, sans personne d'autre : Famili-IA la retrouvera ensuite dans vos photos.");

      const who = document.createElement("select");
      who.className = "ui-input";
      who.dataset.faceRecognizeWho = "";
      who.append(...profiles.map(profile => {
        const option = element("option", "", profile.name);
        option.value = profile.id;
        return option;
      }));
      who.value = selectedId ?? "";
      const whoField = element("label", "face-experimental__field");
      whoField.append(element("span", "", "Qui ?"), who);
      whoField.hidden = profileId !== null;

      const agreements = element("fieldset", "face-recognize__group");
      agreements.append(element("legend", "", "Accords"));
      const adult = checkbox("Le titulaire a confirmé explicitement être majeur.");
      adult.input.dataset.faceRecognizeAdult = "";
      const person = checkbox("");
      person.input.dataset.faceRecognizePerson = "";
      const alreadyAuthorized = element("p", "household-note", "L'accord de cette personne est déjà enregistré ; vous pouvez le retirer à tout moment.");
      const analysis = checkbox("J'accepte que la photo choisie soit analysée sur cet appareil pour créer la photo de référence.");
      analysis.input.dataset.faceRecognizeAnalysis = "";
      const noMinors = checkbox("Je confirme que cette photo ne montre aucune personne mineure.");
      noMinors.input.dataset.faceRecognizeNoMinors = "";
      agreements.append(adult.wrapper, person.wrapper, alreadyAuthorized, analysis.wrapper, noMinors.wrapper);

      const photoGroup = element("fieldset", "face-recognize__group");
      photoGroup.append(element("legend", "", "Photo de référence"));
      const gridHost = element("div", "face-recognize__photos");
      const chosenLabel = element("p", "household-note");
      chosenLabel.setAttribute("role", "status");
      const fileInput = document.createElement("input");
      fileInput.type = "file";
      fileInput.accept = "image/jpeg,image/png";
      fileInput.hidden = true;
      fileInput.dataset.faceRecognizeFile = "";
      const fileButton = element("button", "ui-button ui-button--secondary", "Choisir un fichier…");
      fileButton.type = "button";
      photoGroup.append(gridHost, chosenLabel, fileButton, fileInput);
      const privacy = element("p", "household-note", "La photo n'est pas copiée : seule une empreinte chiffrée reste sur cet appareil. L'image de la fiche n'est jamais utilisée pour reconnaître la personne.");

      const status = element("p", "face-recognize__status");
      status.setAttribute("role", "alert");
      const cancel = element("button", "ui-button ui-button--secondary", "Annuler");
      cancel.type = "button";
      cancel.dataset.faceRecognizeCancel = "";
      const finish = element("button", "ui-button ui-button--primary", "Terminer");
      finish.type = "button";
      finish.dataset.faceRecognizeFinish = "";
      const actions = element("div", "ui-sheet__actions");
      actions.append(cancel, finish);
      dialog.append(title, intro, whoField, agreements, photoGroup, privacy, status, actions);

      const nameOf = () => profiles.find(profile => profile.id === selectedId)?.name ?? "cette personne";
      const isAuthorized = () => session.getAuthorizedProfiles().some(profile => profile.id === selectedId);

      let hasReference = false;
      let photoLimit = PAGE;
      function paintPhotos() {
        const photos = listPhotos();
        if (photos.length === 0) {
          gridHost.replaceChildren(element("p", "household-note", "Aucune photo importée disponible dans cette session : choisissez un fichier."));
          return;
        }
        const grid = createThumbnailGrid({
          label: "Photos importées",
          items: photos.slice(0, photoLimit).map(photo => ({ id: photo.documentId, label: photo.name, src: thumbnailFor(photo) })),
          onOpen: ({ id, label }) => {
            chosen = { documentId: id };
            fileInput.value = "";
            chosenLabel.textContent = `Photo choisie : ${label}`;
            grid.querySelectorAll(".ui-thumb").forEach(button => button.setAttribute("aria-pressed", String(button.dataset.thumbId === id)));
            update();
          }
        });
        grid.dataset.mode = "choose";
        grid.querySelectorAll(".ui-thumb").forEach(button => button.setAttribute("aria-pressed", String(chosen?.documentId === button.dataset.thumbId)));
        const nodes = [grid];
        if (photos.length > photoLimit) {
          const more = element("button", "ui-button ui-button--text", `Afficher plus (${plural(photos.length - photoLimit, "photo restante", "photos restantes")})`);
          more.type = "button";
          more.addEventListener("click", () => { photoLimit += PAGE; paintPhotos(); });
          nodes.push(more);
        }
        gridHost.replaceChildren(...nodes);
      }

      async function refreshProfileState() {
        selectedId = who.value || null;
        hasReference = selectedId ? (await session.getReferenceProfiles()).some(profile => profile.id === selectedId) : false;
        const wasReplace = replace || hasReference;
        title.textContent = !selectedId ? "Reconnaître une personne" : wasReplace ? `Nouvelle photo de référence pour ${nameOf()}` : `Reconnaître ${nameOf()}`;
        person.wrapper.lastChild.textContent = `J'ai l'accord de ${nameOf()} pour que Famili-IA la reconnaisse dans mes photos.`;
        const authorized = selectedId ? isAuthorized() : false;
        person.wrapper.hidden = authorized;
        alreadyAuthorized.hidden = !authorized;
        adult.wrapper.hidden = authorized || !selectedId || !session.requiresAdultConfirmation(selectedId);
        update();
      }

      function update() {
        const authorized = selectedId ? isAuthorized() : false;
        const ready = Boolean(selectedId) && Boolean(chosen)
          && (authorized || (person.input.checked && (adult.wrapper.hidden || adult.input.checked)))
          && analysis.input.checked && noMinors.input.checked && !busy;
        finish.disabled = !ready;
      }

      function close(result) {
        if (done) return;
        done = true;
        if (dialog.open) dialog.close();
        dialog.remove();
        resolve(result);
      }

      who.addEventListener("change", () => { person.input.checked = false; adult.input.checked = false; void refreshProfileState(); });
      for (const input of [adult.input, person.input, analysis.input, noMinors.input]) input.addEventListener("change", update);
      fileButton.addEventListener("click", () => fileInput.click());
      fileInput.addEventListener("change", () => {
        const file = fileInput.files?.[0];
        if (!file) return;
        chosen = { file };
        chosenLabel.textContent = `Fichier choisi : ${file.name}`;
        gridHost.querySelectorAll(".ui-thumb").forEach(button => button.setAttribute("aria-pressed", "false"));
        update();
      });
      cancel.addEventListener("click", () => close(false));
      dialog.addEventListener("cancel", event => { event.preventDefault(); if (!busy) close(false); });
      dialog.addEventListener("close", () => close(false));

      finish.addEventListener("click", async () => {
        if (finish.disabled) return;
        busy = true;
        status.textContent = "";
        finish.disabled = true;
        const noMinorsConfirmed = noMinors.input.checked;
        try {
          if (!isAuthorized()) {
            await session.authorizeProfile(selectedId, {
              individuallyAuthorized: person.input.checked,
              adultConfirmedByHolder: !adult.wrapper.hidden && adult.input.checked
            });
          }
          const file = chosen.file ?? await readPhoto(chosen.documentId);
          grantNextTask(true);
          const replacing = (await session.getReferenceProfiles()).some(profile => profile.id === selectedId);
          if (replacing) await session.replaceReference({ profileId: selectedId, file, noMinorsConfirmed });
          else await session.enrollReference({ profileId: selectedId, file, noMinorsConfirmed });
          close({ profileId: selectedId, replaced: replacing });
        } catch (error) {
          status.textContent = describeReferenceFailure(error);
          busy = false;
          update();
        } finally {
          grantNextTask(false);
        }
      });

      container.append(dialog);
      paintPhotos();
      void refreshProfileState().then(() => dialog.showModal());
    });
  }
  return { open };
}
