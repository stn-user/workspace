import { getAll, put, remove } from "./db.js";
import { getInventoryAccountRef, getInventorySource } from "./data-inventory.js";
import { getPhotoThumbnailDataUrl } from "./photo-thumbnails.js";
import { rankVisualEmbeddings, VISUAL_SEARCH_MODEL } from "./visual-search-policy.js";

const RECORD_PREFIX = "siglip2:";

function photoIdentity(photo) {
  const sourceId = getInventorySource(photo);
  if (sourceId === "demo" || typeof photo.id !== "string" || !photo.id.trim()) return null;
  const accountRef = getInventoryAccountRef(photo);
  return { sourceId, accountRef, itemId: photo.id };
}

function recordId(identity) {
  return `${RECORD_PREFIX}${encodeURIComponent(JSON.stringify([
    identity.sourceId,
    identity.accountRef,
    identity.itemId
  ]))}`;
}

export async function removePhotoEmbedding(photo) {
  const identity = photoIdentity(photo);
  if (!identity) return false;
  await remove("visual_embeddings", recordId(identity));
  return true;
}

function dataUrlToBlob(dataUrl) {
  const match = /^data:(image\/(?:webp|jpeg));base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl);
  if (!match) throw new TypeError("Vignette locale invalide.");
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return new Blob([bytes], { type: match[1] });
}

export async function getCachedPhotoImage(photo) {
  const dataUrl = getPhotoThumbnailDataUrl(photo?.photoThumbnail);
  if (!dataUrl) return null;
  const blob = dataUrlToBlob(dataUrl);
  const digest = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
  const thumbnailHash = `sha256:${Array.from(new Uint8Array(digest), byte =>
    byte.toString(16).padStart(2, "0")).join("")}`;
  return { blob, thumbnailHash };
}

export async function getPhotoEmbeddingRecords() {
  return (await getAll("visual_embeddings")).filter(record =>
    typeof record?.id === "string" &&
    record.id.startsWith(RECORD_PREFIX) &&
    record.modelVersion === `${VISUAL_SEARCH_MODEL.id}@${VISUAL_SEARCH_MODEL.revision}` &&
    typeof record.thumbnailHash === "string" &&
    (Array.isArray(record.vector) || record.vector instanceof Float32Array)
  );
}

export async function indexCachedPhotoThumbnails(photos, {
  embedImage,
  signal,
  onProgress = () => {}
} = {}) {
  if (!Array.isArray(photos) || typeof embedImage !== "function") {
    throw new TypeError("Indexation visuelle locale invalide.");
  }
  const current = new Map();
  for (const photo of photos) {
    const identity = photoIdentity(photo);
    if (!identity || !getPhotoThumbnailDataUrl(photo.photoThumbnail)) continue;
    current.set(recordId(identity), { photo, identity });
  }

  const records = (await getAll("visual_embeddings")).filter(record =>
    typeof record?.id === "string" && record.id.startsWith(RECORD_PREFIX)
  );
  const byId = new Map(records.map(record => [record.id, record]));
  for (const record of records) {
    if (!current.has(record.id)) await remove("visual_embeddings", record.id);
  }

  let processed = 0;
  let indexed = 0;
  for (const [id, { photo, identity }] of current) {
    if (signal?.aborted) throw new DOMException("Indexation annulée.", "AbortError");
    const image = await getCachedPhotoImage(photo);
    if (!image) continue;
    if (signal?.aborted) throw new DOMException("Indexation annulée.", "AbortError");
    const existing = byId.get(id);
    if (existing?.thumbnailHash === image.thumbnailHash &&
        existing.modelVersion === `${VISUAL_SEARCH_MODEL.id}@${VISUAL_SEARCH_MODEL.revision}`) {
      processed += 1;
      onProgress({ processed, total: current.size, indexed, reused: true });
      continue;
    }

    const { vector } = await embedImage(image.blob);
    if (signal?.aborted) throw new DOMException("Indexation annulée.", "AbortError");
    if ((!Array.isArray(vector) && !(vector instanceof Float32Array)) || vector.length === 0 ||
        !Array.from(vector).every(Number.isFinite)) {
      throw new TypeError(`Embedding image invalide pour ${identity.itemId}.`);
    }
    await put("visual_embeddings", {
      id,
      photoRef: identity,
      thumbnailHash: image.thumbnailHash,
      modelVersion: `${VISUAL_SEARCH_MODEL.id}@${VISUAL_SEARCH_MODEL.revision}`,
      vector: Array.from(vector),
      indexedAt: new Date().toISOString()
    });
    processed += 1;
    indexed += 1;
    onProgress({ processed, total: current.size, indexed, reused: false });
  }
  return { processed, indexed, total: current.size };
}

export async function rankCachedPhotoThumbnails(queryVector, photos) {
  const photoById = new Map();
  for (const photo of photos) {
    const identity = photoIdentity(photo);
    if (identity) photoById.set(recordId(identity), photo);
  }
  const records = await getPhotoEmbeddingRecords();
  const candidates = [];
  for (const record of records) {
    const photo = photoById.get(record.id);
    if (!photo) continue;
    const image = await getCachedPhotoImage(photo);
    if (!image || image.thumbnailHash !== record.thumbnailHash) continue;
    candidates.push({ photo, vector: record.vector });
  }
  return rankVisualEmbeddings(queryVector, candidates);
}
