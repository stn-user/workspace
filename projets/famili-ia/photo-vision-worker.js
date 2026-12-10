import { env, SmolVLMForConditionalGeneration, AutoProcessor, RawImage } from "@huggingface/transformers";
import { LogLevel } from "@huggingface/transformers";
import wasmModuleUrl from "./node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs?url";
import wasmBinaryUrl from "./node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm?url";

const MODEL_ID = "HuggingFaceTB/SmolVLM-256M-Instruct";
const MODEL_REVISION = "d039ab0d4b9311b617e8ffec1d06c8464364aeb3";
const PROMPT_VERSION = "photo-annotations-fr-v1";
const PROMPT = [
  "Tu aides à cataloguer une photo pour une famille francophone.",
  "Décris en une phrase française uniquement ce qui est clairement visible.",
  "Donne ensuite de 3 à 5 mots-clés français précis, en minuscules et séparés par des virgules.",
  "N'invente aucun détail et ne déduis ni lieu, ni personne, ni intention.",
  "Réponds uniquement au format : Description : ... Mots-clés : mot1, mot2, mot3"
].join(" ");
const OUTPUT_LIMIT = 96;
let processorPromise;
let modelPromise;

env.allowLocalModels = true;
env.allowRemoteModels = false;
env.localModelPath = `${import.meta.env.BASE_URL}models/`;
env.useBrowserCache = false;
env.useFSCache = false;
env.useWasmCache = false;
env.logLevel = LogLevel.ERROR;
env.backends.onnx.wasm.wasmPaths = { mjs: wasmModuleUrl, wasm: wasmBinaryUrl };
env.backends.onnx.wasm.numThreads = 1;

async function loadModel() {
  const startedAt = performance.now();
  processorPromise ??= AutoProcessor.from_pretrained(MODEL_ID, { local_files_only: true });
  modelPromise ??= SmolVLMForConditionalGeneration.from_pretrained(MODEL_ID, {
    device: "wasm",
    dtype: "q4",
    local_files_only: true,
    progress_callback: progress => self.postMessage({ type: "progress", progress })
  });
  const [processor, model] = await Promise.all([processorPromise, modelPromise]);
  self.postMessage({ type: "model-ready", elapsedMs: Math.round(performance.now() - startedAt) });
  return { processor, model };
}

function cleanText(value) {
  return String(value ?? "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function parseAnnotations(value) {
  const text = cleanText(value);
  const keywordsMatch = /mots[- ]cl[eé]s\s*[:：]\s*/i.exec(text);
  if (!keywordsMatch) return { caption: text.replace(/^description\s*[:：]\s*/i, ""), keywords: [] };
  const caption = text.slice(0, keywordsMatch.index)
    .replace(/^description\s*[:：]\s*/i, "")
    .trim();
  const keywordText = text.slice(keywordsMatch.index + keywordsMatch[0].length);
  const keywords = [...new Set(keywordText.split(/[,;·\n]/)
    .map(keyword => keyword.replace(/^\s*[-*•\d.)]+\s*/, "").trim())
    .filter(Boolean))].slice(0, 5);
  return { caption, keywords };
}

async function generateAnnotations(processor, model, image) {
  const messages = [{
    role: "user",
    content: [
      { type: "image" },
      { type: "text", text: PROMPT }
    ]
  }];
  const prompt = processor.apply_chat_template(messages, { add_generation_prompt: true });
  const inputs = await processor(prompt, image);
  const output = await model.generate({ ...inputs, max_new_tokens: OUTPUT_LIMIT, do_sample: false });
  const outputTokens = output.tolist()[0].slice(inputs.input_ids.dims[1]);
  return parseAnnotations(processor.tokenizer.decode(outputTokens, { skip_special_tokens: true }));
}

async function analyzeImage(item, { processor, model }) {
  const image = await RawImage.read(item.imageBlob);
  const startedAt = performance.now();
  const { caption, keywords } = await generateAnnotations(processor, model, image);
  return {
    id: item.id,
    title: item.title,
    assetPath: item.assetPath,
    caption,
    keywords,
    contentHash: item.contentHash,
    inferenceMs: Math.round(performance.now() - startedAt),
    modelId: MODEL_ID,
    modelVersion: MODEL_REVISION,
    tasks: [PROMPT_VERSION]
  };
}

self.addEventListener("message", async event => {
  if (event.data?.type !== "analyze") return;
  try {
    const loadedModel = await loadModel();
    for (const item of event.data.items) {
      const result = await analyzeImage(item, loadedModel);
      self.postMessage({ type: "result", result });
    }
    self.postMessage({ type: "complete" });
  } catch (error) {
    processorPromise = null;
    modelPromise = null;
    self.postMessage({
      type: "error",
      message: error instanceof Error ? error.message : String(error)
    });
  }
});
