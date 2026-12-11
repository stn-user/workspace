// Utilitaires adb partagés par les scripts de banc natif (Phase 7bis). Aucune dépendance externe.
import { execFileSync, execFile } from "node:child_process";
import { join } from "node:path";
import { promisify } from "node:util";
import { setTimeout as sleep } from "node:timers/promises";

const execFileAsync = promisify(execFile);

export function resolveAdb() {
  const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT ||
    join(process.env.LOCALAPPDATA ?? "", "FamiliIA", "toolchains", "android-sdk");
  return join(sdk, "platform-tools", process.platform === "win32" ? "adb.exe" : "adb");
}

/** Accès à un appareil donné : adb synchrone/asynchrone et shell. */
export function createDevice(serial) {
  const adbPath = resolveAdb();
  const run = (...args) => execFileSync(adbPath, ["-s", serial, ...args], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }).trim();
  const runAsync = async (...args) =>
    (await execFileAsync(adbPath, ["-s", serial, ...args], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })).stdout.trim();
  return { serial, adbPath, adb: run, adbAsync: runAsync, shell: command => run("shell", command) };
}

export function deviceFacts(device) {
  const prop = name => device.shell(`getprop ${name}`);
  const cpuinfo = device.shell("cat /proc/cpuinfo");
  const features = /Features\s*:\s*(.+)/.exec(cpuinfo)?.[1]?.trim().split(/\s+/) ?? [];
  const memTotalKb = Number(/MemTotal:\s+(\d+)/.exec(device.shell("cat /proc/meminfo"))?.[1] ?? NaN);
  return {
    serial: device.serial,
    model: prop("ro.product.model"),
    manufacturer: prop("ro.product.manufacturer"),
    androidRelease: prop("ro.build.version.release"),
    sdk: Number(prop("ro.build.version.sdk")),
    abi: prop("ro.product.cpu.abi"),
    soc: prop("ro.soc.model") || prop("ro.board.platform"),
    emulator: prop("ro.kernel.qemu") === "1" || /^emulator-/.test(device.serial),
    cores: Number(device.shell("nproc")),
    memTotalGiB: Number((memTotalKb / 1024 / 1024).toFixed(2)),
    cpuFeatures: features,
    hasDotprod: features.includes("asimddp"),
    hasFp16: features.includes("asimdhp") || features.includes("fphp"),
    hasI8mm: features.includes("i8mm"),
    hasSve: features.includes("sve"),
    hasSve2: features.includes("sve2"),
    hasSme: features.includes("sme")
  };
}

export function isKeyguardShowing(device) {
  return /isKeyguardShowing=true/.test(device.shell("dumpsys window | grep -E 'isKeyguardShowing' | head -1"));
}

/**
 * Condition d'entrée : écran allumé et déverrouillé (un verrouillage fige la WebView et peut suspendre le processus),
 * appareil branché. Lève une erreur explicite sinon.
 */
export async function assertDeviceReady(device, { minBatteryLevel = 50 } = {}) {
  device.shell("svc power stayon true");
  device.shell("input keyevent 224");
  if (isKeyguardShowing(device)) device.shell("wm dismiss-keyguard");
  await sleep(1_500);
  if (isKeyguardShowing(device)) {
    throw new Error("Appareil verrouillé : déverrouillez-le puis relancez (le verrouillage invalide les mesures).");
  }
  const battery = device.shell("dumpsys battery");
  const level = Number(/level:\s*(\d+)/.exec(battery)?.[1] ?? NaN);
  const powered = /(AC|USB|Wireless) powered:\s*true/.test(battery);
  if (!powered) throw new Error("Appareil non branché : branchez-le pour éviter l'économie d'énergie.");
  if (!(level >= minBatteryLevel)) throw new Error(`Batterie à ${level} % : minimum ${minBatteryLevel} % requis.`);
  return { batteryLevel: level, powered };
}

/** Température de la batterie (°C) et statut thermique OS (0-6, null si indisponible). */
export function thermalState(device) {
  const battery = device.shell("dumpsys battery");
  const temperature = Number(/temperature:\s*(\d+)/.exec(battery)?.[1] ?? NaN) / 10;
  const thermal = /Thermal Status:\s*(\d+)/.exec(device.shell("dumpsys thermalservice"))?.[1];
  return { batteryTempC: Number.isFinite(temperature) ? temperature : null, thermalStatus: thermal === undefined ? null : Number(thermal) };
}

/** Attend le retour sous le seuil thermique ; renvoie false si la limite d'attente est dépassée. */
export async function waitUntilCool(device, { maxTempC, maxWaitSeconds = 600, pollSeconds = 30 } = {}) {
  const deadline = Date.now() + maxWaitSeconds * 1000;
  for (;;) {
    const state = thermalState(device);
    if ((state.thermalStatus ?? 0) === 0 && (state.batteryTempC ?? 0) <= maxTempC) return { cool: true, ...state };
    if (Date.now() >= deadline) return { cool: false, ...state };
    await sleep(pollSeconds * 1000);
  }
}
