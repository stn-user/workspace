import { execFileSync } from "node:child_process";

export const PACKAGE = "fr.familiia.app.facetest";
export const ADB = process.env.ADB ?? `${process.env.LOCALAPPDATA}\\Android\\Sdk\\platform-tools\\adb.exe`;
const PORT = 9333;

export const adb = (...args) => execFileSync(ADB, args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
export const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

export function pid() {
  try { return adb("shell", "pidof", PACKAGE).trim().split(/\s+/)[0]; } catch { return ""; }
}

// Client CDP minimal vers la WebView de l'application de test (débogable) ; rien ne quitte le PC et l'appareil.
export async function connect() {
  adb("shell", "am", "start", "-n", `${PACKAGE}/fr.familiia.app.MainActivity`);
  let appPid = "";
  for (let attempt = 0; attempt < 30 && !appPid; attempt += 1) {
    appPid = pid();
    if (!appPid) await sleep(500);
  }
  if (!appPid) throw new Error("L'application n'a pas démarré.");
  try { adb("forward", "--remove", `tcp:${PORT}`); } catch { /* aucun transfert existant */ }
  adb("forward", `tcp:${PORT}`, `localabstract:webview_devtools_remote_${appPid}`);
  let target;
  for (let attempt = 0; attempt < 40 && !target; attempt += 1) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      target = list.find(entry => entry.type === "page");
    } catch { /* WebView pas encore prête */ }
    if (!target) await sleep(500);
  }
  if (!target) throw new Error("Aucune page WebView déboguable.");
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", reject, { once: true });
  });
  let nextId = 1;
  const pending = new Map();
  socket.addEventListener("message", event => {
    const message = JSON.parse(event.data);
    if (message.method === "Page.javascriptDialogOpening") {
      dialogs.push({ type: message.params.type, message: message.params.message });
      socket.send(JSON.stringify({ id: nextId++, method: "Page.handleJavaScriptDialog", params: { accept: true } }));
      return;
    }
    const handler = pending.get(message.id);
    if (!handler) return;
    pending.delete(message.id);
    if (message.error) handler.reject(new Error(message.error.message));
    else handler.resolve(message.result);
  });
  socket.addEventListener("close", () => {
    for (const handler of pending.values()) handler.reject(new Error("Connexion CDP fermée."));
    pending.clear();
  });
  const call = (method, params = {}) => new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
  await call("Runtime.enable");
  await call("Page.enable");
  const dialogs = [];
  async function evaluate(expression) {
    const result = await call("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    }
    return result.result.value;
  }
  return { call, evaluate, dialogs, close: () => socket.close(), url: target.url };
}

// Échantillon mémoire, thermique et batterie lu par ADB ; ne contient aucune donnée de l'application.
export function sample() {
  const meminfo = adb("shell", "dumpsys", "meminfo", PACKAGE);
  const pss = Number(/TOTAL PSS:\s+(\d+)/.exec(meminfo)?.[1] ?? /\n\s+TOTAL\s+(\d+)/.exec(meminfo)?.[1] ?? NaN);
  const available = Number(/MemAvailable:\s+(\d+)/.exec(adb("shell", "cat", "/proc/meminfo"))?.[1] ?? NaN);
  const battery = adb("shell", "dumpsys", "battery");
  const thermal = Number(/Thermal Status:\s*(\d+)/.exec(adb("shell", "dumpsys", "thermalservice"))?.[1] ?? NaN);
  return {
    at: new Date().toISOString(),
    pssKb: pss,
    memAvailableKb: available,
    thermalStatus: thermal,
    batteryTempTenthC: Number(/temperature:\s+(\d+)/.exec(battery)?.[1] ?? NaN),
    batteryLevel: Number(/level:\s+(\d+)/.exec(battery)?.[1] ?? NaN)
  };
}
