#!/usr/bin/env node
// Banc natif de l'IA locale Android (Phase 7bis, voie A) : tests de variante CPU et banc A/B par instrumentation.
// Séparé de validate-local-ai.mjs (qualification produit, WebView) : ici aucune WebView, un modèle et une variante précis.
//
//   node scripts/bench-local-llm.mjs backend-tests --serial <adb> [--model <chemin appareil>] --apk X --test-apk Y
//   node scripts/bench-local-llm.mjs prepare-models --serial <adb>
//   node scripts/bench-local-llm.mjs ab --serial <adb> --plan scripts/plans/native-ab-tab-a8.json
import { createWriteStream, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";
import { setTimeout as sleep } from "node:timers/promises";
import { assertDeviceReady, createDevice, deviceFacts, isKeyguardShowing, thermalState, waitUntilCool } from "./lib/adb.mjs";
import { runInstrumentation } from "./lib/instrument.mjs";
import { buildBenchPayload } from "./lib/bench-payload.mjs";
import { compare, noiseFloorFrom, summarize } from "./lib/stats.mjs";

const project = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PACKAGE = "fr.familiia.app";
const CACHE = join(process.env.LOCALAPPDATA ?? project, "FamiliIA", "validation-cache");
const OUTPUT_DIR = join(project, "docs", "validation", "local-ai", "native");
const BACKEND_TEST = "fr.familiia.app.LocalLlmBackendDeviceTest";
const BENCH_TEST = "fr.familiia.app.LocalLlmBenchDeviceTest";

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

function parseJson(text) {
  try { return JSON.parse(text); } catch { return null; }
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
  throw new Error("Commande inconnue : backend-tests | prepare-models | ab");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => {
    console.error(`Échec : ${error.message}`);
    process.exitCode = 1;
  });
}
