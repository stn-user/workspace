import { Capacitor } from "@capacitor/core";
import { FACE_EXPERIMENTAL_CONFIG, FACE_EXPERIMENTAL_ENABLED } from "./face-experimental-config.js";
import { createFaceExperimentalSession } from "./face-experimental-integration.js";
import { createFaceTaskPanel } from "./face-task-panel.js";
import { createAndroidFaceVault } from "./face-vault-android.js";
import {
  NON_INDEXABLE_REASONS,
  createSelectionDescriptors,
  listIndexablePhotos
} from "./family-memory-indexing.js";

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function createTaskConsentPrompt() {
  const dialog = document.querySelector("#face-consent-dialog");
  if (!dialog) throw new Error("Le dialogue de consentement facial est indisponible.");
  dialog.querySelector("[data-face-consent-purpose]").textContent =
    "Version d'évaluation : les visages des photos choisies sont analysés sur cet appareil pour vous proposer des personnes autorisées. Aucune photo ni aucun gabarit ne quitte l'appareil.";
  dialog.querySelector("[data-face-consent-results]").textContent =
    "Vous recevez au plus trois propositions par visage et vous les confirmez ou les refusez. Rien n'est associé sans votre action. La fiabilité n'est pas encore qualifiée.";
  const acknowledge = dialog.querySelector("[data-face-consent-acknowledge]");
  const accept = dialog.querySelector("[data-face-consent-accept]");
  const refuse = dialog.querySelector("[data-face-consent-refuse]");
  const close = dialog.querySelector("[data-face-consent-close]");
  const scope = dialog.querySelector("[data-face-consent-scope]");

  return ({ scopeLabel, signal }) => new Promise(resolve => {
    let settled = false;
    const cleanup = () => {
      acknowledge.removeEventListener("change", updateAccept);
      accept.removeEventListener("click", acceptTask);
      refuse.removeEventListener("click", refuseTask);
      close.removeEventListener("click", refuseTask);
      dialog.removeEventListener("close", closeTask);
      signal?.removeEventListener("abort", refuseTask);
    };
    const finish = decision => {
      if (settled) return;
      settled = true;
      cleanup();
      if (dialog.open) dialog.close();
      resolve(decision);
    };
    const updateAccept = () => {
      accept.disabled = !acknowledge.checked;
    };
    const acceptTask = () => {
      if (acknowledge.checked) finish("granted");
    };
    const refuseTask = () => finish("refused");
    const closeTask = () => finish("refused");

    acknowledge.checked = false;
    updateAccept();
    scope.textContent = scopeLabel;
    acknowledge.addEventListener("change", updateAccept);
    accept.addEventListener("click", acceptTask);
    refuse.addEventListener("click", refuseTask);
    close.addEventListener("click", refuseTask);
    dialog.addEventListener("close", closeTask, { once: true });
    signal?.addEventListener("abort", refuseTask, { once: true });
    if (signal?.aborted) {
      finish("refused");
      return;
    }
    dialog.showModal();
  });
}

function appendLabeledControl(parent, title, control) {
  const label = makeElement("label", "face-experimental__field");
  label.append(makeElement("span", "", title), control);
  parent.append(label);
}

const STEP_LABELS = {
  preparing: "Préparation du moteur local",
  "loading-references": "Chargement des références autorisées",
  analyzing: "Analyse photo par photo"
};

const PHOTO_ERROR_LABELS = {
  "size-mismatch": "taille réelle différente de la taille annoncée",
  "task-size-limit": "plafond de 500 Mo de la tâche atteint",
  "read-failed": "lecture impossible",
  unavailable: "copie indisponible dans cette session"
};

const photoErrorLabel = reason => PHOTO_ERROR_LABELS[reason] ?? `photo illisible ou hors limites (${String(reason)})`;

export async function mountFaceExperimental({
  root, members = [], getMembers = null, persistAuthorization = null, guardNewUse = null,
  getInventoryDocuments = () => [], assetProviders, subscribeMemberDeleted
} = {}) {
  if (!FACE_EXPERIMENTAL_ENABLED || !root) return null;
  if (typeof assetProviders?.describe !== "function") {
    throw new TypeError("Le fournisseur d'octets des photos locales est requis.");
  }

  const vault = createAndroidFaceVault({ platform: Capacitor.getPlatform() });
  const photoNames = new Map();
  const reachedSteps = new Set();
  let taskPanel = null;
  let taskStepList = null;
  let taskErrorList = null;
  const onTaskEvent = event => {
    if (!taskPanel) return;
    if (event.type === "state") taskPanel.onState(event);
    else if (event.type === "progress") taskPanel.onProgress(event);
    else if (event.type === "step") {
      reachedSteps.add(event.step);
      taskStepList.replaceChildren(...Object.entries(STEP_LABELS)
        .filter(([step]) => reachedSteps.has(step))
        .map(([, label]) => makeElement("li", "", label)));
    } else if (event.type === "photo" && event.status === "skipped") {
      taskErrorList.append(makeElement("li", "",
        `${photoNames.get(event.photoId) ?? "Photo"} — ignorée : ${photoErrorLabel(event.reason)}`));
    }
  };
  const session = createFaceExperimentalSession({
    members,
    vault,
    ask: createTaskConsentPrompt(),
    config: FACE_EXPERIMENTAL_CONFIG,
    onTaskEvent,
    persistAuthorization,
    guardNewUse
  });
  root.hidden = false;
  root.replaceChildren();

  const panel = makeElement("section", "ui-card face-experimental");
  panel.setAttribute("aria-labelledby", "face-experimental-title");
  panel.append(
    makeElement("p", "eyebrow", "FAMILLE · VERSION D'ÉVALUATION"),
    makeElement("h2", "", "Retrouver vos proches dans vos souvenirs"),
    makeElement("p", "face-experimental__warning",
      "Traitement local sur cet appareil : aucune photo ni aucun gabarit n'est envoyé. Famili-IA vous propose des personnes, vous confirmez ou vous refusez : rien n'est associé sans votre action. La fiabilité n'est pas encore qualifiée et les scores affichés sont indicatifs.")
  );
  panel.querySelector("h2").id = "face-experimental-title";

  const adultOnly = document.createElement("input");
  adultOnly.type = "checkbox";
  adultOnly.dataset.faceNoMinors = "";
  const adultOnlyLabel = makeElement("label", "face-experimental__check");
  adultOnlyLabel.append(adultOnly, document.createTextNode(
    "Je confirme que les photos choisies pour cette tâche ne montrent aucune personne mineure."
  ));
  panel.append(adultOnlyLabel);

  const profileSection = makeElement("fieldset", "face-experimental__group");
  profileSection.append(makeElement("legend", "", "1. Une personne et sa photo de référence"));
  profileSection.append(makeElement("p", "face-experimental__hint",
    "La photo de référence se choisit ici, séparément de l'image qui illustre la fiche, laquelle n'est jamais utilisée pour identifier la personne."));
  const profileSelect = document.createElement("select");
  profileSelect.className = "ui-input";
  profileSelect.dataset.faceProfile = "";
  appendLabeledControl(profileSection, "Profil", profileSelect);

  const adultConfirmation = document.createElement("input");
  adultConfirmation.type = "checkbox";
  adultConfirmation.dataset.faceAdultConfirmation = "";
  const adultConfirmationLabel = makeElement("label", "face-experimental__check");
  adultConfirmationLabel.append(adultConfirmation, document.createTextNode(
    "Le titulaire a confirmé explicitement être majeur."
  ));
  profileSection.append(adultConfirmationLabel);

  const individualConsent = document.createElement("input");
  individualConsent.type = "checkbox";
  individualConsent.dataset.faceIndividualAuthorization = "";
  const individualLabel = makeElement("label", "face-experimental__check");
  individualLabel.append(individualConsent, document.createTextNode(
    "Je confirme disposer de l'autorisation individuelle de cette personne."
  ));
  profileSection.append(individualLabel);

  const authorizeButton = makeElement("button", "ui-button ui-button--secondary", "Enregistrer l'autorisation de cette personne");
  authorizeButton.type = "button";
  authorizeButton.dataset.faceAuthorize = "";
  profileSection.append(authorizeButton);

  const referenceInput = document.createElement("input");
  referenceInput.type = "file";
  referenceInput.accept = "image/jpeg,image/png";
  referenceInput.dataset.faceReference = "";
  appendLabeledControl(profileSection, "Photo de référence (cette personne seule, adulte)", referenceInput);
  const enrollButton = makeElement("button", "ui-button", "Créer la référence sur cet appareil");
  enrollButton.type = "button";
  enrollButton.dataset.faceEnroll = "";
  profileSection.append(enrollButton);
  panel.append(profileSection);

  const analysisSection = makeElement("fieldset", "face-experimental__group");
  analysisSection.append(makeElement("legend", "", "2. Photos à analyser"));
  analysisSection.append(makeElement("p", "face-experimental__hint",
    "Seules les photos importées pendant cette session, dont la copie est encore disponible, peuvent être analysées. Aucune photo n'est lue avant votre accord pour la tâche."));
  const photoList = makeElement("ul", "face-experimental__photo-choices");
  photoList.dataset.facePhotos = "";
  photoList.setAttribute("aria-label", "Photos indexables");
  const skippedList = makeElement("ul", "face-experimental__photo-skipped");
  skippedList.dataset.faceSkipped = "";
  skippedList.setAttribute("aria-label", "Photos non indexables");
  const refreshPhotosButton = makeElement("button", "ui-button ui-button--secondary", "Actualiser la liste");
  refreshPhotosButton.type = "button";
  const analyzeButton = makeElement("button", "ui-button", "Proposer des personnes");
  analyzeButton.type = "button";
  analyzeButton.dataset.faceAnalyze = "";
  analysisSection.append(photoList, skippedList, refreshPhotosButton, analyzeButton);
  panel.append(analysisSection);

  const taskPanelElement = makeElement("section", "face-experimental__task");
  taskPanelElement.hidden = true;
  taskPanelElement.setAttribute("aria-label", "Suivi de la tâche d'indexation");
  const taskStatus = makeElement("p", "face-experimental__task-status");
  taskStatus.dataset.faceTaskStatus = "";
  taskStatus.setAttribute("role", "status");
  taskStatus.setAttribute("aria-live", "polite");
  const taskSteps = makeElement("ol", "face-experimental__steps");
  taskSteps.setAttribute("aria-label", "Étapes exécutées");
  const taskProgress = makeElement("p", "face-experimental__task-progress");
  taskProgress.dataset.faceTaskProgress = "";
  const taskErrors = makeElement("ul", "face-experimental__task-errors");
  taskErrors.setAttribute("aria-label", "Photos ignorées ou en erreur");
  const cancelTaskButton = makeElement("button", "ui-button ui-button--secondary", "Annuler la tâche");
  cancelTaskButton.type = "button";
  cancelTaskButton.dataset.faceTaskCancel = "";
  taskPanelElement.append(taskStatus, taskSteps, taskProgress, taskErrors, cancelTaskButton);
  panel.append(taskPanelElement);
  taskPanel = createFaceTaskPanel(taskPanelElement);
  taskStepList = taskSteps;
  taskErrorList = taskErrors;

  const withdrawButton = makeElement("button", "ui-button ui-button--secondary", "Retirer l'autorisation de cette personne et supprimer sa référence");
  withdrawButton.type = "button";
  withdrawButton.dataset.faceWithdraw = "";
  panel.append(withdrawButton);
  const purgeButton = makeElement("button", "ui-button ui-button--secondary", "Tout supprimer : références et associations");
  purgeButton.type = "button";
  purgeButton.dataset.facePurge = "";
  panel.append(purgeButton);
  const status = makeElement("p", "face-experimental__status");
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  status.setAttribute("aria-atomic", "true");
  panel.append(status);
  const associationsHeading = makeElement("h3", "", "Associations confirmées");
  const associationsStatus = makeElement("p", "face-experimental__status");
  associationsStatus.setAttribute("role", "status");
  associationsStatus.setAttribute("aria-live", "polite");
  const associationList = makeElement("ul", "face-experimental__associations");
  associationList.dataset.faceAssociations = "";
  associationList.setAttribute("aria-label", "Associations de visages confirmées");
  panel.append(associationsHeading, associationsStatus, associationList);

  const resultList = makeElement("ul", "face-experimental__results");
  resultList.setAttribute("aria-label", "Suggestions de cette session");
  panel.append(resultList);
  root.append(panel);
  let busy = false;
  let withdrawing = false;

  let controlUpdate = 0;
  async function updateControls() {
    const update = ++controlUpdate;
    const selectedProfile = profileSelect.value;
    const eligible = session.getEligibleProfiles();
    const authorized = session.getAuthorizedProfiles().some(profile => profile.id === selectedProfile);
    const references = await session.getReferenceProfiles();
    if (update !== controlUpdate) return;
    const hasReference = references.length > 0;
    adultConfirmationLabel.hidden = !session.requiresAdultConfirmation(selectedProfile);
    authorizeButton.disabled = busy || !selectedProfile || !eligible.some(profile => profile.id === selectedProfile)
      || adultConfirmationLabel.hidden === false && !adultConfirmation.checked;
    enrollButton.disabled = busy || !authorized || !referenceInput.files?.length;
    analyzeButton.disabled = busy || !hasReference || selectedPhotoIds().length === 0;
  }

  const selectedPhotoIds = () => [...photoList.querySelectorAll("input:checked")].map(input => input.value);

  // Classement sans lecture d'octets : seules les métadonnées du fournisseur sont consultées.
  function refreshPhotoChoices() {
    const kept = new Set(selectedPhotoIds());
    const { indexable, nonIndexable } = listIndexablePhotos(getInventoryDocuments(), assetProviders);
    photoList.replaceChildren(...indexable.map(photo => {
      const item = makeElement("li");
      const label = makeElement("label", "face-experimental__check");
      const input = document.createElement("input");
      input.type = "checkbox";
      input.value = photo.documentId;
      input.checked = kept.has(photo.documentId);
      input.addEventListener("change", updateControlsSafely);
      label.append(input, document.createTextNode(` ${photo.name}`));
      item.append(label);
      return item;
    }));
    if (indexable.length === 0) photoList.append(makeElement("li", "", "Aucune photo indexable pour le moment."));
    skippedList.replaceChildren(...nonIndexable.map(photo =>
      makeElement("li", "", `${photo.name} — non indexable : ${NON_INDEXABLE_REASONS[photo.reason]}`)));
    updateControlsSafely();
  }

  function refreshProfiles() {
    if (getMembers) session.syncMembers(getMembers());
    void renderAssociations().catch(showError);
    const selected = profileSelect.value;
    const eligible = session.getEligibleProfiles();
    profileSelect.replaceChildren();
    const placeholder = makeElement("option", "", eligible.length
      ? "Choisir un profil"
      : "Aucun profil admissible");
    placeholder.value = "";
    profileSelect.append(placeholder);
    for (const profile of eligible) {
      const option = makeElement("option", "", profile.name);
      option.value = profile.id;
      profileSelect.append(option);
    }
    if (eligible.some(profile => profile.id === selected)) profileSelect.value = selected;
    void updateControls().catch(showError);
  }

  function renderSuggestions() {
    const names = new Map(session.getEligibleProfiles().map(profile => [profile.id, profile.name]));
    resultList.replaceChildren();
    for (const photo of session.getSuggestions()) {
      const photoItem = makeElement("li", "face-experimental__photo");
      photoItem.append(makeElement("h3", "", photoNames.get(photo.photoId) ?? "Photo sélectionnée"));
      if (photo.faces.length === 0) {
        photoItem.append(makeElement("p", "", "Aucun visage détecté."));
      }
      for (const face of photo.faces) {
        const faceItem = makeElement("div", "face-experimental__suggestion");
        if (face.dismissed) {
          faceItem.append(makeElement("p", "", `Visage ${face.faceNumber} : proposition refusée.`));
        } else if (face.status !== "suggestion") {
          faceItem.append(makeElement("p", "", `Visage ${face.faceNumber} : aucune proposition.`));
        } else {
          faceItem.append(makeElement("p", "", `Visage ${face.faceNumber} : ${face.candidates.length} proposition(s), score indicatif non calibré.`));
          for (const candidate of face.candidates) {
            const candidateName = names.get(candidate.profileId) || "un profil autorisé";
            faceItem.append(makeElement("p", "", `${candidateName} — score ${String(candidate.score)}`));
            const confirmButton = makeElement("button", "ui-button ui-button--secondary",
              face.confirmedProfileId === candidate.profileId ? "Association confirmée" : `Confirmer ${candidateName}`);
            confirmButton.type = "button";
            confirmButton.disabled = Boolean(face.confirmedProfileId);
            confirmButton.addEventListener("click", async () => {
              confirmButton.disabled = true;
            try {
              await session.confirmSuggestion(photo.photoId, face.faceNumber, candidate.profileId);
              status.textContent = "Association enregistrée sur cet appareil après votre confirmation.";
              renderSuggestions();
              void renderAssociations().catch(showError);
            } catch (error) {
              confirmButton.disabled = false;
              status.textContent = error instanceof Error ? error.message : "La confirmation n'a pas abouti.";
            }
          });
            faceItem.append(confirmButton);
          }
          if (!face.confirmedProfileId) {
            const refuseButton = makeElement("button", "ui-button ui-button--secondary", "Aucune de ces personnes");
            refuseButton.type = "button";
            refuseButton.dataset.faceRefuse = "";
            refuseButton.setAttribute("aria-label", `Refuser les propositions pour le visage ${face.faceNumber}`);
            refuseButton.addEventListener("click", async () => {
              refuseButton.disabled = true;
              try {
                await session.rejectSuggestion(photo.photoId, face.faceNumber);
                status.textContent = "Proposition refusée ; aucune association n'a été écrite.";
                renderSuggestions();
              } catch (error) {
                refuseButton.disabled = false;
                status.textContent = error instanceof Error ? error.message : "Le refus n'a pas abouti.";
              }
            });
            faceItem.append(refuseButton);
          }
        }
        photoItem.append(faceItem);
      }
      resultList.append(photoItem);
    }
  }

  // Consultation, retrait et correction des associations confirmées : aucun score ni gabarit affiché.
  async function renderAssociations() {
    const names = new Map(session.getEligibleProfiles().map(profile => [profile.id, profile.name]));
    const authorizedProfiles = session.getAuthorizedProfiles();
    const photosByHash = new Map(getInventoryDocuments()
      .filter(document => typeof document.sourceContentHash === "string")
      .map(document => [document.sourceContentHash.replace(/^sha256:/, ""), document.name || document.originalName || "Photo"]));
    const associations = await session.listAssociations();
    associationList.replaceChildren(...associations.map(association => {
      const person = names.get(association.profileId) ?? "Profil autorisé";
      const photo = photosByHash.get(association.documentId) ?? "Photo hors de cette session";
      const item = makeElement("li", "face-experimental__association");
      item.append(makeElement("p", "",
        `${photo}, visage ${association.faceNumber} : ${person} — proposée par Famili-IA, confirmée par vous.`));
      const selectId = `face-correct-${association.documentId.slice(0, 8)}-${association.faceNumber}`;
      const select = document.createElement("select");
      select.id = selectId;
      select.className = "ui-input";
      const placeholder = makeElement("option", "", "Choisir la personne correcte");
      placeholder.value = "";
      select.append(placeholder, ...authorizedProfiles.filter(profile => profile.id !== association.profileId).map(profile => {
        const option = makeElement("option", "", profile.name);
        option.value = profile.id;
        return option;
      }));
      const selectLabel = makeElement("label", "face-experimental__field");
      selectLabel.htmlFor = selectId;
      selectLabel.append(makeElement("span", "", `Personne correcte pour ${photo}, visage ${association.faceNumber}`), select);
      const act = (button, action, message) => button.addEventListener("click", async () => {
        try {
          await action();
          associationsStatus.textContent = message;
          await renderAssociations();
          renderSuggestions();
        } catch (error) {
          associationsStatus.textContent = error instanceof Error ? error.message : "L'action n'a pas abouti.";
        }
      });
      const correct = makeElement("button", "ui-button ui-button--secondary", "Corriger");
      correct.type = "button";
      correct.setAttribute("aria-label", `Corriger l'association de ${person} sur ${photo}`);
      act(correct, () => (select.value
        ? session.correctAssociation({ documentId: association.documentId, faceNumber: association.faceNumber, wrongProfileId: association.profileId, rightProfileId: select.value })
        : Promise.reject(new Error("Choisissez la personne correcte avant de corriger."))),
      "Association corrigée ; vos annotations manuelles n'ont pas été modifiées.");
      const reject = makeElement("button", "ui-button ui-button--secondary", "Rejeter");
      reject.type = "button";
      reject.setAttribute("aria-label", `Rejeter l'attribution de ${person} sur ${photo}`);
      act(reject, () => session.correctAssociation({ documentId: association.documentId, faceNumber: association.faceNumber, wrongProfileId: association.profileId }),
        "Attribution rejetée ; elle ne sera pas reproposée pour ce visage.");
      const remove = makeElement("button", "ui-button ui-button--secondary", "Supprimer");
      remove.type = "button";
      remove.setAttribute("aria-label", `Supprimer l'association de ${person} sur ${photo}`);
      act(remove, () => session.removeAssociation(association.documentId, association.faceNumber),
        "Association supprimée ; vos annotations manuelles n'ont pas été modifiées.");
      item.append(selectLabel, correct, reject, remove);
      return item;
    }));
    if (associations.length === 0) associationList.append(makeElement("li", "", "Aucune association confirmée."));
  }

  function showError(error) {
    status.textContent = error instanceof Error
      ? error.message
      : "L'opération n'a pas abouti.";
  }

  const updateControlsSafely = () => {
    void updateControls().catch(showError);
  };
  profileSelect.addEventListener("change", () => {
    adultConfirmation.checked = false;
    individualConsent.checked = false;
    updateControlsSafely();
  });
  adultConfirmation.addEventListener("change", updateControlsSafely);
  referenceInput.addEventListener("change", updateControlsSafely);
  photoList.addEventListener("change", updateControlsSafely);
  refreshPhotosButton.addEventListener("click", refreshPhotoChoices);
  authorizeButton.addEventListener("click", async () => {
    const profileId = profileSelect.value;
    const individuallyAuthorized = individualConsent.checked;
    const adultConfirmedByHolder = adultConfirmation.checked;
    individualConsent.checked = false;
    adultConfirmation.checked = false;
    if (busy) return;
    try {
      await session.authorizeProfile(profileId, { individuallyAuthorized, adultConfirmedByHolder });
      status.textContent = "Autorisation enregistrée sur cet appareil ; vous pouvez la retirer à tout moment.";
      updateControlsSafely();
    } catch (error) {
      showError(error);
    }
  });
  enrollButton.addEventListener("click", async () => {
    const profileId = profileSelect.value;
    const file = referenceInput.files?.[0];
    const noMinorsConfirmed = adultOnly.checked;
    adultOnly.checked = false;
    referenceInput.value = "";
    if (busy) return;
    busy = true;
    updateControlsSafely();
    status.textContent = "Création de la référence sur cet appareil en cours.";
    try {
      await session.enrollReference({ profileId, file, noMinorsConfirmed });
      status.textContent = "Référence créée sur cet appareil ; la fiche et la photo originale n'ont pas été modifiées.";
    } catch (error) {
      showError(error);
    } finally {
      busy = false;
      updateControlsSafely();
    }
  });
  analyzeButton.addEventListener("click", async () => {
    const selectedIds = selectedPhotoIds();
    photoList.querySelectorAll("input").forEach(input => { input.checked = false; });
    const noMinorsConfirmed = adultOnly.checked;
    adultOnly.checked = false;
    if (busy) return;
    busy = true;
    updateControlsSafely();
    status.textContent = "Analyse locale en cours ; les propositions ne sont pas des associations.";
    try {
      const files = createSelectionDescriptors(selectedIds, getInventoryDocuments(), assetProviders);
      photoNames.clear();
      for (const photo of listIndexablePhotos(getInventoryDocuments(), assetProviders).indexable) {
        if (selectedIds.includes(photo.documentId)) photoNames.set(photo.documentId, photo.name);
      }
      reachedSteps.clear();
      taskStepList.replaceChildren();
      taskErrorList.replaceChildren();
      taskPanel.attach(() => session.cancelSuggestions());
      const summary = await session.startSuggestions(files, { noMinorsConfirmed });
      const skipped = summary.skipped ?? 0;
      status.textContent = `Traitement terminé pour ${summary.completed} photo${summary.completed === 1 ? "" : "s"}${skipped ? `, dont ${skipped} ignorée${skipped === 1 ? "" : "s"} (voir le suivi)` : ""} ; les associations attendent votre confirmation.`;
    } catch (error) {
      if (error?.code === "cancelled") {
        status.textContent = "Tâche annulée : aucune photo supplémentaire n'a été analysée.";
      } else {
        showError(error);
      }
    } finally {
      renderSuggestions();
      busy = false;
      updateControlsSafely();
    }
  });
  withdrawButton.addEventListener("click", async () => {
    const profileId = profileSelect.value;
    if (!profileId || withdrawing) return;
    withdrawing = true;
    withdrawButton.disabled = true;
    try {
      const { cancelledTasks, vaultReferences, associations, errors } = await session.withdrawProfile(profileId);
      individualConsent.checked = false;
      adultConfirmation.checked = false;
      status.textContent = errors.length
        ? "Le profil est invalidé, mais la purge de ses dérivés a échoué en partie ; relancez le retrait pour la reprendre."
        : `Autorisation retirée : ${cancelledTasks} tâche(s) annulée(s), ${vaultReferences} référence(s) du coffre et ${associations} suggestion(s) de la session purgées. Vos annotations manuelles et vos photos ne sont pas modifiées.`;
      renderSuggestions();
      refreshProfiles();
    } catch (error) {
      showError(error);
    } finally {
      withdrawing = false;
      withdrawButton.disabled = false;
    }
  });
  purgeButton.addEventListener("click", async () => {
    try {
      const { removedTemplates, removedAssociations, removedSuggestions } = await session.purge();
      adultOnly.checked = false;
      individualConsent.checked = false;
      adultConfirmation.checked = false;
      referenceInput.value = "";
      resultList.replaceChildren();
      status.textContent = `${removedTemplates} gabarit(s), ${removedAssociations} association(s) et ${removedSuggestions} résultat(s) supprimés du coffre ou de la session. Les originaux ne sont pas supprimés.`;
      refreshProfiles();
    } catch (error) {
      showError(error);
    }
  });
  refreshProfiles();
  refreshPhotoChoices();
  // Les fiches ajoutées, renommées ou supprimées dans Famille apparaissent dans la liste des personnes.
  const memberListElement = document.querySelector("#member-list");
  if (memberListElement) new MutationObserver(() => refreshProfiles()).observe(memberListElement, { childList: true });
  // Les photos importées depuis la dernière visite apparaissent à l'ouverture de Famille.
  const familyViewElement = document.querySelector("#view-famille");
  if (familyViewElement) {
    new MutationObserver(() => { if (!familyViewElement.hidden) refreshPhotoChoices(); })
      .observe(familyViewElement, { attributes: true, attributeFilter: ["hidden"] });
  }
  const unsubscribeMemberDeleted = subscribeMemberDeleted?.(async profileId => {
    await session.onMemberDeleted(profileId);
    renderSuggestions();
    refreshProfiles();
  });

  const onPageHide = () => {
    unsubscribeMemberDeleted?.();
    void session.close().catch(error => {
      status.textContent = error instanceof Error ? error.message : "La fermeture du traitement facial a échoué.";
    });
  };
  window.addEventListener("pagehide", onPageHide, { once: true });
  return { session, dispose: onPageHide };
}
