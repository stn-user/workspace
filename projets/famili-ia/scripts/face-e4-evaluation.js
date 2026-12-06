import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { suggestProfileMatch, validateFaceMatchThresholds } from "../face-matching.js";

const REPORT_STATUS = "synthetic-mechanics-only";

function assertSyntheticDataset(dataset) {
  if (!dataset || dataset.formatVersion !== 1 || dataset.kind !== "synthetic"
    || !Array.isArray(dataset.records)) {
    throw new TypeError("Seuls les jeux synthétiques de format 1 sont acceptés.");
  }

  const sampleIds = new Set();
  const imageHashes = new Set();
  const subjectEnrollment = new Map();
  const acquisitionRoles = new Map();

  for (const [index, record] of dataset.records.entries()) {
    if (!record || typeof record !== "object"
      || typeof record.sampleId !== "string" || !record.sampleId.trim()
      || typeof record.subjectId !== "string" || !record.subjectId.trim()
      || typeof record.acquisitionGroupId !== "string" || !record.acquisitionGroupId.trim()
      || typeof record.imageHash !== "string" || !record.imageHash.trim()
      || !Array.isArray(record.embedding)
      || typeof record.enrolled !== "boolean"
      || !["gallery", "probe"].includes(record.role)
      || record.adjudicationStatus !== "adjudicated") {
      throw new TypeError(`Enregistrement synthétique ${index + 1} invalide ou non adjugé.`);
    }
    if (sampleIds.has(record.sampleId)) {
      throw new TypeError(`Identifiant synthétique dupliqué : ${record.sampleId}.`);
    }
    if (imageHashes.has(record.imageHash)) {
      throw new TypeError("Image dupliquée : dédupliquer avant le partitionnement.");
    }
    if (record.role === "gallery" && !record.enrolled) {
      throw new TypeError("Une personne inconnue ne peut pas avoir de référence galerie.");
    }
    sampleIds.add(record.sampleId);
    imageHashes.add(record.imageHash);

    const previousEnrollment = subjectEnrollment.get(record.subjectId);
    if (previousEnrollment !== undefined && previousEnrollment !== record.enrolled) {
      throw new TypeError("Le statut enrôlé doit être cohérent pour chaque personne.");
    }
    subjectEnrollment.set(record.subjectId, record.enrolled);

    const roleSet = acquisitionRoles.get(record.acquisitionGroupId) ?? new Set();
    roleSet.add(record.role);
    acquisitionRoles.set(record.acquisitionGroupId, roleSet);
  }

  for (const roles of acquisitionRoles.values()) {
    if (roles.size > 1) {
      throw new TypeError("Une acquisition ne peut pas être partagée entre galerie et sondes.");
    }
  }
}

function stableHash(value) {
  let hash = 2166136261;
  for (const character of value) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function createUnionFind() {
  const parents = new Map();
  const find = value => {
    if (!parents.has(value)) parents.set(value, value);
    const parent = parents.get(value);
    if (parent !== value) parents.set(value, find(parent));
    return parents.get(value);
  };
  return {
    find,
    union(left, right) {
      const leftRoot = find(left);
      const rightRoot = find(right);
      if (leftRoot !== rightRoot) parents.set(rightRoot, leftRoot);
    }
  };
}

function validateSplitRecords(records) {
  const subjects = new Map();
  const acquisitionGroups = new Map();

  for (const record of records) {
    const subjectPartition = subjects.get(record.subjectId);
    if (subjectPartition && subjectPartition !== record.partition) {
      throw new TypeError("Fuite de personne entre les partitions.");
    }
    subjects.set(record.subjectId, record.partition);

    const groupPartition = acquisitionGroups.get(record.acquisitionGroupId);
    if (groupPartition && groupPartition !== record.partition) {
      throw new TypeError("Fuite d'acquisition/rafale entre les partitions.");
    }
    acquisitionGroups.set(record.acquisitionGroupId, record.partition);
  }

  for (const partition of ["calibration", "test"]) {
    const selected = records.filter(record => record.partition === partition);
    const enrolledSubjects = new Set(selected.filter(record => record.enrolled).map(record => record.subjectId));
    const unknownSubjects = new Set(selected.filter(record => !record.enrolled).map(record => record.subjectId));
    if (enrolledSubjects.size === 0 || unknownSubjects.size === 0) {
      throw new TypeError(`La partition ${partition} doit contenir des personnes enrôlées et inconnues.`);
    }

    for (const subjectId of enrolledSubjects) {
      const subjectRecords = selected.filter(record => record.subjectId === subjectId);
      const galleryGroups = new Set(subjectRecords.filter(record => record.role === "gallery")
        .map(record => record.acquisitionGroupId));
      const probeGroups = new Set(subjectRecords.filter(record => record.role === "probe")
        .map(record => record.acquisitionGroupId));
      if (!galleryGroups.size || !probeGroups.size
        || [...galleryGroups].some(group => probeGroups.has(group))) {
        throw new TypeError("Chaque personne enrôlée exige des acquisitions galerie/sonde distinctes.");
      }
    }
    if (selected.some(record => !record.enrolled && record.role !== "probe")) {
      throw new TypeError("Les personnes inconnues ne doivent apparaître que comme sondes.");
    }
  }
}

export function partitionSyntheticDataset(dataset, {
  seed = "face-e4-synthetic-v1",
  calibrationFraction = 0.5
} = {}) {
  assertSyntheticDataset(dataset);
  if (typeof seed !== "string" || !seed.trim()) {
    throw new TypeError("Une graine non vide est requise pour le partitionnement.");
  }
  if (!Number.isFinite(calibrationFraction) || calibrationFraction <= 0 || calibrationFraction >= 1) {
    throw new TypeError("La fraction de calibration doit être comprise entre 0 et 1.");
  }

  const groups = createUnionFind();
  for (const record of dataset.records) {
    groups.union(`subject:${record.subjectId}`, `acquisition:${record.acquisitionGroupId}`);
  }

  const components = new Map();
  for (const record of dataset.records) {
    const root = groups.find(`subject:${record.subjectId}`);
    const component = components.get(root) ?? { records: [], key: root };
    component.records.push(record);
    components.set(root, component);
  }
  const orderedComponents = [...components.values()]
    .sort((left, right) => stableHash(`${seed}:${left.key}`) - stableHash(`${seed}:${right.key}`)
      || left.key.localeCompare(right.key));
  if (orderedComponents.length < 2) {
    throw new TypeError("Au moins deux groupes indépendants sont requis pour calibrer et tester.");
  }

  const calibrationCount = Math.min(
    orderedComponents.length - 1,
    Math.max(1, Math.round(orderedComponents.length * calibrationFraction))
  );
  const componentLabels = component => new Set(component.records.map(record =>
    record.enrolled ? "enrolled" : "unknown"));
  const partitionByComponent = new Map();
  const labelCandidates = ["enrolled", "unknown"].map(label => ({
    label,
    components: orderedComponents.filter(component => componentLabels(component).has(label))
  })).sort((left, right) => left.components.length - right.components.length);
  for (const { label, components: candidates } of labelCandidates) {
    const calibrationComponent = candidates.find(component =>
      partitionByComponent.get(component.key) === "calibration")
      ?? candidates.find(component => !partitionByComponent.has(component.key));
    const testComponent = candidates.find(component =>
      component !== calibrationComponent && partitionByComponent.get(component.key) === "test")
      ?? candidates.find(component => component !== calibrationComponent
        && !partitionByComponent.has(component.key));
    if (!calibrationComponent || !testComponent) {
      throw new TypeError(`Impossible de réserver le groupe ${label} dans les deux partitions.`);
    }
    partitionByComponent.set(calibrationComponent.key, "calibration");
    partitionByComponent.set(testComponent.key, "test");
  }

  let assignedCalibration = [...partitionByComponent.values()]
    .filter(partition => partition === "calibration").length;
  for (const component of orderedComponents) {
    if (partitionByComponent.has(component.key)) continue;
    const partition = assignedCalibration < calibrationCount ? "calibration" : "test";
    partitionByComponent.set(component.key, partition);
    if (partition === "calibration") assignedCalibration += 1;
  }
  const partitioned = dataset.records.map(record => ({
    ...record,
    partition: partitionByComponent.get(groups.find(`subject:${record.subjectId}`))
  }));
  validateSplitRecords(partitioned);
  return partitioned;
}

function scoreProbes(records, thresholds) {
  validateFaceMatchThresholds(thresholds);
  const profiles = new Map();
  for (const record of records) {
    if (record.role !== "gallery" || !record.enrolled) continue;
    const profile = profiles.get(record.subjectId) ?? { id: record.subjectId, embeddings: [] };
    profile.embeddings.push(record.embedding);
    profiles.set(record.subjectId, profile);
  }
  if (profiles.size === 0) {
    throw new TypeError("La partition ne contient aucune référence galerie.");
  }

  const gallery = [...profiles.values()];
  return records.filter(record => record.role === "probe").map(record => {
    const match = suggestProfileMatch(record.embedding, gallery, thresholds);
    const accepted = match.status === "candidate";
    return {
      subjectId: record.subjectId,
      enrolled: record.enrolled,
      accepted,
      correct: record.enrolled && accepted && match.profileId === record.subjectId,
      falseAccept: !record.enrolled && accepted,
      falseReject: record.enrolled && (!accepted || match.profileId !== record.subjectId),
      misidentification: record.enrolled && accepted && match.profileId !== record.subjectId
    };
  });
}

function summarizeOutcomes(outcomes) {
  const enrolled = outcomes.filter(outcome => outcome.enrolled);
  const unknown = outcomes.filter(outcome => !outcome.enrolled);
  const correctIdentifications = enrolled.filter(outcome => outcome.correct).length;
  const falseRejects = enrolled.filter(outcome => outcome.falseReject).length;
  const falseAccepts = unknown.filter(outcome => outcome.falseAccept).length;
  const misidentifications = enrolled.filter(outcome => outcome.misidentification).length;
  const accepted = outcomes.filter(outcome => outcome.accepted).length;
  return {
    probes: outcomes.length,
    enrolledProbes: enrolled.length,
    unknownProbes: unknown.length,
    correctIdentifications,
    falseRejects,
    falseAccepts,
    misidentifications,
    acceptedProbes: accepted,
    identificationRate: enrolled.length ? correctIdentifications / enrolled.length : null,
    falseRejectRate: enrolled.length ? falseRejects / enrolled.length : null,
    falseAcceptRate: unknown.length ? falseAccepts / unknown.length : null,
    coverage: outcomes.length ? accepted / outcomes.length : null,
    unknownAbstentionRate: unknown.length ? (unknown.length - falseAccepts) / unknown.length : null
  };
}

function createRandom(seed) {
  let state = stableHash(String(seed)) || 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 0x100000000;
  };
}

function percentile(values, proportion) {
  const ordered = [...values].sort((left, right) => left - right);
  const index = (ordered.length - 1) * proportion;
  const lower = Math.floor(index);
  const fraction = index - lower;
  return ordered[lower] + (ordered[Math.min(lower + 1, ordered.length - 1)] - ordered[lower]) * fraction;
}

function clusteredRateInterval(outcomes, enrolled, rateName, { iterations, seed }) {
  const matching = outcomes.filter(outcome => outcome.enrolled === enrolled);
  const clusters = new Map();
  for (const outcome of matching) {
    const cluster = clusters.get(outcome.subjectId) ?? [];
    cluster.push(outcome);
    clusters.set(outcome.subjectId, cluster);
  }
  const clusterValues = [...clusters.values()];
  if (!clusterValues.length) return null;

  const random = createRandom(seed);
  const rates = [];
  for (let iteration = 0; iteration < iterations; iteration += 1) {
    const sample = [];
    for (let index = 0; index < clusterValues.length; index += 1) {
      const clusterIndex = Math.floor(random() * clusterValues.length);
      sample.push(...clusterValues[clusterIndex]);
    }
    rates.push(summarizeOutcomes(sample)[rateName]);
  }
  return {
    confidenceLevel: 0.95,
    lower: percentile(rates, 0.025),
    upper: percentile(rates, 0.975),
    clusters: clusterValues.length,
    method: "percentile bootstrap, grouped by subject"
  };
}

export function evaluateSyntheticSplit(records, thresholds, {
  bootstrapIterations = 1000,
  seed = "face-e4-bootstrap-v1"
} = {}) {
  if (!Array.isArray(records) || records.length === 0) {
    throw new TypeError("Une partition synthétique non vide est requise.");
  }
  if (!Number.isInteger(bootstrapIterations) || bootstrapIterations < 1) {
    throw new TypeError("Le nombre de réplications bootstrap doit être un entier positif.");
  }
  const outcomes = scoreProbes(records, thresholds);
  const metrics = summarizeOutcomes(outcomes);
  return {
    ...metrics,
    uncertainty: {
      falseAcceptRate: clusteredRateInterval(outcomes, false, "falseAcceptRate", {
        iterations: bootstrapIterations,
        seed: `${seed}:far`
      }),
      falseRejectRate: clusteredRateInterval(outcomes, true, "falseRejectRate", {
        iterations: bootstrapIterations,
        seed: `${seed}:frr`
      })
    }
  };
}

export function calibrateSyntheticThresholds(records, {
  maximumFalseAcceptRate,
  minimumSimilarityCandidates,
  minimumMarginCandidates
}) {
  if (!Number.isFinite(maximumFalseAcceptRate) || maximumFalseAcceptRate < 0 || maximumFalseAcceptRate > 1) {
    throw new TypeError("Un taux FAR maximal explicite entre 0 et 1 est requis.");
  }
  if (!Array.isArray(minimumSimilarityCandidates) || minimumSimilarityCandidates.length === 0
    || !Array.isArray(minimumMarginCandidates) || minimumMarginCandidates.length === 0) {
    throw new TypeError("Les candidats de seuil de calibration doivent être explicites.");
  }

  const candidates = [];
  for (const minimumSimilarity of minimumSimilarityCandidates) {
    for (const minimumMargin of minimumMarginCandidates) {
      const thresholds = { minimumSimilarity, minimumMargin };
      validateFaceMatchThresholds(thresholds);
      const metrics = summarizeOutcomes(scoreProbes(records, thresholds));
      if (metrics.falseAcceptRate !== null && metrics.falseAcceptRate <= maximumFalseAcceptRate) {
        candidates.push({ thresholds, metrics });
      }
    }
  }
  if (!candidates.length) {
    throw new Error("Aucun seuil candidat ne respecte le FAR maximal sur la calibration synthétique.");
  }
  candidates.sort((left, right) =>
    left.metrics.falseRejectRate - right.metrics.falseRejectRate
    || left.metrics.falseAcceptRate - right.metrics.falseAcceptRate
    || right.thresholds.minimumSimilarity - left.thresholds.minimumSimilarity
    || right.thresholds.minimumMargin - left.thresholds.minimumMargin);
  return {
    thresholds: candidates[0].thresholds,
    metrics: candidates[0].metrics,
    objective: "minimize calibration FRR subject to the explicitly supplied calibration FAR ceiling"
  };
}

export function createSyntheticFaceE4Dataset() {
  const records = [];
  const subjects = [
    { id: "synthetic-known-a", enrolled: true, embedding: [1, 0] },
    { id: "synthetic-known-b", enrolled: true, embedding: [0, 1] },
    { id: "synthetic-known-c", enrolled: true, embedding: [-1, 0] },
    { id: "synthetic-known-d", enrolled: true, embedding: [0, -1] },
    { id: "synthetic-unknown-a", enrolled: false, embedding: [0.7, 0.7] },
    { id: "synthetic-unknown-b", enrolled: false, embedding: [-0.7, -0.7] }
  ];
  let sampleNumber = 0;
  for (const subject of subjects) {
    const roles = subject.enrolled ? ["gallery", "probe"] : ["probe"];
    for (const role of roles) {
      sampleNumber += 1;
      records.push({
        sampleId: `synthetic-sample-${sampleNumber}`,
        subjectId: subject.id,
        acquisitionGroupId: `${subject.id}-${role}-capture`,
        imageHash: `synthetic-image-hash-${sampleNumber}`,
        embedding: subject.embedding,
        enrolled: subject.enrolled,
        role,
        adjudicationStatus: "adjudicated"
      });
    }
  }
  return { formatVersion: 1, kind: "synthetic", records };
}

export function runSyntheticFaceE4Evaluation({
  dataset = createSyntheticFaceE4Dataset(),
  partition = {},
  calibration = {
    maximumFalseAcceptRate: 0,
    minimumSimilarityCandidates: [0.7, 0.8, 0.9],
    minimumMarginCandidates: [0.05, 0.1, 0.2]
  },
  bootstrapIterations = 1000
} = {}) {
  const records = partitionSyntheticDataset(dataset, partition);
  const calibrationRecords = records.filter(record => record.partition === "calibration");
  const testRecords = records.filter(record => record.partition === "test");
  const calibrationResult = calibrateSyntheticThresholds(calibrationRecords, calibration);
  const independentTest = evaluateSyntheticSplit(testRecords, calibrationResult.thresholds, {
    bootstrapIterations,
    seed: `${partition.seed ?? "face-e4-synthetic-v1"}:test`
  });
  return {
    reportVersion: 1,
    status: REPORT_STATUS,
    qualification: false,
    partitioning: {
      method: "deterministic connected components of subject and acquisition groups",
      calibrationSubjects: new Set(calibrationRecords.map(record => record.subjectId)).size,
      testSubjects: new Set(testRecords.map(record => record.subjectId)).size,
      calibrationSamples: calibrationRecords.length,
      testSamples: testRecords.length
    },
    calibration: {
      thresholds: calibrationResult.thresholds,
      objective: calibrationResult.objective,
      metrics: calibrationResult.metrics
    },
    independentTest: {
      thresholds: calibrationResult.thresholds,
      metrics: independentTest
    },
    limits: [
      "synthetic vectors and labels only; no biometric quality evidence",
      "not a production threshold or a go/no-go decision",
      "does not authorize real data, annotations, or opening a held-out test set"
    ]
  };
}

function runCli() {
  if (process.argv.length !== 3 || process.argv[2] !== "--synthetic") {
    process.stderr.write("Usage: node scripts/face-e4-evaluation.js --synthetic\n"
      + "This initial harness accepts no corpus path or real-data mode; E.6 remains a prerequisite.\n");
    process.exitCode = 2;
    return;
  }
  process.stdout.write(`${JSON.stringify(runSyntheticFaceE4Evaluation(), null, 2)}\n`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  runCli();
}
