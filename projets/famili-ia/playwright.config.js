import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "**/*.spec.js",
  // Les droits Premium se testent dans leur build dédié (playwright.premium.config.js).
  testIgnore: "**/premium-access.spec.js",
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  workers: 1,
  reporter: "list",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL: "http://127.0.0.1:4173",
    browserName: "chromium",
    screenshot: "only-on-failure",
    trace: "retain-on-failure"
  },
  webServer: {
    command: "npm run dev -- --host 127.0.0.1 --port 4173 --strictPort",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
    // Isole les tests de .env.local : aucun appel fournisseur réel ; seule Dropbox est « configurée » avec une clé fictive.
    env: {
      VITE_GOOGLE_CLIENT_ID: "",
      VITE_GOOGLE_API_KEY: "",
      VITE_GOOGLE_APP_ID: "",
      VITE_GOOGLE_ANDROID_CLIENT_ID: "",
      VITE_MICROSOFT_CLIENT_ID: "",
      VITE_REVENUECAT_ANDROID_API_KEY: "",
      VITE_DROPBOX_APP_KEY: "cle-publique-fictive"
    }
  }
});
