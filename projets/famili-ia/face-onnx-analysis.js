import { validateFaceMatchThresholds } from "./face-matching.js";
import {
  assertAnalysisResultSafe,
  assertProtocolVersion,
  assertReferenceTemplate,
  withProtocolVersion
} from "./face-worker-protocol.js";

const INITIALIZE_REQUEST_ID = "initialize-1";

function createAbortError() {
  return new DOMException("Analyse photo arrêtée.", "AbortError");
}

function createWorkerError(details) {
  const error = new Error(
    typeof details?.message === "string" ? details.message : "Erreur du worker facial."
  );
  error.name = typeof details?.name === "string" ? details.name : "Error";
  if (typeof details?.code === "string") error.code = details.code;
  return error;
}

function validateSignal(signal) {
  if (!signal || typeof signal.aborted !== "boolean" || typeof signal.addEventListener !== "function"
    || typeof signal.removeEventListener !== "function") {
    throw new TypeError("Un signal d'annulation doit être fourni.");
  }
}

function validateImage(image) {
  if (!image || !Number.isInteger(image.width) || image.width <= 0
    || !Number.isInteger(image.height) || image.height <= 0
    || (!(image.data instanceof Uint8Array) && !(image.data instanceof Uint8ClampedArray))
    || image.data.length !== image.width * image.height * 4
    || !(image.data.buffer instanceof ArrayBuffer)) {
    throw new TypeError("L'image doit fournir des pixels RGBA dans un buffer transférable.");
  }
}

function validateTimingMessage(data) {
  if (!data.timings || typeof data.timings !== "object" || Array.isArray(data.timings)) return false;
  const expectedKeys = data.phase === "initialize"
    ? ["sfaceSessionCreateMs", "yunetSessionCreateMs"]
    : data.phase === "analysis"
      ? ["sfaceMs", "workerProcessingMs", "yunetMs"]
      : [];
  const keys = Object.keys(data.timings).sort();
  return keys.length === expectedKeys.length
    && keys.every((key, index) => key === expectedKeys[index])
    && Object.values(data.timings).every(value => Number.isFinite(value) && value >= 0);
}

export function createYuNetSFaceAnalyzer(options = {}) {
  const {
    yunetModel,
    sfaceModel,
    detectorThreshold,
    nmsThreshold,
    matchingThresholds,
    onTiming
  } = options;
  if (onTiming !== undefined && typeof onTiming !== "function") {
    throw new TypeError("Le récepteur des durées du worker doit être une fonction.");
  }
  if (!(yunetModel instanceof ArrayBuffer) || yunetModel.byteLength === 0) {
    throw new TypeError("Le modèle YuNet doit être fourni sous forme de buffer local non vide.");
  }
  if (!(sfaceModel instanceof ArrayBuffer) || sfaceModel.byteLength === 0) {
    throw new TypeError("Le modèle SFace doit être fourni sous forme de buffer local non vide.");
  }
  validateFaceMatchThresholds(matchingThresholds);

  const worker = new Worker(new URL("./face-onnx-analysis.worker.js", import.meta.url), {
    type: "module"
  });
  let closed = false;
  let closing = false;
  let readyState = "pending";
  let activeRequest = null;
  let closeRequest = null;
  let closePromise = null;
  let nextRequestId = 1;
  let resolveReady;
  let rejectReady;
  const ready = new Promise((resolve, reject) => {
    resolveReady = resolve;
    rejectReady = reject;
  });
  ready.catch(() => {});

  function removeAbortListener(request) {
    request.signal.removeEventListener("abort", request.onAbort);
  }

  function settleRequest(request, error, result) {
    if (activeRequest !== request) return;
    activeRequest = null;
    removeAbortListener(request);
    if (error) request.reject(error);
    else request.resolve(result);
  }

  function terminate(error) {
    if (closed) return;
    closed = true;
    worker.terminate();
    if (readyState === "pending") {
      readyState = "failed";
      rejectReady(error);
    }
    if (activeRequest) settleRequest(activeRequest, error);
    if (closeRequest) {
      const request = closeRequest;
      closeRequest = null;
      request.reject(error);
    }
  }

  function onWorkerMessage({ data }) {
    if (!data || typeof data !== "object" || typeof data.type !== "string"
      || typeof data.requestId !== "string") {
      terminate(new Error("Réponse invalide du worker facial."));
      return;
    }
    try {
      assertProtocolVersion(data);
    } catch (error) {
      terminate(error);
      return;
    }

    if (data.requestId === INITIALIZE_REQUEST_ID) {
      if (data.type === "timing" && data.phase === "initialize"
        && typeof onTiming === "function" && validateTimingMessage(data)) {
        try {
          onTiming({ phase: data.phase, ...data.timings });
        } catch (error) {
          terminate(error);
        }
        return;
      }
      if (data.type === "ready" && readyState === "pending") {
        readyState = "ready";
        resolveReady();
        return;
      }
      if (data.type === "error" && readyState === "pending") {
        terminate(createWorkerError(data.error));
        return;
      }
      terminate(new Error("Réponse d'initialisation inattendue du worker facial."));
      return;
    }

    if (closeRequest && data.requestId === closeRequest.requestId) {
      const request = closeRequest;
      closeRequest = null;
      if (data.type === "closed") {
        closed = true;
        worker.terminate();
        request.resolve();
      } else if (data.type === "error") {
        const error = createWorkerError(data.error);
        terminate(error);
        request.reject(error);
      } else {
        terminate(new Error("Réponse de fermeture inattendue du worker facial."));
      }
      return;
    }

    if (!activeRequest || data.requestId !== activeRequest.requestId) {
      terminate(new Error("Réponse hors séquence du worker facial."));
      return;
    }
    if (data.type === "timing" && data.phase === "analysis"
      && typeof onTiming === "function" && validateTimingMessage(data)) {
      try {
        onTiming({ phase: data.phase, ...data.timings });
      } catch (error) {
        terminate(error);
      }
      return;
    }
    if (data.type === "analysis-started" && data.itemId === activeRequest.itemId) {
      if (typeof activeRequest.onAnalysisStarted === "function") {
        try {
          activeRequest.onAnalysisStarted({ itemId: data.itemId });
        } catch (error) {
          terminate(error);
        }
      }
      return;
    }
    if (data.type === "error") {
      settleRequest(activeRequest, createWorkerError(data.error));
      return;
    }
    if (data.type === "reference-template" && activeRequest.kind === "enroll-reference") {
      try {
        assertReferenceTemplate(data.template);
      } catch (error) {
        terminate(error);
        return;
      }
      settleRequest(activeRequest, null, { template: data.template });
      return;
    }
    if (activeRequest.kind !== "analyze" || data.type !== "result" || data.itemId !== activeRequest.itemId
      || !Array.isArray(data.faces)) {
      terminate(new Error("Résultat invalide du worker facial."));
      return;
    }
    try {
      assertAnalysisResultSafe(data.faces);
    } catch (error) {
      terminate(error);
      return;
    }
    settleRequest(activeRequest, null, { itemId: data.itemId, faces: data.faces });
  }

  function postAnalysis(request, item) {
    if (activeRequest !== request || closed) return;
    try {
      worker.postMessage(withProtocolVersion(request.kind === "enroll-reference"
        ? {
          type: "enroll-reference",
          requestId: request.requestId,
          itemId: item.id,
          image: item.image
        }
        : {
          type: "analyze",
          requestId: request.requestId,
          itemId: item.id,
          image: item.image,
          profiles: item.profiles
        }), [item.image.data.buffer]);
    } catch (error) {
      settleRequest(request, error);
    }
  }

  worker.addEventListener("message", onWorkerMessage);
  worker.addEventListener("error", event => {
    terminate(new Error(event.message || "Le worker facial a échoué."));
  });
  worker.addEventListener("messageerror", () => {
    terminate(new Error("La réponse du worker facial est illisible."));
  });

  try {
    worker.postMessage(withProtocolVersion({
      type: "initialize",
      requestId: INITIALIZE_REQUEST_ID,
      yunetModel,
      sfaceModel,
      detectorThreshold,
      nmsThreshold,
      matchingThresholds: {
        minimumSimilarity: matchingThresholds.minimumSimilarity,
        minimumMargin: matchingThresholds.minimumMargin
      },
      collectTimings: typeof onTiming === "function"
    }), [yunetModel, sfaceModel]);
  } catch (error) {
    terminate(error);
    throw error;
  }

  function submit(kind, item, { signal, onAnalysisStarted } = {}) {
    if (closed || closing) throw new Error("Le worker facial est fermé ou en cours de fermeture.");
    if (activeRequest) throw new Error("Le worker ne peut traiter qu'un élément à la fois.");
    validateSignal(signal);
    if (onAnalysisStarted !== undefined && typeof onAnalysisStarted !== "function") {
      throw new TypeError("Le suivi du démarrage d'analyse doit être une fonction.");
    }
    if (!item || typeof item !== "object" || typeof item.id !== "string" || !item.id.trim()) {
      throw new TypeError("L'élément à analyser doit avoir un identifiant.");
    }
    if (kind === "analyze" && !Array.isArray(item.profiles)) {
      throw new TypeError("Les profils de référence doivent être fournis pour cette analyse.");
    }
    validateImage(item.image);
    if (signal.aborted) throw createAbortError();

    return new Promise((resolve, reject) => {
      const request = {
        kind,
        requestId: `${kind === "analyze" ? "analysis" : "reference"}-${nextRequestId++}`,
        itemId: item.id,
        signal,
        onAnalysisStarted,
        resolve,
        reject,
        onAbort: null
      };
      request.onAbort = () => {
        if (activeRequest !== request) return;
        terminate(createAbortError());
      };
      activeRequest = request;
      signal.addEventListener("abort", request.onAbort, { once: true });

      if (readyState === "ready") {
        postAnalysis(request, item);
      } else {
        ready.then(() => postAnalysis(request, item), error => settleRequest(request, error));
      }
    });
  }

  return {
    ready,

    analyzeItem(item, options = {}) {
      return submit("analyze", item, options);
    },

    // Photo de référence : renvoie le gabarit seulement si exactement un visage est détecté.
    async extractReferenceTemplate(item, options = {}) {
      const { template } = await submit("enroll-reference", item, options);
      return template;
    },

    close() {
      if (closePromise) return closePromise;
      if (closed) return Promise.resolve();
      if (activeRequest) {
        return Promise.reject(new Error("Une analyse doit se terminer avant la fermeture du worker."));
      }

      closing = true;
      closePromise = ready.then(() => new Promise((resolve, reject) => {
        if (closed) {
          resolve();
          return;
        }
        const requestId = `close-${nextRequestId++}`;
        closeRequest = { requestId, resolve, reject };
        try {
          worker.postMessage(withProtocolVersion({ type: "close", requestId }));
        } catch (error) {
          terminate(error);
        }
      })).catch(error => {
        if (!closed) terminate(error);
        throw error;
      });
      return closePromise;
    }
  };
}
