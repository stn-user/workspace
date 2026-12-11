// Lancement d'un test d'instrumentation Android et lecture de sa sortie brute (-r).
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
export const TEST_PACKAGE = "fr.familiia.app.test";
export const RUNNER = `${TEST_PACKAGE}/androidx.test.runner.AndroidJUnitRunner`;

/** Extrait les paires « INSTRUMENTATION_STATUS: clé=valeur » (valeurs sur une ou plusieurs lignes). */
export function parseInstrumentation(output) {
  const statuses = {};
  let key = null;
  for (const line of output.split(/\r?\n/)) {
    const match = /^INSTRUMENTATION_(STATUS|RESULT): ([^=\s]+)=(.*)$/.exec(line);
    if (match) {
      key = match[2];
      statuses[key] = match[3];
    } else if (/^INSTRUMENTATION_(STATUS_CODE|CODE)/.test(line)) {
      key = null;
    } else if (key) {
      statuses[key] += `\n${line}`;
    }
  }
  const ok = /^OK \(\d+ tests?\)/m.test(output) || (/INSTRUMENTATION_CODE: -1/.test(output) && !/FAILURES!!!/.test(output));
  const crashed = /Process crashed|shortMsg=|Fatal signal|SIGILL/.test(output);
  return { statuses, ok, crashed, raw: output };
}

/**
 * Exécute une méthode de test dans un processus neuf. Les arguments sont transmis par « -e ».
 * Ne lève pas d'erreur sur un échec de test : l'échec fait partie du résultat (ex. SIGILL, repli).
 */
export async function runInstrumentation(device, testClass, args = {}, { timeoutMs = 60 * 60_000 } = {}) {
  device.shell("am force-stop fr.familiia.app");
  const extras = Object.entries(args).flatMap(([name, value]) =>
    (value === undefined || value === null || value === "" ? [] : ["-e", name, String(value)]));
  const command = ["shell", "am", "instrument", "-w", "-r", "-e", "class", testClass, ...extras, RUNNER];
  try {
    const { stdout } = await execFileAsync(device.adbPath, ["-s", device.serial, ...command], {
      encoding: "utf8", maxBuffer: 128 * 1024 * 1024, timeout: timeoutMs
    });
    return parseInstrumentation(stdout);
  } catch (error) {
    const output = `${error.stdout ?? ""}${error.stderr ?? ""}`;
    return { ...parseInstrumentation(output), ok: false, timedOut: error.killed === true, error: error.message };
  }
}
