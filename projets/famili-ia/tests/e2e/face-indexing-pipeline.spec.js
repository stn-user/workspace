import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(key => localStorage.setItem(key, "true"), "famili-ia-source-choice-complete");
});

// Prépare une tâche synthétique complète (dialogue, panneau, décodeur réel, worker ONNX) sans la démarrer.
async function prepareTask(page, { slowAnalysis = false } = {}) {
  await page.evaluate(async ({ slowAnalysis }) => {
    const [{ createFaceConsentService, createFaceConsentDialog }, { createFaceIndexingController },
      { describeFiles }, { createBoundedImageDecoder }, { createFaceTaskPanel },
      { createYuNetSFaceAnalyzer }, { loadVerifiedFaceModels }, { createSyntheticFaceImage }] = await Promise.all([
      import("/face-consent.js"), import("/face-indexing-controller.js"), import("/face-photo-source.js"),
      import("/face-image-decoder.js"), import("/face-task-panel.js"), import("/face-onnx-analysis.js"),
      import("/face-model-manifest.js"), import("/tests/fixtures/synthetic-face-image.js")
    ]);

    async function png(image) {
      const canvas = new OffscreenCanvas(image.width, image.height);
      canvas.getContext("2d").putImageData(new ImageData(image.data, image.width, image.height), 0, 0);
      return canvas.convertToBlob({ type: "image/png" });
    }
    function noise(seed) {
      const data = new Uint8ClampedArray(64 * 64 * 4);
      for (let index = 0; index < data.length; index += 4) {
        data[index] = (index * 7 + seed) % 256;
        data[index + 1] = (index * 3 + seed) % 256;
        data[index + 2] = (index * 11 + seed) % 256;
        data[index + 3] = 255;
      }
      return { width: 64, height: 64, data };
    }
    const facePng = await png(createSyntheticFaceImage());
    const corrupt = new Uint8Array(await (await png(noise(1))).arrayBuffer());
    corrupt.fill(0, 40); // en-tête PNG valide, données illisibles

    const files = [new File([facePng], "synthetic-1.png", { type: "image/png" })];
    for (const seed of [2, 3, 4]) files.push(new File([await png(noise(seed))], `synthetic-${seed}.png`, { type: "image/png" }));
    files.push(new File([corrupt], "synthetic-corrupt.png", { type: "image/png" }));
    for (const seed of [6, 7, 8]) files.push(new File([await png(noise(seed))], `synthetic-${seed}.png`, { type: "image/png" }));

    const models = await loadVerifiedFaceModels({
      fetchModel: file => fetch(`/tests/fixtures/face-models/${file}`).then(response => response.arrayBuffer())
    });
    const analyzer = createYuNetSFaceAnalyzer({
      ...models, detectorThreshold: 0.3, nmsThreshold: 0.3,
      matchingThresholds: { minimumSimilarity: 0.99, minimumMargin: 0.05 }
    });
    const panel = createFaceTaskPanel(document.querySelector("#face-task-panel"));
    window.__reads = [];
    window.__results = [];
    window.__states = [];
    window.__closed = false;
    window.__gate = null;
    const slow = {
      async analyzeItem(item, options) {
        if (slowAnalysis) await new Promise(resolve => { window.__gate = resolve; });
        return analyzer.analyzeItem(item, options);
      }
    };
    const controller = createFaceIndexingController({
      consent: createFaceConsentService(),
      ask: createFaceConsentDialog(document.querySelector("#face-consent-dialog")),
      analyzer: slow,
      decodeImage: createBoundedImageDecoder(),
      async dispose() { await analyzer.ready.catch(() => {}); await analyzer.close(); window.__closed = true; },
      onState: update => { window.__states.push(update.state); if (update.state !== "selecting") panel.onState(update); },
      onProgress: panel.onProgress,
      onResult: entry => window.__results.push(entry.result.status ?? `faces:${entry.result.faces.length}`)
    });
    const descriptors = describeFiles(files, (_file, index) => `photo-${index + 1}`).map(descriptor => ({
      ...descriptor,
      read: async () => { window.__reads.push(descriptor.id); return descriptor.read(); }
    }));
    window.__selection = { first: controller.addSelection(descriptors.slice(0, 4)), second: controller.addSelection(descriptors.slice(4)) };
    panel.attach(() => controller.cancel());
    window.__start = () => {
      window.__outcome = null;
      controller.start({ taskId: "pipeline-task", scopeLabel: "8 photos synthétiques" })
        .then(summary => { window.__outcome = { done: summary }; }, error => { window.__outcome = { error: error.code ?? error.name }; });
    };
    window.__controller = controller;
  }, { slowAnalysis });
}

test("la tâche synthétique traite 8 photos en deux sélections avec le décodeur et le worker réels", async ({ page }) => {
  test.setTimeout(120_000);
  const externalRequests = [];
  page.on("request", request => {
    const url = new URL(request.url());
    const isLoopback = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(url.hostname);
    if (url.origin !== "http://127.0.0.1:4173" && !isLoopback) externalRequests.push(request.url());
  });
  await page.goto("/");
  await prepareTask(page);
  expect(await page.evaluate(() => window.__selection)).toEqual({ first: { added: 4, rejected: [] }, second: { added: 4, rejected: [] } });
  expect(await page.evaluate(() => window.__reads)).toEqual([]);

  await page.evaluate(() => window.__start());
  const dialog = page.getByRole("dialog", { name: "Autoriser cette indexation ?" });
  await expect(dialog).toBeVisible();
  expect(await page.evaluate(() => window.__reads)).toEqual([]);
  await dialog.getByRole("checkbox").check();
  await dialog.getByRole("button", { name: "Autoriser pour cette tâche" }).click();

  await expect.poll(() => page.evaluate(() => window.__outcome), { timeout: 90_000 }).not.toBeNull();
  const outcome = await page.evaluate(() => window.__outcome);
  expect(outcome.done).toMatchObject({ total: 8, completed: 8, skipped: 1 });
  expect(await page.evaluate(() => window.__results)).toEqual([
    "faces:1", "faces:0", "faces:0", "faces:0", "skipped", "faces:0", "faces:0", "faces:0"
  ]);
  expect(await page.evaluate(() => window.__reads)).toHaveLength(8);
  expect(await page.evaluate(() => window.__closed)).toBe(true);
  expect(await page.evaluate(() => window.__states)).toEqual(["selecting", "awaiting-consent", "running", "completed"]);
  await expect(page.locator("#face-task-panel")).toContainText("Tâche terminée");
  expect(externalRequests).toEqual([]);
});

test("un refus dans le dialogue empêche toute lecture et libère le worker", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/");
  await prepareTask(page);
  await page.evaluate(() => window.__start());
  const dialog = page.getByRole("dialog", { name: "Autoriser cette indexation ?" });
  await dialog.getByRole("button", { name: "Refuser", exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.__outcome)).toEqual({ error: "refused" });
  expect(await page.evaluate(() => [window.__reads, window.__results, window.__closed])).toEqual([[], [], true]);
  await expect(page.locator("#face-task-panel")).toContainText("Indexation refusée");
});

test("annuler depuis le panneau pendant une analyse n'ouvre pas la photo suivante", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/");
  await prepareTask(page, { slowAnalysis: true });
  await page.evaluate(() => window.__start());
  const dialog = page.getByRole("dialog", { name: "Autoriser cette indexation ?" });
  await dialog.getByRole("checkbox").check();
  await dialog.getByRole("button", { name: "Autoriser pour cette tâche" }).click();
  await expect.poll(() => page.evaluate(() => window.__gate !== null)).toBe(true);

  await page.locator("#face-task-panel").getByRole("button", { name: "Annuler l'analyse" }).click();
  await expect(page.locator("#face-task-panel")).toContainText("Annulation demandée");
  expect(await page.evaluate(() => window.__outcome)).toBeNull();
  await page.evaluate(() => window.__gate());

  await expect.poll(() => page.evaluate(() => window.__outcome)).toEqual({ error: "cancelled" });
  expect(await page.evaluate(() => [window.__reads, window.__results, window.__closed])).toEqual([["photo-1"], [], true]);
  await expect(page.locator("#face-task-panel")).toContainText("Tâche annulée");
});
