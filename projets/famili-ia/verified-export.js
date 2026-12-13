export function encodeBinaryFile(bytes) {
  if (!(bytes instanceof Uint8Array)) throw new TypeError("Le contenu binaire doit être un tableau d'octets.");

  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

export async function writeVerifiedExport({ filesystem, path, directory, encoding, data, expectedSize }) {
  if (typeof data !== "string") throw new TypeError("Le contenu de l'export doit être une chaîne.");
  if (!Number.isSafeInteger(expectedSize) || expectedSize <= 0) {
    throw new RangeError("La taille attendue de l'export doit être un entier positif.");
  }

  const options = { path, directory, data };
  if (encoding) options.encoding = encoding;

  const { uri } = await filesystem.writeFile(options);
  if (typeof uri !== "string" || !uri.startsWith("file://")) {
    throw new Error("Le système de fichiers n'a pas renvoyé d'URI de fichier locale.");
  }

  const file = { path, directory };
  const stat = await filesystem.stat(file);
  if (stat.size !== expectedSize) {
    throw new Error(`Taille de l'export incohérente : ${stat.size} octets au lieu de ${expectedSize}.`);
  }

  const readOptions = { ...file };
  if (encoding) readOptions.encoding = encoding;
  const stored = await filesystem.readFile(readOptions);
  if (stored.data !== data) throw new Error("Le contenu écrit n'a pas pu être relu intégralement.");

  return { uri, size: stat.size };
}
