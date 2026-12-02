function createAbortError() {
  return new DOMException("Analyse photo arrêtée.", "AbortError");
}

function createWorkerError(details) {
  const error = new Error(details?.message || "Erreur du worker d'analyse synthétique.");
  error.name = typeof details?.name === "string" ? details.name : "Error";
  return error;
}

function copyProfiles(profiles) {
  if (!Array.isArray(profiles)) {
    throw new TypeError("Les profils enrôlés doivent être une liste.");
  }
  return profiles.map(profile => ({
    id: profile?.id,
    embeddings: profile?.embeddings
  }));
}

function validateSignal(signal) {
  if (!signal || typeof signal.aborted !== "boolean" || typeof signal.addEventListener !== "function"
    || typeof signal.removeEventListener !== "function") {
    throw new TypeError("Un signal d'annulation doit être fourni.");
  }
}

export function createSyntheticFaceAnalyzer({ profiles, thresholds } = {}) {
  const workerProfiles = copyProfiles(profiles);
  const worker = new Worker(new URL("./synthetic-face-analysis.worker.js", import.meta.url), {
    type: "module"
  });
  let closed = false;
  let readyState = "pending";
  let activeRequest = null;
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

  function closeWorker(error = null) {
    if (closed) return;
    closed = true;
    worker.terminate();
    if (readyState === "pending") {
      readyState = "failed";
      rejectReady(error || new Error("Le worker a été fermé avant son initialisation."));
    }
    if (activeRequest) {
      settleRequest(activeRequest, error || new Error("Le worker d'analyse synthétique a été fermé."));
    }
  }

  worker.addEventListener("message", ({ data }) => {
    if (!data || typeof data !== "object" || typeof data.type !== "string") {
      closeWorker(new Error("Réponse invalide du worker d'analyse synthétique."));
      return;
    }
    if (data.type === "ready") {
      if (readyState !== "pending") {
        closeWorker(new Error("Réponse d'initialisation inattendue du worker."));
        return;
      }
      readyState = "ready";
      resolveReady();
      return;
    }
    if (data.type === "init-error") {
      closeWorker(createWorkerError(data.error));
      return;
    }
    if (data.type !== "result" || !activeRequest || data.requestId !== activeRequest.requestId) {
      closeWorker(new Error("Réponse hors séquence du worker d'analyse synthétique."));
      return;
    }
    if (data.error) {
      settleRequest(activeRequest, createWorkerError(data.error));
      return;
    }
    settleRequest(activeRequest, null, data.result);
  });

  worker.addEventListener("error", event => {
    closeWorker(new Error(event.message || "Le worker d'analyse synthétique a échoué."));
  });
  worker.addEventListener("messageerror", () => {
    closeWorker(new Error("La réponse du worker d'analyse synthétique est illisible."));
  });

  try {
    worker.postMessage({
      type: "initialize",
      profiles: workerProfiles,
      thresholds: {
        minimumSimilarity: thresholds?.minimumSimilarity,
        minimumMargin: thresholds?.minimumMargin
      }
    });
  } catch (error) {
    closeWorker(error);
    throw error;
  }

  return {
    analyzeItem(item, { signal } = {}) {
      if (closed) throw new Error("Le worker d'analyse synthétique est fermé.");
      if (activeRequest) throw new Error("Le worker ne peut traiter qu'un élément à la fois.");
      validateSignal(signal);
      if (!item || typeof item !== "object" || typeof item.id !== "string" || !item.id.trim()) {
        throw new TypeError("L'élément synthétique doit avoir un identifiant.");
      }
      if (!item.syntheticImage || item.syntheticImage.type !== "synthetic-face-fixture"
        || !Array.isArray(item.syntheticImage.faces)) {
        throw new TypeError("L'élément doit contenir une fixture faciale synthétique.");
      }
      if (signal.aborted) throw createAbortError();

      return new Promise((resolve, reject) => {
        const request = {
          requestId: nextRequestId++,
          signal,
          resolve,
          reject,
          onAbort: null
        };
        request.onAbort = () => {
          if (activeRequest !== request) return;
          closeWorker(createAbortError());
        };
        activeRequest = request;
        signal.addEventListener("abort", request.onAbort, { once: true });

        ready.then(() => {
          if (activeRequest !== request || closed) return;
          try {
            worker.postMessage({
              type: "analyze",
              requestId: request.requestId,
              itemId: item.id,
              image: {
                type: item.syntheticImage.type,
                faces: item.syntheticImage.faces.map(face => ({
                  faceId: face?.faceId,
                  box: face?.box,
                  landmarks: face?.landmarks,
                  embedding: face?.embedding
                }))
              }
            });
          } catch (error) {
            settleRequest(request, error);
          }
        }, error => settleRequest(request, error));
      });
    },
    close() {
      closeWorker();
    }
  };
}
