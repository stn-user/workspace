import assert from "node:assert/strict";
import test from "node:test";
import {
  assignAlert,
  alertSuppressionId,
  getAlertAssigneeId,
  hashLegacyRecord,
  reconcileDocumentAlerts,
  removeUnmodifiedLegacyRecords
} from "../state.js";

test("l'empreinte d'une suppression distingue document, date et preuve", async () => {
  const alert = { source: "document", docId: "doc-1", dueDate: "2027-01-15", sourceExcerpt: "Fin : 15/01/2027" };
  const id = await alertSuppressionId(alert);
  assert.match(id, /^alert-suppression:[0-9a-f]{64}$/);
  assert.equal(await alertSuppressionId({ ...alert, status: "resolved", assigneeId: "membre" }), id);
  assert.equal(await alertSuppressionId({ ...alert, dueDate: "15/01/2027", sourceExcerpt: "  Fin : 15/01/2027  " }), id);
  for (const change of [{ docId: "doc-2" }, { dueDate: "2027-01-16" }, { sourceExcerpt: "Autre preuve" }]) {
    assert.notEqual(await alertSuppressionId({ ...alert, ...change }), id);
  }
  await assert.rejects(alertSuppressionId({ ...alert, docId: null }), /incomplète/);
});

test("le responsable d'une alerte est unique, le profil courant par défaut, et rien n'est stocké pour lui", () => {
  const members = ["u-camille", "u-alex"];
  const alert = { id: "alert-doc-1", docId: "doc-1", source: "document" };

  assert.equal(getAlertAssigneeId(alert, members, "u1"), "u1");
  const assigned = assignAlert(alert, "u-camille", members, "u1");
  assert.equal(assigned.assigneeId, "u-camille");
  assert.equal(getAlertAssigneeId(assigned, members, "u1"), "u-camille");
  assert.equal(alert.assigneeId, undefined);

  const reassigned = assignAlert(assigned, "u-alex", members, "u1");
  assert.equal(reassigned.assigneeId, "u-alex");
  assert.equal("assigneeId" in assignAlert(reassigned, "u1", members, "u1"), false);
  assert.throws(() => assignAlert(alert, "u-inconnu", members, "u1"), /n'existe plus/);
});

test("un responsable supprimé retombe sur le profil courant et la réconciliation conserve l'attribution", () => {
  const alert = { id: "alert-doc-1", docId: "doc-1", source: "document", assigneeId: "u-parti", dueDate: "2027-01-15" };
  assert.equal(getAlertAssigneeId(alert, ["u-camille"], "u1"), "u1");

  const generated = [{ id: "alert-doc-1", docId: "doc-1", dueDate: "2027-01-15", status: "active", source: "document" }];
  const reconciled = reconcileDocumentAlerts([{ ...alert, assigneeId: "u-camille" }], generated);
  assert.equal(reconciled.alerts[0].assigneeId, "u-camille");
});

test("removes only exact legacy-state matches and preserves edited records", async () => {
  const unchanged = { id: "legacy-user", name: "Synthetic example", preferences: { localAccess: true } };
  const edited = { ...unchanged, name: "User-edited value" };
  const unrelated = { id: "custom-user", name: "Custom value" };
  const removed = [];
  const expectedHash = await hashLegacyRecord(unchanged);

  const retained = await removeUnmodifiedLegacyRecords({
    users: [unchanged, edited, unrelated],
    family: []
  }, {
    users: { "legacy-user": expectedHash }
  }, async (storeName, id) => removed.push({ storeName, id }));

  assert.deepEqual(removed, [{ storeName: "users", id: "legacy-user" }]);
  assert.deepEqual(retained.users, [edited, unrelated]);
  assert.deepEqual(retained.family, []);
});

test("preserves legacy candidates when SHA-256 is unavailable", async () => {
  const candidate = { id: "legacy-user", name: "Synthetic example" };
  const cryptoDescriptor = Object.getOwnPropertyDescriptor(globalThis, "crypto");
  const originalWarn = console.warn;
  const warnings = [];
  delete globalThis.crypto;
  console.warn = message => warnings.push(message);
  try {
    const retained = await removeUnmodifiedLegacyRecords({
      users: [candidate]
    }, {
      users: { "legacy-user": "known-hash" }
    }, async () => assert.fail("must not delete without a verifiable hash"));

    assert.deepEqual(retained.users, [candidate]);
    assert.match(warnings[0], /SHA-256 indisponible.*données préservées/);
  } finally {
    Object.defineProperty(globalThis, "crypto", cryptoDescriptor);
    console.warn = originalWarn;
  }
});

test("reconciles document alerts idempotently and preserves choices and missing-copy alerts", () => {
  const existingAlerts = [
    { id: "demo-alert", title: "Exemple", type: "amber" },
    {
      id: "alert-doc-1",
      docId: "doc-1",
      dueDate: "2027-01-15",
      status: "ignored",
      notificationSentFor: "2027-01-15",
      notificationSentAt: "2027-01-12T10:00:00.000Z",
      snoozedUntil: "2027-01-13"
    },
    { id: "alert-deleted-doc", docId: "deleted-doc", source: "document", status: "resolved" }
  ];
  const generatedAlerts = [
    { id: "alert-doc-1", docId: "doc-1", dueDate: "2027-01-15", status: "active", source: "document" }
  ];

  const reconciled = reconcileDocumentAlerts(existingAlerts, generatedAlerts);
  assert.deepEqual(reconciled.alerts.map(({ id }) => id), ["demo-alert", "alert-doc-1", "alert-deleted-doc"]);
  assert.equal(reconciled.alerts[1].status, "ignored");
  assert.equal(reconciled.alerts[1].notificationSentFor, "2027-01-15");
  assert.equal(reconciled.alerts[1].notificationSentAt, "2027-01-12T10:00:00.000Z");
  assert.equal(reconciled.alerts[1].snoozedUntil, "2027-01-13");
  assert.equal(reconciled.alerts[2].status, "resolved");
  assert.equal(reconciled.alerts[2].sourceReview, "proof-unavailable");
  assert.deepEqual(reconciled.alertsToRemove, []);
  assert.deepEqual(reconcileDocumentAlerts(reconciled.alerts, generatedAlerts).alerts, reconciled.alerts);
});

test("keeps the previous due date and choices when a source proposes another date", () => {
  const existing = [{
    id: "alert-doc-1",
    docId: "doc-1",
    dueDate: "2027-01-15",
    status: "ignored",
    notificationSentFor: "2027-01-15",
    snoozedUntil: "2027-01-14",
    source: "document"
  }];
  const generated = [{
    id: "alert-doc-1",
    docId: "doc-1",
    dueDate: "2027-02-15",
    status: "active",
    source: "document"
  }];

  const reconciled = reconcileDocumentAlerts(existing, generated);
  assert.equal(reconciled.alerts[0].status, "ignored");
  assert.equal(reconciled.alerts[0].dueDate, "2027-01-15");
  assert.equal(reconciled.alerts[0].notificationSentFor, "2027-01-15");
  assert.equal(reconciled.alerts[0].notificationSentAt, undefined);
  assert.equal(reconciled.alerts[0].snoozedUntil, "2027-01-14");
  assert.equal(reconciled.alerts[0].sourceReview, "source-changed");
});

test("distinguishes missing copies, ambiguous identities and changed proofs without deleting reminders", () => {
  const alert = {
    id: "alert-doc", docId: "doc", source: "document", sourceId: "local",
    documentType: "assurance", dueDate: "2027-02-15", sourceExcerpt: "Fin : 15/02/2027",
    status: "resolved", sourceContentHash: "old-hash", sourceAccountFingerprint: "old-account"
  };
  const document = {
    id: "doc", isLocal: true, type: "assurance", expiryDate: alert.dueDate,
    expiryDateEvidence: alert.sourceExcerpt, contentProvenance: { hash: "old-hash" },
    oneDriveAccountFingerprint: "old-account"
  };
  assert.equal(reconcileDocumentAlerts([alert], [], []).alerts[0].sourceReview, "source-missing");
  assert.equal(reconcileDocumentAlerts([alert], [], [document, document]).alerts[0].sourceReview, "source-ambiguous");
  assert.equal(reconcileDocumentAlerts([alert], [], [{ ...document, expiryDate: null }]).alerts[0].sourceReview, "proof-unavailable");
  for (const change of [
    { contentProvenance: { hash: "new-hash" } }, { oneDriveAccountFingerprint: "new-account" },
    { driveSource: true }, { expiryDateEvidence: "Autre preuve" }
  ]) {
    const result = reconcileDocumentAlerts([alert], [], [{ ...document, ...change }]).alerts[0];
    assert.equal(result.sourceReview, "source-changed");
    assert.equal(result.status, "resolved");
    assert.equal(result.dueDate, alert.dueDate);
  }
  assert.equal(reconcileDocumentAlerts([alert], [], [document]).alerts[0].sourceReview, null);
});

test("keeps the complete account reference of confirmed actions when reconciling Dropbox copies", () => {
  const document = { id: "dropbox-reminder", dropboxSource: true, dropboxAccountFingerprint: "a".repeat(64),
    type: "garantie", expiryDate: "2027-01-15", expiryDateEvidence: "Fin de garantie : 2027-01-15" };
  const alert = { id: "alert-dropbox-reminder", docId: document.id, source: "document",
    sourceId: "dropbox", sourceAccountRef: "a".repeat(64), sourceAccountFingerprint: null,
    documentType: "garantie", dueDate: document.expiryDate, sourceExcerpt: document.expiryDateEvidence,
    status: "ignored", snoozedUntil: "2027-01-10" };
  assert.equal(reconcileDocumentAlerts([alert], [], [document]).alerts[0].sourceReview, null);
  const changed = reconcileDocumentAlerts([alert], [], [
    { ...document, dropboxAccountFingerprint: "b".repeat(64) }
  ]).alerts[0];
  assert.equal(changed.sourceReview, "source-changed");
  assert.equal(changed.status, "ignored");
  assert.equal(changed.snoozedUntil, "2027-01-10");
});
