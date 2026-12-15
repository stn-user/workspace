import { Capacitor } from "@capacitor/core";
import { FACE_EXPERIMENTAL_CONFIG, FACE_EXPERIMENTAL_ENABLED } from "./face-experimental-config.js";
import { createFaceExperimentalSession } from "./face-experimental-integration.js";
import { createFaceTaskPanel } from "./face-task-panel.js";
import { createAndroidFaceVault } from "./face-vault-android.js";
import { describeFaceProvenance } from "./family-memory-presentation.js";
import { describeMemberState } from "./identification-state.js";
import { createRecognizeSheet } from "./face-recognize-sheet.js";
import { getPhotoThumbnailDataUrl } from "./photo-thumbnails.js";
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

function createTaskConsentPrompt({ isAutomaticEnabled = () => false } = {}) {
  const dialog = document.querySelector("#face-consent-dialog");
  if (!dialog) throw new Error("Le dialogue de consentement facial est indisponible.");
  const purpose = dialog.querySelector("[data-face-consent-purpose]");
  const results = dialog.querySelector("[data-face-consent-results]");
  const acknowledge = dialog.querySelector("[data-face-consent-acknowledge]");
  const accept = dialog.querySelector("[data-face-consent-accept]");
  const refuse = dialog.querySelector("[data-face-consent-refuse]");
  const close = dialog.querySelector("[data-face-consent-close]");
  const scope = dialog.querySelector("[data-face-consent-scope]");

  return ({ scopeLabel, signal }) => new Promise(resolve => {
    purpose.textContent =
      "Version d'évaluation : les visages des photos choisies sont analysés sur cet appareil pour identifier les personnes dont vous avez créé une référence. Aucune photo ni aucun gabarit ne quitte l'appareil.";
    results.textContent = isAutomaticEnabled()
      ? "Lorsque la confiance est suffisante, Famili-IA associe la personne automatiquement ; sinon il vous propose un regroupement par personne ou laisse le visage non identifié. Chaque identification reste visible, corrigeable et annulable. Les seuils de confiance sont provisoires."
      : "L'identification automatique est désactivée : rien n'est associé sans votre validation, par regroupement de personne. Les seuils de confiance sont provisoires.";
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
  const AUTOMATIC_KEY = "familia.face.automatic";
  // Réglage utilisateur : l'identification automatique est active tant que l'utilisateur ne l'a pas désactivée.
  const readAutomatic = () => {
    try {
      return globalThis.localStorage?.getItem(AUTOMATIC_KEY) !== "off";
    } catch {
      return true;
    }
  };
  // L'accord d'analyse coché dans la feuille « Reconnaître » vaut accord de cette tâche (FACE-003) ; il n'est consommé qu'une fois.
  let nextTaskGranted = false;
  const promptTaskConsent = createTaskConsentPrompt({ isAutomaticEnabled: readAutomatic });
  const session = createFaceExperimentalSession({
    members,
    vault,
    ask: args => {
      if (nextTaskGranted) {
        nextTaskGranted = false;
        return Promise.resolve("granted");
      }
      return promptTaskConsent(args);
    },
    config: FACE_EXPERIMENTAL_CONFIG,
    onTaskEvent,
    persistAuthorization,
    guardNewUse,
    isAutomaticEnabled: readAutomatic
  });
  root.hidden = false;
  root.replaceChildren();

  const panel = makeElement("section", "ui-card face-experimental");
  panel.setAttribute("aria-labelledby", "face-experimental-title");
  panel.append(
    makeElement("p", "eyebrow", "FAMILLE · VERSION D'ÉVALUATION"),
    makeElement("h2", "", "Identifier vos proches dans vos souvenirs"),
    makeElement("p", "face-experimental__warning",
      "Famili-IA organise automatiquement votre mémoire familiale : l'analyse se fait sur cet appareil, rien n'est envoyé. Lorsque la confiance est suffisante, la personne est identifiée toute seule ; sinon Famili-IA vous propose un regroupement par personne, ou laisse le visage non identifié. Vous gardez toujours la possibilité de corriger, d'annuler ou de retirer une personne. Les seuils de confiance sont provisoires : la fiabilité n'est pas encore qualifiée.")
  );
  panel.querySelector("h2").id = "face-experimental-title";

  const automaticToggle = document.createElement("input");
  automaticToggle.type = "checkbox";
  automaticToggle.dataset.faceAutomatic = "";
  automaticToggle.checked = readAutomatic();
  const automaticLabel = makeElement("label", "face-experimental__check");
  automaticLabel.append(automaticToggle, document.createTextNode(
    " Identifier automatiquement lorsque la confiance est suffisante (désactivez pour tout relire vous-même)."
  ));
  panel.append(automaticLabel);

  const membersHeading = makeElement("h3", "", "Personnes et références");
  const memberStatusList = makeElement("ul", "face-experimental__members");
  memberStatusList.dataset.faceMembers = "";
  memberStatusList.setAttribute("aria-label", "État de l'identification par personne");
  panel.append(membersHeading, memberStatusList);

  const adultOnly = document.createElement("input");
  adultOnly.type = "checkbox";
  adultOnly.dataset.faceNoMinors = "";
  const adultOnlyLabel = makeElement("label", "face-experimental__check");
  adultOnlyLabel.append(adultOnly, document.createTextNode(
    "Je confirme que les photos choisies pour cette tâche ne montrent aucune personne mineure."
  ));
  panel.append(adultOnlyLabel);

  const profileSection = makeElement("fieldset", "face-experimental__group");
  profileSection.append(makeElement("legend", "", "1. Créer ou remplacer une référence d'identification"));
  profileSection.append(makeElement("p", "face-experimental__hint",
    "L'image qui illustre la fiche n'est jamais utilisée pour identifier la personne. La référence est une autre photo, où la personne est seule : elle est transformée en empreinte chiffrée gardée sur cet appareil, sans jamais être affichée."));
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
  const analyzeButton = makeElement("button", "ui-button", "Analyser les photos sélectionnées");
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

  const summaryBox = makeElement("section", "face-experimental__summary");
  summaryBox.hidden = true;
  summaryBox.dataset.faceSummary = "";
  summaryBox.setAttribute("aria-label", "Résumé de la dernière analyse");
  const summaryTitle = makeElement("h3", "", "Résumé de la dernière analyse");
  const summaryList = makeElement("ul", "face-experimental__summary-list");
  const summaryActions = makeElement("div", "face-experimental__actions");
  const cancelAnalysisButton = makeElement("button", "ui-button ui-button--secondary", "Annuler cette analyse");
  cancelAnalysisButton.type = "button";
  cancelAnalysisButton.dataset.faceCancelAnalysis = "";
  const rerunButton = makeElement("button", "ui-button ui-button--secondary", "Relancer l'analyse");
  rerunButton.type = "button";
  rerunButton.dataset.faceRerun = "";
  summaryActions.append(cancelAnalysisButton, rerunButton);
  summaryBox.append(summaryTitle, summaryList, summaryActions);
  panel.append(summaryBox);

  const purgeButton = makeElement("button", "ui-button ui-button--secondary", "Tout supprimer : références et identifications");
  purgeButton.type = "button";
  purgeButton.dataset.facePurge = "";
  const status = makeElement("p", "face-experimental__status");
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  status.setAttribute("aria-atomic", "true");
  panel.append(status);

  const reviewHeading = makeElement("h3", "", "À relire, par personne");
  const reviewHint = makeElement("p", "face-experimental__hint",
    "Famili-IA n'est pas assez sûr pour identifier seul : les visages sont regroupés par personne. Parcourez les aperçus, cochez uniquement les photos qui ne montrent pas cette personne, puis confirmez le groupe d'un geste.");
  const reviewList = makeElement("ul", "face-experimental__review");
  reviewList.dataset.faceReview = "";
  reviewList.setAttribute("aria-label", "Propositions à relire, regroupées par personne");
  panel.append(reviewHeading, reviewHint, reviewList);

  const associationsHeading = makeElement("h3", "", "Photos identifiées, par personne");
  const associationsStatus = makeElement("p", "face-experimental__status");
  associationsStatus.setAttribute("role", "status");
  associationsStatus.setAttribute("aria-live", "polite");
  const associationList = makeElement("ul", "face-experimental__associations");
  associationList.dataset.faceAssociations = "";
  associationList.setAttribute("aria-label", "Photos identifiées, regroupées par personne");
  panel.append(associationsHeading, associationsStatus, associationList);

  const unknownDetails = makeElement("details", "face-experimental__unknown");
  unknownDetails.append(makeElement("summary", "", "Visages non identifiés de la dernière analyse"));
  const resultList = makeElement("ul", "face-experimental__results");
  resultList.setAttribute("aria-label", "Visages non identifiés");
  unknownDetails.append(resultList);
  panel.append(unknownDetails, purgeButton);
  root.append(panel);
  let busy = false;
  let withdrawing = false;
  let lastSelectionIds = [];

  let controlUpdate = 0;
  async function updateControls() {
    const update = ++controlUpdate;
    const selectedProfile = profileSelect.value;
    const eligible = session.getEligibleProfiles();
    const authorized = session.getAuthorizedProfiles().some(profile => profile.id === selectedProfile);
    const references = await session.getReferenceProfiles();
    if (update !== controlUpdate) return;
    const hasReference = references.length > 0;
    enrollButton.textContent = references.some(profile => profile.id === selectedProfile)
      ? "Remplacer la référence sur cet appareil"
      : "Créer la référence sur cet appareil";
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
    void refreshAll().catch(showError);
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

  const photoLabel = photoId => photoNames.get(photoId)
    ?? getInventoryDocuments().find(document => document.id === photoId)?.name
    ?? "Photo";
  const selectedKeys = container => [...container.querySelectorAll("input[data-face-key]:checked")]
    .map(input => ({ photoId: input.dataset.photoId, faceNumber: Number(input.dataset.faceNumber) }));

  // Palier 3 : visages sans correspondance, laissés non identifiés ; une nouvelle analyse peut les retraiter.
  function renderUnknownFaces() {
    resultList.replaceChildren();
    for (const photo of session.getSuggestions()) {
      const faces = photo.faces.filter(face => face.status === "unknown" && !face.preserved);
      if (faces.length === 0) continue;
      resultList.append(makeElement("li", "", `${photoLabel(photo.photoId)} — ${faces.length} visage${faces.length === 1 ? "" : "s"} non identifié${faces.length === 1 ? "" : "s"}.`));
    }
    if (!resultList.children.length) resultList.append(makeElement("li", "", "Aucun visage non identifié dans la dernière analyse."));
  }

  // Aperçu local de la photo (vignette déjà conservée sur l'appareil) : jamais de recadrage ni de pixel issu du moteur.
  function reviewPreview(photoId) {
    const document_ = getInventoryDocuments().find(entry => entry.id === photoId);
    const dataUrl = getPhotoThumbnailDataUrl(document_?.photoThumbnail);
    if (!dataUrl) return makeElement("span", "face-experimental__review-nopreview household-note", "Aperçu indisponible");
    const image = document.createElement("img");
    image.className = "face-experimental__review-preview";
    image.src = dataUrl;
    image.alt = `Aperçu de ${photoLabel(photoId)}`;
    image.loading = "lazy";
    image.decoding = "async";
    return image;
  }

  // Palier 2 : validation groupée par personne, jamais photo par photo.
  function renderReviewGroups() {
    const names = new Map(session.getEligibleProfiles().map(profile => [profile.id, profile.name]));
    const groups = session.getReviewGroups();
    reviewHeading.hidden = reviewHint.hidden = groups.length === 0;
    reviewList.replaceChildren(...groups.map(group => {
      const person = names.get(group.profileId) || "cette personne";
      const item = makeElement("li", "face-experimental__review-group");
      item.dataset.faceReviewGroup = group.profileId;
      item.append(makeElement("h4", "", `${person} — ${group.items.length} visage${group.items.length === 1 ? "" : "s"} à relire`));
      const photos = makeElement("ul", "face-experimental__review-items");
      for (const entry of group.items) {
        const row = makeElement("li", "face-experimental__review-item");
        const preview = reviewPreview(entry.photoId);
        const label = makeElement("label", "face-experimental__check face-experimental__review-label");
        const box = document.createElement("input");
        box.type = "checkbox";
        box.dataset.faceKey = "";
        box.dataset.photoId = entry.photoId;
        box.dataset.faceNumber = String(entry.faceNumber);
        const caption = makeElement("span", "face-experimental__review-caption");
        caption.append(
          makeElement("strong", "", `Ce n'est pas ${person}`),
          makeElement("span", "household-note", ` — ${photoLabel(entry.photoId)}, visage ${entry.faceNumber}`)
        );
        label.append(box, preview, caption);
        row.append(label);
        photos.append(row);
      }
      const confirm = makeElement("button", "ui-button", `Confirmer le groupe de ${person}`);
      confirm.type = "button";
      confirm.dataset.faceConfirmGroup = "";
      confirm.setAttribute("aria-label", `Confirmer les photos non cochées comme étant ${person}`);
      const refuse = makeElement("button", "ui-button ui-button--secondary", `Aucune de ces photos n'est ${person}`);
      refuse.type = "button";
      refuse.dataset.faceRejectGroup = "";
      const run = (button, action, message) => button.addEventListener("click", async () => {
        confirm.disabled = refuse.disabled = true;
        try {
          const result = await action();
          status.textContent = message(result);
          await refreshAll();
        } catch (error) {
          confirm.disabled = refuse.disabled = false;
          showError(error);
        }
      });
      run(confirm, () => session.confirmGroup(group.profileId, { exclude: selectedKeys(item) }),
        ({ confirmed, rejected }) => `${confirmed} photo${confirmed === 1 ? "" : "s"} confirmée${confirmed === 1 ? "" : "s"} pour ${person}${rejected ? `, ${rejected} écartée${rejected === 1 ? "" : "s"} et non reproposée${rejected === 1 ? "" : "s"}` : ""}.`);
      run(refuse, () => session.rejectGroup(group.profileId),
        ({ rejected }) => `${rejected} photo${rejected === 1 ? "" : "s"} écartée${rejected === 1 ? "" : "s"} : ce n'est pas ${person} ; elles ne seront plus proposées pour ce visage.`);
      item.append(photos, confirm, refuse);
      return item;
    }));
  }

  function renderSummary() {
    const analysis = session.getLastAnalysis();
    summaryBox.hidden = !analysis;
    if (!analysis) return;
    const count = (value, one, many) => `${value} ${value === 1 ? one : many}`;
    summaryList.replaceChildren(...[
      count(analysis.faces, "visage analysé", "visages analysés") + ` dans ${count(analysis.photos, "photo", "photos")}`,
      analysis.automaticEnabled
        ? `${count(analysis.automatic, "identification automatique", "identifications automatiques")} (confiance élevée)`
        : "Identification automatique désactivée",
      `${count(analysis.review, "proposition à relire", "propositions à relire")}, regroupées par personne`,
      `${count(analysis.unknown, "visage inconnu", "visages inconnus")} : laissés non identifiés`,
      `${count(analysis.preserved, "correction conservée", "corrections conservées")} (vos choix précédents priment)`,
      ...(analysis.replaced ? [`${analysis.replaced === 1 ? "1 ancienne identification automatique modifiée ou retirée" : `${analysis.replaced} anciennes identifications automatiques modifiées ou retirées`}`] : []),
      ...(analysis.skipped ? [`${count(analysis.skipped, "photo ignorée", "photos ignorées")}`] : []),
      ...(analysis.cancelled ? ["Analyse interrompue : les résultats obtenus avant l'arrêt sont conservés."] : [])
    ].map(text => makeElement("li", "", text)));
    cancelAnalysisButton.hidden = analysis.automatic === 0;
    rerunButton.hidden = lastSelectionIds.length === 0;
  }

  // Les cartes de Famille portent l'état d'identification de chaque personne.
  async function renderMemberStatuses() {
    const statuses = await session.getMemberStatuses();
    const describe = entry => {
      if (entry.authorization === "withdrawn") return "Autorisation retirée";
      if (entry.authorization === "none") return "Pas de référence";
      const base = entry.references > 0 ? "Référence prête" : "Autorisée, sans référence";
      return entry.identified > 0 ? `${base} · ${entry.identified} photo${entry.identified === 1 ? "" : "s"} identifiée${entry.identified === 1 ? "" : "s"}` : base;
    };
    memberStatusList.replaceChildren(...statuses.map(entry => {
      const item = makeElement("li", "face-experimental__member");
      item.dataset.faceMember = entry.id;
      item.append(makeElement("strong", "", entry.name), makeElement("span", "household-note", ` — ${describe(entry)}`));
      const choose = makeElement("button", "ui-button ui-button--text", entry.references > 0 ? "Remplacer la référence" : "Créer une référence");
      choose.type = "button";
      choose.setAttribute("aria-label", `${choose.textContent} de ${entry.name}`);
      choose.addEventListener("click", () => {
        profileSelect.value = entry.id;
        profileSelect.dispatchEvent(new Event("change"));
        profileSelect.focus();
      });
      item.append(choose);
      if (entry.references > 0) {
        const removeReference = makeElement("button", "ui-button ui-button--text", "Supprimer la référence");
        removeReference.type = "button";
        removeReference.dataset.faceRemoveReference = "";
        removeReference.setAttribute("aria-label", `Supprimer la référence de ${entry.name}`);
        removeReference.addEventListener("click", async () => {
          try {
            await session.removeReferences(entry.id);
            status.textContent = `Référence de ${entry.name} supprimée ; ses identifications restent visibles et corrigeables, mais ses photos ne seront plus identifiées par de nouvelles analyses.`;
            await refreshAll();
          } catch (error) {
            showError(error);
          }
        });
        item.append(removeReference);
      }
      if (entry.authorization === "active") {
        const withdraw = makeElement("button", "ui-button ui-button--text", "Retirer l'autorisation et supprimer la référence");
        withdraw.type = "button";
        withdraw.dataset.faceWithdraw = "";
        withdraw.setAttribute("aria-label", `Retirer l'autorisation de ${entry.name} et supprimer sa référence`);
        withdraw.addEventListener("click", () => withdrawMember(entry));
        item.append(withdraw);
      }
      return item;
    }));
    // Famille : une ligne d'état sous chaque carte de membre, sans toucher au reste de la carte.
    for (const entry of statuses) {
      const card = document.querySelector(`[data-family-member="${CSS.escape(entry.id)}"]`);
      if (!card) continue;
      let line = card.querySelector("[data-member-identification]");
      if (!line) {
        line = makeElement("p", "household-note");
        line.dataset.memberIdentification = "";
        card.querySelector(".member-card-actions")?.before(line);
      }
      line.textContent = describeMemberState(entry).label;
    }
  }

  async function refreshAll() {
    renderReviewGroups();
    renderUnknownFaces();
    renderSummary();
    await Promise.all([renderAssociations(), renderMemberStatuses()]);
    updateControlsSafely();
  }

  // Confirmation d'une suppression définitive : liste exactement ce qui sera supprimé et ce qui est conservé.
  // Le bouton par défaut est « Annuler » ; échap ou la fermeture valent refus.
  function confirmDestructive({ title, confirmLabel, impact, extra }) {
    return new Promise(resolve => {
      const count = (value, one, many) => `${value} ${value === 1 ? one : many}`;
      const dialog = makeElement("dialog", "ui-dialog face-experimental__confirm");
      dialog.dataset.faceConfirm = "";
      dialog.setAttribute("aria-labelledby", "face-confirm-title");
      const heading = makeElement("h2", "", title);
      heading.id = "face-confirm-title";
      const lines = makeElement("ul", "face-experimental__confirm-list");
      lines.append(
        makeElement("li", "", `${count(impact.references, "référence d'identification", "références d'identification")}`),
        makeElement("li", "", `${count(impact.identifications, "identification (automatique ou confirmée)", "identifications (automatiques ou confirmées)")}`),
        makeElement("li", "", `${count(impact.corrections, "correction faite par vous", "corrections faites par vous")} (« Ce n'est pas… », changements de personne) : ces photos pourront être reproposées par une analyse future`)
      );
      const keep = makeElement("p", "household-note", "Ne sont pas supprimés : vos photos, vos annotations manuelles et l'image de la fiche.");
      const parts = [
        heading,
        makeElement("p", "", "Cette suppression est définitive et ne peut pas être annulée. Seront supprimés de cet appareil :"),
        lines
      ];
      if (extra) parts.push(makeElement("p", "", extra));
      parts.push(keep);
      const cancel = makeElement("button", "ui-button ui-button--secondary", "Annuler");
      cancel.type = "button";
      cancel.autofocus = true;
      cancel.dataset.faceConfirmCancel = "";
      const accept = makeElement("button", "ui-button", confirmLabel);
      accept.type = "button";
      accept.dataset.faceConfirmOk = "";
      const actions = makeElement("div", "face-experimental__actions");
      actions.append(cancel, accept);
      parts.push(actions);
      dialog.append(...parts);
      let decision = false;
      cancel.addEventListener("click", () => dialog.close());
      accept.addEventListener("click", () => { decision = true; dialog.close(); });
      dialog.addEventListener("close", () => { dialog.remove(); resolve(decision); }, { once: true });
      root.append(dialog);
      dialog.showModal();
    });
  }

  async function withdrawMember(entry) {
    if (withdrawing) return;
    withdrawing = true;
    try {
      const impact = await session.describeWithdrawal(entry.id);
      const confirmed = await confirmDestructive({
        title: `Retirer l'autorisation de ${entry.name} ?`,
        confirmLabel: "Retirer et supprimer",
        impact,
        extra: "Les propositions à relire pour cette personne et toute analyse en cours sont aussi abandonnées."
      });
      if (!confirmed) {
        status.textContent = `Retrait annulé : rien n'a été modifié pour ${entry.name}.`;
        return;
      }
      const { cancelledTasks, vaultReferences, associations, errors } = await session.withdrawProfile(entry.id);
      individualConsent.checked = false;
      adultConfirmation.checked = false;
      status.textContent = errors.length
        ? "Le profil est invalidé, mais la purge de ses dérivés a échoué en partie ; relancez le retrait pour la reprendre."
        : `Autorisation de ${entry.name} retirée : ${cancelledTasks} tâche(s) annulée(s), ${vaultReferences} référence(s) et ${associations} proposition(s) de la session supprimées, ainsi que ses identifications. Vos annotations manuelles et vos photos ne sont pas modifiées.`;
      refreshProfiles();
    } catch (error) {
      showError(error);
    } finally {
      withdrawing = false;
    }
  }

  function renderSuggestions() {
    void refreshAll().catch(showError);
  }

  // Résultats par personne : provenance, historique et correction individuelle ou groupée.
  async function renderAssociations() {
    const names = new Map(session.getEligibleProfiles().map(profile => [profile.id, profile.name]));
    const authorizedProfiles = session.getAuthorizedProfiles();
    const photosByHash = new Map(getInventoryDocuments()
      .filter(document => typeof document.sourceContentHash === "string")
      .map(document => [document.sourceContentHash.replace(/^sha256:/, ""), document.name || document.originalName || "Photo"]));
    const associations = await session.listAssociations();
    const byPerson = new Map();
    for (const association of associations) {
      if (!byPerson.has(association.profileId)) byPerson.set(association.profileId, []);
      byPerson.get(association.profileId).push(association);
    }
    associationList.replaceChildren(...[...byPerson].map(([profileId, entries]) => {
      const person = names.get(profileId) ?? "Profil autorisé";
      const details = makeElement("details", "face-experimental__person");
      details.dataset.facePerson = profileId;
      details.append(makeElement("summary", "", `${person} — ${entries.length} photo${entries.length === 1 ? "" : "s"}`));
      const rows = makeElement("ul", "face-experimental__association-rows");
      for (const association of entries) {
        const provenance = describeFaceProvenance({
          source: association.source,
          confidence: association.confidence,
          date: association.createdAt?.slice(0, 10)
        });
        const photo = photosByHash.get(association.documentId) ?? "Photo hors de cette session";
        const row = makeElement("li", "face-experimental__association");
        const label = makeElement("label", "face-experimental__check");
        const box = document.createElement("input");
        box.type = "checkbox";
        box.dataset.faceKey = "";
        box.dataset.documentId = association.documentId;
        box.dataset.faceNumber = String(association.faceNumber);
        label.append(box, document.createTextNode(` ${photo}, visage ${association.faceNumber}`));
        row.append(label, makeElement("span", "household-note", ` — ${provenance.text}`));
        rows.append(row);
      }
      const choices = authorizedProfiles.filter(profile => profile.id !== profileId);
      const select = document.createElement("select");
      select.className = "ui-input";
      const placeholder = makeElement("option", "", "Choisir la personne correcte");
      placeholder.value = "";
      select.append(placeholder, ...choices.map(profile => {
        const option = makeElement("option", "", profile.name);
        option.value = profile.id;
        return option;
      }));
      const selectLabel = makeElement("label", "face-experimental__field");
      selectLabel.append(makeElement("span", "", `Personne correcte pour les photos cochées de ${person}`), select);
      const selected = () => [...rows.querySelectorAll("input[data-face-key]:checked")]
        .map(input => ({ documentId: input.dataset.documentId, faceNumber: Number(input.dataset.faceNumber) }));
      const act = (button, action, message) => button.addEventListener("click", async () => {
        const items = selected();
        if (items.length === 0) {
          associationsStatus.textContent = "Cochez d'abord une ou plusieurs photos.";
          return;
        }
        try {
          await action(items);
          associationsStatus.textContent = message(items.length);
          await refreshAll();
        } catch (error) {
          associationsStatus.textContent = error instanceof Error ? error.message : "L'action n'a pas abouti.";
        }
      });
      const notThisPerson = makeElement("button", "ui-button ui-button--secondary", `Ce n'est pas ${person}`);
      notThisPerson.type = "button";
      notThisPerson.dataset.faceNotThisPerson = "";
      act(notThisPerson, items => session.correctAssociations({ items, wrongProfileId: profileId }),
        count => `${count} photo${count === 1 ? "" : "s"} retirée${count === 1 ? "" : "s"} de ${person} ; elles ne seront plus proposées pour ce visage.`);
      const correct = makeElement("button", "ui-button ui-button--secondary", "Corriger : c'est une autre personne");
      correct.type = "button";
      correct.dataset.faceCorrect = "";
      act(correct, items => (select.value
        ? session.correctAssociations({ items, wrongProfileId: profileId, rightProfileId: select.value })
        : Promise.reject(new Error("Choisissez la personne correcte avant de corriger."))),
      count => `${count} photo${count === 1 ? "" : "s"} corrigée${count === 1 ? "" : "s"} ; vos annotations manuelles n'ont pas été modifiées et la correction prime sur les analyses futures.`);
      const remove = makeElement("button", "ui-button ui-button--text", "Supprimer l'identification");
      remove.type = "button";
      act(remove, async items => {
        for (const { documentId, faceNumber } of items) await session.removeAssociation(documentId, faceNumber);
      }, count => `${count} identification${count === 1 ? "" : "s"} supprimée${count === 1 ? "" : "s"} ; une nouvelle analyse pourra la reproposer.`);
      details.append(rows, notThisPerson, selectLabel, correct, remove);
      const personItem = makeElement("li", "face-experimental__person-item");
      personItem.append(details);
      return personItem;
    }));
    if (associations.length === 0) associationList.append(makeElement("li", "", "Aucune photo identifiée pour le moment."));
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
      const hadReference = (await session.getReferenceProfiles()).some(profile => profile.id === profileId);
      if (hadReference) await session.replaceReference({ profileId, file, noMinorsConfirmed });
      else await session.enrollReference({ profileId, file, noMinorsConfirmed });
      status.textContent = hadReference
        ? "Référence remplacée sur cet appareil ; l'ancienne est supprimée. L'image de la fiche et la photo originale n'ont pas été modifiées."
        : "Référence créée sur cet appareil ; l'image de la fiche et la photo originale n'ont pas été modifiées.";
      void renderMemberStatuses().catch(showError);
    } catch (error) {
      showError(error);
    } finally {
      busy = false;
      updateControlsSafely();
    }
  });
  async function runAnalysis(selectedIds, noMinorsConfirmed) {
    if (busy) return;
    busy = true;
    updateControlsSafely();
    lastSelectionIds = selectedIds;
    status.textContent = readAutomatic()
      ? "Analyse locale en cours ; les identifications sûres sont enregistrées automatiquement."
      : "Analyse locale en cours ; rien n'est associé sans votre validation.";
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
      const { analysis } = summary;
      status.textContent = `Analyse terminée : ${analysis.automatic} identification${analysis.automatic === 1 ? "" : "s"} automatique${analysis.automatic === 1 ? "" : "s"}, ${analysis.review} à relire, ${analysis.unknown} inconnu${analysis.unknown === 1 ? "" : "s"}. Tout reste corrigeable.`;
    } catch (error) {
      if (error?.code === "cancelled") {
        status.textContent = "Analyse interrompue : les résultats déjà obtenus sont conservés ; vous pouvez les annuler avec « Annuler cette analyse ».";
      } else {
        showError(error);
      }
    } finally {
      busy = false;
      await refreshAll().catch(showError);
    }
  }
  analyzeButton.addEventListener("click", () => {
    const selectedIds = selectedPhotoIds();
    photoList.querySelectorAll("input").forEach(input => { input.checked = false; });
    const noMinorsConfirmed = adultOnly.checked;
    adultOnly.checked = false;
    void runAnalysis(selectedIds, noMinorsConfirmed);
  });
  rerunButton.addEventListener("click", () => {
    const noMinorsConfirmed = adultOnly.checked;
    adultOnly.checked = false;
    void runAnalysis(lastSelectionIds, noMinorsConfirmed);
  });
  cancelAnalysisButton.addEventListener("click", async () => {
    const analysis = session.getLastAnalysis();
    if (!analysis) return;
    cancelAnalysisButton.disabled = true;
    try {
      const { removed } = await session.cancelAnalysis(analysis.analysisId);
      status.textContent = `Analyse annulée : ${removed} identification${removed === 1 ? "" : "s"} automatique${removed === 1 ? "" : "s"} retirée${removed === 1 ? "" : "s"}. Vos confirmations et corrections sont conservées.`;
      await refreshAll();
    } catch (error) {
      showError(error);
    } finally {
      cancelAnalysisButton.disabled = false;
    }
  });
  automaticToggle.addEventListener("change", () => {
    try {
      globalThis.localStorage?.setItem(AUTOMATIC_KEY, automaticToggle.checked ? "on" : "off");
    } catch {
      // Le réglage reste valable pour cette session seulement si le stockage est indisponible.
    }
    status.textContent = automaticToggle.checked
      ? "Identification automatique activée pour les prochaines analyses."
      : "Identification automatique désactivée : les prochaines analyses proposeront tout à relire. Les identifications existantes ne changent pas.";
  });
  purgeButton.addEventListener("click", async () => {
    try {
      const impact = await session.describeWithdrawal();
      const confirmed = await confirmDestructive({
        title: "Tout supprimer ?",
        confirmLabel: "Tout supprimer",
        impact,
        extra: "L'autorisation de chaque personne est aussi retirée."
      });
      if (!confirmed) {
        status.textContent = "Suppression annulée : rien n'a été modifié.";
        return;
      }
      const { removedTemplates, removedAssociations, removedSuggestions } = await session.purge();
      adultOnly.checked = false;
      individualConsent.checked = false;
      adultConfirmation.checked = false;
      referenceInput.value = "";
      lastSelectionIds = [];
      status.textContent = `${removedTemplates} référence(s), ${removedAssociations} identification(s) et ${removedSuggestions} résultat(s) supprimés du coffre ou de la session. Les originaux ne sont pas supprimés.`;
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
  const recognizeSheet = createRecognizeSheet({
    session,
    listPhotos: () => {
      if (getMembers) session.syncMembers(getMembers());
      return listIndexablePhotos(getInventoryDocuments(), assetProviders).indexable
        .map(photo => ({ ...photo, document: getInventoryDocuments().find(entry => entry.id === photo.documentId) }));
    },
    readPhoto: documentId => assetProviders.read(documentId),
    thumbnailFor: photo => getPhotoThumbnailDataUrl(photo.document?.photoThumbnail) || null,
    grantNextTask: granted => { nextTaskGranted = granted; }
  });
  async function openRecognize(options) {
    if (getMembers) session.syncMembers(getMembers());
    const result = await recognizeSheet.open(options);
    if (result) {
      status.textContent = result.replaced
        ? "Photo de référence remplacée sur cet appareil ; l'ancienne est supprimée. L'image de la fiche et la photo originale n'ont pas été modifiées."
        : "Référence créée sur cet appareil ; l'image de la fiche et la photo originale n'ont pas été modifiées.";
      await refreshAll().catch(showError);
    }
    return result || null;
  }
  return { session, dispose: onPageHide, refresh: () => refreshAll().catch(showError), openRecognize };
}
