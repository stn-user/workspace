import { createFaceConsentService } from "../../face-consent.js";
import { createFaceIndexingController } from "../../face-indexing-controller.js";

export function createMemoryStorage() {
  const values = new Map();
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => { values.set(key, value); },
    removeItem: key => { values.delete(key); }
  };
}

export function pngBytes(width, height) {
  const bytes = new Uint8Array(33);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  const view = new DataView(bytes.buffer);
  view.setUint32(16, width);
  view.setUint32(20, height);
  return bytes;
}

export function jpegBytes(width, height) {
  const bytes = new Uint8Array(2 + 18 + 19 + 4);
  const view = new DataView(bytes.buffer);
  bytes.set([0xff, 0xd8, 0xff, 0xe0], 0);
  view.setUint16(4, 16);
  bytes.set([0xff, 0xc0], 20);
  view.setUint16(22, 17);
  bytes[24] = 8;
  view.setUint16(25, height);
  view.setUint16(27, width);
  return bytes;
}

export function addJpegExifOrientation(bytes, orientation) {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || !Number.isInteger(orientation)
    || orientation < 1 || orientation > 8) {
    throw new TypeError("Une image JPEG et une orientation EXIF valide sont requises.");
  }
  const exif = new Uint8Array(32);
  exif.set([0x45, 0x78, 0x69, 0x66, 0, 0, 0x49, 0x49]);
  const exifView = new DataView(exif.buffer);
  exifView.setUint16(8, 42, true);
  exifView.setUint32(10, 8, true);
  exifView.setUint16(14, 1, true);
  exifView.setUint16(16, 0x0112, true);
  exifView.setUint16(18, 3, true);
  exifView.setUint32(20, 1, true);
  exifView.setUint16(24, orientation, true);
  exifView.setUint32(28, 0, true);

  const app1 = new Uint8Array(36);
  app1.set([0xff, 0xe1, 0, 34]);
  app1.set(exif, 4);
  const result = new Uint8Array(bytes.length + app1.length);
  result.set(bytes.subarray(0, 2));
  result.set(app1, 2);
  result.set(bytes.subarray(2), 2 + app1.length);
  return result;
}

/** Descripteurs synthétiques : read() n'est appelé que par le pipeline, et seulement après l'accord. */
export function descriptors(spies, count, offset = 0, size = 1000) {
  return Array.from({ length: count }, (_, index) => {
    const id = `p${offset + index + 1}`;
    return {
      id,
      size,
      type: "image/png",
      async read() {
        spies.reads.push(id);
        spies.order.push(`read:${id}`);
        if (spies.failRead?.has(id)) throw new Error("synthetic read failure");
        return { id, size: spies.actualSize?.(id) ?? size, type: "image/png" };
      }
    };
  });
}

export function createConsentedController({ decision, consent, onAsk, disposeError, maxBytes, prepare } = {}) {
  const spies = {
    reads: [], decodes: [], analyses: [], order: [], profileLoads: 0, disposed: 0,
    failRead: null, failDecode: null, actualSize: null, onAnalyze: null
  };
  const states = [];
  const progress = [];
  const results = [];
  let askImpl = async () => {
    onAsk?.();
    return decision;
  };
  const controller = createFaceIndexingController({
    consent: consent ?? createFaceConsentService({ storage: createMemoryStorage() }),
    ask: (...args) => askImpl(...args),
    analyzer: {
      async analyzeItem(item) {
        spies.analyses.push(item.id);
        spies.order.push(`analyze:${item.id}`);
        await spies.onAnalyze?.(item.id);
        return { itemId: item.id, faces: [] };
      }
    },
    async decodeImage(blob) {
      spies.decodes.push(blob.id);
      spies.order.push(`decode:${blob.id}`);
      if (spies.failDecode?.has(blob.id)) {
        throw Object.assign(new Error("synthetic decode failure"), { code: spies.failDecode.get(blob.id) });
      }
      return { width: 1, height: 1, data: new Uint8ClampedArray(4) };
    },
    async loadProfiles() {
      spies.profileLoads += 1;
      return [];
    },
    ...(prepare === undefined ? {} : { prepare }),
    async dispose() {
      spies.disposed += 1;
      if (disposeError) throw disposeError;
    },
    maxBytes,
    onState: update => states.push(update.state),
    onProgress: update => progress.push(update),
    onResult: entry => results.push(entry)
  });
  return { controller, spies, states, progress, results, setAsk: next => { askImpl = next; } };
}
