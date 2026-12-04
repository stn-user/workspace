import { runFaceAnalysisTask } from "./face-analysis-task.js";
import {
  pruneExpiredFaceConsentReceipts,
  recordFaceConsentReceipt
} from "./face-consent-receipts.js";

export {
  FACE_CONSENT_RECEIPT_STORAGE_KEY,
  FACE_CONSENT_RECEIPT_TTL_MS,
  FACE_CONSENT_SCOPE,
  FaceConsentReceiptError
} from "./face-consent-receipts.js";

// Notice produit versionnée ; sa conformité juridique reste à valider séparément.
export const FACE_CONSENT_NOTICE_VERSION = "2026-12-04.2";

const EVENT_TYPES = new Set(["requested", "granted", "refused", "withdrawn", "ended"]);

export class FaceConsentError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "FaceConsentError";
    this.code = code;
  }
}

export class FaceConsentTaskCancelledError extends Error {
  constructor() {
    super("La tâche d'indexation faciale a été annulée.");
    this.name = "AbortError";
    this.code = "cancelled";
    this.status = "cancelled";
  }
}

function abortError(message) {
  return new DOMException(message, "AbortError");
}

/**
 * Reçus non biométriques en stockage local, accords actifs en mémoire et propres
 * à une tâche. Un stockage défaillant bloque la tâche plutôt que de continuer.
 */
export function createFaceConsentService({
  onEvent = () => {},
  storage = globalThis.localStorage,
  now = () => Date.now()
} = {}) {
  const grants = new Map();

  function emit(type) {
    if (EVENT_TYPES.has(type)) onEvent({ type });
  }

  function pruneExpired() {
    return pruneExpiredFaceConsentReceipts({ storage, now });
  }

  function saveReceipt(decision) {
    return recordFaceConsentReceipt({
      decision,
      noticeVersion: FACE_CONSENT_NOTICE_VERSION,
      storage,
      now
    });
  }

  function isValid(grant) {
    return Boolean(grant) && grants.get(grant.taskId) === grant && grant.active;
  }

  function close(grant, type) {
    if (!isValid(grant)) return false;
    grant.active = false;
    grants.delete(grant.taskId);
    for (const listener of grant.listeners) listener();
    grant.listeners.clear();
    emit(type);
    return true;
  }

  async function request({ taskId, scopeLabel = "", ask, signal } = {}) {
    if (typeof taskId !== "string" || !taskId.trim()) {
      throw new TypeError("Un identifiant de tâche est requis.");
    }
    if (typeof ask !== "function") {
      throw new TypeError("Une fonction de demande d'accord est requise.");
    }
    if (grants.has(taskId)) {
      throw new FaceConsentError("already-active", "Un accord est déjà actif pour cette tâche.");
    }
    pruneExpired();
    emit("requested");
    let decision;
    try {
      decision = signal?.aborted ? "refused" : await ask({ taskId, scopeLabel, signal });
    } catch {
      throw new FaceConsentError(
        "prompt-failed",
        "La demande d'accord a échoué : aucune photo n'a été lue."
      );
    }
    if (decision !== "granted") {
      saveReceipt("refused");
      emit("refused");
      return null;
    }
    saveReceipt("accepted");
    if (signal?.aborted || grants.has(taskId)) {
      emit("refused");
      return null;
    }
    const grant = {
      taskId,
      noticeVersion: FACE_CONSENT_NOTICE_VERSION,
      active: true,
      listeners: new Set()
    };
    grants.set(taskId, grant);
    emit("granted");
    return grant;
  }

  pruneExpired();
  return {
    request,
    isValid,
    getReceipts: () => pruneExpired().map(receipt => ({ ...receipt })),
    withdraw: (grant) => close(grant, "withdrawn"),
    end: (grant) => close(grant, "ended"),
    onWithdrawn(grant, listener) {
      if (!isValid(grant)) {
        listener();
        return;
      }
      grant.listeners.add(listener);
    }
  };
}

function guardItems(items, consent, grant) {
  if (Array.isArray(items) || !items || typeof items === "string") return items;
  const iterator = typeof items[Symbol.asyncIterator] === "function"
    ? items[Symbol.asyncIterator]()
    : items[Symbol.iterator]();
  return {
    [Symbol.asyncIterator]() {
      return this;
    },
    async next() {
      if (!consent.isValid(grant)) {
        await iterator.return?.();
        throw abortError("Accord retiré ou expiré.");
      }
      return iterator.next();
    },
    return: (value) => iterator.return?.(value) ?? Promise.resolve({ done: true, value })
  };
}

/**
 * Garde de démarrage : sans accord valide pour cette tâche, ni la source ni
 * l'analyseur ne sont appelés. L'accord est consommé à la fin de la tâche.
 */
export async function runConsentedFaceAnalysisTask({
  consent,
  taskId,
  scopeLabel,
  ask,
  signal,
  ...taskOptions
}) {
  const onState = taskOptions.onState ?? (() => {});
  if (typeof onState !== "function") {
    throw new TypeError("Le suivi d'état de la tâche doit être une fonction.");
  }
  onState({ state: "awaiting-consent" });
  let grant;
  try {
    grant = await consent.request({ taskId, scopeLabel, ask, signal });
  } catch (error) {
    onState({ state: "failed" });
    throw error;
  }
  if (!grant) {
    onState({ state: "refused" });
    throw new FaceConsentError("refused", "Accord absent ou refusé : aucune photo n'a été lue.");
  }
  let cancelled = Boolean(signal?.aborted);
  const markCancelled = () => {
    if (cancelled) return;
    cancelled = true;
    consent.withdraw(grant);
  };
  signal?.addEventListener("abort", markCancelled, { once: true });
  consent.onWithdrawn(grant, markCancelled);
  if (cancelled) consent.withdraw(grant);
  const { analyzeItem } = taskOptions;
  try {
    onState({ state: "running" });
    if (cancelled) throw new FaceConsentTaskCancelledError();
    // Cancellation is checked between photos so the current analyzer can clean up.
    const result = await runFaceAnalysisTask({
      ...taskOptions,
      items: guardItems(taskOptions.items, consent, grant),
      signal: new AbortController().signal,
      shouldCancel: () => cancelled,
      analyzeItem(item, context) {
        if (!consent.isValid(grant)) throw abortError("Accord retiré ou expiré.");
        return analyzeItem(item, context);
      }
    });
    onState({ state: "completed" });
    return result;
  } catch (error) {
    if (cancelled || error?.code === "cancelled") {
      onState({ state: "cancelled" });
      throw new FaceConsentTaskCancelledError();
    }
    onState({ state: "failed" });
    throw error;
  } finally {
    signal?.removeEventListener("abort", markCancelled);
    consent.end(grant);
  }
}

/**
 * Relie un <dialog> accessible à la demande d'accord. Refus par défaut :
 * fermeture, Échap ou signal d'annulation valent refus ; la case n'est pas précochée.
 */
export function createFaceConsentDialog(dialog) {
  const scope = dialog.querySelector("[data-face-consent-scope]");
  const acknowledge = dialog.querySelector("[data-face-consent-acknowledge]");
  const accept = dialog.querySelector("[data-face-consent-accept]");
  const refuse = dialog.querySelector("[data-face-consent-refuse]");
  const close = dialog.querySelector("[data-face-consent-close]");

  return function ask({ scopeLabel = "", signal } = {}) {
    if (dialog.open || signal?.aborted) return Promise.resolve("refused");
    scope.textContent = scopeLabel;
    acknowledge.checked = false;
    accept.disabled = true;
    return new Promise((resolve) => {
      let decision = "refused";
      const sync = () => { accept.disabled = !acknowledge.checked; };
      const onAccept = () => {
        if (!acknowledge.checked) return;
        decision = "granted";
        dialog.close();
      };
      const onRefuse = () => dialog.close();
      const onCancel = () => { decision = "refused"; };
      const onAbort = () => {
        decision = "refused";
        if (dialog.open) dialog.close();
      };
      const cleanup = () => {
        acknowledge.removeEventListener("change", sync);
        accept.removeEventListener("click", onAccept);
        refuse.removeEventListener("click", onRefuse);
        close.removeEventListener("click", onRefuse);
        dialog.removeEventListener("cancel", onCancel);
        dialog.removeEventListener("close", onClose);
        signal?.removeEventListener("abort", onAbort);
      };
      function onClose() {
        cleanup();
        acknowledge.checked = false;
        resolve(decision);
      }
      acknowledge.addEventListener("change", sync);
      accept.addEventListener("click", onAccept);
      refuse.addEventListener("click", onRefuse);
      close.addEventListener("click", onRefuse);
      dialog.addEventListener("cancel", onCancel);
      dialog.addEventListener("close", onClose);
      signal?.addEventListener("abort", onAbort, { once: true });
      dialog.showModal();
    });
  };
}
