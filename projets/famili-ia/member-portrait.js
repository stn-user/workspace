import { decodeImage, encodeCanvas, toDataUrl } from "./photo-thumbnails.js";

/**
 * Portrait facultatif d'un membre de Famille : copie JPEG carrée, réduite et locale, destinée uniquement
 * à reconnaître visuellement la personne dans l'interface.
 *
 * Ce n'est ni une référence faciale ni un consentement à une analyse faciale : aucun module de
 * reconnaissance (`face-*.js`) ne lit ce champ, et l'autorisation faciale d'un profil reste distincte.
 */
export const MEMBER_PORTRAIT_SCHEMA_VERSION = 1;
export const MEMBER_PORTRAIT_MAX_DIMENSION = 320;
export const MEMBER_PORTRAIT_MAX_BYTES = 48 * 1024;
const MAX_SOURCE_BYTES = 10 * 1024 * 1024;
const DATA_URL_PREFIX = "data:image/jpeg;base64,";

function invalid(message = "Le portrait enregistré est invalide.") {
  return new TypeError(message);
}

/** Retourne une copie propre du portrait (champs connus seulement) ou lève une erreur. */
export function validateMemberPortrait(portrait) {
  if (!portrait || portrait.schemaVersion !== MEMBER_PORTRAIT_SCHEMA_VERSION || portrait.mimeType !== "image/jpeg"
    || !Number.isInteger(portrait.width) || portrait.width < 1 || portrait.width > MEMBER_PORTRAIT_MAX_DIMENSION
    || !Number.isInteger(portrait.height) || portrait.height < 1 || portrait.height > MEMBER_PORTRAIT_MAX_DIMENSION
    || !Number.isInteger(portrait.byteLength) || portrait.byteLength < 4 || portrait.byteLength > MEMBER_PORTRAIT_MAX_BYTES
    || typeof portrait.dataUrl !== "string"
    || portrait.dataUrl.length > Math.ceil(MEMBER_PORTRAIT_MAX_BYTES / 3) * 4 + DATA_URL_PREFIX.length
    || !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(portrait.dataUrl)) {
    throw invalid();
  }
  let bytes;
  try {
    bytes = atob(portrait.dataUrl.slice(DATA_URL_PREFIX.length));
  } catch {
    throw invalid();
  }
  if (bytes.length !== portrait.byteLength || !bytes.startsWith("\xff\xd8") || !bytes.endsWith("\xff\xd9")) {
    throw invalid("Le contenu du portrait est invalide.");
  }
  return {
    schemaVersion: portrait.schemaVersion, mimeType: portrait.mimeType,
    width: portrait.width, height: portrait.height, byteLength: portrait.byteLength,
    dataUrl: portrait.dataUrl
  };
}

/** `null` ou `undefined` signifie « aucun portrait » ; toute autre valeur doit être valide. */
export function normalizeOptionalMemberPortrait(portrait) {
  return portrait === undefined || portrait === null ? null : validateMemberPortrait(portrait);
}

/** Adresse de données affichable, ou `null` si le portrait est absent ou illisible (l'initiale prend alors le relais). */
export function getMemberPortraitDataUrl(member) {
  try {
    return normalizeOptionalMemberPortrait(member?.portrait)?.dataUrl ?? null;
  } catch {
    return null;
  }
}

export async function prepareMemberPortrait(file) {
  if (!file || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new TypeError("Choisissez une photo JPEG, PNG ou WebP.");
  }
  if (file.size < 1 || file.size > MAX_SOURCE_BYTES) {
    throw new RangeError("Choisissez une photo non vide de 10 Mio maximum.");
  }
  let decoded;
  try {
    decoded = await decodeImage(file);
  } catch (cause) {
    throw new Error("Cette photo est illisible. Choisissez un autre fichier.", { cause });
  }
  const canvas = document.createElement("canvas");
  try {
    if (!Number.isInteger(decoded.width) || !Number.isInteger(decoded.height)
      || decoded.width < 1 || decoded.height < 1 || decoded.width * decoded.height > 40_000_000) {
      throw new RangeError("Choisissez une image de dimensions valides, de 40 mégapixels maximum.");
    }
    const side = Math.min(decoded.width, decoded.height);
    const sourceX = Math.floor((decoded.width - side) / 2);
    const sourceY = Math.floor((decoded.height - side) / 2);
    for (const size of [MEMBER_PORTRAIT_MAX_DIMENSION, 256, 192]) {
      const outputSize = Math.max(1, Math.min(size, side));
      canvas.width = outputSize;
      canvas.height = outputSize;
      const context = canvas.getContext("2d", { alpha: false });
      if (!context) throw new Error("Le rendu local de la photo est indisponible.");
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, outputSize, outputSize);
      context.drawImage(decoded.image, sourceX, sourceY, side, side, 0, 0, outputSize, outputSize);
      for (const quality of [0.85, 0.7, 0.55]) {
        const blob = await encodeCanvas(canvas, "image/jpeg", quality);
        if (blob.type !== "image/jpeg" || blob.size > MEMBER_PORTRAIT_MAX_BYTES) continue;
        return validateMemberPortrait({
          schemaVersion: MEMBER_PORTRAIT_SCHEMA_VERSION, mimeType: blob.type,
          width: outputSize, height: outputSize, byteLength: blob.size, dataUrl: await toDataUrl(blob)
        });
      }
    }
    throw new RangeError("Impossible de préparer un portrait de 48 Kio maximum.");
  } finally {
    decoded.release();
    canvas.width = 0;
    canvas.height = 0;
  }
}
