import { App } from "@capacitor/app";
import { getAll, put, remove } from "./db.js";

const MODEL_ID = "onnx-community/siglip2-base-patch16-224-ONNX";
const MODEL_REVISION = "dedd1e35000301332db9d8d769b3c0f9d5af72ad";
const FIXTURE_BASE = `${import.meta.env.BASE_URL}siglip2-poc/corpus/`;
const PILOT_ID_PREFIX = "siglip2-pilot:";
const ANDROID_TEST_BUILD = import.meta.env.VITE_SIGLIP2_ANDROID_TEST === "1";
const POSITIVE_FIXTURES = Object.freeze([
  { id: "dog", category: "dog", title: "Chien dans un pré", file: "dog.svg" },
  { id: "cat", category: "cat", title: "Chat sur un canapé", file: "cat.svg" },
  { id: "beach", category: "beach", title: "Plage en bord de mer", file: "beach.svg" },
  { id: "mountain", category: "mountain", title: "Montagne enneigée", file: "mountain.svg" },
  { id: "birthday", category: "birthday", title: "Décoration d’anniversaire", file: "birthday.svg" },
  { id: "cake", category: "cake", title: "Gâteau décoré", file: "cake.svg" },
  { id: "car", category: "car", title: "Voiture rouge", file: "car.svg" }
]);
const FIXTURES = Object.freeze([
  ...POSITIVE_FIXTURES.flatMap(fixture => [
    { ...fixture, negative: false, variant: false },
    { ...fixture, id: `${fixture.id}-variant`, title: `${fixture.title} (variante)`, negative: false, variant: true }
  ]),
  { id: "horse", category: null, title: "Cheval dans un pré", file: "horse.svg", negative: true, variant: false },
  { id: "sailboat", category: null, title: "Voilier en mer", file: "sailboat.svg", negative: true, variant: false },
  { id: "woodland", category: null, title: "Collines boisées", file: "woodland.svg", negative: true, variant: false },
  { id: "bus", category: null, title: "Autobus jaune", file: "bus.svg", negative: true, variant: false },
  { id: "pie", category: null, title: "Tarte aux fruits", file: "pie.svg", negative: true, variant: false }
]);
const QUERIES = Object.freeze([
  { category: "dog", text: "chien" },
  { category: "dog", text: "un chien dans l’herbe" },
  { category: "cat", text: "chat" },
  { category: "cat", text: "un chat dans une maison" },
  { category: "beach", text: "plage" },
  { category: "beach", text: "du sable au bord de la mer" },
  { category: "mountain", text: "montagne" },
  { category: "mountain", text: "un paysage de montagne enneigée" },
  { category: "birthday", text: "anniversaire" },
  { category: "birthday", text: "une fête avec des décorations d’anniversaire" },
  { category: "cake", text: "gâteau" },
  { category: "cake", text: "un gâteau décoré" },
  { category: "car", text: "voiture" },
  { category: "car", text: "une voiture rouge" }
]);

const startButton = document.querySelector("#start");
const status = document.querySelector("#status");
const metrics = document.querySelector("#metrics");
const results = document.querySelector("#results");
if (![startButton, status, metrics, results].every(Boolean)) {
  throw new Error("Interface du pilote SigLIP 2 incomplète.");
}

let worker = null;
let nextRequestId = 0;
const pendingRequests = new Map();
let peakHeapBytes = null;

function updateStatus(message) {
  status.textContent = message;
}

function formatSeconds(milliseconds) {
  return `${(milliseconds / 1000).toFixed(2)} s`;
}

function sampleHeap() {
  const used = performance.memory?.usedJSHeapSize;
  if (Number.isFinite(used)) peakHeapBytes = Math.max(peakHeapBytes ?? 0, used);
}

function createWorker() {
  worker = new Worker(new URL("./siglip2-pilot-worker.js", import.meta.url), { type: "module" });
  worker.addEventListener("message", event => {
    const message = event.data;
    if (message.type === "progress") {
      updateStatus(message.label);
      return;
    }
    if (message.type === "ready") {
      readyRequest?.resolve(message);
      readyRequest = null;
      return;
    }
    const pending = pendingRequests.get(message.requestId);
    if (!pending) {
      if (message.type === "error" && readyRequest) {
        readyRequest.reject(new Error(message.message));
        readyRequest = null;
      }
      return;
    }
    pendingRequests.delete(message.requestId);
    if (message.type === "error") pending.reject(new Error(message.message));
    else pending.resolve(message);
  });
  worker.addEventListener("error", event => rejectPending(new Error(event.message)));
}

let readyRequest = null;

function rejectPending(error) {
  for (const pending of pendingRequests.values()) pending.reject(error);
  pendingRequests.clear();
  readyRequest?.reject(error);
  readyRequest = null;
}

function requestWorker(type, payload = {}) {
  if (!worker) throw new Error("Le worker SigLIP 2 n’est pas disponible.");
  const requestId = `siglip2-${++nextRequestId}`;
  const promise = new Promise((resolve, reject) => pendingRequests.set(requestId, { resolve, reject }));
  worker.postMessage({ type, requestId, ...payload });
  return promise;
}

function loadWorker() {
  if (!worker) createWorker();
  readyRequest = {};
  readyRequest.promise = new Promise((resolve, reject) => {
    readyRequest.resolve = resolve;
    readyRequest.reject = reject;
  });
  worker.postMessage({ type: "load" });
  return readyRequest.promise;
}

async function prepareFixture(fixture) {
  const response = await fetch(`${FIXTURE_BASE}${fixture.file}`, { cache: "no-store" });
  if (!response.ok) throw new Error(`Fixture locale indisponible (${response.status}) : ${fixture.file}`);
  const sourceBlob = await response.blob();
  const objectUrl = URL.createObjectURL(sourceBlob);
  try {
    const image = new Image();
    image.src = objectUrl;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("Canvas local indisponible pour préparer une variante synthétique.");
    if (fixture.variant) {
      context.filter = "saturate(0.72) brightness(0.96)";
      context.translate(canvas.width, 0);
      context.scale(-1, 1);
    }
    context.drawImage(image, 0, 0);
    return await new Promise((resolve, reject) => canvas.toBlob(blob => blob
      ? resolve(blob)
      : reject(new Error("Conversion PNG locale impossible pour une variante.")), "image/png"));
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function sha256(blob) {
  if (!globalThis.crypto?.subtle?.digest) {
    throw new Error("Le calcul SHA-256 est indisponible dans ce contexte.");
  }
  const digest = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
  return `sha256:${Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("")}`;
}

async function clearPilotEmbeddings() {
  const records = await getAll("visual_embeddings");
  await Promise.all(records
    .filter(record => typeof record?.id === "string" && record.id.startsWith(PILOT_ID_PREFIX))
    .map(record => remove("visual_embeddings", record.id)));
}

function cosine(left, right) {
  if (!Array.isArray(left) || left.length === 0 || left.length !== right.length) {
    throw new Error("Dimensions d’embeddings SigLIP 2 incompatibles.");
  }
  let dot = 0;
  let leftNorm = 0;
  let rightNorm = 0;
  for (let index = 0; index < left.length; index += 1) {
    dot += left[index] * right[index];
    leftNorm += left[index] * left[index];
    rightNorm += right[index] * right[index];
  }
  if (leftNorm === 0 || rightNorm === 0) throw new Error("Embedding SigLIP 2 nul.");
  return dot / Math.sqrt(leftNorm * rightNorm);
}

function rankPhotos(queryVector, embeddings) {
  return embeddings.map(record => ({
    id: record.fixtureId,
    title: record.title,
    category: record.category,
    negative: record.negative,
    similarity: cosine(queryVector, record.vector)
  })).sort((left, right) => right.similarity - left.similarity);
}

function renderPrimaryResult(query, ranked) {
  const startedAt = performance.now();
  results.replaceChildren();
  const item = document.createElement("li");
  const title = document.createElement("h2");
  title.textContent = `Recherche « ${query} » — classement indicatif`;
  item.append(title);
  for (const [index, result] of ranked.slice(0, 3).entries()) {
    const line = document.createElement("p");
    line.textContent = `${index + 1}. ${result.title} · similarité ${result.similarity.toFixed(4)}`;
    item.append(line);
  }
  results.append(item);
  return performance.now() - startedAt;
}

function evaluateQueries(queryVectors, embeddings) {
  const rows = QUERIES.map((query, index) => {
    const ranked = rankPhotos(queryVectors[index], embeddings);
    const top3 = ranked.slice(0, 3);
    const relevantInTop3 = top3.filter(photo => photo.category === query.category).length;
    const relevantTotal = embeddings.filter(photo => photo.category === query.category).length;
    if (relevantTotal === 0) throw new Error(`Aucune image positive pour le concept ${query.category}.`);
    return { ...query, ranked, relevantInTop3, relevantTotal };
  });
  const recallAt3 = rows.reduce((sum, row) => sum + row.relevantInTop3 / row.relevantTotal, 0) / rows.length;
  const precisionAt3 = rows.reduce((sum, row) => sum + row.relevantInTop3, 0) / (rows.length * 3);
  return { rows, recallAt3, precisionAt3 };
}

function renderEvaluation(evaluation) {
  const list = document.createDocumentFragment();
  for (const row of evaluation.rows) {
    const item = document.createElement("li");
    const heading = document.createElement("h2");
    heading.textContent = `${row.text} — ${row.relevantInTop3}/${row.relevantTotal} images pertinentes dans le top 3`;
    const top = document.createElement("p");
    top.textContent = row.ranked.slice(0, 3).map((photo, index) =>
      `${index + 1}. ${photo.title} (${photo.similarity.toFixed(4)})`).join(" · ");
    item.append(heading, top);
    list.append(item);
  }
  results.replaceChildren(list);
}

function summaryText(summary) {
  return [
    `Modèle : ${summary.modelId}, révision ${summary.revision}.`,
    `Indexation : ${summary.indexed}/${summary.fixtures} vecteurs persistés ; chargement à froid ${formatSeconds(summary.modelReadyMs)} ; premier vecteur stocké ${formatSeconds(summary.firstIndexedPhotoMs)} après le lancement ; total ${formatSeconds(summary.indexingTotalMs)} ; moyenne ${formatSeconds(summary.indexingAverageMs)}/photo ; moyenne chaude ${formatSeconds(summary.indexingWarmAverageMs)}/photo.`,
    `Recherche : encodage d’une requête ${formatSeconds(summary.singleQueryEncodingMs)} ; classement ${formatSeconds(summary.singleQueryRankingMs)} ; affichage ${formatSeconds(summary.displayMs)} ; premier résultat complet après lancement à froid ${formatSeconds(summary.firstSearchResultMs)}.`,
    `Évaluation ${summary.queryCount} formulations : Recall@3 ${(summary.recallAt3 * 100).toFixed(1)} % ; Precision@3 ${(summary.precisionAt3 * 100).toFixed(1)} %.`,
    `Persistance relue depuis IndexedDB : ${summary.persistenceVerified ? "oui" : "non"} ; répétitions stables : ${summary.repeatStable ? "oui" : "non"} ; mémoire JS max observée : ${summary.peakHeapBytes === null ? "indisponible" : `${(summary.peakHeapBytes / 1024 / 1024).toFixed(1)} MiB`} ; erreurs : ${summary.errors}.`
  ].join(" ");
}

async function runPilot() {
  startButton.disabled = true;
  results.replaceChildren();
  metrics.textContent = "";
  peakHeapBytes = null;
  const sampleInterval = window.setInterval(sampleHeap, 500);
  let errors = 0;

  try {
    await clearPilotEmbeddings();
    const startedAt = performance.now();
    const modelReady = await loadWorker();
    const modelReadyMs = modelReady.elapsedMs;
    const perPhotoMs = [];
    let firstIndexedPhotoMs = null;
    updateStatus("Modèle prêt localement ; indexation des images synthétiques…");

    for (const fixture of FIXTURES) {
      const photoStartedAt = performance.now();
      const imageBlob = await prepareFixture(fixture);
      const photoHash = await sha256(imageBlob);
      const embedding = await requestWorker("embed-image", { imageBlob });
      await put("visual_embeddings", {
        id: `${PILOT_ID_PREFIX}${fixture.id}`,
        photoRef: `synthetic-corpus/${fixture.id}`,
        sourceAsset: fixture.file,
        fixtureId: fixture.id,
        variant: fixture.variant,
        photoHash,
        modelVersion: `${MODEL_ID}@${MODEL_REVISION}`,
        vector: embedding.vector,
        category: fixture.category,
        negative: fixture.negative,
        title: fixture.title
      });
      const elapsedMs = performance.now() - photoStartedAt;
      perPhotoMs.push(elapsedMs);
      if (firstIndexedPhotoMs === null) firstIndexedPhotoMs = performance.now() - startedAt;
      updateStatus(`Indexation locale : ${perPhotoMs.length}/${FIXTURES.length} photos.`);
    }
    const indexingTotalMs = perPhotoMs.reduce((sum, value) => sum + value, 0);
    const indexingAverageMs = indexingTotalMs / perPhotoMs.length;
    const warmTimings = perPhotoMs.slice(1);
    const indexingWarmAverageMs = warmTimings.length
      ? warmTimings.reduce((sum, value) => sum + value, 0) / warmTimings.length
      : null;

    const persistedRecords = await getAll("visual_embeddings");
    const embeddings = persistedRecords.filter(record =>
      typeof record?.id === "string" && record.id.startsWith(PILOT_ID_PREFIX));
    const expectedIds = new Set(FIXTURES.map(fixture => `${PILOT_ID_PREFIX}${fixture.id}`));
    const persistenceVerified = embeddings.length === FIXTURES.length &&
      embeddings.every(record => expectedIds.has(record.id) &&
        record.modelVersion === `${MODEL_ID}@${MODEL_REVISION}` &&
        record.vector.length > 0 && record.photoHash.startsWith("sha256:"));
    if (!persistenceVerified) throw new Error("Les vecteurs relus depuis IndexedDB sont incomplets ou incohérents.");

    const searchStartedAt = performance.now();
    const singleQuery = QUERIES[0];
    const singleEmbedding = await requestWorker("embed-texts", { texts: [singleQuery.text] });
    const encodedAt = performance.now();
    const singleRanked = rankPhotos(singleEmbedding.vectors[0], embeddings);
    const rankedAt = performance.now();
    const displayMs = renderPrimaryResult(singleQuery.text, singleRanked);
    const firstSearchResultMs = performance.now() - startedAt;
    const singleQueryEncodingMs = encodedAt - searchStartedAt;
    const singleQueryRankingMs = rankedAt - encodedAt;

    const repeatedEmbedding = await requestWorker("embed-texts", { texts: [singleQuery.text] });
    const repeatedRanked = rankPhotos(repeatedEmbedding.vectors[0], embeddings);
    const repeatStable = singleRanked.slice(0, 3).every((photo, index) => photo.id === repeatedRanked[index]?.id);

    updateStatus("Mesure des variantes de requêtes texte…");
    const evaluationEmbedding = await requestWorker("embed-texts", { texts: QUERIES.map(query => query.text) });
    const evaluation = evaluateQueries(evaluationEmbedding.vectors, embeddings);
    renderEvaluation(evaluation);
    const summary = {
      modelId: MODEL_ID,
      revision: MODEL_REVISION,
      fixtures: FIXTURES.length,
      positives: FIXTURES.filter(fixture => !fixture.negative).length,
      negatives: FIXTURES.filter(fixture => fixture.negative).length,
      indexed: perPhotoMs.length,
      queryCount: QUERIES.length,
      modelReadyMs,
      firstIndexedPhotoMs,
      indexingTotalMs,
      indexingAverageMs,
      indexingWarmAverageMs,
      perPhotoMs,
      firstSearchResultMs,
      singleQueryEncodingMs,
      singleQueryRankingMs,
      displayMs,
      recallAt3: evaluation.recallAt3,
      precisionAt3: evaluation.precisionAt3,
      persistenceVerified,
      repeatStable,
      peakHeapBytes,
      errors
    };
    metrics.textContent = summaryText(summary);
    updateStatus("Pilote SigLIP 2 terminé. Les embeddings texte n’ont pas été persistés ; seul un vecteur image par fixture reste dans IndexedDB.");
    console.info("SIGLIP2_PILOT_COMPLETED", JSON.stringify(summary));
    document.documentElement.dataset.runSummary = JSON.stringify(summary);
    if (ANDROID_TEST_BUILD) window.setTimeout(() => void App.exitApp(), 5000);
  } catch (error) {
    errors += 1;
    status.setAttribute("role", "alert");
    updateStatus(`Échec technique SigLIP 2 : ${error instanceof Error ? error.message : String(error)}`);
    console.error("Échec du pilote final SigLIP 2.", error);
    throw error;
  } finally {
    window.clearInterval(sampleInterval);
    worker?.terminate();
    worker = null;
    readyRequest = null;
    rejectPending(new Error("Le pilote SigLIP 2 est terminé."));
    startButton.disabled = false;
  }
}

startButton.addEventListener("click", () => {
  void runPilot().catch(() => {});
});

if (ANDROID_TEST_BUILD) {
  window.addEventListener("load", () => {
    void runPilot().catch(() => {});
  }, { once: true });
}
