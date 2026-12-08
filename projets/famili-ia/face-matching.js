function normalizeEmbedding(value, label) {
  if (!Array.isArray(value) && !(value instanceof Float32Array) && !(value instanceof Float64Array)) {
    throw new TypeError(`${label} doit être un vecteur numérique.`);
  }
  if (value.length === 0 || !Array.from(value).every(Number.isFinite)) {
    throw new TypeError(`${label} doit contenir des valeurs finies.`);
  }
  const embedding = Array.from(value);
  const norm = Math.sqrt(embedding.reduce((sum, component) => sum + component * component, 0));
  if (!Number.isFinite(norm) || norm === 0) {
    throw new TypeError(`${label} ne peut pas être un vecteur nul.`);
  }
  return { embedding, norm };
}

function cosineSimilarity(left, right) {
  if (left.embedding.length !== right.embedding.length) {
    throw new TypeError("Les vecteurs comparés doivent avoir la même dimension.");
  }
  const dotProduct = left.embedding.reduce((sum, component, index) =>
    sum + component * right.embedding[index], 0);
  const similarity = dotProduct / (left.norm * right.norm);
  if (!Number.isFinite(similarity)) {
    throw new TypeError("La similarité calculée n'est pas finie.");
  }
  return Math.max(-1, Math.min(1, similarity));
}

export function validateFaceMatchThresholds(thresholds) {
  if (!thresholds || typeof thresholds !== "object") {
    throw new TypeError("Les seuils de rapprochement doivent être fournis explicitement.");
  }
  const { minimumSimilarity, minimumMargin } = thresholds;
  if (!Number.isFinite(minimumSimilarity) || minimumSimilarity < -1 || minimumSimilarity > 1) {
    throw new TypeError("Le seuil de similarité doit être compris entre -1 et 1.");
  }
  if (!Number.isFinite(minimumMargin) || minimumMargin < 0 || minimumMargin > 2) {
    throw new TypeError("La marge minimale doit être comprise entre 0 et 2.");
  }
}

export function rankFaceProfiles(queryEmbedding, profiles) {
  if (!Array.isArray(profiles)) {
    throw new TypeError("Les profils enrôlés doivent être une liste.");
  }

  const query = normalizeEmbedding(queryEmbedding, "Le vecteur analysé");
  if (profiles.length === 0) return [];

  const seenProfileIds = new Set();
  return profiles.map((profile, profileIndex) => {
    if (!profile || typeof profile !== "object" || typeof profile.id !== "string" || !profile.id.trim()) {
      throw new TypeError(`Le profil enrôlé ${profileIndex + 1} doit avoir un identifiant.`);
    }
    if (seenProfileIds.has(profile.id)) {
      throw new TypeError(`Identifiant de profil enrôlé en double : ${profile.id}.`);
    }
    seenProfileIds.add(profile.id);
    if (!Array.isArray(profile.embeddings) || profile.embeddings.length === 0) {
      throw new TypeError(`Le profil ${profile.id} doit avoir au moins un vecteur de référence.`);
    }

    const similarity = profile.embeddings.reduce((best, embedding, embeddingIndex) =>
      Math.max(best, cosineSimilarity(query, normalizeEmbedding(embedding, `Le vecteur ${embeddingIndex + 1} du profil ${profile.id}`))),
    -Infinity);
    return { profileId: profile.id, similarity };
  }).sort((left, right) => right.similarity - left.similarity || left.profileId.localeCompare(right.profileId));
}

export function suggestProfileMatch(queryEmbedding, profiles, thresholds) {
  validateFaceMatchThresholds(thresholds);
  const rankedProfiles = rankFaceProfiles(queryEmbedding, profiles);
  const candidates = rankedProfiles.slice(0, 3).map(({ profileId, similarity }) => ({
    profileId,
    score: similarity
  }));
  if (rankedProfiles.length === 0) {
    return { status: "unknown", reason: "no-enrolled-profiles", score: null, candidates };
  }

  const best = rankedProfiles[0];
  if (best.similarity < thresholds.minimumSimilarity) {
    return { status: "unknown", reason: "below-threshold", score: best.similarity, candidates };
  }

  const runnerUp = rankedProfiles[1];
  if (runnerUp && (best.similarity === runnerUp.similarity
    || best.similarity - runnerUp.similarity < thresholds.minimumMargin)) {
    return {
      status: "unknown",
      reason: "ambiguous",
      score: best.similarity,
      candidates,
      candidateProfileIds: rankedProfiles
        .filter(profile => profile.similarity >= thresholds.minimumSimilarity
          && (best.similarity - profile.similarity < thresholds.minimumMargin
            || profile.similarity === best.similarity))
        .map(profile => profile.profileId)
    };
  }

  return {
    status: "candidate",
    profileId: best.profileId,
    score: best.similarity,
    candidates
  };
}
