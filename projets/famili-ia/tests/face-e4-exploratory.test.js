import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { deflateSync } from "node:zlib";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  parseDelimitedText,
  validateFaceE4ExploratoryInput
} from "../scripts/face-e4-local-schema.js";
import {
  cropAnnotatedReference,
  FaceE4ExploratoryAccumulator
} from "../scripts/face-e4-exploratory.js";
import { createBoundedImageDecoder } from "../face-image-decoder.js";
import { addJpegExifOrientation } from "./helpers/face-indexing-fixtures.js";

const PERSONS = ["PERSON-1", "PERSON-2", "PERSON-3", "PERSON-4"];

function csvCell(value) {
  const text = String(value ?? "");
  return /[",\r\n;]/.test(text) ? `"${text.replaceAll("\"", "\"\"")}"` : text;
}

function rowsToCsv(headers, rows, delimiter = ",") {
  return [headers, ...rows.map(row => headers.map(header => row[header] ?? ""))]
    .map(row => row.map(csvCell).join(delimiter))
    .join("\r\n");
}

function pngChunk(type, data) {
  const typeBytes = Buffer.from(type, "ascii");
  const content = Buffer.concat([typeBytes, data]);
  let crc = 0xffffffff;
  for (const byte of content) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    }
  }
  const chunk = Buffer.alloc(12 + data.length);
  chunk.writeUInt32BE(data.length, 0);
  content.copy(chunk, 4);
  chunk.writeUInt32BE((crc ^ 0xffffffff) >>> 0, 8 + data.length);
  return chunk;
}

function createBlackPng(width, height, seed = 0) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;
  const stride = width * 4;
  const pixels = Buffer.alloc(height * (stride + 1));
  for (let row = 0; row < height; row += 1) {
    pixels[row * (stride + 1)] = 0;
    for (let column = 0; column < width; column += 1) {
      pixels[row * (stride + 1) + 1 + column * 4 + 3] = 255;
    }
  }
  pixels[1] = seed % 256;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", header),
    pngChunk("IDAT", deflateSync(pixels)),
    pngChunk("IEND", Buffer.alloc(0))
  ]);
}

function createSyntheticCorpus({
  collideAcquisitionGroup = false,
  multiFaceReference = false
} = {}) {
  const annotationRows = [];
  const authorizationRows = [];
  const groupRows = [];
  const photoNames = [];
  const addImage = (index, groupId, faces) => {
    const name = `synthetic-${String(index).padStart(2, "0")}.png`;
    photoNames.push(name);
    groupRows.push({
      Code_photo: name,
      Id_groupe_acquisition: groupId,
      Methode_regroupement: "synthetic-fixture"
    });
    if (!faces.length) {
      annotationRows.push({
        image_name: name,
        image_width: "100",
        image_height: "64",
        label_name: "NoFace",
        bbox_x: "",
        bbox_y: "",
        bbox_width: "",
        bbox_height: "",
        person_id: ""
      });
      return;
    }
    for (const [faceIndex, { personId, role }] of faces.entries()) {
      const box = {
        x: 10 + faceIndex * 35,
        y: 12,
        width: 24,
        height: 28
      };
      annotationRows.push({
        image_name: name,
        image_width: "100",
        image_height: "64",
        label_name: "Face",
        bbox_x: String(box.x),
        bbox_y: String(box.y),
        bbox_width: String(box.width),
        bbox_height: String(box.height),
        person_id: personId
      });
      authorizationRows.push({
        Code_personne: personId,
        Code_photo: name,
        Role_demande: role,
        Statut_inclusion: "Inclus",
        Reference_preuve_chiffree: "synthetic-only",
        Note_minimale: ""
      });
    }
  };

  let imageIndex = 1;
  for (const [personIndex, personId] of PERSONS.entries()) {
    const referenceFaces = [{ personId, role: "Reference" }];
    if (multiFaceReference && personIndex === 0) {
      referenceFaces.push({ personId: PERSONS[1], role: "Sonde_connue" });
    }
    addImage(imageIndex++, `reference-${personIndex + 1}`, referenceFaces);
  }
  const singleProbeIndexes = multiFaceReference ? new Set([0, 1]) : new Set([0]);
  for (let probeIndex = 0; probeIndex < 14; probeIndex += 1) {
    const leftIndex = probeIndex % PERSONS.length;
    const rightIndex = (leftIndex + 1) % PERSONS.length;
    const probeFaces = [{ personId: PERSONS[leftIndex], role: "Sonde_connue" }];
    if (!singleProbeIndexes.has(probeIndex)) {
      probeFaces.push({ personId: PERSONS[rightIndex], role: "Sonde_connue" });
    }
    addImage(imageIndex++,
      collideAcquisitionGroup && probeIndex === 0 ? "reference-1" : `probe-group-${probeIndex + 1}`,
      probeFaces);
  }
  addImage(imageIndex++, "probe-single", [{ personId: PERSONS[0], role: "Sonde_connue" }]);
  for (let negativeIndex = 0; negativeIndex < 7; negativeIndex += 1) {
    addImage(imageIndex++, `negative-${negativeIndex + 1}`, []);
  }

  authorizationRows.push({
    Code_personne: "IGNORED",
    Code_photo: "not-in-corpus.jpg",
    Role_demande: "Exclue",
    Statut_inclusion: "Exclu",
    Reference_preuve_chiffree: "ignored",
    Note_minimale: ""
  });
  authorizationRows.push({
    Code_personne: "PENDING",
    Code_photo: "pending.jpg",
    Role_demande: "Sonde_connue",
    Statut_inclusion: "A_verifier",
    Reference_preuve_chiffree: "ignored",
    Note_minimale: ""
  });

  return {
    annotationRows,
    authorizationRows,
    groupRows,
    photoNames
  };
}

function validateFixture(fixture) {
  return validateFaceE4ExploratoryInput({
    annotationRows: parseDelimitedText(rowsToCsv([
      "image_name", "image_width", "image_height", "label_name",
      "bbox_x", "bbox_y", "bbox_width", "bbox_height", "person_id"
    ], fixture.annotationRows)),
    authorizationRows: parseDelimitedText(rowsToCsv([
      "Code_personne", "Code_photo", "Role_demande", "Statut_inclusion",
      "Reference_preuve_chiffree", "Note_minimale"
    ], fixture.authorizationRows)),
    groupRows: parseDelimitedText(rowsToCsv([
      "Code_photo", "Id_groupe_acquisition", "Methode_regroupement"
    ], fixture.groupRows, ";"), { delimiter: ";" }),
    photoNames: fixture.photoNames
  });
}

function createFakeEngine(dataset) {
  const embeddingCalls = [];
  return {
    embeddingCalls,
    async detectFaces(image) {
      const sourceImage = dataset.images[image.data[0] - 1];
      return sourceImage.faces.map((face, index) => ({
        faceId: `face-${image.data[0]}-${index}`,
        box: face.box,
        landmarks: []
      }));
    },
    async createEmbedding(image, detection) {
      const parts = detection.faceId.split("-");
      const sourceImage = dataset.images[Number(parts[1]) - 1];
      const personId = sourceImage.faces[Number(parts[2])].personId;
      embeddingCalls.push(personId);
      const vectorIndex = PERSONS.indexOf(personId);
      const vector = new Float32Array(PERSONS.length);
      vector[vectorIndex] = 1;
      return vector;
    }
  };
}

test("validates the reduced E.4 schema using only synthetic rows", () => {
  const dataset = validateFixture(createSyntheticCorpus());
  assert.deepEqual(dataset.counts, {
    images: 26,
    faceImages: 19,
    faceInstances: 32,
    noFaceImages: 7,
    enrolledPeople: 4,
    unknownPeople: 0
  });
  assert.equal(dataset.images.filter(image => image.faces.length > 1).length, 13);
  assert.equal(dataset.images[0].faces[0].role, "Reference");
});

test("rejects a shared reference/known-probe acquisition group before inference", () => {
  const fixture = createSyntheticCorpus({
    collideAcquisitionGroup: true,
    multiFaceReference: true
  });
  assert.throws(() => validateFixture(fixture), {
    name: "FaceE4InputError",
    code: "acquisition-group-collision"
  });
});

test("accepts a multi-face reference only with one annotated box for its person", () => {
  const dataset = validateFixture(createSyntheticCorpus({ multiFaceReference: true }));
  assert.deepEqual(dataset.counts, {
    images: 26,
    faceImages: 19,
    faceInstances: 32,
    noFaceImages: 7,
    enrolledPeople: 4,
    unknownPeople: 0
  });
  assert.equal(dataset.images[0].faces.length, 2);

  const ambiguousFixture = createSyntheticCorpus({ multiFaceReference: true });
  const referenceName = ambiguousFixture.photoNames[0];
  const referenceRows = ambiguousFixture.annotationRows
    .filter(row => row.image_name === referenceName);
  referenceRows[1].person_id = PERSONS[0];
  assert.throws(() => validateFixture(ambiguousFixture), {
    name: "FaceE4InputError",
    code: "reference-face-ambiguous"
  });
});

test("enrolls a multi-face reference from only the annotated person_id crop", async () => {
  const image = {
    width: 4,
    height: 2,
    data: new Uint8Array(4 * 2 * 4)
  };
  for (let y = 0; y < image.height; y += 1) {
    for (let x = 0; x < image.width; x += 1) {
      const offset = (y * image.width + x) * 4;
      image.data[offset] = x < 2 ? 11 : 22;
      image.data[offset + 3] = 255;
    }
  }
  const faces = [
    { personId: PERSONS[1], role: "Sonde_connue", box: { x: 0, y: 0, width: 2, height: 2 } },
    { personId: PERSONS[0], role: "Reference", box: { x: 2, y: 0, width: 2, height: 2 } }
  ];
  const referenceCrop = cropAnnotatedReference(image, faces, PERSONS[0]);
  const detectedDimensions = [];
  const embeddingInputs = [];
  const engine = {
    async detectFaces(input) {
      detectedDimensions.push([input.width, input.height]);
      if (input.width === image.width) {
        return faces.map((face, index) => ({
          faceId: `full-${index}`,
          box: face.box,
          landmarks: []
        }));
      }
      return [{
        faceId: "reference-crop",
        box: { x: 0, y: 0, width: input.width, height: input.height },
        landmarks: []
      }];
    },
    async createEmbedding(input) {
      embeddingInputs.push({
        width: input.width,
        height: input.height,
        firstPixel: input.data[0]
      });
      return new Float32Array([1, 0, 0, 0]);
    }
  };
  const accumulator = new FaceE4ExploratoryAccumulator({
    engine,
    enrolledPeople: new Set(PERSONS)
  });

  await accumulator.processImage({
    imageRecord: {
      name: "synthetic-multi-face-reference",
      noFace: false,
      faces,
      referenceCrops: [{
        faceIndex: 1,
        personId: PERSONS[0],
        image: referenceCrop
      }]
    },
    image
  });

  assert.deepEqual(detectedDimensions, [[4, 2], [2, 2]]);
  assert.deepEqual(embeddingInputs, [{ width: 2, height: 2, firstPixel: 22 }]);
});

test("rejects missing or ambiguous annotated reference boxes", () => {
  const image = {
    width: 4,
    height: 2,
    data: new Uint8Array(4 * 2 * 4)
  };
  const faces = [
    { personId: PERSONS[0], role: "Reference", box: { x: 0, y: 0, width: 2, height: 2 } },
    { personId: PERSONS[1], role: "Sonde_connue", box: { x: 2, y: 0, width: 2, height: 2 } }
  ];
  assert.throws(
    () => cropAnnotatedReference(image, faces, "MISSING"),
    { name: "FaceE4ReferenceCropError", code: "reference-face-missing" }
  );
  assert.throws(
    () => cropAnnotatedReference(image, [
      ...faces,
      { personId: PERSONS[0], role: "Reference", box: { x: 0, y: 0, width: 1, height: 1 } }
    ], PERSONS[0]),
    { name: "FaceE4ReferenceCropError", code: "reference-face-ambiguous" }
  );
});

test("reports only aggregate detection and closed-set top-1 results", async () => {
  const dataset = validateFixture(createSyntheticCorpus());
  const engine = createFakeEngine(dataset);
  const accumulator = new FaceE4ExploratoryAccumulator({
    engine,
    enrolledPeople: dataset.enrolledPeople
  });

  for (const [index, imageRecord] of dataset.images.entries()) {
    const data = new Uint8Array(4 * 4 * 4);
    data[0] = index + 1;
    await accumulator.processImage({
      imageRecord,
      image: { width: 4, height: 4, data }
    });
  }

  const report = accumulator.finalize();
  assert.equal(report.qualification, false);
  assert.equal(report.detection.truePositives, 32);
  assert.equal(report.detection.noFaceImages, 7);
  assert.equal(report.detection.noFaceImagesWithDetection, 0);
  assert.equal(report.dataset.unknownPeople, 0);
  assert.equal(report.detection.unknownProbeFaces, 0);
  assert.equal(report.detection.unknownProbeDetected, 0);
  assert.equal(report.knownProbeIdentification.top1Evaluated, 28);
  assert.equal(report.knownProbeIdentification.top1Correct, 28);
  assert.equal(report.knownProbeIdentification.top1SimilaritySummary.count, 28);
  assert.equal(JSON.stringify(report).includes("PERSON-"), false);
  assert.equal(JSON.stringify(report).includes("synthetic-"), false);
  assert.ok(report.limits.some(limit => limit.includes("annotated person_id crop")
    && limit.includes("FACE-021")));
  assert.equal(Object.keys(report).some(key => /far|falseAcceptRate/i.test(key)), false);
});

test("the local E.4 decoder uses the EXIF-oriented coordinate frame", async () => {
  const pngHeader = new Uint8Array(24);
  pngHeader.set([0x89, 0x50, 0x4e, 0x47]);
  new DataView(pngHeader.buffer).setUint32(16, 4);
  new DataView(pngHeader.buffer).setUint32(20, 2);
  let bitmapOptions;
  const decode = createBoundedImageDecoder({
    maxEdge: 2,
    imageOrientation: "from-image",
    createBitmap: async (_blob, options) => {
      bitmapOptions = options;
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

  const decoded = await decode(new Blob([pngHeader]));
  assert.equal(bitmapOptions.imageOrientation, "from-image");
  assert.equal(decoded.width, 2);
  assert.equal(decoded.height, 1);
});

test("Chromium decodes EXIF-oriented JPEG dimensions before bounded resizing", async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    const jpegBytes = await page.evaluate(async () => {
      const canvas = document.createElement("canvas");
      canvas.width = 4;
      canvas.height = 2;
      const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", 1));
      return Array.from(new Uint8Array(await blob.arrayBuffer()));
    });
    const orientedJpeg = addJpegExifOrientation(new Uint8Array(jpegBytes), 6);
    const dimensions = await page.evaluate(async bytes => {
      const blob = new Blob([Uint8Array.from(bytes)], { type: "image/jpeg" });
      const source = await createImageBitmap(blob, { imageOrientation: "from-image" });
      const sourceSize = { width: source.width, height: source.height };
      source.close();
      const resized = await createImageBitmap(blob, {
        imageOrientation: "from-image",
        resizeWidth: 1,
        resizeHeight: 2
      });
      const resizedSize = { width: resized.width, height: resized.height };
      resized.close();
      return { sourceSize, resizedSize };
    }, Array.from(orientedJpeg));
    assert.deepEqual(dimensions, {
      sourceSize: { width: 2, height: 4 },
      resizedSize: { width: 1, height: 2 }
    });
  } finally {
    await browser.close();
  }
});

test("the local runner processes the 26-row synthetic corpus without real photos", async () => {
  const fixture = createSyntheticCorpus();
  const corpusRoot = await mkdtemp(join(tmpdir(), "face-e4-synthetic-"));
  const photoRoot = join(corpusRoot, "photos");
  await mkdir(photoRoot);
  try {
    await Promise.all(fixture.photoNames.map((name, index) =>
      writeFile(join(photoRoot, name), createBlackPng(100, 64, index + 1))));
    const annotationHeaders = [
      "image_name", "image_width", "image_height", "label_name",
      "bbox_x", "bbox_y", "bbox_width", "bbox_height", "person_id"
    ];
    const annotationPath = join(corpusRoot, "annotations.csv");
    await writeFile(annotationPath, rowsToCsv(annotationHeaders, fixture.annotationRows));
    await writeFile(join(corpusRoot, "authorizations.csv"), rowsToCsv([
      "Code_personne", "Code_photo", "Role_demande", "Statut_inclusion",
      "Reference_preuve_chiffree", "Note_minimale"
    ], fixture.authorizationRows));
    await writeFile(join(corpusRoot, "groups.csv"), rowsToCsv([
      "Code_photo", "Id_groupe_acquisition", "Methode_regroupement"
    ], fixture.groupRows, ";"));

    const projectRoot = fileURLToPath(new URL("..", import.meta.url));
    const runnerPath = join(projectRoot, "scripts", "face-e4-local-runner.js");
    const yunetPath = join(projectRoot, "tests", "fixtures", "face-models", "face_detection_yunet_2023mar.onnx");
    const sfacePath = join(projectRoot, "tests", "fixtures", "face-models", "face_recognition_sface_2021dec.onnx");
    const invalidInputArgs = [
      "--photos", join(corpusRoot, "missing-photos"),
      "--annotations", join(corpusRoot, "missing-annotations.csv"),
      "--authorizations", join(corpusRoot, "missing-authorizations.csv"),
      "--groups", join(corpusRoot, "missing-groups.csv"),
      "--yunet-model", join(corpusRoot, "missing-yunet.onnx"),
      "--sface-model", join(corpusRoot, "missing-sface.onnx"),
      "--annotation-coordinates", "chromium-exif-oriented-pixels"
    ];
    for (const [scoreThreshold, nmsThreshold] of [["0.5", "0.3"], ["0.6", "0.4"]]) {
      const thresholdResult = spawnSync(process.execPath, [
        runnerPath,
        ...invalidInputArgs,
        "--detector-threshold", scoreThreshold,
        "--nms-threshold", nmsThreshold
      ], {
        cwd: projectRoot,
        encoding: "utf8",
        timeout: 120_000
      });
      assert.equal(thresholdResult.status, 1, thresholdResult.stderr);
      assert.match(thresholdResult.stderr, /threshold-configuration/);
      assert.doesNotMatch(thresholdResult.stderr, /photos-unavailable|csv-rows/);
    }

    const baseArgs = [
      runnerPath,
      "--photos", photoRoot,
      "--authorizations", join(corpusRoot, "authorizations.csv"),
      "--groups", join(corpusRoot, "groups.csv"),
      "--detector-threshold", "0.6",
      "--nms-threshold", "0.3",
      "--annotation-coordinates", "chromium-exif-oriented-pixels"
    ];
    const mismatchRows = fixture.annotationRows.map(row => row.image_name === fixture.photoNames[0]
      ? { ...row, image_width: "64", image_height: "100" }
      : row);
    const mismatchPath = join(corpusRoot, "annotation-dimensions-mismatch.csv");
    await writeFile(mismatchPath, rowsToCsv(annotationHeaders, mismatchRows));
    const mismatchResult = spawnSync(process.execPath, [
      ...baseArgs,
      "--annotations", mismatchPath,
      "--yunet-model", join(corpusRoot, "unopened-yunet.onnx"),
      "--sface-model", join(corpusRoot, "unopened-sface.onnx")
    ], {
      cwd: projectRoot,
      encoding: "utf8",
      timeout: 120_000,
      maxBuffer: 8 * 1024 * 1024
    });
    assert.equal(mismatchResult.status, 1, mismatchResult.stderr);
    assert.match(mismatchResult.stderr, /annotation-dimensions-mismatch/);
    assert.doesNotMatch(mismatchResult.stderr, /initialization-failed/);

    const workerInitResult = spawnSync(process.execPath, [
      ...baseArgs,
      "--annotations", annotationPath,
      "--yunet-model", join(corpusRoot, "PERSON-SECRET-yunet.onnx"),
      "--sface-model", join(corpusRoot, "PHOTO-SECRET-sface.onnx")
    ], {
      cwd: projectRoot,
      encoding: "utf8",
      timeout: 120_000,
      maxBuffer: 8 * 1024 * 1024
    });
    assert.equal(workerInitResult.error, undefined, workerInitResult.error?.message);
    assert.equal(workerInitResult.status, 1, workerInitResult.stderr);
    assert.equal(workerInitResult.stdout, "");
    const structuredError = JSON.parse(workerInitResult.stderr);
    assert.deepEqual(Object.keys(structuredError), ["error"]);
    assert.deepEqual(Object.keys(structuredError.error).sort(), ["message", "step", "subcode"]);
    assert.equal(structuredError.error.step, "worker-init");
    assert.equal(structuredError.error.subcode, "ENOENT");
    assert.match(structuredError.error.message, /no such file|ENOENT/i);
    assert.doesNotMatch(workerInitResult.stderr, /PERSON-SECRET|PHOTO-SECRET|synthetic-01\.png|\.onnx|[A-Za-z]:\\/i);
    assert.doesNotMatch(workerInitResult.stderr, /\d/);

    const result = spawnSync(process.execPath, [
      ...baseArgs,
      "--annotations", annotationPath,
      "--yunet-model", yunetPath,
      "--sface-model", sfacePath
    ], {
      cwd: projectRoot,
      encoding: "utf8",
      timeout: 120_000,
      maxBuffer: 8 * 1024 * 1024
    });

    assert.equal(result.error, undefined, result.error?.message);
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.equal(report.status, "exploratory-local");
    assert.equal(report.qualification, false);
    assert.equal(report.dataset.images, 26);
    assert.equal(report.dataset.faceImages, 19);
    assert.equal(report.dataset.faceInstances, 32);
    assert.equal(report.dataset.noFaceImages, 7);
    assert.equal(report.dataset.exactByteDuplicateCheck, "passed");
    assert.equal(report.detection.unknownProbeFaces, 0);
    assert.equal(report.knownProbeIdentification.groundTruthFaces, 28);
    assert.deepEqual(report.configuration.yunet, {
      scoreThreshold: 0.6,
      nmsThreshold: 0.3,
      maxDetections: 8400
    });
    assert.ok(report.limits.some(limit => limit.includes("Id_groupe_acquisition")));
    assert.ok(report.limits.some(limit => limit.includes("do not qualify") && limit.includes("E.4")));
    assert.equal(report.configuration.processing, "local only");
    assert.equal(report.configuration.annotationCoordinateFrame, "chromium-exif-oriented-pixels");
    assert.equal(report.configuration.exifOrientationMode, "chromium-from-image");
    assert.equal(JSON.stringify(report).includes("PERSON-"), false);
    assert.equal(JSON.stringify(report).includes("synthetic-"), false);
  } finally {
    await rm(corpusRoot, { recursive: true, force: true });
  }
});
