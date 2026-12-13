import { defineConfig } from "@playwright/test";

// Build de test des droits Premium (D-02) : droits appliqués et adaptateur de boutique fictif.
// Aucun achat réel : l'état de droit est injecté par les tests (`window.__faTestEntitlement`).
export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "**/premium-access.spec.js",
  fullyParallel: false,
  retries: 0,
  workers: 1,
  reporter: "list",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL: "http://127.0.0.1:4174",
    browserName: "chromium",
    screenshot: "only-on-failure",
    trace: "retain-on-failure"
  },
  webServer: {
    command: "npm run dev -- --host 127.0.0.1 --port 4174 --strictPort",
    url: "http://127.0.0.1:4174",
    reuseExistingServer: false,
    timeout: 30_000,
    env: {
      VITE_GOOGLE_CLIENT_ID: "",
      VITE_GOOGLE_API_KEY: "",
      VITE_GOOGLE_APP_ID: "",
      VITE_GOOGLE_ANDROID_CLIENT_ID: "",
      VITE_MICROSOFT_CLIENT_ID: "",
      VITE_REVENUECAT_ANDROID_API_KEY: "",
      VITE_DROPBOX_APP_KEY: "cle-publique-fictive",
      VITE_PREMIUM_GATING: "1",
      VITE_PREMIUM_TEST_ADAPTER: "1"
    }
  }
});
