import { Capacitor } from "@capacitor/core";
import { FACE_EXPERIMENTAL_CONFIG, FACE_EXPERIMENTAL_ENABLED } from "./face-experimental-config.js";
import { createFaceExperimentalSession } from "./face-experimental-integration.js";
import { createFaceTaskPanel } from "./face-task-panel.js";
import { createAndroidFaceVault } from "./face-vault-android.js";
import { describeFaceProvenance } from "./family-memory-presentation.js";
import { getPhotoThumbnailDataUrl } from "./photo-thumbnails.js";
import { createSelectionDescriptors, listIndexablePhotos } from "./family-memory-indexing.js";
import {
  deriveIdentificationState,
  describeMemberState,
  normalizeProgress,
  readIdentificationInputs
} from "./identification-state.js";
import { renderIdentificationHub, updateHubProgress } from "./identification-view.js";
import { createRecognizeSheet } from "./face-recognize-sheet.js";
import { createAnalyzeSheet, importKey } from "./face-analyze-sheet.js";
import { confirmDestructiveSheet, formatCount } from "./ui-sheets.js";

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

/**
 * Identification des membres (build d'évaluation) : hub Identification de Famille (R5), feuilles « Reconnaître » et
 * « Autoriser cette analyse », réglages. Les sections « À relire » et « Photos identifiées » restent provisoirement
 * sous le hub jusqu'à R6 (relecture en grille) et R7 (fiche photo).
 */
export async function mountFaceExperimental({
  root, members = [], getMembers = null, persistAuthorization = null, guardNewUse = null,
  getInventoryDocuments = () => [], assetProviders, subscribeMemberDeleted, openMember = () => {}, onChange = () => {}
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
  let running = false;
  let progress = null;
  let hubRoot = null;
  const onTaskEvent = event => {
    if (event.type === "progress") {
      progress = { total: event.total, completed: event.completed };
      if (hubRoot) updateHubProgress(hubRoot, normalizeProgress(progress));
    }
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
  // L'accord coché dans une feuille (« Reconnaître », « Autoriser cette analyse ») vaut accord de la tâche (FACE-003) ;
  // il n'est consommé qu'une fois et libéré en cas d'échec.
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

  const panel = makeElement("section", "face-identification");
  panel.setAttribute("aria-label", "Identification des membres");
  hubRoot = makeElement("div", "face-identification__hub");
  hubRoot.dataset.faceHub = "";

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
  taskPanel = createFaceTaskPanel(taskPanelElement);
  taskStepList = taskSteps;
  taskErrorList = taskErrors;

  const status = makeElement("p", "face-experimental__status");
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  status.setAttribute("aria-atomic", "true");

  // Réglages (déplacés dans Paramètres en R9) : identification automatique et suppression totale.
  const settings = makeElement("details", "face-identification__settings");
  settings.append(makeElement("summary", "", "Réglages de l'identification"));
  const automaticToggle = document.createElement("input");
  automaticToggle.type = "checkbox";
  automaticToggle.dataset.faceAutomatic = "";
  automaticToggle.checked = readAutomatic();
  const automaticLabel = makeElement("label", "face-experimental__check");
  automaticLabel.append(automaticToggle, document.createTextNode(
    " Identifier automatiquement quand la confiance est suffisante (désactivé : tout passe par « À confirmer »)."
  ));
  const purgeButton = makeElement("button", "ui-button ui-button--secondary", "Tout supprimer : références et identifications");
  purgeButton.type = "button";
  purgeButton.dataset.facePurge = "";
  settings.append(automaticLabel, purgeButton);

  const reviewHeading = makeElement("h2", "section", "À relire, par personne");
  const reviewHint = makeElement("p", "face-experimental__hint",
    "Famili-IA n'est pas assez sûr pour identifier seul : les visages sont regroupés par personne. Parcourez les aperçus, cochez uniquement les photos qui ne montrent pas cette personne, puis confirmez le groupe d'un geste.");
  const reviewList = makeElement("ul", "face-experimental__review");
  reviewList.dataset.faceReview = "";
  reviewList.setAttribute("aria-label", "Propositions à relire, regroupées par personne");

  const associationsHeading = makeElement("h2", "section", "Photos identifiées, par personne");
  const associationsStatus = makeElement("p", "face-experimental__status");
  associationsStatus.setAttribute("role", "status");
  associationsStatus.setAttribute("aria-live", "polite");
  const associationList = makeElement("ul", "face-experimental__associations");
  associationList.dataset.faceAssociations = "";
  associationList.setAttribute("aria-label", "Photos identifiées, regroupées par personne");

  const unknownDetails = makeElement("details", "face-experimental__unknown");
  unknownDetails.append(makeElement("summary", "", "Visages non identifiés de la dernière analyse"));
  const resultList = makeElement("ul", "face-experimental__results");
  resultList.setAttribute("aria-label", "Visages non identifiés");
  unknownDetails.append(resultList);

  panel.append(hubRoot, taskPanelElement, status, reviewHeading, reviewHint, reviewList,
    associationsHeading, associationsStatus, associationList, unknownDetails, settings);
  root.append(panel);

  const showError = error => {
    status.textContent = error instanceof Error ? error.message : "L'opération n'a pas abouti.";
  };

  // Photos indexables avec leur empreinte et leur import : métadonnées seulement, aucun octet n'est lu.
  function listPhotos() {
    const documents = getInventoryDocuments();
    const byId = new Map(documents.map(document => [document.id, document]));
    return listIndexablePhotos(documents, assetProviders).indexable.map(photo => {
      const document = byId.get(photo.documentId);
      return { ...photo, document, hash: document?.sourceContentHash, importId: importKey(document) };
    });
  }
  const thumbnailFor = photo => getPhotoThumbnailDataUrl(photo.document?.photoThumbnail) || null;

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

  // Palier 2 : validation groupée par personne, jamais photo par photo (relecture en grille : R6).
  function renderReviewGroups() {
    const names = new Map(session.getEligibleProfiles().map(profile => [profile.id, profile.name]));
    const groups = session.getReviewGroups();
    reviewHeading.hidden = reviewHint.hidden = groups.length === 0;
    reviewList.replaceChildren(...groups.map(group => {
      const person = names.get(group.profileId) || "cette personne";
      const item = makeElement("li", "face-experimental__review-group");
      item.dataset.faceReviewGroup = group.profileId;
      item.append(makeElement("h3", "", `${person} — ${group.items.length} visage${group.items.length === 1 ? "" : "s"} à relire`));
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

  // Résultats par personne : provenance, historique et correction individuelle ou groupée (fiche photo : R7).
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

  // Hub : état, action principale, chiffres et personnes ; les cartes de Famille portent aussi l'état de chaque personne.
  async function renderHub() {
    const inputs = await readIdentificationInputs(session, {
      photos: listPhotos().map(photo => ({ id: photo.documentId, hash: photo.hash, importId: photo.importId })),
      running,
      progress
    });
    const derived = deriveIdentificationState(inputs);
    renderIdentificationHub(hubRoot, {
      derived,
      hasAnalysis: (inputs.analysis?.automatic ?? 0) > 0,
      onAction: handleHubAction,
      onPerson: openMember,
      onRerun: () => void openAnalyze("all"),
      onCancelAnalysis: () => void cancelLastAnalysis(),
      onCancelRun: () => session.cancelSuggestions()
    });
    for (const entry of inputs.members) {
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
    onChange();
  }

  async function refreshAll() {
    renderReviewGroups();
    renderUnknownFaces();
    await Promise.all([renderAssociations(), renderHub()]);
  }

  function refreshProfiles() {
    if (getMembers) session.syncMembers(getMembers());
    void refreshAll().catch(showError);
  }

  function handleHubAction(action) {
    if (action === "recognize") void openRecognize({ profileId: null });
    else if (action === "analyse") void openAnalyze("new");
    else if (action === "rerun") void openAnalyze("all");
    else if (action === "review") {
      reviewHeading.scrollIntoView({ block: "start" });
      reviewList.querySelector("input, button")?.focus();
    }
  }

  const recognizeSheet = createRecognizeSheet({
    session,
    listPhotos,
    readPhoto: documentId => assetProviders.read(documentId),
    thumbnailFor,
    grantNextTask: granted => { nextTaskGranted = granted; }
  });
  const analyzeSheet = createAnalyzeSheet({ listPhotos, thumbnailFor });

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

  async function openAnalyze(scope) {
    if (running) return;
    if (getMembers) session.syncMembers(getMembers());
    const analyzedHashes = await session.getAnalyzedPhotoHashes();
    const choice = await analyzeSheet.open({ scope, analyzedHashes });
    if (choice) await runAnalysis(choice.photoIds, choice.noMinorsConfirmed);
  }

  async function runAnalysis(selectedIds, noMinorsConfirmed) {
    if (running) return;
    running = true;
    progress = { total: selectedIds.length, completed: 0 };
    void renderHub().catch(showError);
    status.textContent = readAutomatic()
      ? "Analyse locale en cours ; les identifications sûres sont enregistrées automatiquement."
      : "Analyse locale en cours ; rien n'est associé sans votre validation.";
    try {
      const documents = getInventoryDocuments();
      const files = createSelectionDescriptors(selectedIds, documents, assetProviders);
      photoNames.clear();
      for (const photo of listIndexablePhotos(documents, assetProviders).indexable) {
        if (selectedIds.includes(photo.documentId)) photoNames.set(photo.documentId, photo.name);
      }
      reachedSteps.clear();
      taskStepList.replaceChildren();
      taskErrorList.replaceChildren();
      taskPanel.attach(() => session.cancelSuggestions());
      nextTaskGranted = true;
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
      nextTaskGranted = false;
      running = false;
      progress = null;
      await refreshAll().catch(showError);
    }
  }

  async function cancelLastAnalysis() {
    const analysis = session.getLastAnalysis();
    if (!analysis) return;
    try {
      const { removed } = await session.cancelAnalysis(analysis.analysisId);
      status.textContent = `Analyse annulée : ${removed} identification${removed === 1 ? "" : "s"} automatique${removed === 1 ? "" : "s"} retirée${removed === 1 ? "" : "s"}. Vos confirmations et corrections sont conservées.`;
      await refreshAll();
    } catch (error) {
      showError(error);
    }
  }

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
      const confirmed = await confirmDestructiveSheet({
        title: "Tout supprimer ?",
        items: [
          formatCount(impact.references, "photo de référence", "photos de référence"),
          formatCount(impact.identifications, "photo reconnue (automatique ou confirmée)", "photos reconnues (automatiques ou confirmées)"),
          `${formatCount(impact.corrections, "correction faite par vous", "corrections faites par vous")} : ces photos pourront être reproposées par une analyse future`,
          "L'autorisation de chaque personne"
        ],
        keep: "Ne sont pas supprimés : vos photos, vos annotations manuelles et les images des fiches.",
        confirmLabel: "Tout supprimer"
      });
      if (!confirmed) {
        status.textContent = "Suppression annulée : rien n'a été modifié.";
        return;
      }
      const { removedTemplates, removedAssociations, removedSuggestions } = await session.purge();
      status.textContent = `${removedTemplates} référence(s), ${removedAssociations} identification(s) et ${removedSuggestions} résultat(s) supprimés du coffre ou de la session. Les originaux ne sont pas supprimés.`;
      refreshProfiles();
    } catch (error) {
      showError(error);
    }
  });

  refreshProfiles();
  // Les fiches ajoutées, renommées ou supprimées dans Famille mettent le hub à jour.
  const memberListElement = document.querySelector("#member-list");
  if (memberListElement) new MutationObserver(() => refreshProfiles()).observe(memberListElement, { childList: true });
  const unsubscribeMemberDeleted = subscribeMemberDeleted?.(async profileId => {
    await session.onMemberDeleted(profileId);
    refreshProfiles();
  });

  const onPageHide = () => {
    unsubscribeMemberDeleted?.();
    void session.close().catch(error => {
      status.textContent = error instanceof Error ? error.message : "La fermeture du traitement facial a échoué.";
    });
  };
  window.addEventListener("pagehide", onPageHide, { once: true });

  return {
    session,
    dispose: onPageHide,
    refresh: () => { if (getMembers) session.syncMembers(getMembers()); return refreshAll().catch(showError); },
    openRecognize
  };
}
