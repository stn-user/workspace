import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { adb, connect, PACKAGE, pid, sample, sleep } from "./face-device-lib.mjs";

// ATTENTION (R10) : les repères du panneau unique de l'ancien hub (data-face-authorize, data-face-enroll,
// data-face-photos, data-face-review-group, data-face-associations…) n'existent plus. Parcours actuel : Famille ›
// Identification (#/famille/identification), feuilles « Reconnaître » (dialog[data-face-recognize-sheet]) et
// « Autoriser cette analyse » (dialog[data-face-analyze-sheet], [data-face-analyze-go]), écran « À confirmer »
// (#/famille/identification/a-confirmer) et fiche photo. Ce pilote doit être remappé sur ces écrans avant R11.

// UX-L5R : parcours complet de l'écran d'identification (UX-L5) avec le moteur réel sur appareil Android,
// build d'évaluation `faceTest` seulement (FACE-038). Variables : FACE_CORPUS (dossier des JPG), FACE_ANNOTATION
// (CSV), FACE_EVIDENCE_DIR (sortie), FACE_SHOTS_DIR (captures masquées, facultatif).
// Les noms, photos et résultats nominatifs restent en mémoire du processus : seuls des compteurs, des durées et des
// pseudonymes (« Membre A »…) sont écrits. Aucune optimisation, aucun réglage : le script constate.
const corpus = process.env.FACE_CORPUS;
const annotationPath = process.env.FACE_ANNOTATION;
const evidenceDir = process.env.FACE_EVIDENCE_DIR ?? join(process.cwd(), "tmp-face-evidence");
const shotsDir = process.env.FACE_SHOTS_DIR ?? null;
if (!corpus || !annotationPath) throw new Error("FACE_CORPUS et FACE_ANNOTATION sont requis.");
mkdirSync(evidenceDir, { recursive: true });
if (shotsDir) mkdirSync(shotsDir, { recursive: true });

const stem = value => value.replace(/\.[^.]+$/, "").toLowerCase();
const photoNames = readdirSync(corpus).filter(name => /\.jpe?g$/i.test(name)).sort();
const allRows = readFileSync(annotationPath, "utf8").split(/\r?\n/).filter(Boolean).slice(1).map(line => {
  const [label, , , , , image, , , person] = line.split(",");
  return { label, image: stem(image ?? ""), person: person ?? "" };
});
const faceRows = allRows.filter(row => row.label === "Face" && row.person);
const truthOf = name => new Set(faceRows.filter(row => row.image === stem(name)).map(row => row.person));
const soloPhotos = code => photoNames.filter(name => {
  const rows = allRows.filter(row => row.image === stem(name));
  return rows.length === 1 && rows[0].person === code;
});
// Membres : trois personnes avec photo seule (enrôlées), une personne annotée sans photo seule (non enrôlée).
const members = [
  { name: "Membre A", code: "P03" }, { name: "Membre B", code: "P04" },
  { name: "Membre C", code: "P05" }, { name: "Membre D", code: "P01" }
];
for (const member of members) member.solo = soloPhotos(member.code);
const enrolledMembers = members.filter(member => member.solo.length > 0);
const refStems = new Set();

const log = [];
const checks = [];
const samples = [];
const note = (event, detail = {}) => {
  log.push({ t: Date.now(), event, ...detail });
  console.log(`[${new Date().toISOString().slice(11, 19)}] ${event}${Object.keys(detail).length ? ` ${JSON.stringify(detail)}` : ""}`);
};
const check = (id, label, ok, detail = {}) => {
  checks.push({ id, label, ok: Boolean(ok), ...detail });
  console.log(`${ok ? "OK " : "KO "} ${id} ${label}${Object.keys(detail).length ? ` ${JSON.stringify(detail)}` : ""}`);
};

const appPidAtStart = (() => { try { adb("shell", "am", "force-stop", PACKAGE); } catch { /* absent */ } return ""; })();
let cdp = await connect();
await sleep(3000);
const appPid = pid();
const ev = expression => cdp.evaluate(expression);
const q = selector => `document.querySelector(${JSON.stringify(selector)})`;
await ev(`window.__errs = []; window.addEventListener("error", e => window.__errs.push(String(e.message).slice(0, 160))); window.addEventListener("unhandledrejection", e => window.__errs.push("rejet: " + String(e.reason?.message ?? e.reason).slice(0, 160))); true`);

async function waitFor(label, predicate, { timeoutMs = 120000, everyMs = 1000, sampleEveryMs = 4000 } = {}) {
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

async function injectFiles(selector, files) {
  for (const [name, type] of files) {
    const b64 = readFileSync(typeof name === "string" && name.includes("\\") ? name : join(corpus, name)).toString("base64");
    await ev(`(() => {
      const input = ${q(selector)};
      const bytes = Uint8Array.from(atob(${JSON.stringify(b64)}), char => char.charCodeAt(0));
      const transfer = new DataTransfer();
      transfer.items.add(new File([bytes], ${JSON.stringify(typeof name === "string" && name.includes("\\") ? "portrait.png" : name)}, { type: ${JSON.stringify(type)} }));
      input.files = transfer.files;
      input.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    })()`);
  }
}

const statusText = () => ev(`${q(".face-experimental__status")}?.textContent ?? ""`);

async function acceptConsent(label) {
  await waitFor(`${label} : accord`, `${q("#face-consent-dialog")}?.open === true`, { timeoutMs: 30000, everyMs: 400 });
  const text = await ev(`${q("#face-consent-dialog")}.innerText.slice(0, 2000)`);
  await ev(`(() => { const box = ${q("[data-face-consent-acknowledge]")}; box.checked = true; box.dispatchEvent(new Event("change", { bubbles: true })); ${q("[data-face-consent-accept]")}.click(); return true; })()`);
  note(`${label} : accord donné`);
  return text;
}

// Captures : les noms de fichiers sont masqués dans le DOM le temps de la capture, puis restaurés.
let shotIndex = 0;
async function shot(label, selector = "#face-experimental-root") {
  if (!shotsDir) return;
  const names = photoNames.flatMap(name => [name, name.replace(/\.[^.]+$/, "")]);
  await ev(`(() => {
    window.__restore = [];
    const names = ${JSON.stringify(names)}.sort((a, b) => b.length - a.length);
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n = 0;
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      let text = node.nodeValue; const original = text;
      for (const name of names) if (text.includes(name)) text = text.split(name).join("Photo");
      if (text !== original) { window.__restore.push([node, original]); node.nodeValue = text; }
    }
    document.querySelectorAll("#face-experimental-root details").forEach(d => { d.open = true; });
    ${q(selector)}.scrollIntoView({ block: "start" }); window.scrollBy(0, -70);
    return true;
  })()`);
  await sleep(700);
  const result = await cdp.call("Page.captureScreenshot", { format: "png" });
  shotIndex += 1;
  writeFileSync(join(shotsDir, `${String(shotIndex).padStart(2, "0")}-${label}.png`), Buffer.from(result.data, "base64"));
  await ev(`(() => { for (const [node, original] of window.__restore) node.nodeValue = original; window.__restore = []; return true; })()`);
}

const vaultShape = () => {
  try {
    const text = adb("shell", "run-as", PACKAGE, "sh", "-c", `"cat no_backup/face-vault.snapshot"`);
    const snapshot = JSON.parse(text);
    const count = value => (value && typeof value === "object" ? Object.keys(value).length : 0);
    return { references: count(snapshot.entries), associations: count(snapshot.associations) };
  } catch { return { unreadable: true }; }
};

const readAssociations = () => ev(`(() => [...document.querySelectorAll("[data-face-person]")].flatMap(details => [...details.querySelectorAll(".face-experimental__association")].map(row => {
  const box = row.querySelector("input");
  const text = row.textContent;
  const label = row.querySelector("label").textContent.trim();
  return {
    person: details.dataset.facePerson, doc: box.dataset.documentId, face: Number(box.dataset.faceNumber),
    name: label.replace(/, visage \\d+$/, ""),
    prov: /Corrigée par vous/.test(text) ? "corrected" : /automatiquement/.test(text) ? "auto" : /confirmée par vous/.test(text) ? "confirmed" : "other",
    conf: /confiance élevée/.test(text) ? "high" : /confiance moyenne/.test(text) ? "medium" : null,
    badge: /Corrigée par vous/.test(text) ? "Corrigée" : "Identifiée par Famili-IA",
    redundant: /Identifiée par Famili-IA ·|Corrigée ·/.test(text)
  };
})))()`);

const readReview = () => ev(`(() => [...document.querySelectorAll("[data-face-review-group]")].map(group => ({
  person: group.dataset.faceReviewGroup,
  buttons: group.querySelectorAll("button").length,
  items: [...group.querySelectorAll("input[data-face-key]")].map(box => ({
    photoId: box.dataset.photoId, face: Number(box.dataset.faceNumber),
    name: box.parentElement.textContent.split(" — ")[1]?.replace(/, visage \\d+$/, "") ?? ""
  }))
})))()`);

const readSummary = () => ev(`(() => { const box = ${q("[data-face-summary]")}; return box.hidden ? null : [...box.querySelectorAll("li")].map(li => li.textContent); })()`);
const nums = text => (text ?? "").match(/\d+/g)?.map(Number) ?? [];
const parseSummary = lines => ({
  faces: nums(lines?.[0])[0] ?? null, photos: nums(lines?.[0])[1] ?? null,
  automatic: /^(\d+) identification/.test(lines?.[1] ?? "") ? nums(lines[1])[0] : 0,
  review: nums(lines?.find(line => /à relire/.test(line)))[0] ?? 0,
  unknown: nums(lines?.find(line => /inconnu/.test(line)))[0] ?? 0,
  preserved: nums(lines?.find(line => /conservée/.test(line)))[0] ?? 0,
  replaced: nums(lines?.find(line => /mise à jour/.test(line)))[0] ?? 0,
  skipped: nums(lines?.find(line => /ignorée/.test(line)))[0] ?? 0,
  rawLines: lines?.length ?? 0
});

const memberCards = () => ev(`[...document.querySelectorAll("[data-member-identification]")].map(line => ({ card: line.closest("[data-family-member]")?.querySelector("h3")?.textContent, text: line.textContent }))`);

let ids = new Map(); // pseudonyme -> identifiant de profil
const idToName = () => new Map([...ids].map(([name, id]) => [id, name]));
const accuracy = (rows, nameOfId = idToName()) => {
  const out = { total: 0, correct: 0, wrong: 0, onReferencePhotos: 0, correctExclRefs: 0, wrongExclRefs: 0, exclRefs: 0 };
  for (const row of rows) {
    const pseudo = nameOfId.get(row.person ?? row.profile);
    const member = members.find(entry => entry.name === pseudo);
    const ok = member && truthOf(row.name).has(member.code);
    const isRef = refStems.has(stem(row.name));
    out.total += 1; if (ok) out.correct += 1; else out.wrong += 1;
    if (isRef) out.onReferencePhotos += 1;
    else { out.exclRefs += 1; if (ok) out.correctExclRefs += 1; else out.wrongExclRefs += 1; }
  }
  return out;
};

async function selectProfile(name) {
  await ev(`(() => { const select = ${q("[data-face-profile]")}; select.value = ${JSON.stringify(ids.get(name))}; select.dispatchEvent(new Event("change", { bubbles: true })); return true; })()`);
  await sleep(600);
}

async function authorize(name) {
  await selectProfile(name);
  await ev(`(() => { for (const selector of ["[data-face-adult-confirmation]", "[data-face-individual-authorization]"]) { const box = document.querySelector(selector); if (box && !box.closest("[hidden]") && !box.checked) box.click(); } return true; })()`);
  await sleep(300);
  await ev(`${q("[data-face-authorize]")}.click()`);
  await waitFor(`autorisation ${name}`, `${q(".face-experimental__status")}?.textContent.includes("Autorisation enregistrée")`, { timeoutMs: 15000, everyMs: 400 });
}

async function enroll(name, file) {
  await selectProfile(name);
  const label = await ev(`${q("[data-face-enroll]")}.textContent`);
  await injectFiles("[data-face-reference]", [[file, "image/jpeg"]]);
  await ev(`(() => { const box = ${q("[data-face-no-minors]")}; if (!box.checked) box.click(); return true; })()`);
  await sleep(400);
  const start = Date.now();
  await ev(`${q("[data-face-enroll]")}.click()`);
  await acceptConsent(`référence ${name}`);
  const outcome = await waitFor(`enrôlement ${name}`, `(() => { const text = ${q(".face-experimental__status")}?.textContent ?? ""; return /^Référence (créée|remplacée)/.test(text) ? "ok:" + text : (/n'a pas|impossible|refus|aucun visage|plusieurs|invalide/i.test(text) ? "ko:" + text : ""); })()`, { timeoutMs: 180000 });
  refStems.add(stem(file));
  return { ok: outcome.value.startsWith("ok:"), ms: Date.now() - start, buttonLabel: label, message: outcome.value.slice(0, 120) };
}

async function runAnalysis(label, { rerun = false } = {}) {
  await ev(`(() => { const box = ${q("[data-face-no-minors]")}; if (!box.checked) box.click(); return true; })()`);
  await sleep(300);
  if (!rerun) {
    await ev(`${q("[data-face-photos]")}.parentElement.querySelectorAll("button").forEach(button => { if (button.textContent.includes("Actualiser")) button.click(); })`);
    await sleep(800);
    await ev(`(() => { for (const box of ${q("[data-face-photos]")}.querySelectorAll("input[type=checkbox]")) if (!box.checked) box.click(); return true; })()`);
    await sleep(500);
  }
  samples.push({ label: `avant ${label}`, ...sample() });
  const start = Date.now();
  await ev(`${q(rerun ? "[data-face-rerun]" : "[data-face-analyze]")}.click()`);
  const consentText = await acceptConsent(label);
  const done = await waitFor(label, `(() => { const text = ${q(".face-experimental__status")}?.textContent ?? ""; return /^Analyse (terminée|interrompue)|n'a pas abouti|impossible/i.test(text) ? text : ""; })()`, { timeoutMs: 1800000, everyMs: 1500, sampleEveryMs: 3000 });
  await sleep(2500);
  samples.push({ label: `après ${label}`, ...sample() });
  const summary = parseSummary(await readSummary());
  return { ms: Date.now() - start, status: done.value.slice(0, 120), summary, consentText };
}

// 1. Membres, portrait, état d'identification
await ev(`location.hash = "#/famille"`);
await sleep(1500);
for (const member of members) {
  const visible = await ev(`(${q("#add-first-family-member")}?.offsetParent ?? null) !== null`);
  if (visible) await ev(`${q("#add-first-family-member")}.click()`);
  else {
    await ev(`${q("#manage-family-btn")}.click()`);
    await sleep(500);
    await ev(`${q("#open-add-member-from-manager")}.click()`);
  }
  await sleep(500);
  await ev(`(() => { const input = ${q("#member-name-input")}; input.value = ${JSON.stringify(member.name)}; input.dispatchEvent(new Event("input", { bubbles: true })); return true; })()`);
  if (member.name === "Membre A") {
    // Portrait synthétique (jamais une photo du corpus) : il ne doit pas créer de référence.
    await injectFiles("#member-portrait-input", [[process.env.FACE_PORTRAIT ?? "", "image/png"]].filter(([path]) => path));
    await waitFor("portrait prêt", `/Nouveau portrait prêt/.test(${q("#member-portrait-state")}?.textContent ?? "")`, { timeoutMs: 30000, everyMs: 500 });
  }
  await ev(`${q("#add-member-form")}.requestSubmit()`);
  await waitFor(`membre ${member.name}`, `[...document.querySelectorAll("#member-list > li")].some(item => item.innerText.includes(${JSON.stringify(member.name)}))`, { timeoutMs: 15000, everyMs: 400 });
  await ev(`document.querySelectorAll("dialog[open]").forEach(dialog => dialog.close())`);
  await sleep(300);
}
await waitFor("panneau d'identification", `${q("[data-face-profile]")} !== null`, { timeoutMs: 30000 });
await sleep(1200);
const options = await ev(`[...${q("[data-face-profile]")}.options].filter(option => option.value).map(option => [option.textContent, option.value])`);
ids = new Map(options.filter(([name]) => members.some(member => member.name === name)));
check("1.1", "quatre membres créés et profils admissibles", ids.size === 4, { profiles: ids.size });
const portraitCount = await ev(`document.querySelectorAll("[data-family-member] .member-avatar img").length`);
const cards1 = await memberCards();
check("1.2", "portrait affiché sur la fiche sans créer de référence", process.env.FACE_PORTRAIT ? portraitCount === 1 && cards1.every(card => /Pas de référence/.test(card.text)) : cards1.every(card => /Pas de référence/.test(card.text)), { portraits: portraitCount, cards: cards1.length, allNoReference: cards1.every(card => /Pas de référence/.test(card.text)) });
note("état d'identification initial", { statuses: cards1.map(card => card.text) });
await shot("famille-cartes-membres", "#member-list");

// 2. Import des photos dans la session
async function importPhotos(label) {
  await ev(`location.hash = "#/importer"`);
  await sleep(1200);
  const start = Date.now();
  samples.push({ label: `avant ${label}`, ...sample() });
  for (const name of photoNames) {
    await injectFiles("#import-input", [[name, "image/jpeg"]]);
    await sleep(2500);
  }
  note(`${label} terminé`, { photos: photoNames.length, ms: Date.now() - start });
  samples.push({ label: `après ${label}`, ...sample() });
  await ev(`location.hash = "#/famille"`);
  await sleep(2000);
}
await importPhotos("import");

// 3. Références : création, remplacement, suppression
const refResults = {};
for (const member of enrolledMembers) {
  await authorize(member.name);
  refResults[member.name] = await enroll(member.name, member.solo[0]);
  note("référence créée", { member: member.name, ok: refResults[member.name].ok, ms: refResults[member.name].ms });
  samples.push({ label: "après référence", ...sample() });
}
let vault = vaultShape();
check("2.1", "références créées pour chaque membre enrôlé", enrolledMembers.every(member => refResults[member.name]?.ok) && vault.references === enrolledMembers.length, { created: Object.values(refResults).filter(r => r.ok).length, vault });
await sleep(1500);
const cards2 = await memberCards();
check("2.2", "état « Référence prête » sur les cartes des membres enrôlés", enrolledMembers.every(member => cards2.find(card => card.card === member.name)?.text.includes("Référence prête")) && /Pas de référence/.test(cards2.find(card => card.card === "Membre D")?.text ?? ""), { statuses: cards2.map(card => card.text) });
await shot("references-etat-par-membre", "[data-face-members]");

const memberA = enrolledMembers[0];
if (memberA.solo.length > 1) {
  const replaced = await enroll(memberA.name, memberA.solo[1]);
  vault = vaultShape();
  check("2.3", "remplacement d'une référence (l'ancienne est supprimée)", replaced.ok && /remplacé/.test(replaced.message) && vault.references === enrolledMembers.length, { ms: replaced.ms, buttonLabel: replaced.buttonLabel, vault });
} else {
  check("2.3", "remplacement d'une référence", false, { reason: "aucune seconde photo seule disponible" });
}
const memberC = enrolledMembers[enrolledMembers.length - 1];
await ev(`${q(`[data-face-member="${ids.get(memberC.name)}"] [data-face-remove-reference]`)}.click()`);
await waitFor("suppression de référence", `/Référence de .* supprimée/.test(${q(".face-experimental__status")}?.textContent ?? "")`, { timeoutMs: 20000, everyMs: 400 });
await sleep(1200);
vault = vaultShape();
const cardsAfterRemoval = await memberCards();
check("2.4", "suppression d'une référence (autorisation conservée)", vault.references === enrolledMembers.length - 1 && /sans référence/.test(cardsAfterRemoval.find(card => card.card === memberC.name)?.text ?? ""), { vault, statusC: cardsAfterRemoval.find(card => card.card === memberC.name)?.text });
const recreate = await enroll(memberC.name, memberC.solo[0]);
vault = vaultShape();
check("2.5", "référence recréée après suppression", recreate.ok && vault.references === enrolledMembers.length, { ms: recreate.ms, vault });

// 4. Analyse complète
const analysis1 = await runAnalysis("analyse 1");
const assoc1 = await readAssociations();
const review1 = await readReview();
vault = vaultShape();
const acc1 = accuracy(assoc1);
note("analyse 1", { ms: analysis1.ms, summary: analysis1.summary, vault, associationsShown: assoc1.length, reviewGroups: review1.length, reviewItems: review1.flatMap(group => group.items).length, accuracy: acc1 });
check("3.1", "détection, classement et paliers : résumé affiché et cohérent avec les visages", analysis1.summary.faces > 0 && analysis1.summary.automatic + analysis1.summary.review + analysis1.summary.unknown + analysis1.summary.preserved === analysis1.summary.faces, analysis1.summary);
check("3.2", "texte d'accord : identification automatique annoncée, corrigeable, seuils provisoires", /automatiquement/.test(analysis1.consentText) && /provisoires/.test(analysis1.consentText));
check("4.1.a", "palier 1 : associations automatiques affichées dans Famille (nombre = résumé)", assoc1.filter(row => row.prov === "auto").length === analysis1.summary.automatic, { shown: assoc1.filter(row => row.prov === "auto").length, summary: analysis1.summary.automatic });
check("4.1.b", "palier 1 : écriture dans le coffre (une entrée par association automatique, aucune pour le palier 2 ni 3)", vault.associations === analysis1.summary.automatic, { vault, automatic: analysis1.summary.automatic });
check("4.1.c", "palier 1 : provenance « Identifiée par Famili-IA » et confiance élevée affichées", assoc1.filter(row => row.prov === "auto").every(row => row.badge === "Identifiée par Famili-IA" && row.conf === "high"), { auto: assoc1.filter(row => row.prov === "auto").length });
check("4.3", "palier 3 : visages inconnus listés, aucune association écrite pour eux (coffre = automatiques)", analysis1.summary.unknown > 0 && vault.associations === analysis1.summary.automatic && acc1.wrong === 0, { unknown: analysis1.summary.unknown, wrongAssociations: acc1.wrong });
const unknownBlock = await ev(`${q(".face-experimental__unknown")}?.textContent.slice(0, 400) ?? ""`);
note("palier 3 affiché", { listed: /non identifié/.test(unknownBlock) });
await shot("analyse-1-resume", "[data-face-summary]");
await shot("analyse-1-a-relire", "[data-face-review]");
await shot("analyse-1-photos-identifiees", "[data-face-associations]");

// 4.2 Palier 2 : regroupement par personne, validation groupée
const review1Items = review1.flatMap(group => group.items.map(item => ({ ...item, person: group.person })));
const groupAcc = review1.map(group => ({ person: idToName().get(group.person), items: group.items.length, correct: group.items.filter(item => truthOf(item.name).has(members.find(m => m.name === idToName().get(group.person))?.code)).length, buttons: group.buttons }));
check("4.2.a", "palier 2 : propositions regroupées par personne, sans bouton par photo", review1.length === new Set(review1.map(group => group.person)).size && review1.every(group => group.buttons === 2), { groups: review1.length, items: review1Items.length, buttonsPerGroup: review1.map(group => group.buttons) });
note("palier 2 : exactitude par groupe", { groups: groupAcc });
const previewStats = await ev(`(() => { const items = [...document.querySelectorAll("[data-face-review-group] .face-experimental__review-item")]; const imgs = items.map(item => item.querySelector("img.face-experimental__review-preview")); return { items: items.length, withImage: imgs.filter(Boolean).length, loaded: imgs.filter(img => img && img.complete && img.naturalWidth > 0).length, widths: imgs.filter(Boolean).slice(0, 3).map(img => Math.round(img.getBoundingClientRect().width)), pageOverflow: document.documentElement.scrollWidth > window.innerWidth + 1 }; })()`);
check("4.2.d", "relecture groupée : chaque proposition affiche une vignette chargée, sans débordement horizontal", previewStats.items > 0 && previewStats.loaded === previewStats.items && !previewStats.pageOverflow, previewStats);
check("4.1.d", "provenance non redondante dans « Photos identifiées »", assoc1.length > 0 && assoc1.every(row => !row.redundant), { rows: assoc1.length });
let groupConfirm = null;
if (review1.length > 0) {
  const first = review1[0];
  const person = members.find(m => m.name === idToName().get(first.person));
  const wrong = first.items.filter(item => !truthOf(item.name).has(person.code));
  const before = (await readAssociations()).length;
  await ev(`(() => { const group = ${q(`[data-face-review-group="${first.person}"]`)}; for (const box of group.querySelectorAll("input[data-face-key]")) { const name = box.parentElement.textContent; if (${JSON.stringify(wrong.map(item => `${item.name}, visage ${item.face}`))}.some(entry => name.includes(entry)) && !box.checked) box.click(); } group.querySelector("[data-face-confirm-group]").click(); return true; })()`);
  await waitFor("validation groupée", `/confirmée.* pour /.test(${q(".face-experimental__status")}?.textContent ?? "")`, { timeoutMs: 20000, everyMs: 400 });
  await sleep(1500);
  const after = await readAssociations();
  vault = vaultShape();
  groupConfirm = { items: first.items.length, excludedWrong: wrong.length, addedShown: after.length - before, vault, confirmedRows: after.filter(row => row.prov === "confirmed").length };
  check("4.2.b", "palier 2 : validation groupée en un geste (confirmées affichées avec provenance, écartées non reproposées)", groupConfirm.addedShown === first.items.length - wrong.length && after.filter(row => row.prov === "confirmed").every(row => row.badge === "Identifiée par Famili-IA"), groupConfirm);
} else {
  check("4.2.b", "palier 2 : validation groupée", false, { reason: "aucune proposition à relire dans cette analyse (palier 2 non exercé)" });
}
if (review1.length > 1) {
  const second = review1[1];
  await ev(`${q(`[data-face-review-group="${second.person}"] [data-face-reject-group]`)}.click()`);
  await waitFor("rejet groupé", `/écartée/.test(${q(".face-experimental__status")}?.textContent ?? "")`, { timeoutMs: 20000, everyMs: 400 });
  await sleep(1200);
  const left = await readReview();
  check("4.2.c", "palier 2 : « Aucune de ces photos n'est… » retire le groupe", !left.some(group => group.person === second.person), { groupsLeft: left.length });
}
await shot("apres-validation-groupee", "[data-face-associations]");

// 5. Corrections
const corrections = []; // décisions utilisateur : clé -> état attendu
const keyOf = row => `${row.doc}/${row.face}`;
async function actOnRows(personId, rows, action, targetPersonId = null) {
  const keys = rows.map(row => keyOf(row));
  return ev(`(async () => {
    const details = ${q(`[data-face-person="${personId}"]`)};
    details.open = true;
    for (const box of details.querySelectorAll("input[data-face-key]")) {
      const wanted = ${JSON.stringify(keys)}.includes(box.dataset.documentId + "/" + box.dataset.faceNumber);
      if (wanted !== box.checked) box.click();
    }
    ${action === "correct" ? `const select = details.querySelector("select"); select.value = ${JSON.stringify(targetPersonId)}; select.dispatchEvent(new Event("change", { bubbles: true }));` : ""}
    details.querySelector(${JSON.stringify(action === "correct" ? "[data-face-correct]" : "[data-face-not-this-person]")}).click();
    await new Promise(resolve => setTimeout(resolve, 1800));
    return document.querySelector("[data-face-associations]").previousElementSibling.textContent;
  })()`);
}
let current = await readAssociations();
const byPerson = id => current.filter(row => row.person === id);
const personsWithRows = () => [...new Set(current.map(row => row.person))].sort((a, b) => byPerson(b).length - byPerson(a).length);

// 5a. « Ce n'est pas cette personne » (individuel)
if (current.length >= 1) {
  const [personId] = personsWithRows();
  const target = byPerson(personId).find(row => row.prov === "auto") ?? byPerson(personId)[0];
  const message = await actOnRows(personId, [target], "not");
  const after = await readAssociations();
  const gone = !after.some(row => keyOf(row) === keyOf(target));
  corrections.push({ key: keyOf(target), expected: "rejected" });
  check("5.1", "« Ce n'est pas cette personne » (individuel) : retirée, message explicite", gone && /ne seront plus proposées/.test(message), { remaining: after.length });
  current = after;
} else check("5.1", "« Ce n'est pas cette personne » (individuel)", false, { reason: "aucune association disponible" });

// 5b. Correction vers une autre personne
{
  const sources = current.filter(row => row.prov === "auto");
  const source = sources[0];
  const otherId = source ? [...ids.values()].find(id => id !== source.person && enrolledMembers.some(member => ids.get(member.name) === id)) : null;
  if (source && otherId) {
    const message = await actOnRows(source.person, [source], "correct", otherId);
    const after = await readAssociations();
    const moved = after.find(row => keyOf(row) === keyOf(source));
    corrections.push({ key: keyOf(source), expected: "corrected", person: otherId });
    check("5.2", "correction vers une autre personne : l'association change de personne, provenance « Corrigée »", moved?.person === otherId && moved.prov === "corrected" && moved.badge === "Corrigée", { movedTo: moved ? idToName().get(moved.person) : null, message: message.slice(0, 90) });
    current = after;
  } else check("5.2", "correction vers une autre personne", false, { reason: "pas d'association automatique corrigeable" });
}

// 5c. Correction groupée
{
  const personId = personsWithRows().find(id => byPerson(id).filter(row => row.prov === "auto").length >= 2);
  if (personId) {
    const targets = byPerson(personId).filter(row => row.prov === "auto").slice(0, 2);
    const message = await actOnRows(personId, targets, "not");
    const after = await readAssociations();
    for (const row of targets) corrections.push({ key: keyOf(row), expected: "rejected" });
    check("5.3", "correction groupée : plusieurs photos retirées en une action", targets.every(row => !after.some(entry => keyOf(entry) === keyOf(row))) && /2 photos retirées/.test(message), { retired: targets.length, remaining: after.length });
    current = after;
  } else check("5.3", "correction groupée", false, { reason: "moins de deux associations automatiques pour une même personne" });
}
vault = vaultShape();
note("après corrections", { vault, decisions: corrections.length });
await shot("apres-corrections", "[data-face-associations]");

// 6. Réanalyse : les décisions de l'utilisateur doivent survivre
const userRows = (await readAssociations()).filter(row => row.prov === "confirmed" || row.prov === "corrected");
const autoBefore = (await readAssociations()).filter(row => row.prov === "auto");
const rejectedKeys = corrections.filter(entry => entry.expected === "rejected").map(entry => entry.key);
const groupRejectedBefore = await readReview();
const analysis2 = await runAnalysis("analyse 2", { rerun: true });
const assoc2 = await readAssociations();
const keyed2 = new Map(assoc2.map(row => [keyOf(row), row]));
const userKept = userRows.filter(row => { const now = keyed2.get(keyOf(row)); return now && now.person === row.person && now.prov === row.prov; });
const rejectedReturned = rejectedKeys.filter(key => keyed2.has(key));
const expectedPreserved = userRows.length + rejectedKeys.length + (review1.length > 0 ? 0 : 0);
note("analyse 2", { ms: analysis2.ms, summary: analysis2.summary, userDecisionsBefore: userRows.length, userKept: userKept.length, rejectedBefore: rejectedKeys.length, rejectedReturned: rejectedReturned.length, autoBefore: autoBefore.length, autoAfter: assoc2.filter(row => row.prov === "auto").length, accuracy: accuracy(assoc2) });
check("6.1", "réanalyse : confirmations et corrections conservées à l'identique", userKept.length === userRows.length, { before: userRows.length, kept: userKept.length });
check("6.2", "réanalyse : un visage rejeté n'est pas reproposé ni réassocié", rejectedReturned.length === 0, { rejected: rejectedKeys.length, returned: rejectedReturned.length });
check("6.3", "réanalyse : le résumé annonce les corrections conservées (≥ décisions suivies)", analysis2.summary.preserved >= userRows.length + rejectedKeys.length, { preserved: analysis2.summary.preserved, minimumExpected: userRows.length + rejectedKeys.length });
check("6.4", "réanalyse : aucune décision utilisateur écrasée en « automatique »", !userRows.some(row => keyed2.get(keyOf(row))?.prov === "auto"), {});
await shot("reanalyse-resume", "[data-face-summary]");

// Révocation avec confirmation : la boîte doit lister les conséquences ; le refus ne change rien.
async function withdrawWithConfirm(personId, { testCancel = false, label }) {
  const out = {};
  await ev(`${q(`[data-face-member="${personId}"] [data-face-withdraw]`)}.click()`);
  await waitFor(`${label} : boîte de confirmation`, `${q("[data-face-confirm]")}?.open === true`, { timeoutMs: 15000, everyMs: 300 });
  out.text = await ev(`${q("[data-face-confirm]")}.innerText`);
  out.defaultCancel = await ev(`document.activeElement === ${q("[data-face-confirm-cancel]")}`);
  out.shownImpact = (out.text.match(/(\d+) référence/) ?? [])[1] !== undefined ? { references: Number(out.text.match(/(\d+) référence/)[1]), identifications: Number(out.text.match(/(\d+) identification/)[1]), corrections: Number(out.text.match(/(\d+) correction/)[1]) } : null;
  await shot(`${label}-confirmation`, "[data-face-confirm]");
  if (testCancel) {
    const rowsBefore = (await readAssociations()).length;
    const vaultBefore = vaultShape();
    await ev(`${q("[data-face-confirm-cancel]")}.click()`);
    await sleep(1500);
    out.cancelOpen = await ev(`${q("[data-face-confirm]")} !== null`);
    out.cancelUnchanged = (await readAssociations()).length === rowsBefore && JSON.stringify(vaultShape()) === JSON.stringify(vaultBefore);
    out.cancelStatus = (await statusText()).slice(0, 80);
    await ev(`${q(`[data-face-member="${personId}"] [data-face-withdraw]`)}.click()`);
    await waitFor(`${label} : boîte de confirmation (2)`, `${q("[data-face-confirm]")}?.open === true`, { timeoutMs: 15000, everyMs: 300 });
  }
  await ev(`${q("[data-face-confirm-ok]")}.click()`);
  await waitFor(label, `/Autorisation de .* retirée|purge de ses dérivés a échoué/.test(${q(".face-experimental__status")}?.textContent ?? "")`, { timeoutMs: 60000, everyMs: 500 });
  await sleep(1800);
  return out;
}

// 7. Révocation d'une référence (retrait de l'autorisation)
current = assoc2;
const revokeId = [...new Set(current.map(row => row.person))].sort((a, b) => current.filter(r => r.person === b).length - current.filter(r => r.person === a).length)[0];
const revokeName = idToName().get(revokeId);
const beforeRows = current.filter(row => row.person === revokeId).length;
const othersBefore = current.filter(row => row.person !== revokeId).length;
const vaultBefore = vaultShape();
const revokeStart = Date.now();
const confirmation = await withdrawWithConfirm(revokeId, { testCancel: true, label: "révocation" });
const revokeMs = Date.now() - revokeStart;
const expectedIdent = current.filter(row => row.person === revokeId && row.prov !== "corrected").length;
const expectedCorrected = current.filter(row => row.person === revokeId && row.prov === "corrected").length;
check("7.0.a", "révocation : boîte de confirmation listant références, identifications et corrections, avec ce qui est conservé", /définitive/.test(confirmation.text) && /Ne sont pas supprimés/.test(confirmation.text) && confirmation.shownImpact !== null && confirmation.shownImpact.identifications === expectedIdent && confirmation.shownImpact.corrections >= expectedCorrected && confirmation.shownImpact.references === 1, { shown: confirmation.shownImpact, expectedIdent, expectedCorrected });
check("7.0.b", "révocation : « Annuler » est le choix par défaut et ne modifie rien", confirmation.defaultCancel === true && confirmation.cancelUnchanged === true && /annulé/.test(confirmation.cancelStatus), { defaultCancel: confirmation.defaultCancel, unchanged: confirmation.cancelUnchanged });
const afterRevoke = await readAssociations();
const vaultAfter = vaultShape();
const cardsRev = await memberCards();
const enrollDisabled = await ev(`(() => { const select = ${q("[data-face-profile]")}; select.value = ${JSON.stringify(revokeId)}; select.dispatchEvent(new Event("change", { bubbles: true })); return new Promise(resolve => setTimeout(() => resolve(${q("[data-face-enroll]")}.disabled), 800)); })()`);
check("7.1", "révocation : associations de la personne retirées, celles des autres conservées", afterRevoke.filter(row => row.person === revokeId).length === 0 && afterRevoke.length === othersBefore, { member: revokeName, rowsBefore: beforeRows, rowsAfter: afterRevoke.filter(row => row.person === revokeId).length, othersBefore, othersAfter: afterRevoke.length, ms: revokeMs });
check("7.2", "révocation : coffre — références et associations de la personne purgées", vaultAfter.references === vaultBefore.references - 1 && vaultAfter.associations < vaultBefore.associations, { vaultBefore, vaultAfter });
check("7.3", "révocation : interface — état « Autorisation retirée », nouvelle référence bloquée", /Autorisation retirée/.test(cardsRev.find(card => card.card === revokeName)?.text ?? "") && enrollDisabled === true, { status: cardsRev.find(card => card.card === revokeName)?.text, enrollDisabled });
await shot("revocation-membres", "[data-face-members]");

// 8. Nouvelle référence puis nouvelle analyse
const revoked = members.find(member => member.name === revokeName);
await authorize(revokeName);
const fresh = await enroll(revokeName, revoked.solo[revoked.solo.length - 1]);
check("8.1", "réautorisation puis nouvelle référence après révocation", fresh.ok, { ms: fresh.ms });
const analysis3 = await runAnalysis("analyse 3", { rerun: true });
const assoc3 = await readAssociations();
vault = vaultShape();
note("analyse 3", { ms: analysis3.ms, summary: analysis3.summary, rowsRevokedMember: assoc3.filter(row => row.person === revokeId).length, rowsTotal: assoc3.length, vault, accuracy: accuracy(assoc3) });
check("8.2", "nouvelle analyse : la personne est de nouveau identifiée ; décisions des autres conservées", assoc3.filter(row => row.person === revokeId).length > 0 && assoc2.filter(row => row.person !== revokeId && (row.prov === "confirmed" || row.prov === "corrected")).every(row => assoc3.some(entry => keyOf(entry) === keyOf(row) && entry.prov === row.prov && entry.person === row.person)), { rowsRevokedMember: assoc3.filter(row => row.person === revokeId).length });
await shot("nouvelle-analyse-resume", "[data-face-summary]");

// 9. Cohérence Famille / Recherche (compteurs et libellés seulement ; aucune capture de cette vue : elle affiche des vignettes)
const searchResults = {};
const finalAssoc = await readAssociations();
for (const member of enrolledMembers) {
  const personId = ids.get(member.name);
  const rows = finalAssoc.filter(row => row.person === personId);
  await ev(`location.hash = "#/recherche"`);
  await sleep(1500);
  await ev(`(() => { const input = ${q("#experimental-index-query")}; input.value = ${JSON.stringify(`Photos de ${member.name}`)}; input.dispatchEvent(new Event("input", { bubbles: true })); ${q("#experimental-index-form")}.requestSubmit(); return true; })()`);
  await sleep(3500);
  const found = await ev(`(() => ({
    results: document.querySelectorAll("#moments-life-search-results .moments-life-result").length,
    badges: [...document.querySelectorAll("#moments-life-search-results .memory-provenance")].map(el => el.textContent)
  }))()`);
  const count = label => found.badges.filter(badge => badge === label).length;
  searchResults[member.name] = {
    results: found.results, badges: found.badges,
    famillePhotos: new Set(rows.map(row => row.doc)).size,
    expectedCorrected: rows.filter(row => row.prov === "corrected").length,
    expectedIdentified: rows.filter(row => row.prov !== "corrected").length,
    shownCorrected: count("Corrigée"), shownIdentified: count("Identifiée par Famili-IA")
  };
}
note("recherche", { searchResults: Object.fromEntries(Object.entries(searchResults).map(([name, r]) => [name, { results: r.results, famille: r.famillePhotos, corrected: [r.expectedCorrected, r.shownCorrected], identified: [r.expectedIdentified, r.shownIdentified] }])) });
check("10.1", "Famille et Recherche : mêmes photos par personne et mêmes provenances (Corrigée / Identifiée par Famili-IA)", Object.values(searchResults).every(r => r.results === r.famillePhotos && r.shownCorrected === r.expectedCorrected && r.shownIdentified === r.expectedIdentified) && Object.values(searchResults).some(r => r.results > 1), { perMember: Object.values(searchResults).map(r => [r.results, r.famillePhotos]) });
await ev(`location.hash = "#/famille"`);
await sleep(2500);

// 10. Annulation d'une analyse (retire seulement les identifications automatiques de cette analyse)
const beforeCancel = await readAssociations();
const userBeforeCancel = beforeCancel.filter(row => row.prov !== "auto");
const cancelVisible = await ev(`!${q("[data-face-cancel-analysis]")}.hidden`);
check("10.2", "annulation d'analyse proposée après une analyse avec identifications automatiques", cancelVisible, {});
if (cancelVisible) {
  await ev(`${q("[data-face-cancel-analysis]")}.click()`);
  await waitFor("annulation d'analyse", `/Analyse annulée/.test(${q(".face-experimental__status")}?.textContent ?? "")`, { timeoutMs: 30000, everyMs: 500 });
  await sleep(1500);
  const afterCancel = await readAssociations();
  const vaultCancel = vaultShape();
  check("10.3", "annulation de l'analyse : toutes ses identifications automatiques retirées, décisions utilisateur conservées", afterCancel.filter(row => row.prov === "auto").length === 0 && userBeforeCancel.every(row => afterCancel.some(entry => keyOf(entry) === keyOf(row) && entry.prov === row.prov && entry.person === row.person)), { autoBefore: beforeCancel.length - userBeforeCancel.length, autoLeft: afterCancel.filter(row => row.prov === "auto").length, userKept: userBeforeCancel.length, vault: vaultCancel });
}

// 11. Persistance après fermeture complète de l'application
const analysis4 = await runAnalysis("analyse 4", { rerun: true });
const rows4 = await readAssociations();
const others = enrolledMembers.slice(1).map(member => ids.get(member.name));
const fromPerson = others.find(id => rows4.filter(row => row.person === id && row.prov === "auto").length >= 2);
const toPerson = others.find(id => id !== fromPerson);
let persistRejected = null;
let persistMoved = null;
if (fromPerson && toPerson) {
  const autoRows = rows4.filter(row => row.person === fromPerson && row.prov === "auto");
  persistRejected = keyOf(autoRows[0]);
  persistMoved = keyOf(autoRows[1]);
  await actOnRows(fromPerson, [autoRows[0]], "not");
  await actOnRows(fromPerson, [autoRows[1]], "correct", toPerson);
}
const persistRevokeName = enrolledMembers[0].name;
const persistRevokeId = ids.get(persistRevokeName);
await withdrawWithConfirm(persistRevokeId, { label: "révocation avant redémarrage" });
const snapRows = await readAssociations();
const snapCards = await memberCards();
const snapVault = vaultShape();
note("avant fermeture", { rows: snapRows.length, vault: snapVault, userDecisions: snapRows.filter(row => row.prov !== "auto").length });
const errsBeforeRestart = await ev(`window.__errs`);
cdp.close();
adb("shell", "am", "force-stop", PACKAGE);
await sleep(2500);
const pidStopped = pid();
cdp = await connect();
await sleep(3000);
const pidRestarted = pid();
await ev(`window.__errs = []; window.addEventListener("error", e => window.__errs.push(String(e.message).slice(0, 160))); window.addEventListener("unhandledrejection", e => window.__errs.push("rejet: " + String(e.reason?.message ?? e.reason).slice(0, 160))); true`);
await ev(`location.hash = "#/famille"`);
await waitFor("panneau après redémarrage", `${q("[data-face-profile]")} !== null && document.querySelectorAll("[data-face-member]").length >= 4`, { timeoutMs: 60000, everyMs: 1000 });
await sleep(3000);
const rowsR = await readAssociations();
const cardsR = await memberCards();
const vaultR = vaultShape();
const sig = row => `${keyOf(row)}|${row.person}|${row.prov}|${row.conf ?? ""}`;
const snapSet = new Set(snapRows.map(sig));
const restSet = new Set(rowsR.map(sig));
check("11.0", "fermeture complète : le processus a bien été arrêté puis relancé", pidStopped === "" && pidRestarted !== "" && pidRestarted !== appPid, {});
check("11.1", "après redémarrage : identifications, corrections et confirmations identiques (clé, personne, provenance, confiance)", snapSet.size === restSet.size && [...snapSet].every(entry => restSet.has(entry)), { before: snapRows.length, after: rowsR.length, userDecisions: rowsR.filter(row => row.prov !== "auto").length });
check("11.2", "après redémarrage : correction vers une autre personne et rejet conservés", !persistMoved || (rowsR.find(row => keyOf(row) === persistMoved)?.person === toPerson && rowsR.find(row => keyOf(row) === persistMoved)?.prov === "corrected" && !rowsR.some(row => keyOf(row) === persistRejected)), { tested: Boolean(persistMoved) });
check("11.3", "après redémarrage : révocation conservée (autorisation retirée, aucune association, références du coffre inchangées)", /Autorisation retirée/.test(cardsR.find(card => card.card === persistRevokeName)?.text ?? "") && rowsR.filter(row => row.person === persistRevokeId).length === 0, { status: cardsR.find(card => card.card === persistRevokeName)?.text });
check("11.4", "après redémarrage : coffre identique (références et associations)", JSON.stringify(vaultR) === JSON.stringify(snapVault), { before: snapVault, after: vaultR });
check("11.5", "après redémarrage : états des cartes de Famille identiques", JSON.stringify(cardsR.map(card => card.text)) === JSON.stringify(snapCards.map(card => card.text)), { before: snapCards.map(card => card.text), after: cardsR.map(card => card.text) });

// Réanalyse après redémarrage : les photos de la session ont disparu, il faut les réimporter
const indexableAfterRestart = await ev(`${q("[data-face-photos]")}.querySelectorAll("input[type=checkbox]").length`);
await importPhotos("réimport après redémarrage");
await ev(`${q("[data-face-photos]")}.parentElement.querySelectorAll("button").forEach(button => { if (button.textContent.includes("Actualiser")) button.click(); })`);
await sleep(800);
const indexableAfterReimport = await ev(`${q("[data-face-photos]")}.querySelectorAll("input[type=checkbox]").length`);
note("photos analysables", { afterRestart: indexableAfterRestart, afterReimport: indexableAfterReimport, documents: await ev(`document.querySelectorAll("#member-list").length`) });
const analysis5 = await runAnalysis("analyse 5");
const rows5 = await readAssociations();
const keyed5 = new Map(rows5.map(row => [keyOf(row), row]));
const userSnap = snapRows.filter(row => row.prov !== "auto");
check("11.6", "réanalyse après redémarrage : décisions utilisateur conservées à l'identique", userSnap.every(row => keyed5.get(keyOf(row))?.person === row.person && keyed5.get(keyOf(row))?.prov === row.prov), { before: userSnap.length, kept: userSnap.filter(row => keyed5.get(keyOf(row))?.person === row.person && keyed5.get(keyOf(row))?.prov === row.prov).length });
check("11.7", "réanalyse après redémarrage : visage rejeté non reproposé, personne révoquée non réidentifiée", !persistRejected || (!keyed5.has(persistRejected) && !rows5.some(row => row.person === persistRevokeId)), { rejectedReturned: persistRejected ? keyed5.has(persistRejected) : null, revokedRows: rows5.filter(row => row.person === persistRevokeId).length });
check("11.8", "réanalyse après redémarrage : le résumé annonce les corrections conservées", analysis5.summary.preserved >= userSnap.length + (persistRejected ? 1 : 0), { preserved: analysis5.summary.preserved, minimumExpected: userSnap.length + (persistRejected ? 1 : 0), summary: analysis5.summary });
note("analyse 5", { ms: analysis5.ms, summary: analysis5.summary, accuracy: accuracy(rows5) });

// Mesures techniques et erreurs
const errors = [...errsBeforeRestart, ...(await ev(`window.__errs`))];
const crash = adb("logcat", "-b", "crash", "-d").split(/\r?\n/).filter(line => line.includes(PACKAGE)).length;
const appPidEnd = pid();
const peak = (labelPattern) => {
  const set = samples.filter(entry => labelPattern.test(entry.label));
  return set.length ? { pssMaxMb: Math.round(Math.max(...set.map(e => e.pssKb)) / 1024), memAvailMinMb: Math.round(Math.min(...set.map(e => e.memAvailableKb)) / 1024), tempMaxC: Math.max(...set.map(e => e.batteryTempTenthC)) / 10, thermalMax: Math.max(...set.map(e => e.thermalStatus)) } : null;
};
const technical = {
  analysisMs: [analysis1.ms, analysis2.ms, analysis3.ms, analysis4.ms, analysis5.ms], photos: photoNames.length,
  refMs: Object.fromEntries(Object.entries(refResults).map(([name, result]) => [name, result.ms])),
  revokeMs, pidStable: pidRestarted === appPidEnd, crashLines: crash, jsErrors: errors.length, jsErrorSample: errors.slice(0, 5),
  batteryStart: samples[0]?.batteryLevel, batteryEnd: samples.at(-1)?.batteryLevel,
  tempStartC: samples[0]?.batteryTempTenthC / 10, tempEndC: samples.at(-1)?.batteryTempTenthC / 10,
  imports: peak(/import/), references: peak(/référence|enrôlement/), analyses: peak(/analyse/)
};
note("mesures techniques", technical);
check("12.1", "stabilité : processus inchangé hors fermeture volontaire, aucun plantage, aucune erreur JavaScript", technical.pidStable && technical.crashLines === 0 && technical.jsErrors === 0, { pidStable: technical.pidStable, crashLines: technical.crashLines, jsErrors: technical.jsErrors });

writeFileSync(join(evidenceDir, "l5r-evidence.json"), JSON.stringify({ build: { package: PACKAGE }, checks, technical, analyses: { a1: { ...analysis1, consentText: undefined }, a2: { ...analysis2, consentText: undefined }, a3: { ...analysis3, consentText: undefined }, a4: { ...analysis4, consentText: undefined }, a5: { ...analysis5, consentText: undefined } }, accuracy: { a1: acc1, a2: accuracy(assoc2), a3: accuracy(assoc3) }, groupAcc, groupConfirm, searchResults: Object.fromEntries(Object.entries(searchResults).map(([name, r]) => [name, { results: r.results, famillePhotos: r.famillePhotos, badges: r.badges, expectedCorrected: r.expectedCorrected, expectedIdentified: r.expectedIdentified }])), log: log.map(({ t, ...rest }) => rest), samples }, null, 2));
console.log(`\nRésultats : ${checks.filter(c => c.ok).length}/${checks.length} contrôles réussis.`);
cdp.close();
