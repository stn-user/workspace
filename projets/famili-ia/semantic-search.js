const MODEL_ID = "embeddinggemma";
const MODEL_MAX_TOKENS = 2048;
const EMBEDDING_DIMENSIONS = 768;
export const SEMANTIC_SEARCH_MIN_SCORE = 0.30;

let defaultEmbedderPromise;

export class SemanticSearchUnavailableError extends Error {
  constructor(message, cause) {
    super(message, { cause });
    this.name = "SemanticSearchUnavailableError";
  }
}

async function loadDefaultEmbedder() {
  try {
    const { AutoModel, AutoTokenizer, env } = await import("@huggingface/transformers");
    const [{ default: wasmModuleUrl }, { default: wasmBinaryUrl }] = await Promise.all([
      import("./node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs?url"),
      import("./node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm?url")
    ]);
    const baseUrl = import.meta.env?.BASE_URL || "/";
    env.allowLocalModels = true;
    env.allowRemoteModels = false;
    env.localModelPath = `${baseUrl}models/`;
    env.useBrowserCache = false;
    env.useFSCache = false;
    env.useWasmCache = false;
    env.backends.onnx.wasm.wasmPaths = {
      mjs: wasmModuleUrl,
      wasm: wasmBinaryUrl
    };

    const [tokenizer, model] = await Promise.all([
      AutoTokenizer.from_pretrained(MODEL_ID),
      AutoModel.from_pretrained(MODEL_ID, { device: "wasm", dtype: "q4" })
    ]);

    return async (texts) => {
      const inputs = tokenizer(texts, {
        padding: true,
        truncation: true,
        max_length: MODEL_MAX_TOKENS
      });
      const output = await model(inputs);
      return output.sentence_embedding.tolist();
    };
  } catch (error) {
    throw new SemanticSearchUnavailableError(
      `EmbeddingGemma local est indisponible : ${error instanceof Error ? error.message : String(error)}`,
      error
    );
  }
}

function getDefaultEmbedder() {
  if (!defaultEmbedderPromise) {
    defaultEmbedderPromise = loadDefaultEmbedder().catch(error => {
      defaultEmbedderPromise = null;
      throw error;
    });
  }
  return defaultEmbedderPromise;
}

function validateVector(values) {
  if ((!Array.isArray(values) && !ArrayBuffer.isView(values)) ||
      values.length !== EMBEDDING_DIMENSIONS) {
    throw new TypeError(`Embedding invalide : ${EMBEDDING_DIMENSIONS} dimensions attendues`);
  }
  const vector = Float32Array.from(values);
  if (vector.some(value => !Number.isFinite(value))) {
    throw new TypeError("Embedding invalide : valeur non finie");
  }
  return vector;
}

function cosineSimilarity(left, right) {
  let dotProduct = 0;
  let leftNorm = 0;
  let rightNorm = 0;
  for (let index = 0; index < EMBEDDING_DIMENSIONS; index += 1) {
    dotProduct += left[index] * right[index];
    leftNorm += left[index] * left[index];
    rightNorm += right[index] * right[index];
  }
  if (!leftNorm || !rightNorm) throw new TypeError("Embedding invalide : norme nulle");
  return Math.max(-1, Math.min(1, dotProduct / (Math.sqrt(leftNorm) * Math.sqrt(rightNorm))));
}

function segmentKey(candidate) {
  return JSON.stringify([
    candidate.sourceId,
    candidate.accountRef,
    candidate.itemId,
    candidate.segmentIndex
  ]);
}

export class SemanticSearchSession {
  #createEmbedder;
  #embedderPromise = null;
  #segmentEmbeddings = new Map();
  #cacheRevision = null;

  constructor({ createEmbedder = getDefaultEmbedder } = {}) {
    if (typeof createEmbedder !== "function") throw new TypeError("Créateur de runtime invalide");
    this.#createEmbedder = createEmbedder;
  }

  async #embed(texts) {
    try {
      if (!this.#embedderPromise) {
        this.#embedderPromise = Promise.resolve()
          .then(() => this.#createEmbedder())
          .catch(error => {
            this.#embedderPromise = null;
            throw error;
          });
      }
      const embedder = await this.#embedderPromise;
      if (typeof embedder !== "function") throw new TypeError("Runtime d'embedding invalide");
      const rows = await embedder(texts);
      if (!Array.isArray(rows) || rows.length !== texts.length) {
        throw new TypeError("Sortie d'embedding invalide");
      }
      return rows.map(validateVector);
    } catch (error) {
      if (error instanceof SemanticSearchUnavailableError) throw error;
      throw new SemanticSearchUnavailableError(
        `Le calcul sémantique local a échoué : ${error instanceof Error ? error.message : String(error)}. La recherche lexicale reste disponible.`,
        error
      );
    }
  }

  async search(query, candidates, { revision, limit = 10 } = {}) {
    if (typeof query !== "string") throw new TypeError("Requête sémantique invalide");
    if (!Array.isArray(candidates)) throw new TypeError("Segments candidats invalides");
    if (!Number.isSafeInteger(revision) || revision < 0) throw new TypeError("Révision d'index invalide");
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) throw new TypeError("Limite sémantique invalide");
    for (const candidate of candidates) {
      if (!candidate || typeof candidate !== "object" ||
          typeof candidate.sourceId !== "string" ||
          !(candidate.accountRef === null || typeof candidate.accountRef === "string") ||
          typeof candidate.itemId !== "string" ||
          typeof candidate.name !== "string" ||
          !Number.isSafeInteger(candidate.segmentIndex) || candidate.segmentIndex < 0 ||
          typeof candidate.segmentText !== "string" || !candidate.segmentText.trim()) {
        throw new TypeError("Segment candidat invalide");
      }
    }

    if (this.#cacheRevision !== revision) {
      for (const vector of this.#segmentEmbeddings.values()) vector.fill(0);
      this.#segmentEmbeddings.clear();
      this.#cacheRevision = revision;
    }
    if (!query.trim() || !candidates.length) return [];

    const [queryVector] = await this.#embed([`task: search result | query: ${query}`]);
    const missing = candidates.filter(candidate => !this.#segmentEmbeddings.has(segmentKey(candidate)));
    for (const candidate of missing) {
      const [vector] = await this.#embed([`title: ${candidate.name} | text: ${candidate.segmentText}`]);
      if (this.#cacheRevision === revision) {
        this.#segmentEmbeddings.set(segmentKey(candidate), vector);
      }
    }

    const bestByDocument = new Map();
    candidates.forEach((candidate, order) => {
      const score = cosineSimilarity(queryVector, this.#segmentEmbeddings.get(segmentKey(candidate)));
      const documentKey = JSON.stringify([candidate.sourceId, candidate.accountRef, candidate.itemId]);
      const previous = bestByDocument.get(documentKey);
      if (!previous || score > previous.score) {
        bestByDocument.set(documentKey, {
          sourceId: candidate.sourceId,
          accountRef: candidate.accountRef,
          itemId: candidate.itemId,
          name: candidate.name,
          segmentIndex: candidate.segmentIndex,
          segmentText: candidate.segmentText,
          score,
          provenance: candidate.provenance ? structuredClone(candidate.provenance) : null,
          order
        });
      }
    });

    return [...bestByDocument.values()]
      .sort((left, right) => right.score - left.score || left.order - right.order)
      .slice(0, limit)
      .map(({ order, ...candidate }) => candidate);
  }
}
