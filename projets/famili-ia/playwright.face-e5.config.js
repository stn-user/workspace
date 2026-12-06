import { defineConfig } from "@playwright/test";
import baseConfig from "./playwright.config.js";

export default defineConfig({
  ...baseConfig,
  testMatch: "**/face-e5-qa-interface.spec.js",
  webServer: {
    ...baseConfig.webServer,
    command: "npm run dev -- --mode face-e5 --host 127.0.0.1 --port 4173 --strictPort"
  }
});
