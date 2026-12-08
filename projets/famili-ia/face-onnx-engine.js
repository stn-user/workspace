import * as ort from "onnxruntime-web";
import { createFaceEngineAdapter } from "./face-engine-contract.js";

const YUNET_SIZE = 640;
const SFACE_SIZE = 112;
const SFACE_EMBEDDING_SIZE = 128;
const STRIDES = [8, 16, 32];
export const FACE_YUNET_MAX_DETECTIONS = STRIDES.reduce(
  (total, stride) => total + (YUNET_SIZE / stride) ** 2,
  0
);
const SFACE_LANDMARKS = [
  [38.2946, 51.6963],
  [73.5318, 51.5014],
  [56.0252, 71.7366],
  [41.5493, 92.3655],
  [70.7299, 92.2041]
];

function throwIfAborted(signal) {
  if (signal.aborted) {
    throw new DOMException("Analyse photo arrêtée.", "AbortError");
  }
}

function validateThreshold(value, name) {
  if (!Number.isFinite(value) || value < 0 || value > 1) {
    throw new TypeError(`${name} doit être compris entre 0 et 1.`);
  }
}

function validateDetectionLimit(value) {
  if (!Number.isInteger(value) || value <= 0 || value > FACE_YUNET_MAX_DETECTIONS) {
    throw new TypeError(`La limite YuNet doit être comprise entre 1 et ${FACE_YUNET_MAX_DETECTIONS}.`);
  }
}

function toModelBytes(value, name) {
  if (value instanceof ArrayBuffer) {
    if (value.byteLength === 0) throw new TypeError(`${name} ne peut pas être vide.`);
    return new Uint8Array(value);
  }
  if (ArrayBuffer.isView(value) && value.byteLength > 0) {
    return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  }
  throw new TypeError(`${name} doit contenir les octets ONNX locaux.`);
}

function validateSession(session, { inputName, inputShape, outputShapes }) {
  const input = session.inputMetadata?.find(metadata => metadata.name === inputName);
  if (!input || input.shape.length !== inputShape.length
    || input.shape.some((dimension, index) => dimension !== inputShape[index])) {
    throw new TypeError(`Le modèle ONNX doit avoir l'entrée ${inputName} de forme ${inputShape.join("x")}.`);
  }
  for (const [name, shape] of Object.entries(outputShapes)) {
    const output = session.outputMetadata?.find(metadata => metadata.name === name);
    if (!output || output.shape.length !== shape.length
      || output.shape.some((dimension, index) => dimension !== shape[index])) {
      throw new TypeError(`La sortie ONNX ${name} doit avoir la forme ${shape.join("x")}.`);
    }
  }
}

function validatePixelImage(image) {
  if (!image || !Number.isInteger(image.width) || image.width <= 0
    || !Number.isInteger(image.height) || image.height <= 0
    || (!(image.data instanceof Uint8Array) && !(image.data instanceof Uint8ClampedArray))
    || image.data.length !== image.width * image.height * 4) {
    throw new TypeError("L'image doit fournir des pixels RGBA synthétiques ou décodés.");
  }
}

function sampleClamped(image, x, y, channel) {
  const sourceX = Math.max(0, Math.min(image.width - 1, x));
  const sourceY = Math.max(0, Math.min(image.height - 1, y));
  const x0 = Math.floor(sourceX);
  const y0 = Math.floor(sourceY);
  const x1 = Math.min(image.width - 1, x0 + 1);
  const y1 = Math.min(image.height - 1, y0 + 1);
  const dx = sourceX - x0;
  const dy = sourceY - y0;
  const at = (px, py) => image.data[(py * image.width + px) * 4 + channel];
  return (at(x0, y0) * (1 - dx) + at(x1, y0) * dx) * (1 - dy)
    + (at(x0, y1) * (1 - dx) + at(x1, y1) * dx) * dy;
}

function createYuNetInput(image) {
  const scale = Math.min(YUNET_SIZE / image.width, YUNET_SIZE / image.height);
  const resizedWidth = Math.max(1, Math.round(image.width * scale));
  const resizedHeight = Math.max(1, Math.round(image.height * scale));
  const scaleX = resizedWidth / image.width;
  const scaleY = resizedHeight / image.height;
  const padX = Math.floor((YUNET_SIZE - resizedWidth) / 2);
  const padY = Math.floor((YUNET_SIZE - resizedHeight) / 2);
  const planeSize = YUNET_SIZE * YUNET_SIZE;
  const data = new Float32Array(planeSize * 3);

  for (let y = 0; y < resizedHeight; y += 1) {
    const sourceY = (y + 0.5) / scaleY - 0.5;
    for (let x = 0; x < resizedWidth; x += 1) {
      const sourceX = (x + 0.5) / scaleX - 0.5;
      const destination = (y + padY) * YUNET_SIZE + x + padX;
      data[destination] = sampleClamped(image, sourceX, sourceY, 2);
      data[planeSize + destination] = sampleClamped(image, sourceX, sourceY, 1);
      data[planeSize * 2 + destination] = sampleClamped(image, sourceX, sourceY, 0);
    }
  }

  return { data, scaleX, scaleY, padX, padY };
}

function tensorData(outputs, name, expectedLength) {
  const output = outputs[name];
  if (!output || !(output.data instanceof Float32Array) || output.data.length !== expectedLength) {
    throw new TypeError(`La sortie YuNet ${name} est absente ou de taille invalide.`);
  }
  return output.data;
}

function intersectionOverUnion(left, right) {
  const x1 = Math.max(left.x, right.x);
  const y1 = Math.max(left.y, right.y);
  const x2 = Math.min(left.x + left.width, right.x + right.width);
  const y2 = Math.min(left.y + left.height, right.y + right.height);
  const intersection = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
  const union = left.width * left.height + right.width * right.height - intersection;
  return union > 0 ? intersection / union : 0;
}

function decodeYuNet(outputs, image, mapping, scoreThreshold, nmsThreshold, maxDetections) {
  const candidates = [];
  let originalOrder = 0;
  for (let level = 0; level < STRIDES.length; level += 1) {
    const stride = STRIDES[level];
    const rows = YUNET_SIZE / stride;
    const cols = YUNET_SIZE / stride;
    const anchors = rows * cols;
    const classScores = tensorData(outputs, `cls_${stride}`, anchors);
    const objectScores = tensorData(outputs, `obj_${stride}`, anchors);
    const boxes = tensorData(outputs, `bbox_${stride}`, anchors * 4);
    const landmarks = tensorData(outputs, `kps_${stride}`, anchors * 10);

    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < cols; column += 1) {
        const index = row * cols + column;
        const classScore = Math.max(0, Math.min(1, classScores[index]));
        const objectScore = Math.max(0, Math.min(1, objectScores[index]));
        const score = Math.sqrt(classScore * objectScore);
        if (!Number.isFinite(score)) throw new TypeError("YuNet a produit un score invalide.");
        if (score < scoreThreshold) continue;

        const centerX = (column + boxes[index * 4]) * stride;
        const centerY = (row + boxes[index * 4 + 1]) * stride;
        const width = Math.exp(boxes[index * 4 + 2]) * stride;
        const height = Math.exp(boxes[index * 4 + 3]) * stride;
        if (![centerX, centerY, width, height].every(Number.isFinite) || width <= 0 || height <= 0) {
          throw new TypeError("YuNet a produit une boîte faciale invalide.");
        }

        const rawLeft = (centerX - width / 2 - mapping.padX) / mapping.scaleX;
        const rawTop = (centerY - height / 2 - mapping.padY) / mapping.scaleY;
        const rawRight = (centerX + width / 2 - mapping.padX) / mapping.scaleX;
        const rawBottom = (centerY + height / 2 - mapping.padY) / mapping.scaleY;
        const left = Math.max(0, rawLeft);
        const top = Math.max(0, rawTop);
        const right = Math.min(image.width, rawRight);
        const bottom = Math.min(image.height, rawBottom);
        if (right <= left || bottom <= top) continue;

        const points = [];
        for (let point = 0; point < 5; point += 1) {
          const x = (landmarks[index * 10 + point * 2] + column) * stride;
          const y = (landmarks[index * 10 + point * 2 + 1] + row) * stride;
          const imageX = (x - mapping.padX) / mapping.scaleX;
          const imageY = (y - mapping.padY) / mapping.scaleY;
          if (!Number.isFinite(imageX) || !Number.isFinite(imageY)) {
            throw new TypeError("YuNet a produit un point facial invalide.");
          }
          points.push({ x: imageX / image.width, y: imageY / image.height });
        }

        candidates.push({
          score,
          order: originalOrder++,
          box: { x: left, y: top, width: right - left, height: bottom - top },
          landmarks: points
        });
      }
    }
  }

  candidates.sort((left, right) => right.score - left.score || left.order - right.order);
  const selected = [];
  for (const candidate of candidates) {
    if (selected.some(existing =>
      intersectionOverUnion(candidate.box, existing.box) > nmsThreshold)) continue;
    selected.push(candidate);
  }

  return selected.slice(0, maxDetections).map((candidate, index) => ({
    faceId: `face-${index + 1}`,
    box: candidate.box,
    landmarks: candidate.landmarks
  }));
}

function sampleWithBlackBorder(image, x, y, channel) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const dx = x - x0;
  const dy = y - y0;
  const at = (px, py) => px < 0 || py < 0 || px >= image.width || py >= image.height
    ? 0
    : image.data[(py * image.width + px) * 4 + channel];
  return (at(x0, y0) * (1 - dx) + at(x0 + 1, y0) * dx) * (1 - dy)
    + (at(x0, y0 + 1) * (1 - dx) + at(x0 + 1, y0 + 1) * dx) * dy;
}

function createSFaceInput(image, face) {
  if (!Array.isArray(face?.landmarks) || face.landmarks.length !== 5
    || face.landmarks.some(point => !point || !Number.isFinite(point.x) || !Number.isFinite(point.y))) {
    throw new TypeError("SFace requiert les cinq points faciaux détectés.");
  }

  const sourcePoints = face.landmarks.map(point => ({
    x: point.x * image.width,
    y: point.y * image.height
  }));
  const sourceMean = sourcePoints.reduce((mean, point) => ({
    x: mean.x + point.x / sourcePoints.length,
    y: mean.y + point.y / sourcePoints.length
  }), { x: 0, y: 0 });
  const targetMean = SFACE_LANDMARKS.reduce((mean, point) => ({
    x: mean.x + point[0] / SFACE_LANDMARKS.length,
    y: mean.y + point[1] / SFACE_LANDMARKS.length
  }), { x: 0, y: 0 });

  let denominator = 0;
  let real = 0;
  let imaginary = 0;
  for (let index = 0; index < sourcePoints.length; index += 1) {
    const sourceX = sourcePoints[index].x - sourceMean.x;
    const sourceY = sourcePoints[index].y - sourceMean.y;
    const targetX = SFACE_LANDMARKS[index][0] - targetMean.x;
    const targetY = SFACE_LANDMARKS[index][1] - targetMean.y;
    denominator += sourceX * sourceX + sourceY * sourceY;
    real += sourceX * targetX + sourceY * targetY;
    imaginary += sourceX * targetY - sourceY * targetX;
  }
  if (!Number.isFinite(denominator) || denominator <= 0) {
    throw new TypeError("Les points faciaux ne permettent pas d'aligner le visage.");
  }

  real /= denominator;
  imaginary /= denominator;
  const transformNorm = real * real + imaginary * imaginary;
  if (!Number.isFinite(transformNorm) || transformNorm === 0) {
    throw new TypeError("La transformation d'alignement SFace est invalide.");
  }
  const translateX = targetMean.x - (real * sourceMean.x - imaginary * sourceMean.y);
  const translateY = targetMean.y - (imaginary * sourceMean.x + real * sourceMean.y);
  const planeSize = SFACE_SIZE * SFACE_SIZE;
  const data = new Float32Array(planeSize * 3);

  for (let y = 0; y < SFACE_SIZE; y += 1) {
    for (let x = 0; x < SFACE_SIZE; x += 1) {
      const deltaX = x - translateX;
      const deltaY = y - translateY;
      const sourceX = (real * deltaX + imaginary * deltaY) / transformNorm;
      const sourceY = (-imaginary * deltaX + real * deltaY) / transformNorm;
      const index = y * SFACE_SIZE + x;
      data[index] = sampleWithBlackBorder(image, sourceX, sourceY, 0);
      data[planeSize + index] = sampleWithBlackBorder(image, sourceX, sourceY, 1);
      data[planeSize * 2 + index] = sampleWithBlackBorder(image, sourceX, sourceY, 2);
    }
  }

  return data;
}

export async function createYuNetSFaceEngine({
  yunetModel,
  sfaceModel,
  detectorThreshold,
  nmsThreshold,
  maxDetections = FACE_YUNET_MAX_DETECTIONS,
  onInitializationTiming
} = {}) {
  validateThreshold(detectorThreshold, "Le seuil YuNet");
  validateThreshold(nmsThreshold, "Le seuil NMS");
  validateDetectionLimit(maxDetections);
  if (onInitializationTiming !== undefined && typeof onInitializationTiming !== "function") {
    throw new TypeError("Le récepteur des durées d'initialisation doit être une fonction.");
  }

  let detectorSession;
  let sfaceSession;
  try {
    const yunetStartedAt = onInitializationTiming ? performance.now() : null;
    detectorSession = await ort.InferenceSession.create(toModelBytes(yunetModel, "YuNet"), {
      executionProviders: ["wasm"]
    });
    validateSession(detectorSession, {
      inputName: "input",
      inputShape: [1, 3, 640, 640],
      outputShapes: Object.fromEntries(STRIDES.flatMap(stride => {
        const anchors = (YUNET_SIZE / stride) ** 2;
        return [
          [`cls_${stride}`, [1, anchors, 1]],
          [`obj_${stride}`, [1, anchors, 1]],
          [`bbox_${stride}`, [1, anchors, 4]],
          [`kps_${stride}`, [1, anchors, 10]]
        ];
      }))
    });

    const yunetSessionCreateMs = yunetStartedAt === null
      ? null
      : performance.now() - yunetStartedAt;
    const sfaceStartedAt = onInitializationTiming ? performance.now() : null;
    sfaceSession = await ort.InferenceSession.create(toModelBytes(sfaceModel, "SFace"), {
      executionProviders: ["wasm"]
    });
    validateSession(sfaceSession, {
      inputName: "data",
      inputShape: [1, 3, SFACE_SIZE, SFACE_SIZE],
      outputShapes: { fc1: [1, SFACE_EMBEDDING_SIZE] }
    });
    const sfaceSessionCreateMs = sfaceStartedAt === null
      ? null
      : performance.now() - sfaceStartedAt;
    if (onInitializationTiming) {
      onInitializationTiming({ yunetSessionCreateMs, sfaceSessionCreateMs });
    }
  } catch (error) {
    const releases = await Promise.allSettled([
      detectorSession?.release(),
      sfaceSession?.release()
    ].filter(Boolean));
    const releaseErrors = releases
      .filter(result => result.status === "rejected")
      .map(result => result.reason);
    if (releaseErrors.length) {
      throw new AggregateError([error, ...releaseErrors], "Échec de chargement et de libération des modèles faciaux.");
    }
    throw error;
  }

  return createFaceEngineAdapter({
    id: "yunet-sface-onnxruntime-web",
    version: "yunet-2023mar+sface-2021dec-ort-web-1.31.1",
    async detectFaces(image, { signal }) {
      validatePixelImage(image);
      throwIfAborted(signal);
      const mapping = createYuNetInput(image);
      const outputs = await detectorSession.run({
        [detectorSession.inputNames[0]]: new ort.Tensor(
          "float32",
          mapping.data,
          [1, 3, YUNET_SIZE, YUNET_SIZE]
        )
      });
      throwIfAborted(signal);
      return decodeYuNet(outputs, image, mapping, detectorThreshold, nmsThreshold, maxDetections);
    },
    async createEmbedding(image, face, { signal }) {
      validatePixelImage(image);
      throwIfAborted(signal);
      const input = createSFaceInput(image, face);
      const outputs = await sfaceSession.run({
        [sfaceSession.inputNames[0]]: new ort.Tensor(
          "float32",
          input,
          [1, 3, SFACE_SIZE, SFACE_SIZE]
        )
      });
      throwIfAborted(signal);
      const embedding = outputs.fc1?.data;
      if (!(embedding instanceof Float32Array) || embedding.length !== SFACE_EMBEDDING_SIZE) {
        throw new TypeError("SFace doit renvoyer un vecteur de 128 valeurs.");
      }
      return embedding;
    },
    async dispose() {
      await Promise.all([detectorSession.release(), sfaceSession.release()]);
    }
  });
}
