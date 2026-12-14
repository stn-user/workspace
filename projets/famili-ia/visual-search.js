import { get, getAll, put } from "./db.js";
import { collectVisualSearchDeviceSnapshot, getVisualSearchMemorySnapshot } from "./visual-search-device.js";
import { getPhotoEmbeddingRecords, indexCachedPhotoThumbnails, rankCachedPhotoThumbnails } from "./visual-embeddings.js";
import {
  classifyVisualSearchBenchmark,
  qualifyVisualSearchPreflight,
  VISUAL_SEARCH_MODEL,
  VISUAL_SEARCH_THRESHOLDS
} from "./visual-search-policy.js";

const STATE_ID = "visual-search-state";
const CACHE_KEY = `famili-ia-siglip2-${VISUAL_SEARCH_MODEL.revision}`;
const REQUIRED_MODEL_FILES = [
  "config.json",
  "preprocessor_config.json",
  "special_tokens_map.json",
  "tokenizer.json",
  "tokenizer_config.json",
  "onnx/model_q4f16.onnx"
];

function delay(milliseconds) {
  return new Promise(resolve => setTimeout(resolve, milliseconds));
}

function abortError() {
  return new DOMException("Opération visuelle annulée.", "AbortError");
}

async function getModelCache() {
  if (!globalThis.caches) throw new Error("Le cache local du navigateur n'est pas disponible.");
  return caches.open(CACHE_KEY);
}

async function hasCompleteModelCache() {
  const cache = await getModelCache();
  const keys = await cache.keys();
  return REQUIRED_MODEL_FILES.every(file => keys.some(request => {
    const url = new URL(request.url);
    return url.pathname.includes(`/resolve/${VISUAL_SEARCH_MODEL.revision}/`) &&
      url.pathname.endsWith(`/${file}`);
  }));
}

async function removeModelCache() {
  if (!globalThis.caches) throw new Error("Le cache local du navigateur n'est pas disponible.");
  await caches.delete(CACHE_KEY);
}

function createWorkerClient(onProgress) {
  const worker = new Worker(new URL("./visual-search-worker.js", import.meta.url), { type: "module" });
  let nextRequestId = 0;
  const pending = new Map();
  let failure = null;
  worker.addEventListener("message", event => {
    const message = event.data;
    if (message.type === "progress") {
      onProgress?.(message);
      return;
    }
    const request = pending.get(message.requestId);
    if (!request) return;
    pending.delete(message.requestId);
    if (message.type === "error") request.reject(new Error(message.message));
    else request.resolve(message.result);
  });
  worker.addEventListener("error", event => {
    failure = new Error(event.message || "Le worker visuel a échoué.");
    for (const request of pending.values()) request.reject(failure);
    pending.clear();
  });
  return {
    request(type, payload = {}) {
      if (failure) return Promise.reject(failure);
      const requestId = `visual-${++nextRequestId}`;
      const promise = new Promise((resolve, reject) => pending.set(requestId, { resolve, reject }));
      worker.postMessage({ type, requestId, ...payload });
      return promise;
    },
    terminate(reason = abortError()) {
      worker.terminate();
      for (const request of pending.values()) request.reject(reason);
      pending.clear();
    }
  };
}

export function initVisualSearch({
  root = document.querySelector("#visual-search-panel"),
  getPhotos = () => [],
  getRevision = () => null,
  renderResults = () => {},
  getSnapshot = getVisualSearchMemorySnapshot,
  collectSnapshot = collectVisualSearchDeviceSnapshot,
  thresholds = VISUAL_SEARCH_THRESHOLDS,
  cacheExists = hasCompleteModelCache,
  clearCache = removeModelCache,
  confirmDelete = async () => false
} = {}) {
  if (!root || typeof getPhotos !== "function" || typeof renderResults !== "function") {
    throw new TypeError("Interface de recherche visuelle invalide.");
  }
  const statusElement = root.querySelector("#visual-search-status");
  const qualifyButton = root.querySelector("#visual-search-qualify");
  const downloadButton = root.querySelector("#visual-search-download");
  const cancelButton = root.querySelector("#visual-search-cancel");
  const disableButton = root.querySelector("#visual-search-disable");
  const deleteButton = root.querySelector("#visual-search-delete-model");
  const progressElement = root.querySelector("#visual-search-progress");
  const progressLabelElement = root.querySelector("#visual-search-progress-label");
  const resultsElement = root.querySelector("#visual-search-ranked-results");
  if (![statusElement, qualifyButton, downloadButton, cancelButton, disableButton, deleteButton,
    progressElement, resultsElement].every(Boolean)) {
    throw new Error("Les contrôles de recherche visuelle sont incomplets.");
  }

  let savedState = { status: "disabled", tier: null, enabled: false };
  let workerClient = null;
  let loadingWorkerClient = null;
  let workerLoadPromise = null;
  let indexController = null;
  let operationController = null;
  let modelDownloadInProgress = false;
  let lastIndexedRevision = null;
  let indexPromise = null;
  let searchGeneration = 0;
  let disposed = false;

  async function persistState(next) {
    savedState = { ...savedState, ...next, updatedAt: new Date().toISOString() };
    await put("source_sync", { id: STATE_ID, ...savedState });
    renderState();
  }

  function renderState(messageOverride = null) {
    const { status, tier, enabled } = savedState;
    root.dataset.state = status;
    root.dataset.reason = savedState.reason ?? "";
    qualifyButton.hidden = !["disabled", "incompatible", "user-disabled"].includes(status);
    downloadButton.hidden = status !== "awaiting-download";
    cancelButton.hidden = !["downloading", "qualifying", "loading", "indexing"].includes(status);
    disableButton.hidden = !enabled || !["available", "limited"].includes(status);
    deleteButton.hidden = !savedState.modelPresent;
    const showProgress = ["downloading", "qualifying", "loading", "indexing"].includes(status);
    progressElement.hidden = !showProgress;
    if (progressLabelElement) progressLabelElement.hidden = !showProgress;
    if (messageOverride) {
      statusElement.textContent = messageOverride;
      return;
    }
    const messages = {
      disabled: "La recherche visuelle est désactivée. La recherche par métadonnées et annotations reste disponible.",
      prequalifying: "Vérification locale des ressources de cet appareil…",
      incompatible: "La recherche visuelle n’est pas disponible sur cet appareil car ses ressources ne permettent pas de garantir un traitement suffisamment rapide et stable. Vous pouvez continuer à utiliser la recherche par date, lieu, événement, personne et annotations.",
      "awaiting-download": savedState.modelPresent
        ? `Préqualification réussie (${tier === "compatible" ? "Compatible" : "Compatible limité"}). Le modèle de recherche visuelle est déjà en cache local ; aucun téléchargement n'est nécessaire.`
        : `Préqualification réussie (${tier === "compatible" ? "Compatible" : "Compatible limité"}). Le modèle de recherche visuelle occupe environ 532 Mo. Un téléchargement ne démarre qu'après votre action explicite.`,
      downloading: "Chargement local du modèle, ou téléchargement explicite s'il manque. Aucune photo ne quitte cet appareil.",
      qualifying: "Vérification locale du modèle de recherche visuelle en cours. Les photos ne sont pas utilisées pendant ce test.",
      loading: "Chargement local du modèle de recherche visuelle. Aucun accès réseau n'est autorisé.",
      indexing: "Préparation des embeddings à partir des vignettes déjà présentes dans le cache local de Famili-IA…",
      available: "Recherche visuelle disponible. Les résultats restent des indices de classement, jamais des preuves.",
      limited: "Recherche visuelle disponible en mode limité. Les résultats restent des indices de classement, jamais des preuves.",
      "user-disabled": "La recherche visuelle est désactivée. Les vecteurs locaux sont conservés ; réactivez-la après une nouvelle vérification."
    };
    const tierLabel = tier === "compatible" ? "Compatible" : tier === "limited" ? "Compatible limité" : "";
    statusElement.textContent = messages[status] || messages.disabled;
    if (tierLabel && ["available", "limited"].includes(status)) {
      statusElement.textContent = `${tierLabel}. ${messages[status]}`;
    }
  }

  function setProgress(message, fraction = null) {
    progressElement.textContent = message;
    if (progressLabelElement) progressLabelElement.textContent = message;
    if (Number.isFinite(fraction)) {
      const boundedFraction = Math.max(0, Math.min(100, fraction));
      progressElement.value = boundedFraction;
      progressElement.setAttribute("aria-valuenow", String(boundedFraction));
    } else {
      progressElement.removeAttribute("value");
      progressElement.removeAttribute("aria-valuenow");
    }
  }

  function getCurrentPhotos() {
    return getPhotos().filter(photo => photo && typeof photo === "object");
  }

  function getActiveTierThresholds() {
    return savedState.tier === "compatible" ? thresholds.compatible : thresholds.limited;
  }

  async function assertRuntimeGuard() {
    let snapshot;
    try {
      snapshot = await getSnapshot();
    } catch (error) {
      await persistState({
        status: "incompatible",
        tier: "incompatible",
        enabled: false,
        reason: "runtime-measurement-unavailable"
      });
      throw error;
    }
    const tierThreshold = getActiveTierThresholds();
    if (!snapshot.runtimeAvailable || snapshot.lowMemory ||
        !Number.isFinite(snapshot.availableMemoryBytes) ||
        snapshot.availableMemoryBytes < tierThreshold.minimumRemainingMemoryBytes) {
      await persistState({
        status: "incompatible",
        tier: "incompatible",
        enabled: false,
        reason: "runtime-memory-guard-failed"
      });
      throw new Error("La mémoire disponible ne permet plus de poursuivre la recherche visuelle.");
    }
    return snapshot;
  }

  async function stopWorker() {
    const clients = [workerClient, loadingWorkerClient].filter(Boolean);
    workerClient = null;
    loadingWorkerClient = null;
    clients.forEach(client => client.terminate());
  }

  async function runPrequalification() {
    qualifyButton.disabled = true;
    await persistState({ status: "prequalifying", tier: null, enabled: false, modelPresent: false });
    try {
      const snapshot = await collectSnapshot();
      const modelPresent = await cacheExists();
      const result = qualifyVisualSearchPreflight(snapshot, {
        thresholds,
        requireModelStorage: !modelPresent
      });
      if (!result.compatible) {
        await persistState({
          status: "incompatible",
          tier: "incompatible",
          modelPresent,
          reason: result.reason
        });
        return;
      }
      await persistState({
        status: "awaiting-download",
        tier: result.tier,
        modelPresent,
        reason: null
      });
    } catch (error) {
      await persistState({ status: "incompatible", tier: "incompatible", reason: "measurement-failed" });
      statusElement.textContent =
        `La qualification locale a échoué : ${error instanceof Error ? error.message : "erreur non détaillée"} Aucune donnée ni aucun modèle n’a été téléchargé.`;
    } finally {
      qualifyButton.disabled = false;
    }
  }

  async function waitForWorkerRequest(request, timeoutMs, snapshots = null) {
    let settled = false;
    let result;
    let failure;
    request.then(value => {
      settled = true;
      result = value;
    }, error => {
      settled = true;
      failure = error;
    });
    const startedAt = performance.now();
    while (!settled) {
      if (operationController?.signal.aborted) throw abortError();
      await delay(1000);
      if (snapshots) snapshots.push(await getSnapshot());
      if (performance.now() - startedAt > timeoutMs) {
        throw new Error("L’opération de recherche visuelle a dépassé le délai maximal.");
      }
    }
    if (failure) throw failure;
    return result;
  }

  async function downloadAndQualify() {
    downloadButton.disabled = true;
    operationController = new AbortController();
    modelDownloadInProgress = false;
    try {
      const preflightSnapshot = await collectSnapshot();
      if (!preflightSnapshot.runtimeAvailable) {
        await persistState({ status: "incompatible", tier: "incompatible", enabled: false, reason: "measurement-unavailable" });
        return;
      }
      let modelCached = await cacheExists();
      const currentPreflight = qualifyVisualSearchPreflight(preflightSnapshot, {
        thresholds,
        requireModelStorage: !modelCached
      });
      if (!currentPreflight.compatible) {
        await persistState({
          status: "incompatible",
          tier: "incompatible",
          enabled: false,
          modelPresent: modelCached,
          reason: currentPreflight.reason
        });
        return;
      }
      await persistState({
        status: modelCached ? "qualifying" : "downloading",
        tier: currentPreflight.tier,
        modelPresent: modelCached
      });
      if (!modelCached) {
        modelDownloadInProgress = true;
        setProgress("Téléchargement local du modèle de recherche visuelle…");
        workerClient = createWorkerClient(message => {
          const progress = Number.isFinite(message.progress) ? `${Math.round(message.progress)} %` : "";
          setProgress(`${message.label}${progress ? ` · ${progress}` : ""}`, message.progress);
        });
        await waitForWorkerRequest(
          workerClient.request("download-model"),
          thresholds.maximumQualificationMs + 600000
        );
        await stopWorker();
        modelDownloadInProgress = false;
        modelCached = await cacheExists();
        if (!modelCached) throw new Error("Le modèle de recherche visuelle est incomplet après le téléchargement.");
      }

      const initialSnapshot = await collectSnapshot();
      if (!initialSnapshot.runtimeAvailable ||
          !Number.isFinite(initialSnapshot.availableMemoryBytes) ||
          !Number.isFinite(initialSnapshot.totalMemoryBytes) ||
          (initialSnapshot.memorySource !== "native-system" &&
            !Number.isFinite(initialSnapshot.memoryUsageBytes))) {
        throw new Error("Une mesure mémoire fiable manque après le chargement du modèle.");
      }
      const prequalifiedTier = savedState.tier === "compatible" ? thresholds.compatible : thresholds.limited;
      if (initialSnapshot.lowMemory ||
          initialSnapshot.totalMemoryBytes < prequalifiedTier.minimumRamBytes ||
          initialSnapshot.availableMemoryBytes < prequalifiedTier.minimumAvailableMemoryBytes) {
        await persistState({
          status: "incompatible",
          tier: "incompatible",
          enabled: false,
          modelPresent: true,
          reason: "post-download-resource-check"
        });
        return;
      }
      await persistState({ status: "qualifying", modelPresent: true });
      setProgress("Vérification locale du modèle de recherche visuelle…");
      workerClient = createWorkerClient(message => setProgress(message.label));
      const snapshots = [initialSnapshot];
      const request = workerClient.request("qualify");
      const requestResult = await waitForWorkerRequest(request, thresholds.maximumQualificationMs, snapshots);
      snapshots.push(await getSnapshot());

      const minimumAvailableMemoryBytes = Math.min(...snapshots.map(snapshot => snapshot.availableMemoryBytes));
      const maximumAppPssBytes = Math.max(...snapshots
        .map(snapshot => snapshot.appPssBytes)
        .filter(Number.isFinite));
      const maximumBrowserMemoryBytes = Math.max(...snapshots
        .map(snapshot => snapshot.memoryUsageBytes)
        .filter(Number.isFinite));
      const baselineAppPssBytes = initialSnapshot.appPssBytes;
      const baselineBrowserMemoryBytes = initialSnapshot.memoryUsageBytes;
      const pssGrowthBytes = Number.isFinite(maximumAppPssBytes) && Number.isFinite(baselineAppPssBytes)
        ? Math.max(0, maximumAppPssBytes - baselineAppPssBytes)
        : 0;
      const browserMemoryGrowthBytes = Number.isFinite(maximumBrowserMemoryBytes) && Number.isFinite(baselineBrowserMemoryBytes)
        ? Math.max(0, maximumBrowserMemoryBytes - baselineBrowserMemoryBytes)
        : 0;
      const benchmark = {
        ...requestResult,
        completed: true,
        totalMemoryBytes: initialSnapshot.totalMemoryBytes,
        initialAvailableMemoryBytes: initialSnapshot.availableMemoryBytes,
        minimumAvailableMemoryBytes,
        memoryGrowthBytes: Math.max(pssGrowthBytes, browserMemoryGrowthBytes),
        lowMemory: snapshots.some(snapshot => snapshot.lowMemory),
        durationMs: requestResult.durationMs,
        rendererLost: false
      };
      const classification = classifyVisualSearchBenchmark(benchmark, { thresholds });
      if (classification.tier === "incompatible") {
        await persistState({
          status: "incompatible",
          tier: "incompatible",
          enabled: false,
          modelPresent: true,
          reason: classification.reason,
          benchmark
        });
        return;
      }

      await persistState({
        status: classification.tier === "compatible" ? "available" : "limited",
        tier: classification.tier,
        enabled: true,
        modelPresent: true,
        reason: null,
        benchmark
      });
      const initialIndex = indexPhotos(getCurrentPhotos(), { revision: getRevision() });
      indexPromise = initialIndex;
      try {
        await initialIndex;
      } finally {
        if (indexPromise === initialIndex) indexPromise = null;
      }
    } catch (error) {
      if (error?.name === "AbortError" || operationController?.signal.aborted) {
        await persistState({
          status: "disabled",
          tier: null,
          enabled: false,
          modelPresent: await cacheExists().catch(() => false),
          reason: null
        });
      } else {
        await persistState({
          status: "incompatible",
          tier: "incompatible",
          enabled: false,
          modelPresent: await cacheExists().catch(() => false),
          reason: "qualification-failed"
        });
        statusElement.textContent =
          `La qualification visuelle a échoué : ${error instanceof Error ? error.message : "erreur non détaillée"} La fonctionnalité reste désactivée.`;
      }
    } finally {
      operationController = null;
      modelDownloadInProgress = false;
      downloadButton.disabled = false;
      if (savedState.status === "incompatible") await stopWorker();
    }
  }

  async function indexPhotos(photos, { signal, revision = null } = {}) {
    if (!workerClient) throw new Error("Le moteur visuel local n'est pas chargé.");
    indexController = new AbortController();
    const combinedSignal = signal ?? indexController.signal;
    await persistState({ status: "indexing", enabled: true });
    try {
      const result = await indexCachedPhotoThumbnails(photos, {
        signal: combinedSignal,
        embedImage: async imageBlob => {
          const result = await workerClient.request("embed-image", { imageBlob });
          if (!Number.isFinite(result.elapsedMs) ||
              result.elapsedMs > getActiveTierThresholds().maximumImageEncodingMs) {
            throw new Error("L'encodage d'une vignette dépasse le seuil mesuré pour cet appareil.");
          }
          await assertRuntimeGuard();
          return result;
        },
        onProgress: progress => {
          setProgress(`Vignettes indexées : ${progress.processed}/${progress.total}.`);
        }
      });
      lastIndexedRevision = revision;
      await persistState({
        status: savedState.tier === "compatible" ? "available" : "limited",
        enabled: true,
        indexedPhotos: result.processed,
        reason: null
      });
      return result;
    } catch (error) {
      if (disposed || savedState.status === "disabled" || savedState.status === "user-disabled") {
        return { cancelled: true };
      }
      if (error?.name !== "AbortError") {
        await persistState({ status: "incompatible", tier: "incompatible", enabled: false, reason: "indexing-failed" });
        throw error;
      }
      await persistState({
        status: savedState.tier === "compatible" ? "available" : "limited",
        enabled: true,
        reason: "indexing-paused"
      });
      return { cancelled: true };
    } finally {
      indexController = null;
    }
  }

  async function loadCachedWorker() {
    if (!await cacheExists()) {
      await persistState({ status: "awaiting-download", enabled: false, modelPresent: false });
      throw new Error("Le modèle de recherche visuelle n'est plus présent. Requalifiez l'appareil pour proposer son téléchargement.");
    }
    let snapshot;
    try {
      snapshot = await getSnapshot();
    } catch (error) {
      await persistState({
        status: "incompatible",
        tier: "incompatible",
        enabled: false,
        reason: "runtime-measurement-unavailable"
      });
      throw error;
    }
    const tierThreshold = getActiveTierThresholds();
    if (!snapshot.runtimeAvailable ||
        snapshot.availableMemoryBytes < tierThreshold.minimumAvailableMemoryBytes ||
        snapshot.lowMemory) {
      await persistState({ status: "incompatible", tier: "incompatible", enabled: false, reason: "memory-guard-failed" });
      throw new Error("La mémoire disponible ne permet plus d'activer la recherche visuelle.");
    }
    await persistState({ status: "loading", enabled: true });
    const client = createWorkerClient(message => setProgress(message.label));
    loadingWorkerClient = client;
    const startedAt = performance.now();
    try {
      await waitForWorkerRequest(client.request("load-cached"), tierThreshold.maximumModelLoadMs);
      const elapsedMs = performance.now() - startedAt;
      if (elapsedMs > tierThreshold.maximumModelLoadMs) {
        client.terminate();
        await persistState({ status: "incompatible", tier: "incompatible", enabled: false, reason: "load-time-exceeded" });
        throw new Error("Le chargement du modèle dépasse le seuil mesuré pour cet appareil.");
      }
      workerClient = client;
      loadingWorkerClient = null;
      await persistState({
        status: savedState.tier === "compatible" ? "available" : "limited",
        enabled: true
      });
      return workerClient;
    } catch (error) {
      const cancelled = loadingWorkerClient !== client && workerClient !== client;
      client.terminate(error);
      if (loadingWorkerClient === client) loadingWorkerClient = null;
      if (disposed || cancelled) throw error;
      await persistState({
        status: "incompatible",
        tier: "incompatible",
        enabled: false,
        reason: "cached-model-load-failed"
      });
      throw error;
    }
  }

  async function ensureCachedWorker() {
    if (workerClient) return workerClient;
    if (workerLoadPromise) return workerLoadPromise;
    const pendingLoad = loadCachedWorker();
    workerLoadPromise = pendingLoad;
    try {
      return await pendingLoad;
    } finally {
      if (workerLoadPromise === pendingLoad) workerLoadPromise = null;
    }
  }

  async function rank(query, photos, { revision = null, photosToIndex = photos } = {}) {
    const generation = ++searchGeneration;
    resultsElement.replaceChildren();
    resultsElement.hidden = true;
    if (!savedState.enabled || !["compatible", "limited"].includes(savedState.tier) ||
        typeof query !== "string" || !query.trim()) return [];
    try {
      const client = await ensureCachedWorker();
      if (revision !== null && revision !== lastIndexedRevision) {
        if (indexPromise) await indexPromise;
        if (revision !== lastIndexedRevision) {
          const pendingIndex = indexPhotos(photosToIndex, { revision });
          indexPromise = pendingIndex;
          try {
            await pendingIndex;
          } finally {
            if (indexPromise === pendingIndex) indexPromise = null;
          }
        }
      }
      if (generation !== searchGeneration) return [];
      const { vector, elapsedMs } = await client.request("embed-text", { text: query });
      if (!Number.isFinite(elapsedMs) || elapsedMs > getActiveTierThresholds().maximumTextEncodingMs) {
        await persistState({ status: "incompatible", tier: "incompatible", enabled: false, reason: "text-encoding-too-slow" });
        throw new Error("L'encodage de la requête dépasse le seuil mesuré pour cet appareil.");
      }
      await assertRuntimeGuard();
      if (generation !== searchGeneration) return [];
      const ranked = await rankCachedPhotoThumbnails(vector, photos);
      if (generation !== searchGeneration) return [];
      const topResults = ranked.slice(0, 12);
      renderResults(topResults);
      resultsElement.hidden = topResults.length === 0;
      return ranked;
    } catch (error) {
      if (generation !== searchGeneration) return [];
      resultsElement.replaceChildren();
      resultsElement.hidden = true;
      if (error?.name !== "AbortError") {
        console.error("La recherche visuelle locale a échoué.", error);
        statusElement.textContent = `Recherche visuelle indisponible : ${error instanceof Error ? error.message : "erreur non détaillée"} Les résultats exacts restent inchangés.`;
      }
      return [];
    }
  }

  function clearResults() {
    searchGeneration += 1;
    resultsElement.replaceChildren();
    resultsElement.hidden = true;
  }

  async function disable() {
    searchGeneration += 1;
    await stopWorker();
    await persistState({ status: "user-disabled", enabled: false });
    resultsElement.replaceChildren();
    resultsElement.hidden = true;
  }

  async function deleteModel() {
    const confirmed = await confirmDelete();
    if (!confirmed) return;
    searchGeneration += 1;
    operationController?.abort();
    indexController?.abort();
    await stopWorker();
    await clearCache();
    await persistState({
      status: "disabled",
      tier: null,
      enabled: false,
      modelPresent: false,
      reason: null,
      benchmark: null
    });
    resultsElement.replaceChildren();
    resultsElement.hidden = true;
  }

  async function cancel() {
    searchGeneration += 1;
    operationController?.abort();
    indexController?.abort();
    if (savedState.status === "downloading" || savedState.status === "qualifying") {
      await stopWorker();
      if (modelDownloadInProgress) await clearCache();
      await persistState({
        status: "disabled",
        tier: null,
        enabled: false,
        modelPresent: await cacheExists(),
        reason: null
      });
    } else if (savedState.status === "loading") {
      await stopWorker();
      await persistState({
        status: "disabled",
        tier: null,
        enabled: false,
        modelPresent: await cacheExists(),
        reason: null
      });
    }
  }

  const reportActionError = (action, error) => {
    statusElement.textContent = `${action} : ${error instanceof Error ? error.message : "erreur non détaillée"}`;
  };
  qualifyButton.addEventListener("click", () => {
    void runPrequalification().catch(error => reportActionError("La préqualification a échoué", error));
  });
  downloadButton.addEventListener("click", () => {
    void downloadAndQualify().catch(error => reportActionError("Le chargement du modèle de recherche visuelle a échoué", error));
  });
  cancelButton.addEventListener("click", () => {
    void cancel().catch(error => reportActionError("L’annulation a échoué", error));
  });
  disableButton.addEventListener("click", () => {
    void disable().catch(error => reportActionError("La désactivation a échoué", error));
  });
  deleteButton.addEventListener("click", () => {
    void deleteModel().catch(error => {
      statusElement.textContent = `Impossible de supprimer le modèle téléchargé : ${error instanceof Error ? error.message : "erreur non détaillée"}`;
    });
  });

  void (async () => {
    const existing = await get("source_sync", STATE_ID);
    if (existing) {
      const modelPresent = await cacheExists().catch(() => false);
      const hasTier = ["compatible", "limited"].includes(existing.tier);
      let status = "disabled";
      if (existing.status === "incompatible") status = "incompatible";
      else if (hasTier && existing.enabled) {
        status = existing.tier === "compatible" ? "available" : "limited";
      } else if (hasTier && existing.status === "awaiting-download") {
        status = "awaiting-download";
      } else if (hasTier && existing.status === "user-disabled") {
        status = "user-disabled";
      }
      savedState = {
        ...savedState,
        ...existing,
        status,
        modelPresent,
        enabled: hasTier && existing.enabled === true && modelPresent
      };
      if (existing.enabled && !modelPresent) {
        savedState = { ...savedState, status: "disabled", enabled: false, reason: "model-missing" };
      }
    }
    renderState();
  })().catch(error => {
    statusElement.textContent = `État de la recherche visuelle indisponible : ${error instanceof Error ? error.message : "erreur non détaillée"}`;
  });

  return {
    rank,
    clearResults,
    async dispose() {
      disposed = true;
      searchGeneration += 1;
      operationController?.abort();
      indexController?.abort();
      await stopWorker();
    },
    async requalify() {
      lastIndexedRevision = null;
      await runPrequalification();
    }
  };
}
