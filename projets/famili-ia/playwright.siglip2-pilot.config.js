import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "siglip2-pilot.spec.js",
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  timeout: 1_200_000,
  expect: { timeout: 30_000 },
  use: {
    baseURL: "http://127.0.0.1:4175",
    browserName: "chromium",
    screenshot: "only-on-failure",
    trace: "retain-on-failure"
  },
  webServer: {
    command: "npm run dev:siglip2-pilot -- --host 127.0.0.1 --port 4175 --strictPort",
    url: "http://127.0.0.1:4175",
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
    env: { VITE_SIGLIP2_ANDROID_TEST: "" }
  }
});
