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

const MODEL_ID = "onnx-community/siglip2-base-patch16-224-ONNX";
const MODEL_REVISION = "dedd1e35000301332db9d8d769b3c0f9d5af72ad";

env.allowLocalModels = true;
env.allowRemoteModels = false;
env.localModelPath = `${import.meta.env.BASE_URL}models/`;
env.useBrowserCache = false;
env.useFSCache = false;
env.useWasmCache = false;
env.logLevel = LogLevel.ERROR;
env.backends.onnx.wasm.wasmPaths = { mjs: wasmModuleUrl, wasm: wasmBinaryUrl };
env.backends.onnx.wasm.numThreads = 1;

let loaded = null;

function toRows(tensor, rowCount, label) {
  if (!tensor?.data || !Array.isArray(tensor.dims) || tensor.dims[0] !== rowCount) {
    throw new Error(`${label} SigLIP 2 invalide.`);
  }
  const width = tensor.dims.slice(1).reduce((size, value) => size * value, 1);
  if (width <= 0 || tensor.data.length !== rowCount * width) {
    throw new Error(`${label} SigLIP 2 a une dimension inattendue.`);
  }
  return Array.from({ length: rowCount }, (_, row) =>
    Array.from(tensor.data.slice(row * width, (row + 1) * width))
  );
}

async function loadModel() {
  const startedAt = performance.now();
  const [processor, tokenizer, model] = await Promise.all([
    AutoProcessor.from_pretrained(MODEL_ID, {
      revision: MODEL_REVISION,
      local_files_only: true
    }),
    AutoTokenizer.from_pretrained(MODEL_ID, {
      revision: MODEL_REVISION,
      local_files_only: true
    }),
    SiglipModel.from_pretrained(MODEL_ID, {
      revision: MODEL_REVISION,
      device: "wasm",
      dtype: "q4f16",
      local_files_only: true,
      progress_callback: progress => self.postMessage({
        type: "progress",
        label: progress?.file ? `Chargement local : ${progress.file}` : "Chargement local de SigLIP 2…"
      })
    })
  ]);
  // This combined ONNX graph requires both inputs on every call; the unused modality is neutral and its output is discarded.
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
  self.postMessage({ type: "ready", elapsedMs: performance.now() - startedAt });
}

async function embedImage(imageBlob) {
  if (!loaded) throw new Error("Le modèle SigLIP 2 n’est pas chargé.");
  const startedAt = performance.now();
  const image = await RawImage.read(imageBlob);
  const imageInputs = await loaded.processor(image);
  const output = await loaded.model({ ...loaded.dummyTextInputs, ...imageInputs });
  const [vector] = toRows(output.image_embeds, 1, "Embedding image");
  return { vector, inferenceMs: performance.now() - startedAt };
}

async function embedTexts(texts) {
  if (!loaded) throw new Error("Le modèle SigLIP 2 n’est pas chargé.");
  if (!Array.isArray(texts) || texts.length === 0 || texts.some(text => typeof text !== "string" || !text.trim())) {
    throw new TypeError("Les requêtes texte SigLIP 2 doivent être des chaînes non vides.");
  }
  const startedAt = performance.now();
  const textInputs = loaded.tokenizer(texts, {
    padding: "max_length",
    max_length: 64,
    truncation: true
  });
  const output = await loaded.model({ ...textInputs, ...loaded.dummyImageInputs });
  return { vectors: toRows(output.text_embeds, texts.length, "Embeddings texte"), inferenceMs: performance.now() - startedAt };
}

self.addEventListener("message", async event => {
  const { type, requestId } = event.data ?? {};
  try {
    if (type === "load") {
      await loadModel();
      return;
    }
    if (type === "embed-image") {
      const result = await embedImage(event.data.imageBlob);
      self.postMessage({ type: "result", requestId, ...result });
      return;
    }
    if (type === "embed-texts") {
      const result = await embedTexts(event.data.texts);
      self.postMessage({ type: "result", requestId, ...result });
      return;
    }
    throw new TypeError(`Opération SigLIP 2 inconnue : ${String(type)}`);
  } catch (error) {
    self.postMessage({
      type: "error",
      requestId,
      message: error instanceof Error ? error.stack ?? error.message : String(error)
    });
  }
});
