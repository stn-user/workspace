export const FACE_CONSENT_RECEIPT_STORAGE_KEY = "famili-ia-face-consent-receipts";
export const FACE_CONSENT_RECEIPT_TTL_MS = 90 * 24 * 60 * 60 * 1000;
export const FACE_CONSENT_SCOPE = "local-facial-indexing";

export class FaceConsentReceiptError extends Error {
  constructor(message) {
    super(message);
    this.name = "FaceConsentReceiptError";
    this.code = "receipt-storage-failed";
  }
}

let expiryTimer = null;

function readReceipts(storage) {
  let stored;
  try {
    stored = storage.getItem(FACE_CONSENT_RECEIPT_STORAGE_KEY);
  } catch {
    throw new FaceConsentReceiptError("Impossible de lire les reçus de consentement locaux.");
  }
  if (stored === null) return [];

  let receipts;
  try {
    receipts = JSON.parse(stored);
  } catch {
    throw new FaceConsentReceiptError("Le registre local des reçus est illisible.");
  }
  if (!Array.isArray(receipts) || receipts.some(receipt => {
    if (!receipt || typeof receipt.noticeVersion !== "string"
      || receipt.scope !== FACE_CONSENT_SCOPE
      || !["accepted", "refused"].includes(receipt.decision)
      || Object.keys(receipt).sort().join(",") !== "decision,expiresAt,noticeVersion,scope,timestamp") {
      return true;
    }
    const timestamp = Date.parse(receipt.timestamp);
    const expiresAt = Date.parse(receipt.expiresAt);
    return !Number.isFinite(timestamp)
      || !Number.isFinite(expiresAt)
      || expiresAt <= timestamp
      || expiresAt - timestamp > FACE_CONSENT_RECEIPT_TTL_MS;
  })) {
    throw new FaceConsentReceiptError("Le registre local des reçus a un format invalide.");
  }
  return receipts;
}

function writeReceipts(storage, receipts) {
  try {
    if (receipts.length) {
      storage.setItem(FACE_CONSENT_RECEIPT_STORAGE_KEY, JSON.stringify(receipts));
    } else {
      storage.removeItem(FACE_CONSENT_RECEIPT_STORAGE_KEY);
    }
  } catch {
    throw new FaceConsentReceiptError("Impossible d'enregistrer le reçu de consentement local.");
  }
}

function scheduleExpiry(receipts, storage, now) {
  if (expiryTimer !== null) clearTimeout(expiryTimer);
  expiryTimer = null;
  if (!receipts.length) return;
  const nextExpiry = receipts.reduce(
    (earliest, receipt) => Math.min(earliest, Date.parse(receipt.expiresAt)),
    Infinity
  );
  const delay = Math.min(Math.max(0, nextExpiry - now()), 0x7fffffff);
  expiryTimer = setTimeout(() => {
    expiryTimer = null;
    try {
      pruneExpiredFaceConsentReceipts({ storage, now });
    } catch (error) {
      console.error("Impossible de supprimer un reçu de consentement facial expiré.", error);
    }
  }, delay);
  expiryTimer.unref?.();
}

export function pruneExpiredFaceConsentReceipts({
  storage = globalThis.localStorage,
  now = () => Date.now()
} = {}) {
  const currentTime = now();
  if (!Number.isSafeInteger(currentTime) || !Number.isFinite(new Date(currentTime).getTime())) {
    throw new FaceConsentReceiptError("L'horodatage de nettoyage des reçus est invalide.");
  }
  const receipts = readReceipts(storage);
  const valid = receipts.filter(receipt => Date.parse(receipt.expiresAt) > currentTime);
  if (valid.length !== receipts.length) writeReceipts(storage, valid);
  scheduleExpiry(valid, storage, now);
  return valid.map(receipt => ({ ...receipt }));
}

export function recordFaceConsentReceipt({
  decision,
  noticeVersion,
  storage = globalThis.localStorage,
  now = () => Date.now()
} = {}) {
  if (!["accepted", "refused"].includes(decision) || typeof noticeVersion !== "string") {
    throw new TypeError("La décision et la version de notice du reçu sont requises.");
  }
  const currentTime = now();
  const expiresAt = currentTime + FACE_CONSENT_RECEIPT_TTL_MS;
  if (!Number.isSafeInteger(currentTime)
    || !Number.isFinite(new Date(currentTime).getTime())
    || !Number.isFinite(new Date(expiresAt).getTime())) {
    throw new FaceConsentReceiptError("L'horodatage du reçu est invalide.");
  }
  const receipts = pruneExpiredFaceConsentReceipts({ storage, now });
  const receipt = {
    noticeVersion,
    timestamp: new Date(currentTime).toISOString(),
    scope: FACE_CONSENT_SCOPE,
    decision,
    expiresAt: new Date(expiresAt).toISOString()
  };
  const updated = [...receipts, receipt];
  writeReceipts(storage, updated);
  scheduleExpiry(updated, storage, now);
  return receipt;
}
