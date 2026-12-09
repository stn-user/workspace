import { createHash } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, mkdtemp, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

const projectRoot = fileURLToPath(new URL("../", import.meta.url));
const targetRoot = resolve(projectRoot, "local-models/embeddinggemma");
const revision = "5090578d9565bb06545b4552f76e6bc2c93e4a66";
const repository = "onnx-community/embeddinggemma-300m-ONNX";
const assets = [
  { path: "added_tokens.json", size: 35, sha1: "e17bde03d42feda32d1abfca6d3b598b9a020df7" },
  { path: "config.json", size: 1765, sha1: "edb6342fb0d447a42960920034c773ddd6ed6d55" },
  { path: "special_tokens_map.json", size: 662, sha1: "1a6193244714d3d78be48666cb02cdbfac62ad86" },
  { path: "tokenizer.json", size: 20323312, sha256: "4dda02faaf32bc91031dc8c88457ac272b00c1016cc679757d1c441b248b9c47" },
  { path: "tokenizer.model", size: 4689074, sha256: "1299c11d7cf632ef3b4e11937501358ada021bbdf7c47638d13c0ee982f2e79c" },
  { path: "tokenizer_config.json", size: 1156830, sha1: "73b499ae604d0bcbeb2889639a42f46462e9d372" },
  { path: "onnx/model_q4.onnx", size: 519322, sha256: "ad1dfee81a70f7944b9b9d1cc6e48075b832881cf33fab2f2b248be78f3f0043" },
  { path: "onnx/model_q4.onnx_data", size: 196725760, sha256: "599962c3143b040de2dd05e5975be3e9091dd067cacc6a8f7186e3203bab9e02" }
];

function gitBlobSha1(buffer) {
  return createHash("sha1")
    .update(`blob ${buffer.length}\0`)
    .update(buffer)
    .digest("hex");
}

async function validateAsset(path, asset) {
  const fileStat = await stat(path);
  if (fileStat.size !== asset.size) throw new Error(`Taille incorrecte pour ${asset.path}`);

  const hash = createHash(asset.sha256 ? "sha256" : "sha1");
  if (asset.sha256) {
    for await (const chunk of createReadStream(path)) hash.update(chunk);
    if (hash.digest("hex") !== asset.sha256) throw new Error(`SHA-256 incorrect pour ${asset.path}`);
  } else {
    const buffer = await readFile(path);
    if (gitBlobSha1(buffer) !== asset.sha1) throw new Error(`Empreinte Git incorrecte pour ${asset.path}`);
  }
}

async function downloadAsset(asset, temporaryRoot) {
  const destination = join(targetRoot, asset.path);
  try {
    await validateAsset(destination, asset);
    console.log(`Déjà vérifié : ${asset.path}`);
    return;
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  const url = `https://huggingface.co/${repository}/resolve/${revision}/${asset.path}?download=true`;
  const response = await fetch(url);
  if (!response.ok || !response.body) {
    throw new Error(`Téléchargement impossible pour ${asset.path} (HTTP ${response.status})`);
  }
  const temporaryPath = join(temporaryRoot, asset.path.replaceAll("/", "_"));
  await pipeline(Readable.fromWeb(response.body), createWriteStream(temporaryPath, { flags: "wx" }));
  await validateAsset(temporaryPath, asset);
  await mkdir(dirname(destination), { recursive: true });
  await rename(temporaryPath, destination);
  console.log(`Téléchargé et vérifié : ${asset.path}`);
}

const temporaryRoot = await mkdtemp(join(tmpdir(), "famili-ia-embeddinggemma-"));
try {
  for (const asset of assets) await downloadAsset(asset, temporaryRoot);
  const noticePath = resolve(projectRoot, "public/licenses/EmbeddingGemma-NOTICE.txt");
  try {
    await readFile(noticePath, "utf8");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    await mkdir(dirname(noticePath), { recursive: true });
    await writeFile(noticePath, "Gemma is provided under and subject to the Gemma Terms of Use found at https://ai.google.dev/gemma/terms\n", { flag: "wx" });
  }
  console.log(`Modèle local installé et vérifié : ${relative(projectRoot, targetRoot)}`);
} finally {
  await rm(temporaryRoot, { recursive: true, force: true });
}
