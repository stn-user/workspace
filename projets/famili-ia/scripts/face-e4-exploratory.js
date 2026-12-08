import { rankFaceProfiles } from "../face-matching.js";

const MATCH_IOU_THRESHOLD = 0.5;

export class FaceE4ReferenceCropError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "FaceE4ReferenceCropError";
    this.code = code;
  }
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

export function cropAnnotatedReference(image, faces, personId) {
  if (!image || !Number.isInteger(image.width) || image.width <= 0
    || !Number.isInteger(image.height) || image.height <= 0
    || !(image.data instanceof Uint8Array) && !(image.data instanceof Uint8ClampedArray)
    || image.data.length !== image.width * image.height * 4
    || !Array.isArray(faces) || typeof personId !== "string" || !personId) {
    throw new FaceE4ReferenceCropError(
      "reference-crop-input",
      "L'image ou les annotations de référence sont invalides."
    );
  }

  const targets = faces
    .map((face, index) => ({ face, index }))
    .filter(({ face }) => face?.personId === personId);
  if (!targets.length) {
    throw new FaceE4ReferenceCropError(
      "reference-face-missing",
      "La boîte annotée de la personne de référence est absente."
    );
  }
  if (targets.length !== 1 || targets[0].face.role !== "Reference") {
    throw new FaceE4ReferenceCropError(
      "reference-face-ambiguous",
      "La boîte annotée de la personne de référence n'est pas unique."
    );
  }

  const { face: target, index: targetIndex } = targets[0];
  const box = target.box;
  if (!box || ![box.x, box.y, box.width, box.height].every(Number.isFinite)
    || box.width <= 0 || box.height <= 0) {
    throw new FaceE4ReferenceCropError(
      "reference-box-invalid",
      "La boîte annotée de référence est invalide."
    );
  }

  for (const [index, other] of faces.entries()) {
    if (index === targetIndex) continue;
    const otherBox = other?.box;
    if (!otherBox || ![otherBox.x, otherBox.y, otherBox.width, otherBox.height].every(Number.isFinite)
      || otherBox.width <= 0 || otherBox.height <= 0) {
      throw new FaceE4ReferenceCropError(
        "reference-box-invalid",
        "Une boîte annotée de l'image de référence est invalide."
      );
    }
    const overlapWidth = Math.min(box.x + box.width, otherBox.x + otherBox.width)
      - Math.max(box.x, otherBox.x);
    const overlapHeight = Math.min(box.y + box.height, otherBox.y + otherBox.height)
      - Math.max(box.y, otherBox.y);
    if (overlapWidth > 0 && overlapHeight > 0) {
      throw new FaceE4ReferenceCropError(
        "reference-face-ambiguous",
        "La boîte de référence chevauche une autre boîte annotée."
      );
    }
  }

  const left = Math.floor(box.x);
  const top = Math.floor(box.y);
  const right = Math.ceil(box.x + box.width);
  const bottom = Math.ceil(box.y + box.height);
  if (left < 0 || top < 0 || right > image.width || bottom > image.height
    || right <= left || bottom <= top) {
    throw new FaceE4ReferenceCropError(
      "reference-box-invalid",
      "La boîte annotée de référence dépasse l'image décodée."
    );
  }

  const width = right - left;
  const height = bottom - top;
  const data = new Uint8Array(width * height * 4);
  for (let row = 0; row < height; row += 1) {
    const sourceStart = ((top + row) * image.width + left) * 4;
    data.set(image.data.subarray(sourceStart, sourceStart + width * 4), row * width * 4);
  }
  return { width, height, data };
}

function matchBoxes(groundTruth, detections) {
  const edges = groundTruth.map(truth => detections
    .map((detection, detectionIndex) => ({
      detectionIndex,
      iou: intersectionOverUnion(truth.box, detection.box)
    }))
    .filter(edge => edge.iou >= MATCH_IOU_THRESHOLD)
    .sort((left, right) => right.iou - left.iou || left.detectionIndex - right.detectionIndex));
  const detectionOwners = new Array(detections.length).fill(-1);
  const groundTruthOrder = edges.map((candidates, index) => ({ index, count: candidates.length }))
    .sort((left, right) => left.count - right.count || left.index - right.index);

  function assign(truthIndex, visited) {
    for (const { detectionIndex } of edges[truthIndex]) {
      if (visited.has(detectionIndex)) continue;
      visited.add(detectionIndex);
      if (detectionOwners[detectionIndex] === -1
        || assign(detectionOwners[detectionIndex], visited)) {
        detectionOwners[detectionIndex] = truthIndex;
        return true;
      }
    }
    return false;
  }

  for (const { index } of groundTruthOrder) assign(index, new Set());
  const truthToDetection = new Map();
  detectionOwners.forEach((truthIndex, detectionIndex) => {
    if (truthIndex !== -1) truthToDetection.set(truthIndex, detectionIndex);
  });
  return truthToDetection;
}

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
}

function summarizeScores(values) {
  if (!values.length) return null;
  return {
    count: values.length,
    minimum: Math.min(...values),
    median: median(values),
    maximum: Math.max(...values)
  };
}

function hasExpectedProfileSet(profiles, enrolledPeople) {
  return [...enrolledPeople].every(personId => (profiles.get(personId)?.length ?? 0) > 0);
}

function validateReferenceCrops(imageRecord) {
  const crops = imageRecord.referenceCrops ?? [];
  if (!Array.isArray(crops)) {
    throw new FaceE4ReferenceCropError(
      "reference-crop-input",
      "Les recadrages de référence sont invalides."
    );
  }

  const references = imageRecord.faces
    .map((face, faceIndex) => ({ face, faceIndex }))
    .filter(({ face }) => face.role === "Reference");
  const referencePeople = new Set();
  for (const { face } of references) {
    if (referencePeople.has(face.personId)) {
      throw new FaceE4ReferenceCropError(
        "reference-face-ambiguous",
        "Plusieurs boîtes de référence ciblent la même personne dans l'image."
      );
    }
    referencePeople.add(face.personId);
  }

  const byFaceIndex = new Map();
  for (const crop of crops) {
    const face = Number.isInteger(crop?.faceIndex) ? imageRecord.faces[crop.faceIndex] : null;
    const image = crop?.image;
    if (!face || face.role !== "Reference" || crop.personId !== face.personId
      || byFaceIndex.has(crop.faceIndex)) {
      throw new FaceE4ReferenceCropError(
        "reference-crop-ambiguous",
        "Un recadrage ne correspond pas à une boîte de référence unique."
      );
    }
    if (!image || !Number.isInteger(image.width) || image.width <= 0
      || !Number.isInteger(image.height) || image.height <= 0
      || !(image.data instanceof Uint8Array) && !(image.data instanceof Uint8ClampedArray)
      || image.data.length !== image.width * image.height * 4) {
      throw new FaceE4ReferenceCropError(
        "reference-crop-input",
        "Un recadrage de référence est invalide."
      );
    }
    byFaceIndex.set(crop.faceIndex, crop);
  }

  if (imageRecord.faces.length > 1) {
    for (const { faceIndex } of references) {
      if (!byFaceIndex.has(faceIndex)) {
        throw new FaceE4ReferenceCropError(
          "reference-crop-missing",
          "Le recadrage annoté d'une référence multi-visages est absent."
        );
      }
    }
  } else if (crops.length) {
    throw new FaceE4ReferenceCropError(
      "reference-crop-ambiguous",
      "Un recadrage explicite n'est attendu que pour une référence multi-visages."
    );
  }
  return byFaceIndex;
}

export class FaceE4ExploratoryAccumulator {
  #engine;
  #enrolledPeople;
  #profiles = new Map();
  #processedNames = new Set();
  #groundTruthFaces = 0;
  #detectedFaces = 0;
  #truePositives = 0;
  #falsePositives = 0;
  #falseNegatives = 0;
  #faceImages = 0;
  #noFaceImages = 0;
  #noFaceImagesWithDetection = 0;
  #noFaceDetections = 0;
  #unknownProbeFaces = 0;
  #unknownProbeDetected = 0;
  #knownProbeFaces = 0;
  #knownProbeDetected = 0;
  #top1Scores = [];
  #top1Correct = 0;
  #top1Incorrect = 0;
  #top1Ties = 0;
  #referenceFaces = 0;
  #referenceFacesDetected = 0;

  constructor({ engine, enrolledPeople }) {
    if (!engine || typeof engine.detectFaces !== "function"
      || typeof engine.createEmbedding !== "function"
      || !(enrolledPeople instanceof Set) || enrolledPeople.size !== 4) {
      throw new TypeError("Le moteur et les quatre profils enrôlés sont requis.");
    }
    this.#engine = engine;
    this.#enrolledPeople = new Set(enrolledPeople);
  }

  async processImage({ imageRecord, image }) {
    if (!imageRecord || typeof imageRecord.name !== "string"
      || this.#processedNames.has(imageRecord.name)
      || !Array.isArray(imageRecord.faces)
      || !image || !Number.isInteger(image.width) || !Number.isInteger(image.height)
      || !(image.data instanceof Uint8Array) && !(image.data instanceof Uint8ClampedArray)) {
      throw new TypeError("L'entrée image de l'évaluation exploratoire est invalide.");
    }
    const referenceCrops = validateReferenceCrops(imageRecord);
    this.#processedNames.add(imageRecord.name);
    const signal = new AbortController().signal;
    const detections = await this.#engine.detectFaces(image, { signal });
    const matches = matchBoxes(imageRecord.faces, detections);
    this.#groundTruthFaces += imageRecord.faces.length;
    this.#detectedFaces += detections.length;
    this.#truePositives += matches.size;
    this.#falseNegatives += imageRecord.faces.length - matches.size;
    this.#falsePositives += detections.length - matches.size;

    if (imageRecord.noFace) {
      this.#noFaceImages += 1;
      this.#noFaceDetections += detections.length;
      if (detections.length) this.#noFaceImagesWithDetection += 1;
      return;
    }
    this.#faceImages += 1;

    for (const [faceIndex, face] of imageRecord.faces.entries()) {
      if (face.role === "Sonde_inconnue") {
        this.#unknownProbeFaces += 1;
        if (matches.has(faceIndex)) this.#unknownProbeDetected += 1;
        continue;
      }
      if (face.role === "Reference") {
        this.#referenceFaces += 1;
        let embedding;
        if (imageRecord.faces.length > 1) {
          const crop = referenceCrops.get(faceIndex);
          const cropDetections = await this.#engine.detectFaces(crop.image, { signal });
          if (cropDetections.length !== 1) {
            throw new FaceE4ReferenceCropError(
              "reference-crop-detection",
              "Le recadrage de référence ne contient pas exactement un visage détecté."
            );
          }
          embedding = await this.#engine.createEmbedding(crop.image, cropDetections[0], { signal });
        } else {
          if (!matches.has(faceIndex) || detections.length !== 1) continue;
          embedding = await this.#engine.createEmbedding(image, detections[matches.get(faceIndex)], { signal });
        }
        const profileEmbeddings = this.#profiles.get(face.personId) ?? [];
        profileEmbeddings.push(embedding);
        this.#profiles.set(face.personId, profileEmbeddings);
        this.#referenceFacesDetected += 1;
        continue;
      }
      if (face.role !== "Sonde_connue") {
        throw new TypeError("Rôle facial inattendu dans l'entrée d'évaluation.");
      }
      this.#knownProbeFaces += 1;
      if (!matches.has(faceIndex)) continue;
      this.#knownProbeDetected += 1;
      if (!hasExpectedProfileSet(this.#profiles, this.#enrolledPeople)) continue;

      const embedding = await this.#engine.createEmbedding(image, detections[matches.get(faceIndex)], { signal });
      const ranking = rankFaceProfiles(embedding, [...this.#profiles].map(([id, embeddings]) => ({
        id,
        embeddings
      })));
      if (!ranking.length) continue;
      const bestScore = ranking[0].similarity;
      const topCandidates = ranking.filter(candidate => candidate.similarity === bestScore);
      this.#top1Scores.push(bestScore);
      if (topCandidates.length !== 1) {
        this.#top1Ties += 1;
      } else if (topCandidates[0].profileId === face.personId) {
        this.#top1Correct += 1;
      } else {
        this.#top1Incorrect += 1;
      }
    }
  }

  finalize({ expectedImageCount = 26 } = {}) {
    if (this.#processedNames.size !== expectedImageCount
      || this.#faceImages + this.#noFaceImages !== expectedImageCount) {
      throw new TypeError("Le nombre d'images traitées ne correspond pas au périmètre E.4.");
    }
    const referencesComplete = hasExpectedProfileSet(this.#profiles, this.#enrolledPeople);
    const top1Evaluated = this.#top1Scores.length;
    return {
      reportVersion: 1,
      status: "exploratory-local",
      qualification: false,
      scope: "26-image exploratory pass; no statistical inference",
      dataset: {
        images: expectedImageCount,
        faceImages: this.#faceImages,
        faceInstances: this.#groundTruthFaces,
        noFaceImages: this.#noFaceImages,
        enrolledProfiles: this.#enrolledPeople.size,
        unknownPeople: 0
      },
      detection: {
        groundTruthFaces: this.#groundTruthFaces,
        detectedFaces: this.#detectedFaces,
        truePositives: this.#truePositives,
        falsePositives: this.#falsePositives,
        falseNegatives: this.#falseNegatives,
        recall: this.#groundTruthFaces ? this.#truePositives / this.#groundTruthFaces : null,
        precision: this.#detectedFaces ? this.#truePositives / this.#detectedFaces : null,
        noFaceImages: this.#noFaceImages,
        noFaceImagesWithDetection: this.#noFaceImagesWithDetection,
        noFaceDetections: this.#noFaceDetections,
        unknownProbeFaces: this.#unknownProbeFaces,
        unknownProbeDetected: this.#unknownProbeDetected
      },
      knownProbeIdentification: {
        status: referencesComplete ? "evaluated" : "not-evaluated-reference-incomplete",
        groundTruthFaces: this.#knownProbeFaces,
        detectedFaces: this.#knownProbeDetected,
        top1Evaluated: referencesComplete ? top1Evaluated : 0,
        top1Correct: referencesComplete ? this.#top1Correct : null,
        top1Incorrect: referencesComplete ? this.#top1Incorrect : null,
        top1Ties: referencesComplete ? this.#top1Ties : null,
        top1Accuracy: referencesComplete && top1Evaluated
          ? this.#top1Correct / top1Evaluated
          : null,
        top1SimilaritySummary: referencesComplete ? summarizeScores(this.#top1Scores) : null,
        referenceProfilesWithTemplate: this.#profiles.size,
        referenceProfilesExpected: this.#enrolledPeople.size
      },
      limits: [
        "known probes use closed-set top-1 ranking only; no decision threshold or calibration",
        "no unknown probe is included; open-set identification and FAR are not evaluated",
        "multi-face E.4 references use the unique annotated person_id crop; this is not the product FACE-021 enrollment flow",
        "aggregate scores only; no image, person, per-probe score, vector, or association is reported",
        "only byte-identical duplicates are checked; visual near-duplicates rely on Id_groupe_acquisition",
        "exploratory results do not qualify the model or close E.4"
      ]
    };
  }
}

export function matchGroundTruthBoxes(groundTruth, detections) {
  return matchBoxes(groundTruth, detections);
}
