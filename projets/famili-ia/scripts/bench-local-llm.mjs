#!/usr/bin/env node
// Banc natif de l'IA locale Android (Phase 7bis, voie A) : tests de variante CPU et banc A/B par instrumentation.
// Séparé de validate-local-ai.mjs (qualification produit, WebView) : ici aucune WebView, un modèle et une variante précis.
//
//   node scripts/bench-local-llm.mjs backend-tests --serial <adb> [--model <chemin appareil>] --apk X --test-apk Y
//   node scripts/bench-local-llm.mjs prepare-models --serial <adb>
//   node scripts/bench-local-llm.mjs ab --serial <adb> --plan scripts/plans/native-ab-tab-a8.json
import { createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";
import { setTimeout as sleep } from "node:timers/promises";
import { assertDeviceReady, createDevice, deviceFacts, isKeyguardShowing, thermalState, waitUntilCool } from "./lib/adb.mjs";
import { runInstrumentation } from "./lib/instrument.mjs";
import { buildBenchPayload, buildPixelModelComparisonPayload, PIXEL_COMPARISON_FIXTURE } from "./lib/bench-payload.mjs";
import { compare, noiseFloorFrom, summarize } from "./lib/stats.mjs";

const project = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PACKAGE = "fr.familiia.app";
const CACHE = join(process.env.LOCALAPPDATA ?? project, "FamiliIA", "validation-cache");
const OUTPUT_DIR = join(project, "docs", "validation", "local-ai", "native");
const BACKEND_TEST = "fr.familiia.app.LocalLlmBackendDeviceTest";
const BENCH_TEST = "fr.familiia.app.LocalLlmBenchDeviceTest";
const COMPARISON_MODELS = [
  {
    id: "qwen3-0.6b-q4-k-m",
    family: "qwen3",
    file: "Qwen3-0.6B-Q4_K_M.gguf",
    repository: "Qwen/Qwen3-0.6B-GGUF",
    revision: "1208e45d782fe18602c5eaf10e5758d5b0f24c03",
    bytes: 396_704_416,
    sha256: "b0638f08417a2d3c8652760462eb5407c6e30173cf9608ad0820757a281eea0e",
    license: "Apache-2.0"
  },
  {
    id: "qwen3-0.6b-q8-0",
    family: "qwen3",
    file: "Qwen3-0.6B-Q8_0.gguf",
    repository: "Qwen/Qwen3-0.6B-GGUF",
    revision: "ef4088322893040952513f532f736ddeab518403",
    bytes: 804_753_088,
    sha256: "12fae8b8f78f0360b498d04c8db7d33aff29ab7d8080231f93a17c18119e6735",
    license: "Apache-2.0"
  },
  {
    id: "qwen2.5-0.5b-instruct-q4-k-m",
    family: "qwen25",
    file: "qwen2.5-0.5b-instruct-q4_k_m.gguf",
    repository: "Qwen/Qwen2.5-0.5B-Instruct-GGUF",
    revision: "9217f5db79a29953eb74d5343926648285ec7e67",
    bytes: 491_400_032,
    sha256: "74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db",
    license: "Apache-2.0"
  }
].map(model => ({
  ...model,
  url: `https://huggingface.co/${model.repository}/resolve/${model.revision}/${model.file}?download=true`
}));

// Miroir des extensions requises par variante (voir local_llm_jni.cpp) : sert à prédire la variante attendue.
const VARIANT_REQUIREMENTS = [
  ["android_armv9.2_2", ["dotprod", "fp16", "i8mm", "sve", "sve2", "sme"]],
  ["android_armv9.2_1", ["dotprod", "fp16", "i8mm", "sve", "sme"]],
  ["android_armv9.0_1", ["dotprod", "fp16", "i8mm", "sve2"]],
  ["android_armv8.6_1", ["dotprod", "fp16", "i8mm"]],
  ["android_armv8.2_2", ["dotprod", "fp16"]],
  ["android_armv8.2_1", ["dotprod"]],
  ["android_armv8.0_1", []]
];

// Artefacts épinglés. Le Q4_K_M sert au banc uniquement (aucune distribution, aucune activation utilisateur).
const MODELS = {
  q8: { file: "Qwen3-1.7B-Q8_0.gguf", devicePath: `/data/data/${PACKAGE}/files/models/Qwen3-1.7B-Q8_0.gguf`, bytes: 1_834_426_016 },
  q4: {
    file: "Qwen3-1.7B-Q4_K_M.gguf",
    devicePath: `/data/data/${PACKAGE}/files/bench-models/Qwen3-1.7B-Q4_K_M.gguf`,
    bytes: 1_282_439_328,
    sha256: "e0801cbda7e2f3fd00bea4d73b53b422b14b13aa130e778f6414b6b641920b7e",
    url: "https://huggingface.co/lmstudio-community/Qwen3-1.7B-GGUF/resolve/e5e31bf4d96de5da2ce124fa86673f0be7c82346/Qwen3-1.7B-Q4_K_M.gguf"
  }
};

function parseArguments(argv) {
  const [command, ...rest] = argv;
  const options = { command };
  for (let index = 0; index < rest.length; index += 1) {
    const flag = rest[index];
    if (!flag.startsWith("--")) throw new Error(`Argument inattendu : ${flag}`);
    const name = flag.slice(2).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
    options[name] = rest[index + 1]?.startsWith("--") || rest[index + 1] === undefined ? true : rest[++index];
  }
  if (!options.serial) throw new Error("--serial est obligatoire.");
  return options;
}

export function expectedVariant(facts) {
  const has = { dotprod: facts.hasDotprod, fp16: facts.hasFp16, i8mm: facts.hasI8mm, sve: facts.hasSve, sve2: facts.hasSve2, sme: facts.hasSme };
  return VARIANT_REQUIREMENTS.find(([, needs]) => needs.every(feature => has[feature]))[0];
}

const expandEnvironment = path => path.replace(/%(\w+)%/g, (_, name) => process.env[name] ?? "");

function installApks(device, { apk, testApk }) {
  if (apk) device.adb("install", "-r", "-g", expandEnvironment(apk));
  if (testApk) device.adb("install", "-r", "-t", expandEnvironment(testApk));
}

function installBenchmarkApks(device, { apk, testApk }) {
  device.adb("install", "-r", expandEnvironment(apk));
  device.adb("install", "-r", "-t", expandEnvironment(testApk));
}

function parseJson(text) {
  try { return JSON.parse(text); } catch { return null; }
}

async function hashFile(path) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest("hex");
}

function writeReport(name, report) {
  mkdirSync(OUTPUT_DIR, { recursive: true });
  const path = join(OUTPUT_DIR, `${name}.json`);
  writeFileSync(path, `${JSON.stringify(report, null, 2)}\n`);
  return path;
}

/** Lot B : sélection de variante, forçage, repli et refus sans crash. */
async function backendTests(options) {
  const device = createDevice(options.serial);
  const facts = deviceFacts(device);
  await assertDeviceReady(device);
  if (options.apk || options.testApk) installApks(device, options);
  const expected = expectedVariant(facts);
  const results = [];
  const payload = buildBenchPayload("simple");

  const scenario = async (name, args, { method = "selectBackend", check }) => {
    const outcome = await runInstrumentation(device, `${BACKEND_TEST}#${method}`, args, { timeoutMs: 15 * 60_000 });
    const report = parseJson(outcome.statuses.variantReport ?? outcome.statuses.generateReport ?? "");
    const verdict = check(report, outcome);
    results.push({ name, args: { ...args, promptBase64: undefined, grammarBase64: undefined }, testPassed: outcome.ok, crashed: outcome.crashed, verdict, report });
    console.log(`${verdict.pass ? "OK  " : "FAIL"} ${name} — ${verdict.detail}`);
  };

  const status = (report, name) => report?.candidates?.find(candidate => candidate.name === name)?.status;
  await scenario("auto", {}, {
    check: (r, o) => ({ pass: o.ok && r?.selected === expected, detail: `sélectionnée=${r?.selected} attendue=${expected} score=${r?.score}` })
  });
  await scenario("forcer le repli armv8.0", { variantOverride: "android_armv8.0_1" }, {
    check: (r, o) => ({ pass: o.ok && r?.selected === "android_armv8.0_1" && r?.forcedHonored === true, detail: `sélectionnée=${r?.selected}` })
  });
  await scenario("forcer armv8.6 (i8mm)", { variantOverride: "android_armv8.6_1" }, {
    check: (r, o) => {
      const supported = facts.hasI8mm && facts.hasDotprod && facts.hasFp16;
      const pass = o.ok && !o.crashed && (supported ? r?.selected === "android_armv8.6_1" : r?.forcedHonored === false && r?.selected !== "android_armv8.6_1");
      return { pass, detail: `i8mm ${facts.hasI8mm ? "présent" : "absent"} → sélectionnée=${r?.selected}, statut 8.6=${status(r, "android_armv8.6_1")}` };
    }
  });
  await scenario("sonder toutes les variantes (probe-all)", { variantOverride: "probe-all,android_armv8.6_1" }, {
    check: (r, o) => ({
      pass: !o.crashed,
      detail: o.crashed ? "CRASH au chargement d'une variante non prise en charge" : `aucun crash ; 8.6=${status(r, "android_armv8.6_1")} 9.2_2=${status(r, "android_armv9.2_2")}`
    })
  });
  const best = expected;
  const next = VARIANT_REQUIREMENTS.find(([name, needs]) => name !== best && needs.every(feature => ({ dotprod: facts.hasDotprod, fp16: facts.hasFp16, i8mm: facts.hasI8mm, sve: facts.hasSve, sve2: facts.hasSve2, sme: facts.hasSme })[feature]))?.[0];
  await scenario(`exclure la meilleure (${best})`, { variantOverride: `-${best}` }, {
    check: (r, o) => ({ pass: o.ok && r?.selected === next, detail: `sélectionnée=${r?.selected} attendue=${next}` })
  });
  await scenario("exclure toutes les variantes", { variantOverride: "-*", expectFailure: "true" }, {
    check: (r, o) => ({ pass: o.ok && r?.selected === null, detail: `échec propre=${o.ok}, sélectionnée=${r?.selected}` })
  });
  if (options.model) {
    await scenario("génération avec le repli armv8.0 forcé", {
      variantOverride: "android_armv8.0_1", modelPath: options.model, promptBase64: payload.promptBase64, grammarBase64: payload.grammarBase64
    }, {
      method: "generateWithVariant",
      check: (r, o) => ({ pass: o.ok && r?.status === "answered", detail: `statut=${r?.status} jetons=${r?.promptTokens}/${r?.generatedTokens}` })
    });
  }
  const report = { startedAt: new Date().toISOString(), device: facts, expectedVariant: expected, results, allPassed: results.every(result => result.verdict.pass) };
  console.log(`\nRapport : ${writeReport(options.label ?? `backend-tests-${facts.model}`.replace(/\W+/g, "-"), report)}`);
  process.exitCode = report.allPassed ? 0 : 1;
}

/** Télécharge le Q4_K_M pour le banc (SHA-256 vérifié) puis le copie dans le dossier privé de l'application. */
async function prepareModels(options) {
  const device = createDevice(options.serial);
  const target = join(CACHE, MODELS.q4.file);
  mkdirSync(CACHE, { recursive: true });
  const verified = () => existsSync(target) && createHash("sha256").update(readFileSync(target)).digest("hex") === MODELS.q4.sha256;
  if (!verified()) {
    console.log("Téléchargement du Q4_K_M (banc uniquement)…");
    const response = await fetch(MODELS.q4.url);
    if (!response.ok || !response.body) throw new Error(`Téléchargement impossible : HTTP ${response.status}`);
    await pipeline(Readable.fromWeb(response.body), createWriteStream(target));
    if (!verified()) throw new Error("Empreinte SHA-256 inattendue pour le Q4_K_M.");
  }
  console.log("Q4_K_M vérifié (SHA-256 conforme).");
  const remote = `/data/local/tmp/${MODELS.q4.file}`;
  device.adb("push", target, remote);
  device.shell(`chmod 644 ${remote}`);
  device.shell(`run-as ${PACKAGE} mkdir -p files/bench-models`);
  device.shell(`run-as ${PACKAGE} cp ${remote} files/bench-models/${MODELS.q4.file}`);
  device.shell(`rm -f ${remote}`);
  const size = Number(device.shell(`run-as ${PACKAGE} stat -c %s files/bench-models/${MODELS.q4.file}`));
  if (size !== MODELS.q4.bytes) throw new Error(`Taille copiée inattendue : ${size}`);
  console.log(`Copié sur l'appareil : ${size} octets.`);
}

async function comparePixelModels(options) {
  if (!options.apk || !options.testApk) throw new Error("--apk et --test-apk sont requis.");
  const apk = resolve(expandEnvironment(options.apk));
  const testApk = resolve(expandEnvironment(options.testApk));
  for (const artifact of [apk, testApk]) {
    if (!existsSync(artifact)) throw new Error(`Artefact Android absent : ${artifact}`);
  }

  const device = createDevice(options.serial);
  const facts = deviceFacts(device);
  const deviceInfo = { ...facts };
  delete deviceInfo.serial;
  const battery = device.shell("dumpsys battery");
  const batteryLevel = Number(/level:\s*(\d+)/.exec(battery)?.[1] ?? NaN);
  if (isKeyguardShowing(device)) throw new Error("Déverrouillez le Pixel avant la campagne.");
  if (!/(AC|USB|Wireless) powered:\s*true/.test(battery)) throw new Error("Branchez le Pixel pour la campagne.");
  if (!(batteryLevel >= 50)) throw new Error(`Batterie à ${batteryLevel} % : minimum 50 % requis.`);

  const runId = new Date().toISOString().replace(/[:.]/g, "-");
  const reportName = `pixel-10a-model-comparison-${runId}`;
  const report = {
    startedAt: new Date().toISOString(),
    device: deviceInfo,
    protocol: {
      promptSet: "famili-ia-pixel-10-v1",
      fixture: PIXEL_COMPARISON_FIXTURE.evidence,
      promptDefinitions: PIXEL_COMPARISON_FIXTURE.prompts,
      sharedParameters: { contextTokens: 4096, maxTokens: 192, temperature: 0, topP: 0.9, seed: 42, threads: "min(6, availableProcessors - 1), minimum 2" },
      note: "The message content and evidence are identical. ChatML serialization is model-family specific; only Qwen3 receives its no-thinking suffix."
    },
    artifacts: {
      appApk: { sha256: await hashFile(apk), bytes: statSync(apk).size },
      instrumentationApk: { sha256: await hashFile(testApk), bytes: statSync(testApk).size }
    },
    models: []
  };
  const cacheDirectory = join(CACHE, "phase-7bis-pixel-10a");
  mkdirSync(cacheDirectory, { recursive: true });
  const newCacheFiles = new Set();
  const partialFiles = new Set();
  const appFiles = [];
  const remoteFiles = [];
  const previousStayOn = device.shell("settings get global stay_on_while_plugged_in");
  if (previousStayOn !== "null" && !/^\d+$/.test(previousStayOn)) {
    throw new Error(`Valeur inattendue pour stay_on_while_plugged_in : ${previousStayOn}`);
  }
  const reportPath = join(OUTPUT_DIR, `${reportName}.json`);
  let success = true;

  try {
    device.shell("svc power stayon true");
    installBenchmarkApks(device, { apk, testApk });

    for (const model of COMPARISON_MODELS) {
      const cachePath = join(cacheDirectory, model.file);
      const partialPath = `${cachePath}.${runId}.part`;
      partialFiles.add(partialPath);
      const promptsLocalPath = `${cachePath}.${runId}.prompts.json`;
      partialFiles.add(promptsLocalPath);
      let remotePath = null;
      let promptsRemotePath = null;
      let appRelativePath = null;
      let promptsAppRelativePath = null;
      const entry = {
        model: { ...model },
        startedAt: new Date().toISOString(),
        templateFamily: model.family,
        status: "running"
      };
      delete entry.model.url;
      report.models.push(entry);

      try {
        if (existsSync(cachePath)) {
          if (statSync(cachePath).size !== model.bytes || await hashFile(cachePath) !== model.sha256) {
            throw new Error(`Artefact en cache avec taille ou SHA-256 inattendu : ${cachePath}`);
          }
        } else {
          console.log(`Téléchargement de ${model.repository}@${model.revision} (${model.file})…`);
          const response = await fetch(model.url);
          if (!response.ok || !response.body) throw new Error(`Téléchargement impossible : HTTP ${response.status}`);
          await pipeline(Readable.fromWeb(response.body), createWriteStream(partialPath, { flags: "wx" }));
          if (statSync(partialPath).size !== model.bytes || await hashFile(partialPath) !== model.sha256) {
            throw new Error(`Taille ou SHA-256 inattendu pour ${model.file}.`);
          }
          renameSync(partialPath, cachePath);
          newCacheFiles.add(cachePath);
        }

        const cooled = await waitUntilCool(device, { maxTempC: 34, maxWaitSeconds: 600 });
        if (!cooled.cool) throw new Error(`Appareil trop chaud au départ : ${JSON.stringify(cooled)}`);
        entry.cooldown = cooled;
        const folder = `files/phase7bis-${runId}`;
        appRelativePath = `${folder}/${model.file}`;
        const existing = device.shell(`run-as ${PACKAGE} sh -c 'test -e "${appRelativePath}" && echo present || echo absent'`);
        if (existing !== "absent") throw new Error(`Le chemin temporaire existe déjà ; refus d'écrasement : ${appRelativePath}`);

        remotePath = `/data/local/tmp/familiia-${runId}-${model.file}`;
        remoteFiles.push(remotePath);
        appFiles.push(appRelativePath);
        device.adb("push", cachePath, remotePath);
        device.shell(`chmod 644 ${remotePath}`);
        device.shell(`run-as ${PACKAGE} mkdir -p ${folder}`);
        device.shell(`run-as ${PACKAGE} cp ${remotePath} ${appRelativePath}`);
        device.shell(`rm -f ${remotePath}`);
        const copiedBytes = Number(device.shell(`run-as ${PACKAGE} stat -c %s ${appRelativePath}`));
        const copiedHash = device.shell(`run-as ${PACKAGE} sha256sum ${appRelativePath}`).split(/\s+/)[0];
        if (copiedBytes !== model.bytes || copiedHash !== model.sha256) {
          throw new Error(`Copie appareil non intègre pour ${model.file}.`);
        }

        const payload = buildPixelModelComparisonPayload(model.family);
        const promptsJson = JSON.stringify(payload.prompts);
        writeFileSync(promptsLocalPath, promptsJson, { flag: "wx" });
        promptsAppRelativePath = `${folder}/${model.file}.prompts.json`;
        promptsRemotePath = `${remotePath}.prompts.json`;
        remoteFiles.push(promptsRemotePath);
        appFiles.push(promptsAppRelativePath);
        device.adb("push", promptsLocalPath, promptsRemotePath);
        device.shell(`chmod 644 ${promptsRemotePath}`);
        device.shell(`run-as ${PACKAGE} cp ${promptsRemotePath} ${promptsAppRelativePath}`);
        const copiedPromptsHash = device.shell(`run-as ${PACKAGE} sha256sum ${promptsAppRelativePath}`).split(/\s+/)[0];
        const expectedPromptsHash = createHash("sha256").update(promptsJson).digest("hex");
        if (copiedPromptsHash !== expectedPromptsHash) {
          throw new Error(`Copie appareil des prompts non intègre pour ${model.file}.`);
        }
        const outcome = await runInstrumentation(device, `${BENCH_TEST}#runComparison`, {
          modelPath: `/data/data/${PACKAGE}/${appRelativePath}`,
          promptsPath: `/data/data/${PACKAGE}/${promptsAppRelativePath}`,
          maxTokens: 192
        }, { timeoutMs: 30 * 60_000 });
        const bench = parseJson(outcome.statuses.comparisonJson ?? "");
        if (!outcome.ok || !bench) {
          throw new Error(outcome.error ?? (outcome.crashed ? "Crash pendant l'instrumentation." : "Aucun rapport d'instrumentation."));
        }
        entry.status = "completed";
        entry.finishedAt = new Date().toISOString();
        entry.deviceFile = { bytes: copiedBytes, sha256: copiedHash };
        entry.benchmark = bench;
      } catch (error) {
        success = false;
        entry.status = "failed";
        entry.finishedAt = new Date().toISOString();
        entry.error = error.message;
      } finally {
        if (remotePath) device.shell(`rm -f ${remotePath}`);
        if (promptsRemotePath) device.shell(`rm -f ${promptsRemotePath}`);
        if (appRelativePath) device.shell(`run-as ${PACKAGE} rm -f ${appRelativePath}`);
        if (promptsAppRelativePath) device.shell(`run-as ${PACKAGE} rm -f ${promptsAppRelativePath}`);
        if (existsSync(partialPath)) unlinkSync(partialPath);
        if (existsSync(promptsLocalPath)) unlinkSync(promptsLocalPath);
        report.finishedAt = new Date().toISOString();
        writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
      }
    }
  } finally {
    for (const path of remoteFiles) device.shell(`rm -f ${path}`);
    for (const path of appFiles) device.shell(`run-as ${PACKAGE} rm -f ${path}`);
    for (const path of newCacheFiles) if (existsSync(path)) unlinkSync(path);
    for (const path of partialFiles) if (existsSync(path)) unlinkSync(path);
    if (previousStayOn === "null") device.shell("settings delete global stay_on_while_plugged_in");
    else device.shell(`settings put global stay_on_while_plugged_in ${previousStayOn}`);
    report.finishedAt = new Date().toISOString();
    writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  }

  console.log(`\nRapport : ${reportPath}`);
  if (!success) process.exitCode = 1;
}

const METRICS = ["prefillTokensPerSecond", "decodeTokensPerSecond", "wallMs", "firstTokenMs"];

/** Valide un run : refroidi, sans throttling, sans verrouillage, assez de jetons, variante conforme. */
function validateRun(run, context) {
  const reasons = [];
  if (run.startedCool === false) reasons.push("départ trop chaud");
  if ((run.maxThermalDuringRun ?? 0) >= 1) reasons.push("throttling thermique");
  if (run.generatedTokens < context.minTokens) reasons.push(`moins de ${context.minTokens} jetons générés`);
  if (context.lockedAfter) reasons.push("écran verrouillé");
  if (context.variantHonored === false) reasons.push("variante forcée non honorée");
  return reasons;
}

function summarizeConfig(runs) {
  const warm = runs.filter(run => run.name.startsWith("warm") && run.invalidReasons.length === 0);
  const cold = runs.filter(run => run.name === "cold" && run.invalidReasons.length === 0);
  const pick = (list, metric) => list.map(run => run[metric]);
  return {
    nWarmValid: warm.length,
    nWarmTotal: runs.filter(run => run.name.startsWith("warm")).length,
    warm: Object.fromEntries(METRICS.map(metric => [metric, summarize(pick(warm, metric))])),
    cold: Object.fromEntries(METRICS.map(metric => [metric, summarize(pick(cold, metric))])),
    peakPssKb: summarize(runs.map(run => run.peakPssKb)),
    minAvailableKb: summarize(runs.map(run => run.minAvailableKb).filter(value => value > 0)),
    majorFaultsPerGeneratedToken: summarize(warm.map(run => (run.majorFaultsDelta ?? 0) / Math.max(1, run.generatedTokens)))
  };
}

/** Lot C : banc A/B en blocs croisés (ABBA), une invocation d'instrumentation (processus neuf) par configuration. */
async function ab(options) {
  const plan = JSON.parse(readFileSync(resolve(options.plan), "utf8"));
  const device = createDevice(options.serial);
  const facts = deviceFacts(device);
  const label = options.label ?? plan.label;
  const payload = buildBenchPayload(plan.scenario ?? "simple", { grammar: plan.grammar !== false });
  const minTokens = plan.minTokens ?? 32;
  const startMaxTempC = plan.startMaxTempC ?? 34;
  const report = { label, startedAt: new Date().toISOString(), plan, device: facts, expectedVariant: expectedVariant(facts), blocks: [], notes: [] };
  const log = [];
  let installedBuild = null;

  for (let block = 0; block < (plan.blocks ?? 2); block += 1) {
    const order = block % 2 === 0 ? plan.configs : [...plan.configs].reverse();
    for (const config of order) {
      await assertDeviceReady(device);
      const cooled = await waitUntilCool(device, { maxTempC: startMaxTempC, maxWaitSeconds: plan.maxCooldownWaitSeconds ?? 600 });
      if (config.build !== installedBuild) {
        installApks(device, plan.builds[config.build]);
        installedBuild = config.build;
      }
      const model = MODELS[config.model];
      console.log(`\n[bloc ${block + 1}] ${config.id} (${config.build}, ${config.model}, variante ${config.variant ?? "auto"})`);
      const outcome = await runInstrumentation(device, `${BENCH_TEST}#runBench`, {
        modelPath: model.devicePath,
        promptBase64: payload.promptBase64,
        grammarBase64: payload.grammarBase64,
        warmRuns: plan.warmRuns ?? 3,
        maxTokens: plan.maxTokens ?? 48,
        cooldownSeconds: plan.cooldownSeconds ?? 30,
        startMaxTempTenthsC: Math.round(startMaxTempC * 10),
        variantOverride: config.variant ?? undefined
      }, { timeoutMs: (plan.runTimeoutMinutes ?? 60) * 60_000 });
      const bench = parseJson(outcome.statuses.benchJson ?? "");
      const lockedAfter = isKeyguardShowing(device);
      const entry = { block: block + 1, config, cooledAtStart: cooled, thermalAfter: thermalState(device), lockedAfter, ok: Boolean(bench) };
      if (!bench) {
        entry.error = outcome.error ?? "aucune sortie benchJson";
        entry.crashed = outcome.crashed;
        console.log(`   échec : ${entry.error}`);
      } else {
        entry.variant = bench.variant;
        entry.systemInfo = bench.systemInfo;
        entry.loadMs = bench.loadMs;
        entry.memory = { beforeLoad: bench.memoryBeforeLoad, afterLoad: bench.memoryAfterLoad, afterRelease: bench.memoryAfterRelease };
        entry.startConditions = bench.startConditions;
        entry.endConditions = bench.endConditions;
        entry.runs = bench.runs.map(run => ({ ...run, invalidReasons: validateRun(run, { minTokens, lockedAfter, variantHonored: !config.variant || bench.variant?.forcedHonored === true }) }));
        const warm = entry.runs.filter(run => run.name.startsWith("warm") && run.invalidReasons.length === 0);
        console.log(`   variante=${bench.variant?.label ?? bench.variant?.selected} | chargement=${bench.loadMs} ms | ` +
          `prefill médian=${summarize(warm.map(run => run.prefillTokensPerSecond)).median} t/s | ` +
          `génération médiane=${summarize(warm.map(run => run.decodeTokensPerSecond)).median} t/s | valides=${warm.length}/${plan.warmRuns ?? 3}`);
      }
      report.blocks.push(entry);
      writeReport(label, report);
      log.push(entry);
      await sleep((plan.betweenConfigsSeconds ?? 20) * 1000);
    }
  }

  // Agrégation par configuration, plancher de bruit (blocs répétés) et comparaisons à la configuration de référence.
  const byConfig = {};
  for (const config of plan.configs) {
    const entries = report.blocks.filter(entry => entry.config.id === config.id && entry.ok);
    const runs = entries.flatMap(entry => entry.runs);
    const blockMedians = metric => entries.map(entry => summarize(entry.runs.filter(run => run.name.startsWith("warm") && run.invalidReasons.length === 0).map(run => run[metric])).median).filter(Number.isFinite);
    byConfig[config.id] = {
      config,
      variantsSeen: [...new Set(entries.map(entry => entry.variant?.selected ?? "static"))],
      loadMs: summarize(entries.map(entry => entry.loadMs)),
      memory: {
        pssBeforeLoadKb: summarize(entries.map(entry => entry.memory?.beforeLoad?.pssKb)),
        pssAfterLoadKb: summarize(entries.map(entry => entry.memory?.afterLoad?.pssKb)),
        pssAfterReleaseKb: summarize(entries.map(entry => entry.memory?.afterRelease?.pssKb))
      },
      ...summarizeConfig(runs),
      noiseFloor: Object.fromEntries(["prefillTokensPerSecond", "decodeTokensPerSecond"].map(metric => [metric, noiseFloorFrom(entries.map(entry => entry.runs.filter(run => run.name.startsWith("warm") && run.invalidReasons.length === 0).map(run => run[metric])))])),
      blockMedians: { prefill: blockMedians("prefillTokensPerSecond"), decode: blockMedians("decodeTokensPerSecond") }
    };
  }
  const reference = plan.referenceConfig ?? plan.configs[0].id;
  const warmValues = (id, metric) => report.blocks.filter(entry => entry.config.id === id && entry.ok).flatMap(entry => entry.runs.filter(run => run.name.startsWith("warm") && run.invalidReasons.length === 0).map(run => run[metric]));
  const floors = Object.values(byConfig).flatMap(entry => Object.values(entry.noiseFloor)).filter(Number.isFinite);
  const noiseFloor = Math.max(plan.minNoiseFloor ?? 0.1, ...floors);
  report.summary = {
    reference,
    noiseFloorUsed: noiseFloor,
    byConfig,
    comparisons: Object.fromEntries(plan.configs.filter(config => config.id !== reference).map(config => [config.id, {
      prefill: compare(warmValues(reference, "prefillTokensPerSecond"), warmValues(config.id, "prefillTokensPerSecond"), { noiseFloor }),
      decode: compare(warmValues(reference, "decodeTokensPerSecond"), warmValues(config.id, "decodeTokensPerSecond"), { noiseFloor }),
      wall: compare(warmValues(reference, "wallMs"), warmValues(config.id, "wallMs"), { noiseFloor })
    }]))
  };
  report.finishedAt = new Date().toISOString();
  device.shell("svc power stayon false");
  console.log(`\nRapport : ${writeReport(label, report)}`);
}

async function main() {
  const options = parseArguments(process.argv.slice(2));
  if (options.command === "backend-tests") return backendTests(options);
  if (options.command === "prepare-models") return prepareModels(options);
  if (options.command === "ab") return ab(options);
  if (options.command === "compare-pixel-models") return comparePixelModels(options);
  throw new Error("Commande inconnue : backend-tests | prepare-models | ab | compare-pixel-models");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => {
    console.error(`Échec : ${error.message}`);
    process.exitCode = 1;
  });
}
