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

function toRows(tensor, rowCount, label) {
  if (!tensor?.data || !Array.isArray(tensor.dims) || tensor.dims[0] !== rowCount) {
    throw new Error(`${label} SigLIP 2 invalide.`);
  }
  const width = tensor.dims.slice(1).reduce((size, value) => size * value, 1);
  if (width <= 0 || tensor.data.length !== rowCount * width) {
    throw new Error(`${label} SigLIP 2 a une dimension inattendue.`);
  }
  return Array.from({ length: rowCount }, (_, row) =>
    tensor.data.slice(row * width, (row + 1) * width)
  );
}

function cosine(left, right) {
  if (left.length !== right.length) throw new Error("Dimensions d’embeddings incompatibles.");
  let dot = 0;
  let leftNorm = 0;
  let rightNorm = 0;
  for (let index = 0; index < left.length; index += 1) {
    dot += left[index] * right[index];
    leftNorm += left[index] * left[index];
    rightNorm += right[index] * right[index];
  }
  if (leftNorm === 0 || rightNorm === 0) throw new Error("Embedding nul retourné par SigLIP 2.");
  return dot / Math.sqrt(leftNorm * rightNorm);
}

let pendingImage = null;

function requestImage(fixture, pass) {
  return new Promise((resolve, reject) => {
    pendingImage = { fixture, pass, resolve, reject };
    self.postMessage({ type: "prepare-image", fixture, pass });
  });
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
  self.postMessage({ type: "model-ready", elapsedMs: performance.now() - startedAt });
  return { processor, tokenizer, model };
}

async function runImage(fixture, queries, loaded, prepared) {
  const startedAt = performance.now();
  const image = await RawImage.read(prepared.imageBlob);
  const textInputs = loaded.tokenizer(queries.map(query => query.text), {
    padding: "max_length",
    max_length: 64,
    truncation: true
  });
  const imageInputs = await loaded.processor(image);
  const output = await loaded.model({ ...textInputs, ...imageInputs });
  const [imageVector] = toRows(output.image_embeds, 1, "Embedding image");
  const textVectors = toRows(output.text_embeds, queries.length, "Embeddings texte");
  const logits = toRows(output.logits_per_image, 1, "Similarités SigLIP")[0];
  if (logits.length !== queries.length) throw new Error("Nombre de scores SigLIP 2 inattendu.");
  const scores = queries.map((query, index) => ({
    queryId: query.id,
    cosine: cosine(imageVector, textVectors[index]),
    sigmoid: 1 / (1 + Math.exp(-logits[index]))
  }));
  return { id: fixture.id, title: fixture.title, negative: fixture.negative, scores,
    inferenceMs: performance.now() - startedAt + prepared.preparationMs };
}

self.addEventListener("message", async event => {
  if (event.data?.type === "image-ready" || event.data?.type === "image-error") {
    if (!pendingImage || pendingImage.pass !== event.data.pass || pendingImage.fixture.id !== event.data.id) {
      throw new Error("Image préparée inattendue reçue par le worker SigLIP 2.");
    }
    const current = pendingImage;
    pendingImage = null;
    if (event.data.type === "image-error") current.reject(new Error(event.data.message));
    else current.resolve(event.data);
    return;
  }
  if (event.data?.type !== "run") return;
  try {
    const loaded = await loadModel();
    for (let pass = 0; pass < event.data.passes; pass += 1) {
      for (const fixture of event.data.fixtures) {
        const prepared = await requestImage(fixture, pass);
        const result = await runImage(fixture, event.data.queries, loaded, prepared);
        self.postMessage({ type: "result", pass, ...result });
      }
    }
    self.postMessage({ type: "complete" });
  } catch (error) {
    self.postMessage({
      type: "error",
      message: error instanceof Error ? error.stack ?? error.message : String(error)
    });
  }
});
