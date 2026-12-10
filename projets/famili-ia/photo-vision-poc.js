import { createDocumentIndexRecord } from "./document-index.js";

const MODEL_ID = "HuggingFaceTB/SmolVLM-256M-Instruct";
const MODEL_REVISION = "d039ab0d4b9311b617e8ffec1d06c8464364aeb3";
const FIXTURES = Object.freeze([
  { id: "vision-poc-orange", title: "Orange synthétique", file: "synthetic-orange.svg" },
  { id: "vision-poc-pizza", title: "Pizza synthétique", file: "synthetic-pizza.svg" },
  { id: "vision-poc-piano", title: "Piano synthétique", file: "synthetic-piano.svg" },
  { id: "vision-poc-guitar", title: "Guitare synthétique", file: "synthetic-guitar.svg" },
  { id: "vision-poc-bicycle", title: "Vélo synthétique", file: "synthetic-bicycle.svg" },
  { id: "vision-poc-plant", title: "Plante synthétique", file: "synthetic-plant.svg" }
]);

export async function createVisionPocPhotoDocument(result) {
  const fixture = FIXTURES.find(entry => entry.id === result?.id);
  if (!fixture || result.modelId !== MODEL_ID || result.modelVersion !== MODEL_REVISION ||
      typeof result.assetPath !== "string" ||
      !/^[a-f0-9]{64}$/i.test(result.contentHash) ||
      typeof result.caption !== "string" || !Array.isArray(result.keywords) ||
      result.keywords.some(keyword => typeof keyword !== "string") ||
      !Array.isArray(result.tasks) || result.tasks.some(task => typeof task !== "string")) {
    throw new TypeError("Résultat du POC SmolVLM invalide");
  }
  const document = {
    id: result.id,
    name: `${result.title}.svg`,
    originalName: `${result.title}.svg`,
    type: "image",
    isLocal: true,
    sourceDir: "Corpus synthétique du POC SmolVLM",
    photoVisionPoc: {
      modelId: result.modelId,
      modelVersion: result.modelVersion,
      tasks: result.tasks,
      caption: result.caption,
      keywords: result.keywords,
      source: {
        sourceId: "vision-poc",
        itemId: result.id,
        assetPath: result.assetPath,
        contentHash: result.contentHash
      }
    },
    photoModelAnnotations: {
      caption: result.caption,
      keywords: result.keywords
    }
  };
  document.indexRecord = await createDocumentIndexRecord(document);
  return document;
}

function formatDuration(milliseconds) {
  return `${(milliseconds / 1000).toFixed(1)} s`;
}

async function prepareFixture(fixture, signal) {
  const assetUrl = `${import.meta.env.BASE_URL}vision-poc/corpus/${fixture.file}`;
  const response = await fetch(assetUrl, { cache: "no-store", signal });
  if (!response.ok) throw new Error(`Image synthétique indisponible (${response.status}) : ${fixture.file}`);
  const svgBlob = await response.blob();
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", await svgBlob.arrayBuffer()));
  const contentHash = Array.from(hash, byte => byte.toString(16).padStart(2, "0")).join("");
  const objectUrl = URL.createObjectURL(svgBlob);
  try {
    const sourceImage = new Image();
    sourceImage.src = objectUrl;
    await sourceImage.decode();
    const canvas = document.createElement("canvas");
    canvas.width = sourceImage.naturalWidth;
    canvas.height = sourceImage.naturalHeight;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("Canvas local indisponible pour préparer l’image synthétique.");
    context.drawImage(sourceImage, 0, 0);
    const imageBlob = await new Promise((resolve, reject) => {
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("Conversion PNG locale impossible.")), "image/png");
    });
    return {
      ...fixture,
      assetPath: `vision-poc/corpus/${fixture.file}`,
      contentHash,
      imageBlob
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function mountPhotoVisionPoc({ onDocumentsChanged }) {
  if (typeof onDocumentsChanged !== "function") {
    throw new TypeError("Gestionnaire d'index POC invalide");
  }
  const consent = document.querySelector("#photo-vision-poc-consent");
  const startButton = document.querySelector("#photo-vision-poc-start");
  const stopButton = document.querySelector("#photo-vision-poc-stop");
  const status = document.querySelector("#photo-vision-poc-status");
  const metrics = document.querySelector("#photo-vision-poc-metrics");
  const results = document.querySelector("#photo-vision-poc-results");
  if (![consent, startButton, stopButton, status, metrics, results].every(Boolean)) {
    throw new Error("Interface du POC SmolVLM incomplète");
  }

  let worker = null;
  let startedAt = 0;
  let modelReadyMs = null;
  let firstResultAt = null;
  const inferenceTimes = [];
  const documentsById = new Map();
  let messageQueue = Promise.resolve();
  let runGeneration = 0;
  let preparationController = null;

  const updateIndex = () => onDocumentsChanged([...documentsById.values()]);

  function stop() {
    preparationController?.abort();
    preparationController = null;
    worker?.terminate();
    worker = null;
    startButton.disabled = false;
    stopButton.hidden = true;
  }

  async function handleMessage(message) {
    if (message.type === "progress") {
      status.textContent = message.progress?.file
        ? `Chargement local : ${message.progress.file}`
        : "Chargement local de SmolVLM…";
      return;
    }
    if (message.type === "model-ready") {
      modelReadyMs = message.elapsedMs;
      status.textContent = "Modèle prêt sur l’appareil ; analyse du corpus synthétique en cours…";
      return;
    }
    if (message.type === "result") {
      const { result } = message;
      if (firstResultAt === null) firstResultAt = performance.now();
      inferenceTimes.push(result.inferenceMs);
      const document = await createVisionPocPhotoDocument({
        ...result,
        assetPath: `vision-poc/corpus/${FIXTURES.find(fixture => fixture.id === result.id).file}`
      });
      documentsById.set(document.id, document);
      const listItem = globalThis.document.createElement("li");
      const title = globalThis.document.createElement("h3");
      title.textContent = document.name;
      const description = globalThis.document.createElement("p");
      description.textContent = `Description proposée par le modèle : ${result.caption || "aucune sortie"}`;
      const keywords = globalThis.document.createElement("p");
      keywords.textContent = `Mots-clés proposés : ${result.keywords.join(", ") || "aucun"}`;
      const source = globalThis.document.createElement("p");
      source.textContent = `Provenance vérifiable : ${MODEL_ID}@${MODEL_REVISION} · SHA-256 ${result.contentHash}`;
      listItem.append(title, description, keywords, source);
      results.append(listItem);
      await updateIndex();
      status.textContent = `${documentsById.size} / ${FIXTURES.length} images analysées et ajoutées temporairement à l’index de Recherche.`;
      return;
    }
    if (message.type === "error") {
      stop();
      status.setAttribute("role", "alert");
      status.textContent = `Échec technique du POC SmolVLM : ${message.message}`;
      return;
    }
    if (message.type === "complete") {
      const coldMs = firstResultAt === null ? null : firstResultAt - startedAt;
      const warmTimes = inferenceTimes.slice(1);
      const warmAverage = warmTimes.length
        ? warmTimes.reduce((sum, duration) => sum + duration, 0) / warmTimes.length
        : null;
      const heapDelta = performance.memory && heapBefore !== null
        ? performance.memory.usedJSHeapSize - heapBefore
        : null;
      metrics.textContent = [
        `Chargement du modèle : ${modelReadyMs === null ? "non mesuré" : formatDuration(modelReadyMs)}.`,
        `Froid (démarrage → premier résultat) : ${coldMs === null ? "non mesuré" : formatDuration(coldMs)}.`,
        `Inférence/photo : ${inferenceTimes.map(formatDuration).join(", ")}.`,
        `Moyenne chaude après la première photo : ${warmAverage === null ? "non mesurée" : formatDuration(warmAverage)}.`,
        `Heap JS estimatif (hors mémoire WASM) : ${heapDelta === null ? "indisponible dans ce navigateur" : `${(heapDelta / 1048576).toFixed(1)} Mio (variation)`}.`
      ].join(" ");
      status.textContent = "Analyse terminée. Les propositions restent temporaires ; recherchez leurs termes dans la recherche existante.";
      stop();
      return;
    }
  }

  let heapBefore = null;
  startButton.addEventListener("click", async () => {
    if (!consent.checked) {
      status.textContent = "Cochez la confirmation avant de lancer l’analyse locale.";
      consent.focus();
      return;
    }
    stop();
    const generation = ++runGeneration;
    results.replaceChildren();
    metrics.textContent = "";
    status.removeAttribute("role");
    documentsById.clear();
    void updateIndex();
    startedAt = performance.now();
    modelReadyMs = null;
    firstResultAt = null;
    inferenceTimes.length = 0;
    heapBefore = performance.memory?.usedJSHeapSize ?? null;
    startButton.disabled = true;
    stopButton.hidden = false;
    status.textContent = "Préparation locale des images synthétiques…";
    preparationController = new AbortController();
    try {
      const items = await Promise.all(FIXTURES.map(fixture =>
        prepareFixture(fixture, preparationController.signal)
      ));
      if (generation !== runGeneration) return;
      preparationController = null;
      status.textContent = "Initialisation locale de SmolVLM…";
      worker = new Worker(new URL("./photo-vision-worker.js", import.meta.url), { type: "module" });
      worker.addEventListener("message", event => {
        messageQueue = messageQueue.then(() => handleMessage(event.data)).catch(error => {
          stop();
          status.setAttribute("role", "alert");
          status.textContent = `Échec de préparation de l’index POC : ${error instanceof Error ? error.message : String(error)}`;
        });
      });
      worker.addEventListener("error", event => {
        stop();
        status.setAttribute("role", "alert");
        status.textContent = `Échec du worker SmolVLM : ${event.message}`;
      });
      worker.postMessage({ type: "analyze", items });
    } catch (error) {
      if (generation !== runGeneration) return;
      stop();
      status.setAttribute("role", "alert");
      status.textContent = `Échec de préparation du corpus local : ${error instanceof Error ? error.message : String(error)}`;
    }
  });
  stopButton.addEventListener("click", () => {
    runGeneration += 1;
    stop();
    status.textContent = "Analyse interrompue ; les résultats déjà produits restent temporaires dans cette session.";
  });
}
