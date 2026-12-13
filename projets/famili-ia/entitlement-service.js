/**
 * Service d'entitlements locaux (C-02) : traduit l'état de la boutique en droit applicatif.
 *
 * La source de vérité d'un achat est l'adaptateur de boutique (`queryEntitlement`, `restore`) ;
 * le cache local n'est qu'une mémoire explicite de la dernière vérification, honorée seulement
 * tant que la période connue de la boutique n'est pas écoulée. Aucune valeur d'interface ne peut
 * fixer le droit : l'état n'est modifié que par une réponse de boutique validée ou par la lecture
 * du cache.
 *
 * Ce service ne lit ni n'écrit aucune donnée de l'utilisateur : seul l'enregistrement de cache
 * ci-dessous est persisté. Quel que soit l'état, consultation, export et suppression restent
 * accordés (`resolveAccess`). Aucune requête ne contient de contenu Famili-IA.
 *
 * Contrat d'adaptateur (Play : C-03, Web : C-04) :
 *   platform: 'android' | 'web'
 *   queryEntitlement({ signal }) -> Promise<StoreEntitlement>
 *   restore?({ signal }) -> Promise<StoreEntitlement>
 *   getProducts?() -> Promise<StoreProduct[]>
 *   purchase?({ productId, signal }) -> Promise<StoreEntitlement>
 * StoreEntitlement : { status: 'none'|'active'|'grace'|'expired'|'pending',
 *                      productId: string|null, periodEnd?: ISO|null, autoRenew?: boolean }
 */

import { PRODUCTS, resolveAccess } from './premium-products.js';

export const ENTITLEMENT_CACHE_ID = 'entitlement-cache';
export const ENTITLEMENT_CACHE_VERSION = 1;

const PLATFORMS = Object.freeze(['android', 'web']);
const STORE_STATUSES = Object.freeze(['none', 'active', 'grace', 'expired', 'pending']);
const CACHEABLE_STATES = Object.freeze(['free', 'active', 'grace', 'expired', 'pending']);
const CACHE_KEYS = 'autoRenew,expiresAt,lastVerifiedAt,platform,productId,schemaVersion,state';
const PRODUCT_IDS = new Set(PRODUCTS.map(product => product.id));
const PRODUCT_PERIODS = new Map(PRODUCTS.map(product => [product.id, product.period]));

export class EntitlementError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'EntitlementError';
    this.code = code;
  }
}

const isIso = value => typeof value === 'string' && Number.isFinite(Date.parse(value));

/** Valide la réponse d'une boutique ; toute réponse hors contrat est refusée. */
function normalizeStoreResponse(raw, { platform, now }) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new EntitlementError('invalid-store-response', 'Réponse de boutique invalide.');
  }
  if (!STORE_STATUSES.includes(raw.status)) {
    throw new EntitlementError('invalid-store-response', 'Statut de boutique inconnu.');
  }
  const productId = raw.productId ?? null;
  if (productId !== null && !PRODUCT_IDS.has(productId)) {
    throw new EntitlementError('invalid-store-response', 'Produit de boutique inconnu.');
  }
  if (raw.status !== 'none' && productId === null) {
    throw new EntitlementError('invalid-store-response', 'Produit manquant pour ce statut.');
  }
  const periodEnd = raw.periodEnd ?? null;
  if (periodEnd !== null && !isIso(periodEnd)) {
    throw new EntitlementError('invalid-store-response', 'Date de fin de période invalide.');
  }
  if (raw.autoRenew !== undefined && typeof raw.autoRenew !== 'boolean') {
    throw new EntitlementError('invalid-store-response', 'Indicateur de renouvellement invalide.');
  }

  let state = raw.status === 'none' ? 'free' : raw.status;
  // Une période déjà écoulée ne donne aucun droit, même si la boutique tarde à le refléter.
  if (['active', 'grace'].includes(state) && periodEnd !== null && Date.parse(periodEnd) <= now()) state = 'expired';
  return {
    schemaVersion: ENTITLEMENT_CACHE_VERSION,
    platform,
    state,
    productId: state === 'free' ? null : productId,
    expiresAt: periodEnd,
    autoRenew: raw.autoRenew ?? null,
    lastVerifiedAt: new Date(now()).toISOString()
  };
}

function normalizeProductsResponse(raw) {
  if (!Array.isArray(raw)) {
    throw new EntitlementError('invalid-store-response', 'Catalogue de boutique invalide.');
  }
  const seen = new Set();
  return raw.map(product => {
    if (
      !product ||
      !PRODUCT_IDS.has(product.id) ||
      product.period !== PRODUCT_PERIODS.get(product.id) ||
      !Number.isFinite(product.price) ||
      product.price < 0 ||
      typeof product.priceString !== 'string' ||
      typeof product.currencyCode !== 'string' ||
      seen.has(product.id)
    ) {
      throw new EntitlementError('invalid-store-response', 'Produit de boutique invalide.');
    }
    seen.add(product.id);
    return Object.freeze({
      id: product.id,
      period: product.period,
      price: product.price,
      priceString: product.priceString,
      currencyCode: product.currencyCode
    });
  });
}

/** Relit un enregistrement de cache ; tout enregistrement altéré, ancien ou d'une autre plateforme est ignoré. */
function readCachedRecord(raw, platform) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const { id, ...record } = raw;
  void id;
  if (Object.keys(record).sort().join(',') !== CACHE_KEYS) return null;
  if (record.schemaVersion !== ENTITLEMENT_CACHE_VERSION || record.platform !== platform) return null;
  if (!CACHEABLE_STATES.includes(record.state)) return null;
  if (record.productId !== null && !PRODUCT_IDS.has(record.productId)) return null;
  if (record.expiresAt !== null && !isIso(record.expiresAt)) return null;
  if (record.autoRenew !== null && typeof record.autoRenew !== 'boolean') return null;
  if (!isIso(record.lastVerifiedAt)) return null;
  return record;
}

/** Cache local sur un magasin clé-valeur injecté (db.js) ; il ne contient que cet enregistrement. */
export function createEntitlementCache({ get, put, remove, id = ENTITLEMENT_CACHE_ID } = {}) {
  if (![get, put, remove].every(fn => typeof fn === 'function')) {
    throw new TypeError("Le cache d'entitlement exige get, put et remove.");
  }
  return {
    load: () => get(id),
    save: record => put({ id, ...record }),
    clear: () => remove(id)
  };
}

export function createEntitlementService({
  adapter,
  cache = null,
  now = () => Date.now(),
  offlineToleranceMs = 0
} = {}) {
  if (!PLATFORMS.includes(adapter?.platform) || typeof adapter?.queryEntitlement !== 'function') {
    throw new TypeError("Un adaptateur de boutique (plateforme et queryEntitlement) est requis.");
  }
  if (adapter.restore !== undefined && typeof adapter.restore !== 'function') {
    throw new TypeError("La restauration de l'adaptateur doit être une fonction.");
  }
  if (cache !== null && !['load', 'save', 'clear'].every(method => typeof cache[method] === 'function')) {
    throw new TypeError('Le cache doit exposer load, save et clear.');
  }
  if (!Number.isFinite(offlineToleranceMs) || offlineToleranceMs < 0) {
    throw new RangeError('La tolérance hors ligne doit être positive ou nulle.');
  }
  const platform = adapter.platform;
  const listeners = new Set();
  let current = { record: null, source: 'none' };
  let lastError = null;
  let cacheError = null;
  let inFlight = null;

  function evaluate() {
    const { record, source } = current;
    if (!record) return { state: lastError ? 'error' : 'free', record: null };
    if (['active', 'grace'].includes(record.state)) {
      const verifiedNow = source === 'store';
      if (record.expiresAt === null) return verifiedNow ? { state: record.state, record } : { state: 'error', record };
      if (now() < Date.parse(record.expiresAt) + offlineToleranceMs) return { state: record.state, record };
      // Période écoulée : fin certaine sans renouvellement automatique, sinon état inconnu à vérifier.
      return { state: record.autoRenew === false ? 'expired' : 'error', record };
    }
    return { state: record.state, record };
  }

  function snapshot() {
    const { state, record } = evaluate();
    const unverified = state === 'error' || current.source === 'cache' || lastError !== null;
    return Object.freeze({
      state,
      platform,
      productId: record?.productId ?? null,
      expiresAt: record?.expiresAt ?? null,
      autoRenew: record?.autoRenew ?? null,
      lastVerifiedAt: record?.lastVerifiedAt ?? null,
      source: current.source,
      stale: unverified,
      lastError,
      cacheError,
      nextCheckAt: record?.expiresAt ?? null
    });
  }

  const signature = value => JSON.stringify([value.state, value.productId, value.expiresAt, value.autoRenew, value.lastError, value.stale, value.source]);

  function emit(reason, previous) {
    const next = snapshot();
    if (signature(next) === signature(previous)) return next;
    for (const listener of [...listeners]) {
      try {
        listener({ type: 'updated', reason, previousState: previous.state, snapshot: next });
      } catch {
        // Un écouteur défaillant ne doit pas altérer le droit.
      }
    }
    return next;
  }

  async function query(method, reason, { signal, ...adapterOptions } = {}) {
    if (signal?.aborted) throw new DOMException('Vérification annulée.', 'AbortError');
    const previous = snapshot();
    try {
      const response = await adapter[method]({ ...adapterOptions, signal });
      if (signal?.aborted) throw new DOMException('Vérification annulée.', 'AbortError');
      const record = normalizeStoreResponse(response, { platform, now });
      current = { record, source: 'store' };
      lastError = null;
      if (cache) {
        try {
          await cache.save(record);
          cacheError = null;
        } catch {
          cacheError = 'cache-write-failed';
        }
      }
    } catch (error) {
      if (error?.name === 'AbortError') throw error;
      // Le dernier droit vérifié est conservé ; `evaluate` décide s'il reste honorable.
      lastError = error instanceof EntitlementError ? error.code : 'store-unavailable';
    }
    return emit(reason, previous);
  }

  function single(method, reason, options) {
    if (inFlight) return inFlight;
    inFlight = query(method, reason, options).finally(() => { inFlight = null; });
    return inFlight;
  }

  return {
    getSnapshot: snapshot,

    /** Relit le cache au démarrage, sans interroger la boutique. */
    async load() {
      const previous = snapshot();
      if (!cache) return previous;
      try {
        const record = readCachedRecord(await cache.load(), platform);
        if (record) current = { record, source: 'cache' };
        cacheError = null;
      } catch {
        cacheError = 'cache-read-failed';
      }
      return emit('load', previous);
    },

    refresh: options => single('queryEntitlement', 'refresh', options),

    restore: options => single(typeof adapter.restore === 'function' ? 'restore' : 'queryEntitlement', 'restore', options),

    async getProducts() {
      if (typeof adapter.getProducts !== 'function') {
        throw new EntitlementError('store-unavailable', 'Le catalogue de la boutique est indisponible.');
      }
      return normalizeProductsResponse(await adapter.getProducts());
    },

    purchase(productId, options = {}) {
      if (typeof adapter.purchase !== 'function') {
        throw new EntitlementError('store-unavailable', 'L’achat n’est pas disponible sur cette plateforme.');
      }
      if (!PRODUCT_IDS.has(productId)) {
        throw new EntitlementError('invalid-product', 'Produit Premium inconnu.');
      }
      return single('purchase', 'purchase', { ...options, productId });
    },

    /** Efface le cache et revient à l'état gratuit non vérifié ; ne touche à aucune donnée utilisateur. */
    async clear() {
      const previous = snapshot();
      current = { record: null, source: 'none' };
      lastError = null;
      try {
        if (cache) await cache.clear();
        cacheError = null;
      } catch {
        cacheError = 'cache-clear-failed';
      }
      return emit('clear', previous);
    },

    /** Accès à une capacité du catalogue pour l'état courant. */
    getAccess(capabilityId, local = {}, options = {}) {
      const current = snapshot();
      return { ...resolveAccess(capabilityId, { ...options, entitlementState: current.state, local }), entitlement: current };
    },

    subscribe(listener) {
      if (typeof listener !== 'function') throw new TypeError("L'écouteur doit être une fonction.");
      listeners.add(listener);
      return () => listeners.delete(listener);
    }
  };
}
