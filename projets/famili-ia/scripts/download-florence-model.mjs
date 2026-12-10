import { createHash } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";

const MODEL_ID = "onnx-community/Florence-2-base-ft";
const MODEL_REVISION = "e88a44eaf3791a35eae0c5a47b3dbcd36e67eb6f";
const MODEL_FILES = Object.freeze([
  "README.md",
  "added_tokens.json",
  "config.json",
  "generation_config.json",
  "merges.txt",
  "preprocessor_config.json",
  "special_tokens_map.json",
  "tokenizer.json",
  "tokenizer_config.json",
  "vocab.json",
  { path: "onnx/decoder_model_merged_q4.onnx", size: 64393474, sha256: "be7a2f33e65f8d65538024772fda4d1c5a7752d60a7159aadf53f9f4798b90fa" },
  { path: "onnx/decoder_with_past_model_q4.onnx", size: 59516061, sha256: "835f917f23510cf936efdac41afdfe05d931e35766abfec449c93eb653b8f5a5" },
  { path: "onnx/embed_tokens_q4.onnx", size: 157560063, sha256: "f972f338dedea6b67e10e87aacc0dfd4e247f1e18c60d3911af9e6b9edb68f32" },
  { path: "onnx/encoder_model_q4.onnx", size: 30058778, sha256: "34b17bcf191dacb79bd482b94bad5cf1ba39bc770f6a4c9ae26f28b89c235e4b" },
  { path: "onnx/vision_encoder_q4.onnx", size: 81236858, sha256: "8f211dfc176996d14e24d551f8e02530de781dd8b30d9e7d35b69b7c2d0340ce" }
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
  license: "MIT",
  modelCard: `https://huggingface.co/${MODEL_ID}/tree/${MODEL_REVISION}`,
  downloadedAt: new Date().toISOString(),
  files: downloaded
};
await mkdir(visionRoot, { recursive: true });
await writeFile(resolve(visionRoot, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`Modèle local prêt : ${modelRoot}`);
