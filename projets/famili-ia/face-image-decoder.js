// Bornes techniques provisoires, non mesurées sur appareil (E.5) : voir FACE-023.
export const FACE_DECODE_MAX_EDGE = 2048;
export const FACE_DECODE_MAX_PIXELS = 50_000_000;
const HEADER_BYTES = 256 * 1024;

export class FaceImageError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "FaceImageError";
    this.code = code;
  }
}

function readDimensions(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const isPng = bytes.length >= 24 && [0x89, 0x50, 0x4e, 0x47].every((value, index) => bytes[index] === value);
  if (isPng) return { width: view.getUint32(16), height: view.getUint32(20) };
  if (bytes.length > 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    let offset = 2;
    while (offset + 9 < bytes.length) {
      if (bytes[offset] !== 0xff) return null;
      const marker = bytes[offset + 1];
      if (marker === 0xff) { offset += 1; continue; }
      const length = view.getUint16(offset + 2);
      const isFrame = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
      if (isFrame) return { height: view.getUint16(offset + 5), width: view.getUint16(offset + 7) };
      if (length < 2) return null;
      offset += 2 + length;
    }
  }
  return null;
}

/** Lit largeur et hauteur dans l'en-tête seulement, sans décoder l'image. */
export async function readImageDimensions(blob) {
  const bytes = new Uint8Array(await blob.slice(0, HEADER_BYTES).arrayBuffer());
  const dimensions = readDimensions(bytes);
  if (!dimensions || !(dimensions.width > 0) || !(dimensions.height > 0)) {
    throw new FaceImageError("unreadable-dimensions", "Les dimensions de la photo sont illisibles.");
  }
  return dimensions;
}

/**
 * Décodeur borné : refuse avant décodage une image trop grande, réduit le bord le plus long,
 * ferme le bitmap et renvoie des pixels RGBA dans un buffer transférable.
 */
export function createBoundedImageDecoder({
  maxEdge = FACE_DECODE_MAX_EDGE,
  maxPixels = FACE_DECODE_MAX_PIXELS,
  createBitmap = (blob, options) => createImageBitmap(blob, options),
  createCanvas = (width, height) => new OffscreenCanvas(width, height)
} = {}) {
  return async function decodeImage(blob, { signal } = {}) {
    if (signal?.aborted) throw new DOMException("Décodage arrêté.", "AbortError");
    const { width, height } = await readImageDimensions(blob);
    if (width * height > maxPixels) {
      throw new FaceImageError("too-large", "La photo dépasse la taille maximale décodable.");
    }
    const scale = Math.min(1, maxEdge / Math.max(width, height));
    let bitmap;
    try {
      bitmap = await createBitmap(blob, scale < 1
        ? { resizeWidth: Math.max(1, Math.round(width * scale)), resizeHeight: Math.max(1, Math.round(height * scale)), resizeQuality: "high" }
        : undefined);
    } catch {
      throw new FaceImageError("decode-failed", "La photo n'a pas pu être décodée.");
    }
    try {
      if (signal?.aborted) throw new DOMException("Décodage arrêté.", "AbortError");
      const canvas = createCanvas(bitmap.width, bitmap.height);
      const context = canvas.getContext("2d", { willReadFrequently: true });
      context.drawImage(bitmap, 0, 0);
      const { data } = context.getImageData(0, 0, bitmap.width, bitmap.height);
      return { width: bitmap.width, height: bitmap.height, data };
    } finally {
      bitmap.close?.();
    }
  };
}
