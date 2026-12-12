/**
 * Catalogue Essentielle / Premium de Famili-IA (C-01).
 *
 * L'offre est décrite par la valeur pour l'utilisateur (mémoire familiale, recherche de
 * souvenirs, assistant enrichi, exploration et organisation familiale, enrichissements
 * automatiques), jamais par un composant technique : aucun modèle ni moteur n'apparaît ici.
 * Les capacités locales (`requiresLocal`) sont des aptitudes abstraites de l'appareil que
 * l'appelant renseigne ; elles ne sont pas des fonctionnalités commerciales.
 *
 * Règles fixes (Phase 7) : traitement local ; aucun prix dans ce catalogue (la boutique
 * active les fournit) ; aucune donnée locale n'est jamais masquée, supprimée ni rendue
 * illisible, quel que soit l'état de l'abonnement ; à l'expiration, seul l'usage de nouvelles
 * fonctions Premium est suspendu.
 */

export const PREMIUM_CATALOG_VERSION = 1;

export const PLAN_IDS = Object.freeze({ ESSENTIAL: 'essential', PREMIUM: 'premium' });

export const PLANS = Object.freeze({
  essential: Object.freeze({
    id: 'essential',
    label: 'Essentielle',
    summary: 'Garder, organiser et retrouver vos documents et souvenirs, sur votre appareil.'
  }),
  premium: Object.freeze({
    id: 'premium',
    label: 'Premium',
    summary: 'Explorer votre mémoire familiale plus loin et poser vos questions à l\'assistant enrichi.'
  })
});

// États de droit produits par le service d'entitlements (C-02).
export const ENTITLEMENT_STATES = Object.freeze(['free', 'active', 'grace', 'expired', 'pending', 'error']);

// Aptitudes locales abstraites, renseignées par l'application (qualification locale, coffre, indicateurs).
export const LOCAL_CAPABILITIES = Object.freeze({
  WRITING: 'local-writing',
  VISUAL: 'local-visual-ranking',
  FACES: 'local-face-suggestions'
});

export const CAPABILITY_GROUPS = Object.freeze([
  Object.freeze({ id: 'documents', label: 'Documents et rappels' }),
  Object.freeze({ id: 'family-memory', label: 'Mémoire familiale' }),
  Object.freeze({ id: 'memory-search', label: 'Recherche de souvenirs' }),
  Object.freeze({ id: 'family-exploration', label: 'Exploration et organisation familiale' }),
  Object.freeze({ id: 'assistant', label: 'Assistant' }),
  Object.freeze({ id: 'automatic-enrichments', label: 'Enrichissements automatiques' }),
  Object.freeze({ id: 'data-control', label: 'Vos données' })
]);

const capability = definition => Object.freeze({ requiresLocal: null, rollout: 'available', promise: 'main', ...definition });

export const CAPABILITIES = Object.freeze([
  capability({
    id: 'documents-reminders', group: 'documents', tier: 'essential',
    label: 'Documents et rappels',
    summary: 'Importer vos documents, les retrouver et recevoir des rappels d\'échéances.'
  }),
  capability({
    id: 'family-profiles', group: 'family-memory', tier: 'essential',
    label: 'Profils familiaux',
    summary: 'Créer, corriger, fusionner et supprimer les profils de votre famille.'
  }),
  capability({
    id: 'photo-annotations', group: 'family-memory', tier: 'essential',
    label: 'Annotations manuelles des photos',
    summary: 'Indiquer vous-même les personnes, événements, lieux et dates de vos photos.'
  }),
  capability({
    id: 'memory-timeline', group: 'family-memory', tier: 'essential',
    label: 'Souvenirs dans le temps',
    summary: 'Parcourir vos photos par jour, mois ou événement et ouvrir leur détail.'
  }),
  capability({
    id: 'memory-search-criteria', group: 'memory-search', tier: 'essential',
    label: 'Recherche de souvenirs par critère',
    summary: 'Retrouver des photos par une personne, un lieu, un événement ou une date.'
  }),
  capability({
    id: 'family-groups', group: 'family-exploration', tier: 'essential',
    label: 'Groupes familiaux',
    summary: 'Regrouper des proches (par exemple les cousins) pour les retrouver ensemble.'
  }),
  capability({
    id: 'family-exploration-search', group: 'family-exploration', tier: 'premium',
    label: 'Exploration avancée de la mémoire familiale',
    summary: 'Chercher plusieurs personnes ensemble, utiliser un groupe dans une recherche, filtrer par période et croiser les critères.'
  }),
  capability({
    id: 'assistant-sourced-answers', group: 'assistant', tier: 'essential',
    label: 'Réponses sourcées',
    summary: 'Obtenir une réponse appuyée par vos documents, avec la source à vérifier, ou une abstention.'
  }),
  capability({
    id: 'assistant-enriched', group: 'assistant', tier: 'premium',
    label: 'Assistant enrichi',
    summary: 'Poser des questions libres avancées sur vos documents et vos souvenirs, et comparer plusieurs documents.'
  }),
  capability({
    id: 'enrichment-written-answers', group: 'automatic-enrichments', tier: 'premium', promise: 'complementary',
    requiresLocal: LOCAL_CAPABILITIES.WRITING,
    label: 'Réponses rédigées sur l\'appareil',
    summary: 'Des réponses mieux rédigées, produites sur votre appareil, lorsque celui-ci le permet.'
  }),
  capability({
    id: 'enrichment-visual-search', group: 'automatic-enrichments', tier: 'premium', promise: 'complementary',
    requiresLocal: LOCAL_CAPABILITIES.VISUAL,
    label: 'Recherche visuelle de souvenirs',
    summary: 'Des pistes de photos proches de votre description, lorsque l\'appareil le permet.'
  }),
  // Non annoncée : aucune présentation commerciale tant que la fonction n'est pas activée.
  capability({
    id: 'enrichment-person-suggestions', group: 'automatic-enrichments', tier: 'premium', promise: 'complementary',
    requiresLocal: LOCAL_CAPABILITIES.FACES, rollout: 'not-announced',
    label: 'Suggestions de personnes sur les photos',
    summary: 'Des suggestions de personnes que vous confirmez vous-même.'
  }),
  capability({
    id: 'data-access', group: 'data-control', tier: 'essential',
    label: 'Consultation, export et suppression',
    summary: 'Consulter, exporter et supprimer vos données à tout moment, abonnement ou non.'
  })
]);

// Ce qui reste accessible quel que soit l'état de l'abonnement, y compris après expiration.
export const AFTER_EXPIRATION = Object.freeze({
  alwaysKept: Object.freeze([
    'Toutes vos données locales : documents, photos, profils, groupes, annotations et associations déjà enregistrées',
    'La consultation, l\'export et la suppression de vos données',
    'Toute l\'expérience Essentielle'
  ]),
  suspended: 'L\'usage de nouvelles fonctions Premium, jusqu\'au renouvellement.'
});

export const BILLING_PERIODS = Object.freeze(['monthly', 'yearly']);

export const PRODUCTS = Object.freeze([
  Object.freeze({ id: 'premium-monthly', plan: 'premium', period: 'monthly', priceSource: 'store' }),
  Object.freeze({ id: 'premium-yearly', plan: 'premium', period: 'yearly', priceSource: 'store' })
]);

// Identifiants de produits par boutique : `null` tant que le produit n'est pas créé et validé.
// Aucun prix ici : la boutique active les fournit (C-05).
export const STORE_PRODUCT_IDS = Object.freeze({
  android: Object.freeze({ 'premium-monthly': null, 'premium-yearly': null }),
  web: Object.freeze({ 'premium-monthly': null, 'premium-yearly': null })
});

const MESSAGES = Object.freeze({
  'premium-required': 'Disponible avec Famili-IA Premium. Vos données et l\'expérience Essentielle restent accessibles.',
  'purchase-pending': 'Votre achat n\'est pas encore confirmé par la boutique. Cette fonction s\'ouvrira à sa confirmation.',
  'store-unavailable': 'L\'état de votre abonnement n\'a pas pu être vérifié. Vos données restent accessibles ; réessayez plus tard.',
  'subscription-expired': 'Votre abonnement Premium est terminé : cette fonction est suspendue jusqu\'au renouvellement. Vos données restent accessibles.',
  'local-capability-missing': 'Cette fonction n\'est pas disponible sur cet appareil. Le reste de Famili-IA fonctionne normalement.',
  'not-announced': 'Cette fonction n\'est pas proposée dans cette version.'
});

const byId = new Map(CAPABILITIES.map(entry => [entry.id, entry]));

export function getCapability(id) {
  const found = byId.get(id);
  if (!found) throw new RangeError(`Capacité inconnue : ${String(id)}.`);
  return found;
}

export function listCapabilities({ group, tier } = {}) {
  return CAPABILITIES.filter(entry => (!group || entry.group === group) && (!tier || entry.tier === tier));
}

/**
 * Décide de l'accès à une capacité pour un état de droit et des aptitudes locales donnés.
 * `status` : granted | locked | suspended | unavailable | not-announced.
 * `existingDataAccessible` vaut toujours true : aucun état ne masque une donnée déjà locale.
 */
export function resolveAccess(capabilityId, { entitlementState = 'free', local = {}, rolloutEnabled = false } = {}) {
  const entry = getCapability(capabilityId);
  if (!ENTITLEMENT_STATES.includes(entitlementState)) {
    throw new RangeError(`État de droit inconnu : ${String(entitlementState)}.`);
  }
  const result = (status, reason) => ({
    capabilityId,
    status,
    reason,
    newUseAllowed: status === 'granted',
    existingDataAccessible: true,
    message: reason ? MESSAGES[reason] : ''
  });

  if (entry.tier === 'essential') return result('granted', null);
  // `rolloutEnabled` : build qui active explicitement une fonction non annoncée ; elle reste soumise au droit.
  if (entry.rollout === 'not-announced' && !rolloutEnabled) return result('not-announced', 'not-announced');
  if (entitlementState === 'free') return result('locked', 'premium-required');
  if (entitlementState === 'pending') return result('locked', 'purchase-pending');
  if (entitlementState === 'error') return result('locked', 'store-unavailable');
  if (entitlementState === 'expired') return result('suspended', 'subscription-expired');
  if (entry.requiresLocal && local?.[entry.requiresLocal] !== true) {
    return result('unavailable', 'local-capability-missing');
  }
  return result('granted', null);
}

/** Libellé court d'un accès, pour l'interface : jamais un composant technique. */
export function describeAccessLabel(access) {
  if (access.status === 'granted') return 'Disponible';
  if (access.status === 'suspended') return 'Suspendue : abonnement terminé';
  if (access.status === 'unavailable') return 'Non disponible sur cet appareil';
  if (access.status === 'not-announced') return 'Non proposée';
  if (access.reason === 'purchase-pending') return 'En attente de confirmation de l\'achat';
  if (access.reason === 'store-unavailable') return 'Abonnement non vérifié';
  return 'Premium requis';
}

/** Présentation commerciale : par plan, capacités annoncées par groupe, sans composant technique.
 * Les enrichissements automatiques ne sont jamais la promesse principale : ils sont rendus à
 * part (`complementary`), comme un avantage lorsque l'appareil le permet.
 */
export function describeOffer() {
  const announced = CAPABILITIES.filter(entry => entry.rollout !== 'not-announced');
  const present = ({ id, label, summary, requiresLocal }) => ({ id, label, summary, dependsOnDevice: requiresLocal !== null });
  return ['essential', 'premium'].map(planId => ({
    plan: PLANS[planId],
    groups: CAPABILITY_GROUPS
      .map(group => ({
        group,
        capabilities: announced
          .filter(entry => entry.group === group.id && entry.tier === planId && entry.promise === 'main')
          .map(present)
      }))
      .filter(entry => entry.capabilities.length > 0),
    complementary: announced
      .filter(entry => entry.tier === planId && entry.promise === 'complementary')
      .map(present),
    complementaryNote: planId === 'premium'
      ? 'Avantages complémentaires, lorsque votre appareil les permet. Ils ne conditionnent pas le Premium.'
      : null
  }));
}

export function isProductConfigured(productId, platform) {
  const ids = STORE_PRODUCT_IDS[platform];
  if (!ids) throw new RangeError(`Plateforme inconnue : ${String(platform)}.`);
  if (!(productId in ids)) throw new RangeError(`Produit inconnu : ${String(productId)}.`);
  return typeof ids[productId] === 'string' && ids[productId].trim() !== '';
}

/** Produits proposables : seuls ceux dont l'identifiant boutique est configuré. */
export function getPurchasableProducts(platform) {
  return PRODUCTS.filter(product => isProductConfigured(product.id, platform));
}
