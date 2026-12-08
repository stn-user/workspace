import { Capacitor, registerPlugin } from "@capacitor/core";
import { createFaceVault, FaceVaultError } from "./face-vault.js";

const nativeFaceVault = registerPlugin("FaceVault");
const envelopeVersion = 1;

function bytesToBase64(bytes) {
  if (!(bytes instanceof Uint8Array)) {
    throw new FaceVaultError("invalid-input", "Le contenu à protéger doit être une séquence d'octets.");
  }
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return btoa(binary);
}

function base64ToBytes(value) {
  if (typeof value !== "string") throw new FaceVaultError("corrupted", "Le fournisseur a retourné un contenu invalide.");
  let binary;
  try {
    binary = atob(value);
  } catch {
    throw new FaceVaultError("corrupted", "Le fournisseur a retourné un contenu invalide.");
  }
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

function providerError(error, fallbackCode) {
  if (error instanceof FaceVaultError) return error;
  switch (error?.code) {
    case "KEY_UNAVAILABLE":
      return new FaceVaultError("key-unavailable", "La clé du coffre est indisponible ; un nouvel enrôlement sera nécessaire.");
    case "INTEGRITY_FAILURE":
    case "INVALID_ENVELOPE":
      return new FaceVaultError("corrupted", "Une entrée du coffre est altérée ou illisible.");
    case "OPEN_FAILED":
      return new FaceVaultError("open-failed", "Le fournisseur n'a pas pu déchiffrer une entrée du coffre.");
    case "STORAGE_READ_FAILED":
    case "STORAGE_WRITE_FAILED":
      return new FaceVaultError("storage-failed", "Impossible d'accéder au stockage local du coffre.");
    case "INVALID_INPUT":
      return new FaceVaultError("invalid-input", "Le fournisseur du coffre a refusé une entrée invalide.");
    default:
      return new FaceVaultError(fallbackCode, "Le fournisseur natif du coffre a échoué.");
  }
}

export function createAndroidFaceVault({
  plugin = nativeFaceVault,
  platform = Capacitor.getPlatform()
} = {}) {
  if (platform !== "android") {
    throw new FaceVaultError("unsupported-platform", "Le coffre persistant est disponible uniquement sur Android.");
  }

  const adapter = {
    async load() {
      try {
        const result = await plugin.loadSnapshot();
        if (result?.snapshot == null) return null;
        if (typeof result.snapshot !== "string") {
          throw new FaceVaultError("corrupted", "L'instantané du coffre est invalide.");
        }
        try {
          return JSON.parse(result.snapshot);
        } catch {
          throw new FaceVaultError("corrupted", "L'instantané du coffre est illisible.");
        }
      } catch (error) {
        throw providerError(error, "storage-failed");
      }
    },
    async save(snapshot) {
      try {
        await plugin.saveSnapshot({ snapshot: JSON.stringify(snapshot) });
      } catch (error) {
        throw providerError(error, "storage-failed");
      }
    }
  };

  const sealer = {
    async seal(bytes, context) {
      try {
        const sealed = await plugin.seal({ plaintext: bytesToBase64(bytes), context });
        if (sealed?.version !== envelopeVersion || typeof sealed.iv !== "string"
          || typeof sealed.ciphertext !== "string") {
          throw new FaceVaultError("seal-failed", "Le fournisseur a retourné une enveloppe invalide.");
        }
        return sealed;
      } catch (error) {
        throw providerError(error, "seal-failed");
      }
    },
    async open(sealed, context) {
      try {
        const result = await plugin.open({ sealed, context });
        return base64ToBytes(result?.plaintext);
      } catch (error) {
        throw providerError(error, "corrupted");
      }
    }
  };

  return createFaceVault({ adapter, sealer });
}
