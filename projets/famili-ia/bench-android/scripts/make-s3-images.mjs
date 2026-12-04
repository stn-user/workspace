// Génère des PNG synthétiques de tailles croissantes pour S3 (aucune photo, motif de dégradé).
// Sortie : bench-android/web/generated/ (ignoré par Git) + manifeste. Flux ligne par ligne : mémoire bornée.
import { createWriteStream, mkdirSync, writeFileSync } from "node:fs";
import { createDeflate, crc32 } from "node:zlib";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { once } from "node:events";

const outputDirectory = fileURLToPath(new URL("../web/generated/", import.meta.url));
mkdirSync(outputDirectory, { recursive: true });

// 4:3 ; la dernière taille dépasse volontairement la borne de 50 millions de pixels (refus attendu avant décodage).
const SIZES = [
  { label: "0.8mp", width: 1024, height: 768 },
  { label: "2mp", width: 1600, height: 1200 },
  { label: "4mp", width: 2400, height: 1800 },
  { label: "12mp", width: 4000, height: 3000 },
  { label: "24mp", width: 5600, height: 4200 },
  { label: "50mp", width: 8000, height: 6250 },
  { label: "52mp", width: 8250, height: 6300 }
];

function chunk(type, data) {
  const typeBuffer = Buffer.from(type, "ascii");
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])));
  return Buffer.concat([length, typeBuffer, data, crc]);
}

async function writePng({ label, width, height }) {
  const file = `s3-${label}.png`;
  const stream = createWriteStream(join(outputDirectory, file));
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 2, 0, 0, 0], 8); // 8 bits, RGB, sans entrelacement
  stream.write(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  stream.write(chunk("IHDR", header));

  const deflate = createDeflate({ level: 6 });
  const compressed = [];
  deflate.on("data", data => compressed.push(data));
  const row = Buffer.alloc(1 + width * 3);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = 1 + x * 3;
      // Blocs de 16 pixels : motif synthétique qui reste compressible (fichiers de taille réaliste).
      row[offset] = ((x >> 4) * 7 + (y >> 4) * 3) & 255;
      row[offset + 1] = ((y >> 4) * 11 + (x >> 5)) & 255;
      row[offset + 2] = (((x + y) >> 4) * 5) & 255;
    }
    if (!deflate.write(row)) await once(deflate, "drain");
  }
  deflate.end();
  await once(deflate, "end");
  stream.write(chunk("IDAT", Buffer.concat(compressed)));
  stream.write(chunk("IEND", Buffer.alloc(0)));
  stream.end();
  await once(stream, "finish");
  return { file, width, height, megapixels: Math.round(width * height / 1e5) / 10, bytes: Buffer.concat(compressed).length };
}

const manifest = [];
for (const size of SIZES) manifest.push(await writePng(size));
writeFileSync(join(outputDirectory, "s3-manifest.json"), JSON.stringify(manifest, null, 2));
console.log(`S3 : ${manifest.length} images synthétiques générées dans ${outputDirectory}`);
