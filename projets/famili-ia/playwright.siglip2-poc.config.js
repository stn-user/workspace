import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "siglip2-poc.spec.js",
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  timeout: 1_200_000,
  expect: { timeout: 30_000 },
  use: {
    baseURL: "http://127.0.0.1:4174",
    browserName: "chromium",
    screenshot: "only-on-failure",
    trace: "retain-on-failure"
  },
  webServer: {
    command: "npm run dev:siglip2-test -- --host 127.0.0.1 --port 4174 --strictPort",
    url: "http://127.0.0.1:4174",
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
    env: {
      VITE_GOOGLE_CLIENT_ID: "",
      VITE_GOOGLE_API_KEY: "",
      VITE_GOOGLE_APP_ID: "",
      VITE_GOOGLE_ANDROID_CLIENT_ID: "",
      VITE_MICROSOFT_CLIENT_ID: "",
      VITE_DROPBOX_APP_KEY: "",
      VITE_SIGLIP2_ANDROID_TEST: ""
    }
  }
});
