import { chromium } from "@playwright/test";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// FACE-L2 : campagne de mesure des scores d'identification (FACE-011). Mesure seulement : aucun seuil appliqué,
// aucune écriture. Les photos, noms et fichiers restent en mémoire ; seul un jeu anonymisé (scores, marges, statuts,
// relecture) est écrit. Variables : FACE_CORPUS, FACE_ANNOTATION, FACE_PEOPLE ([{reference: "FICHIER.JPG"}…]),
// FACE_OUT_DIR, FACE_BASE_URL.
const corpus = process.env.FACE_CORPUS;
const annotationPath = process.env.FACE_ANNOTATION;
const people = JSON.parse(process.env.FACE_PEOPLE ?? "[]");
const outDir = process.env.FACE_OUT_DIR ?? join(process.cwd(), "tmp-face-l2");
const baseUrl = process.env.FACE_BASE_URL ?? "http://127.0.0.1:4173";
const DETECTOR_THRESHOLD = 0.35; // valeurs de l'application (face-experimental-config.js), inchangées
const NMS_THRESHOLD = 0.35;
const PROVISIONAL = { minimumSimilarity: 0.75, minimumMargin: 0.1 };
const IOU_MATCH = 0.3;
if (!corpus || people.length === 0) throw new Error("FACE_CORPUS et FACE_PEOPLE sont requis.");
mkdirSync(outDir, { recursive: true });

const stem = value => value.replace(/\.[^.]+$/, "").toLowerCase();
const photoNames = readdirSync(corpus).filter(name => /\.jpe?g$/i.test(name)).sort();

// Annotation : visages et personnes (codes techniques) par image
const annotation = new Map();
if (annotationPath) {
  for (const line of readFileSync(annotationPath, "utf8").split(/\r?\n/).filter(Boolean).slice(1)) {
    const [label, x, y, width, height, image, imageWidth, imageHeight, person] = line.split(",");
    const key = stem(image ?? "");
    if (!annotation.has(key)) annotation.set(key, { width: Number(imageWidth), height: Number(imageHeight), faces: [] });
    if (label === "Face") {
      annotation.get(key).faces.push({ x: Number(x), y: Number(y), width: Number(width), height: Number(height), person: person ?? "" });
    }
  }
}

const browser = await chromium.launch();
const page = await browser.newPage();
const external = [];
// Tout hôte externe est bloqué : la mesure est strictement locale ; les requêtes d'amorçage de l'application sont consignées.
await page.route("**/*", route => {
  const url = new URL(route.request().url());
  if (["127.0.0.1", "localhost"].includes(url.hostname) || !url.protocol.startsWith("http")) return route.continue();
  external.push(url.hostname);
  return route.abort();
});
await page.goto(baseUrl);
await page.evaluate(async ({ detector, nms }) => {
  const [{ createYuNetSFaceEngine }, { createBoundedImageDecoder }, { rankFaceProfiles }, { loadVerifiedFaceModels }] = await Promise.all([
    import("/face-onnx-engine.js"), import("/face-image-decoder.js"), import("/face-matching.js"), import("/face-model-manifest.js")
  ]);
  const models = await loadVerifiedFaceModels({
    fetchModel: async name => (await fetch(`/tests/fixtures/face-models/${encodeURIComponent(name)}`)).arrayBuffer()
  });
  const engine = await createYuNetSFaceEngine({ ...models, detectorThreshold: detector, nmsThreshold: nms });
  const decode = createBoundedImageDecoder();
  const toBlob = b64 => new Blob([Uint8Array.from(atob(b64), char => char.charCodeAt(0))], { type: "image/jpeg" });
  const signal = new AbortController().signal;
  const profiles = [];
  window.__f = {
    async enroll(id, b64) {
      const image = await decode(toBlob(b64), { signal });
      const faces = await engine.detectFaces(image, { signal });
      if (faces.length !== 1) return { ok: false, faces: faces.length };
      const embedding = await engine.createEmbedding(image, faces[0], { signal });
      profiles.push({ id, embeddings: [Array.from(embedding)] });
      return { ok: true };
    },
    async analyze(b64) {
      const image = await decode(toBlob(b64), { signal });
      const faces = await engine.detectFaces(image, { signal });
      const out = [];
      for (const face of faces) {
        const embedding = await engine.createEmbedding(image, face, { signal });
        const ranked = rankFaceProfiles(embedding, profiles).map(item => ({ id: item.profileId, score: item.similarity }));
        out.push({ box: face.box, ranked });
      }
      return { width: image.width, height: image.height, faces: out };
    }
  };
}, { detector: DETECTOR_THRESHOLD, nms: NMS_THRESHOLD });

// Références (identifiants anonymes R1..Rn, ordre aléatoire) ; l'identité n'est jamais utilisée
const refIds = people.filter(person => person.reference).map((_, index) => `R${index + 1}`);
const shuffledRefIds = [...refIds].sort(() => randomBytes(1)[0] - 128);
const referenceByRef = new Map();
const referencePhotos = new Set();
for (const [index, person] of people.filter(entry => entry.reference).entries()) {
  const ref = shuffledRefIds[index];
  const result = await page.evaluate(([id, b64]) => window.__f.enroll(id, b64), [ref, readFileSync(join(corpus, person.reference)).toString("base64")]);
  if (!result.ok) throw new Error(`Référence refusée (${result.faces} visage(s)).`);
  referenceByRef.set(ref, stem(person.reference));
  referencePhotos.add(stem(person.reference));
}

// Personne annotée de chaque référence (via la photo de référence, un seul visage annoté)
const personOfRef = new Map();
for (const [ref, key] of referenceByRef) {
  const entry = annotation.get(key);
  if (entry?.faces.length === 1) personOfRef.set(ref, entry.faces[0].person);
}

function iou(a, b) {
  const x1 = Math.max(a.x, b.x), y1 = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.width, b.x + b.width), y2 = Math.min(a.y + a.height, b.y + b.height);
  const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
  const union = a.width * a.height + b.width * b.height - inter;
  return union > 0 ? inter / union : 0;
}

const photoOrder = [...photoNames].sort(() => randomBytes(1)[0] - 128);
const photoAnon = new Map(photoOrder.map((name, index) => [name, `P${String(index + 1).padStart(2, "0")}`]));
const records = [];
const sizeMismatches = [];
let detectedFaces = 0;
let annotatedFaces = 0;
let annotatedDetected = 0;
const t0 = Date.now();
for (const name of photoNames) {
  const analysis = await page.evaluate(b64 => window.__f.analyze(b64), readFileSync(join(corpus, name)).toString("base64"));
  const key = stem(name);
  const truth = annotation.get(key);
  let scale = null;
  if (truth && truth.width > 0) {
    const sx = analysis.width / truth.width;
    const sy = analysis.height / truth.height;
    if (Math.abs(sx - sy) > 0.02) sizeMismatches.push(photoAnon.get(name));
    scale = { sx, sy };
  }
  const annotated = (truth?.faces ?? []).map(face => scale
    ? { ...face, x: face.x * scale.sx, y: face.y * scale.sy, width: face.width * scale.sx, height: face.height * scale.sy }
    : face);
  annotatedFaces += annotated.length;
  const pairs = [];
  analysis.faces.forEach((face, faceIndex) => annotated.forEach((target, targetIndex) => {
    const value = iou(face.box, target);
    if (value >= IOU_MATCH) pairs.push({ faceIndex, targetIndex, value });
  }));
  pairs.sort((a, b) => b.value - a.value);
  const matchedFace = new Map();
  const usedTargets = new Set();
  for (const pair of pairs) {
    if (matchedFace.has(pair.faceIndex) || usedTargets.has(pair.targetIndex)) continue;
    matchedFace.set(pair.faceIndex, pair.targetIndex);
    usedTargets.add(pair.targetIndex);
  }
  annotatedDetected += usedTargets.size;
  detectedFaces += analysis.faces.length;
  analysis.faces.forEach((face, faceIndex) => {
    const ranked = face.ranked;
    const top = ranked[0];
    const second = ranked[1];
    const targetIndex = matchedFace.get(faceIndex);
    let truthKind = "unannotated";
    let review = "indéterminée";
    if (targetIndex !== undefined) {
      const person = annotated[targetIndex].person;
      const enrolledRef = [...personOfRef].find(([, code]) => code === person)?.[0];
      truthKind = enrolledRef ? "enrolled" : "other";
      review = enrolledRef && enrolledRef === top.id ? "correcte" : "incorrecte";
    }
    const margin = second ? top.score - second.score : null;
    const base = top.score >= PROVISIONAL.minimumSimilarity;
    const status = !base ? "unknown" : (margin !== null && margin < PROVISIONAL.minimumMargin ? "ambiguous" : "candidate");
    records.push({
      photo: photoAnon.get(name),
      referencePhoto: referencePhotos.has(key),
      faceNumber: faceIndex + 1,
      truthKind,
      review,
      top1: { ref: top.id, score: top.score },
      top2: second ? { ref: second.id, score: second.score } : null,
      top3: ranked[2] ? { ref: ranked[2].id, score: ranked[2].score } : null,
      margin,
      statusUnderProvisionalThresholds: status
    });
  });
}
await browser.close();
const analysisMs = Date.now() - t0;

// Identifiants de visages anonymes
records.sort((a, b) => a.photo.localeCompare(b.photo) || a.faceNumber - b.faceNumber);
records.forEach((record, index) => { record.face = `F${String(index + 1).padStart(3, "0")}`; });

// Statistiques
const percentile = (sorted, p) => {
  if (sorted.length === 0) return null;
  const position = (sorted.length - 1) * p;
  const lower = Math.floor(position), upper = Math.ceil(position);
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower);
};
const describe = values => {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (sorted.length === 0) return { n: 0 };
  const mean = sorted.reduce((sum, v) => sum + v, 0) / sorted.length;
  const round = v => (v === null ? null : Math.round(v * 10000) / 10000);
  return {
    n: sorted.length, min: round(sorted[0]), max: round(sorted.at(-1)), mean: round(mean), median: round(percentile(sorted, 0.5)),
    p5: round(percentile(sorted, 0.05)), p10: round(percentile(sorted, 0.1)), p25: round(percentile(sorted, 0.25)),
    p75: round(percentile(sorted, 0.75)), p90: round(percentile(sorted, 0.9)), p95: round(percentile(sorted, 0.95))
  };
};
const wilson = (k, n) => {
  if (n === 0) return null;
  const z = 1.96, p = k / n;
  const denominator = 1 + z * z / n;
  const center = (p + z * z / (2 * n)) / denominator;
  const half = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / denominator;
  return [Math.round(Math.max(0, center - half) * 1000) / 1000, Math.round(Math.min(1, center + half) * 1000) / 1000];
};

function analyzeSet(label, set) {
  const byReview = review => set.filter(record => record.review === review);
  const distributions = {
    score: describe(set.map(record => record.top1.score)),
    margin: describe(set.map(record => record.margin)),
    scoreCorrect: describe(byReview("correcte").map(record => record.top1.score)),
    scoreIncorrect: describe(byReview("incorrecte").map(record => record.top1.score)),
    scoreIncorrectEnrolled: describe(set.filter(record => record.truthKind === "enrolled" && record.review === "incorrecte").map(record => record.top1.score)),
    scoreOther: describe(set.filter(record => record.truthKind === "other").map(record => record.top1.score)),
    marginCorrect: describe(byReview("correcte").map(record => record.margin)),
    marginIncorrect: describe(byReview("incorrecte").map(record => record.margin))
  };
  const counts = {
    faces: set.length,
    correct: byReview("correcte").length,
    incorrect: byReview("incorrecte").length,
    indeterminate: byReview("indéterminée").length,
    enrolledFaces: set.filter(record => record.truthKind === "enrolled").length,
    otherFaces: set.filter(record => record.truthKind === "other").length,
    unannotatedFaces: set.filter(record => record.truthKind === "unannotated").length,
    statusUnderProvisional: Object.fromEntries(["candidate", "ambiguous", "unknown"].map(status => [status, set.filter(record => record.statusUnderProvisionalThresholds === status).length]))
  };
  const simulate = (similarity, margin) => {
    const proposals = set.filter(record => record.top1.score >= similarity && (record.margin === null || record.margin >= margin));
    const correct = proposals.filter(record => record.review === "correcte").length;
    const incorrect = proposals.filter(record => record.review === "incorrecte").length;
    const indeterminate = proposals.length - correct - incorrect;
    const decided = correct + incorrect;
    return {
      similarity, margin, proposals: proposals.length, correct, incorrect, indeterminate,
      errorRate: decided ? Math.round(incorrect / decided * 1000) / 1000 : null,
      errorRateCI95: wilson(incorrect, decided),
      coverage: set.length ? Math.round(proposals.length / set.length * 1000) / 1000 : null,
      coverageOfEnrolledFaces: counts.enrolledFaces ? Math.round(proposals.filter(record => record.truthKind === "enrolled" && record.review === "correcte").length / counts.enrolledFaces * 1000) / 1000 : null
    };
  };
  const grid = [];
  for (let similarity = 0.3; similarity <= 0.9001; similarity += 0.05) {
    for (const margin of [0, 0.05, 0.1, 0.15, 0.2, 0.3]) grid.push(simulate(Math.round(similarity * 100) / 100, margin));
  }
  // Niveaux candidats du palier 1 : meilleure couverture sous un plafond d'erreurs observées
  const level = ceiling => {
    const eligible = grid.filter(cell => cell.proposals > 0 && (cell.errorRate ?? 0) <= ceiling && cell.incorrect <= Math.floor(ceiling * Math.max(1, cell.proposals - cell.indeterminate)));
    eligible.sort((a, b) => b.proposals - a.proposals || b.similarity - a.similarity || b.margin - a.margin);
    return eligible[0] ?? null;
  };
  const palier1 = { zeroObservedError: level(0), upTo5Percent: level(0.05), upTo10Percent: level(0.1) };
  const namedLevels = [
    { name: "très élevé", similarity: 0.75, margin: 0.1 },
    { name: "élevé", similarity: 0.6, margin: 0.1 },
    { name: "moyen", similarity: 0.45, margin: 0.05 }
  ];
  const floors = [
    { name: "plancher 0,30 / marge 0", similarity: 0.3, margin: 0 },
    { name: "plancher 0,35 / marge 0,05", similarity: 0.35, margin: 0.05 },
    { name: "plancher 0,40 / marge 0,05", similarity: 0.4, margin: 0.05 }
  ];
  const split = (p1, floor) => {
    const inP1 = record => record.top1.score >= p1.similarity && (record.margin === null || record.margin >= p1.margin);
    const inFloor = record => record.top1.score >= floor.similarity && (record.margin === null || record.margin >= floor.margin);
    const set1 = set.filter(inP1);
    const set2 = set.filter(record => !inP1(record) && inFloor(record));
    const set3 = set.filter(record => !inP1(record) && !inFloor(record));
    const incorrect = items => items.filter(record => record.review === "incorrecte").length;
    const decided = items => items.filter(record => record.review !== "indéterminée").length;
    const share = items => Math.round(items.length / set.length * 1000) / 1000;
    return {
      palier1: { faces: set1.length, share: share(set1), incorrect: incorrect(set1), errorRate: decided(set1) ? Math.round(incorrect(set1) / decided(set1) * 1000) / 1000 : null, errorRateCI95: wilson(incorrect(set1), decided(set1)) },
      palier2: { faces: set2.length, share: share(set2), incorrect: incorrect(set2), correctionRate: decided(set2) ? Math.round(incorrect(set2) / decided(set2) * 1000) / 1000 : null },
      palier3: { faces: set3.length, share: share(set3), enrolledFacesLeftUnknown: set3.filter(record => record.truthKind === "enrolled").length, otherFacesLeftUnknown: set3.filter(record => record.truthKind === "other").length }
    };
  };
  const namedSplits = namedLevels.flatMap(p1 => floors.map(floor => ({ palier1Level: p1, palier2Floor: floor, ...split(p1, floor) })));
  const perReference = Object.fromEntries(refIds.map(ref => {
    const own = set.filter(record => record.truthKind === "enrolled" && record.top1.ref === ref && record.review === "correcte");
    return [ref, describe(own.map(record => record.top1.score))];
  }));
  const palier2for = cell => cell;
  return {
    label, counts, distributions, provisionalCell: simulate(PROVISIONAL.minimumSimilarity, PROVISIONAL.minimumMargin), grid, palier1, namedSplits, perReferenceCorrectScores: perReference,
    palierSplit: null
  };
}

const withReferences = analyzeSet("références incluses", records);
const withoutReferences = analyzeSet("références exclues", records.filter(record => !record.referencePhoto));

const personCounts = new Map();
const facesPerPhoto = new Map();
for (const [key, entry] of annotation) {
  if (!photoNames.some(name => stem(name) === key)) continue;
  facesPerPhoto.set(entry.faces.length, (facesPerPhoto.get(entry.faces.length) ?? 0) + 1);
  for (const face of entry.faces) personCounts.set(face.person, (personCounts.get(face.person) ?? 0) + 1);
}
const summary = {
  campaign: "FACE-L2",
  engine: "yunet-2023mar + sface-2021dec, onnxruntime-web 1.31.1 (Chromium sur PC)",
  detector: { threshold: DETECTOR_THRESHOLD, nms: NMS_THRESHOLD },
  provisionalThresholdsNotApplied: PROVISIONAL,
  composition: {
    distinctAnnotatedPersons: personCounts.size,
    annotatedFacesPerPerson: [...personCounts.values()].sort((a, b) => b - a),
    photosByAnnotatedFaceCount: Object.fromEntries([...facesPerPhoto].sort((a, b) => a[0] - b[0]))
  },
  corpus: { photos: photoNames.length, annotatedPhotos: [...annotation.keys()].filter(key => photoNames.some(name => stem(name) === key)).length, referenceCount: refIds.length, annotatedFaces, detectedFaces, annotatedFacesDetected: annotatedDetected, detectionRecall: annotatedFaces ? Math.round(annotatedDetected / annotatedFaces * 1000) / 1000 : null, photosWithSizeMismatch: sizeMismatches.length },
  analysisMs,
  blockedExternalRequestHosts: [...new Set(external)],
  withReferences: withReferences,
  withoutReferences: withoutReferences
};
writeFileSync(join(outDir, "face-l2-summary.json"), JSON.stringify(summary, null, 2));
const dataset = records.map(record => ({
  face: record.face, photo: record.photo, referencePhoto: record.referencePhoto, truthKind: record.truthKind, review: record.review,
  top1Ref: record.top1.ref, top1Score: Math.round(record.top1.score * 10000) / 10000,
  top2Ref: record.top2?.ref ?? null, top2Score: record.top2 ? Math.round(record.top2.score * 10000) / 10000 : null,
  top3Ref: record.top3?.ref ?? null, top3Score: record.top3 ? Math.round(record.top3.score * 10000) / 10000 : null,
  margin: record.margin === null ? null : Math.round(record.margin * 10000) / 10000,
  statusUnderProvisionalThresholds: record.statusUnderProvisionalThresholds
}));
writeFileSync(join(outDir, "face-l2-dataset.json"), JSON.stringify({ schema: "face-l2-dataset-v1", note: "Identifiants anonymes ; aucune photo, aucun nom, aucune boîte, aucun gabarit.", records: dataset }, null, 2));
const columns = Object.keys(dataset[0]);
writeFileSync(join(outDir, "face-l2-dataset.csv"), [columns.join(","), ...dataset.map(row => columns.map(column => row[column] ?? "").join(","))].join("\n"));
console.log(JSON.stringify({ corpus: summary.corpus, counts: withReferences.counts, countsExcl: withoutReferences.counts, analysisMs, external: summary.externalHosts }, null, 1));
