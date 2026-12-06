import { createFaceConsentService, createFaceConsentDialog } from "./face-consent.js";
import { createFaceIndexingController } from "./face-indexing-controller.js";
import { createBoundedImageDecoder } from "./face-image-decoder.js";
import { createYuNetSFaceAnalyzer } from "./face-onnx-analysis.js";
import { summarizeFaceE5Batch } from "./face-e5-metrics.js";
import { describeFiles } from "./face-photo-source.js";
import { createFaceTaskPanel } from "./face-task-panel.js";

const MODEL_FILES = [
  "face_detection_yunet_2023mar.onnx",
  "face_recognition_sface_2021dec.onnx"
];

function createVolatileStorage() {
  const values = new Map();
  return {
    getItem(key) {
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      values.set(key, String(value));
    },
    removeItem(key) {
      values.delete(key);
    }
  };
}

function errorCode(error) {
  return typeof error?.code === "string" && /^[a-z0-9-]+$/i.test(error.code)
    ? error.code
    : "task-failed";
}

function roundedMilliseconds(value) {
  return Math.round(value * 10) / 10;
}

function startFrameProbe() {
  const intervals = [];
  let previousFrame = null;
  let frameHandle = null;
  let active = true;
  const sample = timestamp => {
    if (!active) return;
    if (previousFrame !== null) intervals.push(timestamp - previousFrame);
    previousFrame = timestamp;
    frameHandle = requestAnimationFrame(sample);
  };
  frameHandle = requestAnimationFrame(sample);
  return () => {
    active = false;
    if (frameHandle !== null) cancelAnimationFrame(frameHandle);
    const sorted = [...intervals].sort((left, right) => left - right);
    const percentileIndex = Math.max(0, Math.ceil(sorted.length * 0.95) - 1);
    return {
      count: sorted.length,
      p95Ms: sorted.length ? roundedMilliseconds(sorted[percentileIndex]) : null,
      maxMs: sorted.length ? roundedMilliseconds(sorted.at(-1)) : null,
      interruptionsOver500Ms: intervals.filter(interval => interval > 500).length
    };
  };
}

async function loadModel(fileName, signal) {
  const directory = import.meta.env.DEV ? "/tests/fixtures/face-models/" : "/face-e5/models/";
  const response = await fetch(`${directory}${fileName}`, {
    signal,
    cache: "no-store",
    credentials: "same-origin"
  });
  if (!response.ok) {
    const error = new Error("Un modèle de test local n'a pas pu être chargé.");
    error.code = "model-load-failed";
    throw error;
  }
  const model = await response.arrayBuffer();
  if (model.byteLength === 0) {
    const error = new Error("Un modèle de test local est vide.");
    error.code = "model-empty";
    throw error;
  }
  return model;
}

function setConsentQaCopy(dialog) {
  dialog.querySelector("[data-face-consent-purpose]").textContent =
    "Mode QA E.5 : seules les photos synthétiques sélectionnées sont analysées. Aucun rapprochement nominatif n'est activé.";
  dialog.querySelector("[data-face-consent-results]").textContent =
    "Ce parcours de test ne crée ni n'affiche d'association et n'ajoute rien à l'inventaire documentaire.";
  dialog.querySelector("[data-face-consent-receipt]").textContent =
    "En mode QA, le reçu de décision reste en mémoire jusqu'à la fermeture. Aucune photo ni aucun résultat n'est écrit dans un stockage persistant.";
}

function appendElement(parent, tagName, { className, text, type, id } = {}) {
  const element = document.createElement(tagName);
  if (className) element.className = className;
  if (text) element.textContent = text;
  if (type) element.type = type;
  if (id) element.id = id;
  parent.append(element);
  return element;
}

export function mountFaceE5Qa() {
  if (import.meta.env.MODE !== "face-e5") return;
  if (document.querySelector("#face-e5-qa-section")) return;

  const dropZone = document.querySelector("#drop-zone");
  const consentDialog = document.querySelector("#face-consent-dialog");
  const taskPanelNode = document.querySelector("#face-task-panel");
  if (!dropZone || !consentDialog || !taskPanelNode) {
    throw new Error("Les points de montage QA E.5 sont absents de l'application.");
  }

  setConsentQaCopy(consentDialog);
  const panel = createFaceTaskPanel(taskPanelNode);
  const section = appendElement(dropZone.parentElement, "section", {
    className: "face-e5-qa",
    id: "face-e5-qa-section"
  });
  dropZone.after(section);
  section.setAttribute("aria-labelledby", "face-e5-qa-title");
  appendElement(section, "h2", {
    id: "face-e5-qa-title",
    text: "Validation E.5 — mode QA"
  });
  appendElement(section, "p", {
    text: "Parcours réservé aux fixtures synthétiques locales. Il est distinct de l'import documentaire : aucun fichier ne rejoint l'inventaire. Sur Android, utilisez Parcourir > Documents > Famili-IA-E5-v2, pas Photos."
  });

  const controls = appendElement(section, "div", { className: "face-e5-qa__controls" });
  const selectButton = appendElement(controls, "button", {
    className: "ui-button ui-button--secondary",
    id: "face-e5-qa-select",
    text: "Choisir des fixtures synthétiques",
    type: "button"
  });
  const input = appendElement(section, "input", {
    className: "visually-hidden",
    id: "face-e5-qa-input",
    type: "file"
  });
  input.multiple = true;
  input.accept = "*/*";
  input.setAttribute("aria-label", "Choisir des photos synthétiques pour la validation E.5");
  const startButton = appendElement(controls, "button", {
    className: "ui-button",
    id: "face-e5-qa-start",
    text: "Démarrer l'analyse E.5",
    type: "button"
  });
  startButton.hidden = true;
  const status = appendElement(section, "p", {
    className: "face-e5-qa__status",
    id: "face-e5-qa-status"
  });
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");

  const consentStorage = createVolatileStorage();
  let controller = null;
  let nextPhotoId = 1;
  let taskSequence = 0;
  let analyzerReadyMs = null;
  let firstResultMs = null;
  let batchStartedAt = null;
  let stopFrameProbe = null;
  let timingProfile = null;
  let activeImageTiming = null;

  function createController() {
    let analyzer = null;
    const consent = createFaceConsentService({ storage: consentStorage });
    return createFaceIndexingController({
      consent,
      ask: createFaceConsentDialog(consentDialog),
      analyzer: {
        async analyzeItem(item, options) {
          if (!analyzer) throw new Error("L'analyseur QA E.5 n'est pas prêt.");
          const workerStartedAt = performance.now();
          try {
            const result = await analyzer.analyzeItem(item, options);
            if (firstResultMs === null && batchStartedAt !== null) {
              firstResultMs = roundedMilliseconds(performance.now() - batchStartedAt);
            }
            return result;
          } finally {
            if (activeImageTiming) {
              activeImageTiming.workerRoundTripMs += performance.now() - workerStartedAt;
            }
          }
        }
      },
      decodeImage: createBoundedImageDecoder({
        onTiming(timing) {
          if (!activeImageTiming) return;
          activeImageTiming.headerReadMs += timing.headerReadMs;
          activeImageTiming.imageDecodeMs += timing.imageDecodeMs;
          activeImageTiming.canvasDrawMs += timing.canvasDrawMs;
          activeImageTiming.pixelReadbackMs += timing.pixelReadbackMs;
          activeImageTiming.decoderOtherMs += timing.decoderOtherMs;
        }
      }),
      async prepare({ signal }) {
        const prepareStartedAt = performance.now();
        const modelLoadStartedAt = performance.now();
        const loadedModels = await Promise.all(MODEL_FILES.map(async (fileName, index) => {
          const startedAt = performance.now();
          const model = await loadModel(fileName, signal);
          return {
            key: index === 0 ? "yunet" : "sface",
            model,
            durationMs: performance.now() - startedAt
          };
        }));
        if (signal.aborted) throw new DOMException("Préparation arrêtée.", "AbortError");
        const modelsLoadedAt = performance.now();
        if (timingProfile) {
          timingProfile.initialization.modelLoads = loadedModels.map(({ key, durationMs }) => ({
            model: key,
            durationMs: roundedMilliseconds(durationMs)
          }));
          timingProfile.initialization.modelLoadWallMs =
            roundedMilliseconds(modelsLoadedAt - modelLoadStartedAt);
        }
        const workerStartedAt = performance.now();
        analyzer = createYuNetSFaceAnalyzer({
          yunetModel: loadedModels[0].model,
          sfaceModel: loadedModels[1].model,
          detectorThreshold: 0.3,
          nmsThreshold: 0.3,
          matchingThresholds: { minimumSimilarity: 0.99, minimumMargin: 0.05 },
          onTiming(timing) {
            if (!timingProfile) return;
            if (timing.phase === "initialize") {
              timingProfile.initialization.workerSessions = {
                yunetSessionCreateMs: timing.yunetSessionCreateMs,
                sfaceSessionCreateMs: timing.sfaceSessionCreateMs
              };
              return;
            }
            if (timing.phase === "analysis" && activeImageTiming) {
              activeImageTiming.yunetMs += timing.yunetMs;
              activeImageTiming.sfaceMs += timing.sfaceMs;
              activeImageTiming.workerProcessingMs += timing.workerProcessingMs;
            }
          }
        });
        await analyzer.ready;
        analyzerReadyMs = roundedMilliseconds(performance.now() - prepareStartedAt);
        if (timingProfile) {
          const workerInitializationWallMs = performance.now() - workerStartedAt;
          const workerSessions = timingProfile.initialization.workerSessions;
          timingProfile.initialization.workerInitializationWallMs =
            roundedMilliseconds(workerInitializationWallMs);
          timingProfile.initialization.workerStartupAndTransferResidualMs = workerSessions
            ? roundedMilliseconds(workerInitializationWallMs
              - workerSessions.yunetSessionCreateMs - workerSessions.sfaceSessionCreateMs)
            : null;
          timingProfile.initialization.ortRuntimeInitialization =
            "Inclus dans la première création de session YuNet ; durée isolée non exposée par ONNX Runtime Web.";
        }
        if (signal.aborted) throw new DOMException("Préparation arrêtée.", "AbortError");
      },
      loadProfiles: async () => [],
      async dispose() {
        const currentAnalyzer = analyzer;
        analyzer = null;
        const cleanupStartedAt = performance.now();
        try {
          if (currentAnalyzer) await currentAnalyzer.close();
        } finally {
          if (timingProfile) {
            timingProfile.workerCleanupMs += performance.now() - cleanupStartedAt;
          }
        }
      },
      onState(update) {
        if (update.state === "running" && !stopFrameProbe) {
          stopFrameProbe = startFrameProbe();
        }
        if (update.state !== "selecting") {
          const startedAt = performance.now();
          try {
            panel.onState(update);
          } finally {
            if (timingProfile && batchStartedAt !== null) {
              timingProfile.uiStateMs += performance.now() - startedAt;
            }
          }
        }
      },
      onProgress(update) {
        const startedAt = performance.now();
        try {
          panel.onProgress(update);
        } finally {
          if (timingProfile && batchStartedAt !== null && update.completed > 0) {
            const imageTiming = timingProfile.images[update.completed - 1];
            if (imageTiming) {
              imageTiming.progressUiMs += performance.now() - startedAt;
              imageTiming.endToEndMs = performance.now() - imageTiming.startedAt;
            }
          }
        }
      },
    });
  }

  selectButton.addEventListener("click", () => input.click());
  input.addEventListener("change", () => {
    const files = Array.from(input.files ?? []);
    input.value = "";
    if (!files.length) return;
    try {
      controller ??= createController();
      const descriptors = describeFiles(
        files,
        () => `face-e5-photo-${nextPhotoId++}`
      ).map(descriptor => ({
        ...descriptor,
        async read() {
          const startedAt = performance.now();
          batchStartedAt ??= startedAt;
          const imageTiming = {
            index: (timingProfile?.images.length ?? 0) + 1,
            startedAt,
            descriptorReadMs: 0,
            headerReadMs: 0,
            imageDecodeMs: 0,
            canvasDrawMs: 0,
            pixelReadbackMs: 0,
            decoderOtherMs: 0,
            yunetMs: 0,
            sfaceMs: 0,
            workerProcessingMs: 0,
            workerRoundTripMs: 0,
            progressUiMs: 0,
            endToEndMs: 0
          };
          timingProfile?.images.push(imageTiming);
          activeImageTiming = imageTiming;
          try {
            return await descriptor.read();
          } finally {
            imageTiming.descriptorReadMs += performance.now() - startedAt;
          }
        }
      }));
      const selection = controller.addSelection(descriptors);
      const total = controller.selectedCount;
      startButton.hidden = total === 0;
      selectButton.textContent = "Ajouter d'autres fixtures";
      status.textContent = `${total} photo(s) synthétique(s) sélectionnée(s). ${
        selection.rejected.length
          ? `${selection.rejected.length} fichier(s) ignoré(s) selon le format ou les limites.`
          : "Vous pouvez ajouter une autre sélection avant de démarrer."
      }`;
    } catch (error) {
      console.error("Impossible d'ajouter la sélection synthétique E.5.", error);
      status.textContent = `La sélection QA a échoué (${errorCode(error)}).`;
    }
  });

  startButton.addEventListener("click", async () => {
    if (!controller || controller.selectedCount === 0) return;
    const currentController = controller;
    const total = currentController.selectedCount;
    analyzerReadyMs = null;
    firstResultMs = null;
    batchStartedAt = null;
    activeImageTiming = null;
    timingProfile = {
      images: [],
      initialization: {},
      workerCleanupMs: 0,
      uiStateMs: 0
    };
    selectButton.disabled = true;
    startButton.disabled = true;
    panel.attach(() => currentController.cancel());
    try {
      const summary = await currentController.start({
        taskId: `face-e5-qa-${++taskSequence}`,
        scopeLabel: `Mode QA E.5 — ${total} photo(s) synthétique(s)`
      });
      const completedAt = performance.now();
      status.textContent = `Tâche terminée : ${summary.completed} photo(s) parcourue(s), ${
        summary.skipped
      } ignorée(s). Aucun résultat n'est enregistré.`;
      if (batchStartedAt !== null) {
        const frameMetrics = stopFrameProbe?.() ?? {
          count: 0,
          p95Ms: null,
          maxMs: null,
          interruptionsOver500Ms: 0
        };
        stopFrameProbe = null;
        const batchMs = completedAt - batchStartedAt;
        const batchProfile = summarizeFaceE5Batch({
          images: timingProfile.images.map(image => ({
            index: image.index,
            fileReadMs: image.descriptorReadMs + image.headerReadMs,
            imageDecodeMs: image.imageDecodeMs,
            canvasDrawMs: image.canvasDrawMs,
            pixelReadbackMs: image.pixelReadbackMs,
            decoderOtherMs: image.decoderOtherMs,
            yunetMs: image.yunetMs,
            sfaceMs: image.sfaceMs,
            workerProcessingMs: image.workerProcessingMs,
            workerRoundTripMs: image.workerRoundTripMs,
            progressUiMs: image.progressUiMs,
            endToEndMs: image.endToEndMs
          })),
          batchMs,
          workerCleanupMs: timingProfile.workerCleanupMs,
          uiStateMs: timingProfile.uiStateMs
        });
        const metrics = {
          imageCount: total,
          analyzerReadyMs,
          firstResultMs,
          batchMs: roundedMilliseconds(batchMs),
          initialization: {
            ...timingProfile.initialization,
            workerSessions: timingProfile.initialization.workerSessions
              ? {
                yunetSessionCreateMs: roundedMilliseconds(
                  timingProfile.initialization.workerSessions.yunetSessionCreateMs
                ),
                sfaceSessionCreateMs: roundedMilliseconds(
                  timingProfile.initialization.workerSessions.sfaceSessionCreateMs
                )
              }
              : null
          },
          batch: batchProfile,
          frameIntervalCount: frameMetrics.count,
          frameIntervalP95Ms: frameMetrics.p95Ms,
          frameIntervalMaxMs: frameMetrics.maxMs,
          frameInterruptionsOver500Ms: frameMetrics.interruptionsOver500Ms
        };
        globalThis.__FACE_E5_QA_LAST_METRICS__ = metrics;
        console.info("[FACE_E5_QA_METRICS]", JSON.stringify(metrics));
      }
    } catch (error) {
      const code = errorCode(error);
      if (code !== "refused" && code !== "cancelled") {
        console.error("La tâche QA E.5 a échoué.", error);
      }
      status.textContent = code === "refused"
        ? "Accord refusé : aucune photo n'a été lue."
        : code === "cancelled"
          ? "Tâche annulée. Aucun résultat n'est enregistré."
          : `La tâche QA a échoué (${code}). Aucun résultat n'est enregistré.`;
    } finally {
      if (stopFrameProbe) {
        stopFrameProbe();
        stopFrameProbe = null;
      }
      if (currentController.cleanupError) {
        console.error("Le nettoyage de la tâche QA E.5 a échoué.", currentController.cleanupError);
        status.textContent = `Le nettoyage a échoué (${errorCode(currentController.cleanupError)}).`;
      }
      controller = null;
      selectButton.disabled = false;
      selectButton.textContent = "Choisir des fixtures synthétiques";
      startButton.disabled = false;
      startButton.hidden = true;
    }
  });
}
