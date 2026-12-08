import { createServer } from "node:http";
import { readdir, createReadStream } from "node:fs";
import { createHash, randomBytes } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import { basename, extname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Worker } from "node:worker_threads";
import { chromium } from "@playwright/test";
import { FACE_MODEL_MANIFEST } from "../face-model-manifest.js";
import {
  parseDelimitedText,
  validateFaceE4ExploratoryInput
} from "./face-e4-local-schema.js";
import { cropAnnotatedReference } from "./face-e4-exploratory.js";

const MAX_COMPRESSED_IMAGE_BYTES = 64 * 1024 * 1024;
const IMAGE_TYPES = new Map([
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".png", "image/png"]
]);
const FACE_E4_EXPLORATORY_THRESHOLDS = Object.freeze({
  scoreThreshold: 0.6,
  nmsThreshold: 0.3
});
const REQUIRED_ARGUMENTS = [
  "photos", "annotations", "authorizations", "groups",
  "yunet-model", "sface-model", "detector-threshold", "nms-threshold",
  "annotation-coordinates"
];

class RunnerError extends Error {
  constructor(code, message, step = null) {
    super(message);
    this.code = code;
    this.step = step;
  }
}

class StructuredRunnerError extends Error {
  constructor(step, subcode, message) {
    super(message);
    this.name = "StructuredRunnerError";
    this.step = step;
    this.subcode = subcode;
  }
}

const RUNNER_STEPS = new Set(["preflight", "worker-init", "enroll", "probe", "report"]);

function collectSensitiveTokens(args, dataset) {
  const tokens = new Set();
  const add = (value, minimumLength = 3) => {
    if (typeof value === "string" && value.length >= minimumLength) tokens.add(value);
  };
  for (const value of Object.values(args ?? {})) {
    add(String(value));
    if (typeof value === "string") add(basename(value));
  }
  for (const image of dataset?.images ?? []) {
    add(image.name, 1);
    for (const face of image.faces ?? []) add(face.personId, 1);
  }
  return [...tokens].sort((left, right) => right.length - left.length);
}

function sanitizeTechnicalMessage(value, sensitiveTokens) {
  let message = typeof value === "string" ? value.split(/\r?\n/, 1)[0] : "";
  for (const token of sensitiveTokens) {
    const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    message = message.replace(new RegExp(escaped, "gi"), "[identifiant local]");
  }
  message = message
    .replace(/https?:\/\/[^\s"'<>]+/gi, "[URL locale]")
    .replace(/file:\/\/[^\s"'<>]+/gi, "[chemin local]")
    .replace(/[A-Za-z]:[\\/][^\s"'<>]*/g, "[chemin local]")
    .replace(/\\\\[^\s"'<>]*/g, "[chemin local]")
    .replace(/\b[^\s"'<>]+\.(?:jpe?g|png|csv|onnx)\b/gi, "[fichier local]")
    .replace(/\b(?:PERSON|PHOTO|IMAGE|SAMPLE|PERS|IMG)[-_][A-Z0-9][A-Z0-9_-]*\b/gi, "[identifiant]")
    .replace(/\b-?\d+(?:\.\d+)?(?:e[+-]?\d+)?\b/gi, "[valeur]")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim()
    .slice(0, 240);
  return message || "Échec technique du runner local.";
}

function createStructuredRunnerError(error, step, phase, sensitiveTokens) {
  if (error instanceof StructuredRunnerError) return error;
  const actualStep = RUNNER_STEPS.has(error?.step) ? error.step : step;
  const candidate = error?.subcode ?? error?.code;
  const fallbackSubcode = `${String(phase).replace(/[^A-Za-z0-9_-]/g, "-")}-failed`;
  const safeCandidate = typeof candidate === "string"
    && /^[A-Za-z][A-Za-z0-9_-]{0,47}$/.test(candidate)
    && !sensitiveTokens.some(token => token.length >= 3
      && candidate.toLowerCase().includes(token.toLowerCase()))
    ? candidate
    : fallbackSubcode;
  return new StructuredRunnerError(
    actualStep,
    safeCandidate,
    sanitizeTechnicalMessage(error?.message, sensitiveTokens)
  );
}

function parseArguments(argv) {
  const parsed = new Map();
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--help") return { help: true };
    if (!argument.startsWith("--")) {
      throw new RunnerError("arguments", "Format d'argument invalide.");
    }
    const separator = argument.indexOf("=");
    const key = argument.slice(2, separator === -1 ? undefined : separator);
    const value = separator === -1 ? argv[++index] : argument.slice(separator + 1);
    if (!REQUIRED_ARGUMENTS.includes(key) || !value || parsed.has(key)) {
      throw new RunnerError("arguments", "Argument inconnu, vide ou dupliqué.");
    }
    parsed.set(key, value);
  }
  if (REQUIRED_ARGUMENTS.some(key => !parsed.has(key))) {
    throw new RunnerError("arguments", "Tous les paramètres locaux requis doivent être fournis.");
  }
  const detectorThreshold = Number(parsed.get("detector-threshold"));
  const nmsThreshold = Number(parsed.get("nms-threshold"));
  if (![detectorThreshold, nmsThreshold].every(value =>
    Number.isFinite(value) && value >= 0 && value <= 1)) {
    throw new RunnerError("thresholds", "Les seuils du détecteur et NMS doivent être compris entre 0 et 1.");
  }
  if (detectorThreshold !== FACE_E4_EXPLORATORY_THRESHOLDS.scoreThreshold
    || nmsThreshold !== FACE_E4_EXPLORATORY_THRESHOLDS.nmsThreshold) {
    throw new RunnerError(
      "threshold-configuration",
      "Les seuils ne correspondent pas à la configuration gelée de cette passe E.4."
    );
  }
  if (parsed.get("annotation-coordinates") !== "chromium-exif-oriented-pixels") {
    throw new RunnerError("coordinate-frame", "Le runner requiert des boîtes dans le repère orienté EXIF de Chromium.");
  }
  return {
    photos: resolve(parsed.get("photos")),
    annotations: resolve(parsed.get("annotations")),
    authorizations: resolve(parsed.get("authorizations")),
    groups: resolve(parsed.get("groups")),
    yunetModel: resolve(parsed.get("yunet-model")),
    sfaceModel: resolve(parsed.get("sface-model")),
    detectorThreshold,
    nmsThreshold,
    annotationCoordinates: "chromium-exif-oriented-pixels"
  };
}

function usage() {
  return [
    "Usage: node scripts/face-e4-local-runner.js \\",
    "  --photos <dossier> --annotations <csv> --authorizations <csv> \\",
    "  --groups <csv> --yunet-model <onnx> --sface-model <onnx> \\",
    "  --detector-threshold <0..1> --nms-threshold <0..1> \\",
    "  --annotation-coordinates chromium-exif-oriented-pixels",
    "Les trois CSV et les photos sont traités localement. Sortie agrégée JSON uniquement."
  ].join("\n");
}

function listImageNames(photoRoot) {
  return new Promise((resolveNames, reject) => {
    readdir(photoRoot, { withFileTypes: true }, (error, entries) => {
      if (error) {
        reject(new RunnerError("photos-unavailable", "Le dossier photo local est illisible."));
        return;
      }
      resolveNames(entries
        .filter(entry => entry.isFile() && IMAGE_TYPES.has(extname(entry.name).toLowerCase()))
        .map(entry => entry.name));
    });
  });
}

function hashFile(path) {
  return new Promise((resolveDigest, reject) => {
    const hash = createHash("sha256");
    const stream = createReadStream(path);
    stream.on("data", chunk => hash.update(chunk));
    stream.once("error", () => reject(new RunnerError(
      "photo-unreadable",
      "Une image du corpus local est illisible."
    )));
    stream.once("end", () => resolveDigest(hash.digest("hex")));
  });
}

async function verifyExactPhotoUniqueness(images, photoRoot) {
  const hashes = new Set();
  for (const image of images) {
    const path = resolve(photoRoot, image.name);
    if ((await stat(path)).size > MAX_COMPRESSED_IMAGE_BYTES) {
      throw new RunnerError("photo-size", "Une image dépasse la taille maximale compressée du runner local.");
    }
    const digest = await hashFile(path);
    if (hashes.has(digest)) {
      throw new RunnerError(
        "duplicate-photo-bytes",
        "Deux fichiers du corpus ont un contenu binaire identique."
      );
    }
    hashes.add(digest);
  }
}

async function loadAndValidateInput(args) {
  const [annotationText, authorizationText, groupText, photoNames] = await Promise.all([
    readFile(args.annotations, "utf8"),
    readFile(args.authorizations, "utf8"),
    readFile(args.groups, "utf8"),
    listImageNames(args.photos)
  ]);
  return validateFaceE4ExploratoryInput({
    annotationRows: parseDelimitedText(annotationText),
    authorizationRows: parseDelimitedText(authorizationText),
    groupRows: parseDelimitedText(groupText, { delimiter: ";" }),
    photoNames,
    photoRoot: args.photos
  });
}

function createLocalImageServer(images, photoRoot) {
  const decoderPath = fileURLToPath(new URL("../face-image-decoder.js", import.meta.url));
  const token = randomBytes(24).toString("hex");
  const pathPrefix = `/${token}/`;
  const server = createServer(async (request, response) => {
    const pathname = new URL(request.url, "http://127.0.0.1").pathname;
    if (request.method !== "GET") {
      response.writeHead(405).end();
      return;
    }
    if (!pathname.startsWith(pathPrefix)) {
      response.writeHead(404).end();
      return;
    }
    const localPath = pathname.slice(pathPrefix.length);
    if (localPath === "") {
      response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" })
        .end("<!doctype html><meta charset=\"utf-8\"><title>E.4 local decoder</title>");
      return;
    }
    if (localPath === "decoder.js") {
      response.writeHead(200, {
        "Content-Type": "text/javascript; charset=utf-8",
        "Cache-Control": "no-store"
      });
      createReadStream(decoderPath).pipe(response);
      return;
    }
    const imageMatch = /^photo\/([0-9]+)$/.exec(localPath);
    if (!imageMatch) {
      response.writeHead(404).end();
      return;
    }
    const image = images[Number(imageMatch[1])];
    if (!image) {
      response.writeHead(404).end();
      return;
    }
    try {
      const filePath = resolve(photoRoot, image.name);
      const imageStat = await stat(filePath);
      const contentType = IMAGE_TYPES.get(extname(image.name).toLowerCase());
      if (!contentType || imageStat.size > MAX_COMPRESSED_IMAGE_BYTES) {
        response.writeHead(413).end();
        return;
      }
      response.writeHead(200, {
        "Content-Type": contentType,
        "Content-Length": imageStat.size,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff"
      });
      createReadStream(filePath).pipe(response);
    } catch {
      response.writeHead(404).end();
    }
  });
  server.requestTimeout = 30_000;
  return { server, token };
}

function listen(server) {
  return new Promise((resolveAddress, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      server.removeListener("error", reject);
      resolveAddress(server.address());
    });
  });
}

function closeServer(server) {
  return new Promise((resolveClose, reject) => {
    server.close(error => error ? reject(error) : resolveClose());
  });
}

class InferenceWorkerClient {
  #worker;
  #nextRequestId = 1;
  #pending = new Map();
  #ready;

  constructor(worker) {
    this.#worker = worker;
    this.#ready = new Promise((resolveReady, rejectReady) => {
      this.#pending.set("ready", {
        resolve: resolveReady,
        reject: rejectReady,
        step: "worker-init"
      });
    });
    worker.on("message", message => {
      if (message?.type === "ready") {
        const waiter = this.#pending.get("ready");
        this.#pending.delete("ready");
        waiter?.resolve(message);
        return;
      }
      if (message?.type === "error") {
        const error = new RunnerError(
          message.code,
          message.message || "Le worker local a signalé une erreur technique.",
          message.step
        );
        if (message.requestId === null) {
          const readyWaiter = this.#pending.get("ready");
          this.#pending.delete("ready");
          readyWaiter?.reject(error);
          for (const [id, waiter] of this.#pending) {
            if (id !== "ready") {
              waiter.reject(new RunnerError(error.code, error.message, waiter.step));
            }
          }
          this.#pending.clear();
          return;
        }
        const waiter = this.#pending.get(message.requestId);
        this.#pending.delete(message.requestId);
        waiter?.reject(new RunnerError(error.code, error.message, error.step || waiter.step));
        return;
      }
      const waiter = this.#pending.get(message?.requestId);
      if (waiter) {
        this.#pending.delete(message.requestId);
        waiter.resolve(message);
      }
    });
    worker.on("error", error => {
      for (const waiter of this.#pending.values()) {
        waiter.reject(new RunnerError(
          error.code || "worker-failed",
          error.message || "Le worker local s'est arrêté.",
          waiter.step
        ));
      }
      this.#pending.clear();
      this.#ready = Promise.reject(new RunnerError(
        error.code || "worker-failed",
        error.message || "Le worker local s'est arrêté.",
        "worker-init"
      ));
      this.#ready.catch(() => {});
    });
    worker.on("exit", code => {
      if (code !== 0) {
        for (const waiter of this.#pending.values()) {
          waiter.reject(new RunnerError(
            "worker-exit",
            "Le worker local s'est arrêté de façon inattendue.",
            waiter.step
          ));
        }
        this.#pending.clear();
      }
    });
  }

  async waitUntilReady() {
    return this.#ready;
  }

  async request(type, payload = {}, transferList = [], step = "report") {
    const requestId = this.#nextRequestId++;
    const result = new Promise((resolveResult, rejectResult) => {
      this.#pending.set(requestId, { resolve: resolveResult, reject: rejectResult, step });
    });
    this.#worker.postMessage({ ...payload, type, requestId }, transferList);
    const message = await result;
    if (message.type === "error") {
      throw new RunnerError(
        message.code || "worker-failed",
        message.message || "Le worker local a signalé une erreur technique.",
        message.step || step
      );
    }
    return message;
  }

  async terminate() {
    await this.#worker.terminate();
  }

  async close() {
    try {
      await this.request("close");
    } finally {
      await this.terminate();
    }
  }
}

async function decodeAndTransfer(page, index) {
  let decoded;
  try {
    decoded = await page.evaluate(async photoIndex => {
      const photoUrl = new URL(`photo/${photoIndex}`, window.location.href);
      const response = await fetch(photoUrl);
      if (!response.ok) throw new Error("local-image-read-failed");
      const blob = await response.blob();
      return window.decodeE4Image(blob);
    }, index);
  } catch (error) {
    const detail = error instanceof Error
      ? error.message.split(/\r?\n/, 1)[0]
        .replace(/https?:\/\/127\.0\.0\.1:\d+/g, "[serveur local]")
        .replace(/file:\/\/\S+/g, "[module local]")
        .replace(/[A-Za-z]:\\[^\s]+/g, "[chemin local]")
        .slice(0, 180)
      : "erreur inconnue";
    throw new RunnerError("image-decode", `Le décodage local a échoué (${detail}).`);
  }
  if (!decoded || !Number.isInteger(decoded.width) || !Number.isInteger(decoded.height)
    || !Number.isInteger(decoded.sourceWidth) || !Number.isInteger(decoded.sourceHeight)
    || !Number.isInteger(decoded.maxEdge) || decoded.maxEdge <= 0
    || decoded.sourceWidth <= 0 || decoded.sourceHeight <= 0
    || (!(decoded.data instanceof Uint8Array) && !(decoded.data instanceof Uint8ClampedArray))
    || decoded.data.length !== decoded.width * decoded.height * 4) {
    throw new RunnerError("image-decode", "Le décodage local n'a pas produit des pixels RGBA valides.");
  }
  const pixels = new Uint8Array(decoded.data);
  return {
    width: decoded.width,
    height: decoded.height,
    sourceWidth: decoded.sourceWidth,
    sourceHeight: decoded.sourceHeight,
    maxEdge: decoded.maxEdge,
    data: pixels,
    transfer: pixels.buffer
  };
}

async function inspectDecodedDimensions(page, index) {
  try {
    return await page.evaluate(async photoIndex => {
      const photoUrl = new URL(`photo/${photoIndex}`, window.location.href);
      const response = await fetch(photoUrl);
      if (!response.ok) throw new Error("local-image-read-failed");
      const decoded = await window.decodeE4Image(await response.blob(), false);
      return {
        width: decoded.width,
        height: decoded.height,
        sourceWidth: decoded.sourceWidth,
        sourceHeight: decoded.sourceHeight,
        maxEdge: decoded.maxEdge
      };
    }, index);
  } catch {
    throw new RunnerError(
      "dimension-decode",
      `Impossible de vérifier les dimensions Chromium de l'image ${index + 1}.`
    );
  }
}

function assertAnnotationDimensions(image, decoded, index) {
  if (image.width !== decoded.sourceWidth || image.height !== decoded.sourceHeight) {
    throw new RunnerError(
      "annotation-dimensions-mismatch",
      `Les dimensions CSV et les dimensions sources diffèrent pour l'image ${index + 1}.`
    );
  }
  const scale = Math.min(1, decoded.maxEdge / Math.max(image.width, image.height));
  const expectedWidth = Math.max(1, Math.round(image.width * scale));
  const expectedHeight = Math.max(1, Math.round(image.height * scale));
  if (decoded.width !== expectedWidth || decoded.height !== expectedHeight) {
    throw new RunnerError(
      "decoded-dimensions-mismatch",
      `Les dimensions décodées par Chromium divergent du repère CSV pour l'image ${index + 1}.`
    );
  }
}

async function run(args) {
  let phase = "input-validation";
  let step = "preflight";
  let dataset;
  let server;
  let browser;
  let workerClient;
  let context;
  let sensitiveTokens = collectSensitiveTokens(args);
  try {
    dataset = await loadAndValidateInput(args);
    sensitiveTokens = collectSensitiveTokens(args, dataset);
    phase = "photo-uniqueness";
    await verifyExactPhotoUniqueness(dataset.images, args.photos);
    phase = "local-server-creation";
    const localServer = createLocalImageServer(dataset.images, args.photos);
    server = localServer.server;

    phase = "local-server-start";
    const address = await listen(server);
    const origin = `http://127.0.0.1:${address.port}`;
    const localBaseUrl = `${origin}/${localServer.token}/`;
    phase = "browser-start";
    browser = await chromium.launch({ headless: true });
    context = await browser.newContext({ serviceWorkers: "block" });
    await context.route("**/*", route => {
      let sameOrigin = false;
      try {
        sameOrigin = new URL(route.request().url()).origin === origin;
      } catch {
        sameOrigin = false;
      }
      return sameOrigin ? route.continue() : route.abort();
    });
    const page = await context.newPage();
    phase = "local-decoder-initialization";
    await page.goto(localBaseUrl, { waitUntil: "domcontentloaded" });
    await page.evaluate(async () => {
      const { createBoundedImageDecoder, FACE_DECODE_MAX_EDGE } =
        await import(new URL("decoder.js", window.location.href).href);
      const decodePixels = createBoundedImageDecoder({ imageOrientation: "from-image" });
      window.decodeE4Image = async (blob, includePixels = true) => {
        const sourceBitmap = await createImageBitmap(blob, { imageOrientation: "from-image" });
        const sourceWidth = sourceBitmap.width;
        const sourceHeight = sourceBitmap.height;
        sourceBitmap.close();
        const decoded = await decodePixels(blob);
        const result = {
          ...decoded,
          sourceWidth,
          sourceHeight,
          maxEdge: FACE_DECODE_MAX_EDGE
        };
        if (!includePixels) delete result.data;
        return result;
      };
    });

    phase = "dimensions-preflight";
    step = "preflight";
    for (const [index, image] of dataset.images.entries()) {
      const dimensions = await inspectDecodedDimensions(page, index);
      assertAnnotationDimensions(image, dimensions, index);
    }

    phase = "model-initialization";
    step = "worker-init";
    const worker = new Worker(new URL("./face-e4-inference.worker.js", import.meta.url), {
      workerData: {
        yunetPath: args.yunetModel,
        sfacePath: args.sfaceModel,
        detectorThreshold: args.detectorThreshold,
        nmsThreshold: args.nmsThreshold,
        enrolledPeople: [...dataset.enrolledPeople]
      }
    });
    workerClient = new InferenceWorkerClient(worker);
    const workerReady = await workerClient.waitUntilReady();

    phase = "image-processing";
    for (const [index, image] of dataset.images.entries()) {
      phase = "image-decoding";
      step = "preflight";
      const decoded = await decodeAndTransfer(page, index);
      assertAnnotationDimensions(image, decoded, index);
      phase = "annotation-coordinate-validation";
      const faces = image.faces.map(face => {
        const scaleX = decoded.width / decoded.sourceWidth;
        const scaleY = decoded.height / decoded.sourceHeight;
        const box = {
          x: face.box.x * scaleX,
          y: face.box.y * scaleY,
          width: face.box.width * scaleX,
          height: face.box.height * scaleY
        };
        if (box.x + box.width > decoded.width + 0.5
          || box.y + box.height > decoded.height + 0.5) {
          throw new RunnerError("annotation-bounds", "Une boîte annotée dépasse les dimensions décodées de l'image.");
        }
        return {
          personId: face.personId,
          role: face.role,
          box
        };
      });
      const referenceCrops = [];
      if (faces.length > 1) {
        step = "enroll";
        phase = "reference-crop";
        const decodedImage = {
          width: decoded.width,
          height: decoded.height,
          data: decoded.data
        };
        for (const [faceIndex, face] of faces.entries()) {
          if (face.role !== "Reference") continue;
          referenceCrops.push({
            faceIndex,
            personId: face.personId,
            image: cropAnnotatedReference(decodedImage, faces, face.personId)
          });
        }
      }
      const imageRecord = {
        name: `sample-${index + 1}`,
        noFace: image.noFace,
        faces,
        ...(referenceCrops.length ? { referenceCrops } : {})
      };
      const imageStep = faces.some(face => face.role === "Reference") ? "enroll" : "probe";
      step = imageStep;
      phase = "model-inference";
      await workerClient.request("process-image", {
        imageRecord,
        image: {
          width: decoded.width,
          height: decoded.height,
          data: decoded.data
        }
      }, [
        decoded.transfer,
        ...referenceCrops.map(crop => crop.image.data.buffer)
      ], imageStep);
    }

    phase = "report-finalization";
    step = "report";
    const { report } = await workerClient.request("finalize", {
      expectedImageCount: dataset.images.length
    }, [], "report");
    report.generatedAt = new Date().toISOString();
    report.protocol = "face-e4-exploratory-local-v1";
    report.configuration = {
      engine: "YuNet 2023mar + SFace 2021dec",
      onnxRuntimeWeb: "1.31.1",
      yunetSha256: FACE_MODEL_MANIFEST.yunet.sha256,
      sfaceSha256: FACE_MODEL_MANIFEST.sface.sha256,
      yunet: workerReady.parameters,
      imageDecoder: "local bounded JPEG/PNG decoder",
      annotationCoordinateFrame: args.annotationCoordinates,
      exifOrientationMode: "chromium-from-image",
      processing: "local only"
    };
    report.dataset.exactByteDuplicateCheck = "passed";
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } catch (error) {
    throw createStructuredRunnerError(error, step, phase, sensitiveTokens);
  } finally {
    if (workerClient) await workerClient.close().catch(() => workerClient.terminate());
    await context?.close().catch(() => {});
    await browser?.close().catch(() => {});
    if (server) await closeServer(server).catch(() => {});
  }
}

async function main() {
  if (process.argv.includes("--help")) {
    process.stdout.write(`${usage()}\n`);
    return;
  }
  let args;
  try {
    args = parseArguments(process.argv.slice(2));
    await run(args);
  } catch (error) {
    const structured = createStructuredRunnerError(
      error,
      "preflight",
      "argument-validation",
      collectSensitiveTokens(args)
    );
    process.stderr.write(`${JSON.stringify({
      error: {
        step: structured.step,
        subcode: structured.subcode,
        message: structured.message
      }
    })}\n`);
    process.exitCode = 1;
  }
}

main();
