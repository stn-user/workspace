import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import {
  createSyntheticFaceImage,
  duplicateSyntheticImageHorizontally
} from "../tests/fixtures/synthetic-face-image.js";

const imageCount = 50;
const imageWidth = 64;
const imageHeight = 64;
const positiveImageCount = 25;
const manifestName = "manifest.json";
const palette = [
  [24, 58, 84],
  [47, 105, 117],
  [219, 157, 73],
  [235, 222, 190]
];

function parseArguments(args) {
  let verifyOnly = false;
  let version = "v1";
  let outputDirectory = null;
  for (let index = 0; index < args.length; index += 1) {
    if (args[index] === "--verify") {
      verifyOnly = true;
    } else if (args[index] === "--version" && args[index + 1]) {
      version = args[index + 1];
      index += 1;
    } else if (args[index] === "--out" && args[index + 1]) {
      outputDirectory = args[index + 1];
      index += 1;
    } else {
      throw new Error(`Argument non reconnu : ${args[index]}`);
    }
  }
  if (!["v1", "v2"].includes(version)) {
    throw new Error(`Version de fixtures non reconnue : ${version}`);
  }
  return { verifyOnly, outputDirectory, version };
}

function createPixels(imageNumber) {
  const pixels = Buffer.alloc(imageWidth * imageHeight * 4);
  let randomState = (0x9e3779b9 ^ imageNumber) >>> 0;
  const colors = [];
  for (let index = 0; index < 64; index += 1) {
    randomState ^= randomState << 13;
    randomState ^= randomState >>> 17;
    randomState ^= randomState << 5;
    colors.push(palette[(randomState >>> 0) % palette.length]);
  }

  for (let y = 0; y < imageHeight; y += 1) {
    for (let x = 0; x < imageWidth; x += 1) {
      const color = colors[Math.floor(y / 8) * 8 + Math.floor(x / 8)];
      const offset = (y * imageWidth + x) * 4;
      pixels[offset] = color[0];
      pixels[offset + 1] = color[1];
      pixels[offset + 2] = color[2];
      pixels[offset + 3] = 255;
    }
  }
  return pixels;
}

function adler32(buffer) {
  let first = 1;
  let second = 0;
  for (const byte of buffer) {
    first = (first + byte) % 65521;
    second = (second + first) % 65521;
  }
  return ((second << 16) | first) >>> 0;
}

function createStoredZlibStream(buffer) {
  const blocks = [Buffer.from([0x78, 0x01])];
  for (let offset = 0; offset < buffer.length;) {
    const blockLength = Math.min(0xffff, buffer.length - offset);
    const finalBlock = offset + blockLength === buffer.length;
    const length = Buffer.alloc(2);
    length.writeUInt16LE(blockLength, 0);
    const inverseLength = Buffer.alloc(2);
    inverseLength.writeUInt16LE((~blockLength) & 0xffff, 0);
    blocks.push(
      Buffer.from([finalBlock ? 0x01 : 0x00]),
      length,
      inverseLength,
      buffer.subarray(offset, offset + blockLength)
    );
    offset += blockLength;
  }
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(adler32(buffer), 0);
  blocks.push(checksum);
  return Buffer.concat(blocks);
}

const crcTable = Array.from({ length: 256 }, (_, value) => {
  let crc = value;
  for (let bit = 0; bit < 8; bit += 1) {
    crc = (crc & 1) ? (0xedb88320 ^ (crc >>> 1)) : (crc >>> 1);
  }
  return crc >>> 0;
});

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function createChunk(type, data) {
  const typeBytes = Buffer.from(type, "ascii");
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([typeBytes, data])), 0);
  return Buffer.concat([length, typeBytes, data, checksum]);
}

function createPng(width, height, pixelData) {
  const pixels = Buffer.from(pixelData.buffer, pixelData.byteOffset, pixelData.byteLength);
  const scanlines = Buffer.alloc(height * (1 + width * 4));
  for (let y = 0; y < height; y += 1) {
    const scanlineOffset = y * (1 + width * 4);
    scanlines[scanlineOffset] = 0;
    pixels.copy(scanlines, scanlineOffset + 1, y * width * 4, (y + 1) * width * 4);
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    createChunk("IHDR", header),
    createChunk("IDAT", createStoredZlibStream(scanlines)),
    createChunk("IEND", Buffer.alloc(0))
  ]);
}

function sha256(buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}

function createV1Dataset() {
  const files = Array.from({ length: imageCount }, (_, index) => {
    const name = `synthetic-${String(index + 1).padStart(3, "0")}.png`;
    const bytes = createPng(imageWidth, imageHeight, createPixels(index + 1));
    return { name, bytes, size: bytes.length, sha256: sha256(bytes) };
  });
  const manifest = {
    dataset: "famili-ia-face-e5-synthetic-v1",
    generator: "scripts/generate-face-e5-fixtures.mjs",
    format: "PNG RGBA 8-bit, 64x64, abstract 8x8-cell mosaic",
    algorithm: "fixed xorshift32 seeds and palette; PNG stored-DEFLATE blocks; no timestamps or metadata",
    imageCount,
    files: files.map(({ name, size, sha256: digest }) => ({ name, size, sha256: digest }))
  };
  return {
    files,
    manifestBytes: Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`, "utf8")
  };
}

function createV2Dataset() {
  const facePair = duplicateSyntheticImageHorizontally(createSyntheticFaceImage());
  const positiveBytes = createPng(facePair.width, facePair.height, facePair.data);
  const files = Array.from({ length: imageCount }, (_, index) => {
    const name = `synthetic-${String(index + 1).padStart(3, "0")}.png`;
    const kind = index < imageCount - positiveImageCount
      ? "abstract-no-face"
      : "procedural-two-face-pair";
    const bytes = kind === "abstract-no-face"
      ? createPng(imageWidth, imageHeight, createPixels(index + 1))
      : positiveBytes;
    return { name, kind, bytes, size: bytes.length, sha256: sha256(bytes) };
  });
  const manifest = {
    dataset: "famili-ia-face-e5-synthetic-v2",
    generator: "scripts/generate-face-e5-fixtures.mjs",
    format: "PNG RGBA 8-bit; 25 abstract 64x64 mosaics and 25 procedural 640x320 two-face pairs",
    algorithm: "fixed xorshift32 seeds for mosaics; procedural face pixels from tests/fixtures/synthetic-face-image.js; stored-DEFLATE PNG blocks; no timestamps or metadata",
    imageCount,
    composition: {
      abstractNoFace: imageCount - positiveImageCount,
      proceduralTwoFacePair: positiveImageCount,
      note: "The repeated procedural pair exercises face detection and SFace throughput; it is not an identity-quality or representative-photo corpus."
    },
    files: files.map(({ name, kind, size, sha256: digest }) => ({ name, kind, size, sha256: digest }))
  };
  return {
    files,
    manifestBytes: Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`, "utf8")
  };
}

function createDataset(version) {
  return version === "v1" ? createV1Dataset() : createV2Dataset();
}

async function verifyDataset(outputDirectory, dataset) {
  const expectedNames = [...dataset.files.map(file => file.name), manifestName].sort();
  const actualNames = (await readdir(outputDirectory)).sort();
  if (JSON.stringify(actualNames) !== JSON.stringify(expectedNames)) {
    throw new Error(`Contenu inattendu dans ${outputDirectory}; aucun fichier n'a été remplacé.`);
  }

  for (const file of dataset.files) {
    const actual = await readFile(join(outputDirectory, file.name));
    if (!actual.equals(file.bytes)) {
      throw new Error(`Empreinte ou octets différents pour ${file.name}.`);
    }
  }
  const actualManifest = await readFile(join(outputDirectory, manifestName));
  if (!actualManifest.equals(dataset.manifestBytes)) {
    throw new Error("Le manifeste diffère du jeu généré; aucun fichier n'a été remplacé.");
  }
}

async function main() {
  const {
    verifyOnly,
    outputDirectory: requestedDirectory,
    version
  } = parseArguments(process.argv.slice(2));
  const localAppData = process.env.LOCALAPPDATA;
  if (!requestedDirectory && !localAppData) {
    throw new Error("Définir LOCALAPPDATA ou fournir --out <dossier>.");
  }
  const outputDirectory = resolve(requestedDirectory
    ?? join(localAppData, "FamiliIA", `face-e5-fixtures-${version}`));
  const dataset = createDataset(version);

  if (verifyOnly) {
    await verifyDataset(outputDirectory, dataset);
    console.log(`Vérifié : ${imageCount} fixtures identiques à leur génération déterministe dans ${outputDirectory}`);
    return;
  }

  await mkdir(outputDirectory, { recursive: true });
  try {
    await verifyDataset(outputDirectory, dataset);
    console.log(`Déjà présent et vérifié : ${outputDirectory}`);
    return;
  } catch (error) {
    const existing = await readdir(outputDirectory);
    if (existing.length > 0) {
      throw new Error(`Le dossier existe et n'est pas le jeu attendu : ${outputDirectory}. Aucun fichier n'a été remplacé. ${error.message}`);
    }
  }

  for (const file of dataset.files) {
    await writeFile(join(outputDirectory, file.name), file.bytes, { flag: "wx" });
  }
  await writeFile(join(outputDirectory, manifestName), dataset.manifestBytes, { flag: "wx" });
  await verifyDataset(outputDirectory, dataset);
  console.log(`Généré et vérifié : ${imageCount} fixtures synthétiques dans ${outputDirectory}`);
  console.log(`Manifeste SHA-256 : ${join(outputDirectory, manifestName)}`);
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
