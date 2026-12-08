import assert from "node:assert/strict";
import test from "node:test";
import {
  createBoundedImageDecoder,
  FaceImageError,
  readImageDimensions
} from "../face-image-decoder.js";
import { createFacePhotoSource } from "../face-photo-source.js";
import { createFaceConsentService, FaceConsentError } from "../face-consent.js";
import {
  createConsentedController,
  createMemoryStorage,
  descriptors,
  addJpegExifOrientation,
  jpegBytes,
  pngBytes
} from "./helpers/face-indexing-fixtures.js";

test("sans accord, aucune lecture, décodage, profil ni analyse", async () => {
  for (const decision of ["refused", undefined, "granted "]) {
    const ctx = createConsentedController({ decision });
    ctx.controller.addSelection(descriptors(ctx.spies, 3));
    assert.equal(ctx.spies.reads.length, 0);
    await assert.rejects(ctx.controller.start({ taskId: "t1" }), FaceConsentError);
    assert.deepEqual(
      [ctx.spies.reads, ctx.spies.decodes, ctx.spies.profileLoads, ctx.spies.analyses, ctx.controller.state],
      [[], [], 0, [], "refused"]
    );
    assert.equal(ctx.spies.disposed, 1);
  }
});

test("aucun fichier n'est lu pendant la sélection ni pendant la demande d'accord", async () => {
  const ctx = createConsentedController({ decision: "granted" });
  ctx.controller.addSelection(descriptors(ctx.spies, 2));
  ctx.controller.addSelection(descriptors(ctx.spies, 2, 2));
  let readsWhenAsked = null;
  ctx.setAsk(async () => { readsWhenAsked = ctx.spies.reads.length; return "granted"; });
  assert.equal(ctx.controller.selectedCount, 4);
  const summary = await ctx.controller.start({ taskId: "t1" });
  assert.equal(readsWhenAsked, 0);
  assert.deepEqual(ctx.spies.reads, ["p1", "p2", "p3", "p4"]);
  assert.equal(summary.completed, 4);
  assert.equal(ctx.controller.state, "completed");
});

test("prepare intervient après l'accord et avant la première lecture", async () => {
  const events = [];
  let resolveAsk;
  let resolveAskReached;
  const askReached = new Promise(resolve => { resolveAskReached = resolve; });
  const ctx = createConsentedController({
    decision: "granted",
    prepare: async ({ signal }) => {
      events.push("prepare");
      assert.equal(signal.aborted, false);
    }
  });
  const [descriptor] = descriptors(ctx.spies, 1);
  const read = descriptor.read;
  descriptor.read = async () => {
    events.push("read");
    return read();
  };
  ctx.controller.addSelection([descriptor]);
  ctx.setAsk(async () => {
    events.push("ask");
    resolveAskReached();
    return new Promise(resolve => { resolveAsk = resolve; });
  });

  const task = ctx.controller.start({ taskId: "t1" });
  await askReached;
  assert.deepEqual(events, ["ask"]);
  assert.deepEqual(ctx.spies.reads, []);
  assert.equal(ctx.controller.state, "awaiting-consent");

  resolveAsk("granted");
  await task;
  assert.deepEqual(events, ["ask", "prepare", "read"]);
  assert.deepEqual(ctx.spies.order, ["read:p1", "decode:p1", "analyze:p1"]);
});

test("un refus ne prépare jamais l'analyseur et ne lit aucun descripteur", async () => {
  let prepareCalls = 0;
  const ctx = createConsentedController({
    decision: "refused",
    prepare: async () => { prepareCalls += 1; }
  });
  ctx.controller.addSelection(descriptors(ctx.spies, 1));

  await assert.rejects(ctx.controller.start({ taskId: "t1" }), FaceConsentError);

  assert.equal(prepareCalls, 0);
  assert.deepEqual(ctx.spies.reads, []);
  assert.equal(ctx.spies.disposed, 1);
  assert.equal(ctx.controller.selectedCount, 0);
});

test("une erreur de préparation échoue la tâche et libère source et ressources", async () => {
  const prepareError = new Error("worker initialization failed");
  const ctx = createConsentedController({
    decision: "granted",
    prepare: async () => { throw prepareError; }
  });
  ctx.controller.addSelection(descriptors(ctx.spies, 1));

  await assert.rejects(ctx.controller.start({ taskId: "t1" }), error => error === prepareError);

  assert.equal(ctx.controller.state, "failed");
  assert.deepEqual(ctx.spies.reads, []);
  assert.equal(ctx.spies.profileLoads, 0);
  assert.equal(ctx.spies.disposed, 1);
  assert.equal(ctx.controller.selectedCount, 0);
  assert.equal(ctx.controller.selectedBytes, 0);
  assert.equal(ctx.controller.cleanupError, null);
});

test("les photos sont traitées une à une, les profils chargés une seule fois après l'accord", async () => {
  const ctx = createConsentedController({ decision: "granted" });
  ctx.controller.addSelection(descriptors(ctx.spies, 3));
  await ctx.controller.start({ taskId: "t1" });
  assert.deepEqual(ctx.spies.order, [
    "read:p1", "decode:p1", "analyze:p1", "read:p2", "decode:p2", "analyze:p2", "read:p3", "decode:p3", "analyze:p3"
  ]);
  assert.equal(ctx.spies.profileLoads, 1);
  assert.deepEqual(ctx.progress.at(-1), { total: 3, completed: 3, currentItemId: "p3" });
  assert.equal(ctx.spies.disposed, 1);
  assert.deepEqual(ctx.states, ["selecting", "awaiting-consent", "running", "completed"]);
});

test("annuler pendant une analyse la laisse finir sans lire ni décoder la photo suivante", async () => {
  const ctx = createConsentedController({ decision: "granted" });
  ctx.controller.addSelection(descriptors(ctx.spies, 3));
  ctx.spies.onAnalyze = async id => { if (id === "p1") ctx.controller.cancel(); await Promise.resolve(); };
  await assert.rejects(ctx.controller.start({ taskId: "t1" }), error => error.status === "cancelled");
  assert.deepEqual(ctx.spies.reads, ["p1"]);
  assert.deepEqual(ctx.spies.decodes, ["p1"]);
  assert.deepEqual(ctx.spies.analyses, ["p1"]);
  assert.equal(ctx.results.length, 0);
  assert.equal(ctx.controller.state, "cancelled");
  assert.equal(ctx.spies.disposed, 1);
});

test("annuler avant le premier élément n'ouvre aucun fichier", async () => {
  const ctx = createConsentedController({ decision: "granted" });
  ctx.controller.addSelection(descriptors(ctx.spies, 2));
  ctx.setAsk(async () => { ctx.controller.cancel(); return "granted"; });
  await assert.rejects(ctx.controller.start({ taskId: "t1" }));
  assert.deepEqual([ctx.spies.reads, ctx.spies.decodes, ctx.spies.analyses], [[], [], []]);
  assert.equal(ctx.spies.profileLoads, 0);
});

test("une erreur de lecture ou de décodage ignore la photo, signalée sans nom ni contenu", async () => {
  const ctx = createConsentedController({ decision: "granted" });
  ctx.controller.addSelection(descriptors(ctx.spies, 4));
  ctx.spies.failRead = new Set(["p2"]);
  ctx.spies.failDecode = new Map([["p3", "too-large"]]);
  const summary = await ctx.controller.start({ taskId: "t1" });
  assert.equal(summary.skipped, 2);
  assert.deepEqual(ctx.results.map(entry => entry.result.status ?? "analyzed"), ["analyzed", "skipped", "skipped", "analyzed"]);
  assert.deepEqual(ctx.results.filter(entry => entry.result.status === "skipped").map(entry => entry.result.reason), ["read-failed", "too-large"]);
  assert.deepEqual(ctx.spies.analyses, ["p1", "p4"]);
});

test("une panne de l'analyseur termine la tâche en échec et libère les ressources", async () => {
  const ctx = createConsentedController({ decision: "granted" });
  ctx.controller.addSelection(descriptors(ctx.spies, 3));
  ctx.spies.onAnalyze = async id => { if (id === "p2") throw new Error("worker failure"); };
  await assert.rejects(ctx.controller.start({ taskId: "t1" }), /worker failure/);
  assert.equal(ctx.controller.state, "failed");
  assert.deepEqual(ctx.spies.reads, ["p1", "p2"]);
  assert.equal(ctx.spies.disposed, 1);
});

test("un échec de libération est exposé sans masquer le résultat de la tâche", async () => {
  const ctx = createConsentedController({ decision: "granted", disposeError: new Error("close failed") });
  ctx.controller.addSelection(descriptors(ctx.spies, 1));
  await ctx.controller.start({ taskId: "t1" });
  assert.equal(ctx.controller.state, "completed");
  assert.equal(ctx.controller.cleanupError.message, "close failed");
});

test("un contrôleur ne sert qu'une tâche ; une nouvelle tâche redemande l'accord", async () => {
  const storage = createMemoryStorage();
  const consent = createFaceConsentService({ storage });
  let asked = 0;
  const first = createConsentedController({ decision: "granted", consent, onAsk: () => { asked += 1; } });
  first.controller.addSelection(descriptors(first.spies, 1));
  await first.controller.start({ taskId: "t1" });
  await assert.rejects(first.controller.start({ taskId: "t1" }), error => error.code === "already-used");
  assert.throws(() => first.controller.addSelection(descriptors(first.spies, 1)), error => error.code === "already-started");

  const second = createConsentedController({ decision: "refused", consent, onAsk: () => { asked += 1; } });
  second.controller.addSelection(descriptors(second.spies, 1));
  await assert.rejects(second.controller.start({ taskId: "t2" }), FaceConsentError);
  assert.equal(asked, 2);
  assert.deepEqual(second.spies.reads, []);
});

test("une sélection vide est refusée sans demander d'accord", async () => {
  const ctx = createConsentedController({ decision: "granted" });
  let asked = false;
  ctx.setAsk(async () => { asked = true; return "granted"; });
  await assert.rejects(ctx.controller.start({ taskId: "t1" }), error => error.code === "empty-selection");
  assert.equal(asked, false);
});

test("la tâche n'utilise ni réseau ni Qwen", async () => {
  const originalFetch = globalThis.fetch;
  let networkCalls = 0;
  globalThis.fetch = () => { networkCalls += 1; throw new Error("network forbidden"); };
  try {
    const ctx = createConsentedController({ decision: "granted" });
    ctx.controller.addSelection(descriptors(ctx.spies, 2));
    await ctx.controller.start({ taskId: "t1" });
    assert.equal(networkCalls, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("la source cumule les sélections, applique le plafond par tâche et refuse sans lire", () => {
  const spies = { reads: [], order: [] };
  const source = createFacePhotoSource({ maxBytes: 100, maxFileBytes: 60 });
  const make = (id, size, type = "image/jpeg") => ({ id, size, type, read: async () => { spies.reads.push(id); } });

  assert.deepEqual(source.addSelection([make("a", 40), make("b", 50)]), { added: 2, rejected: [] });
  const second = source.addSelection([
    make("c", 20), make("a", 10), make("d", 5, "image/gif"), make("e", 0), make("f", 61), make("g", 5), null
  ]);
  assert.equal(second.added, 1);
  assert.deepEqual(second.rejected, [
    { id: "c", code: "task-size-limit" },
    { id: "a", code: "duplicate" },
    { id: "d", code: "unsupported-type" },
    { id: "e", code: "invalid-size" },
    { id: "f", code: "invalid-size" },
    { id: null, code: "invalid-descriptor" }
  ]);
  assert.equal(source.count, 3);
  assert.equal(source.totalBytes, 95);
  assert.equal(source.seal(), 3);
  assert.throws(() => source.addSelection([]), error => error.code === "sealed");
  assert.deepEqual(spies.reads, []);
  source.release();
  assert.equal(source.count, 0);
});

test("la source accepte plus de cinq photos par tâche", () => {
  const source = createFacePhotoSource();
  const batch = Array.from({ length: 12 }, (_, index) => ({ id: `p${index}`, size: 1000, type: "image/png", read: async () => {} }));
  assert.equal(source.addSelection(batch).added, 12);
});

test("le plafond réel est vérifié à la lecture même si la taille déclarée est fausse", async () => {
  const ctx = createConsentedController({ decision: "granted", maxBytes: 3000 });
  ctx.controller.addSelection(descriptors(ctx.spies, 3, 0, 1000));
  ctx.spies.actualSize = id => (id === "p2" ? 1500 : 1000);
  const summary = await ctx.controller.start({ taskId: "t1" });
  assert.equal(summary.skipped, 1);
  assert.deepEqual(ctx.results.filter(entry => entry.result.status === "skipped").map(entry => entry.result.reason), ["size-mismatch"]);
});

test("les dimensions sont lues dans l'en-tête PNG et JPEG sans décodage", async () => {
  assert.deepEqual(await readImageDimensions(new Blob([pngBytes(640, 480)])), { width: 640, height: 480 });
  assert.deepEqual(await readImageDimensions(new Blob([jpegBytes(1024, 768)])), { width: 1024, height: 768 });
  await assert.rejects(readImageDimensions(new Blob([new Uint8Array(40)])), error => error.code === "unreadable-dimensions");
  await assert.rejects(readImageDimensions(new Blob([jpegBytes(0, 10)])), FaceImageError);
});

test("le redimensionnement borné utilise les dimensions après orientation EXIF", async () => {
  const calls = [];
  const decoder = createBoundedImageDecoder({
    maxEdge: 100,
    createBitmap: async (_blob, options) => {
      calls.push(options);
      return {
        width: options.resizeWidth,
        height: options.resizeHeight,
        close() {}
      };
    },
    createCanvas: (width, height) => ({
      getContext: () => ({
        drawImage() {},
        getImageData: () => ({ data: new Uint8ClampedArray(width * height * 4) })
      })
    })
  });
  const decoded = await decoder(new Blob([addJpegExifOrientation(jpegBytes(400, 200), 6)]));
  assert.deepEqual([decoded.width, decoded.height], [50, 100]);
  assert.equal(calls[0].imageOrientation, "from-image");
  assert.equal(calls[0].resizeWidth, 50);
  assert.equal(calls[0].resizeHeight, 100);
  assert.throws(() => createBoundedImageDecoder({ imageOrientation: "none" }), TypeError);
});

test("le décodeur refuse une image trop grande avant tout décodage et réduit les grandes images", async () => {
  const calls = { bitmap: [], closed: 0 };
  const bitmap = (width, height) => ({ width, height, close: () => { calls.closed += 1; } });
  const decoder = createBoundedImageDecoder({
    maxEdge: 100,
    maxPixels: 100_000,
    createBitmap: async (_blob, options) => {
      calls.bitmap.push(options);
      return options ? bitmap(options.resizeWidth, options.resizeHeight) : bitmap(50, 40);
    },
    createCanvas: (width, height) => ({
      getContext: () => ({
        drawImage() {},
        getImageData: () => ({ data: new Uint8ClampedArray(width * height * 4) })
      })
    })
  });

  await assert.rejects(decoder(new Blob([pngBytes(1000, 1000)])), error => error.code === "too-large");
  assert.equal(calls.bitmap.length, 0);

  const reduced = await decoder(new Blob([pngBytes(400, 200)]));
  assert.deepEqual([reduced.width, reduced.height, reduced.data.length], [100, 50, 100 * 50 * 4]);
  assert.equal(calls.bitmap[0].resizeWidth, 100);
  const small = await decoder(new Blob([pngBytes(50, 40)]));
  assert.deepEqual([small.width, small.height], [50, 40]);
  assert.equal(calls.closed, 2);

  const aborted = new AbortController();
  aborted.abort();
  await assert.rejects(decoder(new Blob([pngBytes(50, 40)]), { signal: aborted.signal }), { name: "AbortError" });
});

test("le décodeur ferme le bitmap même si le dessin échoue et signale une image illisible", async () => {
  let closed = 0;
  const failing = createBoundedImageDecoder({
    createBitmap: async () => ({ width: 10, height: 10, close: () => { closed += 1; } }),
    createCanvas: () => ({ getContext: () => ({ drawImage() { throw new Error("draw failed"); } }) })
  });
  await assert.rejects(failing(new Blob([pngBytes(10, 10)])), /draw failed/);
  assert.equal(closed, 1);

  const corrupt = createBoundedImageDecoder({ createBitmap: async () => { throw new Error("bad data"); } });
  await assert.rejects(corrupt(new Blob([pngBytes(10, 10)])), error => error.code === "decode-failed");
});
