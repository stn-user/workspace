import {
  env,
  AutoProcessor,
  AutoTokenizer,
  SiglipModel,
  RawImage,
  LogLevel
} from "@huggingface/transformers";
import wasmModuleUrl from "./node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs?url";
import wasmBinaryUrl from "./node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm?url";
import { VISUAL_SEARCH_MODEL, VISUAL_SEARCH_THRESHOLDS } from "./visual-search-policy.js";

const CACHE_KEY = `famili-ia-siglip2-${VISUAL_SEARCH_MODEL.revision}`;

env.allowLocalModels = true;
env.allowRemoteModels = false;
env.localModelPath = `${import.meta.env.BASE_URL}models/`;
env.useBrowserCache = true;
env.useFSCache = false;
env.useWasmCache = false;
env.cacheKey = CACHE_KEY;
env.logLevel = LogLevel.ERROR;
env.backends.onnx.wasm.wasmPaths = { mjs: wasmModuleUrl, wasm: wasmBinaryUrl };
env.backends.onnx.wasm.numThreads = 1;

let loaded = null;

function toVector(tensor, label) {
  if (!tensor?.data || !Array.isArray(tensor.dims) || tensor.dims[0] !== 1) {
    throw new Error(`${label} SigLIP 2 invalide.`);
  }
  const width = tensor.dims.slice(1).reduce((size, value) => size * value, 1);
  if (width <= 0 || tensor.data.length !== width) {
    throw new Error(`${label} SigLIP 2 a une dimension inattendue.`);
  }
  const vector = Float32Array.from(tensor.data);
  if (!vector.every(Number.isFinite)) throw new Error(`${label} SigLIP 2 contient une valeur non finie.`);
  return vector;
}

async function loadModel({ allowDownload }) {
  if (!globalThis.caches) throw new Error("Le cache local du navigateur n'est pas disponible.");
  env.allowRemoteModels = allowDownload === true;
  const startedAt = performance.now();
  const options = {
    revision: VISUAL_SEARCH_MODEL.revision,
    local_files_only: allowDownload !== true
  };
  const [processor, tokenizer, model] = await Promise.all([
    AutoProcessor.from_pretrained(VISUAL_SEARCH_MODEL.id, {
      ...options,
      progress_callback: progress => self.postMessage({
        type: "progress",
        phase: allowDownload ? "download" : "load",
        label: progress?.file ? `Poids SigLIP : ${progress.file}` : "Préparation locale de SigLIP 2…",
        progress: Number.isFinite(progress?.progress) ? progress.progress : null
      })
    }),
    AutoTokenizer.from_pretrained(VISUAL_SEARCH_MODEL.id, options),
    SiglipModel.from_pretrained(VISUAL_SEARCH_MODEL.id, {
      ...options,
      device: "wasm",
      dtype: VISUAL_SEARCH_MODEL.dtype,
      progress_callback: progress => self.postMessage({
        type: "progress",
        phase: allowDownload ? "download" : "load",
        label: progress?.file ? `Poids SigLIP : ${progress.file}` : "Préparation locale de SigLIP 2…",
        progress: Number.isFinite(progress?.progress) ? progress.progress : null
      })
    })
  ]);
  env.allowRemoteModels = false;

  const dummyPixels = new RawImage(new Uint8Array(224 * 224 * 3).fill(127), 224, 224, 3);
  const [dummyTextInputs, dummyImageInputs] = await Promise.all([
    Promise.resolve(tokenizer([""], {
      padding: "max_length",
      max_length: 64,
      truncation: true
    })),
    processor(dummyPixels)
  ]);
  loaded = { processor, tokenizer, model, dummyTextInputs, dummyImageInputs };
  return { modelLoadMs: performance.now() - startedAt };
}

async function embedImage(imageBlob) {
  if (!loaded) throw new Error("SigLIP 2 n'est pas chargé.");
  const startedAt = performance.now();
  const image = await RawImage.read(imageBlob);
  return embedRawImage(image, startedAt);
}

async function embedRawImage(image, startedAt = performance.now()) {
  const inputs = await loaded.processor(image);
  const output = await loaded.model({ ...loaded.dummyTextInputs, ...inputs });
  return { vector: toVector(output.image_embeds, "Embedding image"), elapsedMs: performance.now() - startedAt };
}

async function embedText(text) {
  if (!loaded) throw new Error("SigLIP 2 n'est pas chargé.");
  if (typeof text !== "string" || !text.trim()) throw new TypeError("La requête visuelle est vide.");
  const startedAt = performance.now();
  const inputs = loaded.tokenizer([text], {
    padding: "max_length",
    max_length: 64,
    truncation: true
  });
  const output = await loaded.model({ ...inputs, ...loaded.dummyImageInputs });
  return { vector: toVector(output.text_embeds, "Embedding texte"), elapsedMs: performance.now() - startedAt };
}

async function qualifyRuntime({ allowDownload }) {
  const model = await loadModel({ allowDownload });
  self.postMessage({ type: "progress", phase: "benchmark", label: "Vérification locale du runtime SigLIP…" });
  const pixels = new Uint8Array(224 * 224 * 3);
  for (let index = 0; index < pixels.length; index += 3) {
    pixels[index] = (index / 3) % 256;
    pixels[index + 1] = (index / 11) % 256;
    pixels[index + 2] = (index / 17) % 256;
  }
  const syntheticImage = new RawImage(pixels, 224, 224, 3);
  const imageEncodingMs = [];
  const textEncodingMs = [];
  const startedAt = performance.now();

  for (let run = 0; run < VISUAL_SEARCH_THRESHOLDS.stabilityRuns; run += 1) {
    imageEncodingMs.push((await embedRawImage(syntheticImage)).elapsedMs);
    textEncodingMs.push((await embedText("une photo de famille")).elapsedMs);
    self.postMessage({
      type: "progress",
      phase: "benchmark",
      label: `Qualification SigLIP : répétition ${run + 1}/${VISUAL_SEARCH_THRESHOLDS.stabilityRuns}.`
    });
    if (performance.now() - startedAt > VISUAL_SEARCH_THRESHOLDS.maximumQualificationMs) {
      throw new Error("La qualification SigLIP dépasse le délai maximal.");
    }
  }

  return {
    ...model,
    imageEncodingMs,
    textEncodingMs,
    stable: imageEncodingMs.every(Number.isFinite) && textEncodingMs.every(Number.isFinite),
    errors: 0,
    durationMs: performance.now() - startedAt + model.modelLoadMs
  };
}

self.addEventListener("message", async event => {
  const { type, requestId } = event.data ?? {};
  try {
    if (type === "download-model") {
      const result = await loadModel({ allowDownload: true });
      self.postMessage({ type: "result", requestId, result });
      return;
    }
    if (type === "qualify") {
      const result = await qualifyRuntime({ allowDownload: false });
      self.postMessage({ type: "result", requestId, result });
      return;
    }
    if (type === "load-cached") {
      const result = await loadModel({ allowDownload: false });
      self.postMessage({ type: "result", requestId, result });
      return;
    }
    if (type === "embed-image") {
      const result = await embedImage(event.data.imageBlob);
      self.postMessage({ type: "result", requestId, result });
      return;
    }
    if (type === "embed-text") {
      const result = await embedText(event.data.text);
      self.postMessage({ type: "result", requestId, result });
      return;
    }
    if (type === "unload") {
      loaded = null;
      self.postMessage({ type: "result", requestId, result: { unloaded: true } });
      return;
    }
    throw new TypeError(`Opération visuelle inconnue : ${String(type)}`);
  } catch (error) {
    env.allowRemoteModels = false;
    self.postMessage({
      type: "error",
      requestId,
      message: error instanceof Error ? error.message : String(error)
    });
  }
});
