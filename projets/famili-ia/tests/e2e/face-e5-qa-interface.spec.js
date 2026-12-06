import { expect, test } from "@playwright/test";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

const faceConsentKey = "famili-ia-face-consent-receipts";
const appOrigin = "http://127.0.0.1:4173";
const ollamaOrigin = "http://127.0.0.1:11434";
function getFixtureDirectory(version) {
  return process.env.LOCALAPPDATA
    ? join(process.env.LOCALAPPDATA, "FamiliIA", `face-e5-fixtures-${version}`)
    : null;
}

function restrictNetworkToApp(page) {
  const otherOrigins = [];
  const ollamaRequests = [];
  page.on("request", request => {
    const url = new URL(request.url());
    if (url.origin === ollamaOrigin) {
      ollamaRequests.push({ path: url.pathname, method: request.method() });
    } else if (url.origin !== appOrigin) {
      otherOrigins.push(request.url());
    }
  });
  page.route("**/*", route => {
    return new URL(route.request().url()).origin === appOrigin
      ? route.continue()
      : route.abort("blockedbyclient");
  });
  return { otherOrigins, ollamaRequests };
}

function expectNoExternalOrInference(network) {
  expect(network.otherOrigins).toEqual([]);
  expect(network.ollamaRequests.filter(request =>
    request.path !== "/api/tags" || request.method !== "GET")).toEqual([]);
}

function expectMetricsContainOnlySafeKeys(value) {
  const forbidden = new Set([
    "embedding", "embeddings", "pixels", "profile", "profileId",
    "itemId", "fileName", "faceId", "faces"
  ]);
  const keys = new Set();
  function collectKeys(entry) {
    if (Array.isArray(entry)) {
      entry.forEach(collectKeys);
    } else if (entry && typeof entry === "object") {
      for (const [key, nested] of Object.entries(entry)) {
        keys.add(key);
        collectKeys(nested);
      }
    }
  }
  collectKeys(value);
  expect([...keys].filter(key => forbidden.has(key))).toEqual([]);
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("famili-ia-source-choice-complete", "true");
  });
});

async function openQaImporter(page) {
  await page.goto("/#/importer");
  await expect(page.locator("#app-splash")).toBeHidden({ timeout: 15_000 });
  await expect(page.locator("#face-e5-qa-select")).toBeVisible();
}

async function loadVerifiedFixtures(version = "v1") {
  const fixtureDirectory = getFixtureDirectory(version);
  if (!fixtureDirectory) {
    throw new Error("LOCALAPPDATA est requis pour charger les fixtures E.5 locales.");
  }
  const manifest = JSON.parse(await readFile(join(fixtureDirectory, "manifest.json"), "utf8"));
  if (manifest.dataset !== `famili-ia-face-e5-synthetic-${version}`
    || manifest.imageCount !== 50
    || !Array.isArray(manifest.files)
    || manifest.files.length !== 50) {
    throw new Error(`Le manifeste local ne décrit pas les 50 fixtures E.5 ${version} attendues.`);
  }
  if (version === "v2" && (
    manifest.composition?.abstractNoFace !== 25
    || manifest.composition?.proceduralTwoFacePair !== 25
    || manifest.files.filter(entry => entry.kind === "abstract-no-face").length !== 25
    || manifest.files.filter(entry => entry.kind === "procedural-two-face-pair").length !== 25
  )) {
    throw new Error("Le manifeste v2 ne décrit pas la composition synthétique attendue.");
  }
  return Promise.all(manifest.files.map(async entry => {
    if (typeof entry.name !== "string" || !/^synthetic-\d{3}\.png$/.test(entry.name)) {
      throw new Error("Nom de fixture E.5 inattendu dans le manifeste.");
    }
    const buffer = await readFile(join(fixtureDirectory, entry.name));
    const digest = createHash("sha256").update(buffer).digest("hex");
    if (buffer.length !== entry.size || digest !== entry.sha256) {
      throw new Error(`La fixture synthétique ${entry.name} ne correspond pas au manifeste.`);
    }
    return { name: entry.name, mimeType: "image/png", buffer };
  }));
}

async function chooseFixtureBatch(page, fixtures) {
  await page.locator("#face-e5-qa-select").click();
  await page.locator("#face-e5-qa-input").setInputFiles(fixtures);
}

async function createSyntheticFacePng(page) {
  const bytes = await page.evaluate(async () => {
    const { createSyntheticFaceImage, duplicateSyntheticImageHorizontally } =
      await import("/tests/fixtures/synthetic-face-image.js");
    const image = duplicateSyntheticImageHorizontally(createSyntheticFaceImage());
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext("2d");
    context.putImageData(new ImageData(image.data, image.width, image.height), 0, 0);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
    if (!blob) throw new Error("Impossible d'encoder la fixture faciale synthétique.");
    return Array.from(new Uint8Array(await blob.arrayBuffer()));
  });
  return {
    name: "synthetic-face-pair.png",
    mimeType: "image/png",
    buffer: Buffer.from(bytes)
  };
}

async function storageSnapshot(page) {
  return page.evaluate(() => {
    const entries = storage => Array.from({ length: storage.length }, (_, index) => {
      const key = storage.key(index);
      return [key, storage.getItem(key)];
    }).sort(([left], [right]) => left.localeCompare(right));
    return { local: entries(localStorage), session: entries(sessionStorage) };
  });
}

async function observeRealFaceWorker(page, { holdFirstResult = false } = {}) {
  await page.addInitScript(({ holdFirstResult }) => {
    const NativeWorker = window.Worker;
    window.__faceE5Stats = {
      workersCreated: 0,
      analysisStarted: 0,
      analyses: [],
      results: 0,
      facesDetected: 0,
      matchStatuses: [],
      matchReasons: [],
      profileAssignments: 0,
      closeRequested: false,
      terminated: false,
      heldFirstResult: false
    };
    window.__faceE5PendingResult = null;
    window.__faceE5ObservedWorker = null;
    window.__faceE5ReleaseFirstResult = () => {
      if (!window.__faceE5PendingResult || !window.__faceE5ObservedWorker) return false;
      const result = window.__faceE5PendingResult;
      window.__faceE5PendingResult = null;
      window.__faceE5ObservedWorker.dispatch("message", result);
      return true;
    };

    class ObservedFaceWorker {
      constructor(url, options) {
        this.listeners = new Map();
        this.worker = new NativeWorker(url, options);
        window.__faceE5Stats.workersCreated += 1;
        window.__faceE5ObservedWorker = this;
        this.worker.addEventListener("message", ({ data }) => {
          if (data.type === "analysis-started") window.__faceE5Stats.analysisStarted += 1;
          if (data.type === "result") {
            window.__faceE5Stats.results += 1;
            window.__faceE5Stats.facesDetected += data.faces.length;
            const matches = data.faces.map(face => face.match);
            window.__faceE5Stats.matchStatuses.push(...matches.map(match => match?.status ?? "missing"));
            window.__faceE5Stats.matchReasons.push(...matches.map(match => match?.reason ?? null));
            window.__faceE5Stats.profileAssignments += matches
              .filter(match => typeof match?.profileId === "string").length;
            if (holdFirstResult && !window.__faceE5Stats.heldFirstResult) {
              window.__faceE5Stats.heldFirstResult = true;
              window.__faceE5PendingResult = data;
              return;
            }
          }
          this.dispatch("message", data);
        });
        this.worker.addEventListener("error", event => this.dispatch("error", event));
        this.worker.addEventListener("messageerror", event => this.dispatch("messageerror", event));
      }

      addEventListener(type, listener) {
        const listeners = this.listeners.get(type) ?? new Set();
        listeners.add(listener);
        this.listeners.set(type, listeners);
      }

      removeEventListener(type, listener) {
        this.listeners.get(type)?.delete(listener);
      }

      dispatch(type, value) {
        const event = type === "message" ? { data: value } : value;
        for (const listener of this.listeners.get(type) ?? []) listener(event);
      }

      postMessage(message, transfer) {
        if (message.type === "analyze") {
          window.__faceE5Stats.analyses.push({
            itemId: message.itemId,
            profileCount: Array.isArray(message.profiles) ? message.profiles.length : null
          });
        }
        if (message.type === "close") window.__faceE5Stats.closeRequested = true;
        if (transfer) this.worker.postMessage(message, transfer);
        else this.worker.postMessage(message);
      }

      terminate() {
        window.__faceE5Stats.terminated = true;
        this.worker.terminate();
      }
    }

    window.Worker = new Proxy(NativeWorker, {
      construct(target, args, newTarget) {
        if (String(args[0]).includes("face-onnx-analysis.worker.js")) {
          return new ObservedFaceWorker(...args);
        }
        return Reflect.construct(target, args, newTarget);
      }
    });
  }, { holdFirstResult });
}

test("refuser dans Importer ne prépare pas le worker et ne persiste aucun reçu", async ({ page }) => {
  const network = restrictNetworkToApp(page);
  const fixtures = await loadVerifiedFixtures();
  const modelRequests = [];
  const faceWorkers = [];
  page.on("request", request => {
    if (request.url().includes("/tests/fixtures/face-models/")) modelRequests.push(request.url());
  });
  page.on("worker", worker => {
    if (worker.url().includes("face-onnx-analysis.worker.js")) faceWorkers.push(worker.url());
  });
  await openQaImporter(page);
  await chooseFixtureBatch(page, fixtures.slice(0, 1));
  await expect(page.locator("#face-e5-qa-status")).toContainText("1 photo");
  await page.locator("#face-e5-qa-start").click();

  const consent = page.getByRole("dialog", { name: "Autoriser cette indexation ?" });
  await expect(consent).toBeVisible();
  await expect(consent).toContainText(/aucune photo ni aucun résultat n'est écrit dans un stockage persistant/i);
  await consent.getByRole("button", { name: "Refuser", exact: true }).click();
  await expect(page.locator("#face-task-panel")).toContainText("Indexation refusée");
  await expect(page.locator("#face-e5-qa-status")).toContainText("aucune photo n'a été lue");

  expect(modelRequests).toEqual([]);
  expect(faceWorkers).toEqual([]);
  expectNoExternalOrInference(network);
  expect(await page.evaluate(key => localStorage.getItem(key), faceConsentKey)).toBeNull();
});

test("le sélecteur QA générique conserve le filtre JPEG/PNG avant consentement", async ({ page }) => {
  const network = restrictNetworkToApp(page);
  const faceWorkers = [];
  page.on("worker", worker => {
    if (worker.url().includes("face-onnx-analysis.worker.js")) faceWorkers.push(worker.url());
  });
  await openQaImporter(page);
  const input = page.locator("#face-e5-qa-input");
  await expect(input).toHaveAttribute("accept", "*/*");
  await input.setInputFiles({
    name: "synthetic-note.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("synthetic QA selector test")
  });
  await expect(page.locator("#face-e5-qa-status")).toContainText("0 photo(s) synthétique(s) sélectionnée(s)");
  await expect(page.locator("#face-e5-qa-status")).toContainText("1 fichier(s) ignoré(s)");
  await expect(page.locator("#face-e5-qa-start")).toBeHidden();
  expect(faceWorkers).toEqual([]);
  expectNoExternalOrInference(network);
});

test("les 50 fixtures traversent le pipeline ONNX intégré et la tâche survit à la navigation", async ({ page }) => {
  test.setTimeout(180_000);
  const fixtures = await loadVerifiedFixtures("v2");
  const network = restrictNetworkToApp(page);
  const modelRequests = [];
  const faceWorkers = [];
  page.on("request", request => {
    if (request.url().includes("/tests/fixtures/face-models/")) modelRequests.push(request.url());
  });
  page.on("worker", worker => {
    if (worker.url().includes("face-onnx-analysis.worker.js")) faceWorkers.push(worker.url());
  });
  await observeRealFaceWorker(page, { holdFirstResult: true });
  await openQaImporter(page);
  const storageBefore = await storageSnapshot(page);
  await chooseFixtureBatch(page, fixtures.slice(0, 25));
  await expect(page.locator("#face-e5-qa-status")).toContainText("25 photo(s)");
  await chooseFixtureBatch(page, fixtures.slice(25));
  await expect(page.locator("#face-e5-qa-status")).toContainText("50 photo(s)");
  await page.locator("#face-e5-qa-start").click();

  const consent = page.getByRole("dialog", { name: "Autoriser cette indexation ?" });
  await consent.getByRole("checkbox").check();
  await consent.getByRole("button", { name: "Autoriser pour cette tâche" }).click();
  await expect.poll(
    () => page.evaluate(() => window.__faceE5Stats.heldFirstResult),
    { timeout: 60_000 }
  ).toBe(true);
  expect(await page.evaluate(() => window.__faceE5Stats.analyses)).toHaveLength(1);
  expect(await page.evaluate(() => window.__faceE5Stats.analyses[0].profileCount)).toBe(0);

  await page.locator('[data-nav="recherche"]').first().click();
  await expect(page.locator("#view-recherche")).toBeVisible();
  const panel = page.locator("#face-task-panel");
  await expect(panel).toBeVisible();
  expect(await page.evaluate(() => window.__faceE5ReleaseFirstResult())).toBe(true);
  await expect(panel).toHaveAttribute("data-state", "completed", { timeout: 150_000 });
  await expect(panel).toContainText("50 sur 50 photo(s) analysée(s)", { timeout: 150_000 });
  await expect(page.locator("#face-e5-qa-status")).toContainText(
    "Tâche terminée : 50 photo(s) parcourue(s)",
    { timeout: 150_000 }
  );

  const stats = await page.evaluate(() => window.__faceE5Stats);
  const qaMetrics = await page.evaluate(() => window.__FACE_E5_QA_LAST_METRICS__);
  expect(qaMetrics.imageCount).toBe(50);
  expect(Number.isFinite(qaMetrics.analyzerReadyMs)).toBe(true);
  expect(Number.isFinite(qaMetrics.firstResultMs)).toBe(true);
  expect(Number.isFinite(qaMetrics.batchMs)).toBe(true);
  expect(qaMetrics.initialization.modelLoads).toHaveLength(2);
  expect(qaMetrics.initialization.modelLoads.every(model =>
    Number.isFinite(model.durationMs) && model.durationMs >= 0)).toBe(true);
  expect(Number.isFinite(qaMetrics.initialization.modelLoadWallMs)).toBe(true);
  expect(Number.isFinite(qaMetrics.initialization.workerInitializationWallMs)).toBe(true);
  expect(Number.isFinite(qaMetrics.initialization.workerSessions.yunetSessionCreateMs)).toBe(true);
  expect(Number.isFinite(qaMetrics.initialization.workerSessions.sfaceSessionCreateMs)).toBe(true);
  expect(Number.isFinite(qaMetrics.initialization.workerStartupAndTransferResidualMs)).toBe(true);
  expect(qaMetrics.initialization.ortRuntimeInitialization).toContain("Inclus dans la première");
  expect(qaMetrics.batch.imageCount).toBe(50);
  expect(qaMetrics.batch.perImage).toHaveLength(50);
  expect(Number.isFinite(qaMetrics.batch.meanPerImageMs)).toBe(true);
  expect(Number.isFinite(qaMetrics.batch.medianPerImageMs)).toBe(true);
  expect(qaMetrics.batch.perImage.every(image => [
    image.fileReadMs,
    image.decodeMs,
    image.imageDecodeMs,
    image.canvasDrawMs,
    image.pixelReadbackMs,
    image.decoderOtherMs,
    image.yunetMs,
    image.sfaceMs,
    image.workerOtherMs,
    image.workerTransferMs,
    image.progressUiMs,
    image.endToEndMs
  ].every(Number.isFinite))).toBe(true);
  expect(qaMetrics.batch.stages.every(stage =>
    Number.isFinite(stage.totalMs) && Number.isFinite(stage.percentOfBatch))).toBe(true);
  expect(qaMetrics.batch.timingResidualAnomaly).toBe(false);
  expectMetricsContainOnlySafeKeys(qaMetrics);
  expect(qaMetrics.frameIntervalCount).toBeGreaterThan(0);
  expect(Number.isFinite(qaMetrics.frameIntervalP95Ms)).toBe(true);
  expect(Number.isFinite(qaMetrics.frameIntervalMaxMs)).toBe(true);
  expect(qaMetrics.frameInterruptionsOver500Ms).toBeGreaterThanOrEqual(0);
  expect(stats.workersCreated).toBe(1);
  expect(stats.analysisStarted).toBe(50);
  expect(stats.analyses).toHaveLength(50);
  expect(stats.analyses.every(analysis => analysis.profileCount === 0)).toBe(true);
  expect(stats.results).toBe(50);
  expect(stats.facesDetected).toBeGreaterThan(0);
  expect(stats.profileAssignments).toBe(0);
  expect(stats.matchStatuses.every(status => status === "unknown")).toBe(true);
  expect(stats.matchReasons.every(reason => reason === "no-enrolled-profiles")).toBe(true);
  expect(stats.closeRequested).toBe(true);
  expect(stats.terminated).toBe(true);
  expect(faceWorkers).toHaveLength(1);
  expect(new Set(modelRequests.map(url => new URL(url).pathname))).toEqual(new Set([
    "/tests/fixtures/face-models/face_detection_yunet_2023mar.onnx",
    "/tests/fixtures/face-models/face_recognition_sface_2021dec.onnx"
  ]));
  expect(await page.locator("#face-review-panel").evaluate(element => element.hidden)).toBe(true);
  expect(await storageSnapshot(page)).toEqual(storageBefore);
  expectNoExternalOrInference(network);
  expect(await page.evaluate(key => localStorage.getItem(key), faceConsentKey)).toBeNull();
  expect(await page.evaluate(() => Object.keys(localStorage).filter(key => /face|biometric/i.test(key))))
    .toEqual([]);
});

test("une fixture faciale synthétique exécute SFace sans rapprochement ni association", async ({ page }) => {
  const network = restrictNetworkToApp(page);
  const modelRequests = [];
  const faceWorkers = [];
  page.on("request", request => {
    if (request.url().includes("/tests/fixtures/face-models/")) modelRequests.push(request.url());
  });
  page.on("worker", worker => {
    if (worker.url().includes("face-onnx-analysis.worker.js")) faceWorkers.push(worker.url());
  });
  await observeRealFaceWorker(page);
  await openQaImporter(page);
  const storageBefore = await storageSnapshot(page);
  await chooseFixtureBatch(page, [await createSyntheticFacePng(page)]);
  await page.locator("#face-e5-qa-start").click();

  const consent = page.getByRole("dialog", { name: "Autoriser cette indexation ?" });
  await consent.getByRole("checkbox").check();
  await consent.getByRole("button", { name: "Autoriser pour cette tâche" }).click();
  const panel = page.locator("#face-task-panel");
  await expect(panel).toHaveAttribute("data-state", "completed", { timeout: 60_000 });

  const stats = await page.evaluate(() => window.__faceE5Stats);
  expect(stats.workersCreated).toBe(1);
  expect(stats.analysisStarted).toBe(1);
  expect(stats.results).toBe(1);
  expect(stats.facesDetected).toBeGreaterThan(0);
  expect(stats.analyses).toEqual([{ itemId: expect.any(String), profileCount: 0 }]);
  expect(stats.profileAssignments).toBe(0);
  expect(stats.matchStatuses).toEqual(Array(stats.facesDetected).fill("unknown"));
  expect(stats.matchReasons).toEqual(Array(stats.facesDetected).fill("no-enrolled-profiles"));
  expect(stats.closeRequested).toBe(true);
  expect(stats.terminated).toBe(true);
  expect(faceWorkers).toHaveLength(1);
  expect(modelRequests).toHaveLength(2);
  expect(await page.locator("#face-review-panel").evaluate(element => element.hidden)).toBe(true);
  expect(await storageSnapshot(page)).toEqual(storageBefore);
  expect(await page.evaluate(key => localStorage.getItem(key), faceConsentKey)).toBeNull();
  expectNoExternalOrInference(network);
});

test("une tâche ONNX réelle est annulable après navigation et ferme le worker", async ({ page }) => {
  test.setTimeout(120_000);
  const fixtures = await loadVerifiedFixtures();
  const network = restrictNetworkToApp(page);
  const modelRequests = [];
  const faceWorkers = [];
  page.on("request", request => {
    if (request.url().includes("/tests/fixtures/face-models/")) modelRequests.push(request.url());
  });
  page.on("worker", worker => {
    if (worker.url().includes("face-onnx-analysis.worker.js")) faceWorkers.push(worker.url());
  });
  await observeRealFaceWorker(page, { holdFirstResult: true });
  await openQaImporter(page);
  const storageBefore = await storageSnapshot(page);
  await chooseFixtureBatch(page, fixtures.slice(0, 25));
  await chooseFixtureBatch(page, fixtures.slice(25));
  await page.locator("#face-e5-qa-start").click();

  const consent = page.getByRole("dialog", { name: "Autoriser cette indexation ?" });
  await consent.getByRole("checkbox").check();
  await consent.getByRole("button", { name: "Autoriser pour cette tâche" }).click();
  await expect.poll(
    () => page.evaluate(() => window.__faceE5Stats.heldFirstResult),
    { timeout: 60_000 }
  ).toBe(true);

  await page.locator('[data-nav="recherche"]').first().click();
  const panel = page.locator("#face-task-panel");
  await expect(page.locator("#view-recherche")).toBeVisible();
  await expect(panel).toBeVisible();
  const cancel = panel.getByRole("button", { name: "Annuler l'analyse" });
  await expect(cancel).toBeEnabled();
  await cancel.click();
  await expect(panel).toContainText("Annulation demandée");
  expect(await page.evaluate(() => window.__faceE5ReleaseFirstResult())).toBe(true);
  await expect(panel).toHaveAttribute("data-state", "cancelled", { timeout: 15_000 });
  await expect(page.locator("#face-e5-qa-status")).toContainText("Tâche annulée");

  const stats = await page.evaluate(() => window.__faceE5Stats);
  expect(stats.workersCreated).toBe(1);
  expect(stats.analysisStarted).toBe(1);
  expect(stats.analyses).toHaveLength(1);
  expect(stats.analyses[0].profileCount).toBe(0);
  expect(stats.closeRequested).toBe(true);
  expect(stats.terminated).toBe(true);
  expect(faceWorkers).toHaveLength(1);
  expect(modelRequests).toHaveLength(2);
  expect(await storageSnapshot(page)).toEqual(storageBefore);
  expectNoExternalOrInference(network);
});
