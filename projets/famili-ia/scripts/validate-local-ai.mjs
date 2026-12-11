#!/usr/bin/env node
// Lot de validation matériel de la Phase 7bis : mesure réelle d'un appareil ou d'un émulateur Android.
// Prérequis : APK debug construit avec VITE_LOCAL_AI_VALIDATION=1 (npm run android:local-ai-validation).
// Usage : node scripts/validate-local-ai.mjs --serial <adb serial> --label <nom> [--fresh] [--model-from <gguf>]
//         [--save-model <gguf>] [--skip-calibration] [--skip-guards] [--download-timeout-min 40]
import { execFile, execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync, existsSync, createWriteStream } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as sleep } from "node:timers/promises";
import { promisify } from "node:util";
import { pipeline } from "node:stream/promises";

const execFileAsync = promisify(execFile);
const project = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT ||
  join(process.env.LOCALAPPDATA ?? "", "FamiliIA", "toolchains", "android-sdk");
const adbPath = join(sdk, "platform-tools", process.platform === "win32" ? "adb.exe" : "adb");
const PACKAGE = "fr.familiia.app";
const MODEL_FILE = "Qwen3-1.7B-Q8_0.gguf";
const MODEL_BYTES = 1_834_426_016;

function parseArguments(argv) {
  const options = { downloadTimeoutMin: 40 };
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index];
    const next = () => argv[++index];
    if (flag === "--serial") options.serial = next();
    else if (flag === "--label") options.label = next();
    else if (flag === "--fresh") options.fresh = true;
    else if (flag === "--model-from") options.modelFrom = next();
    else if (flag === "--save-model") options.saveModel = next();
    else if (flag === "--skip-calibration") options.skipCalibration = true;
    else if (flag === "--skip-guards") options.skipGuards = true;
    else if (flag === "--skip-qualification") options.skipQualification = true;
    else if (flag === "--scaled") options.scaled = next();
    else if (flag === "--micro") options.micro = true;
    else if (flag === "--grammar-probe") options.grammarProbe = true;
    else if (flag === "--no-sampling") options.noSampling = true;
    else if (flag === "--download-timeout-min") options.downloadTimeoutMin = Number(next());
    else throw new Error(`Option inconnue : ${flag}`);
  }
  if (!options.serial || !options.label) throw new Error("--serial et --label sont obligatoires.");
  if (!/^[A-Za-z0-9._-]+$/.test(options.label)) throw new Error("--label ne doit contenir que lettres, chiffres, point, tiret et souligné.");
  return options;
}

const options = parseArguments(process.argv.slice(2));
const adb = (...args) => execFileSync(adbPath, ["-s", options.serial, ...args], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }).trim();
const adbAsync = async (...args) => (await execFileAsync(adbPath, ["-s", options.serial, ...args], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })).stdout.trim();
const shell = (command) => adb("shell", command);

const report = {
  label: options.label,
  startedAt: new Date().toISOString(),
  device: {},
  phases: {},
  notes: []
};
const outputPath = join(project, "docs", "validation", "local-ai", `${options.label}.json`);

function save() {
  mkdirSync(dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, `${JSON.stringify(report, null, 2)}\n`);
}

async function phase(name, task) {
  const startedAt = Date.now();
  console.log(`\n== ${name}`);
  try {
    report.phases[name] = { status: "done", ...(await task()) };
  } catch (error) {
    report.phases[name] = { status: "error", error: error instanceof Error ? error.message : String(error) };
    console.error(`   erreur : ${report.phases[name].error}`);
  }
  report.phases[name].durationMs = Date.now() - startedAt;
  save();
}

function collectDeviceFacts() {
  const prop = name => shell(`getprop ${name}`);
  const memTotalKb = Number(/MemTotal:\s+(\d+)/.exec(shell("cat /proc/meminfo"))?.[1] ?? NaN);
  report.device = {
    serial: options.serial,
    model: prop("ro.product.model"),
    manufacturer: prop("ro.product.manufacturer"),
    androidRelease: prop("ro.build.version.release"),
    sdk: Number(prop("ro.build.version.sdk")),
    abi: prop("ro.product.cpu.abi"),
    emulator: prop("ro.kernel.qemu") === "1" || /^emulator-/.test(options.serial),
    memTotalKb,
    memTotalGiB: Number((memTotalKb / 1024 / 1024).toFixed(2)),
    cores: Number(shell("nproc")),
    thermalStatusAtStart: /Thermal Status:\s*(\d+)/.exec(shell("dumpsys thermalservice"))?.[1] ?? null,
    batteryTemperatureTenthsC: /temperature:\s*(\d+)/.exec(shell("dumpsys battery"))?.[1] ?? null
  };
}

function appPid() {
  return shell(`pidof ${PACKAGE}`).split(/\s+/).filter(Boolean)[0] ?? null;
}

// Client DevTools minimal : fonctionne avec la WebView de l'appareil comme celle de l'émulateur
// (Playwright refuse certaines WebView qui n'implémentent pas la gestion de contextes).
let cdp = null;

async function openDevtools(url) {
  const ws = new WebSocket(url);
  await new Promise((resolveOpen, rejectOpen) => { ws.onopen = resolveOpen; ws.onerror = () => rejectOpen(new Error("Connexion DevTools impossible.")); });
  const pending = new Map();
  let nextId = 0;
  ws.onmessage = event => {
    const message = JSON.parse(event.data);
    const request = pending.get(message.id);
    if (!request) return;
    pending.delete(message.id);
    if (message.error) request.reject(new Error(message.error.message));
    else request.resolve(message.result);
  };
  ws.onclose = () => { for (const request of pending.values()) request.reject(new Error("Connexion DevTools fermée.")); pending.clear(); };
  return {
    send: (method, params = {}) => new Promise((resolveSend, rejectSend) => {
      const id = ++nextId;
      pending.set(id, { resolve: resolveSend, reject: rejectSend });
      ws.send(JSON.stringify({ id, method, params }));
    }),
    close: () => ws.close()
  };
}

async function evaluate(expression) {
  const result = await cdp.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text ?? "Exception WebView.");
  }
  return result.result.value;
}

async function connect() {
  cdp?.close();
  cdp = null;
  let pid = null;
  for (let attempt = 0; attempt < 60 && !pid; attempt += 1) {
    pid = appPid();
    if (!pid) await sleep(1_000);
  }
  if (!pid) throw new Error("Le processus de l'application est introuvable.");
  let socket = null;
  for (let attempt = 0; attempt < 60 && !socket; attempt += 1) {
    socket = new RegExp(`@(webview_devtools_remote_${pid})\\b`).exec(shell("cat /proc/net/unix"))?.[1] ?? null;
    if (!socket) await sleep(1_000);
  }
  if (!socket) throw new Error("Le débogage WebView n'est pas exposé (APK debug requis).");
  const port = adb("forward", "tcp:0", `localabstract:${socket}`);
  let target = null;
  for (let attempt = 0; attempt < 60 && !target; attempt += 1) {
    try {
      const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      target = targets.find(entry => entry.type === "page" && entry.webSocketDebuggerUrl) ?? null;
    } catch { /* WebView pas encore prête */ }
    if (!target) await sleep(1_000);
  }
  if (!target) throw new Error("Aucune page WebView n'est disponible.");
  cdp = await openDevtools(target.webSocketDebuggerUrl);
  for (let attempt = 0; attempt < 120; attempt += 1) {
    if (await evaluate("Boolean(window.__localAiValidation)").catch(() => false)) return Number(pid);
    await sleep(1_000);
  }
  throw new Error("Le point d'entrée de validation n'est pas chargé (build VITE_LOCAL_AI_VALIDATION=1 requis).");
}

/** Un écran verrouillé fige la WebView : on le détecte au lieu d'attendre indéfiniment. */
async function assertAppInForeground() {
  for (let attempt = 0; attempt < 15; attempt += 1) {
    const focus = shell("dumpsys window | grep -E 'mCurrentFocus' | head -1");
    if (focus.includes(PACKAGE)) return;
    if (attempt === 2) { shell("input keyevent 224"); shell("wm dismiss-keyguard"); }
    await sleep(1_000);
  }
  throw new Error("L'application n'est pas au premier plan (écran verrouillé ?). Déverrouillez l'appareil et relancez.");
}

async function restartApp() {
  adb("shell", "am", "force-stop", PACKAGE);
  await sleep(1_500);
  adb("shell", "input", "keyevent", "224");
  adb("shell", "monkey", "-p", PACKAGE, "-c", "android.intent.category.LAUNCHER", "1");
  await assertAppInForeground();
  return connect();
}

const call = (method, argument) =>
  evaluate(`window.__localAiValidation[${JSON.stringify(method)}](${JSON.stringify(argument ?? null)})`);

/** Échantillonne le PSS du processus applicatif (le moteur natif y tourne) pendant une tâche. */
async function withPss(task) {
  if (options.noSampling) return { value: await task(), pss: { sampleCount: 0, maximumKb: null, minimumKb: null, disabled: true } };
  const samples = [];
  let running = true;
  const startedAt = Date.now();
  const loop = (async () => {
    while (running) {
      const pid = appPid();
      if (pid) {
        try {
          const text = await adbAsync("shell", "dumpsys", "meminfo", pid);
          const kb = Number(/TOTAL(?: PSS:)?\s+(\d+)/.exec(text)?.[1] ?? NaN);
          if (Number.isFinite(kb)) samples.push({ elapsedMs: Date.now() - startedAt, pssKb: kb });
        } catch { /* échantillon ignoré */ }
      }
      await sleep(1_500);
    }
  })();
  try {
    const value = await task();
    return { value, pss: summarizePss(samples) };
  } finally {
    running = false;
    await loop;
  }
}

function summarizePss(samples) {
  if (!samples.length) return { sampleCount: 0, maximumKb: null, minimumKb: null };
  const values = samples.map(sample => sample.pssKb);
  return { sampleCount: samples.length, minimumKb: Math.min(...values), maximumKb: Math.max(...values) };
}

function modelDirectory() {
  return `files/models`;
}

async function pullModel(destination) {
  mkdirSync(dirname(destination), { recursive: true });
  const { spawn } = await import("node:child_process");
  const child = spawn(adbPath, ["-s", options.serial, "exec-out", "run-as", PACKAGE, "cat", `${modelDirectory()}/${MODEL_FILE}`]);
  await pipeline(child.stdout, createWriteStream(destination));
}

function pushModel(source) {
  const remote = `/data/local/tmp/${MODEL_FILE}`;
  adb("push", source, remote);
  adb("shell", "chmod", "644", remote);
  adb("shell", "run-as", PACKAGE, "mkdir", "-p", modelDirectory());
  adb("shell", "run-as", PACKAGE, "cp", remote, `${modelDirectory()}/${MODEL_FILE}`);
  adb("shell", "rm", "-f", remote);
}

const SIMPLE = {
  question: "Quel est le montant total de la facture ?",
  evidence: [{ id: "probe-1", text: "Facture fictive n° 0001. Montant total : 321 euros TTC.", verified: true }]
};

async function main() {
  if (!existsSync(adbPath)) throw new Error(`adb introuvable : ${adbPath}`);
  if (!adb("get-state").includes("device")) throw new Error("Appareil non disponible.");
  collectDeviceFacts();
  report.notes.push(report.device.emulator
    ? "Émulateur x86_64 : les durées reflètent le processeur de l'hôte et ne valent pas profil matériel ; seule la logique de paliers et de garde-fous est validée."
    : "Appareil physique.");
  save();

  if (options.fresh) {
    console.log("Réinitialisation complète de l'application (pm clear).");
    try { adb("shell", "pm", "clear", PACKAGE); } catch { report.notes.push("pm clear impossible : application non installée ?"); }
  }
  if (options.modelFrom) {
    adb("shell", "monkey", "-p", PACKAGE, "-c", "android.intent.category.LAUNCHER", "1");
    await sleep(3_000);
    adb("shell", "am", "force-stop", PACKAGE);
    pushModel(options.modelFrom);
    report.notes.push("Modèle copié depuis un fichier déjà vérifié par le téléchargeur (le téléchargement n'a pas été exercé sur cet appareil).");
  }

  await phase("launch", async () => ({ pid: await restartApp() }));

  await phase("download", async () => {
    const initial = await call("getModelStatus");
    const timeline = [{ elapsedMs: 0, ...pick(initial) }];
    const startedAt = Date.now();
    if (initial.state === "ready") return { initialState: "ready", timeline, downloaded: false };
    await call("ensureModel");
    const deadline = startedAt + options.downloadTimeoutMin * 60_000;
    let last = initial;
    while (Date.now() < deadline) {
      await sleep(5_000);
      last = await call("getModelStatus");
      const previous = timeline.at(-1);
      if (last.state !== previous.state || Math.abs(last.percent - previous.percent) >= 5) {
        timeline.push({ elapsedMs: Date.now() - startedAt, ...pick(last) });
        console.log(`   ${last.state} ${last.percent} %`);
      }
      if (["ready", "error", "waiting-wifi"].includes(last.state)) break;
    }
    const sizeText = shell(`run-as ${PACKAGE} stat -c %s ${modelDirectory()}/${MODEL_FILE} 2>/dev/null || echo 0`);
    const size = Number(sizeText.trim());
    const filePresent = size > 0;
    return {
      initialState: initial.state,
      finalState: last.state,
      finalMessage: last.message,
      downloaded: last.state === "ready",
      downloadMs: last.state === "ready" ? Date.now() - startedAt : null,
      fileSizeBytes: Number.isFinite(size) ? size : null,
      fileSizeMatches: size === MODEL_BYTES,
      filePresent,
      timeline
    };
  });
  const ready = report.phases.download?.finalState === "ready" || report.phases.download?.initialState === "ready";
  if (!ready) {
    report.notes.push("Modèle non prêt : qualification et calibration non exécutées.");
    save();
    return;
  }
  if (options.saveModel && !existsSync(options.saveModel)) await pullModel(options.saveModel);

  await phase("prequalificationSnapshot", async () => ({ snapshot: await call("getSnapshot") }));

  // Comparaison de builds natifs : une mesure minimale (chargement + deux réponses), sans qualification ni calibration.
  if (options.micro) {
    await phase("microbench", async () => {
      await restartApp();
      const micro = await call("microbench", { runs: options.grammarProbe ? 1 : 2 });
      return options.grammarProbe ? { ...micro, grammarProbe: await call("grammarProbe") } : micro;
    });
    report.notes.push("Mesure minimale de build natif (--micro) : ni qualification, ni calibration, ni garde-fous.");
    save();
    return;
  }

  // Démarrage à froid : le modèle n'est pas encore chargé dans le processus.
  if (!options.skipQualification) await phase("qualification", async () => {
    await restartApp();
    await call("resetQualification");
    const startedAt = Date.now();
    const { value: view, pss } = await withPss(() => call("qualify"));
    return { wallMs: Date.now() - startedAt, view, record: await call("readRecord"), appPss: pss };
  });

  if (!options.skipCalibration) {
    await phase("calibration", async () => {
      await restartApp();
      const { value, pss } = await withPss(() => call("calibrate", { sampling: !options.noSampling }));
      return { ...value, appPss: pss };
    });
  }

  // Qualification à limites de temps mises à l'échelle : exerce activation, profil et garde-fous sur du matériel
  // plus lent que les seuils (émulateur). Ce n'est pas un verdict produit.
  let probeMethod = "probe";
  let viewMethod = "getView";
  if (options.scaled) {
    await phase("scaledQualification", async () => {
      let scale = Number(options.scaled);
      if (options.scaled === "auto") {
        const steps = report.phases.calibration?.steps;
        if (!steps?.length) throw new Error("--scaled auto exige une calibration terminée.");
        const [coldSimple, warmDocumentary, warmSimple] = steps;
        const ratios = [
          coldSimple.wallMs / 10_000, warmDocumentary.wallMs / 15_000, warmSimple.wallMs / 10_000,
          (coldSimple.modelLoadMs + coldSimple.firstTokenMs) / 5_000, warmDocumentary.firstTokenMs / 5_000
        ];
        scale = Math.max(1, Math.ceil(1.25 * Math.max(...ratios)));
      }
      await restartApp();
      const result = await call("qualifyScaled", scale);
      probeMethod = "probeScaled";
      viewMethod = "getScaledView";
      return result;
    });
  }

  if (!options.skipGuards) {
    await phase("guards", async () => {
      const view = await call(viewMethod);
      if (!view?.active) return { skipped: true, reason: `Appareil non actif (${view?.state ?? "inconnu"}) : les garde-fous en cours d'usage ne sont pas exerçables.` };
      const results = { scaledThresholds: probeMethod === "probeScaled" };
      results.normal = await call(probeMethod, SIMPLE);
      await call("setSnapshotOverride", { availableMemoryBytes: 100 * 1024 * 1024 });
      results.memoryBeforeGeneration = await call(probeMethod, SIMPLE);
      await call("setSnapshotOverride", { thermalStatus: 3 });
      results.thermalBeforeGeneration = await call(probeMethod, SIMPLE);
      await call("setSnapshotOverride", null);
      const midGeneration = call(probeMethod, SIMPLE);
      await sleep(Math.max(1_000, Math.min(5_000, (results.normal.wallMs ?? 4_000) / 3)));
      await call("setSnapshotOverride", { availableMemoryBytes: 100 * 1024 * 1024 });
      results.memoryDuringGeneration = await midGeneration;
      await call("setSnapshotOverride", null);
      results.recoveryAfterCancel = await call(probeMethod, SIMPLE);
      results.verdict = {
        refusedBeforeMemory: results.memoryBeforeGeneration.ok === false,
        refusedBeforeThermal: results.thermalBeforeGeneration.ok === false,
        stoppedDuringGeneration: results.memoryDuringGeneration.ok === false &&
          results.memoryDuringGeneration.wallMs < results.normal.wallMs,
        recovered: results.recoveryAfterCancel.ok === true
      };
      return results;
    });
  }
  await phase("finalState", async () => ({
    snapshot: await call("getSnapshot"),
    thermalStatusAtEnd: /Thermal Status:\s*(\d+)/.exec(shell("dumpsys thermalservice"))?.[1] ?? null,
    batteryTemperatureTenthsC: /temperature:\s*(\d+)/.exec(shell("dumpsys battery"))?.[1] ?? null
  }));
}

function pick(status) {
  return { state: status.state, percent: status.percent, downloadedBytes: status.downloadedBytes };
}

try {
  await main();
  report.finishedAt = new Date().toISOString();
  save();
  console.log(`\nRapport : ${outputPath}`);
} catch (error) {
  report.fatalError = error instanceof Error ? error.message : String(error);
  report.finishedAt = new Date().toISOString();
  save();
  console.error(`Échec : ${report.fatalError}`);
  process.exitCode = 1;
} finally {
  cdp?.close();
}
