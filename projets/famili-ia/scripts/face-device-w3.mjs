import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { adb, connect, PACKAGE, sample, sleep } from "./face-device-lib.mjs";

// W3 : parcours complet sur appareil (membre, référence, analyse, suggestion, confirmation, refus, révocation).
// Les noms, photos et résultats nominatifs restent hors dépôt : seuls des durées et des compteurs sont écrits.
const corpus = process.env.FACE_CORPUS;
const people = JSON.parse(process.env.FACE_PEOPLE ?? "[]"); // [{ name, reference?: "FICHIER.JPG" }]
const evidenceDir = process.env.FACE_EVIDENCE_DIR ?? join(process.cwd(), "tmp-face-evidence");
const photoLimit = Number(process.env.FACE_PHOTO_LIMIT ?? 0);
if (!corpus || people.length === 0) throw new Error("FACE_CORPUS et FACE_PEOPLE sont requis.");
mkdirSync(evidenceDir, { recursive: true });

const log = [];
const timeline = [];
const samples = [];
const note = (event, detail = {}) => {
  const entry = { t: Date.now(), event, ...detail };
  log.push(entry);
  console.log(`[${new Date(entry.t).toISOString().slice(11, 19)}] ${event}${Object.keys(detail).length ? ` ${JSON.stringify(detail)}` : ""}`);
};

const cdp = await connect();
await sleep(3000);
const ev = expression => cdp.evaluate(expression);
const q = selector => `document.querySelector(${JSON.stringify(selector)})`;

async function waitFor(label, predicate, { timeoutMs = 120000, everyMs = 1500, sampleEveryMs = 4000 } = {}) {
  const start = Date.now();
  let lastSample = 0;
  for (;;) {
    if (Date.now() - lastSample >= sampleEveryMs) {
      lastSample = Date.now();
      samples.push({ label, ...sample() });
    }
    const value = await ev(predicate);
    if (value) return { value, ms: Date.now() - start };
    if (Date.now() - start > timeoutMs) throw new Error(`Délai dépassé : ${label}`);
    await sleep(everyMs);
  }
}

async function injectFiles(selector, names) {
  const payload = names.map(name => ({
    name,
    type: /\.png$/i.test(name) ? "image/png" : "image/jpeg",
    b64: readFileSync(join(corpus, name)).toString("base64")
  }));
  for (const item of payload) {
    await ev(`(() => {
      const input = ${q(selector)};
      const bytes = Uint8Array.from(atob(${JSON.stringify(item.b64)}), char => char.charCodeAt(0));
      const transfer = new DataTransfer();
      transfer.items.add(new File([bytes], ${JSON.stringify(item.name)}, { type: ${JSON.stringify(item.type)} }));
      input.files = transfer.files;
      input.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    })()`);
    if (payload.length > 1) await sleep(1500);
  }
}

const statusText = () => ev(`${q(".face-experimental__status")}?.textContent ?? ""`);

async function acceptConsent(label) {
  await waitFor(`${label} : dialogue d'accord`, `${q("#face-consent-dialog")}?.open === true`, { timeoutMs: 30000, everyMs: 500 });
  await ev(`(() => { const box = ${q("[data-face-consent-acknowledge]")}; box.checked = true; box.dispatchEvent(new Event("change", { bubbles: true })); ${q("[data-face-consent-accept]")}.click(); return true; })()`);
  note(`${label} : accord donné`);
}

// 1. Membres
await ev(`location.hash = "#/famille"`);
await sleep(1500);
const existing = await ev(`[...document.querySelectorAll("#member-list > li")].map(item => item.innerText)`);
for (const person of people) {
  if (existing.some(text => text.includes(person.name))) continue;
  const visible = await ev(`(${q("#add-first-family-member")}?.offsetParent ?? null) !== null`);
  if (visible) await ev(`${q("#add-first-family-member")}.click()`);
  else {
    await ev(`${q("#manage-family-btn")}.click()`);
    await sleep(500);
    await ev(`${q("#open-add-member-from-manager")}.click()`);
  }
  await sleep(500);
  await ev(`(() => { const input = ${q("#member-name-input")}; input.value = ${JSON.stringify(person.name)}; input.dispatchEvent(new Event("input", { bubbles: true })); ${q("#add-member-form")}.requestSubmit(); return true; })()`);
  await waitFor(`membre ${person.name}`, `[...document.querySelectorAll("#member-list > li")].some(item => item.innerText.includes(${JSON.stringify(person.name)}))`, { timeoutMs: 15000, everyMs: 400 });
  await ev(`document.querySelectorAll("dialog[open]").forEach(dialog => dialog.close())`);
}
note("membres créés", { count: people.length });

// 2. Import des photos dans la session
const names = (await import("node:fs")).readdirSync(corpus).filter(name => /\.jpe?g$/i.test(name)).sort();
const selected = photoLimit > 0 ? names.slice(0, photoLimit) : names;
await ev(`location.hash = "#/importer"`);
await sleep(1200);
const importStart = Date.now();
samples.push({ label: "avant import", ...sample() });
for (const name of selected) {
  await injectFiles("#import-input", [name]);
  await waitFor(`import ${name}`, `document.body.innerText.includes(${JSON.stringify(name.replace(/\.[^.]+$/, ""))}) || true`, { timeoutMs: 5000, everyMs: 300 });
  await sleep(2500);
}
note("import terminé", { photos: selected.length, ms: Date.now() - importStart });
samples.push({ label: "après import", ...sample() });

// 3. Parcours facial
await ev(`location.hash = "#/famille"`);
await sleep(1500);
const available = await waitFor("panneau d'identification", `${q("[data-face-profile]")} !== null`, { timeoutMs: 20000 });
note("panneau présent", { ms: available.ms });

const optionLabels = await ev(`[...${q("[data-face-profile]")}.options].map(option => ({ value: option.value, text: option.textContent }))`);
const enrolled = [];
for (const person of people) {
  if (!person.reference) { note("sans référence (aucune photo où la personne est seule)", { name: "?" }); continue; }
  const profile = optionLabels.find(option => option.text.includes(person.name));
  if (!profile) { note("profil absent de la liste", { name: "?" }); continue; }
  await ev(`(() => { const select = ${q("[data-face-profile]")}; select.value = ${JSON.stringify(profile.value)}; select.dispatchEvent(new Event("change", { bubbles: true })); return true; })()`);
  await sleep(600);
  await ev(`(() => {
    for (const selector of ["[data-face-adult-confirmation]", "[data-face-individual-authorization]"]) {
      const box = document.querySelector(selector);
      if (box && !box.closest("[hidden]") && !box.checked) { box.click(); }
    }
    return true;
  })()`);
  await sleep(300);
  const tAuth = Date.now();
  await ev(`${q("[data-face-authorize]")}.click()`);
  await waitFor("autorisation", `${q(".face-experimental__status")}?.textContent.includes("Autorisation enregistrée")`, { timeoutMs: 15000, everyMs: 400 });
  note("autorisation enregistrée", { ms: Date.now() - tAuth });

  await injectFiles("[data-face-reference]", [person.reference]);
  await ev(`(() => { const box = ${q("[data-face-no-minors]")}; if (!box.checked) box.click(); return true; })()`);
  await sleep(400);
  const tEnroll = Date.now();
  await ev(`${q("[data-face-enroll]")}.click()`);
  await acceptConsent("référence");
  const outcome = await waitFor("enrôlement", `(() => { const text = ${q(".face-experimental__status")}?.textContent ?? ""; return text.startsWith("Référence créée") ? "ok" : (/n'a pas|impossible|refus|aucun visage|plusieurs|invalide/i.test(text) ? "ko:" + text : ""); })()`, { timeoutMs: 180000, everyMs: 1000 });
  const ok = outcome.value === "ok";
  note(ok ? "référence créée" : "référence refusée", { ms: Date.now() - tEnroll, detail: ok ? undefined : outcome.value });
  if (ok) enrolled.push(person.name);
  samples.push({ label: "après référence", ...sample() });
}

// 4. Analyse des photos importées
await ev(`${q("[data-face-photos]")}.parentElement.querySelectorAll("button").forEach(button => { if (button.textContent.includes("Actualiser")) button.click(); })`);
await sleep(800);
const photoCount = await ev(`${q("[data-face-photos]")}.querySelectorAll("input[type=checkbox]").length`);
const skipped = await ev(`${q("[data-face-skipped]")}.innerText`);
note("photos indexables", { count: photoCount });
await ev(`(() => { for (const box of ${q("[data-face-photos]")}.querySelectorAll("input[type=checkbox]")) { if (!box.checked) box.click(); } const minors = ${q("[data-face-no-minors]")}; if (!minors.checked) minors.click(); return true; })()`);
await sleep(500);
samples.push({ label: "avant analyse", ...sample() });
const tAnalyze = Date.now();
await ev(`${q("[data-face-analyze]")}.click()`);
await acceptConsent("analyse");
const progressPoll = setInterval(async () => {
  try {
    const text = await ev(`${q("[data-face-task-progress]")}?.textContent ?? ""`);
    timeline.push({ ms: Date.now() - tAnalyze, text });
  } catch { /* page en cours de mise à jour */ }
}, 2000);
let analysis;
try {
  analysis = await waitFor("analyse", `(() => { const text = ${q(".face-experimental__status")}?.textContent ?? ""; return /^Traitement terminé|Tâche annulée|n'a pas abouti|impossible/i.test(text) ? text : ""; })()`, { timeoutMs: 1800000, everyMs: 2000, sampleEveryMs: 3000 });
} finally {
  clearInterval(progressPoll);
}
const analysisMs = Date.now() - tAnalyze;
note("analyse terminée", { ms: analysisMs, status: analysis.value.replace(/[^\d ]/g, "").trim().slice(0, 40) });
samples.push({ label: "après analyse", ...sample() });

// 5. Suggestions : compteurs, jamais de noms
const suggestionStats = await ev(`(() => {
  const photos = [...document.querySelectorAll(".face-experimental__results > li")];
  const faces = photos.flatMap(photo => [...photo.querySelectorAll(".face-experimental__suggestion")]);
  return {
    photos: photos.length,
    facesTotal: faces.length,
    facesWithProposals: faces.filter(face => /proposition\\(s\\)/.test(face.innerText)).length,
    facesWithoutProposal: faces.filter(face => /aucune proposition/.test(face.innerText)).length,
    photosNoFace: photos.filter(photo => /Aucun visage détecté/.test(photo.innerText)).length,
    confirmButtons: document.querySelectorAll(".face-experimental__results button:not([data-face-refuse])").length,
    refuseButtons: document.querySelectorAll("[data-face-refuse]").length
  };
})()`);
note("suggestions", suggestionStats);

// 5 bis. Comparaison avec l'annotation locale : seuls des compteurs agrégés sont écrits (aucun nom, aucun fichier).
let groundTruth = null;
if (process.env.FACE_ANNOTATION) {
  const stem = value => value.replace(/\.[^.]+$/, "").toLowerCase();
  const rows = readFileSync(process.env.FACE_ANNOTATION, "utf8").split(/\r?\n/).filter(Boolean).slice(1).map(line => {
    const [label, , , , , image, , , person] = line.split(",");
    return { label, image: stem(image ?? ""), person: person ?? "" };
  }).filter(row => row.label === "Face" && row.person);
  const personOfReference = new Map();
  for (const person of people.filter(entry => entry.reference)) {
    const facesOnReference = rows.filter(row => row.image === stem(person.reference));
    if (facesOnReference.length === 1) personOfReference.set(facesOnReference[0].person, person.name);
  }
  const suggestionsByPhoto = await ev(`[...document.querySelectorAll(".face-experimental__results > li")].map(photo => ({
    photo: photo.querySelector("h3")?.textContent ?? "",
    faces: [...photo.querySelectorAll(".face-experimental__suggestion")].map(face => [...face.querySelectorAll("p")].map(p => p.textContent).filter(text => text.includes(" — score ")).map(text => text.split(" — score ")[0]))
  }))`);
  let truePositive = 0, falsePositive = 0, falseNegative = 0, top3Hit = 0, truthTotal = 0, photosScored = 0;
  for (const entry of suggestionsByPhoto) {
    const truth = new Set(rows.filter(row => row.image === stem(entry.photo) && personOfReference.has(row.person)).map(row => personOfReference.get(row.person)));
    const top1 = new Set(entry.faces.map(candidates => candidates[0]).filter(Boolean));
    const any = new Set(entry.faces.flat());
    photosScored += 1;
    for (const name of top1) { if (truth.has(name)) truePositive += 1; else falsePositive += 1; }
    for (const name of truth) { truthTotal += 1; if (!top1.has(name)) falseNegative += 1; if (any.has(name)) top3Hit += 1; }
  }
  groundTruth = { personsMapped: personOfReference.size, photosScored, truthPersonPhotos: truthTotal, truePositive, falsePositive, falseNegative, top3Hit };
  note("comparaison agrégée avec l'annotation", groundTruth);
}

// 6. Confirmer une proposition, en refuser une autre
const confirmation = await ev(`(async () => {
  const button = [...document.querySelectorAll(".face-experimental__results button:not([data-face-refuse])")].find(item => /^Confirmer /.test(item.textContent));
  if (!button) return { confirmed: false };
  const person = button.textContent.replace(/^Confirmer /, "");
  button.click();
  await new Promise(resolve => setTimeout(resolve, 2500));
  return { confirmed: /Association enregistrée/.test(${q(".face-experimental__status")}.textContent), associations: document.querySelectorAll("[data-face-associations] > li").length, person };
})()`);
const confirmedPerson = confirmation.person;
delete confirmation.person;
note("confirmation", confirmation);
const refusal = await ev(`(async () => {
  const button = document.querySelector("[data-face-refuse]:not(:disabled)");
  if (!button) return { refused: false };
  button.click();
  await new Promise(resolve => setTimeout(resolve, 2500));
  return { refused: /Proposition refusée/.test(${q(".face-experimental__status")}.textContent), associations: document.querySelectorAll("[data-face-associations] > li").length };
})()`);
note("refus", refusal);

// 7. Coffre après confirmation : compteurs seulement
const runAs = command => adb("shell", "run-as", PACKAGE, "sh", "-c", `"${command}"`);
const snapshotText = runAs("cat no_backup/face-vault.snapshot");
let vaultShape = {};
try {
  const snapshot = JSON.parse(snapshotText);
  const count = value => (value && typeof value === "object" ? Object.keys(value).length : 0);
  vaultShape = { keys: Object.keys(snapshot), bytes: snapshotText.length, references: count(snapshot.entries), associations: count(snapshot.associations) };
} catch { vaultShape = { unreadable: true, bytes: snapshotText.length }; }
note("coffre", vaultShape);

// 8. Révocation d'une personne enrôlée
const toRevoke = people.find(person => person.name === confirmedPerson && enrolled.includes(person.name)) ?? people.find(person => enrolled.includes(person.name));
let revocation = { done: false };
if (toRevoke) {
  const profile = optionLabels.find(option => option.text.includes(toRevoke.name));
  await ev(`(() => { const select = ${q("[data-face-profile]")}; select.value = ${JSON.stringify(profile.value)}; select.dispatchEvent(new Event("change", { bubbles: true })); return true; })()`);
  await sleep(500);
  const associationsBefore = await ev(`[...document.querySelectorAll("[data-face-associations] > li")].filter(item => item.innerText.includes(${JSON.stringify(toRevoke.name)})).length`);
  const tRevoke = Date.now();
  await ev(`${q("[data-face-withdraw]")}.click()`);
  await waitFor("révocation", `/Autorisation retirée|purge de ses dérivés a échoué/.test(${q(".face-experimental__status")}?.textContent ?? "")`, { timeoutMs: 60000, everyMs: 500 });
  await sleep(1000);
  const associationsAfter = await ev(`[...document.querySelectorAll("[data-face-associations] > li")].filter(item => item.innerText.includes(${JSON.stringify(toRevoke.name)})).length`);
  const profileStillListed = await ev(`[...${q("[data-face-profile]")}.options].some(option => option.value === ${JSON.stringify(profile.value)})`);
  const canReference = await ev(`!${q("[data-face-enroll]")}.disabled`);
  revocation = { done: true, ms: Date.now() - tRevoke, personAssociationsBefore: associationsBefore, personAssociationsAfter: associationsAfter, enrollEnabledAfter: canReference, profileStillListed, vaultBefore: vaultShape, vaultAfter: snapshotAfter() };
}
function snapshotAfter() {
  try {
    const text = runAs("cat no_backup/face-vault.snapshot");
    const snapshot = JSON.parse(text);
    const count = value => (value && typeof value === "object" ? Object.keys(value).length : 0);
    return { references: count(snapshot.entries), associations: count(snapshot.associations), bytes: text.length };
  } catch { return { unreadable: true }; }
}
note("révocation", revocation);

const report = {
  device: adb("shell", "getprop", "ro.product.model").trim(),
  android: adb("shell", "getprop", "ro.build.version.release").trim(),
  ramTotalKb: Number(/MemTotal:\s+(\d+)/.exec(adb("shell", "cat", "/proc/meminfo"))?.[1]),
  photosImported: selected.length,
  photosIndexable: photoCount,
  referencesCreated: enrolled.length,
  analysisMs,
  perPhotoMs: photoCount ? Math.round(analysisMs / photoCount) : null,
  suggestionStats,
  groundTruth,
  refusal,
  vaultShape,
  revocation,
  peakPssKb: Math.max(...samples.map(item => item.pssKb).filter(Number.isFinite)),
  minMemAvailableKb: Math.min(...samples.map(item => item.memAvailableKb).filter(Number.isFinite)),
  maxBatteryTempTenthC: Math.max(...samples.map(item => item.batteryTempTenthC).filter(Number.isFinite)),
  maxThermalStatus: Math.max(...samples.map(item => item.thermalStatus).filter(Number.isFinite)),
  batteryLevelStart: samples[0]?.batteryLevel,
  batteryLevelEnd: samples.at(-1)?.batteryLevel,
  log, timeline, samples
};
writeFileSync(join(evidenceDir, "w3-parcours.json"), JSON.stringify(report, null, 2));
cdp.close();
console.log("rapport écrit : w3-parcours.json");
