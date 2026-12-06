import { createYuNetSFaceAnalyzer } from "/face-onnx-analysis.js";
import { loadVerifiedFaceModels } from "/face-model-manifest.js";
import { runFaceAnalysisTask } from "/face-analysis-task.js";
import { createBoundedImageDecoder } from "/face-image-decoder.js";
import { createSyntheticFaceImage, duplicateSyntheticImageHorizontally } from "/tests/fixtures/synthetic-face-image.js";

// Banc d'essai isolé : scénarios S0 à S2, données synthétiques uniquement. Aucun résultat ne contient
// d'image, de vecteur ou d'identifiant de personne ; seules des durées, tailles et compteurs sortent.

const params = new URLSearchParams(location.search);
const scenario = params.get("scenario") ?? "S2";
const runs = Number(params.get("runs") ?? (scenario === "S1" ? 5 : 3));
const idleSeconds = Number(params.get("idleSeconds") ?? 15);
const statusNode = document.querySelector("#status");

// Simulation du pont natif pour les essais sur poste : jamais utilisée sur l'appareil.
const bridge = window.FaceBench ?? {
  simulated: true,
  deviceInfo: () => JSON.stringify({ simulated: true }),
  nativeMemory: () => JSON.stringify({}),
  stability: () => JSON.stringify({ externalRequestCount: 0 }),
  log: message => console.info(message),
  saveResult: (name, json) => { (window.__benchResults ??= {})[name] = JSON.parse(json); }
};

const round = value => Math.round(value * 10) / 10;
const mark = name => bridge.log(`PHASE ${scenario} ${name} t=${Date.now()}`);
const show = text => { statusNode.textContent = text; };
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function jsHeapMb() {
  const memory = performance.memory;
  return memory && Number.isFinite(memory.usedJSHeapSize) ? round(memory.usedJSHeapSize / 1048576) : null;
}

function nativeMemory() {
  try {
    return JSON.parse(bridge.nativeMemory());
  } catch {
    return {};
  }
}

function percentile(sorted, ratio) {
  return sorted.length ? sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * ratio) - 1)] : null;
}

function startFrameProbe() {
  const intervals = [];
  let previous = null;
  let active = true;
  let handle;
  const step = timestamp => {
    if (previous !== null) intervals.push(timestamp - previous);
    previous = timestamp;
    if (active) handle = requestAnimationFrame(step);
  };
  handle = requestAnimationFrame(step);
  return () => {
    active = false;
    cancelAnimationFrame(handle);
    const sorted = [...intervals].sort((left, right) => left - right);
    return {
      frameCount: sorted.length,
      frameIntervalP95Ms: sorted.length ? round(percentile(sorted, 0.95)) : null,
      frameIntervalMaxMs: sorted.length ? round(sorted[sorted.length - 1]) : null
    };
  };
}

function createNoiseImage(seed) {
  const width = 160;
  const height = 160;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * 4;
      data[offset] = (x * 17 + y * 3 + seed) % 256;
      data[offset + 1] = (x * 5 + y * 11 + seed * 3) % 256;
      data[offset + 2] = (x * 7 + y * 13 + seed * 5) % 256;
      data[offset + 3] = 255;
    }
  }
  return { width, height, data };
}

const fetchModel = file => fetch(`/tests/fixtures/face-models/${file}`).then(response => {
  if (!response.ok) throw new Error(`Chargement du modèle impossible (${response.status}).`);
  return response.arrayBuffer();
});

function createAnalyzer(models) {
  return createYuNetSFaceAnalyzer({
    ...models,
    detectorThreshold: 0.3,
    nmsThreshold: 0.3,
    matchingThresholds: { minimumSimilarity: 0.99, minimumMargin: 0.05 }
  });
}

async function loadModels() {
  const startedAt = performance.now();
  let fetchMs = 0;
  const timedFetch = async file => {
    const fetchStartedAt = performance.now();
    const buffer = await fetchModel(file);
    fetchMs += performance.now() - fetchStartedAt;
    return buffer;
  };
  const models = await loadVerifiedFaceModels({ fetchModel: timedFetch });
  const totalMs = performance.now() - startedAt;
  // Le chargeur vérifie la taille et le SHA-256 après chaque lecture : verify = total - lecture.
  return {
    models,
    modelFetchAndVerifyMs: round(totalMs),
    modelFetchMs: round(fetchMs),
    modelVerifyMs: round(totalMs - fetchMs)
  };
}

function environment() {
  let device = {};
  try {
    device = JSON.parse(bridge.deviceInfo());
  } catch {
    device = {};
  }
  return {
    device,
    userAgent: navigator.userAgent,
    hardwareConcurrency: navigator.hardwareConcurrency ?? null,
    deviceMemoryGb: navigator.deviceMemory ?? null,
    crossOriginIsolated: self.crossOriginIsolated === true,
    sharedArrayBuffer: typeof SharedArrayBuffer !== "undefined",
    screen: { width: screen.width, height: screen.height, devicePixelRatio: devicePixelRatio },
    simulatedBridge: bridge.simulated === true
  };
}

async function runS0() {
  const samples = [];
  mark("idle-start");
  for (let second = 0; second < idleSeconds; second += 1) {
    samples.push({ second, jsHeapMb: jsHeapMb(), ...nativeMemory() });
    await sleep(1000);
  }
  mark("idle-end");
  return { idleSeconds, samples };
}

async function runS1() {
  const results = [];
  for (let run = 1; run <= runs; run += 1) {
    mark(`run-${run}-start`);
    const heapBefore = jsHeapMb();
    const { models, modelFetchAndVerifyMs, modelFetchMs, modelVerifyMs } = await loadModels();
    const initStartedAt = performance.now();
    const analyzer = createAnalyzer(models);
    await analyzer.ready;
    const workerInitializationMs = round(performance.now() - initStartedAt);
    const afterInit = { jsHeapMb: jsHeapMb(), ...nativeMemory() };
    const closeStartedAt = performance.now();
    await analyzer.close();
    results.push({
      run,
      coldInProcess: run === 1,
      modelFetchAndVerifyMs,
      modelFetchMs,
      modelVerifyMs,
      workerInitializationMs,
      closeMs: round(performance.now() - closeStartedAt),
      jsHeapBeforeMb: heapBefore,
      afterInit,
      afterClose: { jsHeapMb: jsHeapMb(), ...nativeMemory() }
    });
    mark(`run-${run}-end`);
    await sleep(1000);
  }
  return { runs: results };
}

async function runBatch(analyzer, batchSize, signal, onResult) {
  async function* items() {
    for (let index = 0; index < batchSize; index += 1) {
      const image = index === 0
        ? duplicateSyntheticImageHorizontally(createSyntheticFaceImage())
        : createNoiseImage(index);
      yield { id: index === 0 ? "synthetic-positive-pair" : `synthetic-${index + 1}`, image, profiles: [] };
    }
  }
  return runFaceAnalysisTask({
    items: items(),
    totalItems: batchSize,
    analyzeItem: analyzer.analyzeItem,
    signal,
    onResult
  });
}

async function runS2() {
  const results = [];
  for (let run = 1; run <= runs; run += 1) {
    mark(`run-${run}-start`);
    const { models, modelFetchAndVerifyMs, modelFetchMs, modelVerifyMs } = await loadModels();
    const initStartedAt = performance.now();
    const analyzer = createAnalyzer(models);
    await analyzer.ready;
    const readyAt = performance.now();
    const afterInit = { jsHeapMb: jsHeapMb(), ...nativeMemory() };

    const resultTimes = [];
    let detectionCount = 0;
    const stopFrames = startFrameProbe();
    const heapBefore = jsHeapMb();
    mark(`run-${run}-batch-start`);
    const batchStartedAt = performance.now();
    await runBatch(analyzer, 50, new AbortController().signal, ({ result }) => {
      resultTimes.push(performance.now());
      detectionCount += result.faces.length;
    });
    const batchMs = performance.now() - batchStartedAt;
    mark(`run-${run}-batch-end`);
    const frames = stopFrames();
    const afterBatch = { jsHeapMb: jsHeapMb(), ...nativeMemory() };

    const closeStartedAt = performance.now();
    await analyzer.close();
    results.push({
      run,
      modelFetchAndVerifyMs,
      modelFetchMs,
      modelVerifyMs,
      workerInitializationMs: round(readyAt - initStartedAt),
      batchMs: round(batchMs),
      firstResultMs: round(resultTimes[0] - readyAt),
      averageMsPerImage: round(batchMs / 50),
      resultCount: resultTimes.length,
      detectionCount,
      ...frames,
      jsHeapBeforeBatchMb: heapBefore,
      afterInit,
      afterBatch,
      closeMs: round(performance.now() - closeStartedAt),
      afterClose: { jsHeapMb: jsHeapMb(), ...nativeMemory() }
    });
    mark(`run-${run}-end`);
    await sleep(1000);
  }

  // Annulation après le premier résultat : la tâche s'arrête et aucun élément suivant n'est généré.
  mark("cancel-start");
  const { models } = await loadModels();
  const analyzer = createAnalyzer(models);
  await analyzer.ready;
  const controller = new AbortController();
  let generated = 0;
  let abortedAt = null;
  let rejectedAt = null;
  let errorName = null;
  async function* cancellableItems() {
    for (let index = 0; index < 50; index += 1) {
      generated += 1;
      yield { id: `cancel-${index + 1}`, image: createNoiseImage(index), profiles: [] };
    }
  }
  try {
    await runFaceAnalysisTask({
      items: cancellableItems(),
      totalItems: 50,
      analyzeItem: analyzer.analyzeItem,
      signal: controller.signal,
      onResult() {
        if (abortedAt === null) {
          abortedAt = performance.now();
          controller.abort();
        }
      }
    });
  } catch (error) {
    rejectedAt = performance.now();
    errorName = error.name;
  }
  const cancellation = {
    errorName,
    generatedItems: generated,
    abortToRejectionMs: abortedAt !== null && rejectedAt !== null ? round(rejectedAt - abortedAt) : null
  };
  mark("cancel-end");
  return { runs: results, cancellation };
}

async function runS3() {
  const manifest = await (await fetch("/bench-android/web/generated/s3-manifest.json")).json();
  const holdMs = Number(params.get("holdMs") ?? 2500);
  const { models } = await loadModels();
  const analyzer = createAnalyzer(models);
  await analyzer.ready;
  const decode = createBoundedImageDecoder();
  const signal = new AbortController().signal;
  const sizes = [];

  mark("baseline-start");
  await sleep(holdMs);
  mark("baseline-end");
  for (const entry of manifest) {
    const label = entry.file.replace(/^s3-|\.png$/g, "");
    mark(`size-${label}-start`);
    const fetchStartedAt = performance.now();
    const blob = await (await fetch(`/bench-android/web/generated/${entry.file}`)).blob();
    const fetchMs = round(performance.now() - fetchStartedAt);

    const record = { label, declaredWidth: entry.width, declaredHeight: entry.height, megapixels: entry.megapixels, fileBytes: blob.size, fetchMs };
    const decodeStartedAt = performance.now();
    let image = null;
    try {
      image = await decode(blob, { signal });
      record.decodeMs = round(performance.now() - decodeStartedAt);
      record.decodedWidth = image.width;
      record.decodedHeight = image.height;
      record.decodedBytes = image.data.byteLength;
    } catch (error) {
      record.decodeMs = round(performance.now() - decodeStartedAt);
      record.decodeError = error.code ?? error.name;
    }
    record.afterDecode = { jsHeapMb: jsHeapMb(), ...nativeMemory() };
    mark(`size-${label}-decoded`);
    await sleep(holdMs);

    if (image) {
      const analysisStartedAt = performance.now();
      try {
        const analysis = await analyzer.analyzeItem({ id: `s3-${label}`, image, profiles: [] }, { signal });
        record.analysisMs = round(performance.now() - analysisStartedAt);
        record.faceCount = analysis.faces.length;
      } catch (error) {
        record.analysisMs = round(performance.now() - analysisStartedAt);
        record.analysisError = error.name;
      }
    }
    record.afterAnalysis = { jsHeapMb: jsHeapMb(), ...nativeMemory() };
    sizes.push(record);
    mark(`size-${label}-end`);
    await sleep(holdMs);
  }

  mark("close-start");
  await analyzer.close();
  mark("after-close");
  await sleep(holdMs * 2);
  mark("final-hold-end");
  return { holdMs, sizes };
}

// Charge soutenue : lots de 50 images en boucle pendant `minutes`, pour observer chaleur, limitation thermique et dérive.
async function runS7() {
  const minutes = Number(params.get("minutes") ?? 10);
  const { models } = await loadModels();
  const analyzer = createAnalyzer(models);
  await analyzer.ready;
  const batches = [];
  const deadline = performance.now() + minutes * 60000;
  const signal = new AbortController().signal;
  mark("loop-start");
  for (let batch = 1; performance.now() < deadline; batch += 1) {
    mark(`batch-${batch}-start`);
    const startedAt = performance.now();
    await runBatch(analyzer, 50, signal, () => {});
    const batchMs = performance.now() - startedAt;
    batches.push({ batch, batchMs: round(batchMs), msPerImage: round(batchMs / 50), jsHeapMb: jsHeapMb(), ...nativeMemory() });
    mark(`batch-${batch}-end`);
  }
  mark("loop-end");
  await analyzer.close();
  mark("after-close");
  await sleep(3000);
  return { minutes, batches };
}

async function main() {
  show(`Scénario ${scenario}…`);
  mark("start");
  const startedAt = new Date().toISOString();
  let body;
  let error = null;
  try {
    body = scenario === "S0" ? await runS0() : scenario === "S1" ? await runS1() : scenario === "S3" ? await runS3() : scenario === "S7" ? await runS7() : await runS2();
  } catch (caught) {
    error = { name: caught?.name ?? "Error", message: String(caught?.message ?? caught) };
  }
  const report = {
    scenario,
    startedAt,
    finishedAt: new Date().toISOString(),
    environment: environment(),
    stability: JSON.parse(bridge.stability()),
    error,
    ...body
  };
  bridge.saveResult(scenario, JSON.stringify(report));
  mark("done");
  show(`Scénario ${scenario} terminé${error ? " avec erreur" : ""}.`);
  document.title = "BENCH_DONE";
}

main();
