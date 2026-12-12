/**
 * Raccordement des fonctionnalités aux droits (D-02).
 *
 * Ce module est le seul point par lequel l'application interroge les droits : il combine le
 * catalogue (`premium-products.js`), l'état du service d'entitlements (`entitlement-service.js`) et
 * les aptitudes locales de l'appareil. Il ne définit aucune frontière : celle du catalogue fait foi.
 *
 * `enforced` est un indicateur de build (désactivé par défaut) : tant que les achats ne sont pas
 * raccordés et que la politique pour les testeurs actuels n'est pas arrêtée, toutes les fonctions
 * restent disponibles et l'interface le dit. Quel que soit l'état, consultation, export,
 * suppression et Essentielle restent accordés.
 */

import {
  AFTER_EXPIRATION,
  CAPABILITIES,
  CAPABILITY_GROUPS,
  describeAccessLabel,
  resolveAccess
} from './premium-products.js';

const STATE_COPY = Object.freeze({
  free: Object.freeze({
    label: 'Essentielle',
    summary: "Vous utilisez l'offre Essentielle. Les fonctions Premium sont indiquées ci-dessous."
  }),
  pending: Object.freeze({
    label: 'Achat en attente',
    summary: "La boutique n'a pas encore confirmé votre achat. Les fonctions Premium s'ouvriront à sa confirmation."
  }),
  active: Object.freeze({
    label: 'Premium actif',
    summary: 'Les fonctions Premium sont disponibles, selon les capacités de votre appareil pour les enrichissements.'
  }),
  grace: Object.freeze({
    label: 'Premium · période de grâce',
    summary: 'Votre abonnement est en période de grâce définie par la boutique : les fonctions Premium restent disponibles.'
  }),
  expired: Object.freeze({
    label: 'Premium terminé',
    summary: "Votre abonnement est terminé : les nouvelles fonctions Premium sont suspendues. Vos données et l'Essentielle restent accessibles."
  }),
  error: Object.freeze({
    label: 'Abonnement non vérifié',
    summary: "L'état de votre abonnement n'a pas pu être vérifié. Vos données restent accessibles ; les fonctions Premium reprendront après vérification."
  })
});

const TIER_LABELS = Object.freeze({ essential: 'Essentielle', premium: 'Premium' });
const NOT_ENFORCED_SUMMARY = "Les droits Premium ne sont pas encore appliqués dans cette version : toutes les fonctions restent disponibles. Aucun achat n'est proposé.";

export function createPremiumAccess({ entitlement, enforced = false, getLocal = () => ({}) } = {}) {
  if (typeof entitlement?.getSnapshot !== 'function' || typeof entitlement?.getAccess !== 'function') {
    throw new TypeError("Le service d'entitlements est requis.");
  }
  if (typeof getLocal !== 'function') throw new TypeError('Les aptitudes locales doivent être fournies par une fonction.');

  /** Accès à une capacité : sans application des droits, tout est accordé et la réponse le précise. */
  function check(capabilityId, options = {}) {
    if (!enforced) {
      return {
        capabilityId, status: 'granted', reason: null, newUseAllowed: true,
        existingDataAccessible: true, message: '', enforced: false
      };
    }
    return { ...entitlement.getAccess(capabilityId, getLocal(), options), enforced: true };
  }

  /** Vue d'ensemble pour l'écran Abonnement : état, fonctions par groupe, conservation après expiration. */
  function overview() {
    const snapshot = entitlement.getSnapshot();
    const local = getLocal();
    const copy = STATE_COPY[snapshot.state];
    const items = CAPABILITIES.filter(entry => entry.rollout !== 'not-announced').map(entry => {
      const access = enforced ? resolveAccess(entry.id, { entitlementState: snapshot.state, local }) : null;
      return {
        id: entry.id,
        group: entry.group,
        label: entry.label,
        summary: entry.summary,
        tier: entry.tier,
        tierLabel: TIER_LABELS[entry.tier],
        complementary: entry.promise === 'complementary',
        status: access?.status ?? 'granted',
        statusLabel: access ? describeAccessLabel(access) : 'Disponible',
        message: access?.message ?? ''
      };
    });
    const details = [];
    if (enforced && snapshot.expiresAt && ['active', 'grace'].includes(snapshot.state)) {
      details.push(`Fin de la période en cours : ${snapshot.expiresAt.slice(0, 10)}${snapshot.autoRenew === false ? ' (résiliation demandée : pas de renouvellement)' : ''}.`);
    }
    if (enforced && snapshot.lastVerifiedAt) details.push(`Dernière vérification auprès de la boutique : ${snapshot.lastVerifiedAt.slice(0, 10)}.`);
    return {
      enforced,
      state: snapshot.state,
      stateLabel: enforced ? copy.label : 'Droits non appliqués',
      summary: enforced ? copy.summary : NOT_ENFORCED_SUMMARY,
      details,
      groups: CAPABILITY_GROUPS
        .map(group => ({ group, items: items.filter(item => item.group === group.id) }))
        .filter(entry => entry.items.length > 0),
      afterExpiration: AFTER_EXPIRATION,
      offersNote: "Les offres et tarifs seront présentés par la boutique de votre plateforme. Aucun achat n'est proposé dans cette version."
    };
  }

  return { check, overview, enforced, subscribe: listener => entitlement.subscribe(listener) };
}
