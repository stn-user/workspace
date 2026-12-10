import { createHash } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";

const MODEL_ID = "onnx-community/siglip2-base-patch16-224-ONNX";
const MODEL_REVISION = "dedd1e35000301332db9d8d769b3c0f9d5af72ad";
const MODEL_FILES = Object.freeze([
  { path: "config.json", size: 435 },
  { path: "preprocessor_config.json", size: 394 },
  { path: "special_tokens_map.json", size: 636 },
  {
    path: "tokenizer.json",
    size: 34363039,
    sha256: "cb9140fae3ac5122c972d37adf83e1248471a38147ad76f8215c8872c6fd8322"
  },
  { path: "tokenizer_config.json", size: 47240 },
  {
    path: "onnx/model_q4f16.onnx",
    size: 497418715,
    sha256: "ef4b14e8f224b5f54e313e5942484af3adc13118442b9fa7fa9c9cc79759fae5"
  }
]);

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const modelRoot = resolve(projectRoot, "local-models/siglip2", MODEL_ID);

async function sha256File(path) {
  const contents = await readFile(path);
  return createHash("sha256").update(contents).digest("hex");
}

async function downloadFile(file) {
  const destination = resolve(modelRoot, file.path);
  await mkdir(dirname(destination), { recursive: true });

  if ((await stat(destination).catch(() => null))?.size === file.size &&
      (!file.sha256 || await sha256File(destination) === file.sha256)) {
    console.log(`Vérifié localement : ${file.path}`);
    return { path: file.path, size: file.size, sha256: await sha256File(destination) };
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
    if (downloadedBytes !== file.size) {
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

const files = [];
for (const file of MODEL_FILES) files.push(await downloadFile(file));

const manifest = {
  modelId: MODEL_ID,
  revision: MODEL_REVISION,
  license: "apache-2.0",
  quantization: "q4f16",
  files
};
await writeFile(resolve(modelRoot, "poc-manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`SigLIP 2 POC prêt : ${modelRoot}`);
