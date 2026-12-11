/**
 * alert-export.js - Export manuel de rappels : fichier agenda (.ics) et résumé texte.
 *
 * Décision « résumé seul » : seuls la catégorie, la date et le niveau sont exportés. Le titre de l'alerte
 * (qui peut contenir un fournisseur ou un nom de fichier), l'extrait de preuve, l'identifiant du document et
 * le responsable ne sont jamais inclus. Famili-IA ne conserve aucune trace de l'envoi : un export ne peut
 * ni être retiré ni être mis à jour.
 */

import { normalizeAlertDate } from "./alert-engine.js";

const CATEGORY_LABELS = { garantie: "Garantie", assurance: "Assurance", facture: "Facture", entretien: "Entretien" };
const LEVEL_LABELS = { red: "à traiter", amber: "à anticiper", blue: "à surveiller", muted: "à surveiller" };
const ALARM_TRIGGER = "-P3D";

export function exportableAlerts(alerts) {
  return alerts
    .filter(alert => alert?.source === "document" && (alert.status || "active") === "active" && normalizeAlertDate(alert.dueDate))
    .sort((left, right) => normalizeAlertDate(left.dueDate).localeCompare(normalizeAlertDate(right.dueDate)));
}

function categoryLabel(alert) {
  return CATEGORY_LABELS[alert.documentType] || "Échéance";
}

export function escapeIcsText(value) {
  return String(value).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r\n|\r|\n/g, "\\n");
}

// RFC 5545 : lignes de 75 octets au plus, suite précédée d'un espace, sans couper un caractère UTF-8.
function foldIcsLine(line) {
  const encoder = new TextEncoder();
  const parts = [];
  let current = "";
  let bytes = 0;
  for (const character of line) {
    const size = encoder.encode(character).length;
    const limit = parts.length === 0 ? 75 : 74;
    if (bytes + size > limit) {
      parts.push(current);
      current = "";
      bytes = 0;
    }
    current += character;
    bytes += size;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

function icsDate(isoDate, dayOffset = 0) {
  const [year, month, day] = isoDate.split("-").map(Number);
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day + dayOffset);
  if (date.getUTCFullYear() > 9999) throw new RangeError("La fin de cet événement dépasse l'année 9999.");
  return `${String(date.getUTCFullYear()).padStart(4, "0")}${String(date.getUTCMonth() + 1).padStart(2, "0")}${String(date.getUTCDate()).padStart(2, "0")}`;
}

function icsTimestamp(now) {
  return now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

// Identifiant stable sans exposer l'identifiant local ; le comportement au réimport dépend de l'agenda.
async function eventUid(alert) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`famili-ia-alert:${alert.id}`));
  const hex = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 32)}@famili-ia.local`;
}

export async function buildAlertsIcs(alerts, now = new Date()) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Famili-IA//Rappels//FR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH"
  ];
  for (const alert of exportableAlerts(alerts)) {
    const dueDate = normalizeAlertDate(alert.dueDate);
    const unverified = Boolean(alert.sourceReview);
    const description = "Rappel exporté depuis Famili-IA. Vérifiez la date et le document concernés dans Famili-IA ; aucun détail du document n'est inclus."
      + (unverified ? " Source à vérifier : la date n'est pas confirmée par la copie actuelle." : "");
    lines.push(
      "BEGIN:VEVENT",
      `UID:${await eventUid(alert)}`,
      `DTSTAMP:${icsTimestamp(now)}`,
      `DTSTART;VALUE=DATE:${icsDate(dueDate)}`,
      `DTEND;VALUE=DATE:${icsDate(dueDate, 1)}`,
      `SUMMARY:${escapeIcsText(`Échéance ${categoryLabel(alert).toLocaleLowerCase("fr")} · Famili-IA`)}`,
      `DESCRIPTION:${escapeIcsText(description)}`,
      `CATEGORIES:${escapeIcsText("Famili-IA")},${escapeIcsText(categoryLabel(alert))}`,
      `STATUS:${unverified ? "TENTATIVE" : "CONFIRMED"}`,
      "TRANSP:TRANSPARENT",
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      "DESCRIPTION:Échéance proche",
      `TRIGGER:${ALARM_TRIGGER}`,
      "END:VALARM",
      "END:VEVENT"
    );
  }
  lines.push("END:VCALENDAR");
  return `${lines.map(foldIcsLine).join("\r\n")}\r\n`;
}

export function buildAlertsSummary(alerts, now = new Date()) {
  const exported = exportableAlerts(alerts);
  const formatDate = isoDate => new Date(`${isoDate}T00:00:00`).toLocaleDateString("fr-FR", { dateStyle: "long" });
  const lines = [`Rappels Famili-IA (au ${now.toLocaleDateString("fr-FR", { dateStyle: "long" })})`];
  if (exported.length === 0) lines.push("Aucun rappel en cours.");
  for (const alert of exported) {
    const level = LEVEL_LABELS[alert.type] || "à surveiller";
    lines.push(`• ${formatDate(normalizeAlertDate(alert.dueDate))} — ${categoryLabel(alert)} (${level})${alert.sourceReview ? ", date à vérifier" : ""}`);
  }
  lines.push("Résumé sans détail de document. Vérifiez les dates dans Famili-IA.");
  return lines.join("\n");
}
