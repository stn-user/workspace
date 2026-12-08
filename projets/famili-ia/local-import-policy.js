import { MAX_PHOTO_FILE_SIZE } from "./photo-exif.js";

const extensionLimits = Object.freeze({
  txt: 1024 * 1024,
  md: 1024 * 1024,
  pdf: 10 * 1024 * 1024,
  jpg: MAX_PHOTO_FILE_SIZE,
  jpeg: MAX_PHOTO_FILE_SIZE,
  png: MAX_PHOTO_FILE_SIZE,
  docx: 1024 * 1024,
  xlsx: 1024 * 1024,
  xls: 1024 * 1024
});

export const LOCAL_IMPORT_EXTENSIONS = Object.freeze(Object.keys(extensionLimits));
export const LOCAL_IMPORT_ACCEPT = LOCAL_IMPORT_EXTENSIONS.map(extension => `.${extension}`).join(",");

export function getLocalImportExtension(filename) {
  if (typeof filename !== "string") return "";
  const dot = filename.lastIndexOf(".");
  return dot < 0 ? "" : filename.slice(dot + 1).toLowerCase();
}

export function isSupportedLocalImport(filename) {
  return Object.hasOwn(extensionLimits, getLocalImportExtension(filename));
}

export function getLocalImportSizeLimit(filename) {
  return extensionLimits[getLocalImportExtension(filename)] ?? null;
}
