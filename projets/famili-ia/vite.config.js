import { createReadStream, existsSync, mkdirSync, realpathSync, statSync, cpSync, copyFileSync } from "node:fs";
import { extname, resolve, sep } from "node:path";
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

  if (mode === "development" || mode === "semantic-test") {
    const modelRoot = resolve(projectRoot, "local-models/embeddinggemma");
    plugins.push({
      name: "embeddinggemma-local-model-assets",
      configureServer(server) {
        server.middlewares.use("/models/embeddinggemma", (request, response) => {
          let relativePath;
          try {
            relativePath = decodeURIComponent(new URL(request.url, "http://localhost").pathname)
              .replace(/^\/+/, "");
          } catch {
            response.statusCode = 400;
            response.end("Invalid model asset path");
            return;
          }
          const filePath = resolve(modelRoot, relativePath);
          if (!filePath.startsWith(`${modelRoot}${sep}`)) {
            response.statusCode = 403;
            response.end("Model asset path is outside the configured directory");
            return;
          }
          let actualPath;
          let details;
          try {
            actualPath = realpathSync(filePath);
            details = statSync(actualPath);
            if (!actualPath.startsWith(`${realpathSync(modelRoot)}${sep}`)) {
              response.statusCode = 403;
              response.end("Model asset path is outside the configured directory");
              return;
            }
          } catch (error) {
            if (error.code !== "ENOENT") throw error;
            response.statusCode = 404;
            response.end("Local EmbeddingGemma asset not found");
            return;
          }
          if (!details.isFile()) {
            response.statusCode = 404;
            response.end("Local EmbeddingGemma asset not found");
            return;
          }
          response.setHeader("Content-Length", details.size);
          response.setHeader("Content-Type", extname(actualPath) === ".json"
            ? "application/json"
            : "application/octet-stream");
          createReadStream(actualPath).pipe(response);
        });
      },
      closeBundle() {
        if (mode !== "semantic-test") return;
        if (!existsSync(modelRoot)) throw new Error("EmbeddingGemma manque : lancez npm run models:embeddinggemma:download.");
        mkdirSync(resolve(projectRoot, "dist/models"), { recursive: true });
        cpSync(modelRoot, resolve(projectRoot, "dist/models/embeddinggemma"), { recursive: true });
      }
    });
  }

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
