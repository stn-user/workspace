import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, rmSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// FACE-007 : le build standard ne doit contenir ni poids ONNX ni worker d'analyse faciale.
const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const out = join(root, "dist-face-isolation");
const vite = join(root, "node_modules", "vite", "bin", "vite.js");

function listFiles(directory) {
  return readdirSync(directory).flatMap(name => {
    const path = join(directory, name);
    return statSync(path).isDirectory() ? listFiles(path) : [path];
  });
}

rmSync(out, { recursive: true, force: true });
try {
  execFileSync(process.execPath, [vite, "build", "--outDir", out, "--emptyOutDir"], {
    cwd: root,
    stdio: "ignore",
    env: { ...process.env, VITE_FACE_MEMORY: "", VITE_FACE_MODEL_BASE_URL: "" }
  });
  if (!existsSync(out)) throw new Error("Le build standard n'a produit aucun répertoire.");
  const offenders = listFiles(out).filter(file => /\.onnx$/i.test(file) || /face-onnx/i.test(file));
  if (offenders.length) {
    console.error(`Le build standard contient des éléments faciaux :\n${offenders.join("\n")}`);
    process.exitCode = 1;
  } else {
    console.log("Build standard : aucun poids ONNX ni worker d'analyse faciale.");
  }
} finally {
  rmSync(out, { recursive: true, force: true });
}
