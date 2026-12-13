import assert from "node:assert/strict";
import test from "node:test";
import { createEntitlementService, EntitlementError } from "../entitlement-service.js";
import { createRevenueCatAndroidAdapter } from "../revenuecat-android-adapter.js";

const EXPIRATION = "2027-01-15T12:00:00.000Z";

function packageFor(packageType, identifier) {
  return {
    identifier: packageType.toLowerCase(),
    packageType,
    product: {
      identifier,
      price: packageType === "MONTHLY" ? 4.99 : 39.99,
      priceString: packageType === "MONTHLY" ? "4,99 €" : "39,99 €",
      currencyCode: "EUR",
      productType: "AUTO_RENEWABLE_SUBSCRIPTION",
      introPrice: null
    }
  };
}

function customerInfo({
  active = true,
  verification = "VERIFIED",
  productIdentifier = "familiia_premium",
  productPlanIdentifier = "monthly"
} = {}) {
  const entitlement = {
    identifier: "premium",
    isActive: active,
    willRenew: true,
    expirationDate: EXPIRATION,
    productIdentifier,
    productPlanIdentifier,
    store: "PLAY_STORE",
    billingIssueDetectedAt: null,
    verification
  };
  return {
    entitlements: {
      verification,
      all: { premium: entitlement },
      active: active ? { premium: entitlement } : {}
    }
  };
}

function harness({
  info = customerInfo(),
  purchaseResult = null,
  purchaseError = null,
  restoreInfo = info,
  offeringPackages = [packageFor("MONTHLY", "familiia_premium:monthly"), packageFor("ANNUAL", "familiia_premium:annual")]
} = {}) {
  const calls = { configure: [], purchase: [], restore: 0, offerings: 0 };
  const sdk = {
    configure: async options => calls.configure.push(options),
    getOfferings: async () => {
      calls.offerings += 1;
      return { offerings: { current: { availablePackages: offeringPackages } } };
    },
    getCustomerInfo: async () => ({ customerInfo: info }),
    purchasePackage: async options => {
      calls.purchase.push(options);
      if (purchaseError) throw purchaseError;
      return { customerInfo: purchaseResult ?? info };
    },
    restorePurchases: async () => {
      calls.restore += 1;
      return { customerInfo: restoreInfo };
    }
  };
  return {
    calls,
    adapter: createRevenueCatAndroidAdapter({ apiKey: "appl_public_test_key", loadSdk: async () => sdk })
  };
}

test("configure une seule fois avec une identité anonyme et sans collecte d'identifiants d'appareil", async () => {
  const { adapter, calls } = harness();
  await Promise.all([adapter.getProducts(), adapter.queryEntitlement()]);

  assert.equal(calls.configure.length, 1);
  assert.deepEqual(calls.configure[0], {
    apiKey: "appl_public_test_key",
    deviceIdentifierCollectionMode: "MANUAL_ONLY",
    entitlementVerificationMode: "INFORMATIONAL",
    diagnosticsEnabled: false
  });
  assert.equal(Object.hasOwn(calls.configure[0], "appUserID"), false);
});

test("expose les prix localisés mensuel et annuel sous les IDs C-01", async () => {
  const { adapter } = harness();
  assert.deepEqual(await adapter.getProducts(), [
    { id: "premium-monthly", period: "monthly", price: 4.99, priceString: "4,99 €", currencyCode: "EUR" },
    { id: "premium-yearly", period: "yearly", price: 39.99, priceString: "39,99 €", currencyCode: "EUR" }
  ]);
});

test("ne retourne Premium qu'avec un droit Play actif et vérifié", async () => {
  const { adapter } = harness();
  assert.deepEqual(await adapter.queryEntitlement(), {
    status: "active",
    productId: "premium-monthly",
    periodEnd: EXPIRATION,
    autoRenew: true
  });

  const unverified = harness({ info: customerInfo({ verification: "FAILED" }) }).adapter;
  await assert.rejects(unverified.queryEntitlement(), error =>
    error instanceof EntitlementError && error.code === "entitlement-unverified"
  );
});

test("retourne aucun droit quand l'entitlement Premium manque", async () => {
  const emptyInfo = { entitlements: { verification: "VERIFIED", all: {}, active: {} } };
  const { adapter, calls } = harness({ info: emptyInfo });
  assert.deepEqual(await adapter.queryEntitlement(), { status: "none", productId: null });
  assert.equal(calls.offerings, 0);
});

test("refuse un droit actif incomplet sans échéance ou renouvellement", async () => {
  const info = customerInfo();
  info.entitlements.all.premium.expirationDate = null;
  const { adapter } = harness({ info });
  await assert.rejects(adapter.queryEntitlement(), error =>
    error instanceof EntitlementError && error.code === "invalid-store-response"
  );
});

test("achète le package demandé seulement après confirmation vérifiée", async () => {
  const { adapter, calls } = harness({
    purchaseResult: customerInfo({ productPlanIdentifier: "annual" })
  });
  const result = await adapter.purchase({ productId: "premium-yearly" });
  assert.equal(result.productId, "premium-yearly");
  assert.equal(result.status, "active");
  assert.equal(calls.purchase[0].aPackage.packageType, "ANNUAL");
});

test("la restauration réinterroge et renvoie le droit vérifié", async () => {
  const { adapter, calls } = harness({
    restoreInfo: customerInfo({ productPlanIdentifier: "annual" })
  });
  const result = await adapter.restore();
  assert.equal(result.status, "active");
  assert.equal(result.productId, "premium-yearly");
  assert.equal(calls.restore, 1);
});

test("un achat en attente reste en attente et n'accorde pas Premium", async () => {
  const { adapter } = harness({
    purchaseError: { userInfo: { readableErrorCode: "PAYMENT_PENDING_ERROR" } }
  });
  assert.deepEqual(await adapter.purchase({ productId: "premium-monthly" }), {
    status: "pending",
    productId: "premium-monthly"
  });
});

test("annulation, produit absent, réponse non vérifiée et essai configuré sont explicites", async () => {
  const cancelled = harness({ purchaseError: { userCancelled: true } }).adapter;
  await assert.rejects(cancelled.purchase({ productId: "premium-monthly" }), error =>
    error instanceof EntitlementError && error.code === "purchase-cancelled"
  );

  const missing = harness({ offeringPackages: [] }).adapter;
  await assert.rejects(missing.purchase({ productId: "premium-monthly" }), error =>
    error instanceof EntitlementError && error.code === "product-unavailable"
  );

  const mismatched = harness({ info: customerInfo({ productIdentifier: "unexpected" }) }).adapter;
  await assert.rejects(mismatched.queryEntitlement(), error =>
    error instanceof EntitlementError && error.code === "invalid-store-response"
  );

  const introPackage = packageFor("MONTHLY", "familiia_premium:monthly");
  introPackage.product.introPrice = { priceString: "gratuit" };
  const intro = harness({ offeringPackages: [introPackage] }).adapter;
  await assert.rejects(intro.getProducts(), error =>
    error instanceof EntitlementError && error.code === "intro-offer-not-allowed"
  );
});

test("C-02 conserve le fail-closed sur erreur et expose catalogue/achat via son contrat", async () => {
  const { adapter } = harness({
    purchaseError: { userCancelled: true }
  });
  const entitlement = createEntitlementService({ adapter, now: () => Date.parse("2027-01-01T00:00:00.000Z") });

  assert.equal((await entitlement.getProducts()).length, 2);
  const cancelled = await entitlement.purchase("premium-monthly");
  assert.notEqual(cancelled.state, "active");
  assert.equal(cancelled.lastError, "purchase-cancelled");
  assert.throws(() => entitlement.purchase("unknown"), error =>
    error instanceof EntitlementError && error.code === "invalid-product"
  );
});
