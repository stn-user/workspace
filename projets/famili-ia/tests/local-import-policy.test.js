import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  getLocalImportSizeLimit, isSupportedLocalImport, LOCAL_IMPORT_ACCEPT, LOCAL_IMPORT_EXTENSIONS
} from "../local-import-policy.js";
import { MAX_PHOTO_FILE_SIZE } from "../photo-exif.js";

test("formats acceptés et limites sont cohérents avec les sélecteurs d'import", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  for (const id of ["import-input", "folder-input", "local-files-input"]) {
    const input = new RegExp(`<input[^>]*id="${id}"[^>]*accept="([^"]+)"`).exec(html);
    assert.ok(input, `${id} must declare its accepted formats`);
    assert.equal(input[1], LOCAL_IMPORT_ACCEPT);
  }

  assert.deepEqual(LOCAL_IMPORT_EXTENSIONS, [
    "txt", "md", "pdf", "jpg", "jpeg", "png", "docx", "xlsx", "xls"
  ]);
  for (const extension of LOCAL_IMPORT_EXTENSIONS) {
    assert.equal(isSupportedLocalImport(`fichier.${extension.toUpperCase()}`), true);
    assert.ok(getLocalImportSizeLimit(`fichier.${extension}`) > 0);
  }
  assert.equal(getLocalImportSizeLimit("photo.jpg"), MAX_PHOTO_FILE_SIZE);
  assert.equal(getLocalImportSizeLimit("document.pdf"), 10 * 1024 * 1024);
  assert.equal(getLocalImportSizeLimit("document.docx"), 1024 * 1024);
  assert.equal(isSupportedLocalImport("ancien.doc"), false);
  assert.equal(isSupportedLocalImport("photo.heic"), false);
  assert.equal(isSupportedLocalImport("photo.webp"), false);
  assert.equal(getLocalImportSizeLimit("fichier.sans-extension"), null);
});
