import { expect, test } from "@playwright/test";

const appOrigin = "http://127.0.0.1:4173";
const ollamaOrigin = "http://127.0.0.1:11434";
const onboardingKey = "famili-ia-source-choice-complete";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(key => localStorage.setItem(key, "true"), onboardingKey);
});

function restrictNetworkToApp(page) {
  const attemptedOtherOrigins = [];
  const ollamaRequests = [];
  const workers = [];
  page.on("request", request => {
    const url = new URL(request.url());
    if (url.origin === ollamaOrigin) {
      ollamaRequests.push({ path: url.pathname, method: request.method() });
    } else if (url.origin !== appOrigin) {
      attemptedOtherOrigins.push(request.url());
    }
  });
  page.on("worker", worker => workers.push(worker.url()));
  page.route("**/*", route => {
    if (new URL(route.request().url()).origin !== appOrigin) {
      return route.abort("blockedbyclient");
    }
    return route.continue();
  });
  return { attemptedOtherOrigins, ollamaRequests, workers };
}

function expectNoExternalOrInference(network) {
  expect(network.attemptedOtherOrigins).toEqual([]);
  expect(network.ollamaRequests.filter(request =>
    request.path !== "/api/tags" || request.method !== "GET")).toEqual([]);
}

async function prepareSyntheticTask(page, { pauseFirstAnalysis = false } = {}) {
  await page.evaluate(async ({ pauseFirstAnalysis }) => {
    const [{ createFaceConsentService, createFaceConsentDialog }, { createFaceIndexingController },
      { describeFiles }, { createBoundedImageDecoder }, { createFaceTaskPanel },
      { createSyntheticFaceAnalyzer }] = await Promise.all([
      import("/face-consent.js"),
      import("/face-indexing-controller.js"),
      import("/face-photo-source.js"),
      import("/face-image-decoder.js"),
      import("/face-task-panel.js"),
      import("/synthetic-face-analysis.js")
    ]);

    const canvas = new OffscreenCanvas(16, 16);
    const context = canvas.getContext("2d");
    context.fillStyle = "#56789a";
    context.fillRect(0, 0, canvas.width, canvas.height);
    const validPng = await canvas.convertToBlob({ type: "image/png" });
    const corruptBytes = new Uint8Array(await validPng.arrayBuffer());
    corruptBytes.fill(0, 40);
    const corruptPng = new Blob([corruptBytes], { type: "image/png" });
    const files = Array.from({ length: 50 }, (_, index) => new File(
      [index === 19 ? corruptPng : validPng],
      `synthetic-photo-${index + 1}.png`,
      { type: "image/png" }
    ));
    const descriptors = describeFiles(files, (_file, index) => `synthetic-photo-${index + 1}`)
      .map(descriptor => ({
        ...descriptor,
        read: async () => {
          window.__faceReads.push(descriptor.id);
          return descriptor.read();
        }
      }));

    const workerAnalyzer = createSyntheticFaceAnalyzer({
      profiles: [],
      thresholds: { minimumSimilarity: 0.9, minimumMargin: 0.05 }
    });
    let analysisCount = 0;
    const analyzer = {
      async analyzeItem(item, options) {
        analysisCount += 1;
        if (pauseFirstAnalysis && analysisCount === 1) {
          window.__faceAnalysisStarted = true;
          await new Promise(resolve => { window.__releaseFaceAnalysis = resolve; });
        }
        return workerAnalyzer.analyzeItem({
          id: item.id,
          syntheticImage: { type: "synthetic-face-fixture", faces: [] }
        }, options);
      }
    };
    const panel = createFaceTaskPanel(document.querySelector("#face-task-panel"));
    window.__faceReads = [];
    window.__faceResults = [];
    window.__faceStates = [];
    window.__faceClosed = false;
    window.__faceAnalysisStarted = false;
    window.__faceOutcome = null;
    const controller = createFaceIndexingController({
      consent: createFaceConsentService(),
      ask: createFaceConsentDialog(document.querySelector("#face-consent-dialog")),
      analyzer,
      decodeImage: createBoundedImageDecoder(),
      async dispose() {
        workerAnalyzer.close();
        window.__faceClosed = true;
      },
      onState(update) {
        window.__faceStates.push(update.state);
        if (update.state !== "selecting") panel.onState(update);
      },
      onProgress: panel.onProgress,
      onResult(entry) {
        window.__faceResults.push(entry.result.status
          ?? `faces:${entry.result.faces?.length ?? 0}`);
      }
    });
    window.__faceSelections = [
      controller.addSelection(descriptors.slice(0, 25)),
      controller.addSelection(descriptors.slice(25))
    ];
    panel.attach(() => controller.cancel());
    window.__startFaceTask = () => {
      controller.start({ taskId: "e5-synthetic-task", scopeLabel: "50 photos synthétiques" })
        .then(
          summary => { window.__faceOutcome = { summary }; },
          error => { window.__faceOutcome = { error: error.code ?? error.name }; }
        );
    };
  }, { pauseFirstAnalysis });
}

test("50 photos synthétiques traversent l'application shell sans réseau externe ni gabarit dans l'interface", async ({ page }) => {
  test.setTimeout(120_000);
  const network = restrictNetworkToApp(page);
  await page.goto("/#/accueil");
  await expect(page.locator("#app-splash")).toBeHidden({ timeout: 15_000 });
  await prepareSyntheticTask(page, { pauseFirstAnalysis: true });

  expect(await page.evaluate(() => window.__faceSelections)).toEqual([
    { added: 25, rejected: [] },
    { added: 25, rejected: [] }
  ]);
  expect(await page.evaluate(() => window.__faceReads)).toEqual([]);
  await page.evaluate(() => window.__startFaceTask());
  const consent = page.getByRole("dialog", { name: "Autoriser cette indexation ?" });
  await expect(consent).toBeVisible();
  await consent.getByRole("checkbox").check();
  await consent.getByRole("button", { name: "Autoriser pour cette tâche" }).click();
  await expect.poll(() => page.evaluate(() => window.__faceAnalysisStarted)).toBe(true);

  expect(await page.evaluate(() => window.__faceReads)).toEqual(["synthetic-photo-1"]);
  await page.goto("/#/recherche");
  await expect(page.locator("#view-recherche")).toBeVisible();
  await page.evaluate(() => window.__releaseFaceAnalysis());
  await expect.poll(() => page.evaluate(() => window.__faceOutcome), { timeout: 90_000 })
    .not.toBeNull();

  const output = await page.evaluate(() => ({
    outcome: window.__faceOutcome,
    results: window.__faceResults,
    reads: window.__faceReads,
    states: window.__faceStates,
    closed: window.__faceClosed,
    review: {
      hidden: document.querySelector("#face-review-panel").hidden,
      text: document.querySelector("#face-review-panel").innerText
    }
  }));
  expect(output.outcome.summary).toMatchObject({ total: 50, completed: 50, skipped: 1 });
  expect(output.results).toHaveLength(50);
  expect(output.results.filter(result => result === "skipped")).toHaveLength(1);
  expect(output.reads).toHaveLength(50);
  expect(output.states).toEqual(["selecting", "awaiting-consent", "running", "completed"]);
  expect(output.closed).toBe(true);
  expect(output.review.hidden).toBe(true);
  expect(output.review.text).not.toMatch(/embedding|vecteur|score|synthetic-profile/i);
  expect(network.workers.some(url => /synthetic-face-analysis\.worker/i.test(url))).toBe(true);
  expectNoExternalOrInference(network);
});

test("un refus dans l'application shell ne lit aucune photo synthétique", async ({ page }) => {
  const network = restrictNetworkToApp(page);
  await page.goto("/#/accueil");
  await prepareSyntheticTask(page);
  await page.evaluate(() => window.__startFaceTask());
  const consent = page.getByRole("dialog", { name: "Autoriser cette indexation ?" });
  await consent.getByRole("button", { name: "Refuser", exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.__faceOutcome)).toEqual({ error: "refused" });

  expect(await page.evaluate(() => [
    window.__faceReads,
    window.__faceResults,
    window.__faceClosed
  ])).toEqual([[], [], true]);
  expectNoExternalOrInference(network);
});

test("l'annulation pendant la première analyse ne lit pas la photo suivante", async ({ page }) => {
  const network = restrictNetworkToApp(page);
  await page.goto("/#/accueil");
  await prepareSyntheticTask(page, { pauseFirstAnalysis: true });
  await page.evaluate(() => window.__startFaceTask());
  const consent = page.getByRole("dialog", { name: "Autoriser cette indexation ?" });
  await consent.getByRole("checkbox").check();
  await consent.getByRole("button", { name: "Autoriser pour cette tâche" }).click();
  await expect.poll(() => page.evaluate(() => window.__faceAnalysisStarted)).toBe(true);

  await page.locator("#face-task-panel")
    .getByRole("button", { name: "Annuler l'analyse" }).click();
  await expect(page.locator("#face-task-panel")).toContainText("Annulation demandée");
  await page.evaluate(() => window.__releaseFaceAnalysis());
  await expect.poll(() => page.evaluate(() => window.__faceOutcome))
    .toEqual({ error: "cancelled" });

  expect(await page.evaluate(() => [
    window.__faceReads,
    window.__faceResults,
    window.__faceClosed
  ])).toEqual([["synthetic-photo-1"], [], true]);
  expectNoExternalOrInference(network);
});
