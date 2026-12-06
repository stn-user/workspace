// Agrège les résultats bruts d'un passage du banc (durées, mémoire, températures) en summary.json et summary.md.
// Usage : node summarize-bench.mjs <dossier-de-résultats>. Aucune image, aucun vecteur n'est lu ni écrit.
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const directory = process.argv[2];
if (!directory || !existsSync(directory)) {
  console.error("Dossier de résultats introuvable.");
  process.exit(1);
}

// Mesures de référence de la Galaxy Tab A8 (WebView, banc temporaire), reprises de DEVELOPPEMENT_PLAN.md.
export const TAB_A8_REFERENCE = {
  modelFetchMs: [1224.5, 1190.9, 1202.4],
  workerInitializationMs: [4964, 4778.7, 4462.3],
  batchMs: [17809.8, 18837.7, 18347.7],
  firstResultMs: [1554.6, 2484.5, 1922.6],
  averageMsPerImage: { min: 356.2, max: 376.8 },
  frameIntervalP95Ms: 16.7,
  frameIntervalMaxMs: [176.7, 176.8, 260.5],
  packagePssKbMax: 131366,
  jsHeapMb: 10,
  context: "Galaxy Tab A8 SM-X200, Android 14, T618, 3,4 Gio ; WebView 158 ; banc isolé fr.familiia.webviewbench ; trois passages de 50 images."
};

const mean = values => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
const median = values => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};
const round = value => value === null || value === undefined ? null : Math.round(value * 10) / 10;
const stats = values => {
  const clean = values.filter(Number.isFinite);
  return clean.length ? { n: clean.length, min: round(Math.min(...clean)), median: round(median(clean)), mean: round(mean(clean)), max: round(Math.max(...clean)) } : null;
};

const readJson = path => {
  if (!existsSync(path)) return null;
  try { return JSON.parse(readFileSync(path, "utf8").replace(/^\uFEFF/, "")); } catch { return null; }
};
const readLines = path => existsSync(path) ? readFileSync(path, "utf8").split(/\r?\n/).filter(Boolean) : [];

function parseSamples(path) {
  return readLines(path).map(line => {
    try { return JSON.parse(line.replace(/^\uFEFF/, "")); } catch { return null; }
  }).filter(Boolean);
}

function parsePhases(path) {
  const phases = {};
  for (const line of readLines(path)) {
    const match = /PHASE (\S+) (\S+) t=(\d+)/.exec(line);
    if (match) phases[match[2]] = Number(match[3]);
  }
  return phases;
}

function memoryWindow(samples, from, to) {
  const inside = samples.filter(sample => sample.deviceEpochMs !== null && (from === undefined || sample.deviceEpochMs >= from) && (to === undefined || sample.deviceEpochMs <= to));
  const peak = key => {
    const values = inside.map(sample => sample[key]).filter(Number.isFinite);
    return values.length ? Math.max(...values) : null;
  };
  return {
    samples: inside.length,
    appRendererPssKbPeak: peak("appRendererPssKb"),
    packagePssKbPeak: peak("packagePssKb"),
    rendererPssKbPeak: peak("rendererPssKb"),
    rendererRssKbPeak: peak("rendererRssKb"),
    memAvailableKbMin: (() => {
      const values = inside.map(sample => sample.memAvailableKb).filter(Number.isFinite);
      return values.length ? Math.min(...values) : null;
    })()
  };
}

function summarizePass(name) {
  const base = join(directory, name);
  const result = readJson(join(base, "result.json"));
  const samples = parseSamples(join(base, "samples.jsonl"));
  const phases = parsePhases(join(base, "logcat-facebench.txt"));
  const logLines = readLines(join(base, "logcat-facebench.txt"));
  const killLines = readLines(join(base, "logcat-kills.txt"));
  const temps = samples.map(sample => sample.batteryTempC).filter(Number.isFinite);
  const pss = samples.map(sample => sample.packagePssKb).filter(Number.isFinite);
  const thermalStatuses = samples.flatMap(sample => sample.thermalLines ?? [])
    .map(line => /Status:\s*(\d+)/.exec(line)).filter(Boolean).map(match => Number(match[1]));

  const cpuTemps = samples.flatMap(sample => sample.thermalLines ?? [])
    .map(line => /mValue=([\d.]+), mType=0, mName=CPU/.exec(line)).filter(Boolean).map(match => Number(match[1]));
  const summary = {
    pass: name,
    completed: result !== null,
    error: result?.error ?? null,
    sampleCount: samples.length,
    durationSeconds: samples.length > 1 && samples.at(-1).deviceEpochMs && samples[0].deviceEpochMs
      ? Math.round((samples.at(-1).deviceEpochMs - samples[0].deviceEpochMs) / 1000) : null,
    memoryOverall: {
      packagePssKbFirst: pss[0] ?? null,
      packagePssKbPeak: pss.length ? Math.max(...pss) : null,
      packagePssKbLast: pss.length ? pss[pss.length - 1] : null,
      appRendererPssKbPeak: memoryWindow(samples).appRendererPssKbPeak,
      rendererPssKbPeak: memoryWindow(samples).rendererPssKbPeak,
      rendererRssKbPeak: memoryWindow(samples).rendererRssKbPeak,
      memAvailableKbMin: memoryWindow(samples).memAvailableKbMin
    },
    battery: {
      startLevel: samples[0]?.batteryLevel ?? null,
      endLevel: samples.at(-1)?.batteryLevel ?? null,
      chargeCounterStartUah: chargeCounters[0] ?? null,
      chargeCounterEndUah: chargeCounters.at(-1) ?? null,
      chargeCounterDeltaUah: chargeCounters.length ? chargeCounters.at(-1) - chargeCounters[0] : null,
      tempStartC: temps[0] ?? null,
      tempMaxC: temps.length ? Math.max(...temps) : null,
      tempEndC: temps.at(-1) ?? null,
      poweredDuringPass: samples.some(sample => sample.powered),
      thermalStatusMax: thermalStatuses.length ? Math.max(...thermalStatuses) : null,
      cpuTempFirstSampleC: cpuTemps[0] ?? null,
      cpuTempMaxC: cpuTemps.length ? Math.max(...cpuTemps) : null
    },
    stability: {
      ...(result?.stability ?? {}),
      killOrDeathEvents: killLines.filter(line => line.includes("facebench") || line.includes("webview") || line.includes("sandboxed")).length,
      // Processus mis en cache arrêtés par le système pendant le passage : signal de pression mémoire.
      systemProcessKills: killLines.filter(line => line.includes("am_kill")).length,
      rendererGoneLogged: logLines.filter(line => line.includes("RENDER_PROCESS_GONE")).length,
      blockedExternalRequestsLogged: logLines.filter(line => line.includes("EXTERNAL_REQUEST_BLOCKED")).length
    },
    environment: result?.environment ?? null
  };

  if (result?.runs) {
    summary.runs = result.runs.map(run => {
      const entry = { ...run };
      if (phases[`run-${run.run}-batch-start`]) {
        entry.memoryDuringBatch = memoryWindow(samples, phases[`run-${run.run}-batch-start`], phases[`run-${run.run}-batch-end`]);
      }
      if (phases[`run-${run.run}-start`]) {
        entry.memoryDuringRun = memoryWindow(samples, phases[`run-${run.run}-start`], phases[`run-${run.run}-end`]);
      }
      return entry;
    });
    summary.aggregates = {
      modelFetchAndVerifyMs: stats(result.runs.map(run => run.modelFetchAndVerifyMs)),
      modelFetchMs: stats(result.runs.map(run => run.modelFetchMs)),
      modelVerifyMs: stats(result.runs.map(run => run.modelVerifyMs)),
      workerInitializationMs: stats(result.runs.map(run => run.workerInitializationMs)),
      closeMs: stats(result.runs.map(run => run.closeMs)),
      batchMs: stats(result.runs.map(run => run.batchMs)),
      firstResultMs: stats(result.runs.map(run => run.firstResultMs)),
      averageMsPerImage: stats(result.runs.map(run => run.averageMsPerImage)),
      frameIntervalP95Ms: stats(result.runs.map(run => run.frameIntervalP95Ms)),
      frameIntervalMaxMs: stats(result.runs.map(run => run.frameIntervalMaxMs)),
      detectionCount: stats(result.runs.map(run => run.detectionCount))
    };
  }
  if (result?.cancellation) summary.cancellation = result.cancellation;
  if (result?.batches) {
    const perImage = result.batches.map(batch => batch.msPerImage);
    const head = perImage.slice(0, 3);
    const tail = perImage.slice(-3);
    const loopStart = phases["loop-start"];
    const loopEnd = phases["loop-end"];
    const half = loopStart && loopEnd ? loopStart + (loopEnd - loopStart) / 2 : undefined;
    summary.s7 = {
      minutes: result.minutes,
      batchCount: result.batches.length,
      msPerImage: stats(perImage),
      firstThreeMean: round(mean(head)),
      lastThreeMean: round(mean(tail)),
      slowdownPercent: head.length && tail.length ? round((mean(tail) / mean(head) - 1) * 100) : null,
      rendererPssKbPeakFirstHalf: memoryWindow(samples, loopStart, half).rendererPssKbPeak,
      rendererPssKbPeakSecondHalf: memoryWindow(samples, half, loopEnd).rendererPssKbPeak,
      appPssKbFirstBatch: result.batches[0]?.totalPssKb ?? null,
      appPssKbLastBatch: result.batches.at(-1)?.totalPssKb ?? null,
      cpuTemperaturesNote: "Les lignes thermiques brutes (samples.jsonl) contiennent les températures CPU/batterie échantillonnées."
    };
  }
  if (result?.sizes) {
    const baseline = memoryWindow(samples, phases["baseline-start"], phases["baseline-end"]);
    summary.s3 = {
      baselineRendererPssKb: baseline.rendererPssKbPeak,
      afterCloseRendererPssKb: memoryWindow(samples, phases["after-close"], phases["final-hold-end"]).rendererPssKbPeak,
      sizes: result.sizes.map(size => ({
        ...size,
        memoryWindow: memoryWindow(samples, phases[`size-${size.label}-start`], phases[`size-${size.label}-end`]),
        rendererPssKbAtDecodeHold: memoryWindow(samples, phases[`size-${size.label}-decoded`], phases[`size-${size.label}-decoded`] + (result.holdMs ?? 2500)).rendererPssKbPeak
      }))
    };
  }
  if (result?.samples) summary.idle = { samples: result.samples.length, jsHeapMb: stats(result.samples.map(sample => sample.jsHeapMb)), totalPssKb: stats(result.samples.map(sample => sample.totalPssKb)) };
  return summary;
}

const passes = readdirSync(directory, { withFileTypes: true })
  .filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
const device = readJson(join(directory, "device.json"));
const summary = { generatedAt: new Date().toISOString(), device, referenceTabA8: TAB_A8_REFERENCE, passes: passes.map(summarizePass) };

// Comparaison avec la Tab A8 sur le passage S2 (moyennes des passages).
const s2 = summary.passes.find(pass => pass.pass === "S2-batch");
if (s2?.aggregates) {
  const ratio = (measured, reference) => measured && reference ? round(measured / reference) : null;
  const referenceMean = values => mean(values);
  summary.comparisonS2VsTabA8 = {
    modelFetchOnly: { measuredMeanMs: s2.aggregates.modelFetchMs?.mean, referenceMeanMs: round(referenceMean(TAB_A8_REFERENCE.modelFetchMs)), ratio: ratio(s2.aggregates.modelFetchMs?.mean, referenceMean(TAB_A8_REFERENCE.modelFetchMs)) },
    modelVerifyOnly: { measuredMeanMs: s2.aggregates.modelVerifyMs?.mean, referenceMeanMs: null, ratio: null },
    modelFetchAndVerify: { measuredMeanMs: s2.aggregates.modelFetchAndVerifyMs?.mean, referenceMeanMs: round(referenceMean(TAB_A8_REFERENCE.modelFetchMs)), ratio: ratio(s2.aggregates.modelFetchAndVerifyMs?.mean, referenceMean(TAB_A8_REFERENCE.modelFetchMs)) },
    workerInitialization: { measuredMeanMs: s2.aggregates.workerInitializationMs?.mean, referenceMeanMs: round(referenceMean(TAB_A8_REFERENCE.workerInitializationMs)), ratio: ratio(s2.aggregates.workerInitializationMs?.mean, referenceMean(TAB_A8_REFERENCE.workerInitializationMs)) },
    batch50: { measuredMeanMs: s2.aggregates.batchMs?.mean, referenceMeanMs: round(referenceMean(TAB_A8_REFERENCE.batchMs)), ratio: ratio(s2.aggregates.batchMs?.mean, referenceMean(TAB_A8_REFERENCE.batchMs)) },
    firstResult: { measuredMeanMs: s2.aggregates.firstResultMs?.mean, referenceMeanMs: round(referenceMean(TAB_A8_REFERENCE.firstResultMs)), ratio: ratio(s2.aggregates.firstResultMs?.mean, referenceMean(TAB_A8_REFERENCE.firstResultMs)) },
    peakPackagePssKb: { measured: s2.memoryOverall.packagePssKbPeak, reference: TAB_A8_REFERENCE.packagePssKbMax, ratio: ratio(s2.memoryOverall.packagePssKbPeak, TAB_A8_REFERENCE.packagePssKbMax) }
  };
}

writeFileSync(join(directory, "summary.json"), JSON.stringify(summary, null, 2), "utf8");

const cell = value => value === null || value === undefined ? "n/d" : String(value);
const lines = ["# Banc d'essai Android — résultats agrégés", "",
  "Phases A et B (données synthétiques uniquement). Valeurs observées avec leur contexte ; aucun critère d'acceptation n'est appliqué dans ce rapport.", "",
  "## Appareil", "",
  `- Modèle : ${cell(device?.manufacturer)} ${cell(device?.model)}, Android ${cell(device?.androidRelease)} (SDK ${cell(device?.sdk)}), ${cell(device?.abi)}`,
  `- Mémoire : ${(device?.memory ?? []).join(" ; ")}`,
  `- WebView : ${cell(device?.webView)}`,
  `- Écran : ${cell(device?.display)}`,
  `- Batterie au départ : ${cell(device?.batteryAtStart)}`, ""];

for (const pass of summary.passes) {
  lines.push(`## ${pass.pass}`, "", `Terminé : ${pass.completed ? "oui" : "non"}${pass.error ? ` — erreur ${pass.error.name}` : ""} ; échantillons : ${pass.sampleCount}`, "");
  if (pass.aggregates) {
    lines.push("| Mesure | n | min | médiane | moyenne | max |", "|---|---|---|---|---|---|");
    for (const [key, value] of Object.entries(pass.aggregates)) {
      lines.push(value ? `| ${key} | ${value.n} | ${value.min} | ${value.median} | ${value.mean} | ${value.max} |` : `| ${key} | 0 | n/d | n/d | n/d | n/d |`);
    }
    lines.push("");
  }
  if (pass.idle) lines.push(`Repos : tas JS ${JSON.stringify(pass.idle.jsHeapMb)} Mo ; PSS ${JSON.stringify(pass.idle.totalPssKb)} Ko`, "");
  lines.push(`Mémoire (Ko) : PSS paquet premier/pic/dernier ${cell(pass.memoryOverall.packagePssKbFirst)}/${cell(pass.memoryOverall.packagePssKbPeak)}/${cell(pass.memoryOverall.packagePssKbLast)} ; PSS agrégé paquet + renderer ${cell(pass.memoryOverall.appRendererPssKbPeak)} ; processus de rendu isolé du WebView (identifié par différence avec l'état avant lancement), pic PSS ${cell(pass.memoryOverall.rendererPssKbPeak)} et RSS ${cell(pass.memoryOverall.rendererRssKbPeak)} ; MemAvailable système minimal ${cell(pass.memoryOverall.memAvailableKbMin)}`);
  lines.push(`Batterie/thermique : durée ${cell(pass.durationSeconds)} s ; niveau ${cell(pass.battery.startLevel)}→${cell(pass.battery.endLevel)} % ; compteur de charge ${cell(pass.battery.chargeCounterStartUah)}→${cell(pass.battery.chargeCounterEndUah)} µAh (écart ${cell(pass.battery.chargeCounterDeltaUah)}) ; température ${cell(pass.battery.tempStartC)}→${cell(pass.battery.tempMaxC)} (max)→${cell(pass.battery.tempEndC)} °C ; statut thermique max ${cell(pass.battery.thermalStatusMax)} ; température CPU échantillonnée (toutes les 5 s) de ${cell(pass.battery.cpuTempFirstSampleC)} à ${cell(pass.battery.cpuTempMaxC)} °C (max) ; branché pendant le passage : ${pass.battery.poweredDuringPass ? "oui" : "non"}`);
  lines.push(`Stabilité : requêtes externes ${cell(pass.stability.externalRequestCount)} ; moteur de rendu perdu ${cell(pass.stability.rendererGoneCount)} ; arrêts liés au paquet/WebView dans le journal des événements ${pass.stability.killOrDeathEvents} ; processus système en cache arrêtés pendant le passage (pression mémoire) ${cell(pass.stability.systemProcessKills)} ; niveau maximal onTrimMemory ${cell(pass.stability.worstTrimMemoryLevel)}`, "");
  if (pass.cancellation) lines.push(`Annulation : ${JSON.stringify(pass.cancellation)}`, "");
  if (pass.s7) {
    lines.push(`Charge soutenue ${pass.s7.minutes} min : ${pass.s7.batchCount} lots de 50 images ; ms/image ${JSON.stringify(pass.s7.msPerImage)} ; trois premiers lots ${pass.s7.firstThreeMean} ms, trois derniers ${pass.s7.lastThreeMean} ms (écart ${pass.s7.slowdownPercent} %) ; PSS de rendu au pic, première/seconde moitié ${cell(pass.s7.rendererPssKbPeakFirstHalf)}/${cell(pass.s7.rendererPssKbPeakSecondHalf)} Ko`, "");
  }
  if (pass.s3) {
    lines.push(`Rendu isolé : base ${cell(pass.s3.baselineRendererPssKb)} Ko, après fermeture du worker ${cell(pass.s3.afterCloseRendererPssKb)} Ko`, "",
      "| Taille (Mpx) | Fichier (Ko) | Décodée | Décodage (ms) | Analyse (ms) | Visages | PSS rendu au pic (Ko) | PSS rendu après décodage (Ko) | MemAvailable min (Ko) | Erreur |",
      "|---|---|---|---|---|---|---|---|---|---|");
    for (const size of pass.s3.sizes) {
      lines.push(`| ${size.megapixels} | ${Math.round(size.fileBytes / 1024)} | ${size.decodedWidth ? `${size.decodedWidth}×${size.decodedHeight}` : "—"} | ${cell(size.decodeMs)} | ${cell(size.analysisMs)} | ${cell(size.faceCount)} | ${cell(size.memoryWindow.rendererPssKbPeak)} | ${cell(size.rendererPssKbAtDecodeHold)} | ${cell(size.memoryWindow.memAvailableKbMin)} | ${size.decodeError ?? size.analysisError ?? ""} |`);
    }
    lines.push("");
  }
}

if (summary.comparisonS2VsTabA8) {
  lines.push("## Écarts S2 par rapport à la Galaxy Tab A8", "", `Référence : ${TAB_A8_REFERENCE.context}`, "", "| Mesure | Mesuré | Référence | Rapport |", "|---|---|---|---|");
  for (const [key, value] of Object.entries(summary.comparisonS2VsTabA8)) {
    lines.push(`| ${key} | ${cell(value.measuredMeanMs ?? value.measured)} | ${cell(value.referenceMeanMs ?? value.reference)} | ${cell(value.ratio)} |`);
  }
  lines.push("");
}
writeFileSync(join(directory, "summary.md"), lines.join("\n"), "utf8");
console.log(`Synthèse écrite : ${join(directory, "summary.md")}`);
