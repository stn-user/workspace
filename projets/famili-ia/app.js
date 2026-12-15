console.log("App script loaded");
import { buildSearchResponse, rankDocuments } from "./search-utils.js";
import auroreIcons from "./assets/prisme/aurore-icones.svg?no-inline";
import { createOnboarding } from "./onboarding.js";
import { GoogleDriveClient, prepareDriveDocumentForIndex } from "./google-drive.js";
import { GoogleDriveSource } from "./google-drive-source.js";
import { countInventorySources, filterInventoryDocuments, filterSearchResultsByChips, getInventoryAccountRef, getInventoryIndexStatus, getInventorySource, getInventoryTypeKey, isInventoryDocumentType, mergeInventoryDocuments } from "./data-inventory.js";
import { Capacitor, registerPlugin } from "@capacitor/core";
import { App as CapacitorApp } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { encodeBinaryFile, writeVerifiedExport } from "./verified-export.js";
import { installMobileViewSwipe, isSmartphoneScreen } from "./mobile-view-swipe.js";
import { buildAlertsIcs, buildAlertsSummary, exportableAlerts } from "./alert-export.js";
import { GoogleNativeAuth } from "./google-native-auth.js";
import { nativeFormPost } from "./native-http.js";
import { selectNativePhotoFiles } from "./native-photo-picker.js";
import { parseDocument } from "./document-parser.js";
import { clearFamilyState, loadFamilyState } from "./family-storage.js";
import {
  initState, getCurrentUser, getFamilyMembers, getEquipmentByCategory, getEquipmentDetail, getAlerts,
  getDocuments, addDocument, confirmDocumentAlert, confirmDocumentDeadline, correctDocumentAlert, deleteDocument, deleteAlert, calculateAlertType, updateAlert,
  updateAlertNotificationPreferences, getAlertAssigneeId, setAlertAssignee, updateUserProfile, updateDisplayName, getNameInitial, getFullState,
  addFamilyMember, addEquipment, updateEquipment, updateEquipmentPhoto, deleteEquipment, deleteFamilyMember, updateFamilyMember,
  updatePhotoAnnotations, resetState, getDropboxIndexCheckpoint, saveDropboxIndexCheckpoint,
  clearDropboxIndexCheckpoint, clearDropboxIndexCheckpoints, mergeFamilyMembers,
  getMemoryGroups, addMemoryGroup, updateMemoryGroup, deleteMemoryGroup, onFamilyMemberDeleted, setFaceAuthorization,
  createEntitlementStateCache
} from "./state.js";
import { previewMemberMerge } from "./family-member-merge.js";
import { FAMILY_SCREENS, buildFamilyPath, familyBackTarget, parseFamilyRoute } from "./family-routes.js";
import { describeMemberState, selectMemberPhotos } from "./identification-state.js";
import { renderMemberView } from "./family-member-view.js";
import { renderPhotoPeople } from "./photo-sheet-view.js";
import { availableOrigins, buildPhotoFilterPlan, describePhotoCoverage, mergePhotoFilters } from "./photo-search-segment.js";
import { confirmDestructiveSheet, formatCount } from "./ui-sheets.js";
import { redactPhotoLocationsForExport } from "./photo-metadata.js";
import { redactPhotoFactLocationsForExport } from "./photo-facts.js";
import { isPhotoDocument, normalizePhotoAnnotations } from "./photo-annotations.js";
import { createAssetProviderRegistry, createSessionFileProvider } from "./family-memory-indexing.js";
import { MAX_PHOTO_FILE_SIZE } from "./photo-exif.js";
import { getLocalImportSizeLimit, isSupportedLocalImport } from "./local-import-policy.js";
import { getPhotoThumbnailDataUrl } from "./photo-thumbnails.js";
import { prepareCoverPhoto, validateCoverPhoto } from "./cover-photo.js";
import { getMemberPortraitDataUrl, prepareMemberPortrait } from "./member-portrait.js";
import { initSearchDictation } from "./search-dictation.js";
import { getPhotoTimelineDateInfo, getTimelineDateLabel, groupPhotosForTimeline } from "./photo-timeline.js";
import { getAlertsToNotify, getDaysUntilDate, normalizeAlertDate, normalizeAlertNotificationPreferences } from "./alert-engine.js";
import { BackgroundSyncWorker } from "./background-sync.js";
import { IndexSession, INDEX_SOURCES } from "./index-session.js";
import { SEMANTIC_SEARCH_MIN_SCORE } from "./semantic-search.js";
import { initVisualSearch } from "./visual-search.js";
import {
  isAssistantMatchCurrent, prepareAssistantContext, prepareLocalQwenEvidence
} from "./assistant-context.js";
import { createAssistantService } from "./assistant-service.js";
import {
  generateLocalQwenAnswer, checkLocalQwenAvailability, LocalQwenError, LOCAL_QWEN_LIMITS, describeLocalQwenFailure
} from "./assistant-local-qwen.js";
import { createAndroidQwenEngine, describeAndroidQwenState, ANDROID_QWEN_MODEL } from "./local-qwen-android.js";
import { createLocalAiController } from "./local-ai.js";
import { assertDocumentAlertSource, matchesDocumentAlertIdentity, prepareDocumentAlertAction } from "./document-alert-action.js";
import { createSourceRunStatus, describeSources, sourceRunStatusId } from "./source-status.js";
import { loadSourceRunStatuses, saveSourceRunStatus } from "./source-status-storage.js";
import { describeExperimentalResult, summarizePhotoSources } from "./experimental-result.js";
import { findDocumentDuplicateCandidates } from "./document-deduplication.js";
import { findIndexDeadlines } from "./index-deadline-search.js";
import { createUnifiedIndexQuery, isWithinDateRange, mergeUnifiedIndexFilters } from "./unified-index-query.js";
import { createFamilyMemoryService } from "./family-memory-service.js";
import { createEntitlementService } from "./entitlement-service.js";
import { createRevenueCatAndroidAdapter } from "./revenuecat-android-adapter.js";
import { createPremiumAccess } from "./premium-access.js";
import { describeDeviceCapabilities } from "./device-capabilities.js";
import { LOCAL_CAPABILITIES } from "./premium-products.js";
import { createFamilyMemoryAnswerPort, planMemoryQuestion } from "./family-memory-answer.js";
import { describeFaceProvenance, describeMemoryCoverage, describeMemoryLock, memoryClarificationMessage, toTimelineItems } from "./family-memory-presentation.js";
import { OneDriveAuth } from "./onedrive-auth.js";
import { OneDriveNativeAuth } from "./onedrive-native-auth.js";
import { DropboxNativeAuth } from "./dropbox-native-auth.js";
import { pruneExpiredFaceConsentReceipts } from "./face-consent-receipts.js";
import { scanOneDrive } from "./onedrive-graph.js";
import {
  canRefreshOneDriveCopy, compareOneDriveCopy, describeOneDriveChanges, isOneDriveItemSupported, mergeOneDriveDocumentUpdate,
  oneDriveDocumentId, readOneDriveDocument, resolveOneDriveOriginalUrl
} from "./onedrive-document.js";
import { formatOneDriveAccountFingerprint, getOneDriveAccountFingerprint } from "./onedrive-account.js";
import {
  canRefreshDropboxCopy, compareDropboxCopy, describeDropboxChanges, DropboxAuth, DropboxApiError,
  dropboxIdentity, mergeDropboxDocumentUpdate, readDropboxDocument, scanDropbox
} from "./dropbox.js";

if (import.meta.env.MODE !== "face-e5") {
  try {
    pruneExpiredFaceConsentReceipts();
  } catch (error) {
    console.error("Impossible de supprimer les reçus de consentement facial expirés.", error);
  }
}

if (import.meta.env.MODE === "face-e5") {
  void import("./face-e5-qa.js")
    .then(({ mountFaceE5Qa }) => mountFaceE5Qa())
    .catch(error => {
      console.error("Impossible d'initialiser le parcours QA E.5.", error);
      const dropZone = document.querySelector("#drop-zone");
      if (!dropZone) return;
      const status = document.createElement("p");
      status.className = "face-e5-qa__status";
      status.setAttribute("role", "alert");
      status.textContent = "Le parcours QA E.5 n'a pas pu être initialisé.";
      dropZone.after(status);
    });
}

const activeScanWorkers = new Map();
let localImportStopRequested = false;
let suspendPhotoThumbnailRendering = () => {};
let resumePhotoThumbnailRendering = () => {};
let renderUnifiedPhotoResults = () => {};
renderUnifiedPhotoResults.memory = () => {};
// Photo dont le bouton « Corriger » reprend le focus après une correction d'annotations (parcours Recherche).
let pendingMemoryFocusPhotoId = null;
let visualSearchController = null;
let replayOnboarding = false;
let onboarding;
let demoReturnContext = null;

/**
 * Vérifie si l'onboarding est complet et retourne l'état.
 * Gère le cas où localStorage serait indisponible.
 * @returns {boolean} true si l'onboarding est complété, false sinon
 */
function isOnboardingComplete() {
  try {
    return localStorage.getItem(onboardingCompleteKey) === "true";
  } catch (e) {
    // localStorage unavailable - consider onboarding as not completed
    return false;
  }

}

/**
 * Affiche ou masque le wizard d'onboarding en fonction de l'état actuel.
 * Doit être appelé après que l'état de l'utilisateur soit connu.
 * @param {boolean} [show=false] - Forcer l'affichage/masquage (optionnel)
 */
function manageOnboardingWizardVisibility() {
  if (!onboarding) return;
  const dialog = document.querySelector('#onboarding-wizard');
  const visible = activeView === 'accueil' && (replayOnboarding || !isOnboardingComplete());
  const appearance = document.querySelector('.appearance-control');
  const before = document.querySelector(visible ? '#onboarding-wizard .onbskip' : '#open-app-settings');
  if (appearance.nextElementSibling !== before) before.before(appearance);
  if (visible && !dialog.open) {
    dialog.showModal();
    onboarding.focus();
  } else if (!visible && dialog.open) dialog.close();
}

function finishOnboarding() {
  if (!isOnboardingComplete()) completeOnboarding();
  const origin = demoReturnContext;
  demoReturnContext = null;
  replayOnboarding = false;
  manageOnboardingWizardVisibility();
  showView(origin?.view || 'accueil', { addHistory: !origin, params: origin?.params || {} });
  if (origin?.focus?.isConnected && !origin.focus.closest('[hidden], dialog:not([open])')) origin.focus.focus();
  else document.querySelector(`[data-view="${activeView}"] h1`)?.focus();
}

function initOnboardingWizard() {
  if (onboarding) return;
  onboarding = createOnboarding(document.querySelector('#onboarding-wizard'), {
    saveName: async name => {
      if (name && !replayOnboarding && name !== getCurrentUser().name) await updateDisplayName(name);
    },
    finish: finishOnboarding,
    startSpaceCreation() {
      replayOnboarding = false;
    }
  });
  onboarding.start('first');
  manageOnboardingWizardVisibility();
}

// Écran de garde : visible dès le chargement, retiré quand l'application est prête
// (avec une durée minimale d'affichage pour éviter un simple clignotement).
const APP_SPLASH_MIN_MS = 2000;
const appSplashShownAt = Date.now();
function dismissAppSplash() {
  const splash = document.querySelector("#app-splash");
  if (!splash || splash.classList.contains("is-leaving")) return;
  const remaining = Math.max(0, APP_SPLASH_MIN_MS - (Date.now() - appSplashShownAt));
  setTimeout(() => {
    splash.classList.add("is-leaving");
    setTimeout(() => splash.remove(), 500);
  }, remaining);
}
// Filet de sécurité : ne jamais rester bloqué sur l'écran de garde.
setTimeout(dismissAppSplash, 10000);

// Initialisation asynchrone de l'application
(async () => {
  console.log('[DEBUG] Async init - START');
  console.log('[DEBUG] Async init - About to call initState()');
  try {
    // Ajouter un timeout de 5 secondes sur initState pour éviter le blocage infini
    const initStatePromise = initState();
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('initState() timeout after 5s')), 5000)
    );

    const stateResult = await Promise.race([initStatePromise, timeoutPromise]);
    console.log('[DEBUG] Async init - initState done, result:', stateResult);

    console.log('[DEBUG] Async init - About to load documents');
    uploadedDocuments.push(...getDocuments());
    const restored = await Promise.all(uploadedDocuments.map(async doc => {
      try {
        return await experimentalIndex.restoreDocumentContent(doc);
      } catch (error) {
        console.error("Impossible de vérifier la provenance d'un document :", error);
        return "invalid";
      }
    }));
    const invalidCount = restored.filter(status => status === "invalid").length;
    restored.forEach((status, index) => {
      if (status === "invalid") invalidContentProvenance.add(uploadedDocuments[index]);
    });
    if (invalidCount) {
      console.warn(`Recherche : provenance du contenu invalide pour ${invalidCount} document(s) ; noms uniquement.`);
    }
    refreshExperimentalIndex();
    await restoreSourceRunStatuses();
    console.log('[DEBUG] Async init - documents loaded, count:', uploadedDocuments.length);
    if (activeView === 'vos-donnees') renderDataInventory(parseHash().params);
    startAlertScheduler();
    if (activeView === 'alertes') initAlertsView(parseHash().params);
    if (activeView === 'maison') initHouseView(parseHash().params);
    if (activeView === 'famille') initFamilyView();
    if (activeView === 'detail') initEquipmentDetailView(parseHash().params.id);
    if (activeView === 'plus') renderPlusView(parseHash().params);
    if (activeView === 'accueil') renderAccueilDashboard();
    if (activeView === 'assistant') refreshAssistantContext();

    console.log('[DEBUG] Async init - About to init dialogs');
    initEquipmentDialog();
    initAddMemberDialog();
    initPhotoAnnotationsDialog();
    initPhotoDetailsDialog();
    renderUnifiedPhotoResults = initUnifiedPhotoResults();
    visualSearchController = initVisualSearch({
      getPhotos: () => mergeInventoryDocuments(uploadedDocuments, getDocuments()).filter(isPhotoDocument),
      getRevision: () => experimentalIndex.getRevision(),
      renderResults: renderVisualSearchSuggestions,
      confirmDelete: () => askConfirmation({
        eyebrow: "SUPPRESSION LOCALE",
        title: "Supprimer le modèle de recherche visuelle ?",
        paragraphs: ["Le modèle téléchargé (environ 532 Mo) sera supprimé du cache local. Les photos originales et leurs vignettes ne seront pas supprimées."],
        confirmLabel: "Supprimer le modèle",
        destructive: true
      })
    });
    console.log('[DEBUG] Async init - dialogs initialized');

    // Initialiser l'onboarding wizard si ce n'est pas déjà fait
    console.log('[DEBUG] Async init - about to call initOnboardingWizard');
    initOnboardingWizard();
    console.log('[DEBUG] Async init - initOnboardingWizard called');

    // === Mise à jour de l'UI Mode Démo (Phase 13.2.b.3) ===
    console.log('[DEBUG] Async init - Updating demo mode UI');
    updateDemoModeUI();
    updateSuggestionsUI();

    // Rendre la fonction de progression accessible aux callbacks
    window.updateScanProgressUI = updateScanProgressUI;

    console.log('[DEBUG] Async init - COMPLETE');
    dismissAppSplash();
  } catch (error) {
    console.error('[DEBUG] Async init - ERROR:', error);
    console.error('[DEBUG] Async init - ERROR stack:', error.stack);
    // IMPORTANT: Même en cas d'erreur, initialiser l'onboarding
    console.log('[DEBUG] Async init - Fallback: initializing onboarding despite error');
    try {
      initOnboardingWizard();
      console.log('[DEBUG] Async init - Fallback onboarding init successful');
    } catch (e2) {
      console.error('[DEBUG] Async init - Fallback onboarding init FAILED:', e2);
    }
    dismissAppSplash();
  }
})();

/**
 * Met à jour l'affichage de l'interface en fonction du mode démo actif (Phase 13.2.b.3)
 */
function updateDemoModeUI() {
  const isDemo = getFullState().isDemoMode;
  const demoBadge = document.querySelector("#demo-badge");
  const demoWelcomeBanner = document.querySelector("#demo-welcome-banner");

  if (demoBadge) demoBadge.hidden = !isDemo;
  if (demoWelcomeBanner) demoWelcomeBanner.hidden = !isDemo;
}

/**
 * Met à jour les suggestions sur l'écran de recherche (Phase 13.2.c).
 * En mode démo, affiche des suggestions liées aux documents fictifs.
 * En mode normal, affiche les suggestions par défaut.
 */
function updateSuggestionsUI() {
  const isDemo = getFullState().isDemoMode;
  const suggestionsList = document.querySelector(".suggestion-list");
  const suggestions = document.querySelectorAll(".suggestion");

  if (!suggestionsList || !suggestions) return;

  if (isDemo) {
    // En mode démo, afficher les suggestions par défaut (qui font référence aux docs fictifs)
    suggestionsList.hidden = false;
    suggestions.forEach((suggestion, idx) => {
      suggestion.hidden = false;
    });
  } else {
    // En mode normal, masquer les suggestions ou les laisser tels quels
    suggestionsList.hidden = true;
    suggestions.forEach((suggestion) => {
      suggestion.hidden = true;
    });
  }
}

/**
 * Met à jour la visibilité des boutons de gestion de fichiers en fonction de la vue actuelle et de la présence de fichiers.
 */
function updateClearFilesButtonsVisibility() {
  const hasFiles = uploadedDocuments.length > 0;
  const isDataView = activeView === 'vos-donnees';

  if (clearFilesButton) clearFilesButton.hidden = !(hasFiles && isDataView);
  if (disconnectGoogleDriveButton) disconnectGoogleDriveButton.hidden = !(isDataView && googleDriveClient?.hasAccessToken);
}


/**
 * Initialise la modale d'ajout/modification d'équipement
 */
function initEquipmentDialog() {
  const dialog = document.querySelector('#equipment-dialog');
  const form = document.querySelector('#equipment-form');
  const cancelBtn = document.querySelector('#cancel-equipment-dialog');
  const closeBtn = document.querySelector('#close-equipment-dialog');

  if (!dialog || !form) return;

  if (cancelBtn) cancelBtn.addEventListener('click', () => dialog.close());
  if (closeBtn) closeBtn.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.querySelector('#eq-id-input').value;
    const name = document.querySelector('#eq-name-input').value;
    const category = form.elements.namedItem('category').value;
    const status = document.querySelector('#eq-status-input').value;

    const existingEquipment = id ? getEquipmentDetail(id) : null;
    const equipment = {
      ...existingEquipment,
      id: id || `eq-${Date.now()}`,
      name,
      category,
      status,
      docs: existingEquipment?.docs || []
    };

    try {
      if (id) {
        if (!existingEquipment) throw new Error("Cet équipement n'existe plus.");
        await updateEquipment(equipment);
        showDemoNotice(`Équipement mis à jour : ${name}`);
      } else {
        await addEquipment(equipment);
        showDemoNotice(`Équipement ajouté : ${name}`);
      }
    } catch (error) {
      console.error("Impossible d'enregistrer l'équipement :", error);
      document.querySelector('#equipment-form-status').textContent = error.message;
      return;
    }

    dialog.close();
    initHouseView(parseHash().params);
    if (activeView === 'detail') {
      initEquipmentDetailView(equipment.id);
      document.querySelector('#edit-equipment').focus();
    } else {
      document.querySelector('#add-equipment-btn').focus();
    }
  });
}

function openEquipmentForm(equipment = null) {
  const dialog = document.querySelector('#equipment-dialog');
  document.querySelector('#equipment-dialog-title').textContent = equipment ? 'Modifier un équipement' : 'Ajouter un équipement';
  document.querySelector('#equipment-form-status').textContent = '';
  document.querySelector('#eq-id-input').value = equipment ? equipment.id : '';
  document.querySelector('#eq-name-input').value = equipment ? equipment.name : '';
  document.querySelectorAll('#equipment-form [name=category]').forEach(option => {
    option.checked = option.value === (equipment ? equipment.category : 'pompe');
  });
  document.querySelector('#eq-status-input').value = equipment ? equipment.status : '';
  dialog.showModal();
}

const googleDriveConfig = {
  clientId: import.meta.env.VITE_GOOGLE_CLIENT_ID,
  apiKey: import.meta.env.VITE_GOOGLE_API_KEY,
  appId: import.meta.env.VITE_GOOGLE_APP_ID
};
const hasGoogleDriveConfig = Object.values(googleDriveConfig).every((value) => typeof value === "string" && value.trim());
const isNativePlatform = Capacitor.isNativePlatform();
const googleAndroidClientId = import.meta.env.VITE_GOOGLE_ANDROID_CLIENT_ID;
const hasGoogleNativeConfig = isNativePlatform && [googleAndroidClientId, googleDriveConfig.apiKey, googleDriveConfig.appId]
  .every((value) => typeof value === "string" && value.trim());
const INVENTORY_PAGE_SIZE = 24;
const inventoryCoverage = {
  text: { label: 'Texte disponible', color: '#6fd9ae' },
  photo: { label: 'Photos (métadonnées)', color: '#82b8ff' },
  metadata: { label: 'Métadonnées seules', color: '#ffcd5e' },
  demo: { label: 'Exemples fictifs', color: '#b5a5ef' }
};
let inventoryLayout = 'auto';
let inventoryVisibleCount = INVENTORY_PAGE_SIZE;
let inventoryViewKey = '';
let inventoryFilters = {};

const documents = [
  {
    id: "piscine-facture",
    name: "Fictif - facture piscine.pdf",
    type: "Facture",
    date: "Date fictive : 1 janvier 2099",
    keywords: "piscine facture paiement prix payé cout installation montant",
    summary: "Exemple fictif : le montant total de l'installation du bassin est de 8 900 euros TTC.",
    content: "EXEMPLE FICTIF — FACTURE\nRéférence fictive : EXEMPLE-FACTURE-001\nDate fictive : 1 janvier 2099\nObjet : Installation d'un bassin (scénario fictif)\nMontant total : 8 900 euros TTC\nStatut fictif : réglée\n\nToutes les données de ce document sont inventées."
  },
  {
    id: "piscine-garantie",
    name: "Fictif - garantie pompe piscine.pdf",
    type: "Garantie",
    date: "Date fictive : 1 janvier 2099",
    keywords: "garantie pompe piscine durée échéance fin expire expiration modèle fictif",
    summary: "Exemple fictif : la garantie de l'équipement de piscine expire le 1 janvier 2104.",
    content: "EXEMPLE FICTIF — GARANTIE D'ÉQUIPEMENT\nÉquipement : pompe de piscine, modèle fictif\nDate de début fictive : 1 janvier 2099\nDurée fictive : 5 ans\nFin de garantie fictive : 1 janvier 2104\n\nToutes les données de ce document sont inventées."
  },
  {
    id: "imprimante-facture",
    name: "Fictif - facture imprimante.pdf",
    type: "Facture",
    date: "Date fictive : 1 janvier 2099",
    keywords: "imprimante facture numéro référence achat prix coût montant",
    summary: "Exemple fictif : le montant de l'imprimante est de 449 euros TTC.",
    content: "EXEMPLE FICTIF — FACTURE\nRéférence fictive : EXEMPLE-FACTURE-002\nDate fictive : 1 janvier 2099\nArticle : imprimante, modèle fictif\nMontant fictif : 449 euros TTC\nStatut fictif : réglée\n\nToutes les données de ce document sont inventées."
  },
  {
    id: "habitation-contrat",
    name: "Fictif - contrat habitation.pdf",
    type: "Contrat",
    date: "Date fictive : 1 janvier 2099",
    keywords: "contrat assurance habitation échéance termine fin renouvellement date",
    summary: "Exemple fictif : le contrat habitation arrive à échéance le 31 décembre 2099.",
    content: "EXEMPLE FICTIF — CONTRAT HABITATION\nRéférence fictive : EXEMPLE-CONTRAT-001\nDate d'effet fictive : 1 janvier 2099\nÉchéance fictive : 31 décembre 2099\nReconduction : donnée fictive\n\nToutes les données de ce document sont inventées."
  },
  {
    id: "maison-notice",
    name: "Fictif - notice filtre piscine.pdf",
    type: "Notice",
    date: "Date fictive",
    keywords: "notice filtre piscine entretien nettoyage cartouche",
    summary: "Exemple fictif : le filtre doit être rincé toutes les deux semaines en période d'utilisation.",
    content: "EXEMPLE FICTIF — NOTICE D'ENTRETIEN\nÉquipement : filtre de piscine, modèle fictif\nFréquence fictive de rinçage : toutes les deux semaines en période d'utilisation.\nRemplacement fictif : selon l'usure et au minimum une fois par saison.\n\nToutes les données de ce document sont inventées."
  }
];

const uploadedDocuments = [];
// Références mémoire des photos importées dans cette session ; jamais persistées (B-04).
const sessionPhotoProvider = createSessionFileProvider();
const photoAssetProviders = createAssetProviderRegistry([sessionPhotoProvider]);
const visionPocBuildEnabled = import.meta.env.MODE === "vision-test";
function storedDocument(id) {
  const document = getDocuments().find(entry => entry.id === id);
  if (!document) throw new Error("La copie enregistrée n'est plus présente.");
  return document;
}

function synchronizeStoredPhotoDocuments() {
  for (let index = 0; index < uploadedDocuments.length; index += 1) {
    if (!isPhotoDocument(uploadedDocuments[index])) continue;
    const current = getDocuments().find(document => document.id === uploadedDocuments[index].id);
    if (current) uploadedDocuments[index] = current;
  }
}
const experimentalIndex = new IndexSession();

// Droits Premium (D-02). `VITE_PREMIUM_GATING=1` applique les droits ; sans lui (version actuelle, aucun
// achat proposé), toutes les fonctions restent disponibles et l'écran Abonnement l'indique. Dans tous
// les cas, données, export, suppression et Essentielle restent accessibles.
const premiumEnforced = import.meta.env.VITE_PREMIUM_GATING === "1";
const premiumTestAdapterEnabled = import.meta.env.VITE_PREMIUM_TEST_ADAPTER === "1";
let faceFeatureMounted = false;
const billingPlatform = Capacitor.getPlatform() === "android" ? "android" : "web";
const testBillingAdapter = premiumTestAdapterEnabled ? {
  platform: billingPlatform,
  queryEntitlement: async () => {
    const injected = window.__faTestEntitlement;
    if (injected?.error) throw new Error("Boutique indisponible.");
    return injected ?? { status: "none", productId: null };
  }
} : null;
const entitlementService = createEntitlementService({
  adapter: testBillingAdapter ?? (billingPlatform === "android"
    ? createRevenueCatAndroidAdapter({ apiKey: import.meta.env.VITE_REVENUECAT_ANDROID_API_KEY })
    : { platform: "web", queryEntitlement: async () => ({ status: "none", productId: null }) }),
  cache: createEntitlementStateCache()
});
const premiumAccess = createPremiumAccess({
  entitlement: entitlementService,
  enforced: premiumEnforced,
  getLocal: () => ({
    [LOCAL_CAPABILITIES.WRITING]: localQwenState === "ready",
    [LOCAL_CAPABILITIES.VISUAL]: visualSearchController !== null &&
      ["available", "limited"].includes(document.querySelector("#visual-search-panel")?.dataset.state),
    [LOCAL_CAPABILITIES.FACES]: faceFeatureMounted
  })
});
const checkPremiumAccess = (capabilityId, options) => premiumAccess.check(capabilityId, options);
// État du coffre facial lu à la demande (D-03) ; objet plutôt que variable pour rester utilisable avant son rendu.
const deviceProbe = { vaultCode: null };
let entitlementStartup = Promise.resolve();
if (premiumTestAdapterEnabled) {
  // Les tests attendent la fin de la vérification de démarrage avant d'injecter un état de boutique fictif.
  window.__faRefreshEntitlement = async () => { await entitlementStartup; return entitlementService.refresh(); };
  window.__faRestoreEntitlement = async () => { await entitlementStartup; return entitlementService.restore(); };
}
const ASSISTANT_STATUS_LABELS_LOCKED = "Fonction Premium";
const ASSISTANT_STATUS_LABELS = Object.freeze({
  answered: "Appuyée par une preuve",
  clarification: "Précision nécessaire",
  "no-evidence": "Information non établie",
  conflict: "Sources en conflit : aucune valeur retenue",
  stale: "Sources modifiées : relancez la question",
  error: "Réponse indisponible",
  locked: ASSISTANT_STATUS_LABELS_LOCKED
});
const assistantResponseContexts = new Map();
let assistantService = null;

function getAssistantService() {
  assistantService ??= createAssistantService({
    session: experimentalIndex,
    getDocuments: () => uploadedDocuments,
    getSourceStatuses,
    rankExamples: question => rankDocuments(question, documents),
    semanticSearch: semanticSearchBuildEnabled
      ? question => experimentalIndex.searchWithSemanticCandidates(question, {}, { limit: 3 })
      : null,
    // Questions mémoire d'abord (priorité), sans jamais solliciter le modèle : la réponse vient du service.
    memory: getFamilyMemoryAnswerPort(),
    getAccess: checkPremiumAccess,
    qwen: {
      isSupported: () => canUseLocalQwen(),
      describeUnavailable: () => describeDeviceCapabilities({ writing: { state: localQwenState, localAi: localAi?.getView() ?? null } }).items[0].message,
      getBlockedMessage: () => androidQwen && localQwenState !== "ready" ? `${describeAndroidQwenBadge()}.` : null,
      generate: input => generateQwenAnswer(input),
      onFailure: () => { void refreshLocalQwenAvailability(); }
    }
  });
  return assistantService;
}

// Qwen3 : Ollama sur PC, llama.cpp embarqué dans l'application Android ; iOS et les navigateurs mobiles n'ont pas de moteur.
const isNativeAndroid = !visionPocBuildEnabled && isNativePlatform && Capacitor.getPlatform() === "android";
const androidLocalLlmPlugin = isNativeAndroid ? registerPlugin("LocalLlm") : null;
// Réservé au build de validation matériel (VITE_LOCAL_AI_VALIDATION=1) : permet d'injecter des mesures.
let localAiSnapshotOverride = null;
// La qualification locale (Phase 7bis) décide si, et avec quel profil, Qwen peut répondre sur cet appareil.
const localAi = isNativeAndroid
  ? createLocalAiController({
    engine: {
      getStatus: () => androidQwen.getStatus(),
      runGeneration: request => androidQwen.runGeneration(request)
    },
    getSnapshot: async () => {
      const snapshot = await androidLocalLlmPlugin.getResourceSnapshot();
      return localAiSnapshotOverride ? { ...snapshot, ...localAiSnapshotOverride() } : snapshot;
    }
  })
  : null;
const androidQwen = isNativeAndroid ? createAndroidQwenEngine(androidLocalLlmPlugin, { gate: localAi.gate }) : null;
if (localAi && import.meta.env.VITE_LOCAL_AI_VALIDATION === "1") {
  void import("./local-ai-validation.js").then(({ installLocalAiValidationHook }) => installLocalAiValidationHook({
    localAi,
    androidQwen,
    plugin: androidLocalLlmPlugin,
    setSnapshotOverride: provider => { localAiSnapshotOverride = provider; }
  }));
}
const localQwenPlace = isNativeAndroid ? "cet appareil" : "ce PC";
let androidQwenStatus = null;

function canUseLocalQwen() {
  if (visionPocBuildEnabled) return false;
  if (isNativeAndroid) return true;
  const mobileBrowser = navigator.userAgentData?.mobile === true ||
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  return !isNativePlatform && !mobileBrowser;
}
let localQwenState = canUseLocalQwen() ? "checking" : "unsupported";
let localQwenCheck = null;
const localQwenBadgeLabels = {
  checking: "Réponses rédigées · vérification…",
  ready: "Réponses rédigées · prêtes",
  "model-missing": "Réponses rédigées non disponibles · règles locales",
  unreachable: "Réponses rédigées non disponibles · règles locales",
  unsupported: "Réponses rédigées : non disponibles sur mobile"
};

function generateQwenAnswer(input) {
  return generateLocalQwenAnswer(input, androidQwen ? { requestRawOutput: androidQwen.requestRawOutput } : undefined);
}

function describeAndroidQwenBadge() {
  if (androidQwenStatus?.state !== "ready") return describeAndroidQwenState(androidQwenStatus);
  switch (localAi.getView().state) {
    case "active": return "Réponses rédigées · prêtes";
    case "limited": return "Réponses rédigées · prêtes (mode limité)";
    case "prequalifying":
    case "qualifying": return "Réponses rédigées · vérification en cours";
    case "unavailable": return "Réponses rédigées · indisponibles sur cet appareil";
    default: return "Réponses rédigées · vérification requise";
  }
}

function renderLocalAiPanel() {
  const panel = document.querySelector("#local-ai-panel");
  if (!panel || !localAi) return;
  const view = localAi.getView();
  const running = ["prequalifying", "qualifying"].includes(view.state);
  panel.hidden = androidQwenStatus?.state !== "ready";
  document.querySelector("#local-ai-status").textContent = view.message;
  const qualify = document.querySelector("#local-ai-qualify");
  qualify.hidden = running;
  qualify.textContent = view.state === "needs-qualification" ? "Vérifier l'IA locale" : "Vérifier à nouveau";
  document.querySelector("#local-ai-cancel").hidden = !running;
}

// Combine l'état du modèle téléchargé et la décision de qualification locale.
function syncAndroidQwenState() {
  if (!androidQwen || !androidQwenStatus) return;
  localQwenState = androidQwenStatus.state === "ready"
    ? (localAi.getView().active ? "ready" : "qualification-required")
    : androidQwenStatus.state;
  renderLocalQwenBadge();
  renderLocalAiPanel();
}

function renderLocalQwenBadge() {
  const badge = document.querySelector("#assistant-qwen-badge");
  // Les avantages complémentaires dépendent de l'état local : l'écran Abonnement suit.
  renderSubscriptionPanel();
  renderDeviceCapabilities();
  if (!badge) return;
  badge.textContent = androidQwen && androidQwenStatus
    ? describeAndroidQwenBadge()
    : localQwenBadgeLabels[localQwenState] ?? localQwenBadgeLabels.checking;
}

function applyAndroidQwenStatus(status) {
  androidQwenStatus = status;
  syncAndroidQwenState();
}

if (localAi) {
  localAi.subscribe(syncAndroidQwenState);
  document.querySelector("#local-ai-qualify")?.addEventListener("click", () => {
    localAi.qualify().catch(error => {
      document.querySelector("#local-ai-status").textContent =
        `La vérification de l'IA locale a échoué : ${error instanceof Error ? error.message : "erreur non détaillée"}`;
    });
  });
  document.querySelector("#local-ai-cancel")?.addEventListener("click", () => localAi.cancelQualification());
}

function refreshLocalQwenAvailability() {
  if (visionPocBuildEnabled) return Promise.resolve("unsupported");
  if (!canUseLocalQwen()) {
    localQwenState = "unsupported";
    renderLocalQwenBadge();
    return Promise.resolve(localQwenState);
  }
  if (androidQwen) {
    androidQwenUnsubscribe ??= androidQwen.onStateChange(applyAndroidQwenStatus);
    // Lance ou reprend le téléchargement du modèle ; sans Wi-Fi non limité, il attend.
    localQwenCheck ??= localAi.load().catch((error) => {
      console.error("L'état de qualification de l'IA locale est illisible :", error);
    }).then(() => androidQwen.ensureModel()).then((status) => {
      applyAndroidQwenStatus(status);
      return status.state;
    }).catch((error) => {
      console.error("Le moteur Qwen3 mobile est indisponible :", error);
      applyAndroidQwenStatus({ state: "error", percent: 0, message: "Les réponses rédigées sont indisponibles sur cet appareil." });
      return "error";
    }).finally(() => { localQwenCheck = null; });
    return localQwenCheck;
  }
  localQwenCheck ??= checkLocalQwenAvailability().then((state) => {
    localQwenState = state;
    renderLocalQwenBadge();
    return state;
  }).finally(() => { localQwenCheck = null; });
  return localQwenCheck;
}
let androidQwenUnsubscribe = null;
const invalidContentProvenance = new WeakSet();
let driveSelectionGeneration = 0;
let driveSelectionSettled = null;
let removingSessionFiles = false;
const form = document.querySelector("#experimental-index-form");
const input = document.querySelector("#experimental-index-query");
const stopSearchDictation = initSearchDictation();
const experimentalIndexForm = form;
const experimentalIndexQuery = input;
const contractFilter = document.querySelector('#search-contract-filter');
function contractsOnly() {
  return contractFilter.getAttribute('aria-pressed') === 'true';
}
function setContractsOnly(active) {
  contractFilter.setAttribute('aria-pressed', String(active));
  contractFilter.querySelector('span').textContent = active ? 'Contrats uniquement' : 'Contrats';
}
function isContract(document) {
  return document && getInventoryTypeKey(document) === 'contrat';
}
const experimentalIndexDateType = document.querySelector("#experimental-index-date-type");
const experimentalIndexDateFrom = document.querySelector("#experimental-index-date-from");
const experimentalIndexDateTo = document.querySelector("#experimental-index-date-to");
const experimentalIndexPerson = document.querySelector("#experimental-index-person");
const experimentalIndexPlace = document.querySelector("#experimental-index-place");
const experimentalIndexStatus = document.querySelector("#experimental-index-status");
const experimentalIndexResults = document.querySelector("#experimental-index-results");
const photoVisionPocPanel = document.querySelector("#photo-vision-poc");
if (visionPocBuildEnabled && photoVisionPocPanel) {
  photoVisionPocPanel.hidden = false;
  void import("./photo-vision-poc.js")
    .then(({ mountPhotoVisionPoc }) => mountPhotoVisionPoc({
      onDocumentsChanged(documents) {
        const existing = uploadedDocuments.filter(entry => !entry.photoVisionPoc);
        uploadedDocuments.splice(0, uploadedDocuments.length, ...existing, ...documents);
        refreshExperimentalIndex();
      }
    }))
    .catch(error => {
      console.error("Impossible d'initialiser le POC de vision locale.", error);
      const status = document.querySelector("#photo-vision-poc-status");
      if (status) {
        status.setAttribute("role", "alert");
        status.textContent = `POC de vision indisponible : ${error instanceof Error ? error.message : "erreur non détaillée"}`;
      }
    });
}
const semanticSearchPanel = document.querySelector("#semantic-search-panel");
const semanticSearchStatus = document.querySelector("#semantic-search-status");
const semanticSearchResults = document.querySelector("#semantic-search-results");
document.querySelector("#semantic-search-threshold").textContent =
  SEMANTIC_SEARCH_MIN_SCORE.toFixed(2).replace(".", ",");
const semanticSearchBuildEnabled = !visionPocBuildEnabled &&
  (import.meta.env.DEV || import.meta.env.MODE === "semantic-test");
let semanticSearchGeneration = 0;
let semanticSearchRunning = false;
let pendingSemanticSearch = null;
const searchQwenPanel = document.querySelector("#search-qwen-panel");
const searchQwenStatus = document.querySelector("#search-qwen-status");
const searchQwenAnswer = document.querySelector("#search-qwen-answer");
const searchQwenCancelButton = document.querySelector("#search-cancel-qwen");
const deadlineStatus = document.querySelector("#experimental-deadline-status");
const deadlineResults = document.querySelector("#experimental-deadline-results");
const deadlineReview = document.querySelector("#experimental-deadline-review");
const deadlineReviewList = document.querySelector("#experimental-deadline-review-list");
let experimentalQuery = "";
let searchQwenRequest = null;
let driveObservation = "unknown";
let localImportFailed = false;
let oneDriveObservation = "unknown";
let dropboxObservation = "unknown";
let oneDriveAccountFingerprint = null;
let dropboxAccountFingerprint = null;
const sourceRunStatuses = new Map();
const sourceRunStorageErrors = new Map();

function updateExperimentalFacet(select, defaultLabel, entries) {
  const selected = select.value;
  const options = [{ value: "", label: defaultLabel }, ...entries];
  select.replaceChildren(...options.map(({ value, label }) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    return option;
  }));
  if (options.some(option => option.value === selected)) select.value = selected;
}

function refreshExperimentalFacets(records) {
  const membersById = new Map(getFamilyMembers().map(member => [member.id, member]));
  const people = new Map();
  const places = new Set();
  for (const record of records) {
    for (const field of record.fields) {
      if (field.name === "personIds") {
        for (const id of field.value.split(",").map(value => value.trim()).filter(Boolean)) {
          people.set(id, membersById.get(id)?.name || "Membre associé");
        }
      } else if (field.name === "place") {
        places.add(field.value);
      }
    }
  }
  updateExperimentalFacet(experimentalIndexPerson, "Toutes les personnes",
    [...people].sort((a, b) => a[1].localeCompare(b[1], "fr"))
      .map(([value, label]) => ({ value, label })));
  updateExperimentalFacet(experimentalIndexPlace, "Tous les lieux",
    [...places].sort((a, b) => a.localeCompare(b, "fr"))
      .map(value => ({ value, label: value })));
}

function getExperimentalIndexFilters() {
  return Object.fromEntries([
    ["sourceId", experimentalIndexForm.elements.namedItem("sourceId").value],
    ["type", experimentalIndexForm.elements.namedItem("type").value],
    ["coverage", experimentalIndexForm.elements.namedItem("coverage").value],
    ["dateType", experimentalIndexDateType.value],
    ["dateFrom", experimentalIndexDateFrom.value],
    ["dateTo", experimentalIndexDateTo.value],
    ["personId", experimentalIndexPerson.value],
    ["place", experimentalIndexPlace.value]
  ].filter(([, value]) => value));
}

function getUnifiedIndexSearchRequest(query) {
  const photos = mergeInventoryDocuments(uploadedDocuments, getDocuments()).filter(isPhotoDocument);
  return createUnifiedIndexQuery(query, { members: getFamilyMembers(), photos });
}

// Moteur unique de la mémoire familiale : l'interface lui délègue toute question photo
// entièrement interprétée et n'applique aucune règle de recherche elle-même.
let faceAssociationsReader = null;
let familyMemoryService = null;
let memorySearchToken = 0;

function getFamilyMemory() {
  familyMemoryService ??= createFamilyMemoryService({
    getPhotos: () => mergeInventoryDocuments(uploadedDocuments, getDocuments()).filter(isPhotoDocument),
    getMembers: getFamilyMembers,
    getGroups: getMemoryGroups,
    getFaceAssociations: faceAssociationsReader,
    getAccess: checkPremiumAccess
  });
  return familyMemoryService;
}

// Retourne le plan d'interprétation à exécuter par le service, ou null pour le parcours multi-sources habituel
// (filtres choisis, coordonnées, question de source, termes libres non interprétés). L'éligibilité est
// celle de l'Assistant (`planMemoryQuestion`) : mêmes questions, mêmes plans.
function getMemoryPlan(query, selectedFilterCount) {
  if (selectedFilterCount || contractsOnly()) return null;
  return planMemoryQuestion(query, { memory: getFamilyMemoryProxy(), getLegacyRequest: getUnifiedIndexSearchRequest });
}

// Le service est recréé quand une source facultative change : les consommateurs le résolvent à chaque appel.
function getFamilyMemoryProxy() {
  return {
    interpret: question => getFamilyMemory().interpret(question),
    search: query => getFamilyMemory().search(query),
    revision: () => getFamilyMemory().revision()
  };
}

let familyMemoryAnswerPort = null;

function getFamilyMemoryAnswerPort() {
  familyMemoryAnswerPort ??= createFamilyMemoryAnswerPort({
    memory: getFamilyMemoryProxy(),
    getMembers: getFamilyMembers,
    getGroups: getMemoryGroups,
    getLegacyRequest: getUnifiedIndexSearchRequest,
    getCorpusRevision: () => experimentalIndex.getRevision(),
    getAccess: checkPremiumAccess,
    describeSource: photo => ({ sourceId: INDEX_SOURCES[getInventorySource(photo)], accountRef: getInventoryAccountRef(photo) ?? null })
  });
  return familyMemoryAnswerPort;
}

// Délègue la recherche au service ; les réponses tardives d'une question remplacée sont ignorées.
function runMemorySearch(plan) {
  // Les photos trouvées par la mémoire familiale vivent dans le segment Photos.
  if (searchMode === 'docs') setSearchMode('photos', { refresh: false });
  const token = memorySearchToken;
  renderVisualSearchSuggestions([]);
  if (plan.status === "clarification") {
    renderUnifiedPhotoResults([], { kind: "clarification" });
    experimentalIndexStatus.textContent = getPhotoQueryClarification(plan.clarificationReason);
    return;
  }
  experimentalIndexStatus.textContent = "Recherche dans la mémoire familiale…";
  getFamilyMemory().search(plan.query).then(result => {
    if (token !== memorySearchToken) return;
    experimentalIndexStatus.textContent = "";
    renderUnifiedPhotoResults.memory(result, plan);
  }).catch(error => {
    if (token !== memorySearchToken) return;
    console.error("La recherche dans la mémoire familiale a échoué :", error);
    renderUnifiedPhotoResults([], { kind: "error" });
    experimentalIndexStatus.textContent = "La recherche dans la mémoire familiale a échoué. Réessayez ou vérifiez vos photos et annotations.";
  });
}

function getPhotoQueryClarification(reason) {
  return memoryClarificationMessage(reason);
}

let oneDriveScanController = null;
let oneDriveScanSettled = null;
let dropboxScanController = null;
let dropboxScanSettled = null;
// Filtre « membre » de Rappels (valeur de session) ; déclaré ici car showView() s'exécute avant la définition de renderAlerts.
let alertMemberFilter = "all";

// Suivi des parcours OneDrive/Dropbox : une barre fine par source, visible dans toutes les vues tant que
// l'application reste ouverte ; le détail (statut, arrêt, revue) s'ouvre au clic. Pas de pourcentage : le total est inconnu.
const cloudScanBars = document.querySelector("#cloud-scan-bars");
const cloudScanAnnouncer = document.querySelector("#cloud-scan-announcer");
const cloudScanLabels = { onedrive: "OneDrive", dropbox: "Dropbox" };
const cloudScanPhaseLabels = { running: "en cours", done: "terminée", stopped: "arrêtée", error: "interrompue" };
const cloudScanProgressAt = {};

function cloudScanBar(source) {
  return cloudScanBars.querySelector(`[data-cloud-scan-bar="${source}"]`);
}

function describeCloudScanBar(source, phase, text) {
  const bar = cloudScanBar(source);
  bar.dataset.state = phase;
  bar.title = text;
  bar.setAttribute("aria-label", `Indexation ${cloudScanLabels[source]} ${cloudScanPhaseLabels[phase]}. ${text} Afficher le détail.`);
}

function showCloudScan(source, text, { phase = "running", announce = "" } = {}) {
  describeCloudScanBar(source, phase, text);
  cloudScanBar(source).hidden = false;
  cloudScanBars.hidden = false;
  if (announce) cloudScanAnnouncer.textContent = announce;
}

function updateCloudScanProgress(source, text) {
  const now = Date.now();
  if (now - (cloudScanProgressAt[source] || 0) < 1000) return;
  cloudScanProgressAt[source] = now;
  describeCloudScanBar(source, "running", text);
}

function hideCloudScan(source) {
  cloudScanBar(source).hidden = true;
  cloudScanBars.hidden = ![...cloudScanBars.querySelectorAll("[data-cloud-scan-bar]")].some(bar => !bar.hidden);
}

function finishCloudScan(source, { state, files, added, pending = 0, reason = "" }) {
  const counts = `${files} fichier(s) parcouru(s), ${added} copie(s) ajoutée(s)`;
  const text = state === "complete"
    ? `Terminé · ${counts}${pending ? ` · ${pending} changement(s) à examiner` : ""}.`
    : state === "interrupted"
      ? `Arrêté · ${counts} ; les copies déjà ajoutées sont conservées.`
      : `Interrompu${reason ? ` : ${reason}` : ""} · ${counts}.`;
  showCloudScan(source, text, {
    phase: state === "complete" ? "done" : state === "interrupted" ? "stopped" : "error",
    announce: `Indexation ${cloudScanLabels[source]} : ${text}`
  });
}

cloudScanBars.addEventListener("click", event => {
  const bar = event.target.closest("[data-cloud-scan-bar]");
  if (!bar) return;
  const source = bar.dataset.cloudScanBar;
  openCloudPanel(source);
  // Une indexation terminée, arrêtée ou interrompue est considérée comme consultée une fois son détail ouvert.
  if (bar.dataset.state !== "running") hideCloudScan(source);
});

function sourceName(sourceId) {
  return sourceId === "drive" ? "Google Drive" : sourceId === "onedrive" ? "OneDrive" : sourceId === "dropbox" ? "Dropbox" : "Local";
}

function getSourceStatuses() {
  return describeSources(experimentalIndex.getAllRecords(), {
    driveConfigured: Boolean(googleDriveClient),
    driveToken: Boolean(googleDriveClient?.hasAccessToken),
    driveState: driveObservation,
    localState: activeScanWorkers.size ? "working" : localImportFailed ? "error" : "unknown",
    oneDriveState: oneDriveObservation,
    dropboxState: dropboxObservation,
    sourceRuns: [...sourceRunStatuses.values()],
    accountRefs: {
      ...(oneDriveAccountFingerprint ? { onedrive: oneDriveAccountFingerprint } : {}),
      ...(dropboxAccountFingerprint ? { dropbox: dropboxAccountFingerprint } : {})
    }
  });
}

function renderExperimentalSources() {
  const statuses = getSourceStatuses();
  deadlineResults.querySelectorAll("[data-deadline-source]").forEach(element => {
    const source = statuses.find(status => status.sourceId === element.dataset.deadlineSource);
    element.textContent = source?.access || "Accès actuel à l'original inconnu.";
  });
  if (activeView === 'vos-donnees') renderInventorySourceStatus();
  return statuses;
}

async function persistSourceRun({
  sourceId,
  accountRef = null,
  scopeKind,
  state,
  startedAt,
  finishedAt = null,
  discoveredCount = null,
  processedCount = 0,
  failedCount = 0,
  failureReason = null
}) {
  const id = sourceRunStatusId(sourceId, accountRef);
  const previous = sourceRunStatuses.get(id);
  const record = createSourceRunStatus({
    sourceId,
    accountRef,
    scopeKind,
    state,
    startedAt,
    finishedAt,
    lastSuccessfulAt: state === "complete" ? finishedAt : previous?.lastSuccessfulAt || null,
    discoveredCount,
    processedCount,
    failedCount,
    failureReason
  });
  sourceRunStatuses.set(record.id, record);
  renderExperimentalSources();
  try {
    const persisted = await saveSourceRunStatus(record);
    sourceRunStatuses.set(persisted.id, persisted);
    sourceRunStorageErrors.delete(record.id);
  } catch (error) {
    sourceRunStorageErrors.set(record.id, error instanceof Error ? error.message : "Erreur de stockage non détaillée.");
    console.error("Impossible de persister l'état de parcours d'une source :", error);
  }
  renderExperimentalSources();
}

function sourceRunFailureReason(error) {
  const message = error instanceof Error ? error.message : "Erreur non détaillée.";
  return message.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 240)
    || "Erreur non détaillée.";
}

async function restoreSourceRunStatuses() {
  try {
    const statuses = await loadSourceRunStatuses();
    sourceRunStorageErrors.clear();
    statuses.forEach(status => sourceRunStatuses.set(status.id, status));
    for (const status of statuses.filter(item => item.state === "running")) {
      await persistSourceRun({
        ...status,
        state: "interrupted",
        finishedAt: new Date().toISOString()
      });
    }
  } catch (error) {
    sourceRunStorageErrors.set("load", error instanceof Error ? error.message : "Erreur de stockage non détaillée.");
    console.error("Impossible de restaurer les états de parcours des sources :", error);
  }
  renderExperimentalSources();
}

function findExperimentalDocument(sourceId, itemId, accountRef) {
  for (let i = uploadedDocuments.length - 1; i >= 0; i -= 1) {
    const doc = uploadedDocuments[i];
    if (doc.id === itemId && getInventorySource(doc) === sourceId &&
        (accountRef === undefined || getInventoryAccountRef(doc) === accountRef)) return doc;
  }
  return undefined;
}

function addDeadlineCopyAction(item, sourceId, itemId, accountRef) {
  const sourceDocument = findExperimentalDocument(sourceId, itemId, accountRef);
  if (!sourceDocument || typeof sourceDocument.content !== "string" || !sourceDocument.content.trim()) {
    addTextElement(item, "p", "", "Copie textuelle indisponible dans Famili-IA.");
    return;
  }
  const button = addTextElement(item, "button", "source-button ui-button ui-button--secondary", "Voir la copie dans Famili-IA");
  button.type = "button";
  button.addEventListener("click", () => {
    const current = findExperimentalDocument(sourceId, itemId, accountRef);
    if (!current || typeof current.content !== "string" || !current.content.trim()) {
      refreshExperimentalIndex();
      deadlineStatus.textContent = "Cette copie n'est plus disponible dans Famili-IA.";
      return;
    }
    openSource(current);
  });
}

function renderExperimentalDeadlines(sourceStatuses) {
  const now = new Date();
  const referenceDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const result = findIndexDeadlines(experimentalIndex, referenceDate, 90);
  deadlineResults.replaceChildren();
  deadlineReviewList.replaceChildren();
  for (const candidate of result.candidates) {
    const item = document.createElement("li");
    item.className = "experimental-result";
    addTextElement(item, "h3", "experimental-result-name", candidate.name || "Nom inconnu");
    addTextElement(item, "p", "", `Source : ${sourceName(candidate.sourceId)}`);
    const deadlineLabel = candidate.estimated ? "Échéance estimée" : "Échéance proposée";
    addTextElement(item, "p", "", `${deadlineLabel} : ${candidate.dueDate} · dans ${candidate.daysUntil} jour(s) · à confirmer`);
    addTextElement(item, "p", "search-evidence", `Extrait : « ${candidate.proof.excerpt} »${candidate.proof.location ? ` (${candidate.proof.location})` : ""}`);
    const access = sourceStatuses.find(status => status.sourceId === candidate.sourceId);
    const accessElement = addTextElement(item, "p", "", access?.access || "Accès actuel à l'original inconnu.");
    accessElement.dataset.deadlineSource = candidate.sourceId;
    addTextElement(item, "p", "", "Couverture : texte partiellement recherché ; fraîcheur inconnue.");
    addDeadlineCopyAction(item, candidate.sourceId, candidate.itemId, candidate.accountRef);
    addDeadlineAlertAction(item, candidate);
    deadlineResults.appendChild(item);
  }
  for (const entry of result.needReview) {
    const item = document.createElement("li");
    item.className = "experimental-result";
    addTextElement(item, "p", "", `${entry.name || "Nom inconnu"} · ${sourceName(entry.sourceId)} · ${entry.reason}`);
    addDeadlineCopyAction(item, entry.sourceId, entry.itemId, entry.accountRef);
    deadlineReviewList.appendChild(item);
  }
  deadlineReview.hidden = result.needReview.length === 0;
  deadlineStatus.textContent = `${result.candidates.length} proposition(s) à vérifier ; ${result.outsidePeriod} échéance(s) détectée(s) hors période ; ${result.needReview.length} document(s) à vérifier.`;
  if (result.ineligible.length) deadlineStatus.textContent += ` ${result.ineligible.length} échéance(s) non admissible(s).`;
}

function addDeadlineAlertAction(item, candidate) {
  const status = item.closest('.assistant-source')
    ? document.querySelector('#assistant-status') : deadlineStatus;
  let proposal;
  try {
    const copies = getDocuments().filter(entry => entry.id === candidate.itemId);
    if (copies.length !== 1) throw new Error("Alerte non disponible : copie persistée absente ou ambiguë.");
    const record = experimentalIndex.getAllRecords().find(entry =>
      entry.sourceId === candidate.sourceId && entry.accountRef === candidate.accountRef && entry.itemId === candidate.itemId);
    const content = experimentalIndex.getAllContentDocs().find(entry =>
      entry.sourceId === candidate.sourceId && entry.accountRef === candidate.accountRef && entry.itemId === candidate.itemId);
    proposal = prepareDocumentAlertAction(candidate, copies[0], record, content);
  } catch (error) {
    addTextElement(item, "p", "household-note", error instanceof Error ? error.message : "Alerte non disponible : préparation impossible.");
    return;
  }
  const buttonLabel = candidate.estimated
    ? "Confirmer l’estimation et créer l’alerte"
    : "Confirmer la date et créer l’alerte";
  const button = addTextElement(item, "button", "source-button ui-button ui-button--secondary", buttonLabel);
  button.type = "button";
  let pending = false;
  button.addEventListener("click", async () => {
    if (pending) return;
    pending = true;
    button.disabled = true;
    let saved = false;
    try {
      const current = getDocuments().filter(entry => entry.id === proposal.itemId);
      if (current.length !== 1) throw new Error("La copie source est absente ou ambiguë.");
      assertDocumentAlertSource(current[0], proposal);
      const confirmed = await askConfirmation({
        eyebrow: "ÉCHÉANCE À CONFIRMER",
        title: candidate.estimated ? "Confirmer l’estimation de l’échéance ?" : "Confirmer l’échéance ?",
        paragraphs: [
          `Échéance au ${candidate.dueDate} (${proposal.documentType}).`,
          ...(candidate.estimated
            ? ["Cette date est calculée à partir de la date d’achat et de la durée de garantie. Vérifiez les deux preuves avant de confirmer."]
            : [])
        ],
        quoteLabel: `Preuve · source : ${sourceName(candidate.sourceId)}`,
        quote: `« ${candidate.proof.excerpt} »`,
        notes: ["Cela enregistre votre confirmation dans Famili-IA et crée une alerte, selon vos préférences de notification. L’original dans la source ne sera pas modifié."],
        confirmLabel: "Confirmer et créer l’alerte"
      });
      if (!confirmed) {
        status.textContent = "Échéance laissée en proposition ; aucune alerte ni notification n’a été créée.";
        return;
      }
      const { document: confirmedDocument, alreadyConfirmed } = await confirmDocumentDeadline(proposal);
      saved = true;
      const uploadedIndex = uploadedDocuments.findIndex(entry =>
        matchesDocumentAlertIdentity(entry, proposal));
      if (uploadedIndex !== -1) uploadedDocuments[uploadedIndex] = confirmedDocument;
      const restoreStatus = await experimentalIndex.restoreDocumentContent(confirmedDocument);
      if (restoreStatus !== "verified") {
        throw new Error("La provenance du contenu n’a pas pu être revérifiée après l’enregistrement.");
      }
      refreshExperimentalIndex();
      if (activeView === 'alertes') {
        renderAlerts(document.querySelector('.alert-filter-tab[aria-pressed="true"]')?.dataset.filter ?? 'à-traiter');
      }
      status.textContent = alreadyConfirmed
        ? "Cette échéance est déjà confirmée ; aucune alerte en double n’a été créée."
        : "Échéance confirmée et alerte créée ou actualisée dans Famili-IA ; preuve, source et choix utilisateur conservés.";
    } catch (error) {
      console.error("Impossible de confirmer l'échéance et de créer l'alerte.", error);
      if (saved) invalidateAssistantResponses(true);
      status.textContent = saved
        ? "Le rappel est enregistré, mais les sources affichées n’ont pas pu être actualisées. Rechargez la page pour les vérifier."
        : `Échec de l'enregistrement de l'alerte : ${error instanceof Error ? error.message : "erreur non détaillée"}. Vérifiez la proposition avant de réessayer.`;
    } finally {
      pending = false;
      button.disabled = false;
    }
  });
}

function renderSemanticCandidate(candidate, sourceStatuses) {
  const sourceDocument = findExperimentalDocument(candidate.sourceId, candidate.itemId, candidate.accountRef);
  if (!sourceDocument || isPhotoDocument(sourceDocument)) return false;
  const record = experimentalIndex.getAllRecords().find(entry =>
    entry.sourceId === candidate.sourceId && entry.accountRef === (candidate.accountRef ?? null) &&
    entry.itemId === candidate.itemId);
  if (!record) return false;
  const sourceAccess = sourceStatuses.find(status => status.sourceId === candidate.sourceId)?.access;
  const description = describeExperimentalResult({
    sourceId: candidate.sourceId,
    accountRef: candidate.accountRef ?? null,
    itemId: candidate.itemId,
    name: candidate.name,
    coverage: record.coverage,
    reasons: []
  }, record, sourceDocument, sourceAccess);
  const item = document.createElement("li");
  item.className = "res semantic-result";
  item.append(auroreIcon("rings", "rings"));
  addTextElement(item, "span", "pill", "Piste sémantique");
  addTextElement(item, "h3", "", description.name);
  addTextElement(item, "p", "meta", `${description.sourceLabel} · ${description.coverageLabel} · accès à l'original non garanti`);
  addTextElement(item, "p", "semantic-result-score", `Score cosinus brut : ${candidate.score.toFixed(3)}`);
  addTextElement(item, "p", "semantic-result-warning",
    "Ce rapprochement automatique n'est pas une preuve. Vérifiez le segment exact ci-dessous dans la copie.");
  const excerpt = addTextElement(item, "blockquote", "proof", "");
  addTextElement(excerpt, "small", "", "Segment indexé rapproché — non validé");
  addTextElement(excerpt, "q", "", candidate.segmentText);
  if (description.canViewCopy) {
    const button = addTextElement(item, "button", "ui-button ui-button--secondary", "Voir la copie");
    button.type = "button";
    button.addEventListener("click", () => {
      const current = findExperimentalDocument(candidate.sourceId, candidate.itemId, candidate.accountRef);
      if (!current || typeof current.content !== "string" || !current.content.trim()) {
        refreshExperimentalIndex();
        experimentalIndexStatus.textContent = "Cette copie n'est plus disponible dans Famili-IA.";
        return;
      }
      openSource(current);
    });
  } else {
    addTextElement(item, "p", "search-copy-unavailable", "Copie textuelle indisponible dans Famili-IA.");
  }
  const details = addTextElement(item, "details", "search-result-details", "");
  addTextElement(details, "summary", "", "Source et provenance");
  addTextElement(details, "p", "", candidate.provenance
    ? "Une provenance de contenu est conservée dans l'index."
    : "Aucune provenance détaillée n'est disponible dans l'index.");
  for (const detail of description.details) addTextElement(details, "p", "", detail);
  semanticSearchResults.append(item);
  return true;
}

async function drainSemanticSearchQueue() {
  if (semanticSearchRunning) return;
  semanticSearchRunning = true;
  try {
    while (pendingSemanticSearch) {
      const request = pendingSemanticSearch;
      pendingSemanticSearch = null;
      if (request.generation !== semanticSearchGeneration) continue;
      try {
        const result = await experimentalIndex.searchWithSemanticCandidates(
          request.query, request.filters, { limit: 100 }
        );
        if (request.generation !== semanticSearchGeneration) continue;
        if (result.semanticStatus === "unavailable") {
          semanticSearchStatus.textContent =
            `Suggestions sémantiques indisponibles : ${result.semanticError} Les résultats lexicaux restent affichés.`;
          continue;
        }
        const candidates = result.semanticCandidates.filter(candidate => {
          if (candidate.score < SEMANTIC_SEARCH_MIN_SCORE) return false;
          const key = JSON.stringify([candidate.sourceId, candidate.accountRef ?? null, candidate.itemId]);
          if (request.lexicalKeys.has(key)) return false;
          const sourceDocument = findExperimentalDocument(candidate.sourceId, candidate.itemId, candidate.accountRef);
          if (!sourceDocument || isPhotoDocument(sourceDocument)) return false;
          if (request.contractsOnly && !isContract(sourceDocument)) return false;
          return !request.importDateRange ||
            isWithinDateRange(sourceDocument.importedAt, request.importDateRange);
        });
        const shown = candidates.slice(0, 3)
          .filter(candidate => renderSemanticCandidate(candidate, request.sourceStatuses)).length;
        const thresholdLabel = SEMANTIC_SEARCH_MIN_SCORE.toFixed(2).replace(".", ",");
        semanticSearchStatus.textContent = shown
          ? `${shown} piste${shown === 1 ? "" : "s"} sémantique${shown === 1 ? "" : "s"} au-dessus du seuil exploratoire ${thresholdLabel}, classée${shown === 1 ? "" : "s"} par score brut. Vérifiez le segment et la copie.`
          : `Aucune piste sémantique supplémentaire au seuil exploratoire ${thresholdLabel}. Les résultats lexicaux restent disponibles.`;
      } catch (error) {
        if (request.generation !== semanticSearchGeneration) continue;
        console.error("La recherche sémantique locale a échoué :", error);
        semanticSearchStatus.textContent =
          `Suggestions sémantiques indisponibles : ${error instanceof Error ? error.message : "erreur non détaillée"}. Les résultats lexicaux restent affichés.`;
      }
    }
  } finally {
    semanticSearchRunning = false;
    if (pendingSemanticSearch) void drainSemanticSearchQueue();
  }
}

function queueSemanticSearch(request) {
  if (!request.query.trim() || request.kind === "photo" || request.filters.type === "photo") return;
  semanticSearchPanel.hidden = false;
  semanticSearchResults.replaceChildren();
  if (!semanticSearchBuildEnabled) {
    semanticSearchStatus.textContent =
      "Les suggestions sémantiques sont réservées au build de test dédié. La recherche lexicale reste disponible.";
    return;
  }
  semanticSearchStatus.textContent = semanticSearchRunning
    ? "En attente de la fin de la recherche sémantique locale précédente. Les résultats lexicaux restent affichés."
    : "Calcul sémantique local en cours. Les résultats lexicaux restent affichés.";
  pendingSemanticSearch = request;
  void drainSemanticSearchQueue();
}

function renderVisualSearchSuggestions(items) {
  const results = document.querySelector("#visual-search-ranked-results");
  if (!results) return;
  results.replaceChildren();
  for (const [index, item] of items.entries()) {
    const row = document.createElement("li");
    row.className = "visual-search-result";
    const photo = item.photo;
    const thumbnail = getPhotoThumbnailDataUrl(photo.photoThumbnail);
    if (thumbnail) {
      const image = document.createElement("img");
      image.src = thumbnail;
      image.alt = `Aperçu de ${photo.name || photo.originalName || "la photo"}`;
      image.loading = "lazy";
      image.decoding = "async";
      row.append(image);
    }
    const title = document.createElement("strong");
    title.textContent = `${index + 1}. ${photo.name || photo.originalName || "Photo sans nom"}`;
    row.append(title);
    const score = document.createElement("span");
    score.className = "visual-search-result-score";
    score.textContent = `Indice de similarité : ${item.similarity.toFixed(3)} — classement indicatif, non probant.`;
    row.append(score);
    const details = document.createElement("button");
    details.type = "button";
    details.className = "ui-button ui-button--secondary";
    details.textContent = "Détail";
    details.setAttribute("aria-label", `Voir le détail de ${photo.name || photo.originalName || "la photo"}`);
    details.addEventListener("click", () => openPhotoDetailsDialog(photo));
    row.append(details);
    results.append(row);
  }
  results.hidden = items.length === 0;
}

function clearVisualSearchSuggestions() {
  const panel = document.querySelector("#visual-search-panel");
  const results = document.querySelector("#visual-search-ranked-results");
  if (panel) panel.hidden = !experimentalQuery.trim();
  if (results) {
    results.replaceChildren();
    results.hidden = true;
  }
}

// Recherche › Photos (R8) : segments Documents / Photos, filtres personne et origine, couverture.
let searchMode = 'docs';
const photoFilters = { personId: null, origin: null };

function setSearchMode(mode, { refresh = true } = {}) {
  if (mode === searchMode) return;
  searchMode = mode;
  document.querySelector('#view-recherche').dataset.searchMode = mode;
  document.querySelectorAll('[data-search-mode]').forEach(button => {
    if (button.tagName === 'BUTTON') button.setAttribute('aria-pressed', String(button.dataset.searchMode === mode));
  });
  if (mode === 'photos') renderPhotoFilterChips();
  if (refresh) refreshExperimentalIndex();
}

function renderPhotoFilterChips() {
  const members = getFamilyMembers();
  const makeChip = (label, pressed, onClick, attribute) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'fchip';
    button.textContent = label;
    button.setAttribute('aria-pressed', String(pressed));
    Object.assign(button.dataset, attribute);
    button.addEventListener('click', onClick);
    return button;
  };
  document.querySelector('#photos-people').replaceChildren(...members.map(member =>
    makeChip(member.name, photoFilters.personId === member.id, () => {
      photoFilters.personId = photoFilters.personId === member.id ? null : member.id;
      renderPhotoFilterChips();
      refreshExperimentalIndex();
    }, { photoPerson: member.id })));
  document.querySelector('#photos-origin').replaceChildren(
    makeChip('Toutes', photoFilters.origin === null, () => { photoFilters.origin = null; renderPhotoFilterChips(); refreshExperimentalIndex(); }, { photoOrigin: '' }),
    ...availableOrigins({ faceAvailable: faceFeatureMounted }).map(origin =>
      makeChip(origin.label, photoFilters.origin === origin.id, () => {
        photoFilters.origin = photoFilters.origin === origin.id ? null : origin.id;
        renderPhotoFilterChips();
        refreshExperimentalIndex();
      }, { photoOrigin: origin.id })));
  void updatePhotosCoverage();
}

async function updatePhotosCoverage() {
  const photos = mergeInventoryDocuments(uploadedDocuments, getDocuments()).filter(isPhotoDocument);
  let analyzed = null;
  const session = faceMounted?.session;
  if (session) {
    try {
      const hashes = new Set(await session.getAnalyzedPhotoHashes());
      analyzed = photos.filter(photo => typeof photo.sourceContentHash === 'string' && hashes.has(photo.sourceContentHash.replace(/^sha256:/, ''))).length;
    } catch {
      analyzed = null;
    }
  }
  const line = document.querySelector('#photos-coverage');
  if (line) line.textContent = describePhotoCoverage({ total: photos.length, analyzed });
}

const currentPhotoFilterPlan = () => (searchMode === 'photos' || photoFilters.personId || photoFilters.origin
  ? buildPhotoFilterPlan({ members: getFamilyMembers(), ...photoFilters }) : null);

document.querySelectorAll('#search-mode [data-search-mode]').forEach(button => {
  button.addEventListener('click', () => setSearchMode(button.dataset.searchMode));
});
document.querySelector('#search-photos-hint')?.addEventListener('click', () => setSearchMode('photos'));

function refreshExperimentalIndex() {
  memorySearchToken += 1;
  const currentSemanticGeneration = ++semanticSearchGeneration;
  pendingSemanticSearch = null;
  visualSearchController?.clearResults();
  clearVisualSearchSuggestions();
  semanticSearchPanel.hidden = true;
  semanticSearchStatus.textContent = "";
  semanticSearchResults.replaceChildren();
  document.querySelector('#reset-empty-search').hidden = true;
  const photosHintReset = document.querySelector('#search-photos-hint');
  if (photosHintReset) photosHintReset.hidden = true;
  try {
    experimentalIndex.syncDocuments(uploadedDocuments);
    if (searchQwenRequest &&
        searchQwenRequest.context.scope.corpusRevision !== experimentalIndex.getRevision()) {
      abortSearchQwenRequest();
    }
    invalidateAssistantResponses();
    const sourceStatuses = renderExperimentalSources();
    try {
      renderExperimentalDeadlines(sourceStatuses);
    } catch (error) {
      console.error("Impossible de calculer les propositions d'échéances :", error);
      deadlineResults.replaceChildren();
      deadlineReviewList.replaceChildren();
      deadlineReview.hidden = true;
      deadlineStatus.textContent = `Propositions d'échéances indisponibles : ${error instanceof Error ? error.message : "Erreur non détaillée"}`;
    }
    experimentalIndexResults.replaceChildren();
    const records = experimentalIndex.getAllRecords();
    refreshExperimentalFacets(records);
    const selectedFilters = getExperimentalIndexFilters();
    const selectedFilterCount = Object.keys(selectedFilters).length + Number(contractsOnly());
    document.querySelector('#search-filter-count').textContent = selectedFilterCount ? `(${selectedFilterCount})` : '';
    const photoFilterPlan = currentPhotoFilterPlan();
    if (!experimentalQuery.trim() && !selectedFilterCount) {
      if (photoFilterPlan) {
        runMemorySearch(photoFilterPlan);
        return;
      }
      renderUnifiedPhotoResults([], { kind: "empty" });
      experimentalIndexStatus.textContent = searchMode === 'photos'
        ? "Choisissez une personne ou saisissez une recherche pour retrouver des photos."
        : "Saisissez quelques mots ou choisissez un filtre pour retrouver un fichier.";
      return;
    }
    const memoryPlan = getMemoryPlan(experimentalQuery, selectedFilterCount);
    if (memoryPlan) {
      runMemorySearch(mergePhotoFilters(memoryPlan, photoFilterPlan));
      return;
    }
    const request = getUnifiedIndexSearchRequest(experimentalQuery);
    if (request.kind === "clarification") {
      renderUnifiedPhotoResults([], request);
      experimentalIndexStatus.textContent = getPhotoQueryClarification(request.clarificationReason);
      return;
    }
    if (request.profileMismatch) {
      renderUnifiedPhotoResults([], { kind: "clarification" });
      experimentalIndexStatus.textContent = "L'année de naissance indiquée ne correspond pas au profil enregistré. Vérifiez le profil familial ou reformulez la recherche par âge.";
      return;
    }
    const filters = mergeUnifiedIndexFilters(request.filters, selectedFilters);
    if (!filters) {
      renderUnifiedPhotoResults([], { kind: "clarification" });
      experimentalIndexStatus.textContent = "Les filtres interprétés et les filtres choisis se contredisent. Modifiez l'un d'eux puis relancez la recherche.";
      return;
    }
    let matches = experimentalIndex.search(request.query, contractsOnly() && !filters.type ? { ...filters, type: 'document' } : filters);
    const matchKey = ({ sourceId, accountRef, itemId }) => JSON.stringify([sourceId, accountRef ?? null, itemId]);
    const documentsByMatch = new Map(matches.map(match =>
      [matchKey(match), findExperimentalDocument(match.sourceId, match.itemId, match.accountRef)]
    ));
    if (contractsOnly()) matches = matches.filter(match => isContract(documentsByMatch.get(matchKey(match))));
    if (request.importDateRange) {
      matches = matches.filter(match => isWithinDateRange(
        documentsByMatch.get(matchKey(match))?.importedAt,
        request.importDateRange
      ));
    }
    const photoMatches = matches.filter(match =>
      isPhotoDocument(documentsByMatch.get(matchKey(match)))
    );
    const documentMatches = matches.filter(match =>
      !isPhotoDocument(documentsByMatch.get(matchKey(match)))
    );
    const visualSearchTypeConflict = filters.type !== undefined && filters.type !== "photo";
    const visualAccess = checkPremiumAccess("enrichment-visual-search");
    if (visualSearchController && experimentalQuery.trim() && !contractsOnly() && !visualSearchTypeConflict
      && visualAccess.status === "granted") {
      const visualQuery = typeof request.query === "string" && request.query.trim()
        ? request.query
        : experimentalQuery;
      const visualPhotoMatches = experimentalIndex.search("", { ...filters, type: "photo" });
      const visualPhotoKeys = new Set(visualPhotoMatches.map(matchKey));
      const allVisualPhotos = mergeInventoryDocuments(uploadedDocuments, getDocuments())
        .filter(isPhotoDocument);
      const visualPhotos = allVisualPhotos
        .filter(photo => {
          const sourceId = INDEX_SOURCES[getInventorySource(photo)];
          const identity = {
            sourceId,
            accountRef: getInventoryAccountRef(photo),
            itemId: photo.id
          };
          return visualPhotoKeys.has(matchKey(identity)) &&
            (!request.importDateRange || isWithinDateRange(photo.importedAt, request.importDateRange));
        });
      void visualSearchController.rank(visualQuery, visualPhotos, {
        revision: experimentalIndex.getRevision(),
        photosToIndex: allVisualPhotos
      });
    } else {
      renderVisualSearchSuggestions([]);
    }
    renderUnifiedPhotoResults(photoMatches, request, documentsByMatch);
    // Documents : les photos trouvées sont signalées ; seules des photos trouvées ouvrent directement le segment Photos.
    const photosHint = document.querySelector('#search-photos-hint');
    if (searchMode === 'docs' && photoMatches.length > 0 && documentMatches.length === 0) setSearchMode('photos', { refresh: false });
    if (photosHint) {
      photosHint.hidden = !(searchMode === 'docs' && photoMatches.length > 0);
      photosHint.textContent = `${photoMatches.length} photo${photoMatches.length === 1 ? '' : 's'} correspondante${photoMatches.length === 1 ? '' : 's'} dans Photos`;
    }
    const matchedKeys = new Set(documentMatches.map(matchKey));
    const duplicateDocuments = uploadedDocuments
      .map(document => ({
        ...document,
        sourceId: INDEX_SOURCES[getInventorySource(document)],
        accountRef: getInventoryAccountRef(document)
      }))
      .filter(document => document.sourceId);
    const duplicateCandidates = findDocumentDuplicateCandidates(duplicateDocuments);
    const duplicatePairs = [...duplicateCandidates.exactDuplicates, ...duplicateCandidates.possibleDuplicates]
      .filter(pair => matchedKeys.has(matchKey(pair.first)) && matchedKeys.has(matchKey(pair.second)));
    const renderedKeys = new Set();
    const renderMatch = (match, tagName = "li") => {
      const item = document.createElement(tagName);
      const sourceDocument = documentsByMatch.get(matchKey(match));
      const record = records.find(entry => entry.sourceId === match.sourceId &&
        entry.accountRef === (match.accountRef ?? null) && entry.itemId === match.itemId);
      const sourceAccess = sourceStatuses.find(status => status.sourceId === match.sourceId)?.access;
      const result = describeExperimentalResult(match, record, sourceDocument, sourceAccess);
      item.className = "res";
      item.append(auroreIcon("rings", "rings"));
      const typeBadge = addTextElement(item, "span", "pill", sourceDocument?.type || "Document");
      typeBadge.prepend(auroreIcon("file"));
      addTextElement(item, "h3", "", result.name);
      addTextElement(item, "p", "meta", `${result.sourceLabel} · ${result.coverageLabel} · accès à l'original non garanti`);
      const evidence = match.reasons.find(reason => reason.location === "content") ?? match.reasons[0];
      if (evidence) {
        const proof = addTextElement(item, "blockquote", "proof", "");
        const label = evidence.location === "content" ? "Extrait correspondant"
          : evidence.location === "name" ? "Nom correspondant" : "Indice correspondant";
        addTextElement(proof, "small", "", label);
        addTextElement(proof, "q", "", evidence.value);
        if (evidence.estimated) addTextElement(proof, "p", "", "Estimation non confirmée.");
        if (evidence.approximateMatches?.length) {
          addTextElement(proof, "p", "", "Correspondance approchée ; le texte de la preuve est conservé.");
        }
      }
      if (result.canViewCopy) {
        const button = addTextElement(item, "button", "link", "Voir la copie");
        button.type = "button";
        button.setAttribute("aria-label", "Voir la copie dans Famili-IA");
        button.append(auroreIcon("arr"));
        button.addEventListener("click", () => {
          const current = findExperimentalDocument(match.sourceId, match.itemId, match.accountRef);
          if (!current || typeof current.content !== "string" || !current.content.trim()) {
            refreshExperimentalIndex();
            experimentalIndexStatus.textContent = "Cette copie n'est plus disponible dans Famili-IA.";
            return;
          }
          openSource(current);
        });
      } else {
        addTextElement(item, "p", "search-copy-unavailable", "Copie textuelle indisponible dans Famili-IA.");
      }
      const provenance = addTextElement(item, "details", "prov", "");
      addTextElement(provenance, "summary", "", "Provenance et détails").append(auroreIcon("plus"));
      for (const detail of result.details) addTextElement(provenance, "p", "", detail);
      for (const reason of result.reasons) addTextElement(provenance, "p", "search-evidence", reason);
      if (match.sourceId === "onedrive") addOneDriveOriginalAction(item, sourceDocument);
      if (sourceDocument && isPhotoDocument(sourceDocument)) {
        const button = addTextElement(item, "button", "source-button ui-button ui-button--secondary", "Voir le détail de la photo");
        button.type = "button";
        button.addEventListener("click", () => {
          const current = findExperimentalDocument(match.sourceId, match.itemId, match.accountRef);
          if (!current || !isPhotoDocument(current)) {
            refreshExperimentalIndex();
            experimentalIndexStatus.textContent = "Cette photo n'est plus disponible dans Famili-IA.";
            return;
          }
          openPhotoDetailsDialog(current);
        });
      }
      return item;
    };
    for (const match of documentMatches) {
      const key = matchKey(match);
      if (renderedKeys.has(key)) continue;
      const duplicatePair = duplicatePairs.find(pair => {
        const firstKey = matchKey(pair.first);
        const secondKey = matchKey(pair.second);
        return (firstKey === key && !renderedKeys.has(secondKey)) ||
          (secondKey === key && !renderedKeys.has(firstKey));
      });
      if (!duplicatePair) {
        experimentalIndexResults.appendChild(renderMatch(match));
        renderedKeys.add(key);
        continue;
      }

      const group = document.createElement("li");
      group.className = "experimental-result-duplicate-group";
      const exact = duplicatePair.match === "content-hash";
      addTextElement(group, "h3", "", exact
        ? "Doublon probable — empreinte identique"
        : "Rapprochement à vérifier — nom normalisé identique");
      addTextElement(group, "p", "", "Copies et sources conservées séparément ; aucune fusion n'a été effectuée.");
      for (const identity of [duplicatePair.first, duplicatePair.second]) {
        const pairedMatch = documentMatches.find(candidate => matchKey(candidate) === matchKey(identity));
        if (!pairedMatch) continue;
        group.appendChild(renderMatch(pairedMatch, "div"));
        renderedKeys.add(matchKey(pairedMatch));
      }
      experimentalIndexResults.appendChild(group);
    }
    experimentalIndexStatus.textContent = matches.length
      ? `${matches.length} résultat${matches.length === 1 ? "" : "s"}`
      : "Aucun résultat pour le moment. Essayez d'autres mots ou ajoutez un fichier ; certains textes ne sont pas disponibles et d'autres fichiers peuvent exister dans les sources.";
    document.querySelector('#reset-empty-search').hidden = matches.length > 0;
    if (request.kind === "photo" && request.explanations?.length) {
      const criteria = request.explanations.map(item => item.phrase).filter(Boolean).join(", ");
      experimentalIndexStatus.textContent += ` Critères photo explicites : ${criteria}.`;
    }
    if (request.kind === "photo" && request.importDateRange) {
      experimentalIndexStatus.textContent += " La période porte sur la date d'import enregistrée dans Famili-IA.";
    }
    const invalidCount = uploadedDocuments.filter(doc => invalidContentProvenance.has(doc)).length;
    if (invalidCount) experimentalIndexStatus.textContent += ` Provenance de ${invalidCount} document${invalidCount === 1 ? "" : "s"} invalide : recherche par nom uniquement.`;
    if (activeView === "recherche") {
      queueSemanticSearch({
        generation: currentSemanticGeneration,
        query: request.query,
        kind: request.kind,
        filters: contractsOnly() && !filters.type ? { ...filters, type: "document" } : filters,
        lexicalKeys: new Set(documentMatches.map(matchKey)),
        contractsOnly: contractsOnly(),
        importDateRange: request.importDateRange,
        sourceStatuses
      });
    }
  } catch (error) {
    invalidateAssistantResponses(true);
    experimentalIndexResults.replaceChildren();
    renderUnifiedPhotoResults([], { kind: "error" });
    const reason = error instanceof Error ? error.message : "Erreur non détaillée";
    experimentalIndexStatus.textContent = `Recherche expérimentale indisponible : ${reason}`;
    deadlineResults.replaceChildren();
    deadlineReviewList.replaceChildren();
    deadlineReview.hidden = true;
    deadlineStatus.textContent = `Propositions d'échéances indisponibles : ${reason}`;
  }
}

document.querySelector("#experimental-deadline-refresh").addEventListener("click", refreshExperimentalIndex);

function resetSearchFilters(clearQuery = false) {
  setContractsOnly(false);
  abortSearchQwenRequest();
  clearLocalQwenSearchResponse();
  for (const control of document.querySelectorAll('.search-filter-options select, .search-filter-options input')) {
    if (control.type === 'radio') control.checked = control.defaultChecked;
    else control.value = '';
  }
  if (clearQuery) {
    experimentalQuery = '';
    experimentalIndexQuery.value = '';
  }
  refreshExperimentalIndex();
  experimentalIndexQuery.focus();
}

document.querySelector('#reset-search-filters').addEventListener('click', () => {
  if (filterSheet.open) filterSheet.close();
  resetSearchFilters();
});
document.querySelector('#reset-empty-search').addEventListener('click', () => resetSearchFilters(true));
contractFilter.addEventListener('click', () => {
  abortSearchQwenRequest();
  clearLocalQwenSearchResponse();
  setContractsOnly(!contractsOnly());
  experimentalQuery = experimentalIndexQuery.value;
  refreshExperimentalIndex();
});

experimentalIndexForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (filterSheet.open) filterSheet.close();
  abortSearchQwenRequest();
  clearLocalQwenSearchResponse();
  experimentalQuery = experimentalIndexQuery.value;
  refreshExperimentalIndex();
  if (import.meta.env.MODE !== "semantic-test" && canUseLocalQwen()) {
    void runLocalQwenSearchAnswer(experimentalQuery);
  }
});
experimentalIndexForm.addEventListener("change", () => {
  abortSearchQwenRequest();
  clearLocalQwenSearchResponse();
});
experimentalIndexQuery.addEventListener("input", () => {
  abortSearchQwenRequest();
  clearLocalQwenSearchResponse();
});
searchQwenCancelButton?.addEventListener("click", abortSearchQwenRequest);
const maxDriveFiles = 50;
const maxPdfFileSize = 10 * 1024 * 1024;
const maxPdfPages = 20;
const results = document.querySelector("#results");
const noResults = document.querySelector("#no-results");
const answerText = document.querySelector("#answer-text");
const answerLabel = document.querySelector("#answer-label");
const resultCount = document.querySelector("#result-count");
const documentList = document.querySelector("#document-list");
const sourceDialog = document.querySelector("#source-dialog");
const dialogTitle = document.querySelector("#dialog-title");
const dialogMeta = document.querySelector("#dialog-meta");
const dialogContent = document.querySelector("#dialog-content");
const dialogEyebrow = document.querySelector("#dialog-eyebrow");
const dialogNoticeText = document.querySelector("#dialog-notice-text");
const localFilesInput = document.querySelector("#local-files-input");
const clearFilesButton = document.querySelector("#clear-files");
const fileStatus = document.querySelector("#file-status");
const connectGoogleDriveButton = document.querySelector("#connect-google-drive");
const disconnectGoogleDriveButton = document.querySelector("#disconnect-google-drive");
const driveConnectionStatus = document.querySelector("#drive-connection-status");
const googleDriveClient = hasGoogleNativeConfig ? new GoogleDriveClient({
  ...googleDriveConfig,
  clientId: googleAndroidClientId,
  nativeAuth: new GoogleNativeAuth({
    fetchImpl: nativeFormPost
  }),
  getPhotoLocationConsent: () => getCurrentUser().privacy?.photoLocationConsent === true
}) : hasGoogleDriveConfig && !isNativePlatform ? new GoogleDriveClient({
  ...googleDriveConfig, getPhotoLocationConsent: () => getCurrentUser().privacy?.photoLocationConsent === true
}) : null;
const googleDriveSource = googleDriveClient ? new GoogleDriveSource({ client: googleDriveClient, sourceId: INDEX_SOURCES.drive }) : null;
const sourceChoiceDialog = document.querySelector("#source-choice-dialog");
const onboardingCompleteKey = "famili-ia-source-choice-complete";
let googleDriveReady = false;
const demoStatusLabel = document.querySelector("#demo-status-label");
const sidebarModeCopy = document.querySelector("#sidebar-mode-copy");

function updateModeBanner() {
  const hasDriveFiles = uploadedDocuments.some((file) => file.driveSource);
  const hasOneDriveFiles = uploadedDocuments.some((file) => file.oneDriveSource);
  const hasDropboxFiles = uploadedDocuments.some(file => file.dropboxSource);
  const hasLocalFiles = uploadedDocuments.some((file) => file.isLocal && !file.driveDemo && !file.driveSource && !file.oneDriveSource && !file.dropboxSource);
  if (demoStatusLabel && sidebarModeCopy) {
    if (hasDropboxFiles) {
      demoStatusLabel.textContent = "Prototype — copies cloud locales";
      sidebarModeCopy.textContent = "Copies enregistrées, dont Dropbox ; aucune synchronisation automatique.";
    } else if (hasOneDriveFiles) {
      demoStatusLabel.textContent = "Prototype — copies OneDrive locales";
      sidebarModeCopy.textContent = "Les copies enregistrées ne sont pas synchronisées automatiquement.";
    } else if (hasDriveFiles) {
      demoStatusLabel.textContent = "Drive de test — contenu en mémoire locale";
      sidebarModeCopy.textContent = "Fichiers choisis manuellement ; aucune IA ni serveur Famili-IA.";
    } else if (hasLocalFiles) {
      demoStatusLabel.textContent = "Prototype — fichiers locaux";
      sidebarModeCopy.textContent = "Fichiers choisis depuis cet appareil et traités localement.";
    } else if (googleDriveReady) {
      demoStatusLabel.textContent = "Prototype — Drive facultatif";
      sidebarModeCopy.textContent = "Aucun fichier Drive n'est lu sans votre sélection explicite.";
    } else {
      demoStatusLabel.textContent = "Prototype — données fictives";
      sidebarModeCopy.textContent = "Exemples inventés, sans connexion à vos services.";
    }
  }
}

function auroreIcon(id, className = "i") {
  const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  icon.setAttribute("class", className);
  icon.setAttribute("aria-hidden", "true");
  const use = document.createElementNS(icon.namespaceURI, "use");
  use.setAttribute("href", `${auroreIcons}#i-${id}`);
  icon.append(use);
  return icon;
}

function addTextElement(parent, tagName, className, text) {
  const element = document.createElement(tagName);
  element.className = className;
  element.textContent = text;
  parent.append(element);
  return element;
}

function renderDocuments(matches) {
  documentList.replaceChildren();
  matches.forEach(({ document: sourceDocument, evidence, confidence }) => {
    const card = document.createElement("article");
    card.className = "document-card";

    const iconSpan = document.createElement("span");
    iconSpan.className = "icon icon-bg-blue icon-circle";
    iconSpan.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><polyline points="13 2 13 9 20 9"/></svg>`;
    iconSpan.setAttribute("aria-hidden", "true");
    card.append(iconSpan);

    const info = document.createElement("div");
    info.className = "document-info";
    addTextElement(info, "p", "document-name", sourceDocument.name);
    const origin = sourceDocument.dropboxSource
      ? "Dropbox · copie enregistrée localement"
      : sourceDocument.oneDriveSource
      ? "OneDrive · copie enregistrée localement"
      : sourceDocument.driveSource
      ? "Google Drive · copie temporaire locale"
      : sourceDocument.driveDemo
        ? "Sélection Google Drive simulée · fichier fictif"
        : sourceDocument.isLocal
          ? sourceDocument.sourceDir && Capacitor.isNativePlatform()
            ? "Stockage local · non transmis"
            : "Fichier local · non transmis"
          : "Exemple fictif";
    addTextElement(info, "p", "document-meta", `${sourceDocument.type} · ${sourceDocument.date} · ${origin}`);
    if (evidence) {
      const shortEvidence = evidence.length > 280 ? `${evidence.slice(0, 277)}...` : evidence;
      addTextElement(info, "p", "search-evidence", `Extrait : « ${shortEvidence} »`);
    }
    const confidenceClass = confidence === "élevé" ? "high" : confidence === "moyen" ? "medium" : "low";
    addTextElement(info, "p", `search-confidence search-confidence--${confidenceClass}`, `Correspondance ${confidence}`);
    card.append(info);

    const button = addTextElement(card, "button", "source-button", isPhotoDocument(sourceDocument) ? "Détail photo" : "Voir l'extrait");
    button.type = "button";
    button.addEventListener("click", () => openDocumentPreview(sourceDocument));
    documentList.append(card);
  });
}

function openSource(document) {
  dialogEyebrow.textContent = document.dropboxSource
    ? "FICHIER DROPBOX"
    : document.oneDriveSource
    ? "FICHIER ONEDRIVE"
    : document.driveSource
    ? "FICHIER CHOISI DANS GOOGLE DRIVE"
    : document.isLocal
      ? document.sourceDir && Capacitor.isNativePlatform()
        ? "FICHIER STOCKAGE LOCAL"
        : "FICHIER DE CETTE SESSION"
      : "DOCUMENT DE DÉMONSTRATION";
  dialogTitle.textContent = document.name;
  dialogMeta.textContent = document.isLocal
    ? document.dropboxSource
      ? `${document.type} · copie locale issue de Dropbox · ${document.date}`
      : document.oneDriveSource
      ? `${document.type} · copie locale issue de OneDrive${document.date && document.date !== "Date inconnue" ? ` · modifié le ${document.date}` : ""}`
      : document.driveSource
      ? `${document.type} · ${document.type === "Image" ? "métadonnées locales issues" : "copie textuelle locale issue"} de Google Drive${document.date && document.date !== "Date inconnue" ? ` · modifié le ${document.date}` : ""}`
      : document.driveDemo
        ? `${document.type} · exemple fictif copié dans cette session`
        : document.sourceDir && Capacitor.isNativePlatform()
          ? `${document.type} · ${document.sourceDir} · copie textuelle locale`
          : `${document.type} · copie textuelle locale`
    : `${document.type} · ${document.date} · Source de démonstration`;
  if (dialogNoticeText) {
    dialogNoticeText.textContent = document.dropboxSource
      ? `Copie Dropbox conservée dans Famili-IA, non synchronisée. Accès actuel à l'original non vérifié.${document.dropboxIndexIssue ? ` ${document.dropboxIndexIssue}` : ""}`
      : document.oneDriveSource
      ? "Copie conservée dans Famili-IA, non synchronisée automatiquement. L'accès actuel à l'original n'est pas vérifié ; ce fichier peut être ancien ou ne contenir que ses métadonnées."
      : document.driveSource
      ? document.type === "Image"
        ? "Métadonnées d'une photo choisie dans Google Picker, conservées dans Famili-IA sans télécharger l'image. Ce n'est pas l'original ; son accès actuel n'est pas vérifié et les métadonnées peuvent être anciennes."
        : "Copie textuelle d'un fichier choisi dans Google Picker, conservée dans Famili-IA. Ce n'est pas l'original ; son accès actuel n'est pas vérifié et la copie peut être ancienne ou contenir du texte non vérifié."
      : document.driveDemo
        ? "Ceci est un contenu fictif. Aucun compte Google n'est connecté et aucun fichier Drive réel n'a été consulté."
        : document.isLocal
          ? document.sourceDir && Capacitor.isNativePlatform()
            ? "Copie textuelle issue de votre stockage local, conservée dans Famili-IA. Ce n'est pas l'original ; son accès actuel n'est pas vérifié et la copie peut être ancienne ou contenir du texte non vérifié."
            : "Copie textuelle d'un fichier choisi sur cet appareil, conservée dans Famili-IA. Ce n'est pas l'original ; son accès actuel n'est pas vérifié et la copie peut être ancienne ou contenir du texte non vérifié."
          : "Ceci est un contenu d'exemple inventé pour le prototype.";
  }
  dialogContent.textContent = document.content;
  sourceDialog.showModal();
}

function openDocumentPreview(document) {
  if (isPhotoDocument(document)) openPhotoDetailsDialog(document);
  else openSource(document);
}

let currentPhotoDetail = null;

function openPhotoDetailsDialog(photo, memory = null, { focusForm = false } = {}) {
  const dialog = document.querySelector('#photo-detail-dialog');
  const image = document.querySelector('#photo-detail-image');
  const noPreview = document.querySelector('#photo-detail-no-preview');
  const title = document.querySelector('#photo-detail-title');
  const metadata = document.querySelector('#photo-detail-metadata');
  if (!dialog || !image || !noPreview || !title || !metadata) return;

  currentPhotoDetail = photo;
  title.textContent = photo.name || photo.originalName || 'Photo sans nom';
  metadata.replaceChildren();

  const thumbnailDataUrl = getPhotoThumbnailDataUrl(photo.photoThumbnail);
  image.hidden = !thumbnailDataUrl;
  noPreview.hidden = Boolean(thumbnailDataUrl);
  if (thumbnailDataUrl) {
    image.alt = `Aperçu de ${photo.name || photo.originalName || 'la photo'}`;
    image.src = thumbnailDataUrl;
  } else {
    image.removeAttribute('src');
    image.alt = '';
  }

  const dateInfo = getPhotoTimelineDateInfo(photo);
  const annotations = photo.photoAnnotations;
  const memberNames = getFamilyMembers()
    .filter(member => annotations?.personIds?.includes(member.id))
    .map(member => member.name);
  const eventTags = annotations?.eventTags ?? photo.eventTags ?? [];
  const details = [
    ['Prise de vue', getTimelineDateLabel(dateInfo)],
    ['Importée dans Famili-IA', photo.importedAt?.slice(0, 10) || 'Date indisponible'],
    ['Personnes associées', memberNames.length ? memberNames.join(', ') : 'Aucune association manuelle'],
    ['Événements', Array.isArray(eventTags) && eventTags.length
      ? eventTags.filter(tag => typeof tag === 'string').join(', ')
      : 'Aucun événement associé'],
    ['Lieu', annotations?.placeSource === 'user' && annotations.placeLabel
      ? `${annotations.placeLabel} (saisi manuellement)`
      : 'Aucun lieu saisi']
  ];
  if (memory) {
    details.push(['Pourquoi ce résultat', memory.lines.map(line => line.text).join(' · ')]);
    details.push(['Confiance', `${memory.confidence.label}${memory.confidence.reasons.length ? ` — ${memory.confidence.reasons.join(' ')}` : ''}`]);
  }
  details.push(['Original', "Accès non vérifié : seule la copie locale (vignette) est affichée dans Famili-IA. Ce n'est pas l'original."]);
  for (const [label, value] of details) {
    const term = document.createElement('dt');
    term.textContent = label;
    const description = document.createElement('dd');
    description.textContent = value;
    metadata.append(term, description);
  }
  fillPhotoSheet(photo);
  dialog.showModal();
  if (focusForm) document.querySelector('#photo-annotations-members input, #photo-event-tags-input')?.focus();
}

// Fiche photo (R7) : annotations saisies par l'utilisateur et personnes identifiées, avec provenance et correction en un geste.
let photoSheetToken = 0;
function fillPhotoSheet(photo) {
  const members = getFamilyMembers();
  const form = document.querySelector('#photo-annotations-form');
  const membersContainer = document.querySelector('#photo-annotations-members');
  const annotations = normalizePhotoAnnotations(photo.photoAnnotations, members.map(member => member.id));
  document.querySelector('#photo-annotations-document-id').value = photo.id;
  document.querySelector('#photo-event-tags-input').value = annotations.eventTags.join('\n');
  document.querySelector('#photo-place-input').value = annotations.placeLabel || '';
  document.querySelector('#photo-capture-date-override').value = annotations.captureDateOverride?.localDateTime || '';
  document.querySelector('#photo-annotations-status').textContent = '';
  document.querySelector('#photo-people-status').textContent = '';
  membersContainer.replaceChildren();
  if (members.length === 0) {
    const emptyState = document.createElement('p');
    emptyState.textContent = "Ajoutez d'abord un membre dans l'espace Famille, ou associez seulement un événement.";
    membersContainer.append(emptyState);
  }
  for (const member of members) {
    const label = document.createElement('label');
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.name = 'personIds';
    checkbox.value = member.id;
    checkbox.checked = annotations.personIds.includes(member.id);
    label.append(checkbox, document.createTextNode(` ${member.name}`));
    membersContainer.append(label);
  }
  form.dataset.documentName = photo.name;
  void renderPhotoSheetPeople(photo, ++photoSheetToken);
}

async function renderPhotoSheetPeople(photo, token) {
  const host = document.querySelector('#photo-detail-people');
  const members = getFamilyMembers();
  const nameOf = id => members.find(member => member.id === id)?.name ?? 'Personne';
  const entries = normalizePhotoAnnotations(photo.photoAnnotations, members.map(member => member.id)).personIds
    .map(id => ({ profileId: id, name: nameOf(id), kind: 'manual', text: 'Saisie par vous', wrongable: false }));
  const session = faceMounted?.session ?? null;
  const documentId = typeof photo.sourceContentHash === 'string' ? photo.sourceContentHash.replace(/^sha256:/, '') : null;
  let choices = [];
  if (session && documentId) {
    try {
      const associations = (await session.listAssociations()).filter(association => association.documentId === documentId);
      for (const association of associations) {
        const provenance = describeFaceProvenance({ source: association.source, confidence: association.confidence, date: association.createdAt?.slice(0, 10) });
        entries.push({
          profileId: association.profileId, name: nameOf(association.profileId), kind: provenance.kind, text: provenance.text,
          wrongable: true, faceNumber: association.faceNumber, documentId
        });
      }
      choices = session.getAuthorizedProfiles();
    } catch (error) {
      console.error("Impossible de lire les identifications de la photo.", error);
    }
  }
  if (token !== photoSheetToken) return;
  renderPhotoPeople(host, {
    entries,
    choices,
    onCorrect: async (entry, rightProfileId) => {
      const status = document.querySelector('#photo-people-status');
      try {
        await session.correctAssociations({
          items: [{ documentId: entry.documentId, faceNumber: entry.faceNumber }],
          wrongProfileId: entry.profileId,
          ...(rightProfileId ? { rightProfileId } : {})
        });
        status.textContent = rightProfileId
          ? `Corrigé : cette photo n'est plus attribuée à ${entry.name} mais à ${nameOf(rightProfileId)}. La correction prime sur les futures analyses.`
          : `Corrigé : cette photo n'est plus attribuée à ${entry.name}. La correction prime sur les futures analyses.`;
        await faceMounted.refresh?.();
        await renderPhotoSheetPeople(photo, ++photoSheetToken);
        document.querySelector('#photo-people-status').textContent = status.textContent;
        refreshExperimentalIndex();
      } catch (error) {
        status.textContent = error instanceof Error ? error.message : "La correction n'a pas abouti.";
      }
    }
  });
}

function closePhotoDetailsDialog() {
  const dialog = document.querySelector('#photo-detail-dialog');
  const image = document.querySelector('#photo-detail-image');
  if (dialog?.open) dialog.close();
  image?.removeAttribute('src');
  if (image) image.alt = '';
  currentPhotoDetail = null;
}

function initPhotoDetailsDialog() {
  const dialog = document.querySelector('#photo-detail-dialog');
  document.querySelector('#close-photo-detail')?.addEventListener('click', closePhotoDetailsDialog);
  document.querySelector('#photo-detail-close-action')?.addEventListener('click', closePhotoDetailsDialog);
  dialog?.addEventListener('close', () => {
    const image = document.querySelector('#photo-detail-image');
    image?.removeAttribute('src');
    if (image) image.alt = '';
    currentPhotoDetail = null;
  });
}

function search(question) {
  input.value = question;
  experimentalQuery = question;
  refreshExperimentalIndex();
}

/**
 * Applique les filtres sélectionnés par l'utilisateur
 * @param {Array} matches - Résultats de recherche bruts
 * @returns {Array} Résultats filtrés
 */
function applyFilters(matches) {
  // Read active filter chips instead of select values
  const typeChip = document.querySelector('#filter-type-group .chip.is-selected');
  const sourceChip = document.querySelector('#filter-source-group .chip.is-selected');

  const typeFilter = typeChip?.dataset.filterType || '';
  const sourceFilter = sourceChip?.dataset.filterSource || '';

  return filterSearchResultsByChips(matches, { type: typeFilter, source: sourceFilter });
}

document.querySelectorAll('#filter-type-group .chip, #filter-source-group .chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    const group = chip.closest('#filter-type-group, #filter-source-group');
    group.querySelectorAll('.chip').forEach((option) => {
      const selected = option === chip;
      option.classList.toggle('is-selected', selected);
      option.setAttribute('aria-pressed', String(selected));
    });

    if (input.value.trim()) search(input.value);
  });
});

// Gestion du bouton "Effacer les filtres" (Obsolète)
const clearFiltersBtn = document.querySelector('#clear-filters');
if (clearFiltersBtn) {
  clearFiltersBtn.addEventListener('click', () => {
    document.querySelector('#filter-type').value = '';
    document.querySelector('#filter-source').value = '';
    clearFiltersBtn.hidden = true;

    // Réexécuter la recherche sans filtres
    if (input.value.trim()) {
      search(input.value);
    }
  });
}

function setImportFeedback(message, state, title, step = state === 'success' ? 2 : 0) {
  const feedback = document.querySelector('#import-feedback');
  feedback.hidden = false;
  feedback.dataset.state = state;
  document.querySelectorAll('#import-steps .step').forEach((item, index) => {
    item.classList.toggle('done', index < step);
    item.classList.toggle('active', index === step);
    if (index === step) item.setAttribute('aria-current', 'step');
    else item.removeAttribute('aria-current');
  });
  document.querySelector('#import-feedback-title').textContent = title;
  document.querySelector('#import-feedback-status').textContent = message;
  document.querySelector('#import-feedback-warnings').textContent = '';
  document.querySelector('#import-progress').hidden = true;
}

function clearImportOutcomes() {
  const details = document.querySelector("#import-file-outcomes");
  const list = document.querySelector("#import-file-outcomes-list");
  if (!details || !list) return;
  details.hidden = true;
  details.querySelector("summary").textContent = "Bilan par fichier";
  list.replaceChildren();
}

function renderImportOutcomes(outcomes = []) {
  const details = document.querySelector("#import-file-outcomes");
  const list = document.querySelector("#import-file-outcomes-list");
  if (!details || !list) return;
  list.replaceChildren();
  const labels = {
    indexed: "Indexé",
    ignored: "Ignoré",
    failed: "Échec",
    interrupted: "Non traité"
  };
  const counts = { indexed: 0, ignored: 0, failed: 0, interrupted: 0 };
  for (const outcome of outcomes) {
    if (Object.hasOwn(counts, outcome.status)) counts[outcome.status] += 1;
    const item = document.createElement("li");
    item.dataset.state = outcome.status;
    item.textContent = `${labels[outcome.status] || "Résultat"} — ${outcome.name || "Fichier sans nom"}${outcome.reason ? ` : ${outcome.reason}` : ""}`;
    list.append(item);
  }
  details.querySelector("summary").textContent =
    `Bilan par fichier : ${counts.indexed} indexé(s), ${counts.ignored} ignoré(s), ${counts.failed} échec(s), ${counts.interrupted} non traité(s).`;
  details.hidden = outcomes.length === 0;
}

function setFileStatus(message, state, importIssue = false) {
  if (importIssue) setImportFeedback(message, 'error', 'Votre sélection est à vérifier');
  if (fileStatus) {
    fileStatus.textContent = message;
    if (state) fileStatus.dataset.state = state;
    else delete fileStatus.dataset.state;
  }
  // Afficher également un toast pour une meilleure visibilité utilisateur
  if (typeof showDemoNotice === "function") {
    showDemoNotice(message);
  }
}

function setDriveConnectionStatus(message, state, notify = true) {
  if (!driveConnectionStatus) return;
  driveConnectionStatus.textContent = message;
  if (state) driveConnectionStatus.dataset.state = state;
  else delete driveConnectionStatus.dataset.state;
  if (notify) showDemoNotice(message);
}

/**
 * Met à jour l'interface de progression du scan proactif (Phase 11.4.c.5.a)
 */
function updateScanProgressUI(progressInfo) {
  if (progressInfo?.status === "error" || progressInfo?.failed > 0) localImportFailed = true;
  const container = document.querySelector("#scan-progress-container");
  const fill = document.querySelector("#scan-progress-fill");
  const text = document.querySelector("#scan-progress-text");
  const stopButton = document.querySelector("#stop-local-import");

  if (!container || !fill || !text) return;

  if (!progressInfo || progressInfo.status === 'idle') {
    container.hidden = true;
    if (stopButton) stopButton.hidden = true;
    return;
  }

  container.hidden = false;
  clearTimeout(scanProgressTimeout);
  if (stopButton) {
    const running = progressInfo.status === "indexing";
    stopButton.hidden = !running;
    stopButton.disabled = running && localImportStopRequested;
    stopButton.textContent = localImportStopRequested ? "Arrêt en cours…" : "Arrêter l’import";
  }

  if (progressInfo.status === 'indexing') {
    fill.style.width = `${progressInfo.progress || 0}%`;
    const imported = progressInfo.imported ?? progressInfo.processed;
    const ignored = progressInfo.ignored ? ` · ${progressInfo.ignored} ignoré${progressInfo.ignored === 1 ? "" : "s"}` : "";
    const failures = progressInfo.failed ? ` · ${progressInfo.failed} échec${progressInfo.failed === 1 ? "" : "s"}` : "";
    text.textContent = `Import : ${progressInfo.processed}/${progressInfo.total} traités · ${imported} indexés${ignored}${failures}`;
  } else if (progressInfo.status === 'completed') {
    fill.style.width = "100%";
    const ignored = progressInfo.ignored ? ` · ${progressInfo.ignored} ignoré${progressInfo.ignored === 1 ? "" : "s"}` : "";
    const failures = progressInfo.failed ? ` · ${progressInfo.failed} échec${progressInfo.failed === 1 ? "" : "s"}` : "";
    const thumbnailWarnings = progressInfo.thumbnailWarnings
      ? ` · ${progressInfo.thumbnailWarnings} vignette${progressInfo.thumbnailWarnings === 1 ? "" : "s"} indisponible${progressInfo.thumbnailWarnings === 1 ? "" : "s"}`
      : "";
    text.textContent = `Import terminé : ${progressInfo.imported ?? progressInfo.processed} fichier(s) indexé(s) sur ${progressInfo.total}${ignored}${failures}${thumbnailWarnings}`;
    scanProgressTimeout = setTimeout(() => {
      container.hidden = true;
      if (activeView === 'vos-donnees') renderDataInventory(parseHash().params);
      if (activeView === 'accueil') renderAccueilDashboard();
    }, 5000);
  } else if (progressInfo.status === 'stopped') {
    fill.style.width = `${progressInfo.progress || 0}%`;
    text.textContent = `Import interrompu : ${progressInfo.processed}/${progressInfo.total} traités · ${progressInfo.imported ?? 0} indexés · ${progressInfo.ignored ?? 0} ignorés · ${progressInfo.failed ?? 0} échec(s).`;
    scanProgressTimeout = setTimeout(() => { container.hidden = true; }, 5000);
  } else if (progressInfo.status === 'error') {
    text.textContent = `L'indexation a échoué : ${progressInfo.message}`;
    scanProgressTimeout = setTimeout(() => { container.hidden = true; }, 7000);
  }

  if (['indexing', 'completed', 'stopped', 'error'].includes(progressInfo.status)) {
    const running = progressInfo.status === 'indexing';
    const state = progressInfo.status === 'error' ? 'error'
      : progressInfo.status === 'stopped' || progressInfo.failed > 0 ||
        progressInfo.ignored > 0 || progressInfo.metadataWarnings > 0 || progressInfo.thumbnailWarnings > 0 ? 'warning'
        : running ? 'running' : 'success';
    const step = running ? 1 : (progressInfo.imported ?? progressInfo.processed - (progressInfo.failed || 0)) > 0 ? 2 : 0;
    setImportFeedback(text.textContent, state, running ? 'Votre ajout local est en cours' : 'Le bilan de votre ajout local', step);
    const progress = document.querySelector('#import-progress');
    if (progressInfo.status !== 'error' && Number.isInteger(progressInfo.processed) &&
        Number.isInteger(progressInfo.total) && progressInfo.total > 0) {
      progress.max = progressInfo.total;
      progress.value = progressInfo.processed;
      progress.hidden = false;
    }
    const warnings = [];
    if (progressInfo.metadataWarnings) warnings.push(`${progressInfo.metadataWarnings} avertissement${progressInfo.metadataWarnings === 1 ? "" : "s"} sur les métadonnées photo`);
    if (progressInfo.thumbnailWarnings && progressInfo.status !== 'completed') warnings.push(`${progressInfo.thumbnailWarnings} vignette${progressInfo.thumbnailWarnings === 1 ? "" : "s"} indisponible${progressInfo.thumbnailWarnings === 1 ? "" : "s"}`);
    document.querySelector('#import-feedback-warnings').textContent = warnings.join(' · ');
    renderImportOutcomes(progressInfo.outcomes);
  }
}

let scanProgressTimeout;

document.querySelector("#stop-local-import")?.addEventListener("click", () => {
  if (localImportStopRequested || activeScanWorkers.size === 0) return;
  localImportStopRequested = true;
  for (const worker of activeScanWorkers.keys()) worker.stop();
});

function trackBackgroundWorker(worker, scopeKind) {
  localImportFailed = false;
  const startedAt = new Date().toISOString();
  const scan = (async () => {
    await persistSourceRun({
      sourceId: "local",
      scopeKind,
      state: "running",
      startedAt
    });
    return worker.start();
  })();
  activeScanWorkers.set(worker, scan);
  renderExperimentalSources();
  scan.then(
    async (result) => {
      if (result?.failed > 0 || result?.status === "error") localImportFailed = true;
      const discoveredCount = Number.isInteger(result?.total) && result.total >= 0 ? result.total : null;
      const failedCount = Number.isInteger(result?.failed) && result.failed >= 0 ? result.failed : 0;
      const processedCount = Number.isInteger(result?.processed) && result.processed >= 0
        ? Math.max(0, result.processed - failedCount)
        : Number.isInteger(result?.imported) && result.imported >= 0 ? result.imported : 0;
      const state = result?.status === "stopped" ? "interrupted"
        : result?.status === "error" ? "error"
          : failedCount ? "partial"
            : result?.status === "completed" && discoveredCount !== null && result.processed === discoveredCount
              ? "complete" : "partial";
      await persistSourceRun({
        sourceId: "local",
        scopeKind,
        state,
        startedAt,
        finishedAt: new Date().toISOString(),
        discoveredCount,
        processedCount,
        failedCount
      });
      activeScanWorkers.delete(worker);
      renderExperimentalSources();
    },
    async (error) => {
      localImportFailed = true;
      await persistSourceRun({
        sourceId: "local",
        scopeKind,
        state: "error",
        startedAt,
        finishedAt: new Date().toISOString()
      });
      activeScanWorkers.delete(worker);
      renderExperimentalSources();
      console.error("Le traitement local s’est terminé avec une erreur :", error);
    }
  );
  return scan;
}

function startBackgroundImport(files, initialOutcomes = [], fileIndexes = []) {
  clearImportOutcomes();
  localImportStopRequested = false;
  const worker = new BackgroundSyncWorker(files, updateScanProgressUI, {
    initialOutcomes,
    fileIndexes,
    onSourceFile: (document, file) => sessionPhotoProvider.register(document.id, file),
    onDocument: (document, extractedSegments) => {
      experimentalIndex.trustExtractedContent(document, extractedSegments);
      uploadedDocuments.push(document);
      refreshExperimentalIndex();
    }
  });
  const task = trackBackgroundWorker(worker, "selected-files");

  completeOnboarding();
  manageOnboardingWizardVisibility();
  if (sourceChoiceDialog.open) sourceChoiceDialog.close();
  showView("recherche", { params: { q: importReturnContext?.view === "recherche" ? input.value : "" } });
  setFileStatus(`${files.length} fichier${files.length === 1 ? "" : "s"} sélectionné${files.length === 1 ? "" : "s"}. Indexation locale démarrée en arrière-plan.`);

  task.then((result) => {
    updateClearFilesButtonsVisibility();
    updateGoogleDriveButton();
    updateModeBanner();
    const count = uploadedDocuments.length;
    const failedNotice = result.failed
      ? ` ${result.failed} fichier${result.failed === 1 ? "" : "s"} n'ont pas pu être indexés.`
      : "";
    const ignoredNotice = result.ignored
      ? ` ${result.ignored} fichier${result.ignored === 1 ? " a été" : "s ont été"} ignoré${result.ignored === 1 ? "" : "s"} ; consultez le bilan par fichier.`
      : "";
    const stoppedNotice = result.status === "stopped" ? " L'indexation a été interrompue avant la fin." : "";
    const metadataNotice = result.metadataWarnings
      ? ` ${result.metadataWarnings} avertissement${result.metadataWarnings === 1 ? "" : "s"} sur les métadonnées photo.`
      : "";
    const thumbnailNotice = result.thumbnailWarnings
      ? ` ${result.thumbnailWarnings} vignette${result.thumbnailWarnings === 1 ? "" : "s"} photo non générée${result.thumbnailWarnings === 1 ? "" : "s"}.`
      : "";
    setFileStatus(
      `${result.imported} fichier${result.imported === 1 ? "" : "s"} indexé${result.imported === 1 ? "" : "s"} en local. ${count} fichier${count === 1 ? "" : "s"} disponible${count === 1 ? "" : "s"} dans cette session.${ignoredNotice}${failedNotice}${metadataNotice}${thumbnailNotice}${stoppedNotice}`,
      result.ignored || result.failed || result.metadataWarnings || result.thumbnailWarnings || result.status === "stopped" ? "warning" : "success"
    );
  }).catch((error) => {
    const reason = error instanceof Error ? error.message : "Erreur d'indexation non détaillée.";
    const message = `L'indexation locale a échoué : ${reason}`;
    setFileStatus(message, "error");
    setImportFeedback(message, 'error', "L'ajout local n'a pas pu être terminé");
  });
  return worker;
}

async function stopBackgroundScans() {
  const scans = [...activeScanWorkers.entries()];
  scans.forEach(([worker]) => worker.stop());
  await Promise.all(scans.map(([, scan]) => scan));
}

function updateDriveConnectionActions() {
  updateClearFilesButtonsVisibility();
}

function updateGoogleDriveButton() {
  const driveFileCount = uploadedDocuments.filter((file) => file.driveSource).length;
  if (connectGoogleDriveButton) {
    connectGoogleDriveButton.disabled = !googleDriveReady || driveFileCount >= maxDriveFiles;
  }
  // Les permissions restent lisibles sur la ligne qui lance la connexion.
  document.querySelector("#import-google-availability").textContent =
    isNativePlatform && !hasGoogleNativeConfig ? "La connexion Google n'est pas configurée dans cette version de l'application."
      : !isNativePlatform && !hasGoogleDriveConfig ? "La connexion n'est pas configurée dans cette version web."
        : !googleDriveReady ? "Connexion en cours de préparation…"
          : driveFileCount >= maxDriveFiles ? `Limite de ${maxDriveFiles} fichiers Google Drive atteinte.`
            : isNativePlatform ? "Lecture seule du Drive pour lister les fichiers ; seuls ceux que vous choisissez sont importés."
              : "Connexion puis choix de vos fichiers : seuls ceux-ci sont lus.";
}

function completeOnboarding() {
  localStorage.setItem(onboardingCompleteKey, "true");
  document.querySelector("#dashboard-content").hidden = false;
}

// Détail d'indexation d'une source en ligne déjà connectée : statut, « Tout indexer », arrêt et revue des changements.
function openCloudPanel(source) {
  if (sourceChoiceDialog.open || !cloudScanLabels[source]) return;
  const label = cloudScanLabels[source];
  document.querySelector("#source-choice-title").textContent = `Indexation ${label}`;
  document.querySelector("#source-choice-intro").textContent =
    `Compte connecté en lecture seule. « Tout indexer » parcourt les fichiers du compte autorisé ; ${label} n'est jamais modifié.`;
  sourceChoiceDialog.querySelectorAll(".source-choice").forEach(button => { button.hidden = true; });
  document.querySelector("#onedrive-options").hidden = source !== "onedrive";
  document.querySelector("#dropbox-options").hidden = source !== "dropbox";
  document.querySelector("#source-choice-permissions").textContent = source === "dropbox"
    ? "Full Dropbox peut autoriser la lecture de tous les fichiers existants du compte. Aucun droit d'écriture ou de suppression Dropbox n'est demandé."
    : "OneDrive peut autoriser l'accès à tous les fichiers du compte personnel (Files.Read). Aucune écriture n'est demandée.";
  sourceChoiceDialog.showModal();
  const start = source === "onedrive" ? oneDriveStartButton : dropboxStartButton;
  if (!start.disabled) start.focus();
}

async function loadLocalFiles(files, sourceInput = localFilesInput) {
  if (removingSessionFiles) {
    setFileStatus("La suppression est en cours ; réessayez ensuite.", "error", true);
    if (sourceInput) sourceInput.value = "";
    return;
  }
  const selectedFiles = [...files];
  if (selectedFiles.length === 0) return;

  const importableFiles = [];
  const fileIndexes = [];
  const initialOutcomes = [];
  selectedFiles.forEach((file, index) => {
    if (!isSupportedLocalImport(file.name)) {
      initialOutcomes.push({
        order: index,
        name: file.name || "Fichier sans nom",
        status: "ignored",
        reason: "Format non pris en charge."
      });
      return;
    }
    const maxSize = getLocalImportSizeLimit(file.name);
    if (maxSize !== null && file.size > maxSize) {
      const limit = maxSize === MAX_PHOTO_FILE_SIZE ? "20 Mio"
        : maxSize === maxPdfFileSize ? "10 Mio" : "1 Mio";
      initialOutcomes.push({
        order: index,
        name: file.name,
        status: "ignored",
        reason: `Taille supérieure à la limite de ${limit}.`
      });
      return;
    }
    importableFiles.push(file);
    fileIndexes.push(index);
  });

  if (importableFiles.length) {
    startBackgroundImport(importableFiles, initialOutcomes, fileIndexes);
  } else {
    clearImportOutcomes();
    const message = "Aucun fichier n’a été indexé : tous les fichiers sélectionnés sont ignorés.";
    setImportFeedback(message, "warning", "Votre sélection n’a pas été indexée", 0);
    renderImportOutcomes(initialOutcomes);
    setFileStatus(message, "warning");
  }
  if (sourceInput) sourceInput.value = "";
}

if (googleDriveClient) {
  setDriveConnectionStatus(isNativePlatform
    ? "Google Drive prêt. La lecture de votre Drive sera demandée uniquement lorsque vous ouvrirez le navigateur de fichiers."
    : "Chargement des bibliothèques Google. Aucun accès aux fichiers n'est demandé avant votre action.", "success", false);
  googleDriveClient.initialize().then(() => {
    googleDriveReady = true;
    updateGoogleDriveButton();
    updateModeBanner();
    setDriveConnectionStatus(isNativePlatform
      ? "Prêt. Choisissez Google Drive pour autoriser la lecture et parcourir vos fichiers."
      : "Prêt. Choisissez Google Drive pour donner un accès limité aux fichiers que vous sélectionnez dans le sélecteur officiel.", "success", false);
  }).catch((error) => {
    driveObservation = "error";
    renderExperimentalSources();
    setDriveConnectionStatus(`Connexion Google indisponible : ${error.message}`, "error");
  });
} else {
  connectGoogleDriveButton.disabled = true;
  if (isNativePlatform) {
    setDriveConnectionStatus("Connexion Google non configurée dans cette version de l'application.", "error");
  }
}
updateGoogleDriveButton();

function addOneDriveOriginalAction(item, sourceDocument) {
  if (!sourceDocument?.oneDriveItemId) {
    addTextElement(item, "p", "", "Réouverture directe indisponible pour cette copie historique ; recherchez l'original par son nom dans OneDrive.");
    return;
  }
  const button = addTextElement(item, "button", "source-button ui-button ui-button--secondary", "Vérifier et ouvrir l’original OneDrive");
  button.type = "button";
  const status = addTextElement(item, "p", "", "");
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  button.addEventListener("click", async () => {
    if (!oneDriveAuth?.connected || !oneDriveAccountFingerprint) {
      status.textContent = "Reconnectez OneDrive au compte d'origine avant de vérifier l'accès.";
      return;
    }
    const requestAccountRef = oneDriveAccountFingerprint;
    if (getInventoryAccountRef(sourceDocument) !== requestAccountRef) {
      status.textContent = "Connectez le compte OneDrive d'origine de cette copie avant de continuer.";
      return;
    }
    const currentCopy = getDocuments().find(entry =>
      entry.id === sourceDocument.id && getInventorySource(entry) === "onedrive" &&
      getInventoryAccountRef(entry) === requestAccountRef &&
      entry.oneDriveItemId === sourceDocument.oneDriveItemId);
    if (!currentCopy) {
      status.textContent = "Cette copie ou son identifiant fournisseur n'est plus disponible dans Famili-IA.";
      return;
    }
    const target = window.open("about:blank", "_blank");
    if (!target) {
      status.textContent = "La fenêtre d'ouverture a été bloquée ; autorisez une nouvelle fenêtre puis réessayez.";
      return;
    }
    try {
      target.opener = null;
      status.textContent = "Vérification de l'accès à l'original en cours…";
      const originalUrl = await resolveOneDriveOriginalUrl({
        itemId: currentCopy.oneDriveItemId,
        accountFingerprint: currentCopy.oneDriveAccountFingerprint,
        activeAccountFingerprint: requestAccountRef,
        getToken: () => oneDriveAuth.getToken()
      });
      if (target.closed) throw new Error("La fenêtre d'ouverture a été fermée avant la fin de la vérification.");
      const stillCurrent = getDocuments().some(entry =>
        entry.id === currentCopy.id && getInventorySource(entry) === "onedrive" &&
        getInventoryAccountRef(entry) === requestAccountRef &&
        entry.oneDriveItemId === currentCopy.oneDriveItemId);
      if (!oneDriveAuth.connected || oneDriveAccountFingerprint !== requestAccountRef || !stillCurrent) {
        throw new Error("La session ou la copie a changé pendant la vérification ; recommencez depuis le résultat.");
      }
      target.location.replace(originalUrl);
      status.textContent = "Accès vérifié à l'instant ; l'original s'ouvre dans un nouvel onglet. Cela ne garantit pas les accès ultérieurs.";
    } catch (error) {
      target.close();
      status.textContent = `Ouverture de l'original impossible : ${error instanceof Error ? error.message : "erreur non détaillée"}`;
    }
  });
}

const oneDriveClientId = import.meta.env.VITE_MICROSOFT_CLIENT_ID?.trim();
let oneDriveInitError = null;
const oneDriveAuth = (() => {
  if (!oneDriveClientId) return null;
  if (isNativePlatform) {
    return new OneDriveNativeAuth({
      clientId: oneDriveClientId,
      redirectUri: "msauth://fr.familiia.app/rHQ2%2Bk5quwn2blY7QXXfbx1ICM8%3D",
      browser: Browser,
      app: CapacitorApp,
      fetchImpl: nativeFormPost
    });
  }
  try {
    return new OneDriveAuth(oneDriveClientId);
  } catch (error) {
    // Ex. : crypto.subtle absent hors contexte sécurisé (http sur IP locale) ; ne bloque pas l'app.
    oneDriveInitError = error;
    return null;
  }
})();
const oneDriveConnectButton = document.querySelector("#connect-onedrive");
const oneDriveStartButton = document.querySelector("#start-onedrive");
const oneDriveStopButton = document.querySelector("#stop-onedrive");
const oneDriveDisconnectButton = document.querySelector("#disconnect-onedrive");
const oneDriveStatus = document.querySelector("#onedrive-status");
const oneDriveReviewPanel = document.querySelector("#onedrive-review-panel");
const oneDriveReviewList = document.querySelector("#onedrive-review-list");
const oneDriveReviewStatus = document.querySelector("#onedrive-review-status");
const oneDriveApplyUpdatesButton = document.querySelector("#apply-onedrive-updates");
const oneDriveKeepCopiesButton = document.querySelector("#keep-onedrive-copies");
let pendingOneDriveChanges = [];
let oneDriveReady = false;
let oneDriveConnecting = false;
let oneDriveConnectError = "";

function updateOneDriveActions() {
  oneDriveConnectButton.disabled = !oneDriveReady || oneDriveConnecting;
  oneDriveStartButton.disabled = !oneDriveAuth?.connected || oneDriveConnecting || Boolean(oneDriveScanSettled) || removingSessionFiles;
  oneDriveStopButton.hidden = !oneDriveScanSettled;
  oneDriveDisconnectButton.hidden = !oneDriveAuth?.connected;
  oneDriveDisconnectButton.disabled = oneDriveConnecting || Boolean(oneDriveScanSettled) || removingSessionFiles;
  oneDriveReviewList.querySelectorAll("input").forEach(input => { input.disabled = Boolean(oneDriveScanSettled) || removingSessionFiles; });
  oneDriveApplyUpdatesButton.disabled = Boolean(oneDriveScanSettled) || removingSessionFiles;
  oneDriveKeepCopiesButton.disabled = Boolean(oneDriveScanSettled) || removingSessionFiles;
  document.querySelector("#import-onedrive-availability").textContent = !oneDriveAuth
    ? "Connexion indisponible dans cette version."
    : !oneDriveReady ? "Connexion en cours de préparation…"
      : oneDriveConnecting ? "Connexion en cours…"
        : oneDriveConnectError ? oneDriveConnectError
          : oneDriveScanSettled ? "Indexation en cours. Touchez pour le détail."
            : oneDriveAuth.connected ? "Connecté. Touchez pour tout indexer."
              : "Lit tous les fichiers du compte, en lecture seule. Rien n'est indexé sans votre accord.";
}

function renderOneDriveReview(candidates) {
  pendingOneDriveChanges = candidates;
  oneDriveReviewList.replaceChildren();
  candidates.forEach((candidate, index) => {
    const item = document.createElement("li");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.id = `onedrive-update-${index}`;
    checkbox.value = String(index);
    checkbox.disabled = Boolean(oneDriveScanSettled) || removingSessionFiles;
    const label = document.createElement("label");
    label.htmlFor = checkbox.id;
    const changes = candidate.changes.length
      ? candidate.changes.join(" ; ")
      : "version fournisseur différente";
    label.textContent = `${candidate.existing.name} → ${candidate.item.name} (${changes})`;
    item.append(checkbox, label);
    oneDriveReviewList.appendChild(item);
  });
  oneDriveReviewPanel.hidden = candidates.length === 0;
  oneDriveApplyUpdatesButton.disabled = Boolean(oneDriveScanSettled) || removingSessionFiles;
  oneDriveKeepCopiesButton.disabled = Boolean(oneDriveScanSettled) || removingSessionFiles;
}

function clearOneDriveReview() {
  renderOneDriveReview([]);
  oneDriveReviewStatus.textContent = "";
}

async function applyOneDriveUpdates(candidates) {
  if (!candidates.length || !oneDriveAuth?.connected || oneDriveScanSettled || removingSessionFiles) return;
  const controller = new AbortController();
  oneDriveScanController = controller;
  oneDriveObservation = "working";
  oneDriveReviewStatus.textContent = `Actualisation en cours : 0/${candidates.length}. Les copies précédentes restent disponibles en cas d'erreur.`;

  const remaining = new Set(pendingOneDriveChanges);
  oneDriveScanSettled = (async () => {
    let updated = 0;
    const failures = [];
    const metadataOnly = [];
    const ignoredUnsupported = [];
    for (const candidate of candidates) {
      if (controller.signal.aborted) break;
      try {
        const result = await readOneDriveDocument({
          item: candidate.item,
          accountId: oneDriveAuth.accountId,
          accountFingerprint: oneDriveAccountFingerprint,
          getToken: () => oneDriveAuth.getToken(),
          getPhotoLocationConsent: () => getCurrentUser().privacy?.photoLocationConsent === true,
          signal: controller.signal
        });
        if (controller.signal.aborted) break;
        if (result.status === "ignored") {
          ignoredUnsupported.push(candidate.item.name);
          remaining.delete(candidate);
          continue;
        }
        const replacement = mergeOneDriveDocumentUpdate(candidate.existing, result.document);
        await addDocument(replacement);
        const index = uploadedDocuments.findIndex(document => document.id === replacement.id);
        if (index === -1) throw new Error("La copie OneDrive à actualiser n'est plus présente.");
        uploadedDocuments[index] = storedDocument(replacement.id);
        if (result.segments) experimentalIndex.trustExtractedContent(uploadedDocuments[index], result.segments);
        if (result.coverage === "metadata") {
          metadataOnly.push(`${candidate.item.name} (${result.reason || "contenu non disponible"})`);
        }
        invalidContentProvenance.delete(candidate.existing);
        remaining.delete(candidate);
        updated += 1;
        oneDriveReviewStatus.textContent = `Actualisation en cours : ${updated}/${candidates.length}.`;
      } catch (error) {
        if (controller.signal.aborted) break;
        if (error instanceof DropboxApiError && error.status === 401) dropboxAuth.disconnect();
        failures.push(`${candidate.item.name} : ${error instanceof Error ? error.message : "erreur non détaillée"}`);
      }
    }

    pendingOneDriveChanges = [...remaining];
    oneDriveObservation = failures.length ? "error" : "connected";
    const interrupted = controller.signal.aborted;
    oneDriveStatus.textContent = interrupted
      ? `Actualisation arrêtée. ${updated} copie(s) actualisée(s) ; les autres copies restent inchangées.`
      : `Actualisation terminée : ${updated} copie(s) remplacée(s)${failures.length ? ` ; ${failures.length} échec(s)` : ""}${metadataOnly.length ? ` ; métadonnées seules : ${metadataOnly.join(", ")}` : ""}${ignoredUnsupported.length ? ` ; ${ignoredUnsupported.length} fichier(s) ignoré(s), format non pris en charge` : ""}.`;
    oneDriveReviewStatus.textContent = [
      interrupted ? "Action arrêtée ; les éléments non terminés restent à examiner." : "",
      pendingOneDriveChanges.length && !interrupted ? `${pendingOneDriveChanges.length} élément(s) non actualisé(s) restent à examiner.` : "",
      ...failures
    ].filter(Boolean).join(" ");
    renderOneDriveReview(pendingOneDriveChanges);
    if (!pendingOneDriveChanges.length) oneDriveReviewStatus.textContent = failures.join(" ");
  })().finally(() => {
    oneDriveScanController = null;
    oneDriveScanSettled = null;
    refreshExperimentalIndex();
    renderDataInventory(parseHash().params);
    updateOneDriveActions();
    renderExperimentalSources();
  });
  updateOneDriveActions();
  renderExperimentalSources();
}

if (oneDriveAuth) {
  oneDriveStatus.textContent = "Préparation de OneDrive, sans demande d'autorisation.";
  oneDriveAuth.initialize().then(() => {
    oneDriveReady = true;
    oneDriveStatus.textContent = "OneDrive prêt à être connecté. Aucune indexation n'a démarré.";
    updateOneDriveActions();
  }).catch(error => {
    oneDriveObservation = "error";
    oneDriveStatus.textContent = `Initialisation Microsoft impossible : ${error.message}`;
    renderExperimentalSources();
  });
} else if (oneDriveInitError) {
  oneDriveStatus.textContent = "OneDrive indisponible ici : ouvrez l'application via https ou http://localhost (connexion sécurisée requise).";
} else {
  oneDriveStatus.textContent = "OneDrive n'est pas configuré : ajoutez VITE_MICROSOFT_CLIENT_ID à .env.local, puis redémarrez Vite.";
}

oneDriveConnectButton.addEventListener("click", async () => {
  // Source déjà connectée ou en cours d'indexation : le clic ouvre le détail ; sinon il lance directement la connexion.
  if (oneDriveAuth?.connected || oneDriveScanSettled) {
    openCloudPanel("onedrive");
    return;
  }
  if (!oneDriveAuth || oneDriveConnecting || removingSessionFiles) return;
  oneDriveConnectError = "";
  oneDriveConnecting = true;
  updateOneDriveActions();
  try {
    await oneDriveAuth.connect();
    oneDriveAccountFingerprint = await getOneDriveAccountFingerprint(oneDriveAuth.accountId);
    oneDriveObservation = "connected";
    oneDriveStatus.textContent = `Compte connecté (${formatOneDriveAccountFingerprint(oneDriveAccountFingerprint)}). L'indexation nécessite une action distincte.`;
  } catch (error) {
    oneDriveObservation = "error";
    const reasons = {
      interaction_in_progress: "une fenêtre de connexion Microsoft est déjà ouverte : terminez-la ou fermez-la, puis réessayez.",
      user_cancelled: "connexion annulée.",
      popup_window_error: "fenêtre bloquée : autorisez les fenêtres de connexion pour ce site."
    };
    oneDriveConnectError = `Connexion Microsoft impossible : ${reasons[error.errorCode] ?? error.message}`;
    oneDriveStatus.textContent = oneDriveConnectError;
    cloudScanAnnouncer.textContent = oneDriveConnectError;
  } finally {
    oneDriveConnecting = false;
    updateOneDriveActions();
    renderExperimentalSources();
    if (oneDriveAuth?.connected) openCloudPanel("onedrive");
  }
});

oneDriveStartButton.addEventListener("click", () => {
  if (!oneDriveAuth?.connected || oneDriveScanSettled || removingSessionFiles) return;
  clearOneDriveReview();
  const controller = new AbortController();
  oneDriveScanController = controller;
  const existing = new Map(uploadedDocuments.map(doc => [doc.id, doc]));
  const accountId = oneDriveAuth.accountId;
  const accountFingerprint = oneDriveAccountFingerprint;
  let added = 0;
  let metadataOnly = 0;
  let ignoredUnsupported = 0;
  let retainedUnsupportedCopies = 0;
  const compared = { unchanged: 0, changed: 0, unknown: 0 };
  const candidates = [];
  let scanComplete = false;
  let progress = { files: 0, pages: 0, foldersRead: 0 };
  const runStartedAt = new Date().toISOString();
  const runAccountRef = oneDriveAccountFingerprint;
  let runState = "error";
  let failureReason = null;
  let discoveredCount = null;
  let processedCount = 0;
  const summary = () => `${progress.files} fichier(s) parcouru(s), ${progress.pages} page(s), ${progress.foldersRead} dossier(s) ; ${added} copie(s) ajoutée(s), dont ${metadataOnly} en métadonnées seules${ignoredUnsupported ? ` ; ${ignoredUnsupported} fichier(s) ignoré(s), format non pris en charge${retainedUnsupportedCopies ? ` ; ${retainedUnsupportedCopies} ancienne(s) copie(s) Famili-IA conservée(s), à retirer individuellement dans « Vos données »` : ""}` : ""} ; copies existantes : ${compared.unchanged} même version observée, ${compared.changed} changement détecté, ${compared.unknown} version inconnue.`;
  oneDriveObservation = "working";
  showCloudScan("onedrive", "Démarrage de l'indexation…", { announce: "Indexation OneDrive démarrée en arrière-plan." });
  oneDriveScanSettled = (async () => {
    await persistSourceRun({
      sourceId: "onedrive",
      accountRef: runAccountRef,
      scopeKind: "account",
      state: "running",
      startedAt: runStartedAt
    });
    try {
      await scanOneDrive({
        signal: controller.signal,
        getToken: () => oneDriveAuth.getToken(),
        onProgress: value => {
          progress = value;
          oneDriveStatus.textContent = `Indexation en cours : ${summary()}`;
          updateCloudScanProgress("onedrive", `${progress.files} fichier(s) parcouru(s) · ${added} copie(s) ajoutée(s)`);
        },
        onItem: async item => {
          const id = await oneDriveDocumentId(accountId, item.id);
          if (!isOneDriveItemSupported(item)) {
            ignoredUnsupported += 1;
            if (existing.has(id)) retainedUnsupportedCopies += 1;
            return;
          }
          if (existing.has(id)) {
            const previous = existing.get(id);
            const comparison = compareOneDriveCopy(previous, item);
            if (comparison === "changed" && canRefreshOneDriveCopy(previous, accountFingerprint)) {
              compared.changed += 1;
              candidates.push({ existing: previous, item, changes: describeOneDriveChanges(previous, item) });
            } else {
              compared[comparison === "changed" ? "unknown" : comparison] += 1;
            }
            return;
          }
          const result = await readOneDriveDocument({
            item, accountId, accountFingerprint,
            getToken: () => oneDriveAuth.getToken(), signal: controller.signal,
            getPhotoLocationConsent: () => getCurrentUser().privacy?.photoLocationConsent === true
          });
          if (controller.signal.aborted) throw new DOMException("Indexation arrêtée.", "AbortError");
          if (result.status === "ignored") {
            ignoredUnsupported += 1;
            return;
          }
          await addDocument(result.document);
          const stored = storedDocument(result.document.id);
          uploadedDocuments.push(stored);
          existing.set(id, stored);
          if (result.segments) experimentalIndex.trustExtractedContent(stored, result.segments);
          added += 1;
          if (result.coverage === "metadata") metadataOnly += 1;
          if (added % 10 === 0) refreshExperimentalIndex();
        }
      });
      scanComplete = true;
      runState = "complete";
      discoveredCount = progress.files;
      processedCount = progress.files;
      oneDriveObservation = "connected";
      oneDriveStatus.textContent = `Parcours terminé. ${summary()} Les éléments absents ne sont pas déclarés supprimés.`;
    } catch (error) {
      runState = error.name === "AbortError" ? "interrupted" : "error";
      discoveredCount = null;
      processedCount = progress.files;
      failureReason = sourceRunFailureReason(error);
      oneDriveObservation = error.name === "AbortError" ? "connected" : "error";
      oneDriveStatus.textContent = `${error.name === "AbortError" ? "Indexation arrêtée" : `Indexation interrompue : ${error.message}`}. ${summary()} Les copies déjà enregistrées sont conservées.`;
    } finally {
      await persistSourceRun({
        sourceId: "onedrive",
        accountRef: runAccountRef,
        scopeKind: "account",
        state: runState,
        startedAt: runStartedAt,
        finishedAt: new Date().toISOString(),
        discoveredCount,
        processedCount,
        failureReason
      });
      oneDriveScanController = null;
      oneDriveScanSettled = null;
      finishCloudScan("onedrive", {
        state: runState, files: progress.files, added,
        pending: scanComplete ? candidates.length : 0, reason: failureReason || ""
      });
      if (scanComplete && candidates.length) {
        renderOneDriveReview(candidates);
        oneDriveReviewStatus.textContent = `${candidates.length} changement(s) détecté(s). Sélectionnez les copies à actualiser ; rien ne sera remplacé sans confirmation.`;
      }
      refreshExperimentalIndex();
      updateClearFilesButtonsVisibility();
      updateModeBanner();
      renderDataInventory(parseHash().params);
      updateOneDriveActions();
    }
  })();
  updateOneDriveActions();
  renderExperimentalSources();
});

oneDriveStopButton.addEventListener("click", () => oneDriveScanController?.abort());
oneDriveApplyUpdatesButton.addEventListener("click", () => {
  const selected = [...oneDriveReviewList.querySelectorAll("input:checked")]
    .map(input => pendingOneDriveChanges[Number(input.value)])
    .filter(Boolean);
  if (!selected.length) {
    oneDriveReviewStatus.textContent = "Sélectionnez au moins un élément à actualiser, ou conservez les copies actuelles.";
    return;
  }
  void applyOneDriveUpdates(selected);
});
oneDriveKeepCopiesButton.addEventListener("click", () => {
  clearOneDriveReview();
  oneDriveStatus.textContent = "Copies OneDrive actuelles conservées ; aucun remplacement effectué.";
});
sourceChoiceDialog.addEventListener("close", () => {
  // Le parcours continue en arrière-plan ; seule une revue de changements sans parcours actif est écartée.
  if (!oneDriveScanSettled) clearOneDriveReview();
});
oneDriveDisconnectButton.addEventListener("click", async () => {
  if (!oneDriveAuth?.connected || oneDriveScanSettled || oneDriveConnecting) return;
  oneDriveConnecting = true;
  updateOneDriveActions();
  try {
    await oneDriveAuth.disconnect();
    oneDriveAccountFingerprint = null;
    oneDriveObservation = "disconnected";
    oneDriveStatus.textContent = "Session locale déconnectée. Les copies restent enregistrées et l'autorisation Microsoft n'est pas révoquée.";
  } catch (error) {
    oneDriveObservation = "error";
    oneDriveStatus.textContent = `Déconnexion locale impossible : ${error.message}`;
  } finally {
    oneDriveConnecting = false;
    updateOneDriveActions();
    renderExperimentalSources();
  }
});

const dropboxAppKey = import.meta.env.VITE_DROPBOX_APP_KEY?.trim();
const dropboxAuth = !dropboxAppKey ? null : isNativePlatform
  ? new DropboxNativeAuth({ clientId: dropboxAppKey, redirectUri: "fr.familiia.app://oauth/dropbox", browser: Browser, app: CapacitorApp, fetchImpl: nativeFormPost })
  : new DropboxAuth(dropboxAppKey, new URL("dropbox-redirect.html", document.baseURI).href);
const dropboxConnectButton = document.querySelector("#connect-dropbox");
const dropboxStartButton = document.querySelector("#start-dropbox");
const dropboxResumeButton = document.querySelector("#resume-dropbox");
const dropboxStopButton = document.querySelector("#stop-dropbox");
const dropboxDisconnectButton = document.querySelector("#disconnect-dropbox");
const dropboxStatus = document.querySelector("#dropbox-status");
const dropboxReviewPanel = document.querySelector("#dropbox-review-panel");
const dropboxReviewList = document.querySelector("#dropbox-review-list");
const dropboxReviewStatus = document.querySelector("#dropbox-review-status");
const dropboxApplyUpdatesButton = document.querySelector("#apply-dropbox-updates");
const dropboxKeepCopiesButton = document.querySelector("#keep-dropbox-copies");
let pendingDropboxChanges = [];
let dropboxResumeCheckpoint = null;
let dropboxConnecting = false;
let dropboxConnectError = "";

function updateDropboxActions() {
  const busy = dropboxConnecting || Boolean(dropboxScanSettled) || removingSessionFiles;
  dropboxConnectButton.disabled = !dropboxAuth || removingSessionFiles;
  dropboxStartButton.disabled = !dropboxAuth?.connected || busy;
  dropboxStartButton.textContent = dropboxResumeCheckpoint
    ? "Recommencer l'indexation Dropbox" : "Tout indexer Dropbox";
  dropboxResumeButton.hidden = !dropboxResumeCheckpoint;
  dropboxResumeButton.disabled = !dropboxAuth?.connected || busy;
  dropboxStopButton.hidden = !dropboxScanSettled;
  dropboxDisconnectButton.hidden = !dropboxAuth?.connected;
  dropboxDisconnectButton.disabled = busy;
  dropboxReviewList.querySelectorAll("input").forEach(input => { input.disabled = busy; });
  dropboxApplyUpdatesButton.disabled = busy || !dropboxAuth?.connected || pendingDropboxChanges.length === 0;
  dropboxKeepCopiesButton.disabled = busy || pendingDropboxChanges.length === 0;
  document.querySelector("#import-dropbox-availability").textContent = !dropboxAuth
    ? "Non configuré ou indisponible sur cette plateforme."
    : dropboxConnecting ? "Connexion en cours… Touchez pour annuler."
      : dropboxConnectError ? dropboxConnectError
        : dropboxScanSettled ? "Indexation en cours. Touchez pour le détail."
          : dropboxAuth.connected ? "Connecté. Touchez pour tout indexer."
            : "Lit tous les fichiers du compte, en lecture seule. Rien n'est indexé sans votre accord.";
}

function renderDropboxReview(candidates) {
  pendingDropboxChanges = candidates;
  dropboxReviewList.replaceChildren();
  candidates.forEach((candidate, index) => {
    const item = document.createElement("li");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.id = `dropbox-update-${index}`;
    checkbox.value = String(index);
    checkbox.disabled = Boolean(dropboxScanSettled) || !dropboxAuth?.connected || removingSessionFiles;
    const label = document.createElement("label");
    label.htmlFor = checkbox.id;
    label.textContent = `${candidate.existing.name} → ${candidate.item.name} (${candidate.changes.join(" ; ") || "version Dropbox différente"})`;
    item.append(checkbox, label);
    dropboxReviewList.appendChild(item);
  });
  dropboxReviewPanel.hidden = candidates.length === 0;
  dropboxApplyUpdatesButton.disabled = Boolean(dropboxScanSettled) || !dropboxAuth?.connected
    || removingSessionFiles || candidates.length === 0;
  dropboxKeepCopiesButton.disabled = Boolean(dropboxScanSettled) || removingSessionFiles || candidates.length === 0;
}

function clearDropboxReview() {
  renderDropboxReview([]);
  dropboxReviewStatus.textContent = "";
}

async function applyDropboxUpdates(candidates) {
  if (!candidates.length || !dropboxAuth?.connected || dropboxScanSettled || removingSessionFiles) return;
  const accountId = dropboxAuth.accountId;
  const controller = new AbortController();
  dropboxScanController = controller;
  dropboxObservation = "working";
  dropboxReviewStatus.textContent = `Actualisation en cours : 0/${candidates.length}. Les copies précédentes restent disponibles en cas d'erreur.`;

  const remaining = new Set(pendingDropboxChanges);
  dropboxScanSettled = (async () => {
    let updated = 0;
    const failures = [];
    const metadataOnly = [];
    for (const candidate of candidates) {
      if (controller.signal.aborted) break;
      try {
        const identity = await dropboxIdentity(accountId, "session");
        const existing = uploadedDocuments.find(document => document.id === candidate.existing.id);
        if (!existing || !canRefreshDropboxCopy(existing, identity.accountFingerprint)
          || existing.dropboxRev !== candidate.existing.dropboxRev
          || compareDropboxCopy(existing, candidate.item) !== "changed") {
          throw new Error("La copie ou sa version a changé depuis la revue ; relancez l'indexation.");
        }
        const result = await readDropboxDocument({
          item: candidate.item, accountId, getToken: () => dropboxAuth.getToken(), signal: controller.signal,
          includeLocation: getCurrentUser().privacy?.photoLocationConsent === true
        });
        if (controller.signal.aborted) break;
        if (!dropboxAuth.connected || dropboxAuth.accountId !== accountId) {
          throw new Error("La session Dropbox a changé pendant l'actualisation.");
        }
        const replacement = mergeDropboxDocumentUpdate(existing, result.document);
        const index = uploadedDocuments.findIndex(document => document.id === replacement.id);
        if (index === -1) throw new Error("La copie Dropbox à actualiser n'est plus présente.");
        await addDocument(replacement);
        uploadedDocuments[index] = storedDocument(replacement.id);
        remaining.delete(candidate);
        updated += 1;
        if (result.segments) experimentalIndex.trustExtractedContent(uploadedDocuments[index], result.segments);
        invalidContentProvenance.delete(existing);
        if (result.coverage === "metadata") {
          metadataOnly.push(`${candidate.item.name} (${result.reason || "contenu non disponible"})`);
        }
        dropboxReviewStatus.textContent = `Actualisation en cours : ${updated}/${candidates.length}.`;
      } catch (error) {
        if (controller.signal.aborted) break;
        if (error instanceof DropboxApiError && error.status === 401) dropboxAuth.disconnect();
        failures.push(`${candidate.item.name} : ${error instanceof Error ? error.message : "erreur non détaillée"}`);
      }
    }

    pendingDropboxChanges = [...remaining];
    const interrupted = controller.signal.aborted;
    dropboxObservation = !dropboxAuth.connected ? "disconnected" : failures.length ? "error" : "connected";
    dropboxStatus.textContent = interrupted
      ? `Actualisation Dropbox arrêtée. ${updated} copie(s) remplacée(s) ; les autres restent à examiner.`
      : `Actualisation Dropbox terminée : ${updated} copie(s) remplacée(s)${failures.length ? ` ; ${failures.length} échec(s)` : ""}${metadataOnly.length ? ` ; métadonnées seules : ${metadataOnly.join(", ")}` : ""}.`;
    dropboxReviewStatus.textContent = [
      interrupted ? "Action arrêtée ; les éléments non terminés restent à examiner." : "",
      pendingDropboxChanges.length && !interrupted ? `${pendingDropboxChanges.length} élément(s) non actualisé(s) restent à examiner.` : "",
      ...failures
    ].filter(Boolean).join(" ");
    renderDropboxReview(pendingDropboxChanges);
    if (!pendingDropboxChanges.length && failures.length) dropboxReviewStatus.textContent = failures.join(" ");
  })().finally(() => {
    dropboxScanController = null;
    dropboxScanSettled = null;
    refreshExperimentalIndex();
    renderDataInventory(parseHash().params);
    updateDropboxActions();
    renderExperimentalSources();
  });
  updateDropboxActions();
  renderExperimentalSources();
}

dropboxStatus.textContent = dropboxAuth
  ? "Dropbox prêt à être connecté. Aucune indexation n'a démarré."
  : "Dropbox n'est pas configuré : ajoutez VITE_DROPBOX_APP_KEY à .env.local, puis redémarrez Vite. Aucun secret client.";
updateDropboxActions();
dropboxConnectButton.addEventListener("click", async () => {
  // Source déjà connectée ou en cours d'indexation : le clic ouvre le détail ; sinon il lance directement la connexion.
  if (dropboxAuth?.connected || dropboxScanSettled) {
    openCloudPanel("dropbox");
    return;
  }
  if (dropboxConnecting) {
    dropboxAuth?.cancelConnection();
    return;
  }
  if (!dropboxAuth || removingSessionFiles) return;
  dropboxConnectError = "";
  dropboxConnecting = true;
  dropboxResumeCheckpoint = null;
  updateDropboxActions();
  try {
    await dropboxAuth.connect();
    const connectedAccount = dropboxAuth.accountId;
    const identity = await dropboxIdentity(connectedAccount, "session");
    if (!dropboxAuth.connected || dropboxAuth.accountId !== connectedAccount) throw new Error("Session Dropbox interrompue.");
    dropboxAccountFingerprint = identity.accountFingerprint;
    dropboxObservation = "connected";
    try {
      dropboxResumeCheckpoint = await getDropboxIndexCheckpoint(identity.accountFingerprint);
    } catch (error) {
      dropboxStatus.textContent = `Dropbox connecté (compte …${identity.accountFingerprint.slice(0, 16)}), mais le point de reprise local n'a pas pu être lu : ${error.message}.`;
      return;
    }
    dropboxStatus.textContent = `Dropbox connecté (compte …${identity.accountFingerprint.slice(0, 16)}). Aucun fichier lu : lancez séparément l'indexation si vous le souhaitez.${dropboxResumeCheckpoint ? " Un point de reprise local est disponible ; choisissez Reprendre ou Recommencer." : ""}`;
  } catch (error) {
    dropboxResumeCheckpoint = null;
    dropboxObservation = "error";
    dropboxConnectError = `Connexion Dropbox non aboutie : ${error.message}`;
    dropboxStatus.textContent = dropboxConnectError;
    cloudScanAnnouncer.textContent = dropboxConnectError;
  } finally {
    dropboxConnecting = false;
    updateDropboxActions();
    renderExperimentalSources();
    if (dropboxAuth?.connected) openCloudPanel("dropbox");
  }
});
function startDropboxIndex({ resume = false } = {}) {
  if (dropboxConnecting || dropboxScanSettled || removingSessionFiles) return;
  if (!dropboxAuth?.connected) {
    dropboxStatus.textContent = "Session Dropbox absente ou expirée : reconnectez Dropbox avant d'indexer.";
    updateDropboxActions();
    return;
  }
  clearDropboxReview();
  const controller = new AbortController();
  dropboxScanController = controller;
  const accountId = dropboxAuth.accountId;
  const existing = new Map(uploadedDocuments.map(doc => [doc.id, doc]));
  const candidates = [];
  let accountFingerprint = null;
  let added = 0;
  let metadata = 0;
  let changed = 0;
  let unchanged = 0;
  let unknown = 0;
  let progress = { files: 0, pages: 0 };
  const runStartedAt = new Date().toISOString();
  let runState = "error";
  let failureReason = null;
  let discoveredCount = null;
  let processedCount = 0;
  const summary = () => `${progress.files} fichier(s) parcouru(s), ${progress.pages} page(s), ${added} copie(s) ajoutée(s), dont ${metadata} en métadonnées seules ; ${changed} changement(s), ${unchanged} même(s) version(s), ${unknown} version(s) inconnue(s).`;
  dropboxObservation = "working";
  showCloudScan("dropbox", resume ? "Reprise de l'indexation…" : "Démarrage de l'indexation…", {
    announce: `Indexation Dropbox ${resume ? "reprise" : "démarrée"} en arrière-plan.`
  });
  dropboxScanSettled = (async () => {
    let resumeCursor = null;
    let resumeExpired = false;
    let checkpointCleanupError = null;
    try {
      const identity = await dropboxIdentity(accountId, "session");
      accountFingerprint = identity.accountFingerprint;
      dropboxAccountFingerprint = accountFingerprint;
      await persistSourceRun({
        sourceId: "dropbox",
        accountRef: accountFingerprint,
        scopeKind: "account",
        state: "running",
        startedAt: runStartedAt
      });
      if (resume) {
        dropboxResumeCheckpoint = await getDropboxIndexCheckpoint(accountFingerprint);
        if (!dropboxResumeCheckpoint) throw new Error("Aucun point de reprise Dropbox n'est enregistré pour ce compte.");
        resumeCursor = dropboxResumeCheckpoint.cursor;
      } else {
        await clearDropboxIndexCheckpoint(accountFingerprint);
        dropboxResumeCheckpoint = null;
      }
      await scanDropbox({
        getToken: () => dropboxAuth.getToken(), signal: controller.signal,
        cursor: resumeCursor,
        onPageComplete: async page => {
          if (page.hasMore) {
            dropboxResumeCheckpoint = await saveDropboxIndexCheckpoint({
              accountFingerprint, cursor: page.cursor
            });
          } else {
            await clearDropboxIndexCheckpoint(accountFingerprint);
            dropboxResumeCheckpoint = null;
          }
          updateDropboxActions();
        },
        onProgress: value => {
          progress = value;
          dropboxStatus.textContent = `${resume ? "Reprise" : "Indexation"} Dropbox en cours : ${summary()}`;
          updateCloudScanProgress("dropbox", `${progress.files} fichier(s) parcouru(s) · ${added} copie(s) ajoutée(s)`);
        },
        onItem: async item => {
          const identity = await dropboxIdentity(accountId, item.id);
          const previous = existing.get(identity.id);
          if (previous) {
            if (!canRefreshDropboxCopy(previous, identity.accountFingerprint)
              || compareDropboxCopy(previous, item) === "unknown") {
              unknown++;
            } else if (compareDropboxCopy(previous, item) === "unchanged") {
              unchanged++;
            } else {
              changed++;
              candidates.push({
                existing: { ...previous },
                item,
                changes: describeDropboxChanges(previous, item)
              });
            }
            return;
          }
          const result = await readDropboxDocument({
            item, accountId, getToken: () => dropboxAuth.getToken(), signal: controller.signal,
            includeLocation: getCurrentUser().privacy?.photoLocationConsent === true
          });
          if (controller.signal.aborted) throw new DOMException("Indexation Dropbox arrêtée.", "AbortError");
          await addDocument(result.document);
          const stored = storedDocument(result.document.id);
          uploadedDocuments.push(stored);
          existing.set(identity.id, stored);
          if (result.segments) experimentalIndex.trustExtractedContent(stored, result.segments);
          added++;
          if (result.coverage === "metadata") metadata++;
          if (added % 10 === 0) refreshExperimentalIndex();
        }
      });
      runState = "complete";
      discoveredCount = progress.files;
      processedCount = progress.files;
      dropboxObservation = "connected";
      renderDropboxReview(candidates);
      dropboxReviewStatus.textContent = candidates.length
        ? "Aucune copie n'a été remplacée. Cochez uniquement les éléments à actualiser, puis confirmez ; les autres copies resteront inchangées."
        : "";
      dropboxStatus.textContent = `${resume ? "Reprise" : "Parcours"} Dropbox terminée. ${summary()} Les absences ne prouvent pas une suppression.${candidates.length ? " Examinez et confirmez les changements ci-dessous." : ""}`;
    } catch (error) {
      runState = error.name === "AbortError" ? "interrupted" : "error";
      discoveredCount = null;
      processedCount = progress.files;
      failureReason = sourceRunFailureReason(error);
      clearDropboxReview();
      if (resume && error instanceof DropboxApiError && error.status === 409 && accountFingerprint) {
        try {
          await clearDropboxIndexCheckpoint(accountFingerprint);
          dropboxResumeCheckpoint = null;
          resumeExpired = true;
        } catch (clearError) {
          checkpointCleanupError = clearError;
        }
      }
      if (error instanceof DropboxApiError && error.status === 401) dropboxAuth.disconnect();
      dropboxObservation = error.name === "AbortError" ? "connected" : "error";
      dropboxStatus.textContent = resumeExpired
        ? `Le point de reprise Dropbox n'est plus valide (HTTP 409) et a été effacé. Recommencez l'indexation depuis le début. ${summary()} Les copies enregistrées sont conservées.`
        : `${error.name === "AbortError" ? "Indexation Dropbox arrêtée" : `${resume ? "Reprise" : "Indexation"} Dropbox interrompue : ${error.message}`}. ${summary()} Les copies enregistrées sont conservées.${checkpointCleanupError ? ` Le point de reprise n'a pas pu être effacé : ${checkpointCleanupError.message}` : ""}`;
    } finally {
      await persistSourceRun({
        sourceId: "dropbox",
        accountRef: accountFingerprint,
        scopeKind: "account",
        state: runState,
        startedAt: runStartedAt,
        finishedAt: new Date().toISOString(),
        discoveredCount,
        processedCount,
        failureReason
      });
      dropboxScanController = null;
      dropboxScanSettled = null;
      finishCloudScan("dropbox", {
        state: runState, files: progress.files, added,
        pending: runState === "complete" ? candidates.length : 0, reason: failureReason || ""
      });
      refreshExperimentalIndex();
      updateClearFilesButtonsVisibility();
      updateModeBanner();
      renderDataInventory(parseHash().params);
      updateDropboxActions();
    }
  })();
  updateDropboxActions();
  renderExperimentalSources();
}
dropboxStartButton.addEventListener("click", () => startDropboxIndex());
dropboxResumeButton.addEventListener("click", () => startDropboxIndex({ resume: true }));
dropboxStopButton.addEventListener("click", () => dropboxScanController?.abort());
dropboxApplyUpdatesButton.addEventListener("click", () => {
  const selected = [...dropboxReviewList.querySelectorAll("input:checked")]
    .map(input => pendingDropboxChanges[Number(input.value)])
    .filter(Boolean);
  if (!selected.length) {
    dropboxReviewStatus.textContent = "Sélectionnez au moins un élément à actualiser.";
    return;
  }
  void applyDropboxUpdates(selected);
});
dropboxKeepCopiesButton.addEventListener("click", () => {
  if (dropboxScanSettled || removingSessionFiles) return;
  clearDropboxReview();
  dropboxReviewStatus.textContent = "Les copies actuelles sont conservées ; aucun contenu Dropbox n'a été relu.";
  dropboxStatus.textContent = "Les copies Dropbox actuelles sont conservées ; aucun contenu Dropbox n'a été relu.";
});
dropboxDisconnectButton.addEventListener("click", () => {
  if (!dropboxAuth || dropboxConnecting || dropboxScanSettled || removingSessionFiles) return;
  dropboxAuth.disconnect();
  clearDropboxReview();
  dropboxResumeCheckpoint = null;
  dropboxAccountFingerprint = null;
  dropboxObservation = "disconnected";
  dropboxStatus.textContent = "Session Dropbox locale déconnectée. Les copies restent conservées ; l'autorisation Dropbox n'est pas révoquée. Retirez-la dans les applications connectées Dropbox si souhaité.";
  updateDropboxActions();
  renderExperimentalSources();
});
function openImportFrom(button) {
  importReturnContext = { ...parseHash(), trigger: button };
  if (importReturnContext.view === "recherche") importReturnContext.params.q = input.value;
  const back = document.querySelector("#return-from-import");
  back.querySelector('span').textContent = pageTitles[importReturnContext.view];
  showView("importer");
  document.querySelector("#import-title").focus();
}
document.querySelectorAll("[data-open-import]").forEach(button => {
  button.addEventListener("click", () => openImportFrom(button));
});
document.querySelector("#return-from-import").addEventListener("click", () => {
  const target = importReturnContext;
  if (!target) {
    showView('accueil');
    return;
  }
  showView(target.view, { params: target.params });
  target.trigger.focus();
});
document.querySelector("#close-source-choice").addEventListener("click", () => sourceChoiceDialog.close());
sourceChoiceDialog.addEventListener("click", (event) => {
  if (event.target === sourceChoiceDialog) sourceChoiceDialog.close();
});
document.querySelector("#choose-local-files").addEventListener("click", () => {
  sourceChoiceDialog.close();
  localFilesInput.click();
});

document.querySelector("#choose-local-files-native").addEventListener("click", () => {
  sourceChoiceDialog.close();
  localFilesInput.click();
});

const chooseNativePhotosButton = document.querySelector("#choose-native-photos");
if (chooseNativePhotosButton) {
  chooseNativePhotosButton.hidden = Capacitor.getPlatform() !== "android";
  chooseNativePhotosButton.addEventListener("click", async () => {
    sourceChoiceDialog.close();
    if (removingSessionFiles) {
      setFileStatus("La suppression est en cours ; réessayez ensuite.", "error");
      return;
    }
    chooseNativePhotosButton.disabled = true;
    try {
      const files = await selectNativePhotoFiles();
      if (files.length === 0) {
        setFileStatus("Aucune photo sélectionnée.", "success");
        return;
      }
      await loadLocalFiles(files, null);
    } catch (error) {
      const reason = error instanceof Error ? error.message : "Erreur non détaillée.";
      setFileStatus(`La sélection de photos a échoué : ${reason}`, "error");
    } finally {
      chooseNativePhotosButton.disabled = false;
    }
  });
}

connectGoogleDriveButton.addEventListener("click", async () => {
  sourceChoiceDialog.close();
  if (removingSessionFiles || driveSelectionSettled) {
    setDriveConnectionStatus("Une sélection ou une suppression est déjà en cours.", "error");
    return;
  }
  const driveFileCount = uploadedDocuments.filter((file) => file.driveSource).length;
  const remainingCount = maxDriveFiles - driveFileCount;
  if (!googleDriveClient) {
    setDriveConnectionStatus("La connexion Google Drive n'est pas disponible dans cette version.", "error");
    return;
  }
  if (remainingCount < 1) {
    setDriveConnectionStatus(`La limite de ${maxDriveFiles} fichiers Google Drive est atteinte.`, "error");
    return;
  }

  connectGoogleDriveButton.disabled = true;
  const selectionGeneration = driveSelectionGeneration;
  let finishSelection;
  driveSelectionSettled = new Promise((resolve) => { finishSelection = resolve; });
  const runStartedAt = new Date().toISOString();
  let runState = "error";
  let discoveredCount = null;
  let processedCount = 0;
  let failedCount = 0;
  setDriveConnectionStatus("Ouverture de l'autorisation Google. Vous pouvez annuler avant de choisir des fichiers.", "success");
  try {
    await persistSourceRun({
      sourceId: "drive",
      scopeKind: "selected-files",
      state: "running",
      startedAt: runStartedAt
    });
    const selection = await googleDriveSource.selectFiles(remainingCount);
    const loadedFiles = selection.documents;
    driveObservation = "unknown";
    if (selectionGeneration !== driveSelectionGeneration) {
      runState = "interrupted";
      setDriveConnectionStatus("La sélection a été ignorée car les fichiers ont été retirés pendant son exécution.", "error");
      return;
    }
    if (loadedFiles.length === 0) {
      runState = "interrupted";
      discoveredCount = 0;
      setDriveConnectionStatus(selection.status === "cancelled"
        ? "Sélection Google Drive annulée. Aucun fichier n'a été lu."
        : "Aucun fichier Google Drive sélectionné.", "success");
      return;
    }
    discoveredCount = loadedFiles.length;
    processedCount = loadedFiles.length;
    runState = "complete";

    const existingDriveIds = new Set(uploadedDocuments.filter((document) => document.driveSource).map((document) => document.id));
    const newFiles = loadedFiles.filter((file) => {
      if (existingDriveIds.has(file.id)) return false;
      existingDriveIds.add(file.id);
      return true;
    });
    if (newFiles.length === 0) {
      setDriveConnectionStatus("Ces fichiers Drive sont déjà présents dans cette session.", "success");
      return;
    }

    for (const doc of newFiles) {
      await prepareDriveDocumentForIndex(doc, experimentalIndex);
      await addDocument(doc);
      uploadedDocuments.push(storedDocument(doc.id));
    }
    refreshExperimentalIndex();
    updateClearFilesButtonsVisibility();
    updateGoogleDriveButton();
    updateModeBanner();
    completeOnboarding();
    sourceChoiceDialog.close();
    showView("recherche");
    setFileStatus(
      `${newFiles.length} fichier${newFiles.length === 1 ? "" : "s"} Drive chargé${newFiles.length === 1 ? "" : "s"} en mémoire locale. Aucun serveur Famili-IA ni IA n'a reçu leur contenu.`,
      "success"
    );
    setDriveConnectionStatus("Fichiers choisis enregistrés localement. La révocation et la suppression des copies sont disponibles dans Vos données.", "success");
  } catch (error) {
    runState = "error";
    discoveredCount = null;
    processedCount = 0;
    failedCount = 0;
    driveObservation = "error";
    refreshExperimentalIndex();
    const reason = error instanceof Error ? error.message : "Erreur Google non détaillée.";
    setDriveConnectionStatus(`La sélection Drive a échoué : ${reason}`, "error");
  } finally {
    await persistSourceRun({
      sourceId: "drive",
      scopeKind: "selected-files",
      state: runState,
      startedAt: runStartedAt,
      finishedAt: new Date().toISOString(),
      discoveredCount,
      processedCount,
      failedCount
    });
    driveSelectionSettled = null;
    finishSelection();
    renderExperimentalSources();
    updateGoogleDriveButton();
    updateDriveConnectionActions();
  }
});

const openSourceDemoButton = document.querySelector("#open-drive-picker");
if (openSourceDemoButton) {
  openSourceDemoButton.addEventListener("click", () => {
    sourceChoiceDialog.close();
    startOnboardingReplay('demo');
  });
}

if (localFilesInput) {
  localFilesInput.addEventListener("change", () => {
    loadLocalFiles(localFilesInput.files);
  });
}

async function clearSessionFiles() {
  if (removingSessionFiles) return;
  removingSessionFiles = true;
  driveSelectionGeneration += 1;
  try {
    if (driveSelectionSettled) await driveSelectionSettled;
    oneDriveScanController?.abort();
    if (oneDriveScanSettled) await oneDriveScanSettled;
    dropboxScanController?.abort();
    if (dropboxScanSettled) await dropboxScanSettled;
    await stopBackgroundScans();
    await clearDropboxIndexCheckpoints();
    dropboxResumeCheckpoint = null;
    const shouldRevokeGoogleAccess = Boolean(googleDriveClient?.hasAccessToken);
    for (const doc of [...uploadedDocuments]) {
      await deleteDocument(doc.id, { invalidateDropboxCheckpoint: false });
      const index = uploadedDocuments.indexOf(doc);
      if (index !== -1) uploadedDocuments.splice(index, 1);
      refreshExperimentalIndex();
    }
    if (sourceDialog.open) sourceDialog.close();
    dialogTitle.textContent = "";
    dialogMeta.textContent = "";
    dialogContent.textContent = "";
    updateClearFilesButtonsVisibility();
    documentList?.replaceChildren();
    if (answerText) answerText.textContent = "";
    if (resultCount) resultCount.textContent = "";
    if (results) results.hidden = true;
    if (noResults) noResults.hidden = true;
    setFileStatus("Fichiers locaux retirés de cette page.", "success");
    if (localFilesInput) localFilesInput.value = "";
    updateGoogleDriveButton();
    updateModeBanner();
    if (shouldRevokeGoogleAccess) {
      try {
        await googleDriveSource.revoke();
        driveObservation = "disconnected";
        renderExperimentalSources();
        setDriveConnectionStatus("Fichiers retirés de la mémoire locale et autorisation Google révoquée.", "success");
      } catch (error) {
        driveObservation = "error";
        renderExperimentalSources();
        setDriveConnectionStatus(`Fichiers retirés localement, mais révocation Google non confirmée : ${error.message}`, "error");
      }
    } else {
      setDriveConnectionStatus("Fichiers retirés de la mémoire locale. Aucun jeton Google n'était actif.", "success");
    }
    updateDriveConnectionActions();
  } catch (error) {
    const reason = error instanceof Error ? error.message : "Erreur non détaillée";
    setFileStatus(`La suppression des fichiers a échoué : ${reason}`, "error");
  } finally {
    removingSessionFiles = false;
    updateOneDriveActions();
    updateDropboxActions();
  }
}

if (clearFilesButton) {
  clearFilesButton.addEventListener("click", clearSessionFiles);
}
if (disconnectGoogleDriveButton) {
  disconnectGoogleDriveButton.addEventListener("click", async () => {
    if (removingSessionFiles || driveSelectionSettled) {
      setDriveConnectionStatus("Une sélection ou une suppression est déjà en cours.", "error");
      return;
    }
    disconnectGoogleDriveButton.disabled = true;
    let finishRevocation;
    driveSelectionSettled = new Promise((resolve) => { finishRevocation = resolve; });
    try {
      await googleDriveSource.revoke();
      driveObservation = "disconnected";
      setDriveConnectionStatus("Autorisation Google révoquée. Les copies enregistrées dans Famili-IA sont conservées.", "success");
    } catch (error) {
      driveObservation = "error";
      setDriveConnectionStatus(`Révocation Google non confirmée : ${error.message}`, "error");
    } finally {
      driveSelectionSettled = null;
      finishRevocation();
      disconnectGoogleDriveButton.disabled = false;
      renderExperimentalSources();
      updateDriveConnectionActions();
    }
  });
}

document.querySelector("#close-dialog").addEventListener("click", () => sourceDialog.close());
sourceDialog.addEventListener("click", (event) => {
  if (event.target === sourceDialog) sourceDialog.close();
});

const views = [...document.querySelectorAll("[data-view]")];
const navigationButtons = [...document.querySelectorAll("[data-nav]")];
const mobileLayout = window.matchMedia('(max-width: 1024px)');
const filterSheet = document.querySelector('#search-filter-sheet');
const filterPanel = document.querySelector('#search-filters-panel');
const filterRail = document.querySelector('#search-filter-rail');
const filterControls = [...filterPanel.querySelectorAll('select, input')];
let openingFilterValues = [];
function dismissSearchFilters() {
  filterControls.forEach((control, index) => {
    if (control.type === 'radio') control.checked = openingFilterValues[index];
    else control.value = openingFilterValues[index];
  });
  filterSheet.close();
}
document.querySelector('#open-search-filters').addEventListener('click', () => {
  openingFilterValues = filterControls.map(control => control.type === 'radio' ? control.checked : control.value);
  filterSheet.showModal();
});
document.querySelector('#close-search-filters').addEventListener('click', dismissSearchFilters);
filterSheet.addEventListener('cancel', event => { event.preventDefault(); dismissSearchFilters(); });
filterSheet.addEventListener('click', event => { if (event.target === filterSheet) dismissSearchFilters(); });
filterPanel.addEventListener('change', () => {
  if (mobileLayout.matches || !experimentalIndexForm.checkValidity()) return;
  abortSearchQwenRequest();
  clearLocalQwenSearchResponse();
  experimentalQuery = experimentalIndexQuery.value;
  refreshExperimentalIndex();
});
const desktopQueryHint = experimentalIndexQuery.placeholder;
function arrangeSearchTools() {
  const mobile = mobileLayout.matches;
  experimentalIndexQuery.placeholder = mobile ? 'Nom, date, référence…' : desktopQueryHint;
  if (filterSheet.open) dismissSearchFilters();
  (mobile ? filterSheet : filterRail).append(filterPanel);
}
arrangeSearchTools();
mobileLayout.addEventListener('change', arrangeSearchTools);
const moreAlertFilters = document.querySelector('#more-alert-filters');
function showExtraAlertFilters(open) {
  moreAlertFilters.setAttribute('aria-expanded', String(open));
  document.querySelector('#extra-alert-filters').hidden = !open;
}
moreAlertFilters.addEventListener('click', () => {
  showExtraAlertFilters(moreAlertFilters.getAttribute('aria-expanded') !== 'true');
});
const pageTitles = {
  accueil: "Accueil",
  recherche: "Recherche",
  maison: "Foyer",
  famille: "Famille",
  alertes: "Rappels",
  detail: "Détail équipement",
  assistant: "Assistant IA",
  importer: "Importer",
  profil: "Paramètres",
  "vos-donnees": "Vos données",
  plus: "Paramètres"
};
let toastTimeout;
// Initialiser activeView dès le départ en parsant le hash
let importReturnContext = null;
let settingsReturnContext = null;
let settingsSection = null;
let familyScreen = 'home';
let familyMemberId = null;
let faceMounted = null;
const FACE_BUILD = import.meta.env.MODE === "face-test" || import.meta.env.VITE_FACE_MEMORY === "1";
const SETTINGS_SECTIONS = Object.freeze({
  profile: 'Profil et famille',
  memory: 'Mémoire familiale',
  assistant: 'Assistant et IA locale',
  identification: 'Identification des membres de la famille',
  subscription: 'Abonnement',
  data: 'Données et confidentialité',
  experimental: 'Expérimental'
});
// Anciennes entrées de Paramètres (Cet appareil, Offres) : conservées comme alias de route.
const SETTINGS_SECTION_ALIASES = Object.freeze({ device: 'assistant', offers: 'subscription' });

function resolveSettingsSection(value) {
  const key = SETTINGS_SECTION_ALIASES[value] ?? value;
  return typeof key === 'string' && Object.hasOwn(SETTINGS_SECTIONS, key) ? key : null;
}
let activeView = (() => {
  const hash = window.location.hash.substring(1);
  if (!hash || hash === '' || hash === '#') return 'accueil';
  // Extraire la vue depuis le format #/view ou #view?params
  const viewMatch = hash.match(/^\/?([^?/]+)/);
  const view = viewMatch ? viewMatch[1] : 'accueil';
  return view === 'profil' ? 'plus' : view;
})();

/**
 * Section mobile de rattachement pour les vues qui ne sont pas des destinations principales.
 */
const NAV_SECTION_OF = {
  detail: "maison"
};

/**
 * Parses the URL hash into a view and parameters.
 * Supports formats:
 *   #/view
 *   #/view?param=value&param2=value2
 *   #view (legacy format for backward compatibility)
 * @returns {{view: string, params: Object}} An object with the view name and parameters
 */
function parseHash() {
  const hash = window.location.hash.substring(1); // Remove leading '#'
  if (!hash) return { view: 'accueil', params: {} };

  const [path, queryString = ""] = hash.split('?');
  const [view, ...segments] = path.replace(/^\/+/, '').split('/');
  const params = Object.fromEntries(new URLSearchParams(queryString));
  if (view === 'famille') {
    const { screen, id } = parseFamilyRoute(segments);
    if (screen !== 'home') Object.assign(params, { screen }, id === undefined ? {} : { id });
  }
  return { view, params };
}

/**
 * Initializes a view based on the provided parameters.
 * This is called after the view is displayed.
 * @param {string} viewName - The name of the view being shown
 * @param {Object} params - The parameters parsed from the URL
 */
function initializeViewWithParams(viewName, params) {
  // Gestion globale de l'ouverture d'un document via son ID (ex: ?docId=piscine-facture)
  if (params && params.docId) {
    const docId = params.docId;
    const doc = [...documents, ...uploadedDocuments].find(d => d.id === docId);
    if (doc) {
      // Petit délai pour laisser la vue s'afficher proprement avant d'ouvrir la modale
      setTimeout(() => openDocumentPreview(doc), 150);
    }
  }

  switch (viewName) {
    case 'detail':
      initEquipmentDetailView(params.id);
      break;

    case 'recherche':
      if (searchMode === 'photos') renderPhotoFilterChips();
      const searchQuery = params.q;
      if (searchQuery !== undefined) {
        input.value = searchQuery;
        if (searchQuery.trim()) form.requestSubmit();
        else refreshExperimentalIndex();
      } else {
        input.focus({ preventScroll: true });
        experimentalQuery = input.value;
        refreshExperimentalIndex();
      }
      break;

    case 'famille':
      initFamilyView();
      renderFamilyScreen(params);
      break;

    case 'profil':
      renderPlusView({ section: 'profile' });
      break;

    case 'importer':
      updateGoogleDriveButton();
      updateOneDriveActions();
      updateDropboxActions();
      break;

    case 'assistant':
      refreshAssistantContext();
      if (import.meta.env.MODE !== "semantic-test") void refreshLocalQwenAvailability();
      break;

    case 'alertes':
      initAlertsView(params);
      break;

    case 'maison':
      initHouseView(params);
      break;

    case 'accueil':
      renderAccueilDashboard();
      break;

    case 'vos-donnees':
      // Extraire les paramètres de filtrage depuis le hash (ex: ?type=document&category=Facture)
      const hashFilters = params;
      initDataView(hashFilters);
      break;

    case 'plus':
      renderPlusView(params);
      break;

    default:
      break;
  }
}

/** Affiche la page racine de Paramètres ou l'écran d'une rubrique ; les identifiants des contrôles ne changent pas. */
function renderSettingsSection(section) {
  settingsSection = section;
  const title = section ? SETTINGS_SECTIONS[section] : 'Paramètres';
  document.querySelector('#settings-root').hidden = section !== null;
  document.querySelectorAll('[data-settings-screen]').forEach(screen => {
    screen.hidden = screen.dataset.settingsScreen !== section;
  });
  document.querySelector('#settings-back').hidden = section === null;
  document.querySelector('#plus-title').textContent = title;
  document.querySelector('#plus-eyebrow').textContent = section ? 'Paramètres' : 'Application';
  document.title = `${title} | Famili-IA`;
  if (['assistant', 'identification', 'experimental'].includes(section)) renderDeviceCapabilities();
  if (section === 'identification') void probeFaceVault();
  if (section === 'subscription') renderSubscriptionPanel();
}

/** Met à jour le nombre de rappels à traiter dans les accès de navigation. */
function renderPlusView(params = {}) {
  initDataManagement();
  const user = getCurrentUser();
  const profileDescription = document.querySelector('#settings-profile-description');
  if (profileDescription) {
    profileDescription.textContent = user.name && user.name !== 'Mon espace'
      ? `${user.name} · identité et cercle local` : 'Identité et cercle familial';
  }
  initProfileView();
  renderSettingsSection(resolveSettingsSection(params.section));
  const alertCount = getAlerts()
    .filter(a => !a.status || a.status === "active")
    .map(a => ({ ...a, type: calculateAlertType(a.dueDate, a.type, a.documentType) }))
    .filter(a => a.type === 'red' || a.type === 'amber').length;
  document.querySelectorAll('[data-count-el]').forEach(badge => {
    const count = badge.dataset.countEl === 'alertes' ? alertCount : 0;
    if (count > 0) {
      badge.hidden = false;
      badge.textContent = count > 99 ? '99+' : String(count);
    } else {
      badge.hidden = true;
    }
  });
}

function showView(name, { addHistory = true, params = {} } = {}) {
  stopSearchDictation();
  if (name === 'profil') {
    name = 'plus';
    params = { ...params, section: 'profile' };
  }
  console.log("showView called for:", name);
  if (!Object.hasOwn(pageTitles, name)) return;
  if (name === 'plus' && activeView !== 'plus') {
    settingsReturnContext = {
      view: activeView,
      params: parseHash().params,
      focus: document.activeElement
    };
  } else if (name !== 'plus' && activeView === 'plus') {
    settingsReturnContext = null;
  }
  if (name !== "assistant") abortAssistantQwenRequest();
  if (name !== "recherche") abortSearchQwenRequest();
  suspendPhotoThumbnailRendering();

  // Gestion spéciale : Si un document est demandé, l'ouvrir dans le sourceDialog
  if (params.docId) {
    const document = [...documents, ...uploadedDocuments].find(d => d.id === params.docId);
    if (document) {
      // Construire un événement ou appeler la logique d'ouverture directement
      // On ouvre le dialog source avec ce document
      openDocumentPreview(document);
      // Si on voulait aussi naviguer vers la vue recherche, on pourrait le faire ici
      // mais pour l'instant on se concentre sur l'ouverture du document
      return; // Arrêter le chargement normal de la vue
    }
  }

  // Build the new URL hash (Famille porte son écran dans le chemin, jamais dans la requête)
  let hash = name === 'famille' ? buildFamilyPath(params) : `#/${name}`;
  const queryParams = name === 'famille'
    ? Object.fromEntries(Object.entries(params ?? {}).filter(([key]) => key !== 'screen' && key !== 'id'))
    : params;
  if (queryParams && Object.keys(queryParams).length > 0) {
    const queryString = Object.keys(queryParams)
      .map(key => `${encodeURIComponent(key)}=${encodeURIComponent(queryParams[key])}`)
      .join('&');
    hash += `?${queryString}`;
  }

  // Only update history if the URL is actually changing
  if (addHistory && window.location.hash !== hash) {
    window.history.pushState({ view: name, params }, "", hash);
  } else if (!addHistory) {
    window.history.replaceState({ view: name, params }, "", hash);
  }

  activeView = name;
  if (name !== "importer") {
    importReturnContext = null;
    document.querySelector("#return-from-import span").textContent = 'Accueil';
  }
  document.body.classList.toggle('ui-theme', ['accueil', 'recherche', 'alertes', 'vos-donnees', 'maison', 'detail', 'famille', 'assistant', 'importer', 'plus'].includes(name));
  document.body.classList.toggle('ui-warm', ['accueil', 'recherche', 'maison', 'detail', 'importer', 'alertes', 'famille', 'vos-donnees', 'plus', 'assistant'].includes(name));
  if (name !== 'alertes') document.querySelector('#alert-preferences-dialog')?.close();

  views.forEach((view) => {
    view.removeAttribute('hidden');
    if (view.dataset.view !== name) {
      view.setAttribute('hidden', 'true');
    }
  });
  resumePhotoThumbnailRendering();
  manageOnboardingWizardVisibility();

  navigationButtons.forEach((button) => {
    const isActive = button.dataset.nav === name;
    button.classList.toggle("is-active", isActive);
    if (isActive) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });

  // Update bottom nav active state (section de la vue : les sous-vues renvoient vers leur item d'origine)
  const bottomNavSection = name in NAV_SECTION_OF ? NAV_SECTION_OF[name] : name;
  document.querySelectorAll(".bottom-nav .nav-item").forEach((button) => {
    const isActive = button.dataset.nav === bottomNavSection;
    button.classList.toggle("is-active", isActive);
    if (isActive) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
  document.querySelector('#open-app-settings')?.setAttribute('aria-pressed', String(name === 'plus'));

  document.title = `${pageTitles[name]} | Famili-IA`;
  const mainContent = document.querySelector('.main-content');
  const scrollBehavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  if (mainContent) {
    mainContent.scrollTo({ top: 0, behavior: scrollBehavior });
  } else {
    window.scrollTo({ top: 0, behavior: scrollBehavior });
  }

  initializeViewWithParams(name, params);
  if (name === 'plus' && resolveSettingsSection(params.section)) {
    document.querySelector('#plus-title')?.focus({ preventScroll: true });
  }

  // Mettre à jour la visibilité des boutons de gestion de fichiers
  updateClearFilesButtonsVisibility();
}

window.addEventListener("popstate", (event) => {
  // If state is available from pushState/replaceState, use it
  if (event.state && event.state.view) {
    showView(event.state.view, {
      addHistory: false,
      params: event.state.params || {}
    });
  } else {
    // Fallback to parsing the hash (for backward compatibility)
    // This handles cases where hash-based navigation is used without pushState
    const { view, params } = parseHash();
    showView(view, { addHistory: false, params });
  }
});

// Confirmation aux couleurs d'Aurore (remplace confirm()/window.confirm()). Renvoie true seulement si l'utilisateur confirme ;
// Échap ou Annuler renvoient false. Les contenus variables (preuve, noms) sont insérés en texte, jamais en HTML.
function askConfirmation({ eyebrow, title, paragraphs = [], quoteLabel = "", quote = "", notes = [], confirmLabel, cancelLabel = "Annuler", destructive = false }) {
  return new Promise(resolve => {
    const id = `confirm-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const create = (tag, className, text) => {
      const element = document.createElement(tag);
      if (className) element.className = className;
      if (text !== undefined) element.textContent = text;
      return element;
    };
    const dialog = create("dialog", "ui-dialog confirm-dialog");
    dialog.setAttribute("aria-labelledby", `${id}-title`);
    dialog.setAttribute("aria-describedby", `${id}-text`);

    const heading = create("h2", "", title);
    heading.id = `${id}-title`;
    const titleBlock = create("div");
    titleBlock.append(...(eyebrow ? [create("p", "eyebrow", eyebrow)] : []), heading);
    const closeButton = create("button", "ui-dialog__close", "×");
    closeButton.type = "button";
    closeButton.setAttribute("aria-label", "Fermer");
    const header = create("div", "ui-dialog__header");
    header.append(titleBlock, closeButton);

    const body = create("div");
    body.id = `${id}-text`;
    body.append(...paragraphs.map(text => create("p", "", text)));
    if (quote) body.append(create("p", "dialog-meta", quoteLabel), create("blockquote", "dialog-content", quote));
    body.append(...notes.map(text => create("p", "dialog-notice", text)));

    const cancelButton = create("button", "ui-button ui-button--secondary", cancelLabel);
    cancelButton.type = "button";
    const confirmButton = create("button", `ui-button ui-button--${destructive ? "danger" : "primary"}`, confirmLabel);
    confirmButton.type = "button";
    const actions = create("div", "purge-actions");
    actions.append(cancelButton, confirmButton);

    dialog.append(header, body, actions);
    document.body.append(dialog);
    closeButton.addEventListener("click", () => dialog.close("cancel"));
    cancelButton.addEventListener("click", () => dialog.close("cancel"));
    confirmButton.addEventListener("click", () => dialog.close("confirm"));
    dialog.addEventListener("close", () => {
      dialog.remove();
      resolve(dialog.returnValue === "confirm");
    }, { once: true });
    dialog.showModal();
    (destructive ? cancelButton : confirmButton).focus();
  });
}

function showDemoNotice(message = "Cette fonction est illustrée par des données fictives ; aucun compte réel n'est connecté.") {
  let toastEl = document.querySelector("#toast-message");
  if (!toastEl) {
    toastEl = document.createElement("div");
    toastEl.id = "toast-message";
    toastEl.style.position = "fixed";
    toastEl.style.bottom = "24px";
    toastEl.style.left = "50%";
    toastEl.style.transform = "translateX(-50%)";
    toastEl.style.backgroundColor = "var(--color-text, #0f172a)";
    toastEl.style.color = "white";
    toastEl.style.padding = "10px 18px";
    toastEl.style.borderRadius = "8px";
    toastEl.style.boxShadow = "0 4px 12px rgba(0,0,0,0.15)";
    toastEl.style.fontSize = "0.9rem";
    toastEl.style.fontWeight = "500";
    toastEl.style.zIndex = "9999";
    toastEl.style.transition = "opacity 0.2s ease-in-out";
    document.body.appendChild(toastEl);
  }
  toastEl.textContent = message;
  toastEl.hidden = false;
  toastEl.style.opacity = "1";
  window.clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => {
    toastEl.hidden = true;
  }, 3500);
}

navigationButtons.forEach((button) => {
  button.addEventListener("click", () => showView(button.dataset.nav));
});

// Événements globaux avec délégation
document.addEventListener('click', (event) => {
  // Gestion actions démo
  if (event.target.closest('[data-demo-action]')) {
    showDemoNotice();
  }
});

// Bottom navigation (mobile) - switches views
document.querySelectorAll(".bottom-nav .nav-item").forEach((button) => {
  button.addEventListener("click", () => {
    console.log("Clicked nav:", button.dataset.nav);
    const nav = button.dataset.nav;
    showView(nav);
  });
});

installMobileViewSwipe({
  root: document.querySelector(".main-content"),
  isEnabled: () => Capacitor.isNativePlatform() &&
    ["android", "ios"].includes(Capacitor.getPlatform()) &&
    isSmartphoneScreen(window.screen),
  getCurrentView: () => activeView,
  navigate: view => showView(view)
});

document.querySelector('#open-app-settings').addEventListener('click', () => {
  if (activeView !== 'plus') {
    showView('plus');
    return;
  }
  const context = settingsReturnContext || { view: 'accueil', params: {} };
  settingsReturnContext = null;
  showView(context.view, { addHistory: false, params: context.params });
  if (context.focus?.isConnected && !context.focus.closest('[hidden]')) context.focus.focus();
});

// DÉLÉGATION D'ÉVÉNEMENTS pour data-open-view
document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-open-view]');
  if (button) {
    console.log("Clicked data-open-view:", button.dataset.openView);
    if (button instanceof HTMLAnchorElement) event.preventDefault();

    // Extraction eventuelle de paramètres dans l'attribut (ex: "recherche?docId=xxx")
    const viewData = button.dataset.openView || '';
    const viewName = viewData.split('?')[0]; // Partie avant le '?'
    const paramsString = viewData.split('?')[1] || ''; // Partie après le '?'
    const params = {};

    // Parsing simple des paramètres key=value
    if (paramsString) {
      paramsString.split('&').forEach(pair => {
        const [key, value] = pair.split('=');
        if (key) params[key] = value ? decodeURIComponent(value) : '';
      });
    }

    showView(viewName, { addHistory: true, params });
  }
});


// Gestion des nouvelles vues
document.querySelectorAll("[data-nav~='detail']").forEach((button) => {
  button.addEventListener("click", (event) => {
    event.preventDefault();
    const eqId = button.dataset.equipment;
    if (eqId) {
      showView("detail", { params: { id: eqId } });
    }
  });
});

document.querySelectorAll("[data-nav~='assistant']").forEach((button) => {
  button.addEventListener("click", () => {
    showView("assistant");
  });
});

document.querySelectorAll("[data-nav~='importer']").forEach((button) => {
  button.addEventListener("click", () => {
    showView("importer");
  });
});

document.querySelectorAll("[data-nav~='profil']").forEach((button) => {
  button.addEventListener("click", () => {
    showView("profil");
  });
});

/**
 * Handle profile updates
 */
function initProfileHandlers() {
  const profileForm = document.querySelector("#profile-form");
  if (!profileForm) return;
  document.querySelector('#profile-add-member').addEventListener('click', () => openMemberForm());

  profileForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const newName = document.querySelector("#edit-name").value.trim();
    const statusTargets = [document.querySelector("#profile-save-status"), document.querySelector("#memory-save-status")];
    const status = { set textContent(value) { statusTargets.forEach(target => { if (target) target.textContent = value; }); } };
    status.textContent = '';
    if (!newName) {
      status.textContent = "Saisissez un nom d'affichage.";
      document.querySelector("#edit-name").focus();
      return;
    }
    const user = getCurrentUser();
    const changes = {
      name: newName,
      avatar: !user.avatar || user.avatar === getNameInitial(user.name || '')
        ? getNameInitial(newName) : user.avatar,
      address: document.querySelector("#edit-profile-address").value.trim(),
      postalCode: document.querySelector("#edit-profile-postal").value.trim(),
      city: document.querySelector("#edit-profile-city").value.trim(),
      photoLocationConsent: document.querySelector("#consent-photo-gps").checked
    };
    const saveButtons = [document.querySelector('#save-profile'), document.querySelector('#save-memory-settings')];
    const saveButton = { set disabled(value) { saveButtons.forEach(button => { if (button) button.disabled = value; }); } };
    saveButton.disabled = true;
    try {
      await updateUserProfile(changes);
      synchronizeStoredPhotoDocuments();
      refreshExperimentalIndex();
      initProfileView();
      status.textContent = "Préférences enregistrées.";
      showDemoNotice(`Profil mis à jour : ${newName}`);
    } catch (error) {
      console.error("Impossible d'enregistrer le profil :", error);
      synchronizeStoredPhotoDocuments();
      refreshExperimentalIndex();
      document.querySelector("#consent-photo-gps").checked = getCurrentUser().privacy?.photoLocationConsent === true;
      status.textContent = "Les préférences n'ont pas pu être enregistrées. Réessayez. Le choix GPS affiché reflète l'état conservé ; les coordonnées déjà effacées ne sont pas restaurées.";
      showDemoNotice("Impossible d'enregistrer le profil.");
    } finally {
      saveButton.disabled = false;
    }
  });

}

function initProfileView() {
  const user = getCurrentUser();
  document.querySelector('#profile-save-status').textContent = '';
  document.querySelector('#memory-save-status').textContent = '';
  document.querySelector('#profile-avatar').textContent = user.avatar || getNameInitial(user.name || '');
  document.querySelector('#profile-name').textContent = user.name || '';
  document.querySelector('#edit-name').value = user.name || '';
  document.querySelector('#edit-profile-address').value = user.address || '';
  document.querySelector('#edit-profile-postal').value = user.postalCode || '';
  document.querySelector('#edit-profile-city').value = user.city || '';
  document.querySelector('#consent-photo-gps').checked = user.privacy?.photoLocationConsent === true;
  renderProfileCircle();
}

document.querySelectorAll('[data-settings-open]').forEach(button => {
  button.addEventListener('click', () => showView('plus', { params: { section: button.dataset.settingsOpen } }));
});
document.querySelector('#settings-back')?.addEventListener('click', () => {
  const section = settingsSection;
  showView('plus');
  if (section) document.querySelector(`#settings-root [data-settings-open="${section}"]`)?.focus();
});
// D-UX-8 : les réglages détaillés des alertes restent dans Rappels ; Paramètres n'en est que l'accès.
document.querySelector('#settings-open-notifications')?.addEventListener('click', () => {
  showView('alertes');
  document.querySelector('#open-alert-preferences')?.click();
});

function renderProfileCircle() {
  const members = getFamilyMembers();
  document.querySelector('#profile-circle-count').textContent = `${members.length} fiche${members.length > 1 ? 's' : ''}`;
  const list = document.querySelector('#profile-circle');
  list.replaceChildren();
  for (const member of members) {
    const item = document.createElement('li');
    const own = member.id === getCurrentUser().id;
    const row = document.createElement(own ? 'div' : 'button');
    row.className = 'row mrow';
    const avatar = addTextElement(row, 'span', 'avs', '');
    avatar.setAttribute('aria-hidden', 'true');
    const initial = document.createElement('i');
    renderMemberAvatarContent(initial, member);
    avatar.append(initial);
    addTextElement(row, 'b', '', member.name);
    if (own) {
      addTextElement(row, 'small', '', 'Vous');
    } else {
      row.type = 'button';
      row.setAttribute('aria-label', `Modifier ${member.name}`);
      row.setAttribute('aria-haspopup', 'dialog');
      row.dataset.editProfileMember = member.id;
      row.append(auroreIcon('go'));
      row.addEventListener('click', () => openMemberForm(member));
    }
    item.append(row);
    list.append(item);
  }
}

document.querySelectorAll("[data-nav~='vos-donnees']").forEach((button) => {
  button.addEventListener("click", () => {
    showView("vos-donnees");
    initDataView();
  });
});

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

function getEquipmentIcon(category) {
  const svgFallbacks = {
    'pompe': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
    'piscine': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z"/><path d="M12 6c-3.31 0-6 2.69-6 6s2.69 6 6 6 6-2.69 6-6-2.69-6-6-6z"/></svg>`,
    'imprimante': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>`,
    'assurance': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
    'tout': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="21" x2="9" y2="9"/></svg>`
  };

  return svgFallbacks[category] || `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="21" x2="9" y2="9"/></svg>`;
}

function getEquipmentIllustration(category) {
  const illustrations = {
    pompe: new URL('./assets/pompe/pompe-photo.jpg', import.meta.url).href,
    piscine: new URL('./assets/piscine/piscine-photo.jpg', import.meta.url).href,
    pergola: new URL('./assets/pergola/pergola-photo.jpg', import.meta.url).href,
    volets: new URL('./assets/store/store-photo.jpg', import.meta.url).href,
    chauffage: new URL('./assets/chaudiere/chaudiere-photo.jpg', import.meta.url).href
  };
  return Object.hasOwn(illustrations, category) ? illustrations[category] : null;
}

function getEquipmentCover(equipment) {
  let photo = null;
  let error = '';
  try {
    if (equipment.coverPhoto) photo = validateCoverPhoto(equipment.coverPhoto);
  } catch (cause) {
    console.error("Photo personnelle d'équipement invalide :", cause);
    error = 'Votre photo ne peut pas être affichée. Le visuel par défaut est utilisé.';
  }
  const illustration = getEquipmentIllustration(equipment.category);
  const source = photo?.dataUrl || illustration;
  const visual = source
    ? `<img src="${escapeHtml(source)}" alt="" loading="lazy" decoding="async" data-equipment-cover="${escapeHtml(equipment.id)}" data-personal-photo="${Boolean(photo)}" style="object-position: ${photo?.positionX ?? 50}% ${photo?.positionY ?? 50}%">`
    : getEquipmentIcon(equipment.category);
  return {
    photo, illustration, visual, error,
    origin: photo ? 'Photo personnelle · cet appareil' : illustration ? 'Illustration IA' : 'Repère de catégorie'
  };
}

function bindEquipmentPhotoErrors(root) {
  root.querySelectorAll('img[data-equipment-cover]').forEach(image => {
    image.addEventListener('error', () => {
      const equipment = getEquipmentDetail(image.dataset.equipmentCover);
      if (!equipment) return;
      const scope = image.closest('.eqrow, .equipment-cover');
      const personal = image.dataset.personalPhoto === 'true';
      const illustration = getEquipmentIllustration(equipment.category);
      console.error(personal ? "Photo personnelle d'équipement illisible." : "Illustration d'équipement indisponible.");
      const fallbackImage = personal && illustration;
      if (fallbackImage) {
        image.dataset.personalPhoto = 'false';
        image.style.objectPosition = '50% 50%';
        image.src = illustration;
      } else image.outerHTML = getEquipmentIcon(equipment.category);
      scope.querySelector('.equipment-photo-origin').textContent = fallbackImage ? 'Illustration IA' : 'Repère de catégorie';
      const notice = scope.querySelector('.equipment-photo-error');
      notice.hidden = false;
      notice.textContent = personal
        ? 'Votre photo est illisible. Le visuel par défaut est utilisé ; vous pouvez remplacer ou retirer votre photo.'
        : "L'illustration est indisponible. Le repère de catégorie est utilisé.";
    });
  });
}

/**
 * Render equipment list based on category filter
 */
function renderEquipmentList(category = 'tout') {
  const equipmentList = document.querySelector('#equipment-list');
  const equipmentEmpty = document.querySelector('#equipment-empty');
  if (!equipmentList || !equipmentEmpty) return;

  const equipment = getEquipmentByCategory(category);
  document.querySelectorAll('[data-house-category]').forEach(tab => {
    const selected = tab.dataset.houseCategory === category;
    tab.classList.toggle('is-selected', selected);
    tab.setAttribute('aria-pressed', String(selected));
  });
  document.querySelector('#equipment-list-status').textContent =
    `${equipment.length} équipement${equipment.length > 1 ? 's' : ''}`;

  if (equipment.length === 0) {
    const hasEquipment = getEquipmentByCategory().length > 0;
    equipmentList.innerHTML = '';
    document.querySelector('#equipment-empty-title').textContent = hasEquipment ? 'Aucun équipement dans cette catégorie' : 'Votre carnet est vide';
    document.querySelector('#equipment-empty-description').textContent = hasEquipment ? 'Vos autres équipements vous attendent dans le carnet.' : 'Utilisez le bouton + pour ajouter votre premier équipement.';
    document.querySelector('#show-all-equipment').hidden = !hasEquipment;
    equipmentEmpty.hidden = false;
    return;
  }

  equipmentList.innerHTML = equipment.map(eq => {
    const cover = getEquipmentCover(eq);
    const documentCount = new Set(eq.docs || []).size;
    return `
      <button class="row eqrow" type="button" data-equipment="${escapeHtml(eq.id)}" data-open-view="detail?id=${escapeHtml(encodeURIComponent(eq.id))}">
        <span class="ic mint" aria-hidden="true">${cover.visual}</span>
        <span class="house-row-copy"><b>${escapeHtml(eq.name)}</b><small><span class="badge">${escapeHtml(eq.category)}</span> Statut saisi : ${escapeHtml(eq.status || 'non renseigné')}</small><small>${documentCount} document${documentCount > 1 ? 's' : ''} associé${documentCount > 1 ? 's' : ''} · <span class="equipment-photo-origin">${cover.origin}</span></small><small class="equipment-photo-error" ${cover.error ? '' : 'hidden'}>${cover.error}</small></span>
        <svg class="i" aria-hidden="true"><use href="${auroreIcons}#i-go"/></svg>
      </button>
    `;
  }).join('');

  equipmentEmpty.hidden = true;
  bindEquipmentPhotoErrors(equipmentList);
}

/**
 * Initialize category tab filtering
 */
function initCategoryTabs() {
  const tabs = document.querySelectorAll('[data-house-category]');
  tabs.forEach(tab => {
    tab.onclick = () => {
      const category = tab.dataset.houseCategory;
      renderEquipmentList(category);
      const hash = `#/maison?filter=${encodeURIComponent(category)}`;
      if (window.location.hash !== hash) {
        window.history.pushState({ view: 'maison', params: { filter: category } }, "", hash);
      }
    };
  });
}

document.querySelectorAll('[data-replay-demo]').forEach(button => button.addEventListener('click', () => startOnboardingReplay('demo')));
document.querySelectorAll('[data-replay-onboarding]').forEach(button => button.addEventListener('click', () => startOnboardingReplay()));

// The house category filtering is now handled by initCategoryTabs() and renderEquipmentList()
// This duplicate event listener is removed to avoid conflicts

document.querySelector("#mark-alerts-read").addEventListener("click", (event) => {
  document.querySelectorAll("[data-alert-card]").forEach((card) => {
    card.classList.add("is-read");
    const readButton = card.querySelector('[data-toggle-alert-read]');
    readButton.setAttribute('aria-pressed', 'true');
    readButton.textContent = "Marquer comme non lue";
  });
  event.currentTarget.textContent = "Toutes les alertes sont lues";
  event.currentTarget.disabled = true;
});


/**
 * Initialization - Render Accueil dashboard with state data
 */
// Accueil : bande « Souvenirs récents » (photos locales les plus récemment importées) et carte « photos à confirmer ».
function renderHomeMemories(inventory) {
  const section = document.querySelector('#home-memories');
  const list = document.querySelector('#home-memories-list');
  if (!section || !list) return;
  const photos = inventory.filter(isPhotoDocument)
    .filter(photo => typeof photo.id === 'string' && photo.id && getInventorySource(photo) !== 'demo')
    .sort((first, second) => (Date.parse(second.importedAt || '') || 0) - (Date.parse(first.importedAt || '') || 0))
    .slice(0, 6);
  section.hidden = photos.length === 0;
  list.replaceChildren(...photos.map(photo => {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'ui-thumb';
    const name = photo.name || photo.originalName || 'Photo';
    button.setAttribute('aria-label', `Ouvrir la photo ${name}`);
    const source = getPhotoThumbnailDataUrl(photo.photoThumbnail);
    if (source) {
      const image = document.createElement('img');
      image.src = source;
      image.alt = '';
      image.loading = 'lazy';
      button.append(image);
    } else {
      const placeholder = document.createElement('span');
      placeholder.className = 'ui-thumb__placeholder';
      button.append(placeholder);
    }
    button.addEventListener('click', () => openPhotoDetailsDialog(photo));
    item.append(button);
    return item;
  }));
}

document.querySelector('#home-memories-all')?.addEventListener('click', () => {
  showView('recherche');
  setSearchMode('photos');
});
document.querySelector('#home-nudge')?.addEventListener('click', () => {
  showView('famille', { params: { screen: 'a-confirmer' } });
});

// Carte « N photos à confirmer » : build d'évaluation seulement, jamais sans proposition en attente.
function refreshHomeFace() {
  const nudge = document.querySelector('#home-nudge');
  if (!nudge) return;
  nudge.hidden = true;
  const session = faceMounted?.session;
  if (!session) return;
  void Promise.resolve(session.getReviewGroups()).then(groups => {
    const count = groups.reduce((sum, group) => sum + group.items.length, 0);
    nudge.hidden = count === 0;
    document.querySelector('#home-nudge-title').textContent = formatCount(count, 'photo à confirmer', 'photos à confirmer');
  }).catch(() => {});
}

// Paramètres › Identification : réglage automatique et suppression totale (build d'évaluation seulement).
function wireIdentificationSettings(mounted) {
  const panel = document.querySelector('[data-face-settings]');
  if (!panel || !mounted) return;
  panel.hidden = false;
  const toggle = document.querySelector('#settings-face-automatic');
  toggle.checked = mounted.isAutomatic();
  toggle.addEventListener('change', () => mounted.setAutomatic(toggle.checked));
  document.querySelector('#settings-face-purge').addEventListener('click', async () => {
    const result = await mounted.purgeAll();
    if (result) {
      showDemoNotice('Références et identifications supprimées.');
      refreshFamilyOrganiser();
      if (familyScreen === 'membre' && familyMemberId) void renderFamilyMemberScreen(familyMemberId);
    }
  });
}

function renderAccueilDashboard() {
  const user = getCurrentUser();
  const alerts = getAlerts().filter(alert => !alert.status || alert.status === 'active');
  const next = alerts.map(alert => ({ alert, date: normalizeAlertDate(alert.dueDate) }))
    .filter(({ alert, date }) => date && getDaysUntilDate(date, new Date()) >= 0
      && !(getDaysUntilDate(alert.snoozedUntil, new Date()) > 0))
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  const featured = document.querySelector('#home-featured-reminder');
  featured.querySelector('[data-home-label]').textContent = next ? 'Prochaine échéance' : 'Mes rappels';
  featured.querySelector('[data-home-title]').textContent = next ? next.alert.title || 'Rappel enregistré' : 'Aucune échéance à venir';
  featured.querySelector('[data-home-summary]').textContent = next
    ? `${new Date(`${next.date}T00:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })} · ${next.alert.source === 'document' ? '' : documents.some(doc => doc.id === next.alert.docId) ? 'Exemple fictif · ' : 'Source non renseignée · '}Voir les rappels →`
    : 'Consulter mes rappels enregistrés →';
  const inventory = mergeInventoryDocuments(uploadedDocuments.length === 0 ? documents : [], uploadedDocuments);

  const hasPersonalName = Boolean(user.name && user.name !== 'Mon espace');
  const todayLabel = new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long'
  }).format(new Date());
  document.querySelector('#dashboard-date').textContent = `${todayLabel.charAt(0).toLocaleUpperCase('fr-FR')}${todayLabel.slice(1)}`;
  document.querySelector('#dashboard-user-name').textContent = hasPersonalName ? user.name : '';
  document.querySelector('#home-set-name').hidden = hasPersonalName;


  const recentDocuments = [...inventory]
    .filter(file => typeof file.id === 'string' && file.id.length > 0)
    .sort((first, second) => {
      const firstDate = Date.parse(first.importedAt || '');
      const secondDate = Date.parse(second.importedAt || '');
      const firstHasDate = Number.isFinite(firstDate);
      const secondHasDate = Number.isFinite(secondDate);
      if (firstHasDate && secondHasDate) return secondDate - firstDate;
      if (firstHasDate) return -1;
      if (secondHasDate) return 1;
      return 0;
    })
    .slice(0, 3);
  const sourceLabels = {
    local: 'Sur cet appareil',
    drive: 'Google Drive',
    onedrive: 'OneDrive',
    dropbox: 'Dropbox',
    demo: 'Exemple fictif'
  };
  const recentDocumentsPanel = document.querySelector('#home-recent-documents');
  renderHomeMemories(inventory);
  document.querySelector('#home-no-files').hidden = recentDocuments.length > 0;
  recentDocumentsPanel.innerHTML = recentDocuments.map(file => {
      const fileName = file.name || file.originalName || 'Fichier sans nom';
      const fileType = String(file.type || 'Type non renseigné');
      const source = sourceLabels[getInventorySource(file)] || 'Source non renseignée';
      return `
        <button class="row" type="button" data-open-view="vos-donnees?docId=${escapeHtml(encodeURIComponent(file.id))}">
          <span class="ic peach" aria-hidden="true"><svg class="i"><use href="${auroreIcons}#i-file"/></svg></span>
          <span class="home-file-label"><b>${escapeHtml(fileName)}</b><small><span class="badge">${escapeHtml(fileType)}</span> ${escapeHtml(source)}</small></span>
          <svg class="i" aria-hidden="true"><use href="${auroreIcons}#i-go"/></svg>
        </button>
      `;
    }).join('');

  const verifyPanel = document.querySelector('#view-accueil .verify-panel');
  if (verifyPanel) {
    verifyPanel.innerHTML = `
      <div class="section-heading">
        <h2 id="verify-title">Vos rappels</h2>
        <button class="ui-button ui-button--text" type="button" data-open-view="alertes">Voir tout</button>
      </div>
      ${alerts.length ? '' : `<div class="home-reminders-empty">
        <span class="ui-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M8 3v4m8-4v4M4 10h16"/><rect x="4" y="5" width="16" height="16" rx="3"/><path d="m9 15 2 2 4-4"/></svg></span>
        <div><h3>Aucune échéance enregistrée</h3><p>Vos rappels apparaîtront ici.</p></div>
      </div>`}
      <p class="household-note">${alerts.length ? 'Vos rappels enregistrés, y compris ceux reportés. Leurs dates et leurs sources sont consultables dans Alertes.' : 'Seuls les rappels enregistrés sont affichés ici ; toutes vos échéances ne sont pas forcément couvertes.'}</p>
      ${alerts.slice(0, 3).map(alert => {
        const dueDateIso = normalizeAlertDate(alert.dueDate);
        const dueDate = dueDateIso ? new Date(`${dueDateIso}T00:00:00`).toLocaleDateString('fr-FR') : '';
        const hasDateTile = Boolean(dueDateIso);
        const dueDay = dueDateIso ? String(Number(dueDateIso.slice(8, 10))) : '';
        const dueMonth = dueDateIso
          ? new Date(`${dueDateIso}T00:00:00`).toLocaleDateString('fr-FR', { month: 'short' }).replace('.', '')
          : '';
        const dateLabel = dueDateIso
          ? `Échéance : <time datetime="${dueDateIso}">${escapeHtml(dueDate)}</time>`
          : alert.dueDate ? 'Date à vérifier' : 'Date non renseignée';
        const dateTile = dueDateIso
          ? `<span class="alert-date-tile home-reminder-date" aria-hidden="true"><strong>${dueDay}</strong><span>${escapeHtml(dueMonth)}</span></span>`
          : `<span class="ui-icon row-icon" aria-hidden="true">${getAlertIcon(calculateAlertType(alert.dueDate, alert.type, alert.documentType))}</span>`;
        return `
        <button class="verify-row${hasDateTile ? ' has-date' : ''}" type="button" data-open-view="alertes">
          ${dateTile}
          <span class="row-copy">
            <strong>${escapeHtml(alert.title)}</strong>
            <small>${escapeHtml(alert.detail)}</small>
            <small class="home-reminder-date-label">${dateLabel}</small>
            ${alert.source !== 'document' ? `<small>${documents.some(document => document.id === alert.docId) ? 'Exemple fictif' : 'Source non renseignée'}</small>` : ''}
          </span>
          <span class="stat-arrow" aria-hidden="true">›</span>
        </button>
      `;
      }).join('')}
    `;
  }

  // Update member avatars in sidebar
  const sidebarNav = document.querySelector('.sidebar .avatar-small');
  if (sidebarNav && user.avatar) {
    sidebarNav.textContent = user.avatar;
  }
}

/**
 * Retourne l'icône SVG pour une catégorie donnée
 */
function getCategorySvgIcon(category) {
  switch (category) {
    case 'pompe':
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`;
    case 'piscine':
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z"/><path d="M12 6c-3.31 0-6 2.69-6 6s2.69 6 6 6 6-2.69 6-6-2.69-6-6-6z"/></svg>`;
    case 'imprimante':
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>`;
    case 'assurance':
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`;
    default:
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="21" x2="9" y2="9"/></svg>`;
  }
}

/**
 * Retourne la classe de couleur pour une catégorie donnée
 */
function getCategoryColorClass(category) {
  switch (category) {
    case 'pompe': return 'green';
    case 'piscine': return 'violet';
    case 'imprimante': return 'cyan';
    case 'assurance': return 'amber';
    default: return 'blue';
  }
}

/**
 * Initialise la vue de détail d'un équipement
 */
function initEquipmentDetailView(eqId) {
  const eqDetail = getEquipmentDetail(eqId);
  const detailTitle = document.querySelector("#detail-title");
  const detailContent = document.querySelector("#detail-content");
  const detailBreadcrumb = document.querySelector("#detail-breadcrumb");

  if (!detailTitle || !detailContent) return;

  if (!eqDetail) {
    detailTitle.textContent = "Équipement non trouvé";
    if (detailBreadcrumb) detailBreadcrumb.textContent = 'Équipement';
    document.querySelector('#detail-description').textContent = 'Retrouvez vos autres équipements dans le carnet Maison.';
    detailContent.innerHTML = `<section class="ui-card equipment-missing"><p class="error-state">Désolé, cet équipement n'existe pas ou a été supprimé.</p><button class="ui-button ui-button--secondary" type="button" data-open-view="maison">Retour à la maison</button></section>`;
    return;
  }

  const name = eqDetail.name;
  detailTitle.textContent = name;
  document.querySelector('#detail-description').textContent = 'Ses repères, ses papiers et ce qui mérite votre attention.';
  if (detailBreadcrumb) detailBreadcrumb.textContent = name;

  const cover = getEquipmentCover(eqDetail);
  const documentIds = new Set(eqDetail.docs || []);
  const availableDocuments = [...uploadedDocuments, ...documents];
  const reminders = getAlerts().filter(alert =>
    (!alert.status || alert.status === 'active') && documentIds.has(alert.docId));

  detailContent.innerHTML = `
    <section class="ui-card equipment-overview">
      <div class="equipment-cover">
        <div class="equipment-cover-frame">
          ${cover.visual}
          <button class="ui-button ui-button--secondary equipment-photo-edit" type="button" data-edit-equipment-photo="${escapeHtml(eqDetail.id)}" aria-haspopup="dialog">Modifier la photo</button>
        </div>
        <small class="equipment-photo-origin">${cover.photo || !cover.illustration ? cover.origin : "Visuel d'illustration IA, pas une photo de votre équipement."}</small>
        <small class="equipment-photo-error" role="status" ${cover.error ? '' : 'hidden'}>${cover.error}</small>
      </div>
      <div class="equipment-specs">
      <h2>Ses repères</h2>
      <div class="spec-grid">
        <div class="spec-item"><span class="spec-label">Catégorie</span><span>${escapeHtml(eqDetail.category.charAt(0).toUpperCase() + eqDetail.category.slice(1))}</span></div>
        <div class="spec-item"><span class="spec-label">Statut saisi</span><span>${escapeHtml(eqDetail.status || 'Non renseigné')}</span></div>
      </div>
      <p class="household-note">Ces informations sont celles enregistrées pour cet équipement, pas un diagnostic ni une confirmation de garantie.</p>
      <button class="ui-button ui-button--secondary" type="button" id="edit-equipment">Modifier ses informations</button>
      </div>
    </section>

      <section class="ui-card equipment-documents" aria-labelledby="equipment-documents-title">
        <div class="section-heading"><h2 id="equipment-documents-title">Ses papiers</h2><span>${documentIds.size} document${documentIds.size > 1 ? 's' : ''} associé${documentIds.size > 1 ? 's' : ''}</span></div>
        <p class="household-note">Documents associés à cette fiche. L'accès aux originaux n'est pas garanti.</p>
        <div class="doc-grid">
          ${documentIds.size > 0
            ? [...documentIds].map(docId => {
                const doc = availableDocuments.find(d => d.id === docId);
                const docName = doc ? doc.name : `Document indisponible · ${docId}`;
                const origin = doc ? getInventorySource(doc) : null;
                const provenance = doc ? (origin === 'demo' ? 'Exemple fictif' : `${sourceName(origin)} · copie dans Famili-IA`) : 'Copie absente de cet appareil';
                return `
                  <button class="ui-button ui-button--secondary doc-link-card" type="button" data-doc-id="${escapeHtml(docId)}">
                    <span class="ui-icon doc-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M14 2H6v20h12V6zM14 2v5h5M8 12h8m-8 4h6"/></svg></span>
                    <span class="doc-name">${escapeHtml(docName)}<small>${escapeHtml(provenance)}</small></span>
                    <span class="doc-arrow" aria-hidden="true">›</span>
                  </button>
                `;
              }).join('')
            : '<p class="empty-docs">Les documents associés à cet équipement apparaîtront ici. Vous pouvez déjà rechercher ses papiers dans vos fichiers.</p>'}
        </div>
        <p class="household-note">L'ajout de nouvelles associations n'est pas disponible dans cette version.</p>
        <button class="ui-button ui-button--primary" type="button" data-open-view="recherche?q=${escapeHtml(encodeURIComponent(name))}">Rechercher ses documents</button>
      </section>
      <section class="ui-card equipment-attention" aria-labelledby="equipment-attention-title">
        <h2 id="equipment-attention-title">Ce qui mérite votre attention</h2>
        <p class="household-note">Rappels enregistrés pour les documents associés, y compris les reports. Ils ne couvrent pas forcément toutes les échéances.</p>
        ${reminders.length ? reminders.map(alert => {
          const date = normalizeAlertDate(alert.dueDate);
          const type = calculateAlertType(alert.dueDate, alert.type, alert.documentType);
          const filter = getDaysUntilDate(alert.snoozedUntil) > 0 ? 'reportées'
            : type === 'red' ? 'à-traiter' : type === 'amber' ? 'à-anticiper' : 'à-surveiller';
          const doc = availableDocuments.find(doc => doc.id === alert.docId);
          return `<article class="equipment-reminder">
            <h3>${escapeHtml(alert.title)}</h3>
            ${alert.detail ? `<p>${escapeHtml(alert.detail)}</p>` : ''}
            <p>Échéance enregistrée : ${date ? escapeHtml(new Date(date + 'T12:00:00').toLocaleDateString('fr-FR')) : 'date à vérifier'}</p>
            <p>Document associé : ${escapeHtml(doc?.name || 'copie indisponible')}</p>
            ${alert.sourceExcerpt ? `<blockquote>${escapeHtml(alert.sourceExcerpt)}</blockquote>` : '<p class="household-note">Extrait de preuve non renseigné.</p>'}
            ${alert.dateCorrectedManually ? '<p class="household-note">Date corrigée manuellement ; l’extrait d’origine ne confirme pas nécessairement cette date.</p>' : ''}
            ${alert.source !== 'document' ? '<p class="household-note">Source du rappel non vérifiée.</p>' : ''}
            ${alert.sourceReview ? '<p class="household-note"><strong>Source à vérifier.</strong> La date enregistrée doit être réexaminée dans Alertes.</p>' : ''}
            ${filter === 'reportées' ? '<p class="household-note">Rappel reporté : consultez le report dans Alertes.</p>' : ''}
            <button class="ui-button ui-button--secondary" type="button" data-open-view="alertes?filter=${escapeHtml(encodeURIComponent(filter))}">Voir le rappel dans Alertes</button>
          </article>`;
        }).join('') : '<p class="equipment-attention-empty">Aucun rappel actif enregistré pour ces documents. Rien de plus à afficher pour le moment.</p>'}
      </section>
      <div class="equipment-actions"><button class="ui-button ui-button--danger" type="button" id="delete-equipment">Supprimer cet équipement</button></div>
  `;

  bindEquipmentPhotoErrors(detailContent);
  document.querySelector('#edit-equipment').addEventListener('click', () => {
    openEquipmentForm(eqDetail);
  });

  document.querySelector('#delete-equipment').addEventListener('click', async () => {
    const confirmed = await askConfirmation({
      eyebrow: "SUPPRESSION LOCALE",
      title: "Supprimer cet équipement ?",
      paragraphs: [`« ${eqDetail.name} » et sa photo de couverture éventuelle seront supprimés de cet appareil.`],
      notes: ["Vos documents ne sont pas modifiés."],
      confirmLabel: "Supprimer l’équipement",
      destructive: true
    });
    if (confirmed) {
      try {
        await deleteEquipment(eqId);
        showDemoNotice(`Équipement supprimé : ${eqDetail.name}`);
        showView("maison");
      } catch (error) {
        console.error("Impossible de supprimer l'équipement :", error);
        showDemoNotice(`Suppression impossible : ${error.message}`);
      }
    }
  });

  detailContent.querySelectorAll('.doc-link-card').forEach(btn => {
    btn.addEventListener('click', () => {
      const docId = btn.dataset.docId;
      const doc = [...uploadedDocuments, ...documents].find(d => d.id === docId);
      if (doc) openDocumentPreview(doc);
      else showDemoNotice("Ce document n'est pas disponible sur cet appareil.");
    });
  });

}

const { view: initialView, params: initialParams } = parseHash();
// Amélioration : détecter firstRun de manière robuste
// Si localStorage n'est pas disponible (ex: mode debug/incognito), on considère ce n'est pas le first run
let firstRun = false;
try {
  firstRun = localStorage.getItem(onboardingCompleteKey) !== "true";
} catch (e) {
  // localStorage unavailable - not first run by default
}
document.querySelector("#dashboard-content").hidden = firstRun;
showView(Object.hasOwn(pageTitles, initialView) ? initialView : "accueil", {
  addHistory: false,
  params: initialParams
});

// Render dashboard on load (uniquement si ce n'est pas le premier RUN OU si on est déjà sur accueil)
if (!firstRun || initialView === 'accueil') {
  renderAccueilDashboard();
}

function getAlertIcon(type) {
  const paths = type === 'red'
    ? '<path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6z"/><path d="M12 8v5m0 3h.01"/>'
    : type === 'amber'
      ? '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'
      : '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8m-8 4h5"/>';
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}

/**
 * Initialize alerts view
 */
function initAlertsView(params = {}) {
  const alertList = document.querySelector('#alert-list');
  if (!alertList) return;
  const preferencesDialog = document.querySelector('#alert-preferences-dialog');
  document.querySelector('#open-alert-preferences').onclick = () => preferencesDialog.showModal();
  document.querySelector('#close-alert-preferences').onclick = () => preferencesDialog.close();
  preferencesDialog.onclick = event => {
    if (event.target === preferencesDialog) {
      const bounds = preferencesDialog.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right
        || event.clientY < bounds.top || event.clientY > bounds.bottom) preferencesDialog.close();
    }
  };
  const preferencesForm = document.querySelector("#alert-notification-preferences");
  if (preferencesForm) {
    const preferences = normalizeAlertNotificationPreferences(getCurrentUser().preferences?.alertNotifications);
    preferencesForm.querySelectorAll("[data-disabled-category]").forEach(input => {
      input.checked = preferences.disabledCategories.includes(input.dataset.disabledCategory);
    });
    preferencesForm.elements.namedItem("maxPerDay").value = String(preferences.maxPerDay);
    preferencesForm.elements.namedItem("quietHoursEnabled").checked = preferences.quietHours.enabled;
    preferencesForm.elements.namedItem("quietStart").value = preferences.quietHours.start;
    preferencesForm.elements.namedItem("quietEnd").value = preferences.quietHours.end;
    preferencesForm.onsubmit = async event => {
      event.preventDefault();
      const status = document.querySelector("#alert-preferences-status");
      try {
        await updateAlertNotificationPreferences({
          disabledCategories: [...preferencesForm.querySelectorAll("[data-disabled-category]:checked")]
            .map(input => input.dataset.disabledCategory),
          maxPerDay: preferencesForm.elements.namedItem("maxPerDay").value,
          quietHours: {
            enabled: preferencesForm.elements.namedItem("quietHoursEnabled").checked,
            start: preferencesForm.elements.namedItem("quietStart").value,
            end: preferencesForm.elements.namedItem("quietEnd").value
          }
        });
        if (status) status.textContent = "Préférences enregistrées sur cet appareil.";
      } catch (error) {
        console.error("Impossible d'enregistrer les préférences de notification.", error);
        if (status) status.textContent = "Les préférences n'ont pas pu être enregistrées.";
      }
    };
  }

  const notificationButton = document.querySelector("#enable-alert-notifications");
  if (notificationButton) {
    const updateNotificationButton = () => {
      if (!("Notification" in window)) {
        notificationButton.textContent = "Notifications indisponibles";
        notificationButton.disabled = true;
      } else if (Notification.permission === "granted") {
        notificationButton.textContent = "Notifications activées";
        notificationButton.disabled = true;
      } else if (Notification.permission === "denied") {
        notificationButton.textContent = "Notifications bloquées dans le navigateur";
        notificationButton.disabled = true;
      } else {
        notificationButton.textContent = "Activer les notifications";
        notificationButton.disabled = false;
      }
    };

    notificationButton.onclick = async () => {
      if (!("Notification" in window) || Notification.permission !== "default") return;
      try {
        const permission = await Notification.requestPermission();
        updateNotificationButton();
        if (permission === "granted") await checkAlertsForExpiry();
      } catch (error) {
        console.error("Impossible d'activer les notifications d'échéance.", error);
        showDemoNotice("L'activation des notifications a échoué. Vérifiez les permissions de votre navigateur.");
      }
    };
    updateNotificationButton();
  }

  // Add event listeners for filter tabs
  document.querySelector("#export-alerts-ics").onclick = () => void exportAlertsIcs();
  document.querySelector("#copy-alerts-summary").onclick = () => void copyAlertsSummary();
  const tabs = document.querySelectorAll('.alert-filter-tab');
  tabs.forEach(tab => {
    tab.onclick = () => {
      renderAlerts(tab.dataset.filter);

      // Update URL hash to preserve filter state
      const hash = `#/alertes?filter=${encodeURIComponent(tab.dataset.filter)}`;
      if (window.location.hash !== hash) {
        window.history.pushState({ view: 'alertes', filter: tab.dataset.filter }, "", hash);
      }
    };
  });

  const initialFilter = [...tabs].some(tab => tab.dataset.filter === params?.filter)
    ? params.filter : 'actifs';
  showExtraAlertFilters(!['actifs', 'terminés'].includes(initialFilter));
  renderAlerts(initialFilter);
}

// Export manuel (agenda .ics ou résumé texte) : catégorie, date et niveau seulement ; l'utilisateur l'envoie lui-même.
// Sur Android, la WebView ne sait ni partager un fichier (pas de navigator.share) ni le télécharger (vérifié sur
// émulateur) : le fichier passe par le cache privé de l'application puis par le menu de partage système.
function alertsForExport(singleAlertId = null) {
  const memberIds = getFamilyMembers().map(member => member.id);
  const currentUserId = getCurrentUser().id;
  return exportableAlerts(getAlerts().filter(alert => singleAlertId
    ? alert.id === singleAlertId
    : alertMemberFilter === "all" || getAlertAssigneeId(alert, memberIds, currentUserId) === alertMemberFilter)
    .map(alert => ({ ...alert, type: calculateAlertType(alert.dueDate, alert.type, alert.documentType) })));
}

function reportAlertExport(message) {
  document.querySelector("#alert-export-status").textContent = message;
  showDemoNotice(message);
}

// Partage système si l'appareil sait partager des fichiers, sinon téléchargement.
async function deliverAlertsFile(filename, text, type) {
  if (isNativePlatform) {
    // Le fichier réécrit le même nom à chaque export et ne contient que catégorie, date et niveau.
    const { uri } = await Filesystem.writeFile({ path: filename, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
    try {
      await Share.share({ title: "Rappels Famili-IA", files: [uri], dialogTitle: "Envoyer mes rappels" });
      return "shared";
    } catch (error) {
      if (/cancel/i.test(error?.message || "")) return "cancelled";
      throw error;
    }
  }
  const file = new File([text], filename, { type });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: "Rappels Famili-IA" });
      return "shared";
    } catch (error) {
      if (error?.name === "AbortError") return "cancelled";
    }
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return "downloaded";
}

async function exportAlertsIcs(singleAlertId = null) {
  const alerts = alertsForExport(singleAlertId);
  if (alerts.length === 0) {
    reportAlertExport("Aucun rappel en cours à exporter.");
    return;
  }
  const filename = singleAlertId ? "rappel-famili-ia.ics" : "rappels-famili-ia.ics";
  try {
    const outcome = await deliverAlertsFile(filename, await buildAlertsIcs(alerts), "text/calendar");
    reportAlertExport(outcome === "cancelled" ? "Envoi annulé."
      : outcome === "shared" ? (isNativePlatform ? "Choisissez l'application qui recevra le fichier agenda." : "Fichier agenda prêt à être envoyé.")
        : `Fichier « ${filename} » téléchargé. Envoyez-le vous-même ou ouvrez-le dans votre agenda.`);
  } catch (error) {
    console.error("Impossible d'exporter les rappels.", error);
    reportAlertExport("Le fichier agenda n'a pas pu être créé.");
  }
}

async function copyAlertsSummary() {
  const text = buildAlertsSummary(alertsForExport());
  try {
    await navigator.clipboard.writeText(text);
    reportAlertExport("Résumé copié. Collez-le dans votre message.");
  } catch {
    try {
      await navigator.share({ text });
      reportAlertExport("Résumé prêt à être envoyé.");
    } catch (error) {
      reportAlertExport(error?.name === "AbortError" ? "Envoi annulé." : "Copie impossible depuis cet appareil.");
    }
  }
}

/**
 * Render alerts based on filter
 */
function renderAlerts(filter, restoreFocus = false) {
  const alertList = document.querySelector('#alert-list');
  if (!alertList) return;

  // Un seul responsable par alerte, le profil courant par défaut ; pas de contrôle d'accès entre membres.
  const familyMembers = getFamilyMembers();
  const memberIds = familyMembers.map(member => member.id);
  const currentUserId = getCurrentUser().id;
  const hasMembers = memberIds.length > 0;
  const memberNames = new Map([[currentUserId, "Moi"], ...familyMembers.map(member => [member.id, member.name])]);
  const assigneeOf = alert => getAlertAssigneeId(alert, memberIds, currentUserId);
  if (alertMemberFilter !== "all" && !memberNames.has(alertMemberFilter)) alertMemberFilter = "all";
  const memberFilterWrap = document.querySelector('#alert-member-filter-wrap');
  const memberFilter = document.querySelector('#alert-member-filter');
  memberFilterWrap.hidden = !hasMembers;
  if (hasMembers) {
    memberFilter.replaceChildren(...[["all", "Tous les membres"], ...memberNames].map(([value, label]) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      return option;
    }));
    memberFilter.value = alertMemberFilter;
    memberFilter.onchange = () => {
      alertMemberFilter = memberFilter.value;
      renderAlerts(document.querySelector('.alert-filter-tab[aria-pressed="true"]')?.dataset.filter || filter);
    };
  }

  const alerts = getAlerts().map(alert => ({
    ...alert,
    status: alert.status || "active",
    type: calculateAlertType(alert.dueDate, alert.type, alert.documentType)
  })).filter(alert => alertMemberFilter === "all" || assigneeOf(alert) === alertMemberFilter);

  const exportCount = alertsForExport().length;
  document.querySelector('#alert-export-count').textContent = `${exportCount} rappel${exportCount > 1 ? "s" : ""} en cours${alertMemberFilter === "all" ? "" : ` pour ${memberNames.get(alertMemberFilter)}`} seront inclus.`;
  document.querySelector('#export-alerts-ics').disabled = exportCount === 0;
  document.querySelector('#copy-alerts-summary').disabled = exportCount === 0;
  const activeAlerts = alerts.filter(alert => alert.status === "active");
  const today = new Date();
  const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const snoozedAlerts = activeAlerts.filter(alert => alert.snoozedUntil && alert.snoozedUntil > todayIso);
  const actionableAlerts = activeAlerts.filter(alert => !snoozedAlerts.includes(alert));
  const filteredAlerts = filter === 'actifs' ? [...activeAlerts]
    : filter === 'terminés' ? alerts.filter(alert => alert.status === 'resolved')
    : filter === "historique"
    ? alerts.filter(alert => alert.status !== "active")
    : filter === "reportées"
      ? snoozedAlerts
      : actionableAlerts.filter(alert => {
      if (filter === 'à-traiter') return alert.type === 'red';
      if (filter === 'à-anticiper') return alert.type === 'amber';
      if (filter === 'à-surveiller') return alert.type === 'blue' || alert.type === 'muted';
      return true;
    });

  filteredAlerts.sort((first, second) => {
    const firstDate = normalizeAlertDate(filter === 'reportées' ? first.snoozedUntil : first.dueDate);
    const secondDate = normalizeAlertDate(filter === 'reportées' ? second.snoozedUntil : second.dueDate);
    if (!firstDate) return secondDate ? 1 : 0;
    if (!secondDate) return -1;
    return firstDate.localeCompare(secondDate);
  });

  // Update badges
  document.querySelectorAll('.alert-filter-tab').forEach(tab => {
    const f = tab.dataset.filter;
    tab.classList.toggle('is-selected', f === filter);
    tab.setAttribute('aria-pressed', String(f === filter));
    const count = (f === 'actifs' ? activeAlerts
      : f === 'terminés' ? alerts.filter(alert => alert.status === 'resolved')
      : f === "historique"
      ? alerts.filter(a => a.status !== "active")
      : f === "reportées"
        ? snoozedAlerts
        : actionableAlerts.filter(a => {
        if (f === 'à-traiter') return a.type === 'red';
        if (f === 'à-anticiper') return a.type === 'amber';
        if (f === 'à-surveiller') return a.type === 'blue' || a.type === 'muted';
        return false;
      })).length;
    tab.querySelector('.alert-badge').textContent = count.toString();
  });

  const selectedTab = document.querySelector('.alert-filter-tab[aria-pressed="true"]');
  const filterLabel = selectedTab.firstChild.textContent.trim().toLocaleLowerCase('fr');
  const periodTitles = {
    'actifs': 'Rappels en cours',
    'terminés': 'Rappels terminés',
    'à-traiter': 'À traiter en premier',
    'à-anticiper': 'À anticiper sereinement',
    'à-surveiller': 'Pour garder le fil',
    'reportées': 'À reprendre plus tard',
    'historique': 'Les rappels classés'
  };
  document.querySelector('#alert-period-title').textContent = periodTitles[filter];
  document.querySelector('#alert-list-status').textContent =
    `${filteredAlerts.length} alerte${filteredAlerts.length > 1 ? 's' : ''} · ${filterLabel}`;
  const markReadButton = document.querySelector('#mark-alerts-read');
  markReadButton.disabled = filteredAlerts.length === 0;
  markReadButton.hidden = filteredAlerts.length === 0;
  markReadButton.textContent = "Tout marquer comme lu";
  if (restoreFocus) selectedTab.focus({ preventScroll: true });

  if (filteredAlerts.length === 0) {
    const nextTab = [...document.querySelectorAll('.alert-filter-tab')].find(tab =>
      tab !== selectedTab && Number(tab.querySelector('.alert-badge').textContent) > 0);
    const hasDocuments = getDocuments().length > 0;
    const emptyDestination = nextTab ? `alertes?filter=${encodeURIComponent(nextTab.dataset.filter)}`
      : hasDocuments ? 'recherche' : 'importer';
    const emptyAction = nextTab ? `Voir « ${nextTab.firstChild.textContent.trim()} »`
      : hasDocuments ? 'Rechercher une échéance' : 'Ajouter un document';
    if (filter === 'actifs' && activeAlerts.length === 0 && alertMemberFilter === "all") {
      const currentDate = today.toLocaleDateString('fr-FR', { dateStyle: 'long' });
      const currentMonth = today.toLocaleDateString('fr-FR', { month: 'long' });
      alertList.innerHTML = `<article class="al alert-empty-date">
        <div class="coralhero">
          <span class="ribbon" aria-hidden="true"><i></i><i></i><i></i></span>
          <time datetime="${todayIso}" aria-label="${escapeHtml(currentDate)}">
            <span class="bigday" aria-hidden="true">${today.getDate()}</span>
            <span class="mo mono" aria-hidden="true">${escapeHtml(currentMonth)}</span>
          </time>
          <h3>Aucune alerte disponible</h3>
          <p>Les rappels confirmés apparaîtront ici.</p>
        </div>
        <div class="aldetail">
          <p class="alert-empty-date-note">L’absence d’alerte ne prouve pas l’absence d’échéance.</p>
          <button class="link" type="button" data-open-view="${escapeHtml(emptyDestination)}">${escapeHtml(emptyAction)}</button>
        </div>
      </article>`;
      return;
    }
    const emptyTitle = filter === 'terminés' ? 'Aucun rappel terminé' : 'Aucun rappel dans cette catégorie';
    const emptyMessage = alertMemberFilter !== "all" ? 'Aucun rappel enregistré pour ce membre dans cette catégorie.'
      : filter === 'terminés' ? 'Les rappels que vous terminez apparaissent ici.'
      : 'Les autres catégories restent disponibles. Cette liste ne couvre que vos rappels enregistrés.';
    alertList.innerHTML = `<section class="empty">
      <span class="bub" aria-hidden="true"><svg class="i"><use href="${auroreIcons}#i-bell"/></svg></span>
      <b>${emptyTitle}</b>
      <p>${emptyMessage}</p>
      <button class="link" type="button" data-open-view="${escapeHtml(emptyDestination)}">${escapeHtml(emptyAction)}</button>
    </section>`;
    return;
  }

  alertList.innerHTML = '<ol class="alert-timeline" aria-labelledby="alert-period-title">' + filteredAlerts.map((alert, index) => {
    const iconSvg = getAlertIcon(alert.type);
    const isSnoozed = alert.snoozedUntil && alert.snoozedUntil > todayIso;
    const showsResume = isSnoozed && alert.status === 'active';
    const statusAction = alert.status !== "active"
      ? '<button class="ui-button ui-button--secondary alert-status-action" type="button" data-alert-status="active">Réactiver</button>'
      : isSnoozed
        ? '<button class="ui-button ui-button--secondary alert-status-action" type="button" data-unsnooze>Réactiver maintenant</button>'
        : '<button class="ui-button ui-button--secondary alert-status-action" type="button" data-alert-status="ignored">Ignorer</button><button class="ui-button ui-button--secondary alert-status-action" type="button" data-alert-status="resolved">Terminée</button><button class="ui-button ui-button--secondary alert-status-action" type="button" data-snooze-days="1">Reporter 1 jour</button><button class="ui-button ui-button--secondary alert-status-action" type="button" data-snooze-days="7">Reporter 7 jours</button>';
    const dueDateIso = normalizeAlertDate(alert.dueDate);
    const dueDate = dueDateIso
      ? new Date(`${dueDateIso}T00:00:00`).toLocaleDateString("fr-FR", { dateStyle: "long" })
      : "";
    const daysUntil = getDaysUntilDate(showsResume ? alert.snoozedUntil : dueDateIso, today);
    const timingLabel = alert.status === 'resolved' ? 'Terminé' : alert.status === 'ignored' ? 'Ignoré'
      : daysUntil === null ? '' : daysUntil < 0 ? 'Échéance dépassée'
        : `${showsResume ? 'Reprise' : 'Échéance'} ${daysUntil === 0 ? 'aujourd’hui' : `dans ${daysUntil} jour${daysUntil > 1 ? 's' : ''}`}`;
    const resumeDate = normalizeAlertDate(alert.snoozedUntil);
    const alertSource = alert.sourceId ? sourceName(alert.sourceId) : "Document";
    const sourceExcerpt = alert.dateCorrectedManually &&
      (alert.sourceExcerpt === "Échéance confirmée manuellement." ||
        alert.sourceExcerpt?.startsWith("Échéance corrigée manuellement :"))
      ? '<p class="alert-provenance">Aucun extrait de preuve d’origine disponible.</p>'
      : alert.sourceExcerpt
      ? `<div class="proof"><small>${alert.dateCorrectedManually ? "Preuve d'origine (date corrigée ci-dessous)" : "Extrait correspondant"}</small><q>« ${escapeHtml(alert.sourceExcerpt)} »</q></div>`
      : alert.source === 'document' ? '<p class="alert-provenance">Extrait de l\'échéance non renseigné.</p>' : "";
    const snoozeNotice = isSnoozed
      ? `<p class="alert-snooze-note">${resumeDate ? `Reportée jusqu'au ${escapeHtml(new Date(`${resumeDate}T00:00:00`).toLocaleDateString("fr-FR"))}.` : 'Date de reprise à vérifier.'}</p>`
      : "";
    const correctionForm = alert.source === "document" && alert.docId
      ? `<details class="alert-date-correction"><summary>Corriger la date</summary><form data-alert-date-form><label class="ui-label">Date d'échéance confirmée<input class="ui-input" type="date" name="dueDate" value="${dueDateIso || ''}" required></label><button class="ui-button ui-button--primary alert-status-action" type="submit">Enregistrer la date</button></form></details>`
      : "";
    const reviewMessages = {
      "source-missing": "Copie source absente de Famili-IA. L'alerte, sa date et vos choix sont conservés.",
      "source-ambiguous": "Plusieurs copies correspondent à cette alerte. Sa date reste inchangée.",
      "proof-unavailable": "La preuve de l'échéance n'est plus vérifiable dans la copie disponible. Sa date reste inchangée.",
      "source-changed": "La copie ou sa preuve a changé depuis cette alerte. Sa date reste inchangée."
    };
    const reviewMessage = alert.sourceReview
      ? reviewMessages[alert.sourceReview] || "La source de cette alerte doit être réexaminée."
      : "";
    const stateLabel = alert.status === 'resolved' ? 'Terminée'
      : alert.status === 'ignored' ? 'Ignorée'
        : isSnoozed ? 'Reportée'
          : alert.type === 'red' ? 'À traiter'
            : alert.type === 'amber' ? 'À anticiper' : 'À surveiller';
    const isExample = alert.source !== 'document' && documents.some(document => document.id === alert.docId);
    const sourceDocument = getDocuments().find(document => document.id === alert.docId)
      || (isExample ? documents.find(document => document.id === alert.docId) : null);
    const sourceAction = sourceDocument ? 'Voir la copie' : 'Voir mes fichiers';
    const sourceDestination = sourceDocument ? `vos-donnees?docId=${encodeURIComponent(alert.docId)}` : 'vos-donnees';

    const dueDay = dueDateIso ? String(Number(dueDateIso.slice(8, 10))) : "";
    const dueMonth = dueDateIso
      ? new Date(`${dueDateIso}T00:00:00`).toLocaleDateString("fr-FR", { month: "long" })
      : "";
    const dueMonthShort = dueDateIso
      ? new Date(`${dueDateIso}T00:00:00`).toLocaleDateString("fr-FR", { month: "short" }).replace(".", "")
      : "";
    const featured = index === 0 && dueDateIso && alert.status === 'active';
    const dateTile = featured
      ? `<div aria-hidden="true"><b class="bigday">${dueDay}</b><span class="mo mono">${escapeHtml(dueMonth)}</span></div>`
      : dueDateIso ? `<div class="dt" aria-hidden="true"><b>${dueDay}</b><span>${escapeHtml(dueMonthShort)}</span></div>` : '';
    return `
      <li class="alert-timeline-item">
      <article class="al" data-alert-card data-alert-id="${escapeHtml(alert.id)}">
        <div class="${featured ? 'coralhero' : `mini${alert.status === 'resolved' ? ' done' : ''}`}">
          ${featured ? '<span class="ribbon" aria-hidden="true"><i></i><i></i><i></i></span>' : ''}
          ${dateTile || `<div class="ui-icon alert-icon" aria-hidden="true">${iconSvg}</div>`}
          <div>
            <h3>${escapeHtml(alert.title)}</h3>
            ${timingLabel ? `<p>${timingLabel}${featured ? ' <span aria-hidden="true">→</span>' : ''}</p>` : ''}
          </div>
        </div>
        <div class="aldetail">
          <div class="meta2">
            <span class="st ${alert.status === 'resolved' ? 'done' : escapeHtml(alert.type)}">${stateLabel}</span>
            <span>${dueDate ? `Échéance : <time datetime="${dueDateIso}">${escapeHtml(dueDate)}</time>` : alert.dueDate ? 'Date à vérifier' : 'Date non renseignée'}</span>
            ${alert.source !== 'document' ? `<span class="alert-demo-label">${isExample ? 'Exemple fictif' : 'Source non renseignée'}</span>` : ''}
            ${hasMembers ? `<span class="alert-assignee">Pour : ${escapeHtml(memberNames.get(assigneeOf(alert)))}</span>` : ''}
          </div>
          ${alert.detail && alert.source !== 'document' ? `<p>${escapeHtml(alert.detail)}</p>` : ''}
          ${snoozeNotice}
          ${sourceExcerpt || alert.source === "document" ? '<h4 class="alert-source-title">Document source</h4>' : ''}
          ${sourceExcerpt}
          ${alert.dateCorrectedManually ? '<p class="household-note">Date d’échéance corrigée manuellement par vous ; l’extrait d’origine ne confirme pas nécessairement cette date.</p>' : ''}
          ${alert.source === "document" ? `<p class="note">${auroreIcon('shield').outerHTML}Copie locale · accès à l'original non garanti.</p>` : ''}
          ${sourceDocument?.expiryDateEstimated ? '<p class="household-note">Date estimée à partir de la date d’achat et de la durée de garantie, puis confirmée par vous.</p>' : ''}
          ${reviewMessage ? `<p class="alert-source-review"><strong>Source à vérifier.</strong> ${escapeHtml(reviewMessage)} Notifications suspendues pour cette alerte jusqu'à confirmation.</p>` : ''}
        <button class="link" data-alert-source-action type="button" data-open-view="${escapeHtml(sourceDestination)}" aria-label="${sourceAction} : ${escapeHtml(alert.title)}">${sourceAction} ${auroreIcon('arr').outerHTML}</button>
        <details class="prov alert-management">
          <summary>Gérer cette alerte<span class="visually-hidden"> : ${escapeHtml(alert.title)}</span>${auroreIcon('plus').outerHTML}</summary>
          ${alert.source === 'document' ? `<p>${escapeHtml(alertSource)}${alert.detail ? ` · ${escapeHtml(alert.detail)}` : ''}</p>` : ''}
          ${hasMembers ? `<label class="ui-label alert-assignee-field">Responsable<select class="ui-input" data-alert-assignee>${[...memberNames].map(([value, label]) => `<option value="${escapeHtml(value)}"${value === assigneeOf(alert) ? ' selected' : ''}>${escapeHtml(label)}</option>`).join('')}</select></label>` : ''}
          <div class="alert-status-actions">
            ${statusAction}
            <button class="ui-button ui-button--secondary alert-status-action" type="button" data-toggle-alert-read aria-pressed="false">Marquer comme lue</button>
          </div>
          ${correctionForm}
          ${alert.source === "document" && exportableAlerts([alert]).length ? '<p class="household-note">L’envoi est ponctuel, non synchronisé et non révocable.</p><button class="ui-button ui-button--secondary" type="button" data-alert-export>Exporter ce rappel (.ics)</button>' : ''}
          ${alert.source === "document" ? `<button class="ui-button ui-button--secondary" type="button" data-open-view="recherche">Réexaminer les preuves dans Recherche</button>` : ''}
          <button class="ui-button ui-button--danger" type="button" data-delete-alert>Supprimer le rappel</button>
        </details>
        </div>
      </article>
      </li>
    `;
  }).join('') + '</ol>';

  alertList.querySelectorAll('[data-toggle-alert-read]').forEach(button => {
    button.addEventListener('click', () => {
      const isRead = button.closest('[data-alert-card]').classList.toggle('is-read');
      button.setAttribute('aria-pressed', String(isRead));
      button.textContent = isRead ? "Marquer comme non lue" : "Marquer comme lue";
      markReadButton.disabled = false;
      markReadButton.textContent = "Tout marquer comme lu";
    });
  });

  // Handle alert action button navigation explicitly
  alertList.querySelectorAll("[data-alert-source-action]").forEach((button) => {
    button.addEventListener("click", (e) => {
      e.stopPropagation();
      console.log("Clicked alert action explicitly:", button.dataset.openView);
      const viewData = button.dataset.openView || '';
      const viewName = viewData.split('?')[0];
      const paramsString = viewData.split('?')[1] || '';
      const params = {};

      if (paramsString) {
        paramsString.split('&').forEach(pair => {
          const [key, value] = pair.split('=');
          if (key) params[key] = value ? decodeURIComponent(value) : '';
        });

      }

      showView(viewName, { addHistory: true, params });
    });
  });

  alertList.querySelectorAll("[data-alert-status]").forEach((button) => {
    button.addEventListener("click", async (event) => {
      event.stopPropagation();
      const card = button.closest("[data-alert-card]");
      const alert = getAlerts().find(item => item.id === card?.dataset.alertId);
      if (!alert) return;

      try {
        const updatedAlert = { ...alert, status: button.dataset.alertStatus };
        if (updatedAlert.status !== "active") delete updatedAlert.snoozedUntil;
        await updateAlert(updatedAlert);
        renderAlerts(filter, true);
      } catch (error) {
        console.error("Impossible de mettre à jour le statut de l'alerte.", error);
        showDemoNotice("Le statut de cette alerte n'a pas pu être enregistré.");
      }
    });
  });

  alertList.querySelectorAll("[data-alert-export]").forEach(button => {
    button.addEventListener("click", event => {
      event.stopPropagation();
      void exportAlertsIcs(button.closest("[data-alert-card]")?.dataset.alertId);
    });
  });

  alertList.querySelectorAll("[data-delete-alert]").forEach(button => {
    button.addEventListener("click", async event => {
      event.stopPropagation();
      const id = button.closest("[data-alert-card]")?.dataset.alertId;
      const confirmed = await askConfirmation({
        eyebrow: "SUPPRESSION LOCALE",
        title: "Supprimer le rappel ?",
        paragraphs: ["Ce rappel sera supprimé de cet appareil. Une nouvelle date ou preuve pourra créer un nouveau rappel."],
        notes: ["Le document source et sa preuve restent inchangés. Un export déjà envoyé ne peut pas être retiré."],
        confirmLabel: "Supprimer le rappel",
        destructive: true
      });
      if (!confirmed) return;
      try {
        await deleteAlert(id);
        renderAlerts(filter, true);
        showDemoNotice("Rappel supprimé sur cet appareil.");
      } catch (error) {
        console.error("Impossible de supprimer le rappel.", error);
        showDemoNotice("Le rappel n'a pas pu être supprimé.");
      }
    });
  });

  alertList.querySelectorAll("[data-alert-assignee]").forEach(select => {
    select.addEventListener("change", async event => {
      event.stopPropagation();
      const card = select.closest("[data-alert-card]");
      try {
        await setAlertAssignee(card?.dataset.alertId, select.value);
        renderAlerts(filter, true);
      } catch (error) {
        console.error("Impossible d'enregistrer le responsable de l'alerte.", error);
        showDemoNotice("Le responsable de cette alerte n'a pas pu être enregistré.");
        renderAlerts(filter);
      }
    });
  });

  alertList.querySelectorAll("[data-snooze-days], [data-unsnooze]").forEach(button => {
    button.addEventListener("click", async event => {
      event.stopPropagation();
      const card = button.closest("[data-alert-card]");
      const alert = getAlerts().find(item => item.id === card?.dataset.alertId);
      if (!alert) return;
      const updatedAlert = { ...alert };
      if (button.hasAttribute("data-unsnooze")) {
        delete updatedAlert.snoozedUntil;
      } else {
        const resumeDate = new Date();
        resumeDate.setHours(0, 0, 0, 0);
        resumeDate.setDate(resumeDate.getDate() + Number(button.dataset.snoozeDays));
        updatedAlert.snoozedUntil = `${resumeDate.getFullYear()}-${String(resumeDate.getMonth() + 1).padStart(2, "0")}-${String(resumeDate.getDate()).padStart(2, "0")}`;
      }
      try {
        await updateAlert(updatedAlert);
        renderAlerts(filter, true);
      } catch (error) {
        console.error("Impossible de reporter cette alerte.", error);
        showDemoNotice("Le report de cette alerte n'a pas pu être enregistré.");
      }
    });
  });

  alertList.querySelectorAll("[data-alert-date-form]").forEach(form => {
    form.addEventListener("submit", async event => {
      event.preventDefault();
      event.stopPropagation();
      const card = form.closest("[data-alert-card]");
      const alert = getAlerts().find(item => item.id === card?.dataset.alertId);
      const document = getDocuments().find(item => item.id === alert?.docId);
      const dueDate = form.elements.namedItem("dueDate").value;
      if (!alert || !document || !dueDate) {
        showDemoNotice("Le document source de cette alerte est introuvable.");
        return;
      }

      try {
        await correctDocumentAlert(alert.id, dueDate);
        renderAlerts(filter, true);
      } catch (error) {
        console.error("Impossible d'enregistrer la correction de date.", error);
        showDemoNotice("La date corrigée n'a pas pu être enregistrée.");
      }
    });
  });
}

// Initialize family state from localStorage (if available)
let familyInitialized = false;

async function loadSavedFamilyState() {
  if (familyInitialized) return;

  const savedFamily = loadFamilyState();
  if (savedFamily && savedFamily.length > 0) {
    try {
      const stateModule = await import('./state.js');
      stateModule.initFamilyFromSaved(savedFamily);
      familyInitialized = true;
    } catch (e) {
      console.warn('Error loading family state:', e);
    }
  }
}

// Appeler au chargement
const familyStateReady = loadSavedFamilyState();

// The house view must be initialized on page load
// Note: These calls are now moved to the end of the file to avoid ReferenceErrors

/**
 * Initialize house view
 */
function initHouseView(params = {}) {
  const category = [...document.querySelectorAll('[data-house-category]')]
    .some(tab => tab.dataset.houseCategory === params.filter) ? params.filter : 'tout';
  renderEquipmentList(category);
  initCategoryTabs();

  const addBtn = document.querySelector('#add-equipment-btn');
  if (addBtn) {
    addBtn.onclick = () => {
      openEquipmentForm();
    };
  }
  document.querySelector('#show-all-equipment').onclick = () => {
    showView('maison');
    document.querySelector('[data-house-category="tout"]').focus();
  };

}

function initCoverPhotoDialog() {
  const dialog = document.querySelector('#house-photo-dialog');
  const input = document.querySelector('#house-photo-input');
  const choose = document.querySelector('#choose-house-photo');
  const save = document.querySelector('#save-house-photo');
  const remove = document.querySelector('#remove-house-photo');
  const cancel = document.querySelector('#cancel-house-photo');
  const close = document.querySelector('#close-house-photo');
  const preview = document.querySelector('#house-photo-preview');
  const status = document.querySelector('#house-photo-dialog-status');
  const x = document.querySelector('#house-photo-x');
  const y = document.querySelector('#house-photo-y');
  let draft = null;
  let expectedUser = null;
  let equipmentTarget = null;
  let generation = 0;
  let preparing = false;
  let saving = false;

  function updateControls() {
    choose.disabled = remove.disabled = x.disabled = y.disabled = saving || preparing;
    cancel.disabled = close.disabled = saving;
    save.disabled = saving || preparing || !draft;
    document.querySelector('#house-photo-framing').hidden = !draft;
    if (draft) {
      if (preview.src !== draft.dataUrl) preview.src = draft.dataUrl;
      preview.style.objectPosition = `${draft.positionX}% ${draft.positionY}%`;
      x.value = draft.positionX;
      y.value = draft.positionY;
    }
  }

  function open(equipment) {
    equipmentTarget = equipment;
    draft = getEquipmentCover(equipment).photo;
    expectedUser = getCurrentUser();
    remove.hidden = !equipment.coverPhoto;
    document.querySelector('#house-photo-title').textContent = "Photo de l'équipement";
    input.setAttribute('aria-label', "Photo personnelle pour cet équipement");
    status.textContent = '';
    const frame = document.querySelector('.equipment-cover-frame').getBoundingClientRect();
    preview.parentElement.style.aspectRatio = `${frame.width} / ${frame.height}`;
    preview.parentElement.style.width = `${Math.min(480, 240 * frame.width / frame.height)}px`;
    updateControls();
    dialog.showModal();
  }
  document.addEventListener('click', event => {
    const button = event.target.closest('[data-edit-equipment-photo]');
    if (!button) return;
    const equipment = getEquipmentDetail(button.dataset.editEquipmentPhoto);
    if (!equipment) {
      console.error("L'équipement à personnaliser n'existe plus.");
      showDemoNotice("Cet équipement n'existe plus.");
      return;
    }
    open(equipment);
  });
  choose.addEventListener('click', () => input.click());
  close.addEventListener('click', () => dialog.close());
  cancel.addEventListener('click', () => dialog.close());
  dialog.addEventListener('cancel', event => { if (saving) event.preventDefault(); });
  dialog.addEventListener('close', () => {
    generation += 1;
    draft = expectedUser = equipmentTarget = null;
    preparing = false;
    input.value = '';
    preview.removeAttribute('src');
  });
  input.addEventListener('change', async () => {
    const file = input.files[0];
    if (!file) return;
    const current = ++generation;
    preparing = true;
    draft = null;
    status.textContent = 'Préparation locale de la photo…';
    updateControls();
    try {
      const photo = await prepareCoverPhoto(file);
      if (current !== generation || !dialog.open) return;
      draft = photo;
      status.textContent = 'Ajustez le cadrage si besoin, puis enregistrez.';
    } catch (error) {
      if (current !== generation || !dialog.open) return;
      console.error('Impossible de préparer la photo de couverture :', error);
      status.textContent = error.message;
    } finally {
      if (current === generation) {
        preparing = false;
        input.value = '';
        updateControls();
      }
    }
  });
  for (const slider of [x, y]) slider.addEventListener('input', () => {
    if (!draft || saving || preparing) return;
    draft = { ...draft, positionX: Number(x.value), positionY: Number(y.value) };
    updateControls();
  });
  preview.addEventListener('error', () => {
    if (!dialog.open || !draft) return;
    console.error("L'aperçu de la photo de couverture est illisible.");
    draft = null;
    status.textContent = 'Cette copie est illisible. Choisissez une autre photo ou retirez la copie enregistrée.';
    updateControls();
  });
  document.querySelector('#house-photo').addEventListener('error', () => {
    console.error('Illustration de Maison indisponible.');
    const notice = document.querySelector('#house-photo-status');
    notice.hidden = false;
    notice.textContent = "L'illustration de Maison est indisponible.";
  });
  async function persist(photo, message) {
    const target = equipmentTarget;
    saving = true;
    status.textContent = 'Enregistrement sur cet appareil…';
    updateControls();
    try {
      await updateEquipmentPhoto(photo, target, expectedUser);
    } catch (error) {
      console.error('Impossible de modifier la photo de couverture :', error);
      status.textContent = `La modification n'a pas pu être enregistrée : ${error.message}`;
      return;
    } finally {
      saving = false;
      updateControls();
    }
    dialog.close();
    initHouseView(parseHash().params);
    if (activeView === 'detail') {
      initEquipmentDetailView(parseHash().params.id);
      document.querySelector('[data-edit-equipment-photo]')?.focus();
    }
    showDemoNotice(message);
  }
  save.addEventListener('click', () => { if (draft && !saving && !preparing) void persist(draft, 'Photo enregistrée sur cet appareil.'); });
  remove.addEventListener('click', async () => {
    if (saving || preparing) return;
    const confirmed = await askConfirmation({
      eyebrow: "SUPPRESSION LOCALE",
      title: "Retirer votre photo ?",
      paragraphs: ["Votre photo sera retirée de cet appareil et le visuel par défaut réaffiché."],
      notes: ["L’original reste inchangé."],
      confirmLabel: "Retirer la photo",
      destructive: true
    });
    if (!confirmed || saving || preparing) return;
    void persist(null, 'Photo retirée. Le visuel par défaut est réaffiché.');
  });
}


function isProfileSettingsOpen() {
  return activeView === 'plus' && settingsSection === 'profile';
}

/** Portrait local facultatif, sinon initiale. Le portrait ne sert qu'à reconnaître la personne dans l'interface. */
function renderMemberAvatarContent(element, member) {
  const dataUrl = getMemberPortraitDataUrl(member);
  if (!dataUrl) {
    element.textContent = member?.avatar || getNameInitial(member?.name || '');
    return;
  }
  const image = document.createElement('img');
  image.alt = '';
  image.decoding = 'async';
  image.src = dataUrl;
  element.replaceChildren(image);
}

function renderFamilyMembers() {
  if (isProfileSettingsOpen()) renderProfileCircle();
  const memberList = document.querySelector('#member-list');
  if (!memberList) return;

  const members = getFamilyMembers();
  const currentUser = getCurrentUser();
  document.querySelector('#family-members-count').textContent = members.length ? `· ${members.length}` : '';

  if (members.length === 0) {
    memberList.innerHTML = `<div class="family-empty" style="grid-column:1/-1">
      <p style="color:var(--muted)">Aucun membre pour l’instant. Ajoutez un prénom, et un portrait si vous le souhaitez.</p>
      <button class="ui-button ui-button--primary" id="add-first-family-member" type="button">Ajouter un proche</button>
    </div>`;
    document.querySelector('#add-first-family-member').onclick = () => openMemberForm();
  } else {
    memberList.innerHTML = members.map(member => {
      const isCurrentUser = member.id === currentUser.id;
      return `<button type="button" class="dm-member" data-family-member="${escapeHtml(member.id)}" data-open-family-member="${escapeHtml(member.id)}"><span class="dm-portrait lg" data-member-portrait aria-hidden="true"></span><b>${escapeHtml(member.name)}</b>${isCurrentUser ? '<small>Vous</small>' : ''}</button>`;
    }).join('');
    memberList.querySelectorAll('[data-family-member]').forEach(card => {
      const member = members.find(entry => entry.id === card.dataset.familyMember);
      const portrait = card.querySelector('[data-member-portrait]');
      if (getMemberPortraitDataUrl(member)) renderMemberAvatarContent(portrait, member);
      else {
        portrait.classList.add('is-initial');
        portrait.textContent = getNameInitial(member.name || '');
      }
      card.addEventListener('click', () => showView('famille', { params: { screen: 'membre', id: member.id } }));
    });
  }
  renderMemoryGroups();
  refreshFamilyOrganiser();
}

function renderMemoryGroups() {
  const list = document.querySelector('#memory-group-list');
  if (!list) return;
  const groups = getMemoryGroups();
  const members = getFamilyMembers();
  document.querySelector('#memory-groups-count').textContent = `${groups.length} groupe${groups.length > 1 ? 's' : ''}`;
  const addButton = document.querySelector('#add-memory-group');
  addButton.onclick = () => openMemoryGroupDialog();
  addButton.disabled = members.length === 0;
  if (groups.length === 0) {
    list.innerHTML = '<li class="family-empty"><p>Aucun groupe pour le moment.</p></li>';
    return;
  }
  list.innerHTML = groups.map(group => {
    const names = group.memberIds.map(id => members.find(member => member.id === id)?.name).filter(Boolean);
    return `
      <li class="ui-card member-card" data-memory-group="${escapeHtml(group.id)}">
        <h3>${escapeHtml(group.label)}</h3>
        <p class="household-note">${names.length ? escapeHtml(names.join(', ')) : 'Aucun membre'}</p>
        <button type="button" class="ui-button ui-button--secondary" data-edit-memory-group="${escapeHtml(group.id)}" aria-label="Modifier le groupe ${escapeHtml(group.label)}">Modifier</button>
      </li>`;
  }).join('');
  list.querySelectorAll('[data-edit-memory-group]').forEach(button => {
    button.addEventListener('click', () => openMemoryGroupDialog(button.dataset.editMemoryGroup));
  });
}

// Créer, renommer, modifier les membres ou supprimer un groupe local ; la suppression ne touche ni personnes ni photos.
function openMemoryGroupDialog(groupId = null) {
  const group = groupId ? getMemoryGroups().find(entry => entry.id === groupId) : null;
  if (groupId && !group) return;
  const create = (tag, className, text) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  };
  const dialog = create('dialog', 'ui-dialog');
  dialog.id = 'memory-group-dialog';
  dialog.setAttribute('aria-labelledby', 'memory-group-title');
  const title = create('h2', '', group ? 'Modifier le groupe' : 'Créer un groupe');
  title.id = 'memory-group-title';
  const titleBlock = create('div');
  titleBlock.append(create('p', 'eyebrow', 'FAMILLE'), title);
  const closeButton = create('button', 'ui-dialog__close', '×');
  closeButton.type = 'button';
  closeButton.setAttribute('aria-label', 'Fermer le groupe');
  const header = create('div', 'ui-dialog__header');
  header.append(titleBlock, closeButton);

  const form = create('form', 'household-form');
  const labelField = create('div', 'field');
  const labelText = create('label', '', 'Nom du groupe');
  labelText.htmlFor = 'memory-group-label';
  const labelInput = create('input');
  labelInput.id = 'memory-group-label';
  labelInput.maxLength = 80;
  labelInput.required = true;
  labelInput.value = group?.label ?? '';
  labelField.append(labelText, labelInput);
  const fieldset = create('fieldset', 'field');
  fieldset.append(create('legend', '', 'Membres'));
  for (const member of getFamilyMembers()) {
    const label = create('label');
    const input = create('input');
    input.type = 'checkbox';
    input.name = 'memberIds';
    input.value = member.id;
    input.checked = group?.memberIds.includes(member.id) ?? false;
    label.append(input, ` ${member.name}`);
    fieldset.append(label);
  }
  const status = create('p', '');
  status.setAttribute('role', 'status');
  const actions = create('div', 'household-form-actions');
  if (group) {
    const deleteButton = create('button', 'ui-button ui-button--danger', 'Supprimer le groupe');
    deleteButton.type = 'button';
    deleteButton.addEventListener('click', async () => {
      const confirmed = await askConfirmation({
        eyebrow: 'FAMILLE',
        title: 'Supprimer ce groupe ?',
        paragraphs: [`Le groupe « ${group.label} » sera supprimé.`],
        notes: ['Les personnes et les photos ne sont pas supprimées.'],
        confirmLabel: 'Supprimer le groupe',
        destructive: true
      });
      if (!confirmed) return;
      try {
        await deleteMemoryGroup(group.id);
      } catch (error) {
        status.textContent = error.message;
        return;
      }
      dialog.close();
      renderMemoryGroups();
      showDemoNotice('Groupe supprimé');
    });
    actions.append(deleteButton);
  }
  const cancelButton = create('button', 'ui-button ui-button--secondary', 'Annuler');
  cancelButton.type = 'button';
  const submitButton = create('button', 'ui-button ui-button--primary', 'Enregistrer');
  submitButton.type = 'submit';
  actions.append(cancelButton, submitButton);
  form.append(labelField, fieldset, status, actions);
  dialog.append(header, form);
  document.body.append(dialog);

  closeButton.addEventListener('click', () => dialog.close());
  cancelButton.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const memberIds = [...form.querySelectorAll('input[name="memberIds"]:checked')].map(input => input.value);
    try {
      if (group) await updateMemoryGroup({ id: group.id, label: labelInput.value, memberIds });
      else await addMemoryGroup({ label: labelInput.value, memberIds });
    } catch (error) {
      status.textContent = error.message;
      return;
    }
    dialog.close();
    renderMemoryGroups();
    showDemoNotice(group ? 'Groupe modifié' : 'Groupe créé');
  });
  dialog.showModal();
  labelInput.focus();
}

function refreshUploadedDocumentsFromState() {
  const storedDocuments = getDocuments();
  for (let index = 0; index < uploadedDocuments.length; index += 1) {
    const storedDocument = storedDocuments.find(document => document.id === uploadedDocuments[index].id);
    if (storedDocument) uploadedDocuments[index] = storedDocument;
  }
}

function confirmMemberDeletion(id) {
  const member = getFamilyMembers().find(entry => entry.id === id);
  return askConfirmation({
    eyebrow: "FAMILLE",
    title: "Supprimer ce membre ?",
    paragraphs: [`« ${member?.name ?? "Ce membre"} » sera retiré de votre cercle.`],
    notes: ["Ses associations à vos photos seront effacées et ses rappels reviendront à vous. Vos photos et vos fichiers originaux restent inchangés."],
    confirmLabel: "Supprimer le membre",
    destructive: true
  });
}

const MERGE_FIELD_LABELS = { name: 'Nom', birthDate: 'Date de naissance' };

// Fusion confirmée : le profil source disparaît au profit du profil cible ; rien n'est écrit avant la confirmation finale.
function openMergeMemberDialog(sourceId) {
  const source = getFamilyMembers().find(member => member.id === sourceId);
  const targets = getFamilyMembers().filter(member => member.id !== sourceId);
  if (!source || targets.length === 0) return;
  const create = (tag, className, text) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  };
  const dialog = create('dialog', 'ui-dialog');
  dialog.id = 'merge-member-dialog';
  dialog.setAttribute('aria-labelledby', 'merge-member-title');
  const title = create('h2', '', `Fusionner « ${source.name} »`);
  title.id = 'merge-member-title';
  const titleBlock = create('div');
  titleBlock.append(create('p', 'eyebrow', 'FAMILLE'), title);
  const closeButton = create('button', 'ui-dialog__close', '×');
  closeButton.type = 'button';
  closeButton.setAttribute('aria-label', 'Fermer la fusion');
  const header = create('div', 'ui-dialog__header');
  header.append(titleBlock, closeButton);

  const form = create('form', 'household-form');
  const targetField = create('div', 'field');
  const targetLabel = create('label', '', 'Profil conservé');
  targetLabel.htmlFor = 'merge-target-select';
  const select = create('select');
  select.id = 'merge-target-select';
  select.append(...targets.map(member => {
    const option = create('option', '', member.name);
    option.value = member.id;
    return option;
  }));
  targetField.append(targetLabel, select);
  const conflictsBox = create('div');
  const impact = create('p', 'household-note');
  const faceNote = create('p', 'household-note',
    "Les autorisations et références d'identification ne sont pas fusionnées : le profil conservé devra être autorisé à nouveau. Vos photos et fichiers originaux restent inchangés. Le portrait du profil conservé est gardé ; celui du profil fusionné n'est repris que si le profil conservé n'en a pas.");
  const status = create('p', '');
  status.setAttribute('role', 'status');
  const cancelButton = create('button', 'ui-button ui-button--secondary', 'Annuler');
  cancelButton.type = 'button';
  const submitButton = create('button', 'ui-button ui-button--primary', 'Fusionner');
  submitButton.type = 'submit';
  const actions = create('div', 'household-form-actions');
  actions.append(cancelButton, submitButton);
  form.append(targetField, faceNote, conflictsBox, impact, status, actions);
  dialog.append(header, form);
  document.body.append(dialog);

  let conflicts = [];
  const refresh = () => {
    const target = getFamilyMembers().find(member => member.id === select.value);
    conflicts = previewMemberMerge(source, target, { currentUserId: getCurrentUser().id }).conflicts;
    conflictsBox.replaceChildren(...conflicts.map(({ field, source: sourceValue, target: targetValue }) => {
      const fieldset = create('fieldset', 'field');
      fieldset.dataset.mergeField = field;
      fieldset.append(create('legend', '', `${MERGE_FIELD_LABELS[field]} : quelle valeur conserver ?`));
      [['target', targetValue], ['source', sourceValue]].forEach(([choice, value]) => {
        const label = create('label');
        const input = create('input');
        input.type = 'radio';
        input.name = `merge-${field}`;
        input.value = choice;
        label.append(input, ` ${value}`);
        fieldset.append(label);
      });
      return fieldset;
    }));
    const photos = getDocuments().filter(document => isPhotoDocument(document) && document.photoAnnotations?.personIds?.includes(source.id)).length;
    const reminders = getAlerts().filter(alert => alert.assigneeId === source.id).length;
    impact.textContent = `${photos} photo${photos > 1 ? 's' : ''} et ${reminders} rappel${reminders > 1 ? 's' : ''} seront rattachés à « ${target.name} ».`;
  };
  select.addEventListener('change', refresh);
  refresh();

  closeButton.addEventListener('click', () => dialog.close());
  cancelButton.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const resolutions = {};
    for (const { field } of conflicts) {
      const checked = form.querySelector(`input[name="merge-${field}"]:checked`);
      if (!checked) {
        status.textContent = 'Choisissez la valeur à conserver pour chaque conflit.';
        return;
      }
      resolutions[field] = checked.value;
    }
    const target = getFamilyMembers().find(member => member.id === select.value);
    const confirmed = await askConfirmation({
      eyebrow: 'FAMILLE',
      title: 'Fusionner ces profils ?',
      paragraphs: [`« ${source.name} » sera fusionné dans « ${target.name} » et disparaîtra de votre cercle.`],
      notes: ["Cette action est définitive. Ses références d'identification seront purgées ; vos photos et fichiers originaux restent inchangés."],
      confirmLabel: 'Fusionner',
      destructive: true
    });
    if (!confirmed) return;
    try {
      await mergeFamilyMembers(source.id, target.id, resolutions);
    } catch (error) {
      console.error('Impossible de fusionner les profils :', error);
      status.textContent = error.message;
      return;
    }
    refreshUploadedDocumentsFromState();
    showDemoNotice(`Profils fusionnés dans ${target.name}`);
    dialog.close();
    renderFamilyMembers();
    if (document.querySelector('#manage-members-dialog')?.open) updateManageMembersList(target.id);
    if (activeView === 'vos-donnees') renderDataInventory(parseHash().params);
  });
  dialog.showModal();
}

function initAddMemberDialog() {
  const dialog = document.querySelector('#add-member-dialog');
  const form = document.querySelector('#add-member-form');
  const cancelBtn = document.querySelector('#cancel-add-member-dialog');
  const closeBtn = document.querySelector('#close-add-member-dialog');

  if (!dialog || !form) return;

  cancelBtn.addEventListener('click', () => dialog.close());
  closeBtn.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => memberPortraitState.cancel());
  document.querySelector('#member-portrait-choose').addEventListener('click', () => document.querySelector('#member-portrait-input').click());
  document.querySelector('#member-portrait-input').addEventListener('change', event => {
    const file = event.target.files?.[0];
    if (file) void memberPortraitState.choose(file);
  });
  document.querySelector('#member-portrait-remove').addEventListener('click', () => memberPortraitState.remove());
  document.querySelector('#member-name-input').addEventListener('input', () => memberPortraitState.refresh());

  const deleteBtn = document.querySelector('#delete-member-btn');
  if (deleteBtn) {
    deleteBtn.addEventListener('click', async () => {
      const id = document.querySelector('#member-id-input').value;
      if (id && await confirmMemberDeletion(id)) {
        try {
          await deleteFamilyMember(id);
          refreshUploadedDocumentsFromState();
          showDemoNotice('Membre supprimé');
          dialog.close();
          form.reset();
          renderFamilyMembers();
          attachAddMemberListener();
          if (isProfileSettingsOpen()) document.querySelector('#profile-add-member').focus();
          if (document.querySelector('#manage-members-dialog')?.open) updateManageMembersList(id);
          if (activeView === 'vos-donnees') renderDataInventory(parseHash().params);
        } catch (error) {
          console.error("Impossible de supprimer le membre :", error);
          document.querySelector('#member-form-status').textContent = error.message;
        }
      }
    });
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.querySelector('#member-id-input').value;
    const nameInput = document.querySelector('#member-name-input');
    const name = nameInput.value.trim();
    const birthDate = document.querySelector('#member-birth-date-input').value || null;
    const status = document.querySelector('#member-form-status');
    status.textContent = '';
    if (!name) {
      status.textContent = 'Indiquez le nom à afficher pour ce proche.';
      nameInput.focus();
      return;
    }

    try {
      const portrait = memberPortraitState.resolve();
      if (id) {
        const existingMember = getFamilyMembers().find(member => member.id === id);
        if (!existingMember) throw new Error("Ce membre n'existe plus.");
        await updateFamilyMember({
          ...existingMember,
          name,
          avatar: !existingMember.avatar || existingMember.avatar === getNameInitial(existingMember.name || '')
            ? getNameInitial(name) : existingMember.avatar,
          birthDate,
          portrait
        });
        showDemoNotice(`Membre modifié : ${name}`);
      } else {
        await addFamilyMember({
          id: `u-${Date.now()}`,
          name,
          role: 'Member',
          avatar: getNameInitial(name),
          access: 'limited',
          birthDate,
          portrait
        });
        showDemoNotice(`Membre ajouté : ${name}`);
      }
    } catch (error) {
      console.error("Impossible d'enregistrer le membre :", error);
      status.textContent = error.message;
      return;
    }

    dialog.close();
    form.reset();
    renderFamilyMembers(); // Refresh list
    attachAddMemberListener(); // Re-attach listener
    if (document.querySelector('#manage-members-dialog')?.open) {
      updateManageMembersList(id);
    } else if (isProfileSettingsOpen()) {
      const edited = id && document.querySelector(`[data-edit-profile-member="${CSS.escape(id)}"]`);
      (edited || document.querySelector('#profile-add-member')).focus();
    } else {
      document.querySelector('#manage-family-btn').focus();
    }
  });

  const birthDateInput = document.querySelector('#member-birth-date-input');
  if (birthDateInput) {
    const today = new Date();
    birthDateInput.max = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  }
}

// Add event listener to the add-member button after rendering
function attachAddMemberListener() {
  const addBtn = document.querySelector('#manage-family-btn');
  if (addBtn) {
    addBtn.onclick = () => openMemberForm();
  }
  const mergeRow = document.querySelector('#family-merge-members');
  if (mergeRow) mergeRow.onclick = () => openMergeMemberPicker();
}

// Choisit la fiche à fusionner puis ouvre la fusion existante, qui demande la fiche cible et la confirmation.
function openMergeMemberPicker() {
  const members = getFamilyMembers();
  const status = document.querySelector('#family-merge-status');
  if (members.length < 2) {
    if (status) status.textContent = 'Il faut au moins deux fiches pour en fusionner.';
    return;
  }
  const dialog = document.createElement('dialog');
  dialog.className = 'ui-dialog';
  dialog.id = 'merge-picker-dialog';
  dialog.setAttribute('aria-labelledby', 'merge-picker-title');
  const title = document.createElement('h2');
  title.id = 'merge-picker-title';
  title.textContent = 'Quelle fiche fusionner ?';
  const list = document.createElement('div');
  list.className = 'household-form';
  for (const member of members) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'ui-button ui-button--secondary';
    button.textContent = member.name;
    button.addEventListener('click', () => { dialog.close(); openMergeMemberDialog(member.id); });
    list.append(button);
  }
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.className = 'ui-button ui-button--text';
  cancel.textContent = 'Annuler';
  cancel.addEventListener('click', () => dialog.close());
  dialog.append(title, list, cancel);
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
}

function openMemberForm(member = null) {
  document.querySelector('#add-member-form').reset();
  document.querySelector('#member-id-input').value = member?.id || '';
  document.querySelector('#member-name-input').value = member?.name || '';
  document.querySelector('#member-birth-date-input').value = member?.birthDate || '';
  document.querySelector('#delete-member-btn').hidden = !member;
  document.querySelector('#member-form-status').textContent = '';
  document.querySelector('#add-member-title').textContent = member ? 'Modifier un membre' : 'Ajouter un membre';
  memberPortraitState.reset(member);
  document.querySelector('#add-member-dialog').showModal();
}

// Portrait facultatif d'un membre : brouillon local jusqu'à « Enregistrer ». Distinct de toute référence faciale.
const memberPortraitState = (() => {
  let edited = null;
  let draft; // undefined : inchangé ; null : retiré ; objet : nouvelle copie
  let generation = 0;
  let preparing = false;
  const el = id => document.querySelector(id);

  const currentPortrait = () => (draft === undefined
    ? (getMemberPortraitDataUrl(edited) ? edited.portrait : null)
    : draft);

  function refresh() {
    const portrait = currentPortrait();
    const name = el('#member-name-input').value;
    renderMemberAvatarContent(el('#member-portrait-preview'), { portrait, name, avatar: portrait ? null : getNameInitial(name) });
    el('#member-portrait-state').textContent = preparing
      ? 'Préparation locale du portrait…'
      : portrait
        ? (draft ? 'Nouveau portrait prêt : il sera enregistré avec la fiche.' : 'Portrait enregistré sur cet appareil.')
        : (draft === null ? 'Portrait retiré à l’enregistrement de la fiche.' : 'Aucun portrait : l’initiale du nom est affichée.');
    el('#member-portrait-choose').textContent = portrait ? 'Changer le portrait' : 'Ajouter un portrait';
    el('#member-portrait-choose').disabled = preparing;
    el('#member-portrait-remove').hidden = !portrait;
    el('#add-member-form [type="submit"]').disabled = preparing;
  }

  return {
    reset(member) {
      generation += 1;
      edited = member;
      draft = undefined;
      preparing = false;
      el('#member-portrait-input').value = '';
      refresh();
    },
    refresh,
    /** Valeur à enregistrer : un portrait valide ou `null`. */
    resolve: () => currentPortrait(),
    async choose(file) {
      const current = ++generation;
      preparing = true;
      refresh();
      try {
        const portrait = await prepareMemberPortrait(file);
        if (current !== generation) return;
        draft = portrait;
        el('#member-form-status').textContent = '';
      } catch (error) {
        if (current !== generation) return;
        console.error('Impossible de préparer le portrait :', error);
        el('#member-form-status').textContent = error.message;
      } finally {
        if (current === generation) {
          preparing = false;
          el('#member-portrait-input').value = '';
          refresh();
        }
      }
    },
    remove() {
      generation += 1;
      draft = null;
      preparing = false;
      refresh();
    },
    cancel() {
      generation += 1;
    }
  };
})();

function openManageMembersModal() {
  let modal = document.querySelector('#manage-members-dialog');
  if (!modal) {
    modal = document.createElement('dialog');
    modal.id = 'manage-members-dialog';
    modal.className = 'ui-dialog';
    modal.setAttribute('aria-labelledby', 'manage-members-title');
    modal.innerHTML = `
      <div class="ui-dialog__header">
        <div><p class="eyebrow">FAMILLE</p><h2 id="manage-members-title">Votre cercle familial</h2></div>
        <button class="ui-dialog__close" id="close-manage-members" type="button" aria-label="Fermer les membres" autofocus>×</button>
      </div>
      <p class="household-note">Ajoutez ou renommez les proches qui composent votre cercle.</p>
      <div class="household-form">
        <div id="manage-members-list"></div>
        <button class="ui-button ui-button--primary" id="open-add-member-from-manager" type="button">Ajouter un membre</button>
      </div>
    `;
    document.body.appendChild(modal);

    modal.querySelector('#close-manage-members').addEventListener('click', () => modal.close());
    modal.querySelector('#open-add-member-from-manager').addEventListener('click', () => {
      openMemberForm();
    });
  }

  updateManageMembersList();
  modal.showModal();
}

function updateManageMembersList(restoreFocusId = null) {
  const listContainer = document.querySelector('#manage-members-list');
  if (!listContainer) return;

  const members = getFamilyMembers();
  const currentUser = getCurrentUser();

  listContainer.innerHTML = members.map(member => {
    const isCurrentUser = member.id === currentUser.id;
    return `
      <div class="managed-member" data-member-id="${escapeHtml(member.id)}">
        <div class="managed-member-info">
          <div class="member-avatar" aria-hidden="true"></div>
          <div class="managed-member-copy">
            <strong>${escapeHtml(member.name)}</strong> ${isCurrentUser ? '<span class="member-you">Vous</span>' : ''}
          </div>
        </div>
        <div class="managed-member-actions">
          <button type="button" class="edit-member-item ui-button ui-button--secondary" data-id="${escapeHtml(member.id)}" aria-label="Modifier ${escapeHtml(member.name)}">Modifier</button>
          ${!isCurrentUser && members.length > 1 ? `<button type="button" class="merge-member-item ui-button ui-button--secondary" data-id="${escapeHtml(member.id)}" aria-label="Fusionner ${escapeHtml(member.name)} dans un autre profil">Fusionner</button>` : ''}
          ${!isCurrentUser ? `<button type="button" class="delete-member-item ui-button ui-button--danger" data-id="${escapeHtml(member.id)}" aria-label="Supprimer ${escapeHtml(member.name)}">Supprimer</button>` : ''}
        </div>
      </div>
    `;
  }).join('');
  listContainer.querySelectorAll('.managed-member').forEach(row => {
    renderMemberAvatarContent(row.querySelector('.member-avatar'), members.find(member => member.id === row.dataset.memberId));
  });
  if (restoreFocusId !== null) {
    const focusTarget = listContainer.querySelector(`.edit-member-item[data-id="${CSS.escape(restoreFocusId)}"]`)
      || document.querySelector('#open-add-member-from-manager');
    focusTarget.focus();
  }

  listContainer.querySelectorAll('.edit-member-item').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.id;
      const member = getFamilyMembers().find(m => m.id === id);
      if (member) {
        openMemberForm(member);
      }
    });
  });

  listContainer.querySelectorAll('.merge-member-item').forEach(btn => {
    btn.addEventListener('click', () => openMergeMemberDialog(btn.dataset.id));
  });

  listContainer.querySelectorAll('.delete-member-item').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.id;
      if (await confirmMemberDeletion(id)) {
        try {
          await deleteFamilyMember(id);
          refreshUploadedDocumentsFromState();
          showDemoNotice('Membre supprimé');
          updateManageMembersList(id);
          renderFamilyMembers();
          if (activeView === 'vos-donnees') renderDataInventory(parseHash().params);
        } catch (error) {
          console.error("Impossible de supprimer le membre :", error);
          showDemoNotice(`Suppression impossible : ${error.message}`);
        }
      }
    });
  });
}

/**
 * Initialize family view
 */
function initFamilyView() {
  renderFamilyMembers();
  attachAddMemberListener();
}

/** Affiche l'accueil de Famille ou l'un de ses sous-écrans ; le titre reçoit le focus à l'arrivée sur un sous-écran et au retour. */
function renderFamilyScreen(params = {}) {
  const screen = Object.hasOwn(FAMILY_SCREENS, params.screen) ? params.screen : 'home';
  const previous = familyScreen;
  familyScreen = screen;
  const view = document.querySelector('#view-famille');
  view.dataset.familyScreen = screen;
  view.querySelectorAll('[data-family-screen-panel]').forEach(panel => {
    panel.hidden = panel.dataset.familyScreenPanel !== screen;
  });
  if (screen === 'home') {
    familyMemberId = null;
    refreshFamilyOrganiser();
    if (previous !== 'home') document.querySelector('#family-title')?.focus({ preventScroll: true });
    return;
  }
  const panel = view.querySelector(`[data-family-screen-panel="${screen}"]`);
  const title = panel.querySelector('[data-family-screen-title]');
  let heading = FAMILY_SCREENS[screen].title;
  familyMemberId = null;
  if (screen === 'membre') {
    const member = getFamilyMembers().find(entry => entry.id === params.id);
    heading = member?.name || heading;
    panel.querySelector('[data-family-member-missing]').hidden = Boolean(member);
    panel.querySelector('[data-family-member-content]').replaceChildren();
    if (member) {
      familyMemberId = member.id;
      void renderFamilyMemberScreen(member.id);
    }
  }
  if (screen === 'identification' || screen === 'a-confirmer') {
    if (screen === 'identification') panel.querySelector('[data-family-identification-unavailable]').hidden = FACE_BUILD;
    void faceMounted?.refresh?.();
  }
  title.textContent = heading;
  panel.querySelector('[data-family-back] span').textContent = FAMILY_SCREENS[FAMILY_SCREENS[screen].back].title;
  document.title = `${heading} | Famili-IA`;
  title.focus({ preventScroll: true });
}

/** Ligne Identification (build d'évaluation seulement) et décompte des groupes de l'accueil de Famille. */
function refreshFamilyOrganiser() {
  refreshHomeFace();
  const groupCount = getMemoryGroups().length;
  const groupsLine = document.querySelector('#family-groups-row-count');
  if (groupsLine) groupsLine.textContent = groupCount ? formatCount(groupCount, 'groupe', 'groupes') : 'Regrouper des membres (exemple : Parents)';
  const row = document.querySelector('#family-open-identification');
  if (!row) return;
  row.hidden = !faceMounted?.session;
  const badge = document.querySelector('#family-identification-badge');
  badge.hidden = true;
  if (!faceMounted?.session) return;
  const session = faceMounted.session;
  void Promise.resolve(session.getReviewGroups()).then(groups => {
    const count = groups.reduce((sum, group) => sum + group.items.length, 0);
    badge.hidden = count === 0;
    badge.textContent = String(count);
    badge.setAttribute('aria-label', `${formatCount(count, 'photo à confirmer', 'photos à confirmer')}`);
  }).catch(() => {});
}

/** Rend la fiche d'un membre : photos par origine et actions ; l'identification n'est proposée qu'aux profils admissibles. */
async function renderFamilyMemberScreen(memberId) {
  const container = document.querySelector('[data-family-member-content]');
  const member = getFamilyMembers().find(entry => entry.id === memberId);
  if (!container || !member) return;
  const session = faceMounted?.session ?? null;
  let identification = null;
  let associations = [];
  if (session) {
    try {
      const entry = (await session.getMemberStatuses()).find(status => status.id === memberId);
      if (entry) identification = { ...describeMemberState(entry), authorization: entry.authorization, references: entry.references };
      associations = await session.listAssociations();
    } catch (error) {
      console.error("Impossible de lire l'état d'identification.", error);
    }
  }
  if (familyScreen !== 'membre' || familyMemberId !== memberId) return;
  const documents = getDocuments().filter(isPhotoDocument);
  renderMemberView(container, {
    member,
    groupNames: getMemoryGroups().filter(group => group.memberIds.includes(memberId)).map(group => group.label),
    identification,
    photos: selectMemberPhotos({ memberId, documents, associations }),
    thumbnailFor: item => getPhotoThumbnailDataUrl(item.document?.photoThumbnail) || null,
    renderAvatar: element => renderMemberAvatarContent(element, member),
    onOpenPhoto: item => openPhotoDetailsDialog(item.document),
    onEdit: () => openMemberForm(member),
    onRecognize: () => void openRecognizeSheet(memberId, false),
    onReplace: () => void openRecognizeSheet(memberId, true),
    onStop: () => void stopRecognizingMember(member)
  });
}

// Feuille « Reconnaître » (R4) : création ou remplacement de la photo de référence, puis mise à jour de la fiche.
async function openRecognizeSheet(memberId, replace) {
  if (!faceMounted?.openRecognize) return;
  const result = await faceMounted.openRecognize({ profileId: memberId, replace });
  if (result && familyScreen === 'membre' && familyMemberId === memberId) void renderFamilyMemberScreen(memberId);
  if (result) showDemoNotice(result.replaced ? 'Photo de référence remplacée.' : 'Famili-IA peut maintenant reconnaître cette personne.');
}

// « Arrêter de reconnaître » : retire l'autorisation et supprime références, identifications et corrections (FACE-028).
async function stopRecognizingMember(member) {
  const session = faceMounted?.session;
  if (!session) return;
  try {
    const impact = await session.describeWithdrawal(member.id);
    const confirmed = await confirmDestructiveSheet({
      title: `Arrêter de reconnaître ${member.name} ?`,
      items: [
        formatCount(impact.references, 'photo de référence', 'photos de référence'),
        formatCount(impact.identifications, 'photo reconnue (automatique ou confirmée)', 'photos reconnues (automatiques ou confirmées)'),
        `${formatCount(impact.corrections, 'correction faite par vous', 'corrections faites par vous')} : ces photos pourront être reproposées par une analyse future`,
        "L'autorisation de la personne : elle devra être donnée à nouveau pour recommencer"
      ],
      keep: "Ne sont pas supprimés : vos photos, vos annotations manuelles et l'image de la fiche.",
      confirmLabel: 'Supprimer'
    });
    if (!confirmed) return;
    const { errors } = await session.withdrawProfile(member.id);
    await faceMounted.refresh?.();
    showDemoNotice(errors.length
      ? 'La reconnaissance est arrêtée, mais la purge a échoué en partie : recommencez pour la reprendre.'
      : `Famili-IA ne reconnaît plus ${member.name}.`);
  } catch (error) {
    console.error("Impossible d'arrêter la reconnaissance.", error);
    showDemoNotice(error instanceof Error ? error.message : "L'arrêt de la reconnaissance a échoué.");
  }
  if (familyScreen === 'membre' && familyMemberId === member.id) void renderFamilyMemberScreen(member.id);
}

document.querySelector('#family-open-identification')?.addEventListener('click', () => {
  showView('famille', { params: { screen: 'identification' } });
});
document.addEventListener('click', event => {
  const target = event.target.closest('[data-family-go]');
  if (target) showView('famille', { params: { screen: target.dataset.familyGo } });
});

document.querySelectorAll('[data-family-back]').forEach(button => {
  button.addEventListener('click', () => {
    const target = familyBackTarget(familyScreen) ?? 'home';
    showView('famille', { params: target === 'home' ? {} : { screen: target } });
  });
});

/**
 * Initialize import view (drag & drop and file selection)
 */
function initImportView() {
  const dropZone = document.querySelector('#drop-zone');
  const importInput = document.querySelector('#import-input');
  const folderInput = document.querySelector('#folder-input');
  const cameraInput = document.querySelector('#camera-input');
  const folderSelectionHelp = document.querySelector('#folder-selection-help');
  const importOptions = document.querySelectorAll('.import-option');
  if (!dropZone || !importInput || !folderInput || !cameraInput || !importOptions) return;

  const isMobileDevice = Capacitor.isNativePlatform() || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  if (folderSelectionHelp) folderSelectionHelp.hidden = !isMobileDevice;

  document.querySelector('#choose-import-files').addEventListener('click', () => importInput.click());
  dropZone.addEventListener('click', (event) => {
    if (event.target === importInput || event.target.closest('button')) return;
    importInput.click();
  });

  // Drag and drop handling
  ['dragenter', 'dragover'].forEach(eventName => {
    dropZone.addEventListener(eventName, (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropZone.classList.add('is-dragover');
    });
  });

  ['dragleave', 'drop'].forEach(eventName => {
    dropZone.addEventListener(eventName, (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropZone.classList.remove('is-dragover');
    });
  });

  dropZone.addEventListener('drop', (e) => {
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      loadLocalFiles(files, importInput);
    }
  });

  importInput.addEventListener('change', (e) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      loadLocalFiles(files, importInput);
    }
  });

  folderInput.addEventListener('change', (e) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      loadLocalFiles(files, folderInput);
    }
  });

  cameraInput.addEventListener('change', (e) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      loadLocalFiles(files, cameraInput);
    }
  });

  // Gestion des boutons d'options d'import
  importOptions.forEach(option => {
    option.addEventListener('click', (e) => {
      const action = option.dataset.action;
      e.preventDefault();

      switch (action) {
        case 'camera':
          cameraInput.click();
          if (!isMobileDevice) {
            showDemoNotice("La capture directe est disponible depuis un appareil mobile.");
          }
          break;

        case 'folder':
          if (isMobileDevice || !('webkitdirectory' in folderInput)) {
            showDemoNotice("Sélectionnez plusieurs fichiers dans le dossier de votre choix.");
            importInput.click();
          } else {
            folderInput.click();
          }
          break;

        case 'manual':
          // Ouvrir un formulaire de saisie manuelle
          openManualEntryDialog();
          break;
      }
    });
  });
}

/**
 * Ouvre un dialoge de saisie manuelle de texte
 */
function openManualEntryDialog() {
  const returnFocus = document.activeElement;
  const documentId = `manual-${Date.now()}`;
  const dialog = document.createElement('dialog');
  dialog.id = 'manual-entry-dialog';
  dialog.className = 'ui-dialog';
  dialog.setAttribute('aria-labelledby', 'manual-entry-title');
  dialog.innerHTML = `
      <div class="ui-dialog__header">
        <div><p class="eyebrow">AJOUT LOCAL</p><h2 id="manual-entry-title">Saisie manuelle</h2></div>
        <button class="ui-dialog__close" type="button" data-close-manual aria-label="Fermer la saisie manuelle">×</button>
      </div>
      <p class="household-note">Une fiche texte sera enregistrée sur cet appareil, sans fichier PDF original.</p>
      <form id="manual-form" class="household-form">
        <div class="field">
          <label class="ui-label" for="manual-title">Titre du document</label>
          <input class="ui-input" type="text" id="manual-title" placeholder="Ex. : Facture électricité janvier" required autofocus>
        </div>
        <div class="field">
          <label class="ui-label" for="manual-type">Type de document</label>
          <select class="ui-input" id="manual-type">
            <option value="Facture">Facture</option>
            <option value="Garantie">Garantie</option>
            <option value="Contrat">Contrat</option>
            <option value="Notice">Notice</option>
            <option value="Quittance">Quittance</option>
            <option value="Attestation">Attestation</option>
            <option value="Ordonnance">Ordonnance</option>
            <option value="Courrier">Courrier</option>
            <option value="Certificat">Certificat</option>
            <option value="Autre">Autre</option>
          </select>
        </div>
        <div class="field">
          <label class="ui-label" for="manual-content">Contenu principal (facultatif)</label>
          <textarea class="ui-input" id="manual-content" rows="3"></textarea>
        </div>
        <p id="manual-form-status" role="status" aria-live="polite"></p>
        <div class="household-form-actions">
          <button type="button" class="ui-button ui-button--secondary" data-close-manual>Annuler</button>
          <button type="submit" class="ui-button ui-button--primary">Enregistrer</button>
        </div>
      </form>
  `;

  document.body.appendChild(dialog);
  dialog.showModal();
  dialog.addEventListener('close', () => {
    dialog.remove();
    if (returnFocus instanceof HTMLElement && returnFocus.isConnected) returnFocus.focus();
  }, { once: true });
  dialog.querySelectorAll('[data-close-manual]').forEach(button => {
    button.addEventListener('click', () => dialog.close());
  });

  // Gestion de la soumission
  dialog.querySelector('#manual-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = dialog.querySelector('#manual-title').value.trim();
    const type = document.querySelector('#manual-type').value;
    const content = document.querySelector('#manual-content').value;

    if (!title) {
      dialog.querySelector('#manual-form-status').textContent = "Veuillez entrer un titre pour le document.";
      dialog.querySelector('#manual-title').focus();
      return;
    }

    const context = parseDocument(content || `Document saisi manuellement : ${title}`, `${title}.pdf`);
    // Créer un document factice mais complet
    const newDoc = {
      id: documentId,
      name: `${title}.pdf`,
      type: type,
      date: new Date().toLocaleDateString('fr-FR'),
      keywords: title.toLowerCase(),
      summary: content || "Document saisi manuellement",
      content: content || `Document saisi manuellement : ${title}`,
      alertType: context.type,
      expiryDate: context.expiryDate,
      expiryDateEvidence: context.expiryDateEvidence,
      provider: context.provider,
      isLocal: true,
      sourceDir: "Saisie manuelle"
    };

    const submit = dialog.querySelector('[type="submit"]');
    submit.disabled = true;
    try {
      await addDocument(newDoc);
    } catch (error) {
      console.error("Impossible d'enregistrer la saisie manuelle :", error);
      dialog.querySelector('#manual-form-status').textContent = "L'enregistrement n'a pas pu être terminé. Réessayez.";
      submit.disabled = false;
      return;
    }
    uploadedDocuments.push(newDoc);
    refreshExperimentalIndex();

    dialog.close();
    setImportFeedback(`La fiche « ${title} » est enregistrée sur cet appareil. Retrouvez-la dans vos fichiers ou dans Recherche.`, 'success', 'Votre fiche a été ajoutée');
    showDemoNotice(`Document "${title}" créé avec succès (saisie manuelle).`);
  });
}

// Initialize the application
initHouseView();
initFamilyView();
initProfileHandlers();
initImportView();
void refreshLocalQwenAvailability();
initAssistantView();

if (FACE_BUILD) {
  void familyStateReady
    .then(() => import("./face-identification.js"))
    .then(({ mountFaceExperimental }) => mountFaceExperimental({
      root: document.querySelector("#face-experimental-root"),
      members: getFamilyMembers(),
      getMembers: getFamilyMembers,
      openMember: id => showView('famille', { params: { screen: 'membre', id } }),
      onChange: () => refreshFamilyOrganiser(),
      reviewRoot: document.querySelector('[data-family-review-content]'),
      onReview: () => showView('famille', { params: { screen: 'a-confirmer' } }),
      onLater: () => showView('famille', { params: { screen: 'identification' } }),
      persistAuthorization: setFaceAuthorization,
      guardNewUse: () => {
        const access = checkPremiumAccess("enrichment-person-suggestions", { rolloutEnabled: true });
        return { allowed: access.status === "granted", message: access.message };
      },
      getInventoryDocuments: () => {
        const documents = getDocuments();
        sessionPhotoProvider.retainOnly(documents.map(entry => entry.id));
        return documents;
      },
      assetProviders: photoAssetProviders,
      subscribeMemberDeleted: onFamilyMemberDeleted
    }))
    .then(mounted => {
      // Enrichissement facultatif de la mémoire familiale : lecture seule des associations confirmées.
      if (!mounted?.session) return;
      faceFeatureMounted = true;
      faceMounted = mounted;
      wireIdentificationSettings(mounted);
      refreshHomeFace();
      if (searchMode === 'photos') renderPhotoFilterChips();
      refreshFamilyOrganiser();
      faceAssociationsReader = () => mounted.session.listAssociations();
      void probeFaceVault();
      familyMemoryService = null;
      refreshExperimentalIndex();
    })
    .catch(error => {
      console.error("Impossible d'initialiser le parcours facial.", error);
      const root = document.querySelector("#face-experimental-root");
      if (!root) return;
      root.hidden = false;
      const status = document.createElement("p");
      status.className = "face-experimental__status";
      status.setAttribute("role", "alert");
      status.textContent = "Le parcours facial n'a pas pu être initialisé.";
      root.replaceChildren(status);
    });
}

function renderInventorySourceStatus() {
  const statuses = getSourceStatuses();
  const latest = statuses.filter(status => status.run).sort((left, right) =>
    Date.parse(right.run.finishedAt || right.run.startedAt) - Date.parse(left.run.finishedAt || left.run.startedAt))[0];
  const warning = document.querySelector('#data-source-warning');
  warning.hidden = sourceRunStorageErrors.size === 0;
  warning.textContent = warning.hidden ? '' : "Les états de source n'ont pas pu être lus ou enregistrés sur cet appareil ; leur fraîcheur n'est pas garantie.";
  document.querySelector('#data-last-check').textContent = latest
    ? `Dernier parcours connu · ${sourceName(latest.sourceId)} : ${latest.freshness}`
    : sourceRunStorageErrors.size
      ? 'Dernier contrôle indisponible.'
      : 'Dernier contrôle : aucun parcours de source enregistré.';
  for (const status of statuses) {
    const account = status.run?.accountRef ? ` Parcours du compte …${status.run.accountRef.slice(0, 16)}.` : '';
    document.querySelector(`#data-source-${status.sourceId}`).textContent =
      `${status.freshness}${account} ${status.access} ${status.scope}`;
  }
}


/**
 * Render data inventory for Vos données view
 * @param {Object} filters - Optional filters: { type, category }
 */
function inventoryCoverageKey(doc) {
  if (getInventorySource(doc) === 'demo') return 'demo';
  return isPhotoDocument(doc) ? 'photo' : getInventoryIndexStatus(doc);
}

function renderInventoryCoverage(docs, selected) {
  const counts = { text: 0, photo: 0, metadata: 0, demo: 0 };
  for (const doc of docs) counts[inventoryCoverageKey(doc)]++;
  const legend = document.querySelector('#inventory-legend');
  document.querySelector('#summary-total').textContent = String(selected ? counts[selected] : docs.length);
  document.querySelector('#coverage-label').textContent = selected ? inventoryCoverage[selected].label : 'dans l’inventaire';
  const meter = document.querySelector('#inventory-meter');
  let start = 0;
  for (const [key, { label, color }] of Object.entries(inventoryCoverage)) {
    let segment = meter.querySelector(`[data-segment="${key}"]`);
    if (!segment) {
      segment = meter.querySelector('.track').cloneNode(false);
      segment.removeAttribute('class');
      segment.dataset.segment = key;
      segment.setAttribute('pathLength', '100');
      segment.setAttribute('stroke', color);
      meter.append(segment);
    }
    const share = docs.length ? counts[key] / docs.length * 100 : 0;
    segment.setAttribute('stroke-dasharray', `${share} 100`);
    segment.setAttribute('stroke-dashoffset', String(-start));
    segment.classList.toggle('is-muted', Boolean(selected && key !== selected));
    start += share;
    let button = legend.querySelector(`[data-segment="${key}"]`);
    if (!button) {
      button = addTextElement(legend, 'button', '', label);
      button.type = 'button';
      button.dataset.segment = key;
      const swatch = document.createElement('i');
      swatch.style.backgroundColor = color;
      button.prepend(swatch);
      addTextElement(button, 'b', '', '');
    }
    button.hidden = key === 'demo' && !counts.demo && selected !== key;
    button.setAttribute('aria-pressed', String(selected === key));
    button.querySelector('b').textContent = String(counts[key]);
  }
}

function hasActiveInventoryScan() {
  return activeScanWorkers.size > 0 || Boolean(driveSelectionSettled || oneDriveScanSettled || dropboxScanSettled);
}

async function deleteInventoryCopy(doc) {
  const status = document.querySelector("#data-inventory-status");
  const setStatus = (message, state) => {
    if (!status) return;
    status.textContent = message;
    if (state) status.dataset.state = state;
    else delete status.dataset.state;
  };
  if (removingSessionFiles || hasActiveInventoryScan()) {
    setStatus("Attendez la fin de l’indexation avant de supprimer une copie.", "error");
    return;
  }

  const label = doc.name || doc.originalName || "Fichier sans nom";
  const source = getInventorySource(doc);
  const isPhoto = isPhotoDocument(doc);
  const originalLocation = source === "onedrive" ? "sur OneDrive"
    : source === "dropbox" ? "sur Dropbox"
      : source === "drive" ? "sur Google Drive"
        : "dans son emplacement d’origine";
  const confirmed = await askConfirmation({
    eyebrow: "SUPPRESSION LOCALE",
    title: "Supprimer cette copie ?",
    paragraphs: [isPhoto
      ? `La photo « ${label} », ses métadonnées et ses associations seront supprimées de Famili-IA sur cet appareil.`
      : `« ${label} » sera supprimé de vos données Famili-IA sur cet appareil.`],
    notes: [`L’original ${originalLocation} ne sera pas modifié.`],
    confirmLabel: "Supprimer la copie",
    destructive: true
  });
  if (!confirmed) return;
  if (removingSessionFiles || hasActiveInventoryScan()) {
    setStatus("Une indexation a démarré. Attendez sa fin avant de supprimer cette copie.", "error");
    return;
  }

  const documentIndex = uploadedDocuments.findIndex(file => file.id === doc.id);
  if (documentIndex < 0) {
    const error = new Error("La copie n’est plus présente dans l’inventaire Famili-IA.");
    console.error(`Impossible de supprimer la copie ${doc.id} :`, error);
    setStatus(error.message, "error");
    return;
  }

  removingSessionFiles = true;
  updateGoogleDriveButton();
  updateOneDriveActions();
  updateDropboxActions();
  let outcomeMessage = "";
  let outcomeState = "success";
  try {
    await deleteDocument(doc.id);
    if (doc.dropboxSource
      && doc.dropboxAccountFingerprint === dropboxResumeCheckpoint?.accountFingerprint) {
      dropboxResumeCheckpoint = null;
    }
    uploadedDocuments.splice(documentIndex, 1);
    refreshExperimentalIndex();
    updateClearFilesButtonsVisibility();
    outcomeMessage = `La copie « ${label} » a été supprimée de Famili-IA. L’original ${originalLocation} reste inchangé.`;
  } catch (error) {
    console.error(`Impossible de supprimer la copie ${doc.id} des données Famili-IA :`, error);
    outcomeState = "error";
    outcomeMessage = `Échec de la suppression de « ${label} » : ${error instanceof Error ? error.message : "Erreur inattendue"}`;
  } finally {
    removingSessionFiles = false;
    updateGoogleDriveButton();
    updateOneDriveActions();
    updateDropboxActions();
    renderDataInventory(inventoryFilters);
    setStatus(outcomeMessage, outcomeState);
    status?.setAttribute("tabindex", "-1");
    status?.focus();
  }
}

function renderDataInventory(filters = {}) {
  const dataList = document.querySelector('#data-inventory-list');
  if (!dataList) return;

  const demoFallback = uploadedDocuments.length === 0 ? documents : [];
  const allDocuments = mergeInventoryDocuments(demoFallback, uploadedDocuments);
  const counts = countInventorySources(allDocuments);
  const coverage = Object.hasOwn(inventoryCoverage, filters.coverage) ? filters.coverage : null;
  renderInventoryCoverage(allDocuments, coverage);
  document.querySelector('#summary-local').textContent = String(counts.local);
  document.querySelector('#summary-drive').textContent = String(counts.drive);
  document.querySelector('#summary-onedrive').textContent = String(counts.onedrive);
  document.querySelector('#summary-dropbox').textContent = String(counts.dropbox);
  document.querySelector('#summary-demo').textContent = String(counts.demo);
  const personalCount = counts.total - counts.demo;
  document.querySelector('#data-trust-status').textContent = personalCount
    ? `${personalCount} fichier${personalCount > 1 ? 's' : ''} enregistré${personalCount > 1 ? 's' : ''} dans Famili-IA.${counts.demo ? ` Les ${counts.demo} exemples intégrés restent distincts de vos fichiers.` : ''}`
    : counts.demo
      ? `Les ${counts.demo} éléments ci-dessous sont des exemples, pas vos fichiers.`
      : 'Ajoutez votre premier fichier pour le retrouver ici.';
  renderInventorySourceStatus();

  const docs = coverage ? allDocuments.filter(doc => inventoryCoverageKey(doc) === coverage)
    : filterInventoryDocuments(allDocuments, filters);
  document.querySelector('#data-inventory-status').textContent =
    `${docs.length} fichier${docs.length > 1 ? 's' : ''} affiché${docs.length > 1 ? 's' : ''} sur ${counts.total}`;

  const allPhotos = docs.length > 0 && docs.every(isPhotoDocument);
  const gallery = inventoryLayout === 'gallery' || (inventoryLayout === 'auto' && allPhotos);
  const viewKey = `${JSON.stringify(filters)}|${gallery}`;
  if (viewKey !== inventoryViewKey) {
    inventoryViewKey = viewKey;
    inventoryVisibleCount = INVENTORY_PAGE_SIZE;
  }
  inventoryFilters = filters;
  dataList.classList.toggle('data-list--gallery', gallery);
  document.querySelectorAll('[data-inventory-layout]').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.inventoryLayout === (gallery ? 'gallery' : 'list')));
  });
  const moreButton = document.querySelector('#data-inventory-more');
  const hiddenCount = Math.max(0, docs.length - inventoryVisibleCount);
  moreButton.hidden = hiddenCount === 0;
  moreButton.textContent = `Afficher plus (${hiddenCount} restant${hiddenCount > 1 ? 's' : ''})`;

  if (docs.length === 0) {
    dataList.replaceChildren();
    const emptyState = document.createElement('div');
    emptyState.className = 'empty-state';
    const message = document.createElement('p');
    message.textContent = counts.total
      ? 'Aucun fichier ne correspond à ces filtres. Vos autres fichiers restent disponibles.'
      : 'Ajoutez votre premier fichier pour le retrouver ici.';
    const clearButton = document.createElement('button');
    clearButton.className = 'ui-button ui-button--secondary';
    clearButton.type = 'button';
    if (counts.total) {
      clearButton.dataset.filterClear = '';
      clearButton.textContent = 'Afficher tous les fichiers';
    } else {
      clearButton.dataset.openView = 'importer';
      clearButton.textContent = 'Ajouter un fichier';
    }
    emptyState.append(message, clearButton);
    dataList.append(emptyState);
    return;
  }

  dataList.replaceChildren();
  docs.slice(0, inventoryVisibleCount).forEach((doc) => {
    const source = getInventorySource(doc);
    const sourceText = source === 'dropbox'
      ? `Dropbox · compte …${doc.dropboxAccountFingerprint?.slice(0, 16) || "inconnu"}`
      : source === 'onedrive'
      ? `OneDrive · ${formatOneDriveAccountFingerprint(doc.oneDriveAccountFingerprint)}`
      : source === 'drive'
      ? 'Google Drive'
      : source === 'local'
        ? doc.sourceDir && Capacitor.isNativePlatform() ? 'Stockage local' : 'Fichier local'
        : doc.driveDemo ? 'Drive simulé' : 'Démonstration';
    const row = document.createElement('div');
    row.className = 'inventory-card';
    row.dataset.documentId = doc.id;

    const info = document.createElement('button');
    info.type = 'button';
    info.className = 'invrow';
    const isPhoto = isPhotoDocument(doc);
    const label = doc.name || doc.originalName || 'Fichier sans nom';
    info.setAttribute('aria-label', `${isPhoto ? 'Voir le détail de' : 'Consulter'} ${label}`);
    info.addEventListener('click', () => openDocumentPreview(doc));
    const icon = document.createElement('span');
    const type = getInventoryTypeKey(doc);
    icon.className = `ic ${isPhoto ? 'mint' : type === 'contrat' ? 'peach' : type === 'facture' ? 'butter' : 'lilac'}`;
    icon.setAttribute('aria-hidden', 'true');
    icon.append(auroreIcon('file'));
    const thumbnail = gallery && isPhoto && getPhotoThumbnailDataUrl(doc.photoThumbnail);
    if (thumbnail) {
      const image = document.createElement('img');
      image.className = 'data-gallery-thumb';
      image.alt = '';
      image.loading = 'lazy';
      image.src = thumbnail;
      info.append(image);
    } else {
      info.append(icon);
    }

    const details = document.createElement('span');
    details.className = 'inventory-details';
    const name = document.createElement('b');
    name.textContent = label;
    const meta = document.createElement('span');
    meta.className = 'tags';
    const typeBadge = document.createElement('span');
    typeBadge.textContent = doc.type || 'Document';
    const sourceBadge = document.createElement('span');
    sourceBadge.textContent = sourceText;
    const indexStatus = inventoryCoverageKey(doc);
    const indexBadge = document.createElement('span');
    indexBadge.className = indexStatus === 'text' ? 't-ok' : indexStatus === 'metadata' ? 't-meta' : '';
    indexBadge.textContent = inventoryCoverage[indexStatus].label;
    const date = document.createElement('small');
    date.textContent = [Number.isFinite(doc.size) ? `${Math.ceil(doc.size / 1024)} Ko` : '', doc.date || 'Date non renseignée'].filter(Boolean).join(' · ');
    meta.append(typeBadge, sourceBadge, indexBadge);
    details.append(name, meta, date);
    if (isPhoto) {
      const currentAnnotations = doc.photoAnnotations;
      const memberIds = Array.isArray(currentAnnotations?.personIds) ? currentAnnotations.personIds : [];
      const eventTags = Array.isArray(currentAnnotations?.eventTags) ? currentAnnotations.eventTags : [];
      const memberNames = getFamilyMembers()
        .filter(member => memberIds.includes(member.id))
        .map(member => member.name);
      const annotationSummary = document.createElement('small');
      annotationSummary.textContent = [
        memberNames.length ? `Membres : ${memberNames.join(', ')}` : '',
        eventTags.length ? `Événements : ${eventTags.join(', ')}` : '',
        currentAnnotations?.placeSource === 'user' && currentAnnotations.placeLabel
          ? `Lieu : ${currentAnnotations.placeLabel}`
          : ''
      ].filter(Boolean).join(' · ') || 'Aucune association manuelle';
      details.append(annotationSummary);
    }
    info.append(details, auroreIcon('go'));
    row.append(info);

    const actions = document.createElement('div');
    actions.className = 'inventory-card-actions';
    if (isPhoto) {
      const associateButton = document.createElement('button');
      associateButton.className = 'ui-button ui-button--secondary inventory-card-action';
      associateButton.type = 'button';
      associateButton.dataset.photoAnnotations = '';
      associateButton.setAttribute('aria-label', `Associer des membres ou événements à ${doc.name}`);
      associateButton.title = 'Associer des membres ou événements';
      associateButton.append(auroreIcon('link'));
      associateButton.addEventListener('click', () => {
        try {
          openPhotoAnnotationsDialog(doc);
        } catch (error) {
          console.error("Impossible d'ouvrir les associations de la photo :", error);
          showDemoNotice(error.message);
        }
      });
      actions.append(associateButton);
    }
    if (source !== 'demo') {
      const deleteButton = document.createElement('button');
      deleteButton.className = 'ui-button ui-button--danger inventory-card-action';
      deleteButton.type = 'button';
      deleteButton.setAttribute('aria-label', `Supprimer la copie de ${label} de Famili-IA`);
      deleteButton.title = 'Supprimer la copie de Famili-IA';
      deleteButton.append(auroreIcon('trash'));
      deleteButton.addEventListener('click', () => { void deleteInventoryCopy(doc); });
      actions.append(deleteButton);
    }
    if (actions.childElementCount) row.append(actions);
    dataList.append(row);
  });
}

function initUnifiedPhotoResults() {
  const status = document.querySelector('#moments-life-search-status');
  const results = document.querySelector('#moments-life-search-results');
  const sourceSummary = document.querySelector('#moments-life-source-summary');
  const sourceList = document.querySelector('#moments-life-source-list');
  const pagination = document.querySelector('#moments-life-pagination');
  const groupingControls = document.querySelector('#moments-life-grouping-controls');
  const groupingSelect = document.querySelector('#moments-life-grouping');
  const previousPageButton = document.querySelector('#moments-life-previous-page');
  const nextPageButton = document.querySelector('#moments-life-next-page');
  const pageStatus = document.querySelector('#moments-life-page-status');
  const actions = document.querySelector('#moments-life-search-actions');
  const correctAnnotationsButton = document.querySelector('#moments-life-correct-annotations');
  const selectionToolbar = document.querySelector('#moments-life-selection-toolbar');
  const selectPageCheckbox = document.querySelector('#moments-life-select-page');
  const selectionStatus = document.querySelector('#moments-life-selection-status');
  const deleteSelectedButton = document.querySelector('#moments-life-delete-selected');
  const deleteDialog = document.querySelector('#photo-delete-confirmation');
  const deleteDescription = document.querySelector('#photo-delete-description');
  const deleteStatus = document.querySelector('#photo-delete-status');
  const confirmDeleteButton = document.querySelector('#confirm-photo-delete');
  const selectedPhotoIds = new Set();
  if (!status || !results) return () => {};

  const pageSize = 24;
  let photoResults = [];
  let currentPage = 0;
  let thumbnailObserver = null;

  function getCurrentPageResults() {
    const start = currentPage * pageSize;
    return photoResults.slice(start, start + pageSize);
  }

  function updateSelectionUI() {
    const currentPageIds = getCurrentPageResults()
      .filter(item => !item.photo.photoVisionPoc)
      .map(item => item.photo.id);
    const selectedOnPage = currentPageIds.filter(id => selectedPhotoIds.has(id)).length;
    if (selectionToolbar) selectionToolbar.hidden = photoResults.length === 0;
    if (selectPageCheckbox) {
      selectPageCheckbox.checked = currentPageIds.length > 0 && selectedOnPage === currentPageIds.length;
      selectPageCheckbox.indeterminate = selectedOnPage > 0 && selectedOnPage < currentPageIds.length;
      selectPageCheckbox.disabled = currentPageIds.length === 0;
    }
    if (selectionStatus) {
      const count = selectedPhotoIds.size;
      selectionStatus.textContent = count === 0
        ? 'Aucune photo sélectionnée'
        : `${count} photo${count === 1 ? '' : 's'} sélectionnée${count === 1 ? '' : 's'}`;
    }
    if (deleteSelectedButton) deleteSelectedButton.disabled = selectedPhotoIds.size === 0;
    results.querySelectorAll('[data-photo-select]').forEach(checkbox => {
      checkbox.checked = selectedPhotoIds.has(checkbox.value);
    });
  }

  function observeThumbnail(image) {
    if (image.hasAttribute('src') || !image.dataset.thumbnail) return;
    if (thumbnailObserver) thumbnailObserver.observe(image);
    else image.src = image.dataset.thumbnail;
  }

  function suspendThumbnails() {
    thumbnailObserver?.disconnect();
    thumbnailObserver = null;
    results.querySelectorAll('img[data-thumbnail]').forEach(image => image.removeAttribute('src'));
  }

  function resumeThumbnails() {
    if (results.closest('[data-view]')?.hidden) return;
    thumbnailObserver?.disconnect();
    thumbnailObserver = typeof IntersectionObserver === 'function'
      ? new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.src = entry.target.dataset.thumbnail;
          thumbnailObserver.unobserve(entry.target);
        }
      }, { rootMargin: '160px' })
      : null;
    results.querySelectorAll('img[data-thumbnail]').forEach(observeThumbnail);
  }

  function clearResults() {
    suspendThumbnails();
    const offersButton = document.querySelector('#moments-life-open-offers');
    if (offersButton) offersButton.hidden = true;
    results.replaceChildren();
    results.hidden = true;
    sourceSummary.hidden = true;
    sourceList.replaceChildren();
    photoResults = [];
    currentPage = 0;
    if (previousPageButton) previousPageButton.hidden = true;
    if (nextPageButton) nextPageButton.hidden = true;
    if (pageStatus) pageStatus.textContent = '';
    if (pagination) pagination.hidden = true;
    if (groupingControls) groupingControls.hidden = true;
    if (actions) actions.hidden = true;
    selectedPhotoIds.clear();
    if (selectPageCheckbox) {
      selectPageCheckbox.checked = false;
      selectPageCheckbox.indeterminate = false;
    }
    updateSelectionUI();
  }

  function openPhotoDeleteConfirmation() {
    if (!deleteDialog || !deleteDescription || !deleteStatus || selectedPhotoIds.size === 0) return;
    deleteDescription.textContent = `${selectedPhotoIds.size} photo${selectedPhotoIds.size === 1 ? '' : 's'} et leurs vignettes, métadonnées et annotations seront supprimées de Famili-IA.`;
    deleteStatus.hidden = true;
    deleteStatus.textContent = '';
    deleteStatus.removeAttribute('data-state');
    deleteDialog.showModal();
  }

  function renderPhotoResult(item) {
    const row = document.createElement('li');
    row.className = 'ui-card moments-life-result';
    const visionPoc = item.photo.photoVisionPoc;
    if (!visionPoc) {
      const selectionLabel = document.createElement('label');
      selectionLabel.className = 'moments-life-photo-select';
      const selectionCheckbox = document.createElement('input');
      selectionCheckbox.type = 'checkbox';
      selectionCheckbox.value = item.photo.id;
      selectionCheckbox.dataset.photoSelect = '';
      selectionCheckbox.checked = selectedPhotoIds.has(item.photo.id);
      selectionCheckbox.setAttribute('aria-label', `Sélectionner ${item.photo.name || item.photo.originalName || 'la photo'} pour suppression`);
      const selectionCopy = document.createElement('span');
      selectionCopy.textContent = 'Sélectionner';
      selectionLabel.append(selectionCheckbox, selectionCopy);
      row.append(selectionLabel);
    } else {
      const preview = document.createElement('img');
      preview.className = 'moments-life-thumbnail';
      preview.src = `${import.meta.env.BASE_URL}${visionPoc.source.assetPath}`;
      preview.alt = "Image synthétique du POC, non enregistrée";
      row.append(preview);
    }

    const thumbnailDataUrl = getPhotoThumbnailDataUrl(item.photo.photoThumbnail);
    if (thumbnailDataUrl) {
      row.classList.add('moments-life-result--with-thumbnail');
      const thumbnail = document.createElement('img');
      thumbnail.className = 'moments-life-thumbnail';
      thumbnail.alt = `Aperçu de ${item.photo.name || item.photo.originalName || 'la photo'}`;
      thumbnail.loading = 'lazy';
      thumbnail.decoding = 'async';
      thumbnail.dataset.thumbnail = thumbnailDataUrl;
      row.append(thumbnail);
    }

    const title = document.createElement('strong');
    title.textContent = `${item.rank}. ${item.photo.name || item.photo.originalName || 'Photo sans nom'}`;
    row.append(title);

    const dateInfo = getPhotoTimelineDateInfo(item.photo);
    addTextElement(row, 'span', 'search-photo-date', getTimelineDateLabel(dateInfo));
    addTextElement(row, 'span', 'search-result-origin', `Source de la copie : ${item.sourceLabel} · accès à l'original non garanti`);
    if (visionPoc) {
      addTextElement(row, 'p', 'photo-vision-poc__badge', "Proposition du modèle SmolVLM-256M-Instruct Q4 — à vérifier, non persistée");
      addTextElement(row, 'p', 'photo-vision-poc__caption', `Description : ${visionPoc.caption}`);
      addTextElement(row, 'p', 'photo-vision-poc__keywords', `Mots-clés : ${visionPoc.keywords.join(", ") || "aucun libellé produit"}`);
    }
    if (item.memory) {
      if (item.memory.faceOnly) {
        addTextElement(row, 'span', 'memory-result-badge', "Identifiée par Famili-IA, sans annotation manuelle de cette personne");
      }
      const why = addTextElement(row, 'ul', 'memory-result-reasons', '');
      why.setAttribute('aria-label', 'Pourquoi cette photo correspond');
      for (const line of item.memory.lines) {
        const reason = addTextElement(why, 'li', `memory-result-reason memory-result-reason--${line.kind}`, '');
        addTextElement(reason, 'span', '', line.text);
        if (line.provenanceLabel) addTextElement(reason, 'em', `memory-provenance memory-provenance--${line.provenanceKind}`, line.provenanceLabel);
        if (line.action) {
          const follow = addTextElement(reason, 'button', 'ui-button ui-button--text', `Voir : ${line.action.label}`);
          follow.type = 'button';
          follow.dataset.memoryAction = line.action.type;
          follow.setAttribute('aria-label', `Rechercher les photos : ${line.action.label}`);
          follow.addEventListener('click', () => search(line.action.query));
          if (['person', 'group'].includes(line.action.type)) {
            const family = addTextElement(reason, 'button', 'ui-button ui-button--text', 'Famille');
            family.type = 'button';
            family.setAttribute('aria-label', `Ouvrir ${line.action.label} dans Famille`);
            family.addEventListener('click', () => showView('famille'));
          }
        }
      }
    }
    const provenance = addTextElement(row, 'details', 'search-result-details', '');
    addTextElement(provenance, 'summary', '', 'Provenance et annotations');
    const details = [getTimelineDateLabel(dateInfo)];
    details.push(`Source de la copie : ${item.sourceLabel}`);
    details.push(`Emplacement enregistré : ${typeof item.photo.sourceDir === 'string' && item.photo.sourceDir.trim() ? item.photo.sourceDir : 'non disponible'}`);
    details.push(`Dernière vérification de la copie : ${item.lastCheck || 'inconnue'}. Accès actuel à l'original non vérifié.`);
    if (visionPoc) {
      details.push(`Origine : sortie du modèle ${visionPoc.modelId}, révision ${visionPoc.modelVersion}.`);
      details.push(`Tâches : ${visionPoc.tasks.join(", ")}.`);
      details.push(`Photo source : ${visionPoc.source.sourceId}/${visionPoc.source.itemId}, ${visionPoc.source.contentHash}.`);
      details.push("Description et mots-clés sont des propositions du modèle, pas des preuves ni des annotations humaines.");
    }
    const importedAt = item.photo.importedAt;
    details.push(importedAt ? `Importée dans Famili-IA : ${importedAt.slice(0, 10)}` : "Date d'import : indisponible");
    const annotation = item.photo.photoAnnotations;
    const memberNames = getFamilyMembers()
      .filter(member => annotation?.personIds?.includes(member.id))
      .map(member => member.name);
    details.push(memberNames.length ? `Membres associés (saisie manuelle) : ${memberNames.join(', ')}` : 'Aucun membre associé manuellement');
    if (annotation?.placeSource === 'user' && annotation.placeLabel) {
      details.push(`Lieu saisi manuellement : ${annotation.placeLabel}`);
    }
    const eventTags = annotation?.eventTags ?? item.photo.eventTags ?? [];
    if (Array.isArray(eventTags) && eventTags.length > 0) {
      details.push(`Événements saisis : ${eventTags.filter(tag => typeof tag === 'string').join(', ')}`);
    }
    for (const detailText of details) {
      addTextElement(provenance, 'p', '', detailText);
    }
    if (item.memory) {
      addTextElement(provenance, 'p', '', `Confiance : ${item.memory.confidence.label}.`);
      for (const reason of item.memory.confidence.reasons) addTextElement(provenance, 'p', '', reason);
    }

    const criteria = item.reasons.map(reason => reason.phrase).filter(Boolean).join(', ');
    const metadata = document.createElement('span');
    metadata.className = 'moments-life-confidence';
    metadata.textContent = criteria
      ? `Critères interprétés : ${criteria}`
      : 'Métadonnées et annotations explicites indexées dans Famili-IA.';
    row.append(metadata);

    if (!visionPoc) {
      const actions = document.createElement('div');
      actions.className = 'moments-life-result-actions';
      const openButton = document.createElement('button');
      openButton.type = 'button';
      openButton.className = 'ui-button ui-button--secondary';
      openButton.textContent = 'Détail';
      openButton.setAttribute('aria-label', `Voir le détail de ${item.photo.name || item.photo.originalName || 'la photo'}`);
      openButton.addEventListener('click', () => openPhotoDetailsDialog(item.photo, item.memory));
      const correctButton = document.createElement('button');
      correctButton.type = 'button';
      correctButton.className = 'ui-button ui-button--secondary';
      correctButton.textContent = 'Corriger les annotations';
      correctButton.dataset.correctPhoto = item.photo.id;
      correctButton.addEventListener('click', () => openPhotoAnnotationsDialog(item.photo));
      actions.append(openButton, correctButton);
      if (getInventorySource(item.photo) === "onedrive") addOneDriveOriginalAction(actions, item.photo);
      row.append(actions);
    }
    return row;
  }

  function renderResultsPage() {
    suspendThumbnails();
    results.replaceChildren();
    const start = currentPage * pageSize;
    const pageResults = photoResults.slice(start, start + pageSize);
    const groups = groupPhotosForTimeline(pageResults, groupingSelect?.value || "day");
    for (const group of groups) {
      const groupItem = document.createElement('li');
      groupItem.className = `moments-life-timeline-group moments-life-timeline-group--${group.kind}`;
      const heading = document.createElement('h3');
      heading.textContent = group.label;
      groupItem.append(heading);
      const entries = document.createElement('ol');
      entries.className = 'moments-life-timeline-entries';
      for (const entry of group.entries) {
        entries.append(renderPhotoResult(entry.result));
      }
      groupItem.append(entries);
      results.append(groupItem);
    }

    const pageCount = Math.ceil(photoResults.length / pageSize);
    results.hidden = pageResults.length === 0;
    if (previousPageButton) previousPageButton.hidden = currentPage === 0;
    if (nextPageButton) nextPageButton.hidden = currentPage >= pageCount - 1;
    if (pageStatus) pageStatus.textContent = pageCount > 1 ? `Page ${currentPage + 1} sur ${pageCount}` : '';
    if (pagination) pagination.hidden = pageCount <= 1;
    if (groupingControls) groupingControls.hidden = photoResults.length === 0;
    updateSelectionUI();
    resumeThumbnails();
    if (pendingMemoryFocusPhotoId !== null) {
      const target = results.querySelector(`[data-correct-photo="${CSS.escape(pendingMemoryFocusPhotoId)}"]`) ?? status;
      pendingMemoryFocusPhotoId = null;
      target.focus();
    }
  }

  // Résultats du service de mémoire familiale : mêmes cartes et même timeline que le parcours
  // multi-sources, avec en plus la provenance, les données utilisées et les limites de couverture.
  function showMemoryResults(result, plan) {
    clearResults();
    const panel = document.querySelector('#moments-life-search');
    const summary = document.querySelector('#moments-life-memory-summary');
    const used = document.querySelector('#moments-life-memory-used');
    const face = document.querySelector('#moments-life-memory-face');
    const limits = document.querySelector('#moments-life-memory-limits');
    panel.hidden = false;
    summary.hidden = true;
    if (result.status === 'locked') {
      // Fonction Premium non disponible avec ce droit : motif et accès à l'offre, sans toucher aux données.
      status.textContent = describeMemoryLock(result);
      document.querySelector('#moments-life-open-offers').hidden = false;
      return;
    }
    if (result.status === 'invalid') {
      status.textContent = 'Cette recherche ne peut pas être exécutée : une personne ou un groupe a changé. Reformulez la question.';
      return;
    }
    const coverage = describeMemoryCoverage(result);
    used.replaceChildren(...coverage.usedData.map(text => {
      const item = document.createElement('li');
      item.textContent = text;
      return item;
    }));
    face.textContent = [coverage.faceNote, coverage.faceOnlyNote].filter(Boolean).join(' ');
    face.hidden = !face.textContent;
    limits.replaceChildren(...coverage.limits.map(text => {
      const item = document.createElement('li');
      item.textContent = text;
      return item;
    }));
    summary.hidden = false;
    if (result.status === 'not-found') {
      status.textContent = `Aucun souvenir ne correspond à ces critères. ${coverage.indexedNote}`;
      return;
    }
    const recordsByIdentity = new Map(experimentalIndex.getAllRecords().map(record =>
      [JSON.stringify([record.sourceId, record.accountRef, record.itemId]), record]));
    const identityOf = photo => [INDEX_SOURCES[getInventorySource(photo)], getInventoryAccountRef(photo) ?? null];
    photoResults = toTimelineItems(result, {
      members: getFamilyMembers(),
      groups: getMemoryGroups(),
      explanations: plan.explanations,
      sourceLabelFor: photo => summarizePhotoSources([{ sourceId: identityOf(photo)[0], accountRef: identityOf(photo)[1], itemId: photo.id }])[0].label,
      lastCheckFor: photo => recordsByIdentity.get(JSON.stringify([...identityOf(photo), photo.id]))?.lastCheck
    });
    const criteria = plan.explanations.map(item => item.phrase).filter(Boolean).join(', ');
    status.textContent = `${coverage.summary}${criteria ? ` Critères : ${criteria}.` : ''}`;
    if (actions) actions.hidden = false;
    renderResultsPage();
  }

  suspendPhotoThumbnailRendering = suspendThumbnails;
  resumePhotoThumbnailRendering = resumeThumbnails;

  previousPageButton?.addEventListener('click', () => {
    if (currentPage === 0) return;
    currentPage -= 1;
    renderResultsPage();
  });
  nextPageButton?.addEventListener('click', () => {
    if ((currentPage + 1) * pageSize >= photoResults.length) return;
    currentPage += 1;
    renderResultsPage();
  });
  selectPageCheckbox?.addEventListener('change', () => {
    for (const item of getCurrentPageResults()) {
      if (selectPageCheckbox.checked) selectedPhotoIds.add(item.photo.id);
      else selectedPhotoIds.delete(item.photo.id);
    }
    updateSelectionUI();
  });
  results.addEventListener('change', event => {
    const checkbox = event.target.closest('[data-photo-select]');
    if (!checkbox) return;
    if (checkbox.checked) selectedPhotoIds.add(checkbox.value);
    else selectedPhotoIds.delete(checkbox.value);
    updateSelectionUI();
  });
  deleteSelectedButton?.addEventListener('click', openPhotoDeleteConfirmation);

  const closeDeleteDialog = () => {
    if (confirmDeleteButton?.disabled) return;
    if (deleteDialog?.open) deleteDialog.close();
  };
  document.querySelector('#close-photo-delete')?.addEventListener('click', closeDeleteDialog);
  document.querySelector('#cancel-photo-delete')?.addEventListener('click', closeDeleteDialog);
  deleteDialog?.addEventListener('cancel', event => {
    if (confirmDeleteButton?.disabled) event.preventDefault();
  });
  confirmDeleteButton?.addEventListener('click', async () => {
    if (selectedPhotoIds.size === 0 || !deleteStatus || !confirmDeleteButton) return;
    confirmDeleteButton.disabled = true;
    const cancelButton = document.querySelector('#cancel-photo-delete');
    const closeButton = document.querySelector('#close-photo-delete');
    if (cancelButton) cancelButton.disabled = true;
    if (closeButton) closeButton.disabled = true;
    deleteStatus.hidden = true;

    let deletedCount = 0;
    const failed = [];
    for (const id of [...selectedPhotoIds]) {
      const photo = photoResults.find(item => item.photo.id === id)?.photo;
      if (!photo || !isPhotoDocument(photo)) {
        selectedPhotoIds.delete(id);
        continue;
      }
      try {
        await deleteDocument(id);
        if (photo.dropboxSource
          && photo.dropboxAccountFingerprint === dropboxResumeCheckpoint?.accountFingerprint) {
          dropboxResumeCheckpoint = null;
          updateDropboxActions();
        }
        for (let index = uploadedDocuments.length - 1; index >= 0; index -= 1) {
          if (uploadedDocuments[index].id === id) uploadedDocuments.splice(index, 1);
        }
        selectedPhotoIds.delete(id);
        photoResults = photoResults.filter(item => item.photo.id !== id);
        deletedCount += 1;
      } catch (error) {
        console.error(`Impossible de supprimer la photo ${id} des données Famili-IA :`, error);
        failed.push(error instanceof Error ? error.message : 'Erreur inattendue');
      }
    }

    currentPage = Math.min(currentPage, Math.max(0, Math.ceil(photoResults.length / pageSize) - 1));
    renderResultsPage();
    refreshExperimentalIndex();
    if (deletedCount > 0) {
      status.textContent = `${deletedCount} photo${deletedCount === 1 ? '' : 's'} supprimée${deletedCount === 1 ? '' : 's'} de Famili-IA. Les fichiers originaux sont préservés.`;
    }
    if (failed.length > 0) {
      deleteStatus.textContent = `${deletedCount} photo${deletedCount === 1 ? '' : 's'} supprimée${deletedCount === 1 ? '' : 's'} ; ${failed.length} suppression${failed.length === 1 ? '' : 's'} a échoué. ${failed.join(' ')}`;
      deleteStatus.dataset.state = 'error';
      deleteStatus.hidden = false;
      confirmDeleteButton.disabled = false;
      if (cancelButton) cancelButton.disabled = false;
      if (closeButton) closeButton.disabled = false;
      updateSelectionUI();
      return;
    }

    deleteDialog.close();
    confirmDeleteButton.disabled = false;
    if (cancelButton) cancelButton.disabled = false;
    if (closeButton) closeButton.disabled = false;
  });

  groupingSelect?.addEventListener('change', () => {
    currentPage = 0;
    renderResultsPage();
  });

  correctAnnotationsButton?.addEventListener('click', () => {
    showView('vos-donnees', { params: { category: 'Images' } });
  });
  document.querySelector('#moments-life-open-offers')?.addEventListener('click', openSubscriptionPanel);

  const renderPhotoMatches = (matches, request = {}, documentsByMatch = new Map()) => {
    document.querySelector('#moments-life-memory-summary').hidden = true;
    clearResults();
    const sourceGroups = summarizePhotoSources(matches);
    const groupByIdentity = new Map(sourceGroups.map(group =>
      [JSON.stringify([group.sourceId, group.accountRef]), group]));
    const recordsByIdentity = new Map(experimentalIndex.getAllRecords().map(record =>
      [JSON.stringify([record.sourceId, record.accountRef, record.itemId]), record]));
    const photos = matches
      .map(match => ({ match, photo: documentsByMatch.get(JSON.stringify([match.sourceId, match.accountRef ?? null, match.itemId])) }))
      .filter(({ photo }) => isPhotoDocument(photo))
      .map(({ match, photo }, index) => ({
        photo,
        rank: index + 1,
        reasons: request.explanations ?? [],
        sourceLabel: groupByIdentity.get(JSON.stringify([match.sourceId, match.accountRef ?? null])).label,
        lastCheck: recordsByIdentity.get(JSON.stringify([match.sourceId, match.accountRef ?? null, match.itemId]))?.lastCheck,
        confidence: { level: 'high', label: 'index local', reasons: [] }
      }));
    document.querySelector('#moments-life-search').hidden = !photos.length && request.kind !== 'photo';
    if (!photos.length) {
      status.textContent = request.kind === 'photo'
        ? request.filters?.coordinates
          ? "Aucune photo ne correspond à ces coordonnées. La recherche GPS ne couvre que les coordonnées présentes dans les métadonnées des photos indexées avec le consentement actif."
          : "Aucune photo ne correspond à ces critères parmi les photos indexées dans Famili-IA. Les sources non indexées ne sont pas couvertes."
        : "";
      return;
    }
    if (request.sourceIntent) {
      for (const group of sourceGroups) {
        const item = document.createElement('li');
        item.textContent = `${group.label} : ${group.count} copie${group.count === 1 ? '' : 's'} indexée${group.count === 1 ? '' : 's'}`;
        sourceList.append(item);
      }
      sourceSummary.hidden = false;
    }
    photoResults = photos;
    const criteria = request.explanations?.map(item => item.phrase).filter(Boolean).join(', ');
    status.textContent = `${photos.length} photo${photos.length === 1 ? '' : 's'} trouvée${photos.length === 1 ? '' : 's'} dans les résultats multi-sources${criteria ? `. Critères : ${criteria}` : ''}.`;
    if (actions) actions.hidden = false;
    renderResultsPage();
  };
  renderPhotoMatches.memory = showMemoryResults;
  return renderPhotoMatches;
}

// La fiche photo réunit détail et annotations : « Corriger les annotations » ouvre la même feuille, sur le formulaire.
function openPhotoAnnotationsDialog(photo) {
  if (activeView === 'recherche') pendingMemoryFocusPhotoId = photo.id;
  openPhotoDetailsDialog(photo, null, { focusForm: true });
}

function initPhotoAnnotationsDialog() {
  const dialog = document.querySelector('#photo-detail-dialog');
  const form = document.querySelector('#photo-annotations-form');
  if (!dialog || !form) return;

  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const status = document.querySelector('#photo-annotations-status');
    const documentId = document.querySelector('#photo-annotations-document-id').value;
    const personIds = [...form.querySelectorAll('input[name="personIds"]:checked')]
      .map(checkbox => checkbox.value);
    const eventTags = document.querySelector('#photo-event-tags-input').value
      .split(/\r?\n/)
      .map(tag => tag.trim())
      .filter(Boolean);
    const placeLabel = document.querySelector('#photo-place-input').value.trim();
    const captureDateOverride = document.querySelector('#photo-capture-date-override').value;

    status.textContent = '';
    try {
      const updatedDocument = await updatePhotoAnnotations(documentId, {
        personIds,
        eventTags,
        placeLabel,
        placeSource: placeLabel ? 'user' : null,
        captureDateOverride: captureDateOverride || null
      });
      const uploadedIndex = uploadedDocuments.findIndex(document => document.id === documentId);
      if (uploadedIndex !== -1) uploadedDocuments[uploadedIndex] = updatedDocument;
      else uploadedDocuments.push(updatedDocument);
      dialog.close();
      renderDataInventory(parseHash().params);
      if (activeView === 'vos-donnees') {
        document.querySelector(`[data-document-id="${CSS.escape(documentId)}"] [data-photo-annotations]`)?.focus();
      }
      refreshExperimentalIndex();
      showDemoNotice(`Associations enregistrées pour ${updatedDocument.name}.`);
    } catch (error) {
      console.error("Impossible d'enregistrer les associations de la photo :", error);
      status.textContent = error.message;
    }
  });
}

/**
 * Initialize Vos données view
 * @param {Object} filters - Optional filters passed from URL
 */
function initDataView(filters = {}) {
  renderDataInventory(filters);

  const dataView = document.querySelector('#view-vos-donnees');
  if (dataView && !dataView.dataset.filtersInitialized) {
    dataView.dataset.filtersInitialized = 'true';
    dataView.addEventListener('click', (event) => {
      const layoutButton = event.target.closest('[data-inventory-layout]');
      if (layoutButton) {
        inventoryLayout = layoutButton.dataset.inventoryLayout;
        renderDataInventory(inventoryFilters);
        return;
      }
      if (event.target.closest('#data-inventory-more')) {
        inventoryVisibleCount += INVENTORY_PAGE_SIZE;
        renderDataInventory(inventoryFilters);
        return;
      }
      const chip = event.target.closest('[data-filter-type], [data-filter-category], [data-filter-clear], [data-segment]');
      if (!chip) return;

      // Un seul filtre actif à la fois : un type et une catégorie combinés donnaient souvent une liste vide.
      const nextFilters = {};
      const { params: currentFilters } = parseHash();

      if (chip.dataset.segment) {
        if (chip.dataset.segment !== currentFilters.coverage) nextFilters.coverage = chip.dataset.segment;
      } else if (chip.dataset.filterType && chip.dataset.filterType !== 'document') {
        nextFilters.type = chip.dataset.filterType;
      } else if (chip.dataset.filterCategory) {
        const selectedCategory = chip.dataset.filterCategory;
        if (currentFilters.category?.toLocaleLowerCase('fr') !== selectedCategory.toLocaleLowerCase('fr')) {
          nextFilters.category = selectedCategory;
        }
      }

      showView('vos-donnees', { params: nextFilters });
      if (chip.hasAttribute('data-filter-clear')) {
        dataView.querySelector('[data-filter-type="document"]').focus();
      }
    });
  }

  const currentFilters = filters;
  const selectedType = String(currentFilters.type || '').toLocaleLowerCase('fr');
  const selectedCategory = String(currentFilters.category || '').toLocaleLowerCase('fr');
  const legacyDocumentType = isInventoryDocumentType(currentFilters.category);
  dataView?.querySelectorAll('[data-filter-type]').forEach((chip) => {
    const chipType = chip.dataset.filterType.toLocaleLowerCase('fr');
    const selected = chipType === 'document'
      ? (!selectedType || selectedType === 'document') && !currentFilters.category && !Object.hasOwn(inventoryCoverage, filters.coverage)
      : selectedType === chipType || (legacyDocumentType && selectedCategory === chipType);
    chip.classList.toggle('is-selected', selected);
    chip.setAttribute('aria-pressed', String(selected));
  });
  dataView?.querySelectorAll('[data-filter-category]').forEach((chip) => {
    const selected = selectedCategory === chip.dataset.filterCategory.toLocaleLowerCase('fr');
    chip.classList.toggle('is-selected', selected);
    chip.setAttribute('aria-pressed', String(selected));
  });

}

function initDataManagement() {
  const settings = document.querySelector('#settings-data');
  if (settings.dataset.actionsInitialized) return;
  settings.dataset.actionsInitialized = 'true';

  const exportBtn = document.querySelector('#export-all-data');
  const pdfExportBtn = document.querySelector('#export-pdf-data');
  const exportStatus = document.querySelector('#data-export-status');
  let exportInProgress = false;

  async function getNativeExportData(blob, mimeType) {
    return mimeType === 'application/pdf'
      ? encodeBinaryFile(new Uint8Array(await blob.arrayBuffer()))
      : await blob.text();
  }

  async function ensureAndroidExportDirectory() {
    const path = 'Famili-IA';
    try {
      const directory = await Filesystem.stat({ path, directory: Directory.Documents });
      if (directory.type !== 'directory') throw new Error('Le chemin Documents/Famili-IA existe mais n’est pas un dossier.');
    } catch (error) {
      if (error?.code !== 'OS-PLUG-FILE-0008') throw error;
      await Filesystem.mkdir({ path, directory: Directory.Documents, recursive: true });
    }
  }

  function createAndroidExportFilename(filename) {
    const extensionIndex = filename.lastIndexOf('.');
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    return `${filename.slice(0, extensionIndex)}-${timestamp}${filename.slice(extensionIndex)}`;
  }

  async function writeAndroidDataExport(filename, blob, mimeType) {
    await ensureAndroidExportDirectory();
    const timestampedFilename = createAndroidExportFilename(filename);
    const file = await writeVerifiedExport({
      filesystem: Filesystem,
      path: `Famili-IA/${timestampedFilename}`,
      directory: Directory.Documents,
      encoding: mimeType === 'application/pdf' ? undefined : Encoding.UTF8,
      data: await getNativeExportData(blob, mimeType),
      expectedSize: blob.size
    });

    return { ...file, filename: timestampedFilename };
  }

  async function shareVerifiedDataExport(filename, blob, mimeType) {
    const file = await writeVerifiedExport({
      filesystem: Filesystem,
      path: filename,
      directory: Directory.Cache,
      encoding: mimeType === 'application/pdf' ? undefined : Encoding.UTF8,
      data: await getNativeExportData(blob, mimeType),
      expectedSize: blob.size
    });

    try {
      const result = await Share.share({
        title: filename,
        files: [file.uri],
        dialogTitle: 'Enregistrer ou partager le fichier'
      });
      return { ...file, recipient: result.activityType || '' };
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      throw new Error(`Le fichier a été créé et vérifié (${file.size} octets), mais le partage natif a échoué : ${detail}`);
    }
  }

  async function runDataExport(filename, mimeType, buildContent) {
    if (exportInProgress) return;
    exportInProgress = true;
    exportBtn.disabled = true;
    pdfExportBtn.disabled = true;
    exportStatus.removeAttribute('data-state');
    exportStatus.textContent = `Préparation de « ${filename} »…`;

    try {
      const blob = new Blob([await buildContent()], { type: mimeType });
      let message;
      if (Capacitor.getPlatform() === 'android') {
        const file = await writeAndroidDataExport(filename, blob, mimeType);
        message = `Fichier « ${file.filename} » créé et vérifié (${file.size} octets) dans Documents/Famili-IA.`;
        exportStatus.dataset.state = 'success';
      } else if (isNativePlatform) {
        const file = await shareVerifiedDataExport(filename, blob, mimeType);
        if (file.recipient) {
          message = `Fichier « ${filename} » créé et vérifié (${file.size} octets), puis transmis à l’application choisie. Vérifiez qu’elle l’a bien enregistré.`;
          exportStatus.dataset.state = 'success';
        } else {
          message = `Fichier « ${filename} » créé et vérifié (${file.size} octets), mais le système n’a confirmé aucune application destinataire. Choisissez où l’enregistrer ou l’ouvrir.`;
          exportStatus.dataset.state = 'warning';
        }
      } else {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        message = `Téléchargement de « ${filename} » démarré (${blob.size} octets).`;
        exportStatus.dataset.state = 'success';
      }

      exportStatus.textContent = message;
      showDemoNotice(message);
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      console.error(`Échec de l'export ${filename}`, error);
      exportStatus.dataset.state = 'error';
      exportStatus.textContent = `Échec de l’export « ${filename} » : ${detail}`;
      showDemoNotice(exportStatus.textContent);
    } finally {
      exportInProgress = false;
      exportBtn.disabled = false;
      pdfExportBtn.disabled = false;
    }
  }

  if (exportBtn) {
    exportBtn.addEventListener('click', () => runDataExport('famili-ia-data.json', 'application/json', () => {
      const dataToExport = redactPhotoFactLocationsForExport(redactPhotoLocationsForExport(getFullState()));
      return JSON.stringify(dataToExport, null, 2);
    }));
  }

  if (pdfExportBtn) {
    pdfExportBtn.addEventListener('click', () => runDataExport('famili-ia-data.pdf', 'application/pdf', async () => {
      const dataToExport = redactPhotoFactLocationsForExport(redactPhotoLocationsForExport(getFullState()));
      return generatePDF(dataToExport);
    }));
  }

  const purgeBtn = document.querySelector('#purge-all-data');
  const purgeDialog = document.querySelector('#purge-confirmation');
  const purgeStatus = document.querySelector('#purge-status');
  const confirmPurgeBtn = document.querySelector('#confirm-purge');
  const cancelPurgeBtn = document.querySelector('#cancel-purge');
  const closePurgeBtn = document.querySelector('#close-purge-confirmation');
  const closePurgeDialog = () => {
    if (purgeDialog?.open) purgeDialog.close();
  };

  closePurgeBtn?.addEventListener('click', closePurgeDialog);
  cancelPurgeBtn?.addEventListener('click', closePurgeDialog);
  purgeDialog?.addEventListener('cancel', (event) => {
    if (confirmPurgeBtn?.disabled) event.preventDefault();
  });

  if (purgeBtn) {
    purgeBtn.addEventListener('click', () => {
      if (purgeStatus) {
        purgeStatus.hidden = true;
        purgeStatus.textContent = '';
        purgeStatus.removeAttribute('data-state');
      }
      purgeDialog?.showModal();
    });
  }

  confirmPurgeBtn?.addEventListener('click', async () => {
    if (!purgeStatus || !confirmPurgeBtn) return;
    if (removingSessionFiles) {
      purgeStatus.textContent = "Une suppression est déjà en cours.";
      purgeStatus.dataset.state = 'error';
      purgeStatus.hidden = false;
      return;
    }

    confirmPurgeBtn.disabled = true;
    if (cancelPurgeBtn) cancelPurgeBtn.disabled = true;
    if (closePurgeBtn) closePurgeBtn.disabled = true;
    purgeStatus.hidden = true;
    try {
      driveSelectionGeneration += 1;
      removingSessionFiles = true;
      if (driveSelectionSettled) await driveSelectionSettled;
      oneDriveScanController?.abort();
      if (oneDriveScanSettled) await oneDriveScanSettled;
      dropboxScanController?.abort();
      if (dropboxScanSettled) await dropboxScanSettled;
      await stopBackgroundScans();
      const shouldRevokeGoogleAccess = Boolean(googleDriveClient?.hasAccessToken);
      await resetState();
      dropboxResumeCheckpoint = null;
      dropboxAuth?.disconnect();
      dropboxObservation = "disconnected";
      dropboxStatus.textContent = "Données applicatives supprimées et session Dropbox locale déconnectée. Les originaux et l'autorisation chez Dropbox restent inchangés.";
      uploadedDocuments.length = 0;
      sessionPhotoProvider.clear();
      refreshExperimentalIndex();
      if (!clearFamilyState()) {
        throw new Error('Les données IndexedDB ont été supprimées, mais les données de famille dans le stockage du navigateur n’ont pas pu être effacées.');
      }

      if (sourceDialog.open) sourceDialog.close();
      if (localFilesInput) localFilesInput.value = '';
      documentList?.replaceChildren();
      if (answerText) answerText.textContent = '';
      if (resultCount) resultCount.textContent = '';
      if (results) results.hidden = true;
      if (noResults) noResults.hidden = true;
      updateClearFilesButtonsVisibility();
      updateGoogleDriveButton();
      updateModeBanner();
      updateDemoModeUI();
      renderDataInventory(parseHash().params);

      let successMessage = 'Les données enregistrées par Famili-IA ont été supprimées.';
      let googleRevocationFailed = false;
      if (shouldRevokeGoogleAccess) {
        try {
          await googleDriveSource.revoke();
          driveObservation = "disconnected";
          renderExperimentalSources();
        } catch (error) {
          driveObservation = "error";
          renderExperimentalSources();
          googleRevocationFailed = true;
          successMessage += ` La révocation de l’autorisation Google n’a pas été confirmée : ${error.message}`;
        }
      }

      purgeStatus.textContent = successMessage;
      purgeStatus.dataset.state = googleRevocationFailed ? 'error' : 'success';
      purgeStatus.hidden = false;
      confirmPurgeBtn.textContent = 'Suppression terminée';
      if (googleRevocationFailed) {
        if (cancelPurgeBtn) cancelPurgeBtn.disabled = false;
        if (closePurgeBtn) closePurgeBtn.disabled = false;
      } else {
        setTimeout(() => window.location.reload(), 1200);
      }
    } catch (error) {
      purgeStatus.textContent = `La suppression n’a pas pu être terminée : ${error.message}`;
      purgeStatus.dataset.state = 'error';
      purgeStatus.hidden = false;
      confirmPurgeBtn.disabled = false;
      if (cancelPurgeBtn) cancelPurgeBtn.disabled = false;
      if (closePurgeBtn) closePurgeBtn.disabled = false;
    } finally {
      removingSessionFiles = false;
      updateOneDriveActions();
      updateDropboxActions();
    }
  });
}

async function generatePDF(data) {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
  const pdf = await PDFDocument.create();
  pdf.setTitle('Famili-IA - Bilan des données locales');
  pdf.setCreator('Famili-IA');
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const headingFont = await pdf.embedFont(StandardFonts.HelveticaBold);
  const page = pdf.addPage([595.28, 841.89]);
  const ink = rgb(0.14, 0.24, 0.23);
  page.drawText('Famili-IA - Bilan des données locales', {
    x: 48, y: 785, size: 18, font: headingFont, color: ink
  });
  const counts = countInventorySources(data.documents);
  const lines = [
    `Généré le ${new Date().toLocaleDateString('fr-FR')}`,
    '',
    `Fichiers enregistrés : ${counts.total}`,
    `Appareil : ${counts.local}`,
    `Google Drive : ${counts.drive}`,
    `OneDrive : ${counts.onedrive}`,
    `Dropbox : ${counts.dropbox}`,
    `Exemples enregistrés : ${counts.demo}`,
    '',
    `Membres du cercle : ${data.family.length}`,
    `Équipements : ${data.homeEquipment.length}`,
    `Rappels enregistrés : ${data.alerts.length}`,
    '',
    'Ce bilan porte uniquement sur les données présentes dans Famili-IA.',
    'Les exemples intégrés non enregistrés ne sont pas comptés.',
    "Il ne confirme ni la couverture des comptes, ni l'accès aux originaux.",
    'Les fichiers originaux ne sont pas inclus.',
    'Les coordonnées GPS et les noms personnels ne sont pas inclus.',
    "Pour les données détaillées, utilisez l'export JSON."
  ];
  lines.forEach((line, index) => {
    if (line) page.drawText(line, { x: 48, y: 750 - index * 24, size: 11, font, color: ink });
  });
  return pdf.save();
}

/**
 * Initialize Assistant IA view
 */
function clearLocalQwenSearchResponse() {
  if (!searchQwenPanel) return;
  searchQwenPanel.hidden = true;
  searchQwenStatus.textContent = "";
  searchQwenAnswer.replaceChildren();
  searchQwenCancelButton.hidden = true;
}

function abortSearchQwenRequest() {
  searchQwenRequest?.controller.abort();
}

function renderLocalQwenSearchAnswer(evidence, generated) {
  const statusLabels = {
    answered: "Réponse rédigée sur votre appareil · citations contrôlées mot à mot ; relisez les extraits avant toute décision.",
    abstained: "Les extraits vérifiés sélectionnés ne suffisent pas à répondre.",
    clarification: "Précisez le document ou le sujet recherché, puis relancez la recherche.",
    conflict: "Des extraits vérifiés se contredisent ; vérifiez les sources avant toute décision."
  };
  searchQwenPanel.hidden = false;
  searchQwenStatus.textContent = statusLabels[generated.status];
  searchQwenAnswer.replaceChildren();
  if (generated.status === "abstained" || generated.status === "clarification") return;
  const evidenceById = new Map(evidence.map(item => [item.id, item]));
  for (const claim of generated.claims) {
    addTextElement(searchQwenAnswer, "p", "search-qwen-claim", claim.text);
    for (const citation of claim.citations) {
      const item = evidenceById.get(citation.evidenceId);
      if (!item) throw new LocalQwenError("Une citation de Qwen ne correspond à aucun extrait transmis.");
      const source = addTextElement(searchQwenAnswer, "div", "search-qwen-source", "");
      addTextElement(source, "blockquote", "search-qwen-quote", citation.quote);
      addTextElement(source, "p", "search-result-origin",
        `Source : ${item.match.document.name} · ${item.match.provenance}`);
    }
  }
}

async function runLocalQwenSearchAnswer(question) {
  const query = question.trim();
  // Les résultats locaux restent la réponse de base : le panneau Qwen n'apparaît que s'il apporte une information.
  const showStatus = (message) => {
    searchQwenPanel.hidden = false;
    searchQwenStatus.textContent = message;
  };
  if (!canUseLocalQwen() || !query) return;
  if (Array.from(query).length > LOCAL_QWEN_LIMITS.questionCharacters) {
    showStatus(`La réponse rédigée n’a pas été demandée : la question dépasse la limite de ${LOCAL_QWEN_LIMITS.questionCharacters} caractères. Les résultats locaux restent affichés.`);
    return;
  }
  const request = getUnifiedIndexSearchRequest(query);
  if (request.kind === "clarification" || request.profileMismatch || !request.query.trim()) return;
  const filters = mergeUnifiedIndexFilters(request.filters, getExperimentalIndexFilters());
  if (!filters) return;
  const context = prepareAssistantContext({
    session: experimentalIndex,
    question: request.query,
    documents: uploadedDocuments,
    sourceStatuses: getSourceStatuses(),
    filters
  });
  if (request.importDateRange) {
    context.matches = context.matches.filter(match =>
      isWithinDateRange(match.document.importedAt, request.importDateRange));
    if (!context.matches.length) context.status = "no-evidence";
  }
  if (contractsOnly()) {
    context.matches = context.matches.filter(match => isContract(match.document));
    if (!context.matches.length) context.status = "no-evidence";
  }
  const response = { ...buildSearchResponse(context.matches), matches: context.matches, context };
  const evidence = prepareLocalQwenEvidence(response, { allowVerifiedExcerpts: true });
  if (!evidence.length) {
    if (context.status === "clarification" || context.matches.some(match => match.ambiguous)) {
      showStatus("La réponse rédigée n’a pas été demandée : plusieurs sources ou sujets exigent une précision.");
    }
    return;
  }
  if (androidQwen && localQwenState !== "ready") {
    showStatus(`${describeAndroidQwenBadge()}. Les résultats locaux restent affichés.`);
    return;
  }
  const controller = new AbortController();
  const currentRequest = { controller, context, query };
  searchQwenRequest = currentRequest;
  showStatus(`La réponse rédigée se prépare à partir de ${evidence.length} extrait(s) vérifié(s) ; seuls la question et ces extraits sont traités sur ${localQwenPlace}.`);
  searchQwenCancelButton.hidden = false;
  try {
    const generated = await generateQwenAnswer({ question: query, evidence, signal: controller.signal });
    if (activeView !== "recherche" ||
        searchQwenRequest !== currentRequest || experimentalIndexQuery.value.trim() !== query ||
        !isAssistantContextCurrent(context)) {
      if (activeView === "recherche") {
        showStatus("La recherche ou ses sources ont changé ; la réponse rédigée périmée n’a pas été affichée.");
      }
      return;
    }
    renderLocalQwenSearchAnswer(evidence, generated);
  } catch (error) {
    if (controller.signal.aborted) {
      showStatus(isAssistantContextCurrent(currentRequest.context)
        ? "Rédaction annulée. Les résultats locaux restent affichés."
        : "La recherche ou ses sources ont changé ; la réponse rédigée périmée n’a pas été affichée.");
    } else {
      console.error("Impossible de préparer la réponse rédigée depuis Recherche :", error);
      void refreshLocalQwenAvailability();
      showStatus(error instanceof LocalQwenError
        ? `La réponse rédigée n’a pas pu être préparée : ${describeLocalQwenFailure(error)} Les résultats locaux restent affichés.`
        : "La réponse rédigée n’a pas pu être préparée ; les résultats locaux restent affichés.");
    }
  } finally {
    if (searchQwenRequest === currentRequest) searchQwenRequest = null;
    searchQwenCancelButton.hidden = true;
  }
}

function initAssistantView() {
  const form = document.querySelector('#assistant-form');
  const input = document.querySelector('#assistant-input');
  const chatContainer = document.querySelector('#assistant-chat');
  const qwenCancelButton = document.querySelector('#assistant-cancel-qwen');
  const submitButton = form?.querySelector('button[type="submit"]');
  const suggestionChips = document.querySelectorAll('.assistant-suggestion-chip');

  if (!form || !input || !chatContainer) return;
  const reset = document.querySelector('#assistant-reset');
  const welcome = chatContainer.firstElementChild;
  const suggestions = document.querySelector('#assistant-suggestions');
  const typing = document.querySelector('#assistant-typing');
  reset.addEventListener('click', () => {
    chatContainer.replaceChildren(welcome);
    suggestions.hidden = false;
    assistantResponseContexts.clear();
    input.value = '';
    document.querySelector('#assistant-status').textContent = 'Nouvelle conversation.';
    input.focus();
  });
  renderLocalQwenBadge();
  refreshAssistantContext();
  qwenCancelButton?.addEventListener('click', abortAssistantQwenRequest);

  // Handle suggestion chips
  suggestionChips.forEach(chip => {
    chip.addEventListener('click', () => {
      const question = chip.dataset.question;
      input.value = question;
      document.querySelector('#assistant-status').textContent = 'Question préparée. Vous pouvez la modifier avant de l’envoyer.';
      input.focus();
    });
  });

  let isSubmitting = false;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    const question = input.value.trim();
    const status = document.querySelector('#assistant-status');
    if (!question) {
      status.textContent = 'Saisissez une question avant de l’envoyer.';
      input.focus();
      return;
    }

    try {
      isSubmitting = true;
      refreshAssistantContext();
      const lockForm = () => {
        reset.disabled = true;
        input.disabled = true;
        if (submitButton) submitButton.disabled = true;
      };
      const result = await getAssistantService().ask(question, {
        onPhase(phase) {
          if (phase === 'semantic-search') {
            lockForm();
            typing.hidden = false;
            status.textContent = 'Recherche sémantique locale dans les segments vérifiés…';
          } else if (phase === 'generating') {
            lockForm();
            if (qwenCancelButton) qwenCancelButton.hidden = false;
            typing.hidden = false;
            status.textContent = `La réponse rédigée se prépare : seuls la question et jusqu’à ${LOCAL_QWEN_LIMITS.evidencePassages} extraits vérifiés sont traités sur ${localQwenPlace}.`;
          } else {
            typing.hidden = true;
          }
        }
      });
      if (result.outcome === 'answered') {
        invalidateAssistantResponses();
        addUserMessage(question, chatContainer);
        addAIMessage(result.response, chatContainer);
        suggestions.hidden = true;
        input.value = '';
      } else if (result.outcome === 'error') {
        invalidateAssistantResponses(true);
      } else {
        invalidateAssistantResponses();
      }
      status.textContent = result.statusMessage;
    } catch (error) {
      invalidateAssistantResponses(true);
      console.error("Impossible de préparer la réponse de l'assistant :", error);
      status.textContent = 'La réponse n’a pas pu être préparée. Votre question est conservée ; vous pouvez réessayer.';
    } finally {
      isSubmitting = false;
      typing.hidden = true;
      reset.disabled = false;
      input.disabled = false;
      if (submitButton) submitButton.disabled = false;
      if (qwenCancelButton) qwenCancelButton.hidden = true;
    }
    input.focus({ preventScroll: true });
  });
}

function refreshAssistantContext() {
  invalidateAssistantResponses();
  const context = document.querySelector('#assistant-context');
  if (!uploadedDocuments.length) {
    context.textContent = 'Exemples fictifs uniquement · aucun fichier personnel chargé.';
  } else {
    const counts = countInventorySources(uploadedDocuments);
    context.textContent = `${counts.total} fichier${counts.total > 1 ? 's' : ''} chargé${counts.total > 1 ? 's' : ''} · réponses limitées au texte vérifié.${counts.demo ? ' Exemples fictifs exclus des réponses personnelles.' : ''}`;
  }
}

function invalidateAssistantResponses(force = false) {
  getAssistantService().abortIfStale();
  for (const [node, response] of assistantResponseContexts) {
    if (!force && (response.memory
      ? response.memory.revision === getFamilyMemory().revision()
      : response.context
      ? response.context.scope.corpusRevision === experimentalIndex.getRevision() &&
        response.context.matches.every(match => isAssistantMatchCurrent(match, uploadedDocuments, experimentalIndex))
      : !uploadedDocuments.length)) continue;
    node.querySelector('.assistant-response-label').textContent = 'SOURCES À ACTUALISER';
    node.querySelector('.assistant-answer').textContent = 'Une source a changé ou n’est plus disponible. Posez à nouveau votre question pour actualiser la réponse.';
    node.querySelectorAll('.assistant-source, .assistant-query, .assistant-memory').forEach(element => element.remove());
    assistantResponseContexts.delete(node);
  }
}

function abortAssistantQwenRequest() {
  getAssistantService().cancel();
}

/**
 * Add a user message to the chat container
 */
function addUserMessage(text, container) {
  const msgDiv = document.createElement('div');
  msgDiv.className = 'msg user';
  addTextElement(msgDiv, "span", "visually-hidden", "Vous : ");
  addTextElement(msgDiv, "p", "assistant-answer", text);
  container.appendChild(msgDiv);
  container.scrollTop = container.scrollHeight;
}

/**
 * Add an AI message to the chat container
 */
function addAIMessage(response, container) {
  const msgDiv = document.createElement('div');
  msgDiv.className = 'msg ai';
  const bubble = msgDiv;
  addTextElement(bubble, "div", "who", "Famili-IA").prepend(auroreIcon("spark"));
  addTextElement(bubble, "p", "assistant-response-label", response.label);
  const assistantStatus = response.assistant?.status;
  if (assistantStatus) {
    const origin = response.source === "memory" ? "Mémoire familiale locale"
      : response.modelAnswer ? "Réponse rédigée, citations contrôlées" : "Règles locales";
    const badge = addTextElement(bubble, "p", "assistant-status-badge",
      `${ASSISTANT_STATUS_LABELS[assistantStatus]} · Origine : ${origin}`);
    badge.dataset.status = assistantStatus;
  }
  if (response.context?.query) {
    addTextElement(bubble, "p", "household-note assistant-query",
      `Sujet recherché : ${response.context.query}. Périmètre : documents enregistrés, sans les filtres de Recherche.`);
  }
  const answer = response.modelAnswer?.displayText ??
    (response.status === 'supported' && response.matches[0]?.exactFact
      ? response.matches[0].exactFact : response.answer);
  addTextElement(bubble, "p", "assistant-answer", answer);
  if (response.assistant?.fallback) {
    addTextElement(bubble, "p", "household-note assistant-fallback",
      `Réponse issue des règles locales, sans synthèse générée. ${response.assistant.fallback.message}`);
  }
  const comparison = response.assistant?.comparison;
  if (response.assistant?.locked) {
    addTextElement(bubble, "p", "household-note assistant-premium-note",
      `Comparaison des documents : fonction Premium. ${response.assistant.locked.message}`);
  }
  if (response.memory) addMemoryAnswerDetails(bubble, response.memory);
  if (comparison) {
    const verdictLabels = {
      divergent: "Valeurs différentes selon les documents : aucune n'est retenue.",
      concordant: "Les documents comparés indiquent la même valeur.",
      incomplete: "Comparaison incomplète : au moins une source n'a pas de valeur établie."
    };
    const group = addTextElement(bubble, "section", "assistant-comparison", "");
    group.setAttribute("aria-label", "Comparaison des documents");
    addTextElement(group, "p", "assistant-proof-label", verdictLabels[comparison.verdict]);
    const list = addTextElement(group, "ul", "assistant-comparison-list", "");
    for (const row of comparison.rows) {
      addTextElement(list, "li", "", row.value === null
        ? `${row.name} : aucune valeur établie dans le texte vérifié.`
        : `${row.name} : « ${row.value} »`);
    }
  }
  for (const match of response.matches) {
    const source = addTextElement(bubble, "div", "assistant-source src", "");
    if (Number.isFinite(match.semanticScore)) {
      addTextElement(source, "p", "household-note",
        `Piste sémantique à vérifier · score cosinus brut ${match.semanticScore.toFixed(3)} ; ce score n'est pas une preuve.`);
    }
    if (response.modelAnswer) {
      addTextElement(source, "p", "assistant-proof-label", match.modelQuotes?.length
        ? "Citation du modèle · passage littéral à vérifier"
        : "Passage transmis au modèle local · non cité dans sa réponse");
      const excerpts = match.modelQuotes?.length ? match.modelQuotes
        : match.evidenceTexts?.length ? match.evidenceTexts : [match.evidence].filter(Boolean);
      for (const quote of excerpts) {
        const evidence = addTextElement(source, "blockquote", "assistant-evidence", "");
        addTextElement(evidence, "mark", "", quote);
      }
    } else if (match.evidence) {
      addTextElement(source, "p", "assistant-proof-label", match.exactFact ? "Passage du document" : "Passage rapproché · à vérifier");
      const evidence = addTextElement(source, "blockquote", "assistant-evidence", "");
      addTextElement(evidence, "mark", "", match.evidence);
    } else {
      const unverified = response.context && typeof match.document.content === 'string' && match.document.content.trim();
      addTextElement(source, "p", "household-note assistant-proof-missing", match.segments?.length
        ? "Aucun passage correspondant à la question n'a été repéré dans le texte vérifié."
        : unverified
        ? "Le texte de cette copie n'est pas vérifié ; il n'est pas utilisé comme preuve."
        : "Aucun extrait textuel disponible pour cette source.");
    }
    addTextElement(source, "p", "assistant-source-name", `Source : ${match.document.name}`);
    addTextElement(source, "p", "household-note", match.provenance);
    if (typeof match.document.content === 'string' && match.document.content.trim()) {
      const button = addTextElement(source, "button", "ui-button ui-button--secondary", "Voir la copie");
      button.type = 'button';
      button.setAttribute('aria-label', `Voir la copie de ${match.document.name}`);
      button.addEventListener('click', () => {
        if (response.context && !isAssistantMatchCurrent(match, uploadedDocuments, experimentalIndex)) {
          invalidateAssistantResponses();
          document.querySelector('#assistant-status').textContent = 'Cette copie n’est plus disponible ou a changé. Relancez une question pour actualiser les sources.';
          return;
        }
        const available = uploadedDocuments.length ? uploadedDocuments : documents;
        const current = available.find(document =>
          document.id === match.document.id && getInventorySource(document) === getInventorySource(match.document) &&
          getInventoryAccountRef(document) === getInventoryAccountRef(match.document));
        if (!current || typeof current.content !== 'string' || !current.content.trim()) {
          document.querySelector('#assistant-status').textContent = 'Cette copie n’est plus disponible. Relancez une question pour actualiser les sources.';
          return;
        }
        openSource(current);
      });
    } else {
      const button = addTextElement(source, "button", "ui-button ui-button--secondary", "Explorer dans Recherche");
      button.type = 'button';
      button.dataset.openView = 'recherche';
    }
    if (!response.modelAnswer && ['supported', 'excerpt', 'fact-not-found'].includes(response.status) &&
        response.context && response.matches.length === 1 && !match.ambiguous && match.segments.length) {
      const now = new Date();
      const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
      const candidate = findIndexDeadlines(experimentalIndex, today, 90).candidates
        .find(entry => matchesDocumentAlertIdentity(match.document, entry));
      if (candidate) {
        const action = addTextElement(source, "div", "assistant-alert-action", "");
        addTextElement(action, "p", "household-note",
          `${candidate.estimated ? "Échéance estimée" : "Échéance proposée"} : ${candidate.dueDate} · à confirmer.`);
        addTextElement(action, "blockquote", "assistant-evidence", candidate.proof.excerpt);
        addDeadlineAlertAction(action, candidate);
      }
    }
  }
  if (!response.matches.length && !response.memory) {
    const button = addTextElement(bubble, "button", "ui-button ui-button--secondary assistant-search-action", "Explorer dans Recherche");
    button.type = 'button';
    button.dataset.openView = 'recherche';
  }
  const nextQuestion = addTextElement(bubble, "button", "ui-button ui-button--text assistant-next-question", "Poser une autre question");
  nextQuestion.type = 'button';
  nextQuestion.addEventListener('click', () => document.querySelector('#assistant-input').focus());
  container.appendChild(msgDiv);
  if (response.matches.length || response.memory) assistantResponseContexts.set(msgDiv, response);
  msgDiv.scrollIntoView({ block: 'nearest' });
}

// Réponse mémoire : mêmes explications que la Recherche (provenance, confiance, données utilisées, limites),
// produites par les mêmes fonctions de présentation ; aucune description du contenu des photos.
function addMemoryAnswerDetails(bubble, memory) {
  const section = addTextElement(bubble, "section", "assistant-memory", "");
  section.setAttribute("aria-label", "Souvenirs trouvés, provenance et limites");
  if (memory.items.length) {
    const list = addTextElement(section, "ol", "assistant-memory-list", "");
    for (const item of memory.items) {
      const entry = addTextElement(list, "li", "assistant-memory-item", "");
      addTextElement(entry, "strong", "", item.name);
      addTextElement(entry, "span", "household-note", ` · ${item.dateLabel}`);
      if (item.faceOnly) {
        addTextElement(entry, "span", "memory-result-badge", "Identifiée par Famili-IA, sans annotation manuelle");
      }
      const reasons = addTextElement(entry, "ul", "memory-result-reasons", "");
      for (const line of item.lines) addTextElement(reasons, "li", "", line.text);
      addTextElement(entry, "p", "household-note", `Confiance : ${item.confidence.label}.`);
    }
  }
  const coverage = memory.coverage;
  if (coverage) {
    if (coverage.summary) addTextElement(section, "p", "assistant-proof-label", coverage.summary);
    if (coverage.usedData.length) addTextElement(section, "p", "household-note", `Données utilisées : ${coverage.usedData.join(" ; ")}.`);
    if (coverage.faceNote) addTextElement(section, "p", "household-note", coverage.faceNote);
    if (coverage.limits.length) {
      const limits = addTextElement(section, "ul", "assistant-memory-limits", "");
      limits.setAttribute("aria-label", "Limites de couverture");
      for (const limit of coverage.limits) addTextElement(limits, "li", "", limit);
    }
  }
  const open = addTextElement(section, "button", "ui-button ui-button--secondary assistant-memory-open",
    memory.locked ? "Voir mon offre et les fonctions disponibles" : "Voir ces souvenirs dans Recherche");
  open.type = "button";
  open.addEventListener("click", () => {
    if (memory.locked) {
      openSubscriptionPanel();
      return;
    }
    showView("recherche");
    search(memory.question);
  });
}

// Fonctions dépendantes de l'appareil (D-03) : état, motif et ce qui reste utilisable.
function collectDeviceCapabilities() {
  const visualRoot = document.querySelector("#visual-search-panel");
  return describeDeviceCapabilities({
    writing: { state: localQwenState, localAi: localAi?.getView() ?? null, detail: androidQwenStatus?.message },
    visual: visualSearchController && visualRoot ? { status: visualRoot.dataset.state || "disabled", reason: visualRoot.dataset.reason || null } : null,
    faces: { mounted: faceFeatureMounted, vaultCode: deviceProbe.vaultCode }
  });
}

// Libellés des états : fonction (et non constante de module) car le premier rendu a lieu pendant l'initialisation.
function getDeviceStateLabels() {
  return {
    labels: {
      available: "Disponible",
      limited: "Disponible avec limites",
      unavailable: "Indisponible",
      checking: "Vérification en cours",
      off: "Désactivée"
    },
    summaries: {
      available: "disponibles",
      limited: "disponibles avec limites",
      unavailable: "indisponibles",
      checking: "vérification en cours",
      off: "désactivées"
    }
  };
}

function statusPill(kind, label) {
  const pill = document.createElement("span");
  pill.className = `status-pill status-pill--${kind}`;
  pill.textContent = label;
  return pill;
}

// L'identification est présentée par son bénéfice ; les causes techniques restent dans le diagnostic avancé.
function describeIdentificationStatus(entry) {
  if (!entry) return "";
  if (entry.state === "available") return "Disponible dans la version d'évaluation : l'analyse s'exécute sur cet appareil. Famili-IA propose des personnes ; vous confirmez, corrigez ou retirez.";
  if (entry.state === "unavailable") return "Temporairement indisponible sur cet appareil. Vos annotations manuelles et la recherche restent disponibles.";
  return entry.cause === "feature-disabled"
    ? "Identification locale disponible dans la version d'évaluation ; cette version ne l'inclut pas : aucune photo n'est analysée. En attendant, indiquez vous-même les personnes sur une photo ; vous les retrouvez dans Recherche."
    : "Non disponible sur cet appareil. Vos annotations manuelles et la recherche restent disponibles.";
}

function renderDiagnosticList(view) {
  const list = document.querySelector("#diagnostic-list");
  if (!list) return;
  const localAiView = localAi?.getView() ?? null;
  const rows = [
    ["Build", import.meta.env.MODE],
    ["Moteur de réponses rédigées", androidQwen ? `Android · ${ANDROID_QWEN_MODEL}` : "PC · Ollama"],
    ["État du moteur", `${localQwenState}${androidQwenStatus ? ` · modèle ${androidQwenStatus.state}` : ""}`],
    ["Badge de l'Assistant", document.querySelector("#assistant-qwen-badge")?.textContent || "—"],
    ["Qualification locale", localAiView ? `${localAiView.state}${localAiView.reason ? ` · ${localAiView.reason}` : ""}` : "non applicable"],
    ...view.items.map(entry => [entry.label, `${entry.state} · ${entry.cause ?? "aucune cause"} — ${entry.message}`]),
    ["Droits Premium", `${premiumEnforced ? "appliqués" : "non appliqués"} · état ${premiumAccess.overview().state}`]
  ];
  list.replaceChildren(...rows.flatMap(([term, value]) => {
    const dt = document.createElement("dt");
    dt.textContent = term;
    const dd = document.createElement("dd");
    dd.textContent = value;
    return [dt, dd];
  }));
}

function renderDeviceCapabilities() {
  const { labels: stateLabels, summaries: stateSummaries } = getDeviceStateLabels();
  const view = collectDeviceCapabilities();
  const byId = Object.fromEntries(view.items.map(entry => [entry.id, entry]));
  const identification = describeIdentificationStatus(byId.faces);
  const identificationReady = ["available", "limited"].includes(byId.faces?.state);
  document.querySelectorAll("[data-identification-pill]").forEach(pill => {
    pill.textContent = "Version d'évaluation";
    pill.dataset.state = identificationReady ? "available" : "not-included";
  });
  const identificationStatus = document.querySelector("#identification-status");
  if (identificationStatus) {
    identificationStatus.dataset.state = byId.faces?.state ?? "";
    identificationStatus.textContent = identification;
  }
  document.querySelectorAll("#experimental-items [data-capability]").forEach(item => {
    const status = item.querySelector("[data-experimental-status]");
    if (!status) return;
    status.textContent = item.dataset.capability === "identification" ? identification : byId[item.dataset.capability]?.message ?? "";
  });
  const summary = document.querySelector("#settings-assistant-summary");
  if (summary && byId.writing) summary.textContent = `Réponses rédigées : ${stateSummaries[byId.writing.state]}`;
  renderDiagnosticList(view);

  const list = document.querySelector("#device-items");
  if (!list) return;
  const shown = view.items.filter(entry => entry.id !== "faces");
  const count = view.degraded.filter(id => id !== "faces").length;
  document.querySelector("#device-summary").textContent = count
    ? `${count} fonction${count > 1 ? "s sont limitées ou indisponibles" : " est limitée ou indisponible"} sur cet appareil. Le reste de l'application n'est pas affecté.`
    : "Les fonctions qui dépendent de l'appareil sont disponibles ou désactivées par choix.";
  list.replaceChildren(...shown.map(entry => {
    const row = document.createElement("li");
    row.dataset.capability = entry.id;
    row.dataset.state = entry.state;
    row.dataset.cause = entry.cause ?? "";
    const label = document.createElement("strong");
    label.textContent = entry.label;
    const state = document.createElement("span");
    state.textContent = ` — ${stateLabels[entry.state]} `;
    row.append(label, state);
    if (entry.id === "writing") row.append(statusPill("experimental", "Expérimental"));
    if (entry.id === "visual") row.append(statusPill("beta", "Bêta"));
    for (const text of [entry.message, entry.remains].filter(Boolean)) {
      const line = document.createElement("small");
      line.textContent = text;
      row.append(document.createElement("br"), line);
    }
    return row;
  }));
  document.querySelector("#device-kept").replaceChildren(...view.alwaysAvailable.map(text => {
    const item = document.createElement("li");
    item.textContent = text;
    return item;
  }));
}

// Le coffre n'est lu que si les enrichissements faciaux sont montés ; la lecture ne modifie rien.
async function probeFaceVault() {
  if (!faceAssociationsReader) return;
  try {
    await faceAssociationsReader();
    deviceProbe.vaultCode = null;
  } catch (error) {
    deviceProbe.vaultCode = typeof error?.code === "string" ? error.code : "unknown";
  }
  renderDeviceCapabilities();
}
document.querySelector("#settings-diagnostic")?.addEventListener("toggle", event => {
  if (!event.target.open) return;
  renderDeviceCapabilities();
  void probeFaceVault();
});

// Écran Abonnement : droit actuel, fonctions disponibles et motifs, conservation après expiration.
function openSubscriptionPanel() {
  showView("plus", { params: { section: "subscription" } });
  document.querySelector("#subscription-state")?.focus();
}

function renderSubscriptionPanel() {
  const root = document.querySelector("#subscription-panel");
  if (!root) return;
  const overview = premiumAccess.overview();
  const state = document.querySelector("#subscription-state");
  state.dataset.state = overview.state;
  state.textContent = overview.stateLabel;
  const rowSummary = document.querySelector("#settings-subscription-summary");
  if (rowSummary) rowSummary.textContent = overview.stateLabel;
  document.querySelector("#subscription-summary").textContent = overview.summary;
  const details = document.querySelector("#subscription-details");
  details.replaceChildren(...overview.details.map(text => {
    const item = document.createElement("li");
    item.textContent = text;
    return item;
  }));
  const groups = document.querySelector("#subscription-groups");
  groups.replaceChildren(...overview.groups.map(({ group, items }) => {
    const section = document.createElement("section");
    section.className = "subscription-group";
    section.dataset.group = group.id;
    const title = document.createElement("h4");
    title.textContent = group.label;
    const list = document.createElement("ul");
    for (const item of items) {
      const row = document.createElement("li");
      row.dataset.capability = item.id;
      row.dataset.status = item.status;
      const label = document.createElement("strong");
      label.textContent = item.label;
      const tier = document.createElement("span");
      tier.className = "subscription-tier";
      tier.textContent = ` · ${item.tierLabel}${item.complementary ? " · avantage complémentaire" : ""}`;
      const status = document.createElement("span");
      status.className = "subscription-status";
      status.textContent = ` — ${item.statusLabel}`;
      row.append(label, tier, status);
      if (item.message) {
        const message = document.createElement("small");
        message.textContent = item.message;
        row.append(document.createElement("br"), message);
      }
      list.append(row);
    }
    section.append(title, list);
    return section;
  }));
  document.querySelector("#subscription-kept").replaceChildren(...overview.afterExpiration.alwaysKept.map(text => {
    const item = document.createElement("li");
    item.textContent = text;
    return item;
  }));
  document.querySelector("#subscription-suspended").textContent = `Suspendu à l'expiration : ${overview.afterExpiration.suspended}`;
  document.querySelector("#subscription-offers").textContent = overview.offersNote;
}

// Le droit est relu au démarrage (cache puis boutique) ; tout changement met l'écran et la Recherche à jour.
entitlementStartup = entitlementService.load().then(() => entitlementService.refresh()).then(renderSubscriptionPanel);
void entitlementStartup;
premiumAccess.subscribe(() => {
  renderSubscriptionPanel();
  refreshExperimentalIndex();
});
renderSubscriptionPanel();

function isAssistantContextCurrent(context) {
  return Boolean(context && context.scope.corpusRevision === experimentalIndex.getRevision() &&
    context.matches.every(match => isAssistantMatchCurrent(match, uploadedDocuments, experimentalIndex)));
}

/**
 * Initialise la vérification des échéances pendant que l'application est ouverte.
 */
let notificationCheckInProgress = false;

function startAlertScheduler() {
  void checkAlertsForExpiry();
  setInterval(() => void checkAlertsForExpiry(), 15 * 60 * 1000);
}

/**
 * Vérifie régulièrement les alertes pendant que la page reste active.
 */
async function checkAlertsForExpiry() {
  if (!('Notification' in window)) {
    console.warn('Ce navigateur ne prend pas en charge les notifications.');
    return;
  }
  if (Notification.permission !== "granted" || notificationCheckInProgress) return;

  notificationCheckInProgress = true;
  try {
    for (const alert of getAlertsToNotify(
      getAlerts(),
      new Date(),
      getCurrentUser().preferences?.alertNotifications
    )) {
      try {
        new Notification("Famili-IA — échéance proche", {
          body: "Une échéance approche. Ouvrez Famili-IA pour consulter les détails.",
          icon: "/favicon.ico"
        });
        await updateAlert({
          ...alert,
          notificationSentFor: alert.dueDate,
          notificationSentAt: new Date().toISOString()
        });
      } catch (error) {
        console.error(`Impossible d'envoyer la notification de l'alerte ${alert.id}.`, error);
      }
    }
  } finally {
    notificationCheckInProgress = false;
  }
}

/**
 * Réinitialise l'onboarding avec confirmation
 */
function startOnboardingReplay(mode = 'review') {
  if (!onboarding) return showDemoNotice("La découverte se prépare. Réessayez dans un instant.");
  demoReturnContext = { view: activeView, params: parseHash().params, focus: document.activeElement };
  replayOnboarding = true;
  onboarding.start(mode);
  showView('accueil', { addHistory: false });
  manageOnboardingWizardVisibility();
}


/**
 * Attache le gestionnaire d'événement au bouton de réinitialisation de l'onboarding
 */
function initResetOnboardingButton() {
  const resetBtn = document.querySelector('#reset-onboarding-btn');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => startOnboardingReplay());
  }
}

// Initialiser le bouton de réinitialisation de l'onboarding
initResetOnboardingButton();
initCoverPhotoDialog();
