import { buildLocalQwenMessages, LOCAL_QWEN_STATUSES, LocalQwenError } from "./assistant-local-qwen.js";

// Moteur Qwen3 embarqué sur Android (llama.cpp via le plugin Capacitor LocalLlm).
// La question et les extraits ne quittent jamais l'appareil ; seul le fichier du modèle est téléchargé.
export const ANDROID_QWEN_MODEL = "Qwen3-1.7B-Q8_0";
export const ANDROID_QWEN_OPTIONS = Object.freeze({ temperature: 0.2, topP: 0.9, maxTokens: 192 });
export const ANDROID_QWEN_TIMEOUT_MS = 240_000;

const knownStates = ["absent", "waiting-wifi", "downloading", "verifying", "ready", "error"];
const statusRule = LOCAL_QWEN_STATUSES.map(status => `"\\"${status}\\""`).join(" | ");

// Grammaire GBNF équivalente au schéma JSON utilisé avec Ollama : la sortie est structurée dès la génération.
export const ANDROID_QWEN_GRAMMAR = String.raw`root ::= "{" ws "\"status\"" ws ":" ws status ws "," ws "\"answer\"" ws ":" ws string ws "," ws "\"claims\"" ws ":" ws claims ws "}"
status ::= ${statusRule}
claims ::= "[" ws (claim (ws "," ws claim)*)? ws "]"
claim ::= "{" ws "\"text\"" ws ":" ws string ws "," ws "\"citations\"" ws ":" ws citations ws "}"
citations ::= "[" ws citation (ws "," ws citation)* ws "]"
citation ::= "{" ws "\"evidenceId\"" ws ":" ws string ws "," ws "\"quote\"" ws ":" ws string ws "}"
string ::= "\"" ([^"\\\x00-\x1f] | "\\" (["\\/bfnrt] | "u" [0-9a-fA-F] [0-9a-fA-F] [0-9a-fA-F] [0-9a-fA-F]))* "\""
ws ::= | " " | "\n" [ \t]{0,20}
`;

// Le texte des documents est analysé avec les jetons spéciaux activés : "<|" est neutralisé pour qu'un
// document ne puisse pas fermer un tour ChatML ni ouvrir un faux message système.
function neutralizeSpecialTokens(text) {
  return text.replaceAll("<|", "< |");
}

/** Gabarit ChatML de Qwen3 sans phase de réflexion. */
export function buildAndroidQwenPrompt(messages) {
  const turns = messages
    .map(({ role, content }) => `<|im_start|>${role}\n${neutralizeSpecialTokens(content)}<|im_end|>\n`)
    .join("");
  return `${turns}<|im_start|>assistant\n<think>\n\n</think>\n\n`;
}

export function normalizeAndroidQwenStatus(raw) {
  const state = knownStates.includes(raw?.state) ? raw.state : "error";
  const totalBytes = Number.isFinite(raw?.totalBytes) && raw.totalBytes > 0 ? raw.totalBytes : 0;
  const downloadedBytes = Number.isFinite(raw?.downloadedBytes) ? Math.max(0, raw.downloadedBytes) : 0;
  const progress = totalBytes ? Math.min(1, downloadedBytes / totalBytes) : 0;
  return {
    state,
    downloadedBytes,
    totalBytes,
    progress,
    percent: Math.floor(progress * 100),
    message: typeof raw?.message === "string" ? raw.message : ""
  };
}

/** Libellé court de l'état du modèle mobile, affiché dans le badge de l'Assistant. */
export function describeAndroidQwenState(status) {
  switch (status?.state) {
    case "ready": return "Réponses rédigées · prêtes";
    case "downloading": return `Réponses rédigées · téléchargement du modèle ${status.percent} %`;
    case "verifying": return "Réponses rédigées · vérification du modèle";
    case "waiting-wifi": return "Réponses rédigées · en attente du Wi-Fi";
    case "absent": return "Réponses rédigées · modèle à télécharger";
    default: return "Réponses rédigées · modèle indisponible";
  }
}

function explainNotReady(status) {
  switch (status?.state) {
    case "downloading": return `Qwen3 mobile se télécharge (${status.percent} %).`;
    case "verifying": return "Qwen3 mobile vérifie le modèle téléchargé.";
    case "waiting-wifi": return "Qwen3 mobile attend une connexion Wi-Fi pour télécharger son modèle.";
    case "absent": return "Le modèle Qwen3 mobile n'est pas encore téléchargé.";
    default: return status?.message || "Le modèle Qwen3 mobile est indisponible.";
  }
}

/**
 * @param {object} plugin pont Capacitor LocalLlm
 * @param {object} [options]
 * @param {object} [options.gate] porte d'activation (Phase 7bis) : `getProfile()`, `explainUnavailable()`,
 *   `checkPressure()` ; sans porte, le moteur garde son comportement historique.
 */
export function createAndroidQwenEngine(plugin, { gate = null, monitorIntervalMs = 2_000 } = {}) {
  const getStatus = async () => normalizeAndroidQwenStatus(await plugin.getStatus());
  const ensureModel = async () => normalizeAndroidQwenStatus(await plugin.ensureModel());

  /** @returns {() => void} fonction de désabonnement */
  function onStateChange(callback) {
    const handle = plugin.addListener("stateChange", event => callback(normalizeAndroidQwenStatus(event)));
    return () => { void Promise.resolve(handle).then(listener => listener?.remove?.()); };
  }

  /**
   * Génération native bornée : annulation, délai et surveillance optionnelle des ressources.
   * Renvoie la réponse brute du plugin (texte et métriques).
   */
  async function runGeneration({ question, evidence, signal, timeoutMs = ANDROID_QWEN_TIMEOUT_MS, maxTokens, monitor } = {}) {
    const messages = buildLocalQwenMessages(question, evidence);
    if (signal?.aborted) throw new LocalQwenError("La demande à Qwen local a été annulée.");
    const status = await getStatus().catch(() => null);
    if (status?.state !== "ready") throw new LocalQwenError(explainNotReady(status));
    if (signal?.aborted) throw new LocalQwenError("La demande à Qwen local a été annulée.");

    let cancelRequested = false;
    let abortHandler;
    let timeout;
    let monitorTimer;
    const cancellation = new Promise((_, reject) => {
      const cancelAndReject = error => {
        if (cancelRequested) return;
        cancelRequested = true;
        try {
          Promise.resolve(plugin.cancel()).catch(cancelError => {
            console.error("Impossible de confirmer l'annulation de Qwen3 mobile :", cancelError);
          });
        } catch (cancelError) {
          console.error("Impossible de confirmer l'annulation de Qwen3 mobile :", cancelError);
        }
        reject(error);
      };
      abortHandler = () => cancelAndReject(new LocalQwenError("La demande à Qwen local a été annulée."));
      signal?.addEventListener("abort", abortHandler, { once: true });
      timeout = setTimeout(() => {
        cancelAndReject(new LocalQwenError(
          `Qwen3 mobile n'a pas répondu dans le délai de ${timeoutMs / 1000} secondes.`
        ));
      }, timeoutMs);
      if (monitor) {
        let checking = false;
        monitorTimer = setInterval(async () => {
          if (checking || cancelRequested) return;
          checking = true;
          try {
            const failure = await monitor();
            if (failure) cancelAndReject(new LocalQwenError(failure));
          } catch (monitorError) {
            cancelAndReject(new LocalQwenError(
              `La surveillance des ressources a échoué : ${monitorError?.message || "erreur inconnue"}.`
            ));
          } finally {
            checking = false;
          }
        }, monitorIntervalMs);
      }
    });
    try {
      const generation = plugin.generate({
        prompt: buildAndroidQwenPrompt(messages),
        grammar: ANDROID_QWEN_GRAMMAR,
        ...ANDROID_QWEN_OPTIONS,
        ...(Number.isInteger(maxTokens) ? { maxTokens } : {})
      });
      const result = await Promise.race([generation, cancellation]);
      if (typeof result?.text !== "string") {
        throw new LocalQwenError("Le moteur mobile n'a pas renvoyé de texte exploitable.");
      }
      return result;
    } catch (error) {
      if (error instanceof LocalQwenError) throw error;
      if (signal?.aborted || error?.code === "CANCELLED") {
        throw new LocalQwenError("La demande à Qwen local a été annulée.");
      }
      if (error?.code === "GENERATION_IN_PROGRESS") {
        throw new LocalQwenError("Qwen3 mobile termine une génération précédente. Réessayez dans quelques instants.");
      }
      if (error?.code === "UNSUPPORTED") {
        throw new LocalQwenError("Qwen3 mobile n'est pas pris en charge par le processeur de cet appareil.");
      }
      if (error?.code === "BACKEND_UNAVAILABLE") {
        throw new LocalQwenError("Le moteur natif n'a trouvé aucune variante CPU compatible avec cet appareil.");
      }
      throw new LocalQwenError(`Qwen3 mobile a échoué : ${error?.message || "erreur inconnue"}.`);
    } finally {
      clearTimeout(timeout);
      clearInterval(monitorTimer);
      signal?.removeEventListener("abort", abortHandler);
    }
  }

  async function requestRawOutput({ question, evidence, signal } = {}) {
    if (!gate) return (await runGeneration({ question, evidence, signal })).text;

    const profile = gate.getProfile();
    if (!profile) throw new LocalQwenError(gate.explainUnavailable());
    const pressure = await gate.checkPressure();
    if (pressure) throw new LocalQwenError(pressure);
    const boundedEvidence = Array.isArray(evidence) ? evidence.slice(0, profile.maxEvidencePassages) : evidence;
    const result = await runGeneration({
      question,
      evidence: boundedEvidence,
      signal,
      maxTokens: profile.maxTokens,
      monitor: () => gate.checkPressure()
    });
    return result.text;
  }

  return { getStatus, ensureModel, onStateChange, requestRawOutput, runGeneration };
}