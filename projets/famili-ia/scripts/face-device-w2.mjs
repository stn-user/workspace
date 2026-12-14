import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { adb, connect, PACKAGE, sample, sleep } from "./face-device-lib.mjs";

// W2 : validation du coffre natif sur appareil (données synthétiques uniquement).
const evidenceDir = process.env.FACE_EVIDENCE_DIR ?? join(process.cwd(), "tmp-face-evidence");
mkdirSync(evidenceDir, { recursive: true });
const results = [];
const record = (name, ok, detail = "") => {
  results.push({ name, ok, detail });
  console.log(`${ok ? "OK " : "KO "} ${name}${detail ? ` — ${detail}` : ""}`);
};
const runAs = command => adb("shell", "run-as", PACKAGE, "sh", "-c", `"${command}"`);

const vaultCall = (cdp, method, params) => cdp.evaluate(`
  (async () => {
    try {
      const value = await Capacitor.Plugins.FaceVault.${method}(${JSON.stringify(params ?? {})});
      return { ok: true, value };
    } catch (error) {
      return { ok: false, code: error?.code ?? null, message: String(error?.message ?? error) };
    }
  })()
`);

let cdp = await connect();
await sleep(3000);
runAs("rm -f no_backup/face-vault.snapshot");

const initial = await vaultCall(cdp, "loadSnapshot");
record("snapshot absent au départ", initial.ok && initial.value?.snapshot == null);

const plaintext = Buffer.from(JSON.stringify({ engine: "synthetic", values: [0.25, -0.5, 0.125] })).toString("base64");
const sealed = await vaultCall(cdp, "seal", { plaintext, context: "w2/profile-1/reference-1" });
record("seal retourne une enveloppe v1 chiffrée", sealed.ok && sealed.value.version === 1 && typeof sealed.value.iv === "string"
  && typeof sealed.value.ciphertext === "string" && sealed.value.ciphertext !== plaintext);
const sealedAgain = await vaultCall(cdp, "seal", { plaintext, context: "w2/profile-1/reference-1" });
record("nonce différent à chaque scellement", sealedAgain.ok && sealedAgain.value.iv !== sealed.value.iv);

const opened = await vaultCall(cdp, "open", { sealed: sealed.value, context: "w2/profile-1/reference-1" });
record("lecture de la référence : texte clair identique", opened.ok && opened.value.plaintext === plaintext);
const wrongContext = await vaultCall(cdp, "open", { sealed: sealed.value, context: "w2/profile-2/reference-1" });
record("contexte différent refusé (intégrité)", !wrongContext.ok && /INTEGRITY|OPEN/i.test(wrongContext.code ?? ""), wrongContext.code ?? "");
const tampered = { ...sealed.value, ciphertext: Buffer.from(Buffer.from(sealed.value.ciphertext, "base64").map((byte, index) => (index === 0 ? byte ^ 1 : byte))).toString("base64") };
const tamperedOpen = await vaultCall(cdp, "open", { sealed: tampered, context: "w2/profile-1/reference-1" });
record("contenu altéré refusé", !tamperedOpen.ok, tamperedOpen.code ?? "");

const snapshot = JSON.stringify({ version: 1, w2: { sealed: sealed.value } });
const saved = await vaultCall(cdp, "saveSnapshot", { snapshot });
record("écriture de l'instantané", saved.ok);
const listing = runAs("ls -l no_backup/face-vault.snapshot");
record("instantané dans no_backup", /face-vault\.snapshot/.test(listing), listing.trim().replace(/\s+/g, " "));
const onDisk = runAs("cat no_backup/face-vault.snapshot");
record("aucun texte clair du gabarit sur disque", !onDisk.includes("0.25") && !onDisk.includes(plaintext));

const beforeRestart = sample();
cdp.close();
adb("shell", "am", "force-stop", PACKAGE);
await sleep(1500);
cdp = await connect();
await sleep(3000);
const reloaded = await vaultCall(cdp, "loadSnapshot");
record("instantané relu après redémarrage du processus", reloaded.ok && reloaded.value?.snapshot === snapshot);
const reopened = await vaultCall(cdp, "open", { sealed: sealed.value, context: "w2/profile-1/reference-1" });
record("clé Keystore stable après redémarrage", reopened.ok && reopened.value.plaintext === plaintext);

const backup = adb("shell", "dumpsys", "package", PACKAGE).match(/flags=\[[^\]]*\]/)?.[0] ?? "";
record("sauvegarde automatique non applicable au coffre (no_backup)", /no_backup/.test(listing));

runAs("rm -f no_backup/face-vault.snapshot");
const purged = await vaultCall(cdp, "loadSnapshot");
record("purge : instantané supprimé et relecture vide", purged.ok && purged.value?.snapshot == null);
const afterPurge = await vaultCall(cdp, "open", { sealed: sealed.value, context: "w2/profile-1/reference-1" });
record("clé toujours disponible après purge de l'instantané", afterPurge.ok);

writeFileSync(join(evidenceDir, "w2-coffre-natif.json"), JSON.stringify({
  device: adb("shell", "getprop", "ro.product.model").trim(),
  android: adb("shell", "getprop", "ro.build.version.release").trim(),
  results,
  flagsExcerpt: backup,
  sampleBeforeRestart: beforeRestart
}, null, 2));
cdp.close();
console.log(`${results.filter(item => item.ok).length}/${results.length} vérifications réussies`);
process.exitCode = results.every(item => item.ok) ? 0 : 1;
