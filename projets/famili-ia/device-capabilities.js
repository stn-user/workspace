/**
 * États dégradés des fonctions qui dépendent de l'appareil (D-03).
 *
 * Module sans effet de bord : il décrit, à partir d'états déjà connus (moteur de réponses rédigées,
 * qualification locale, recherche visuelle, coffre facial), ce qui est indisponible, pourquoi, et
 * ce qui reste utilisable. Il ne décide d'aucun droit (`premium-access.js`) et ne bascule jamais
 * vers un service distant : une fonction indisponible est seulement expliquée.
 */

import { describeLocalAiState } from './local-ai.js';
import { describeVaultFailure } from './face-vault-schema.js';

/** Fonctions qui ne dépendent d'aucun modèle, de la mémoire de l'appareil ni du coffre. */
export const ALWAYS_AVAILABLE = Object.freeze([
  'Recherche par personne, groupe, événement, lieu et période',
  'Annotations manuelles et dates corrigées',
  'Timeline et accès aux copies locales',
  'Questions sur la Mémoire familiale dans l\'Assistant (sans modèle)',
  'Réponses sourcées par règles locales',
  'Export et suppression de vos données'
]);

export { describeVaultFailure };

// Pannes passagères : fermer d'autres applications ou attendre suffit.
const TRANSIENT_REASONS = new Set(['low-memory', 'insufficient-memory', 'thermal', 'measurement-unavailable', 'model-not-ready']);

const WRITING_REMAINS = 'Les réponses restent fondées sur les règles locales et leurs citations.';
const VISUAL_REMAINS = 'La recherche par date, lieu, événement, personne et annotations reste disponible.';
const FACES_REMAINS = 'Les annotations manuelles, la recherche et la timeline restent disponibles ; le coffre n\'est pas modifié.';

function item(id, label, state, cause, message, remains, extra = {}) {
  return { id, label, state, cause, message, remains, transient: false, ...extra };
}

function describeWriting(input) {
  const label = 'Réponses rédigées sur l\'appareil';
  if (!input) return item('writing', label, 'unavailable', 'not-initialized', 'Cette fonction n\'est pas initialisée.', WRITING_REMAINS);
  const { state, localAi = null } = input;
  const reason = localAi?.reason ?? null;
  if (state === 'ready') {
    return localAi?.state === 'limited'
      ? item('writing', label, 'limited', 'limited-profile', describeLocalAiState('limited'), '')
      : item('writing', label, 'available', null, 'Le modèle local est prêt.', '');
  }
  if (state === 'checking') return item('writing', label, 'checking', 'checking', 'Vérification du moteur local en cours.', WRITING_REMAINS);
  if (state === 'unsupported') {
    return item('writing', label, 'unavailable', 'device-unsupported',
      "Ce type d'appareil n'exécute pas de modèle local : les réponses rédigées ne sont pas disponibles.", WRITING_REMAINS);
  }
  if (state === 'model-missing') {
    return item('writing', label, 'unavailable', 'model-missing', "Le modèle local n'est pas installé sur cet appareil.", WRITING_REMAINS);
  }
  if (state === 'unreachable') {
    return item('writing', label, 'unavailable', 'engine-unreachable', "Le moteur local n'est pas démarré ou refuse cette application.", WRITING_REMAINS);
  }
  if (state === 'qualification-required') {
    if (localAi?.state === 'unavailable') {
      const transient = TRANSIENT_REASONS.has(reason);
      return item('writing', label, 'unavailable', transient ? reason : 'not-qualified', describeLocalAiState('unavailable', reason), WRITING_REMAINS, { transient });
    }
    return item('writing', label, 'unavailable', 'not-qualified', describeLocalAiState(localAi?.state ?? 'needs-qualification'), WRITING_REMAINS);
  }
  return item('writing', label, 'unavailable', 'engine-unavailable', input.detail || 'Le moteur local est indisponible.', WRITING_REMAINS);
}

const VISUAL_BUSY = new Set(['prequalifying', 'downloading', 'qualifying', 'loading', 'indexing']);

function describeVisual(input) {
  const label = 'Recherche visuelle';
  if (!input) return item('visual', label, 'unavailable', 'not-initialized', "La recherche visuelle n'est pas initialisée.", VISUAL_REMAINS);
  const { status, reason = null } = input;
  if (status === 'available') return item('visual', label, 'available', null, 'Recherche visuelle disponible.', '');
  if (status === 'limited') return item('visual', label, 'limited', 'limited-profile', 'Recherche visuelle disponible en mode limité.', '');
  if (VISUAL_BUSY.has(status)) return item('visual', label, 'checking', 'in-progress', 'Préparation en cours.', VISUAL_REMAINS);
  if (status === 'incompatible') {
    const message = reason === 'low-memory'
      ? "L'appareil manque de mémoire pour le moment : fermez d'autres applications puis relancez la vérification."
      : reason === 'model-missing'
        ? "Le modèle de recherche visuelle n'est plus en cache local."
        : 'Les ressources de cet appareil ne garantissent pas un traitement assez rapide et stable.';
    const transient = TRANSIENT_REASONS.has(reason);
    return item('visual', label, 'unavailable', transient ? reason : reason === 'model-missing' ? 'model-missing' : 'device-incompatible', message, VISUAL_REMAINS, { transient });
  }
  if (status === 'awaiting-download') {
    return item('visual', label, 'off', 'not-downloaded', 'Le modèle n\'est pas téléchargé : rien ne démarre sans votre action.', VISUAL_REMAINS);
  }
  return item('visual', label, 'off', 'not-enabled', 'Cette fonction est désactivée.', VISUAL_REMAINS);
}

function describeFaces(input) {
  const label = 'Identification des membres de la famille';
  if (!input?.mounted) {
    return item('faces', label, 'off', 'feature-disabled', "Cette fonction n'est pas activée dans cette version.", FACES_REMAINS);
  }
  const code = input.vaultCode ?? null;
  if (code === null) return item('faces', label, 'available', null, 'Le coffre est lisible.', '');
  const off = code === 'disabled' || code === 'unsupported-platform';
  return item('faces', label, off ? 'off' : 'unavailable', `vault-${code}`, describeVaultFailure(code), FACES_REMAINS);
}

/**
 * @param {object} input
 * @param {{state: string, localAi?: object|null, detail?: string}|null} input.writing
 * @param {{status: string, reason?: string|null}|null} input.visual
 * @param {{mounted: boolean, vaultCode?: string|null}|null} input.faces
 */
export function describeDeviceCapabilities({ writing = null, visual = null, faces = null } = {}) {
  const items = [describeWriting(writing), describeVisual(visual), describeFaces(faces)];
  return {
    items,
    degraded: items.filter(entry => ['unavailable', 'limited'].includes(entry.state)).map(entry => entry.id),
    alwaysAvailable: ALWAYS_AVAILABLE
  };
}
