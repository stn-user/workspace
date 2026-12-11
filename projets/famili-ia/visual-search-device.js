import { Capacitor, registerPlugin } from "@capacitor/core";
import { VISUAL_SEARCH_MODEL } from "./visual-search-policy.js";

const visualDevice = registerPlugin("VisualDevice");

function isValidBytes(value) {
  return Number.isFinite(value) && value >= 0;
}

async function browserMemorySnapshot() {
  if (typeof globalThis.performance?.measureUserAgentSpecificMemory !== "function") return null;
  const measurement = await globalThis.performance.measureUserAgentSpecificMemory();
  if (!isValidBytes(measurement?.bytes)) return null;
  return measurement.bytes;
}

export async function collectVisualSearchDeviceSnapshot({
  plugin = visualDevice,
  navigatorObject = globalThis.navigator,
  performanceObject = globalThis.performance
} = {}) {
  if (!navigatorObject || !performanceObject) {
    return { runtimeAvailable: false, reason: "runtime-unavailable" };
  }

  const runtimeAvailable = typeof Worker === "function" &&
    typeof WebAssembly === "object" &&
    typeof indexedDB !== "undefined" &&
    typeof caches !== "undefined" &&
    typeof globalThis.crypto?.subtle?.digest === "function";
  if (!runtimeAvailable) return { runtimeAvailable: false, reason: "runtime-unavailable" };

  const storage = await navigatorObject.storage?.estimate?.();
  const availableStorageBytes = Number.isFinite(storage?.quota) && Number.isFinite(storage?.usage)
    ? Math.max(0, storage.quota - storage.usage)
    : null;
  const nativeAndroid = Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";

  if (plugin && typeof plugin.getResourceSnapshot === "function") {
    try {
      const native = await plugin.getResourceSnapshot();
      if (isValidBytes(native?.totalMemoryBytes) &&
          isValidBytes(native?.availableMemoryBytes) &&
          isValidBytes(native?.appPssBytes) &&
          isValidBytes(native?.availableStorageBytes)) {
        return {
          runtimeAvailable: true,
          memorySource: "native-system",
          totalMemoryBytes: native.totalMemoryBytes,
          availableMemoryBytes: native.availableMemoryBytes,
          availableStorageBytes: Math.min(native.availableStorageBytes, availableStorageBytes ?? Infinity),
          appPssBytes: native.appPssBytes,
          lowMemory: native.lowMemory === true,
          lowMemoryThresholdBytes: native.lowMemoryThresholdBytes ?? null,
          modelBytes: VISUAL_SEARCH_MODEL.sizeBytes
        };
      }
    } catch (error) {
      console.warn("La mesure native des ressources visuelles est indisponible.", error);
      if (nativeAndroid) {
        return { runtimeAvailable: false, reason: "native-measurement-unavailable" };
      }
    }
  }

  if (nativeAndroid) {
    return { runtimeAvailable: false, reason: "native-measurement-unavailable" };
  }

  const memoryUsageBytes = await browserMemorySnapshot();
  const totalMemoryBytes = Number.isFinite(navigatorObject.deviceMemory)
    ? navigatorObject.deviceMemory * 1024 ** 3
    : null;
  if (!isValidBytes(memoryUsageBytes) || !isValidBytes(totalMemoryBytes) ||
      !isValidBytes(availableStorageBytes)) {
    return {
      runtimeAvailable: false,
      reason: "memory-measurement-unavailable",
      totalMemoryBytes,
      availableStorageBytes
    };
  }
  return {
    runtimeAvailable: true,
    memorySource: "user-agent",
    totalMemoryBytes,
    availableMemoryBytes: Math.max(0, totalMemoryBytes - memoryUsageBytes),
    availableStorageBytes,
    appPssBytes: null,
    memoryUsageBytes,
    lowMemory: false,
    modelBytes: VISUAL_SEARCH_MODEL.sizeBytes
  };
}

export async function getVisualSearchMemorySnapshot() {
  const snapshot = await collectVisualSearchDeviceSnapshot();
  if (!snapshot.runtimeAvailable) {
    throw new Error(snapshot.reason || "Mesure mémoire indisponible.");
  }
  return snapshot;
}
