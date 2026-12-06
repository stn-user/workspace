import assert from "node:assert/strict";
import test from "node:test";
import {
  calibrateSyntheticThresholds,
  createSyntheticFaceE4Dataset,
  evaluateSyntheticSplit,
  partitionSyntheticDataset,
  runSyntheticFaceE4Evaluation
} from "../scripts/face-e4-evaluation.js";

function metricRecords() {
  return [
    {
      sampleId: "a-gallery", subjectId: "known-a", acquisitionGroupId: "a-gallery-capture",
      imageHash: "hash-a-gallery", embedding: [1, 0], enrolled: true, role: "gallery",
      adjudicationStatus: "adjudicated"
    },
    {
      sampleId: "a-correct", subjectId: "known-a", acquisitionGroupId: "a-probe-capture",
      imageHash: "hash-a-correct", embedding: [1, 0], enrolled: true, role: "probe",
      adjudicationStatus: "adjudicated"
    },
    {
      sampleId: "a-rejected", subjectId: "known-a", acquisitionGroupId: "a-second-probe",
      imageHash: "hash-a-rejected", embedding: [-1, 0], enrolled: true, role: "probe",
      adjudicationStatus: "adjudicated"
    },
    {
      sampleId: "b-gallery", subjectId: "known-b", acquisitionGroupId: "b-gallery-capture",
      imageHash: "hash-b-gallery", embedding: [0, 1], enrolled: true, role: "gallery",
      adjudicationStatus: "adjudicated"
    },
    {
      sampleId: "b-correct", subjectId: "known-b", acquisitionGroupId: "b-probe-capture",
      imageHash: "hash-b-correct", embedding: [0, 1], enrolled: true, role: "probe",
      adjudicationStatus: "adjudicated"
    },
    {
      sampleId: "unknown-accepted", subjectId: "unknown-a", acquisitionGroupId: "unknown-capture",
      imageHash: "hash-unknown", embedding: [0.8, 0.6], enrolled: false, role: "probe",
      adjudicationStatus: "adjudicated"
    }
  ];
}

test("partitions by connected subject/acquisition groups deterministically", () => {
  const dataset = createSyntheticFaceE4Dataset();
  const first = partitionSyntheticDataset(dataset, { seed: "repeatable" });
  const second = partitionSyntheticDataset(dataset, { seed: "repeatable" });
  assert.deepEqual(first.map(record => record.partition), second.map(record => record.partition));

  for (const key of ["subjectId", "acquisitionGroupId"]) {
    const partitions = new Map();
    for (const record of first) {
      const seen = partitions.get(record[key]) ?? new Set();
      seen.add(record.partition);
      partitions.set(record[key], seen);
    }
    assert.ok([...partitions.values()].every(values => values.size === 1), `${key} crossed partitions`);
  }
  assert.ok(first.some(record => record.partition === "calibration"));
  assert.ok(first.some(record => record.partition === "test"));

  const linkedDataset = structuredClone(dataset);
  const knownProbe = linkedDataset.records.find(record =>
    record.subjectId === "synthetic-known-a" && record.role === "probe");
  const unknownProbe = linkedDataset.records.find(record =>
    record.subjectId === "synthetic-unknown-a");
  unknownProbe.acquisitionGroupId = knownProbe.acquisitionGroupId;
  const linked = partitionSyntheticDataset(linkedDataset, { seed: "linked-acquisitions" });
  assert.equal(linked.find(record => record.subjectId === knownProbe.subjectId).partition,
    linked.find(record => record.subjectId === unknownProbe.subjectId).partition);
});

test("rejects duplicate images, unadjudicated rows, and non-synthetic datasets", () => {
  const dataset = createSyntheticFaceE4Dataset();
  const duplicate = structuredClone(dataset);
  duplicate.records[1].imageHash = duplicate.records[0].imageHash;
  assert.throws(() => partitionSyntheticDataset(duplicate), /Image dupliquée/);

  const unadjudicated = structuredClone(dataset);
  unadjudicated.records[0].adjudicationStatus = "pending";
  assert.throws(() => partitionSyntheticDataset(unadjudicated), /non adjugé/);

  assert.throws(() => partitionSyntheticDataset({
    formatVersion: 1,
    kind: "real",
    records: dataset.records
  }), /jeux synthétiques/);
});

test("reports open-set 1:N identification, FAR, FRR, unknowns, and clustered intervals", () => {
  const result = evaluateSyntheticSplit(metricRecords(), {
    minimumSimilarity: 0.7,
    minimumMargin: 0.1
  }, { bootstrapIterations: 250, seed: "metrics" });

  assert.equal(result.probes, 4);
  assert.equal(result.enrolledProbes, 3);
  assert.equal(result.unknownProbes, 1);
  assert.equal(result.correctIdentifications, 2);
  assert.equal(result.falseRejects, 1);
  assert.equal(result.falseAccepts, 1);
  assert.equal(result.identificationRate, 2 / 3);
  assert.equal(result.falseRejectRate, 1 / 3);
  assert.equal(result.falseAcceptRate, 1);
  assert.equal(result.uncertainty.falseRejectRate.clusters, 2);
  assert.equal(result.uncertainty.falseAcceptRate.clusters, 1);
  assert.ok(result.uncertainty.falseRejectRate.lower <= result.falseRejectRate);
  assert.ok(result.uncertainty.falseRejectRate.upper >= result.falseRejectRate);
});

test("calibrates only on calibration records and evaluates a distinct held-out test partition", () => {
  const dataset = createSyntheticFaceE4Dataset();
  const report = runSyntheticFaceE4Evaluation({
    dataset,
    bootstrapIterations: 100,
    calibration: {
      maximumFalseAcceptRate: 0,
      minimumSimilarityCandidates: [0.7, 0.8, 0.9],
      minimumMarginCandidates: [0.05, 0.1]
    }
  });
  const partitions = partitionSyntheticDataset(dataset);
  const calibrationSubjects = new Set(partitions.filter(record => record.partition === "calibration")
    .map(record => record.subjectId));
  const testSubjects = new Set(partitions.filter(record => record.partition === "test")
    .map(record => record.subjectId));
  assert.ok([...calibrationSubjects].every(subject => !testSubjects.has(subject)));
  assert.equal(report.status, "synthetic-mechanics-only");
  assert.equal(report.qualification, false);
  assert.deepEqual(report.independentTest.thresholds, report.calibration.thresholds);
  assert.match(report.independentTest.metrics.uncertainty.falseRejectRate.method, /grouped by subject/);

  const changedTest = structuredClone(dataset);
  for (const record of changedTest.records) {
    if (partitions.find(item => item.sampleId === record.sampleId)?.partition === "test"
      && record.role === "probe") {
      record.embedding = record.enrolled ? [0, -1] : [1, 0];
    }
  }
  const changedReport = runSyntheticFaceE4Evaluation({
    dataset: changedTest,
    bootstrapIterations: 100,
    calibration: {
      maximumFalseAcceptRate: 0,
      minimumSimilarityCandidates: [0.7, 0.8, 0.9],
      minimumMarginCandidates: [0.05, 0.1]
    }
  });
  assert.deepEqual(changedReport.calibration.thresholds, report.calibration.thresholds);
});

test("rejects calibration without explicit criteria or a feasible FAR constraint", () => {
  assert.throws(() => calibrateSyntheticThresholds(metricRecords(), {}), /FAR maximal explicite/);
  assert.throws(() => calibrateSyntheticThresholds(metricRecords(), {
    maximumFalseAcceptRate: 0,
    minimumSimilarityCandidates: [-1],
    minimumMarginCandidates: [0]
  }), /Aucun seuil candidat/);
});
