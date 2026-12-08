import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { parentPort, workerData } from "node:worker_threads";
import {
  createYuNetSFaceEngine,
  FACE_YUNET_MAX_DETECTIONS
} from "../face-onnx-engine.js";
import { FACE_MODEL_MANIFEST } from "../face-model-manifest.js";
import { FaceE4ExploratoryAccumulator } from "./face-e4-exploratory.js";

if (!parentPort) throw new Error("Ce module doit être lancé dans un worker Node.");

let engine;
let accumulator;
let failed = false;

async function readVerifiedModel(path, entry) {
  const contents = await readFile(path);
  const digest = createHash("sha256").update(contents).digest("hex");
  if (contents.byteLength !== entry.bytes || digest !== entry.sha256) {
    throw new TypeError("Le modèle local ne correspond pas au manifeste.");
  }
  return contents;
}

async function initialize() {
  const [yunetModel, sfaceModel] = await Promise.all([
    readVerifiedModel(workerData.yunetPath, FACE_MODEL_MANIFEST.yunet),
    readVerifiedModel(workerData.sfacePath, FACE_MODEL_MANIFEST.sface)
  ]);
  engine = await createYuNetSFaceEngine({
    yunetModel,
    sfaceModel,
    detectorThreshold: workerData.detectorThreshold,
    nmsThreshold: workerData.nmsThreshold,
    maxDetections: FACE_YUNET_MAX_DETECTIONS
  });
  accumulator = new FaceE4ExploratoryAccumulator({
    engine,
    enrolledPeople: new Set(workerData.enrolledPeople)
  });
}

function sendFailure(requestId, error, fallbackCode, step) {
  failed = true;
  const candidateCode = error?.code;
  const code = typeof candidateCode === "string"
    && /^[A-Za-z][A-Za-z0-9_-]{0,47}$/.test(candidateCode)
    ? candidateCode
    : fallbackCode;
  parentPort.postMessage({
    type: "error",
    requestId,
    code,
    step,
    message: error instanceof Error ? error.message : "Erreur technique du worker local."
  });
}

try {
  await initialize();
  parentPort.postMessage({
    type: "ready",
    parameters: {
      scoreThreshold: workerData.detectorThreshold,
      nmsThreshold: workerData.nmsThreshold,
      maxDetections: FACE_YUNET_MAX_DETECTIONS
    }
  });
} catch (error) {
  sendFailure(null, error, "initialization-failed", "worker-init");
}

parentPort.on("message", async message => {
  if (!message || typeof message.type !== "string") return;
  if (message.type === "close") {
    try {
      await engine?.dispose();
      parentPort.postMessage({ type: "closed", requestId: message.requestId });
    } catch (error) {
      sendFailure(message.requestId, error, "cleanup-failed", "report");
    }
    parentPort.close();
    return;
  }
  if (failed) return;
  if (message.type === "process-image") {
    try {
      await accumulator.processImage({
        imageRecord: message.imageRecord,
        image: message.image
      });
      parentPort.postMessage({ type: "processed", requestId: message.requestId });
    } catch (error) {
      const cropFailure = typeof error?.code === "string"
        && error.code.startsWith("reference-crop-");
      const hasReference = message.imageRecord?.faces?.some(face => face.role === "Reference");
      sendFailure(
        message.requestId,
        error,
        "inference-failed",
        cropFailure || hasReference ? "enroll" : "probe"
      );
    }
    return;
  }
  if (message.type === "finalize") {
    try {
      const report = accumulator.finalize({ expectedImageCount: message.expectedImageCount });
      parentPort.postMessage({ type: "report", requestId: message.requestId, report });
    } catch (error) {
      sendFailure(message.requestId, error, "finalization-failed", "report");
    }
    return;
  }
});
