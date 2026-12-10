import { App } from "@capacitor/app";

const FIXTURES = Object.freeze([
  { id: "dog", title: "Chien dans un pré", file: "dog.svg", negative: false },
  { id: "cat", title: "Chat sur un canapé", file: "cat.svg", negative: false },
  { id: "beach", title: "Plage en bord de mer", file: "beach.svg", negative: false },
  { id: "mountain", title: "Montagne enneigée", file: "mountain.svg", negative: false },
  { id: "birthday", title: "Décoration d’anniversaire", file: "birthday.svg", negative: false },
  { id: "cake", title: "Gâteau décoré", file: "cake.svg", negative: false },
  { id: "car", title: "Voiture rouge", file: "car.svg", negative: false },
  { id: "horse", title: "Cheval dans un pré", file: "horse.svg", negative: true },
  { id: "sailboat", title: "Voilier en mer", file: "sailboat.svg", negative: true },
  { id: "woodland", title: "Collines boisées", file: "woodland.svg", negative: true },
  { id: "bus", title: "Autobus jaune", file: "bus.svg", negative: true },
  { id: "pie", title: "Tarte aux fruits", file: "pie.svg", negative: true }
]);
const QUERIES = Object.freeze([
  { id: "dog", text: "une photo d’un chien", expectedId: "dog" },
  { id: "cat", text: "une photo d’un chat", expectedId: "cat" },
  { id: "beach", text: "une photo d’une plage", expectedId: "beach" },
  { id: "mountain", text: "une photo d’une montagne", expectedId: "mountain" },
  { id: "birthday", text: "une fête d’anniversaire", expectedId: "birthday" },
  { id: "cake", text: "une photo d’un gâteau", expectedId: "cake" },
  { id: "car", text: "une photo d’une voiture", expectedId: "car" }
]);
const PASSES = 3;
const MODEL_ID = "onnx-community/siglip2-base-patch16-224-ONNX";
const MODEL_REVISION = "dedd1e35000301332db9d8d769b3c0f9d5af72ad";
const FIXTURE_BASE = `${import.meta.env.BASE_URL}siglip2-poc/corpus/`;
const ANDROID_TEST_BUILD = import.meta.env.VITE_SIGLIP2_ANDROID_TEST === "1";

const startButton = document.querySelector("#start");
const status = document.querySelector("#status");
const metrics = document.querySelector("#metrics");
const results = document.querySelector("#results");
if (![startButton, status, metrics, results].every(Boolean)) {
  throw new Error("Interface POC SigLIP 2 incomplète.");
}

function formatSeconds(milliseconds) {
  return `${(milliseconds / 1000).toFixed(2)} s`;
}

async function prepareFixture(fixture) {
  const startedAt = performance.now();
  const response = await fetch(`${FIXTURE_BASE}${fixture.file}`, { cache: "no-store" });
  if (!response.ok) throw new Error(`Fixture locale indisponible (${response.status}) : ${fixture.file}`);
  const sourceBlob = await response.blob();
  const objectUrl = URL.createObjectURL(sourceBlob);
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
      canvas.toBlob(blob => blob
        ? resolve(blob)
        : reject(new Error("Conversion PNG locale impossible.")), "image/png");
    });
    return { imageBlob, preparationMs: performance.now() - startedAt };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function summarize(finalPass, messages, timings, coldMs, modelReadyMs) {
  const ranked = QUERIES.map(query => {
    const photos = FIXTURES.map(fixture => ({
      ...fixture,
      cosine: finalPass[fixture.id].scores.find(score => score.queryId === query.id).cosine,
      sigmoid: finalPass[fixture.id].scores.find(score => score.queryId === query.id).sigmoid
    })).sort((left, right) => right.cosine - left.cosine);
    const expectedRank = photos.findIndex(photo => photo.id === query.expectedId) + 1;
    const expected = photos.find(photo => photo.id === query.expectedId);
    const bestOther = photos.find(photo => photo.id !== query.expectedId);
    return {
      queryId: query.id,
      query: query.text,
      expectedRank,
      expectedCosine: expected.cosine,
      expectedSigmoid: expected.sigmoid,
      marginVsBestOther: expected.cosine - bestOther.cosine,
      photos
    };
  });
  const falseCertain = ranked.flatMap(query => query.photos
    .filter(photo => photo.negative && photo.sigmoid >= 0.5)
    .map(photo => ({ query: query.queryId, photo: photo.id, sigmoid: photo.sigmoid })));
  const warm = timings.slice(1);
  const summary = {
    modelId: MODEL_ID,
    revision: MODEL_REVISION,
    fixtures: FIXTURES.length,
    positives: FIXTURES.filter(fixture => !fixture.negative).length,
    negatives: FIXTURES.filter(fixture => fixture.negative).length,
    passes: PASSES,
    modelReadyMs,
    firstResultMs: coldMs,
    hotAverageMs: warm.length ? warm.reduce((sum, duration) => sum + duration, 0) / warm.length : null,
    hotPerImageMs: timings.slice(1),
    completedResults: messages.length,
    top1: ranked.filter(query => query.expectedRank === 1).length,
    top3: ranked.filter(query => query.expectedRank <= 3).length,
    positiveCertain: ranked.filter(query => query.expectedSigmoid >= 0.5).length,
    falseCertain,
    ranked
  };
  return summary;
}

function renderSummary(summary) {
  results.replaceChildren();
  for (const query of summary.ranked) {
    const item = document.createElement("li");
    const heading = document.createElement("h2");
    heading.textContent = `${query.query} — rang attendu : ${query.expectedRank}`;
    const top = document.createElement("p");
    top.textContent = query.photos.slice(0, 5).map((photo, index) =>
      `${index + 1}. ${photo.title} (cos=${photo.cosine.toFixed(3)}, sigmoid=${photo.sigmoid.toFixed(3)}${photo.sigmoid >= 0.5 ? ", seuil ≥ 0,5" : ""})`
    ).join(" · ");
    item.append(heading, top);
    results.append(item);
  }
}

async function run() {
  startButton.disabled = true;
  results.replaceChildren();
  metrics.textContent = "";
  const startedAt = performance.now();
  let firstResultAt = null;
  let modelReadyMs = null;
  const messages = [];
  const timings = [];
  const passes = Array.from({ length: PASSES }, () => Object.create(null));
  const worker = new Worker(new URL("./siglip2-worker.js", import.meta.url), { type: "module" });

  try {
    await new Promise((resolve, reject) => {
      worker.addEventListener("message", event => {
        const message = event.data;
        if (message.type === "progress") {
          status.textContent = message.label;
        } else if (message.type === "prepare-image") {
          void prepareFixture(message.fixture).then(prepared => {
            worker.postMessage({ type: "image-ready", pass: message.pass, id: message.fixture.id, ...prepared });
          }).catch(error => {
            worker.postMessage({
              type: "image-error",
              pass: message.pass,
              id: message.fixture.id,
              message: error instanceof Error ? error.message : String(error)
            });
          });
        } else if (message.type === "model-ready") {
          modelReadyMs = message.elapsedMs;
          status.textContent = "Modèle prêt localement ; calcul des embeddings image et texte…";
        } else if (message.type === "result") {
          if (firstResultAt === null) firstResultAt = performance.now();
          messages.push(message);
          timings.push(message.inferenceMs);
          passes[message.pass][message.id] = message;
          status.textContent = `Passe ${message.pass + 1}/${PASSES} : ${messages.length}/${FIXTURES.length * PASSES} images calculées.`;
        } else if (message.type === "complete") {
          const coldMs = firstResultAt === null ? null : firstResultAt - startedAt;
          const summary = summarize(passes[PASSES - 1], messages, timings, coldMs, modelReadyMs);
          renderSummary(summary);
          metrics.textContent = [
            `Modèle prêt : ${formatSeconds(summary.modelReadyMs)}.`,
            `Premier résultat depuis le lancement : ${formatSeconds(summary.firstResultMs)}.`,
            `Moyenne chaude/image (hors premier résultat) : ${summary.hotAverageMs === null ? "non mesurée" : formatSeconds(summary.hotAverageMs)}.`,
            `Rangs corrects : ${summary.top1}/7 au rang 1, ${summary.top3}/7 dans le top 3.`,
            `Matches positifs au seuil exploratoire sigmoid ≥ 0,5 : ${summary.positiveCertain}/7 ; faux positifs : ${summary.falseCertain.length}.`,
            `Passes complètes : ${PASSES}; erreurs : 0. PSS Web : non disponible dans ce navigateur.`
          ].join(" ");
          status.textContent = "POC terminé. Les embeddings temporaires sont détruits avec le worker.";
          console.info("SIGLIP2_POC_COMPLETED", JSON.stringify({
            firstResultMs: summary.firstResultMs,
            hotAverageMs: summary.hotAverageMs,
            top1: summary.top1,
            top3: summary.top3,
            positiveCertain: summary.positiveCertain,
            falseCertain: summary.falseCertain.length
          }));
          document.documentElement.dataset.runSummary = JSON.stringify(summary);
          resolve();
          if (ANDROID_TEST_BUILD) {
            window.setTimeout(() => void App.exitApp(), 5000);
          }
        } else if (message.type === "error") {
          reject(new Error(message.message));
        }
      });
      worker.addEventListener("error", event => reject(new Error(event.message)));
      worker.postMessage({
        type: "run",
        fixtures: FIXTURES,
        queries: QUERIES,
        passes: PASSES
      });
    });
  } catch (error) {
    status.setAttribute("role", "alert");
    status.textContent = `Échec technique SigLIP 2 : ${error instanceof Error ? error.message : String(error)}`;
    throw error;
  } finally {
    worker.terminate();
    startButton.disabled = false;
  }
}

startButton.addEventListener("click", () => {
  void run().catch(error => console.error("Échec du POC SigLIP 2.", error));
});

if (ANDROID_TEST_BUILD || new URLSearchParams(location.search).has("autostart")) {
  startButton.click();
}
