import { createHmac } from "node:crypto";

export const TEST_KEY = "SYNTHETIC-TEST-KEY-NOT-A-REAL-KEY";

/**
 * Fournisseur de scellement de TEST : brouillage XOR + étiquette HMAC liée au contexte.
 * Ce n'est PAS un chiffrement approuvé ; il sert uniquement à exercer le contrat du coffre.
 */
export function createInsecureTestSealer(key = TEST_KEY) {
  const keyBytes = Buffer.from(key);
  const tag = (context, payload) => createHmac("sha256", keyBytes).update(`${context}|${payload}`).digest("hex");
  return {
    async seal(bytes, context) {
      const scrambled = Buffer.from(bytes.map((byte, index) => byte ^ keyBytes[index % keyBytes.length]));
      const payload = scrambled.toString("base64");
      return { payload, tag: tag(context, payload) };
    },
    async open(sealed, context) {
      if (!sealed || sealed.tag !== tag(context, sealed.payload)) throw new Error("integrity");
      const scrambled = Buffer.from(sealed.payload, "base64");
      return new Uint8Array(scrambled.map((byte, index) => byte ^ keyBytes[index % keyBytes.length]));
    }
  };
}

/** Adaptateur mémoire à écriture atomique, avec injection de pannes. */
export function createMemoryVaultAdapter(initial = null) {
  let stored = initial === null ? null : structuredClone(initial);
  const adapter = {
    failNextSave: false,
    saves: 0,
    async load() {
      return stored === null ? null : structuredClone(stored);
    },
    async save(snapshot) {
      if (adapter.failNextSave) {
        adapter.failNextSave = false;
        throw new Error("simulated storage failure");
      }
      adapter.saves += 1;
      stored = structuredClone(snapshot);
    },
    raw: () => stored,
    tamper(mutate) {
      mutate(stored);
    }
  };
  return adapter;
}
