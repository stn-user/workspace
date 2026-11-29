import assert from "node:assert/strict";
import test from "node:test";
import { buildAlertsIcs, buildAlertsSummary, exportableAlerts } from "../alert-export.js";

const sensitive = "Chaudière Viessmann facture-4521.pdf";
const alerts = [
  {
    id: "alert-doc-private-1", docId: "doc-private-1", source: "document", documentType: "garantie", type: "amber",
    title: `Garantie : ${sensitive}`, sourceExcerpt: "Montant 1 234,56 euros, contrat n° 998877", dueDate: "2026-12-31",
    status: "active", assigneeId: "u-camille"
  },
  { id: "alert-doc-2", docId: "doc-2", source: "document", documentType: "assurance", type: "red", title: "Assurance habitation", dueDate: "2026-12-20", status: "active", sourceReview: "source-changed" },
  { id: "alert-doc-3", docId: "doc-3", source: "document", documentType: "facture", type: "red", title: "Facture ignorée", dueDate: "2026-12-21", status: "ignored" },
  { id: "alert-doc-4", docId: "doc-4", source: "document", documentType: "facture", type: "red", title: "Facture terminée", dueDate: "2026-12-22", status: "resolved" },
  { id: "demo-alert", source: "demo", documentType: "garantie", type: "amber", title: "Exemple fictif", dueDate: "2026-12-23", status: "active" },
  { id: "alert-doc-5", docId: "doc-5", source: "document", documentType: "entretien", type: "blue", title: "Sans date", dueDate: "n'importe quoi", status: "active" }
];
const now = new Date("2026-11-29T10:00:00Z");

test("seules les alertes de documents actives et datées sont exportées, triées par échéance", () => {
  assert.deepEqual(exportableAlerts(alerts).map(alert => alert.id), ["alert-doc-2", "alert-doc-private-1"]);
});

test("le fichier .ics est un agenda valide en CRLF, avec un événement par rappel et sans donnée du document", async () => {
  const ics = await buildAlertsIcs(alerts, now);
  assert.match(ics, /^BEGIN:VCALENDAR\r\nVERSION:2\.0\r\n/);
  assert.ok(ics.endsWith("END:VCALENDAR\r\n"));
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, 2);
  assert.equal((ics.match(/END:VEVENT/g) || []).length, 2);
  assert.ok(!/[^\r]\n/.test(ics), "chaque fin de ligne est CRLF");

  for (const forbidden of ["Viessmann", "4521", "1 234", "998877", "doc-private", "alert-doc", "Camille", "u-camille", "Assurance habitation"]) {
    assert.ok(!ics.includes(forbidden), `ne doit pas contenir ${forbidden}`);
  }
  assert.match(ics, /SUMMARY:Échéance garantie · Famili-IA/);
  assert.match(ics, /CATEGORIES:Famili-IA,Garantie/);
});

test("les dates sont des journées entières, la fin est le lendemain et l'année change correctement", async () => {
  const ics = await buildAlertsIcs(alerts, now);
  assert.match(ics, /DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101\r\n/);
  assert.match(ics, /DTSTART;VALUE=DATE:20261220\r\nDTEND;VALUE=DATE:20261221\r\n/);
  assert.match(ics, /DTSTAMP:20261129T100000Z/);
  assert.match(ics, /TRIGGER:-P3D/);
});

test("une source à vérifier est exportée en provisoire et signalée", async () => {
  const ics = await buildAlertsIcs(alerts, now);
  const events = ics.split("BEGIN:VEVENT").slice(1);
  const unverified = events.find(event => event.includes("DTSTART;VALUE=DATE:20261220"));
  const verified = events.find(event => event.includes("DTSTART;VALUE=DATE:20261231"));
  assert.match(unverified, /STATUS:TENTATIVE/);
  assert.match(unverified.replace(/\r\n /g, ""), /Source à vérifier/);
  assert.match(verified, /STATUS:CONFIRMED/);
});

test("l'identifiant d'événement est stable et ne révèle pas l'identifiant local", async () => {
  const first = await buildAlertsIcs(alerts, now);
  const second = await buildAlertsIcs(alerts, new Date("2027-01-01T00:00:00Z"));
  const uids = ics => ics.match(/UID:[^\r\n]+/g);
  assert.deepEqual(uids(first), uids(second));
  assert.equal(new Set(uids(first)).size, 2);
  assert.match(uids(first)[0], /^UID:[0-9a-f]{32}@famili-ia\.local$/);
});

test("les lignes longues sont repliées à 75 octets sans couper un caractère accentué", async () => {
  const ics = await buildAlertsIcs(alerts, now);
  const encoder = new TextEncoder();
  for (const line of ics.split("\r\n")) assert.ok(encoder.encode(line).length <= 75, `ligne trop longue : ${line}`);
  assert.ok(ics.includes("\r\n "), "la description est repliée");
  assert.ok(!ics.includes("\uFFFD"));
});

test("le résumé texte ne contient que catégorie, date et niveau", () => {
  const summary = buildAlertsSummary(alerts, now);
  assert.match(summary, /^Rappels Famili-IA \(au 29 novembre 2026\)/);
  assert.match(summary, /• 20 décembre 2026 — Assurance \(à traiter\), date à vérifier/);
  assert.match(summary, /• 31 décembre 2026 — Garantie \(à anticiper\)/);
  for (const forbidden of ["Viessmann", "4521", "1 234", "998877", "Camille"]) assert.ok(!summary.includes(forbidden));
  assert.match(buildAlertsSummary([], now), /Aucun rappel en cours\./);
});
