import { assertAnalysisResultSafe } from "./face-worker-protocol.js";

// Tant que E.4 n'est pas qualifiée (FACE-011/FACE-015), aucune association automatique n'est écrite.
// Seule une décision documentée et la preuve E.4 autorisent à changer cette constante.
export const FACE_AUTOMATIC_ASSOCIATIONS_QUALIFIED = false;
export const FACE_ASSOCIATION_ORIGIN = "face-match";
const SNAPSHOT_VERSION = 1;

export class FaceReviewError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "FaceReviewError";
    this.code = code;
  }
}

function emptySnapshot() {
  return { version: SNAPSHOT_VERSION, associations: [], reviews: [] };
}

/** Magasin volatil : rien n'est persisté, la persistance relève d'une décision ultérieure. */
export function createMemoryAssociationStore() {
  let snapshot = emptySnapshot();
  return {
    load: () => structuredClone(snapshot),
    save: next => { snapshot = structuredClone(next); }
  };
}

function nonEmptyString(value) {
  return typeof value === "string" && value.trim() !== "";
}

/**
 * Associations photo-personne issues du rapprochement facial, dans un modèle séparé des
 * annotations de l'utilisateur (`photoAnnotations`) : provenance « face-match », ni score,
 * ni vecteur, ni gabarit. `annotations.assign(documentId, profileId)` est le mécanisme manuel existant.
 */
export function createFaceMatchReview({
  store = createMemoryAssociationStore(),
  isProfileActive,
  annotations,
  qualified = () => FACE_AUTOMATIC_ASSOCIATIONS_QUALIFIED,
  now = () => Date.now()
}) {
  if (typeof isProfileActive !== "function") {
    throw new TypeError("Le contrôle d'autorisation des profils est requis.");
  }

  function load() {
    const snapshot = store.load();
    if (snapshot?.version !== SNAPSHOT_VERSION || !Array.isArray(snapshot.associations)
      || !Array.isArray(snapshot.reviews)) {
      throw new FaceReviewError("corrupted", "Le registre des associations est illisible.");
    }
    return snapshot;
  }

  function save(snapshot) {
    try {
      store.save(snapshot);
    } catch {
      throw new FaceReviewError("storage-failed", "Impossible d'enregistrer les associations ; rien n'a été modifié.");
    }
  }

  function requireIds(...values) {
    if (!values.every(nonEmptyString)) throw new TypeError("Identifiants invalides.");
  }

  function outcomeFor(face, documentId, snapshot, allowWrite) {
    const match = face.match ?? {};
    if (match.status === "candidate" && nonEmptyString(match.profileId)) {
      const profileId = match.profileId;
      const blocked = snapshot.associations.some(entry =>
        entry.documentId === documentId && entry.profileId === profileId && entry.state === "rejected");
      if (allowWrite && !blocked && isProfileActive(profileId)) {
        if (!snapshot.associations.some(entry =>
          entry.documentId === documentId && entry.profileId === profileId)) {
          snapshot.associations.push({
            documentId,
            profileId,
            origin: FACE_ASSOCIATION_ORIGIN,
            state: "active",
            createdAt: new Date(now()).toISOString()
          });
        }
        return "associated";
      }
      return "unknown";
    }
    return match.reason === "ambiguous" ? "ambiguous" : "unknown";
  }

  return {
    // Reçoit les résultats d'analyse du worker ; sans qualification, tout reste « inconnu ».
    recordAnalysis({ documentId, faces }) {
      requireIds(documentId);
      assertAnalysisResultSafe(faces);
      const snapshot = load();
      const allowWrite = qualified() === true;
      const summary = { associated: 0, unknown: 0, ambiguous: 0 };
      const reviewFaces = faces.map(face => {
        if (!nonEmptyString(face?.faceId)) throw new TypeError("Résultat de visage invalide.");
        const outcome = outcomeFor(face, documentId, snapshot, allowWrite);
        summary[outcome] += 1;
        return { faceId: face.faceId, outcome };
      });
      snapshot.reviews = snapshot.reviews.filter(entry => entry.documentId !== documentId);
      snapshot.reviews.push({ documentId, faces: reviewFaces });
      save(snapshot);
      return summary;
    },

    // Les associations de profils dont l'autorisation n'est plus active sont masquées (purge : lot 7).
    listForDocument(documentId) {
      requireIds(documentId);
      const snapshot = load();
      const review = snapshot.reviews.find(entry => entry.documentId === documentId);
      return {
        documentId,
        associations: snapshot.associations
          .filter(entry => entry.documentId === documentId && entry.state === "active" && isProfileActive(entry.profileId))
          .map(({ profileId, origin, createdAt }) => ({ profileId, origin, createdAt })),
        unknownCount: review ? review.faces.filter(face => face.outcome === "unknown").length : 0,
        ambiguousCount: review ? review.faces.filter(face => face.outcome === "ambiguous").length : 0
      };
    },

    listDocuments() {
      const snapshot = load();
      const ids = new Set([
        ...snapshot.associations.map(entry => entry.documentId),
        ...snapshot.reviews.map(entry => entry.documentId)
      ]);
      return [...ids].map(id => this.listForDocument(id))
        .filter(entry => entry.associations.length || entry.unknownCount || entry.ambiguousCount);
    },

    // Supprime l'association ; une nouvelle indexation pourrait la recréer. Réversible tant que l'appelant garde `undo`.
    remove(documentId, profileId) {
      requireIds(documentId, profileId);
      const snapshot = load();
      const index = snapshot.associations.findIndex(entry =>
        entry.documentId === documentId && entry.profileId === profileId && entry.state === "active");
      if (index === -1) throw new FaceReviewError("not-found", "Cette association n'existe plus.");
      const [removed] = snapshot.associations.splice(index, 1);
      save(snapshot);
      return {
        undo: () => {
          const current = load();
          if (!current.associations.some(entry => entry.documentId === documentId && entry.profileId === profileId)) {
            current.associations.push(removed);
            save(current);
          }
        }
      };
    },

    // Corrige : l'association erronée est rejetée (une indexation ultérieure ne la recrée pas) ;
    // la bonne personne, si fournie, est attribuée par l'annotation manuelle existante.
    async correct({ documentId, wrongProfileId, rightProfileId }) {
      requireIds(documentId, wrongProfileId);
      if (rightProfileId !== undefined && (!nonEmptyString(rightProfileId) || rightProfileId === wrongProfileId)) {
        throw new TypeError("La personne corrigée est invalide.");
      }
      if (rightProfileId !== undefined && typeof annotations?.assign !== "function") {
        throw new FaceReviewError("no-annotation-port", "L'attribution manuelle n'est pas disponible.");
      }
      const previous = load();
      const snapshot = structuredClone(previous);
      const entry = snapshot.associations.find(item =>
        item.documentId === documentId && item.profileId === wrongProfileId && item.state === "active");
      if (!entry) throw new FaceReviewError("not-found", "Cette association n'existe plus.");
      entry.state = "rejected";
      save(snapshot);
      if (rightProfileId !== undefined) {
        try {
          await annotations.assign(documentId, rightProfileId);
        } catch (error) {
          save(previous);
          throw error;
        }
      }
    },

    // Départage une ambiguïté ou un visage inconnu : attribution manuelle, mécanisme existant.
    async assignManually({ documentId, profileId }) {
      requireIds(documentId, profileId);
      if (typeof annotations?.assign !== "function") {
        throw new FaceReviewError("no-annotation-port", "L'attribution manuelle n'est pas disponible.");
      }
      await annotations.assign(documentId, profileId);
    },

    listProfileIds() {
      return [...new Set(load().associations.filter(entry => entry.origin === FACE_ASSOCIATION_ORIGIN)
        .map(entry => entry.profileId))];
    },

    // Purge : supprime uniquement les données de provenance « face-match » d'un profil
    // (associations actives et rejetées). Aucune annotation manuelle n'est accessible d'ici.
    purgeProfile(profileId) {
      requireIds(profileId);
      const snapshot = load();
      const kept = snapshot.associations.filter(entry =>
        !(entry.origin === FACE_ASSOCIATION_ORIGIN && entry.profileId === profileId));
      const removed = snapshot.associations.length - kept.length;
      if (removed) save({ ...snapshot, associations: kept });
      return removed;
    }
  };
}
