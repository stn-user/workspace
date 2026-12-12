import { Capacitor } from "@capacitor/core";
import { FACE_EXPERIMENTAL_CONFIG, FACE_EXPERIMENTAL_ENABLED } from "./face-experimental-config.js";
import { createFaceExperimentalSession } from "./face-experimental-integration.js";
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
    "Build de test non qualifié. Les gabarits et associations confirmées sont conservés dans le coffre local Android ; le traitement reste local.";
  dialog.querySelector("[data-face-consent-results]").textContent =
    "Les 1 à 3 meilleurs candidats et leur score brut sont des suggestions seulement. Aucune association n'est écrite sans confirmation manuelle.";
  dialog.querySelector("[data-face-consent-receipt]").textContent =
    "L'accord s'applique uniquement à cette tâche. E.4 reste ouverte ; aucune qualification ni FAR n'est revendiqué.";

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

export async function mountFaceExperimental({ root, members = [], getInventoryDocuments = () => [], assetProviders } = {}) {
  if (!FACE_EXPERIMENTAL_ENABLED || !root) return null;
  if (typeof assetProviders?.describe !== "function") {
    throw new TypeError("Le fournisseur d'octets des photos locales est requis.");
  }

  const vault = createAndroidFaceVault({ platform: Capacitor.getPlatform() });
  const session = createFaceExperimentalSession({
    members,
    vault,
    ask: createTaskConsentPrompt(),
    config: FACE_EXPERIMENTAL_CONFIG
  });
  root.hidden = false;
  root.replaceChildren();

  const panel = makeElement("section", "ui-card face-experimental");
  panel.setAttribute("aria-labelledby", "face-experimental-title");
  panel.append(
    makeElement("p", "eyebrow", "MODE LOCAL EXPÉRIMENTAL"),
    makeElement("h2", "", "Suggestions de visages"),
    makeElement("p", "face-experimental__warning",
      "Build de test dédié Android uniquement. E.4 reste ouverte : aucune qualification biométrique ni FAR revendiqué. Utilisez uniquement des données synthétiques. Les scores bruts ne sont pas calibrés ; toute association exige une confirmation manuelle et reste dans le coffre local.")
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
  profileSection.append(makeElement("legend", "", "Titulaire majeur et référence"));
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

  const authorizeButton = makeElement("button", "ui-button ui-button--secondary", "Confirmer l'autorisation pour cette session");
  authorizeButton.type = "button";
  authorizeButton.dataset.faceAuthorize = "";
  profileSection.append(authorizeButton);

  const referenceInput = document.createElement("input");
  referenceInput.type = "file";
  referenceInput.accept = "image/jpeg,image/png";
  referenceInput.dataset.faceReference = "";
  appendLabeledControl(profileSection, "Photo de référence (une seule personne adulte)", referenceInput);
  const enrollButton = makeElement("button", "ui-button", "Enregistrer une référence dans le coffre local");
  enrollButton.type = "button";
  enrollButton.dataset.faceEnroll = "";
  profileSection.append(enrollButton);
  panel.append(profileSection);

  const analysisSection = makeElement("fieldset", "face-experimental__group");
  analysisSection.append(makeElement("legend", "", "Photos de l'inventaire local"));
  analysisSection.append(makeElement("p", "face-experimental__hint",
    "Seules les photos importées dans cette session, dont la copie est encore disponible, peuvent être analysées. Aucune photo n'est lue avant votre accord pour la tâche."));
  const photoList = makeElement("ul", "face-experimental__photo-choices");
  photoList.dataset.facePhotos = "";
  photoList.setAttribute("aria-label", "Photos indexables");
  const skippedList = makeElement("ul", "face-experimental__photo-skipped");
  skippedList.dataset.faceSkipped = "";
  skippedList.setAttribute("aria-label", "Photos non indexables");
  const refreshPhotosButton = makeElement("button", "ui-button ui-button--secondary", "Actualiser la liste");
  refreshPhotosButton.type = "button";
  const analyzeButton = makeElement("button", "ui-button", "Afficher les suggestions");
  analyzeButton.type = "button";
  analyzeButton.dataset.faceAnalyze = "";
  analysisSection.append(photoList, skippedList, refreshPhotosButton, analyzeButton);
  panel.append(analysisSection);

  const purgeButton = makeElement("button", "ui-button ui-button--secondary", "Purger gabarits et associations du coffre");
  purgeButton.type = "button";
  purgeButton.dataset.facePurge = "";
  panel.append(purgeButton);
  const status = makeElement("p", "face-experimental__status");
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  status.setAttribute("aria-atomic", "true");
  panel.append(status);
  const resultList = makeElement("ul", "face-experimental__results");
  resultList.setAttribute("aria-label", "Suggestions de cette session");
  panel.append(resultList);
  root.append(panel);
  let busy = false;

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
      photoItem.append(makeElement("h3", "", "Photo sélectionnée"));
      if (photo.faces.length === 0) {
        photoItem.append(makeElement("p", "", "Aucun visage détecté."));
      }
      for (const face of photo.faces) {
        const faceItem = makeElement("div", "face-experimental__suggestion");
        if (face.status !== "suggestion") {
          faceItem.append(makeElement("p", "", `Visage ${face.faceNumber} : aucune suggestion.`));
        } else {
          faceItem.append(makeElement("p", "", `Visage ${face.faceNumber} : ${face.candidates.length} candidat(s), score brut non calibré.`));
          for (const candidate of face.candidates) {
            const candidateName = names.get(candidate.profileId) || "un profil autorisé";
            faceItem.append(makeElement("p", "", `${candidateName} — score brut ${String(candidate.score)}`));
            const confirmButton = makeElement("button", "ui-button ui-button--secondary",
              face.confirmedProfileId === candidate.profileId ? "Association confirmée" : `Confirmer ${candidateName}`);
            confirmButton.type = "button";
            confirmButton.disabled = Boolean(face.confirmedProfileId);
            confirmButton.addEventListener("click", async () => {
              confirmButton.disabled = true;
            try {
              await session.confirmSuggestion(photo.photoId, face.faceNumber, candidate.profileId);
              status.textContent = "Association enregistrée dans le coffre local après votre confirmation. Elle ne contient pas le score.";
              renderSuggestions();
            } catch (error) {
              confirmButton.disabled = false;
              status.textContent = error instanceof Error ? error.message : "La confirmation n'a pas abouti.";
            }
          });
            faceItem.append(confirmButton);
          }
        }
        photoItem.append(faceItem);
      }
      resultList.append(photoItem);
    }
  }

  function showError(error) {
    status.textContent = error instanceof Error
      ? error.message
      : "Le traitement expérimental n'a pas abouti.";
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
      status.textContent = "Autorisation individuelle déclarée pour cette session ; le gabarit reste dans le coffre local.";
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
    status.textContent = "Création d'une référence locale en cours ; elle sera conservée dans le coffre.";
    try {
      await session.enrollReference({ profileId, file, noMinorsConfirmed });
      status.textContent = "Référence enregistrée dans le coffre local ; le profil et la photo originale n'ont pas été modifiés.";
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
    status.textContent = "Traitement local expérimental en cours ; les suggestions ne sont pas des associations.";
    try {
      const files = createSelectionDescriptors(selectedIds, getInventoryDocuments(), assetProviders);
      const summary = await session.startSuggestions(files, { noMinorsConfirmed });
      status.textContent = `Traitement terminé pour ${summary.completed} photo${summary.completed === 1 ? "" : "s"} ; les associations attendent votre confirmation.`;
      renderSuggestions();
    } catch (error) {
      showError(error);
    } finally {
      busy = false;
      updateControlsSafely();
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

  const onPageHide = () => {
    void session.close().catch(error => {
      status.textContent = error instanceof Error ? error.message : "La fermeture du traitement facial a échoué.";
    });
  };
  window.addEventListener("pagehide", onPageHide, { once: true });
  return { session, dispose: onPageHide };
}
