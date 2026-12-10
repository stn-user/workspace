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

  if (mode === "vision-test") {
    const visionRoot = resolve(projectRoot, "local-models/vision");
    const modelRoot = resolve(visionRoot, "HuggingFaceTB");
    const smolVlmRoot = resolve(modelRoot, "SmolVLM-256M-Instruct");
    const manifestPath = resolve(visionRoot, "smolvlm-manifest.json");
    const fixtureRoot = resolve(projectRoot, "tests/fixtures/photo-vision");
    plugins.push({
      name: "local-florence-vision-poc-assets",
      configureServer(server) {
        const serveLocalFile = (prefix, root) => {
          server.middlewares.use(prefix, (request, response) => {
            let relativePath;
            try {
              relativePath = decodeURIComponent(new URL(request.url, "http://localhost").pathname)
                .replace(/^\/+/, "");
            } catch {
              response.statusCode = 400;
              response.end("Invalid local vision asset path");
              return;
            }
            const filePath = resolve(root, relativePath);
            if (!filePath.startsWith(`${root}${sep}`)) {
              response.statusCode = 403;
              response.end("Local vision asset path is outside the configured directory");
              return;
            }
            let actualPath;
            let details;
            try {
              actualPath = realpathSync(filePath);
              details = statSync(actualPath);
              if (!actualPath.startsWith(`${realpathSync(root)}${sep}`)) {
                response.statusCode = 403;
                response.end("Local vision asset path is outside the configured directory");
                return;
              }
            } catch (error) {
              if (error.code !== "ENOENT") throw error;
              response.statusCode = 404;
              response.end("Local vision asset not found");
              return;
            }
            if (!details.isFile()) {
              response.statusCode = 404;
              response.end("Local vision asset not found");
              return;
            }
            const extension = extname(actualPath).toLowerCase();
            const contentType = extension === ".json" ? "application/json"
              : extension === ".svg" ? "image/svg+xml"
                : extension === ".md" || extension === ".txt" ? "text/plain; charset=utf-8"
                  : "application/octet-stream";
            response.setHeader("Content-Length", details.size);
            response.setHeader("Content-Type", contentType);
            response.setHeader("Cache-Control", "no-store");
            createReadStream(actualPath).pipe(response);
          });
        };
        serveLocalFile("/models/HuggingFaceTB", modelRoot);
        serveLocalFile("/vision-poc/corpus", fixtureRoot);
      },
      closeBundle() {
        if (!existsSync(smolVlmRoot) || !existsSync(manifestPath)) {
          throw new Error("SmolVLM Q4 local introuvable : lancez npm run models:smolvlm:download.");
        }
        mkdirSync(resolve(projectRoot, "dist/models/HuggingFaceTB"), { recursive: true });
        mkdirSync(resolve(projectRoot, "dist/vision-poc"), { recursive: true });
        cpSync(modelRoot, resolve(projectRoot, "dist/models/HuggingFaceTB"), { recursive: true });
        copyFileSync(manifestPath, resolve(projectRoot, "dist/models/vision-manifest.json"));
        cpSync(fixtureRoot, resolve(projectRoot, "dist/vision-poc/corpus"), { recursive: true });
      }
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
