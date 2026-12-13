import assert from "node:assert/strict";
import test from "node:test";
import { encodeBinaryFile, writeVerifiedExport } from "../verified-export.js";

function fakeFilesystem({ uri = "file:///cache/export.json", size, storedData } = {}) {
  const calls = [];
  return {
    calls,
    async writeFile(options) {
      calls.push(["writeFile", options]);
      return { uri };
    },
    async stat(options) {
      calls.push(["stat", options]);
      return { size };
    },
    async readFile(options) {
      calls.push(["readFile", options]);
      return { data: storedData };
    }
  };
}

test("binary export encoding preserves arbitrary bytes", () => {
  const bytes = new Uint8Array([0, 37, 80, 68, 70, 255]);
  assert.equal(encodeBinaryFile(bytes), "ACVQREb/");
});

test("native export write is verified by URI, byte size and read-back before success", async () => {
  const data = '{"souvenir":"jardin"}';
  const filesystem = fakeFilesystem({ size: new TextEncoder().encode(data).length, storedData: data });

  const result = await writeVerifiedExport({
    filesystem,
    path: "famili-ia-data.json",
    directory: "CACHE",
    encoding: "utf8",
    data,
    expectedSize: new TextEncoder().encode(data).length
  });

  assert.deepEqual(result, { uri: "file:///cache/export.json", size: new TextEncoder().encode(data).length });
  assert.deepEqual(filesystem.calls.map(([name]) => name), ["writeFile", "stat", "readFile"]);
  assert.equal(filesystem.calls[0][1].encoding, "utf8");
});

test("native export refuses to report success when the file is absent or has the wrong size", async () => {
  const data = '{"x":1}';
  const missingUri = fakeFilesystem({ uri: "", size: data.length, storedData: data });
  await assert.rejects(writeVerifiedExport({
    filesystem: missingUri, path: "export.json", directory: "CACHE", data, expectedSize: data.length
  }), /URI de fichier locale/);
  assert.deepEqual(missingUri.calls.map(([name]) => name), ["writeFile"]);

  const wrongSize = fakeFilesystem({ size: data.length - 1, storedData: data });
  await assert.rejects(writeVerifiedExport({
    filesystem: wrongSize, path: "export.json", directory: "CACHE", data, expectedSize: data.length
  }), /Taille de l'export incohérente/);
  assert.deepEqual(wrongSize.calls.map(([name]) => name), ["writeFile", "stat"]);
});

test("native export refuses to report success when read-back differs", async () => {
  const data = '{"x":1}';
  const filesystem = fakeFilesystem({ size: data.length, storedData: '{"x":2}' });

  await assert.rejects(writeVerifiedExport({
    filesystem, path: "export.json", directory: "CACHE", data, expectedSize: data.length
  }), /n'a pas pu être relu intégralement/);
});
