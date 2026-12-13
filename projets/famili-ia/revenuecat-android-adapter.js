import { EntitlementError } from "./entitlement-service.js";

export const PREMIUM_REVENUECAT_ENTITLEMENT = "premium";

const PRODUCT_BY_PACKAGE_TYPE = Object.freeze({
  MONTHLY: Object.freeze({ id: "premium-monthly", period: "monthly" }),
  ANNUAL: Object.freeze({ id: "premium-yearly", period: "yearly" })
});

const loadRevenueCat = async () => {
  const { Purchases } = await import("@revenuecat/purchases-capacitor");
  return Purchases;
};

function adapterError(code, message) {
  return new EntitlementError(code, message);
}

function safeErrorCode(error) {
  return error?.userInfo?.readableErrorCode ?? null;
}

export function createRevenueCatAndroidAdapter({
  apiKey,
  loadSdk = loadRevenueCat
} = {}) {
  let purchasesPromise = null;

  async function getPurchases() {
    if (typeof apiKey !== "string" || apiKey.trim() === "") {
      throw adapterError("revenuecat-not-configured", "La boutique Android n'est pas configurée.");
    }
    if (!purchasesPromise) {
      purchasesPromise = (async () => {
        const purchases = await loadSdk();
        await purchases.configure({
          apiKey,
          deviceIdentifierCollectionMode: "MANUAL_ONLY",
          entitlementVerificationMode: "INFORMATIONAL",
          diagnosticsEnabled: false
        });
        return purchases;
      })().catch(error => {
        purchasesPromise = null;
        if (error instanceof EntitlementError) throw error;
        throw adapterError("store-unavailable", "Le service d'abonnement est indisponible.");
      });
    }
    return purchasesPromise;
  }

  async function getOffering(purchases) {
    try {
      const { offerings } = await purchases.getOfferings();
      if (!offerings?.current || !Array.isArray(offerings.current.availablePackages)) {
        throw adapterError("offerings-unavailable", "Aucune offre Android n'est disponible.");
      }
      return offerings.current;
    } catch (error) {
      if (error instanceof EntitlementError) throw error;
      throw adapterError("store-unavailable", "Les offres Android n'ont pas pu être lues.");
    }
  }

  function getProductPackages(offering) {
    const packages = new Map();
    for (const purchasePackage of offering.availablePackages) {
      const productDefinition = PRODUCT_BY_PACKAGE_TYPE[purchasePackage?.packageType];
      if (!productDefinition) continue;
      const product = purchasePackage.product;
      if (
        !product ||
        typeof product.identifier !== "string" ||
        product.productType !== "AUTO_RENEWABLE_SUBSCRIPTION" ||
        !Number.isFinite(product.price) ||
        typeof product.priceString !== "string" ||
        typeof product.currencyCode !== "string"
      ) {
        throw adapterError("invalid-store-response", "Une offre Android est incomplète.");
      }
      if (product.introPrice !== null) {
        throw adapterError("intro-offer-not-allowed", "Les offres d'essai ou de lancement ne sont pas autorisées.");
      }
      if (packages.has(productDefinition.id)) {
        throw adapterError("invalid-store-response", "Plusieurs offres existent pour une même période.");
      }
      packages.set(productDefinition.id, { purchasePackage, product, ...productDefinition });
    }
    return packages;
  }

  async function getVerifiedEntitlement(customerInfo, packages) {
    const entitlementVerification = customerInfo?.entitlements?.verification;
    if (!["VERIFIED", "VERIFIED_ON_DEVICE"].includes(entitlementVerification)) {
      throw adapterError("entitlement-unverified", "Le droit Premium n'a pas pu être vérifié.");
    }
    const entitlement = customerInfo.entitlements.all?.[PREMIUM_REVENUECAT_ENTITLEMENT];
    if (!entitlement) return { status: "none", productId: null };
    if (!["VERIFIED", "VERIFIED_ON_DEVICE"].includes(entitlement.verification)) {
      throw adapterError("entitlement-unverified", "Le droit Premium n'a pas pu être vérifié.");
    }

    const productId = resolveInternalProductId(entitlement, packages);
    if (!productId) {
      throw adapterError("invalid-store-response", "Le droit Premium ne correspond à aucune offre configurée.");
    }
    if (entitlement.store !== "PLAY_STORE") {
      throw adapterError("invalid-store-response", "Le droit reçu ne provient pas de Google Play.");
    }
    if (!entitlement.isActive) {
      return { status: "expired", productId, periodEnd: entitlement.expirationDate ?? null };
    }
    if (
      typeof entitlement.willRenew !== "boolean" ||
      typeof entitlement.expirationDate !== "string" ||
      !Number.isFinite(Date.parse(entitlement.expirationDate))
    ) {
      throw adapterError("invalid-store-response", "L'état de renouvellement ou d'expiration est incomplet.");
    }

    const status = entitlement.billingIssueDetectedAt ? "grace" : "active";
    return {
      status,
      productId,
      periodEnd: entitlement.expirationDate ?? null,
      autoRenew: entitlement.willRenew
    };
  }

  function resolveInternalProductId(entitlement, packages) {
    const identifiers = new Set();
    if (typeof entitlement.productIdentifier === "string") {
      identifiers.add(entitlement.productIdentifier);
      if (typeof entitlement.productPlanIdentifier === "string") {
        identifiers.add(`${entitlement.productIdentifier}:${entitlement.productPlanIdentifier}`);
      }
    }
    for (const [productId, entry] of packages) {
      if (identifiers.has(entry.product.identifier)) return productId;
    }
    return null;
  }

  async function queryEntitlement() {
    const purchases = await getPurchases();
    let customerInfo;
    try {
      ({ customerInfo } = await purchases.getCustomerInfo());
    } catch {
      throw adapterError("store-unavailable", "L'état de l'abonnement n'a pas pu être lu.");
    }
    const entitlement = customerInfo?.entitlements?.all?.[PREMIUM_REVENUECAT_ENTITLEMENT];
    if (!entitlement) {
      if (!["VERIFIED", "VERIFIED_ON_DEVICE"].includes(customerInfo?.entitlements?.verification)) {
        throw adapterError("entitlement-unverified", "Le droit Premium n'a pas pu être vérifié.");
      }
      return { status: "none", productId: null };
    }
    const offering = await getOffering(purchases);
    return getVerifiedEntitlement(customerInfo, getProductPackages(offering));
  }

  return Object.freeze({
    platform: "android",

    async getProducts() {
      const purchases = await getPurchases();
      const offering = await getOffering(purchases);
      return [...getProductPackages(offering).values()].map(({ id, period, product }) => ({
        id,
        period,
        price: product.price,
        priceString: product.priceString,
        currencyCode: product.currencyCode
      }));
    },

    async queryEntitlement() {
      return queryEntitlement();
    },

    async purchase({ productId }) {
      const purchases = await getPurchases();
      const offering = await getOffering(purchases);
      const product = getProductPackages(offering).get(productId);
      if (!product) {
        throw adapterError("product-unavailable", "Cette offre n'est pas disponible sur Google Play.");
      }
      let customerInfo;
      try {
        ({ customerInfo } = await purchases.purchasePackage({ aPackage: product.purchasePackage }));
      } catch (error) {
        const readableCode = safeErrorCode(error);
        if (readableCode === "PAYMENT_PENDING_ERROR") {
          return { status: "pending", productId };
        }
        if (error?.userCancelled === true || readableCode === "PURCHASE_CANCELLED_ERROR") {
          throw adapterError("purchase-cancelled", "L'achat a été annulé.");
        }
        throw adapterError("purchase-failed", "L'achat Google Play n'a pas abouti.");
      }
      const entitlement = await getVerifiedEntitlement(customerInfo, getProductPackages(offering));
      if (entitlement.status === "none" || entitlement.productId !== productId) {
        throw adapterError("purchase-unconfirmed", "Google Play n'a pas confirmé l'offre demandée.");
      }
      return entitlement;
    },

    async restore() {
      const purchases = await getPurchases();
      let customerInfo;
      try {
        ({ customerInfo } = await purchases.restorePurchases());
      } catch {
        throw adapterError("restore-failed", "La restauration Google Play a échoué.");
      }
      const entitlement = customerInfo?.entitlements?.all?.[PREMIUM_REVENUECAT_ENTITLEMENT];
      if (!entitlement) {
        if (!["VERIFIED", "VERIFIED_ON_DEVICE"].includes(customerInfo?.entitlements?.verification)) {
          throw adapterError("entitlement-unverified", "Le droit Premium n'a pas pu être vérifié.");
        }
        return { status: "none", productId: null };
      }
      const offering = await getOffering(purchases);
      return getVerifiedEntitlement(customerInfo, getProductPackages(offering));
    }
  });
}
