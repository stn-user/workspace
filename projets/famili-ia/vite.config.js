import { cpSync, copyFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const projectRoot = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig(({ mode }) => {
  const plugins = [
    {
      name: "copy-classic-demo-assets",
      apply: "build",
      closeBundle() {
        copyFileSync(resolve(projectRoot, "app.js"), resolve(projectRoot, "dist/app.js"));
        copyFileSync(resolve(projectRoot, "styles.css"), resolve(projectRoot, "dist/styles.css"));
        cpSync(resolve(projectRoot, "samples"), resolve(projectRoot, "dist/samples"), { recursive: true });
      }
    }
  ];

  if (mode === "face-e5") {
    plugins.push({
      name: "copy-face-e5-test-models",
      apply: "build",
      closeBundle() {
        cpSync(
          resolve(projectRoot, "tests/fixtures/face-models"),
          resolve(projectRoot, "dist/face-e5/models"),
          { recursive: true }
        );
      },
    });
  }

  if (mode === "face-test") {
    plugins.push({
      name: "copy-face-test-models",
      apply: "build",
      closeBundle() {
        cpSync(
          resolve(projectRoot, "tests/fixtures/face-models"),
          resolve(projectRoot, "dist/tests/fixtures/face-models"),
          { recursive: true }
        );
      },
    });
  }

  return {
    build: {
      rollupOptions: {
        input: {
          main: resolve(projectRoot, "index.html"),
          microsoftRedirect: resolve(projectRoot, "microsoft-redirect.html"),
          dropboxRedirect: resolve(projectRoot, "dropbox-redirect.html")
        }
      }
    },
    plugins,
    server: {
      host: true,
      port: 5173
    },
    optimizeDeps: {
      exclude: ['@capacitor/*', 'pdfjs-dist']
    }
  };
});
