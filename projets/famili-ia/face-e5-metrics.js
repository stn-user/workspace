function roundMilliseconds(value) {
  return Math.round(value * 10) / 10;
}

function mean(values) {
  return values.length
    ? values.reduce((total, value) => total + value, 0) / values.length
    : 0;
}

function median(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
}

export function summarizeFaceE5Batch({ images, batchMs, workerCleanupMs, uiStateMs }) {
  if (!Array.isArray(images) || !images.length
    || !Number.isFinite(batchMs) || batchMs <= 0
    || !Number.isFinite(workerCleanupMs) || workerCleanupMs < 0
    || !Number.isFinite(uiStateMs) || uiStateMs < 0) {
    throw new TypeError("Un lot E.5 complet et ses durées sont requis pour calculer le profil.");
  }

  const perImage = images.map(image => {
    const workerOtherMs = image.workerProcessingMs - image.yunetMs - image.sfaceMs;
    const workerTransferMs = image.workerRoundTripMs - image.workerProcessingMs;
    const decodeMs = image.imageDecodeMs + image.canvasDrawMs
      + image.pixelReadbackMs + image.decoderOtherMs;
    return {
      index: image.index,
      fileReadMs: image.fileReadMs,
      decodeMs,
      imageDecodeMs: image.imageDecodeMs,
      canvasDrawMs: image.canvasDrawMs,
      pixelReadbackMs: image.pixelReadbackMs,
      decoderOtherMs: image.decoderOtherMs,
      yunetMs: image.yunetMs,
      sfaceMs: image.sfaceMs,
      workerOtherMs,
      workerTransferMs,
      workerProcessingMs: image.workerProcessingMs,
      workerRoundTripMs: image.workerRoundTripMs,
      progressUiMs: image.progressUiMs,
      endToEndMs: image.endToEndMs
    };
  });

  const sum = key => perImage.reduce((total, image) => total + image[key], 0);
  const stageDefinitions = [
    ["fileReadMs", "Lecture des fichiers et de leur en-tête", sum("fileReadMs")],
    ["imageDecodeMs", "Décodage image via createImageBitmap", sum("imageDecodeMs")],
    ["canvasDrawMs", "Copie des pixels vers le canvas", sum("canvasDrawMs")],
    ["pixelReadbackMs", "Lecture des pixels RGBA", sum("pixelReadbackMs")],
    ["decoderOtherMs", "Autres opérations du décodeur", sum("decoderOtherMs")],
    ["yunetMs", "YuNet — prétraitement, inférence et post-traitement", sum("yunetMs")],
    ["sfaceMs", "SFace — alignement et inférence", sum("sfaceMs")],
    ["workerOtherMs", "Autres traitements dans le worker", sum("workerOtherMs")],
    ["workerTransferMs", "Transferts et ordonnancement worker ↔ thread principal", sum("workerTransferMs")],
    ["progressUiMs", "Mises à jour synchrones de progression UI", sum("progressUiMs")],
    ["uiStateMs", "Mises à jour synchrones des états UI", uiStateMs],
    ["workerCleanupMs", "Fermeture et nettoyage du worker", workerCleanupMs]
  ];
  const attributedMs = stageDefinitions.reduce((total, [, , duration]) => total + duration, 0);
  stageDefinitions.push([
    "controllerResidualMs",
    "Autres traitements du contrôleur (résiduel)",
    batchMs - attributedMs
  ]);
  const stages = stageDefinitions
    .map(([key, label, duration]) => ({
      key,
      label,
      totalMs: roundMilliseconds(duration),
      meanPerImageMs: roundMilliseconds(duration / images.length),
      percentOfBatch: roundMilliseconds(duration / batchMs * 100)
    }))
    .sort((left, right) => right.totalMs - left.totalMs)
    .map((stage, index) => ({ rank: index + 1, ...stage }));
  const imageDurations = perImage.map(image => image.endToEndMs);

  return {
    imageCount: images.length,
    batchMs: roundMilliseconds(batchMs),
    meanPerImageMs: roundMilliseconds(mean(imageDurations)),
    medianPerImageMs: roundMilliseconds(median(imageDurations)),
    workerProcessingMs: roundMilliseconds(sum("yunetMs") + sum("sfaceMs") + sum("workerOtherMs")),
    workerRoundTripMs: roundMilliseconds(sum("workerRoundTripMs")),
    timingResidualMs: roundMilliseconds(batchMs - attributedMs),
    timingResidualAnomaly: batchMs - attributedMs < -1
      || perImage.some(image => image.workerOtherMs < -1 || image.workerTransferMs < -1),
    stages,
    perImage: perImage.map(image => Object.fromEntries(
      Object.entries(image).map(([key, value]) => [key, key === "index" ? value : roundMilliseconds(value)])
    ))
  };
}
