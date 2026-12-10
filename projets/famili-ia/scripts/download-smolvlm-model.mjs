import { createHash } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";

const MODEL_ID = "HuggingFaceTB/SmolVLM-256M-Instruct";
const MODEL_REVISION = "d039ab0d4b9311b617e8ffec1d06c8464364aeb3";
const MODEL_FILES = Object.freeze([
  "README.md",
  "added_tokens.json",
  "chat_template.json",
  "config.json",
  "generation_config.json",
  "merges.txt",
  "preprocessor_config.json",
  "processor_config.json",
  "special_tokens_map.json",
  "tokenizer.json",
  "tokenizer_config.json",
  "vocab.json",
  {
    path: "onnx/decoder_model_merged_q4.onnx",
    size: 86562901,
    sha256: "e3fd81130e30715580cf148398e48e2925b6219bff75e17d2a77add35a363f65"
  },
  {
    path: "onnx/embed_tokens_q4.onnx",
    size: 113541438,
    sha256: "47ed7029703cff586fd719d70251324766a6591c8a58d315076b1781a65fc900"
  },
  {
    path: "onnx/vision_encoder_q4.onnx",
    size: 63784987,
    sha256: "95814e6629ec465e7cf98a44edcee67abc06d41faa0d1acc410cf8a956cab488"
  }
]);

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const visionRoot = resolve(projectRoot, "local-models/vision");
const modelRoot = resolve(visionRoot, MODEL_ID);

async function sha256File(path) {
  const contents = await readFile(path);
  return createHash("sha256").update(contents).digest("hex");
}

async function downloadFile(entry) {
  const file = typeof entry === "string" ? { path: entry } : entry;
  const destination = resolve(modelRoot, file.path);
  await mkdir(dirname(destination), { recursive: true });

  if (file.sha256 && (await stat(destination).catch(() => null))?.size === file.size &&
      await sha256File(destination) === file.sha256) {
    console.log(`Vérifié localement : ${file.path}`);
    return { path: file.path, size: file.size, sha256: file.sha256 };
  }

  const url = `https://huggingface.co/${MODEL_ID}/resolve/${MODEL_REVISION}/${file.path}`;
  const response = await fetch(url, { signal: AbortSignal.timeout(600000) });
  if (!response.ok || !response.body) {
    throw new Error(`Téléchargement impossible pour ${file.path} : HTTP ${response.status}`);
  }

  const temporary = `${destination}.download`;
  const hash = createHash("sha256");
  let downloadedBytes = 0;
  const hashingStream = new Transform({
    transform(chunk, encoding, callback) {
      downloadedBytes += chunk.length;
      hash.update(chunk);
      callback(null, chunk);
    }
  });
  try {
    await pipeline(Readable.fromWeb(response.body), hashingStream, createWriteStream(temporary));
    const actualHash = hash.digest("hex");
    if (file.size !== undefined && downloadedBytes !== file.size) {
      throw new Error(`Taille inattendue pour ${file.path} : ${downloadedBytes} au lieu de ${file.size} octets.`);
    }
    if (file.sha256 && actualHash !== file.sha256) {
      throw new Error(`SHA-256 inattendu pour ${file.path} : ${actualHash}`);
    }
    await rename(temporary, destination);
    console.log(`Téléchargé et vérifié : ${file.path} (${downloadedBytes} octets)`);
    return { path: file.path, size: downloadedBytes, sha256: actualHash };
  } catch (error) {
    await rm(temporary, { force: true });
    throw error;
  }
}

const downloaded = [];
for (const file of MODEL_FILES) downloaded.push(await downloadFile(file));

const manifest = {
  modelId: MODEL_ID,
  revision: MODEL_REVISION,
  license: "apache-2.0",
  modelCard: `https://huggingface.co/${MODEL_ID}/tree/${MODEL_REVISION}`,
  downloadedAt: new Date().toISOString(),
  files: downloaded
};
await mkdir(visionRoot, { recursive: true });
await writeFile(resolve(visionRoot, "smolvlm-manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`Modèle local prêt : ${modelRoot}`);
