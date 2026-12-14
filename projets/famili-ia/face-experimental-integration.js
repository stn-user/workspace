import { createFaceConsentService } from "./face-consent.js";
import { createFaceEnrollment } from "./face-enrollment.js";
import { createBoundedImageDecoder } from "./face-image-decoder.js";
import { createFaceIndexingController } from "./face-indexing-controller.js";
import { createFacePurge } from "./face-purge.js";
import { createFaceRevocation, createFaceTaskRegistry } from "./face-revocation.js";
import { describeFiles } from "./face-photo-source.js";
import {
  createWithdrawnFaceAuthorization,
  isFaceAuthorizationActive
} from "./face-profile-references.js";
import {
  createWorkerTemplateExtractor,
  toMatchingProfiles
} from "./face-engine-bridge.js";
import { loadVerifiedFaceModels } from "./face-model-manifest.js";
import {
  FACE_EXPERIMENTAL_CONFIG,
  FACE_EXPERIMENTAL_ENABLED,
  FACE_EXPERIMENTAL_ENGINE_ID,
  FACE_MODEL_BASE_URL
} from "./face-experimental-config.js";

export class FaceExperimentalError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "FaceExperimentalError";
    this.code = code;
  }
}

export function isDeclaredAdult(member) {
  return member?.ageStatus === "adult"
    || member?.adultStatus === "adult"
    || member?.adultConfirmedByHolder === true;
}

function isDeclaredMinor(member, today = new Date()) {
  if (member?.ageStatus === "minor" || member?.adultStatus === "minor") return true;
  const birthDate = member?.birthDate;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate || "")) return false;
  const birth = new Date(`${birthDate}T00:00:00.000Z`);
  if (!Number.isFinite(birth.getTime()) || birth.toISOString().slice(0, 10) !== birthDate) return false;
  const current = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  if (!Number.isFinite(current.getTime()) || birth > current) return false;
  let age = current.getUTCFullYear() - birth.getUTCFullYear();
  if (current.getUTCMonth() < birth.getUTCMonth()
    || current.getUTCMonth() === birth.getUTCMonth() && current.getUTCDate() < birth.getUTCDate()) {
    age -= 1;
  }
  return age < 18;
}

function createMemoryStorage() {
  const values = new Map();
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key)
  };
}

function localModelLoader(signal) {
  if (!FACE_EXPERIMENTAL_ENABLED) {
    throw new FaceExperimentalError("feature-disabled", "Le parcours facial est désactivé dans ce build.");
  }
  return loadVerifiedFaceModels({
    fetchModel: async fileName => {
      const response = await fetch(`${FACE_MODEL_BASE_URL}/${encodeURIComponent(fileName)}`, { signal });
      if (!response.ok) {
        throw new FaceExperimentalError("model-unavailable", "Les modèles locaux ne sont pas installés sur cet appareil.");
      }
      return response.arrayBuffer();
    }
  });
}

async function localAnalyzerFactory(models, config) {
  const { createYuNetSFaceAnalyzer } = await import("./face-onnx-analysis.js");
  return createYuNetSFaceAnalyzer({
    ...models,
    detectorThreshold: config.detectorThreshold,
    nmsThreshold: config.nmsThreshold,
    matchingThresholds: config.matchingThresholds
  });
}

export function createFaceExperimentalSession({
  members = [],
  vault,
  ask,
  config = FACE_EXPERIMENTAL_CONFIG,
  now = () => Date.now(),
  loadModels = localModelLoader,
  createAnalyzer = localAnalyzerFactory,
  decodeImage = createBoundedImageDecoder(),
  createReferenceId = () => globalThis.crypto.randomUUID(),
  createTaskId = () => globalThis.crypto.randomUUID(),
  onTaskEvent = () => {},
  persistAuthorization = null,
  guardNewUse = null
} = {}) {
  if (config?.enabled !== true || config.thresholdsStatus !== "provisional-not-calibrated") {
    throw new FaceExperimentalError("disabled", "La fonction expérimentale est désactivée ou sa configuration n'est pas provisoire.");
  }
  if (typeof ask !== "function" || typeof loadModels !== "function"
    || typeof createAnalyzer !== "function" || typeof decodeImage !== "function") {
    throw new TypeError("Les interfaces locales de la session expérimentale sont incomplètes.");
  }
  if (!["putReference", "readCandidateTemplates", "countReferences", "removeReference",
    "removeProfile", "listProfileIds", "putAssociation", "readAssociations", "removeAssociation", "clear"]
    .every(method => typeof vault?.[method] === "function")) {
    throw new TypeError("Le coffre facial persistant est requis pour le parcours facial.");
  }

  const profileMap = new Map(members
    .filter(member => member && typeof member.id === "string")
    .map(member => [member.id, { ...member }]));
  const confirmedAdultProfileIds = new Set(
    [...profileMap.values()].filter(isDeclaredAdult).map(member => member.id)
  );
  const consent = createFaceConsentService({ storage: createMemoryStorage(), now });
  const suggestions = [];
  const documentIdByPhotoId = new Map();
  let analyzer = null;
  let activeMatchingProfiles = [];
  let activeController = null;
  let activeEnrollmentAbort = null;
  let activeTask = null;

  // Événements de tâche : états, étapes, compteurs et codes d'erreur seulement, jamais de contenu.
  const emit = event => {
    try {
      onTaskEvent(event);
    } catch {
      // Un affichage défaillant ne doit ni interrompre ni fausser la tâche.
    }
  };
  const tasks = createFaceTaskRegistry();

  // Droits : seul le lancement d'un nouvel usage (référence, indexation) est soumis au droit. Autorisation,
  // retrait, purge, consultation et suppression des associations restent toujours possibles.
  function assertNewUseAllowed() {
    const decision = guardNewUse ? guardNewUse() : { allowed: true };
    if (decision && decision.allowed === false) {
      throw new FaceExperimentalError("premium-required", decision.message || "Cette fonction n'est pas disponible avec votre droit actuel.");
    }
  }

  const profiles = {
    get: id => profileMap.get(id),
    setAuthorization: async (id, authorization) => {
      const member = profileMap.get(id);
      if (!member) throw new FaceExperimentalError("unknown-profile", "Le profil sélectionné n'est plus disponible.");
      // Métadonnées d'autorisation seulement (FACE-019) : persistées avant la mise à jour de session.
      if (persistAuthorization) await persistAuthorization(id, authorization);
      profileMap.set(id, { ...member, faceAuthorization: authorization });
    }
  };

  async function prepareAnalyzer({ signal } = {}) {
    if (analyzer) throw new FaceExperimentalError("analyzer-busy", "Un traitement facial est déjà en cours.");
    const models = await loadModels(signal);
    analyzer = await createAnalyzer(models, config);
    await analyzer.ready;
  }

  async function disposeAnalyzer() {
    const current = analyzer;
    analyzer = null;
    try {
      if (current) await current.close();
    } finally {
      for (const profile of activeMatchingProfiles) {
        for (const embedding of profile.embeddings) embedding.fill(0);
      }
      activeMatchingProfiles = [];
    }
  }

  const enrollment = createFaceEnrollment({
    profiles,
    vault,
    createReferenceId,
    now,
    extractTemplate: async (bytes, options) => {
      try {
        if (!analyzer) throw new FaceExperimentalError("analyzer-unavailable", "Le moteur local n'est pas prêt.");
        const extractor = createWorkerTemplateExtractor({
          analyzer,
          decodeImage: (data, decodeOptions) => decodeImage(new Blob([data]), decodeOptions)
        });
        return await extractor(bytes, options);
      } finally {
        if (bytes instanceof ArrayBuffer) new Uint8Array(bytes).fill(0);
      }
    }
  });

  // Les associations confirmées vivent dans le coffre (`removeProfile` les retire) ; ce port
  // purge seulement les suggestions de la session, qui sont des données dérivées.
  const review = {
    listProfileIds: () => [...new Set(suggestions.flatMap(photo => photo.faces
      .flatMap(face => face.candidates.map(candidate => candidate.profileId))))],
    purgeProfile(profileId) {
      let removed = 0;
      for (const photo of suggestions) {
        for (const face of photo.faces) {
          const kept = face.candidates.filter(candidate => candidate.profileId !== profileId);
          if (kept.length === face.candidates.length && face.confirmedProfileId !== profileId) continue;
          face.candidates = kept;
          if (face.confirmedProfileId === profileId) face.confirmedProfileId = null;
          if (kept.length === 0) face.status = "unknown";
          removed += 1;
        }
      }
      return removed;
    }
  };
  const revocation = createFaceRevocation({
    enrollment,
    purge: createFacePurge({ vault, review }),
    tasks,
    listMembers: () => [...profileMap.values()],
    isAuthorized: isFaceAuthorizationActive
  });

  function eligibleMembers() {
    const today = new Date(now());
    return [...profileMap.values()].filter(member => !isDeclaredMinor(member, today));
  }

  // Lit les enregistrements du coffre des profils adultes dont l'autorisation est active.
  async function readVaultAssociations() {
    const authorizedIds = eligibleMembers().filter(isFaceAuthorizationActive).map(member => member.id);
    if (authorizedIds.length === 0) return [];
    const allowed = new Set(authorizedIds);
    return vault.readAssociations({ profileIds: authorizedIds, isAuthorized: id => allowed.has(id) });
  }

  // Répercute une correction ou un retrait sur les suggestions affichées de la session.
  function syncSuggestionConfirmation(documentId, faceNumber, profileId) {
    for (const [photoId, hash] of documentIdByPhotoId) {
      if (hash !== documentId) continue;
      const face = suggestions.find(photo => photo.photoId === photoId)?.faces
        .find(item => item.faceNumber === faceNumber);
      if (face) face.confirmedProfileId = profileId;
    }
  }

  function requireAdultMember(profileId) {
    const member = profileMap.get(profileId);
    if (!member || isDeclaredMinor(member, new Date(now()))) {
      throw new FaceExperimentalError("adult-profile-required", "Les profils déclarés mineurs ne sont pas admissibles.");
    }
    if (!isDeclaredAdult(member) && !confirmedAdultProfileIds.has(profileId)) {
      throw new FaceExperimentalError("adult-confirmation-required", "Le titulaire doit confirmer explicitement être majeur.");
    }
    return member;
  }

  async function stopActiveTask() {
    const task = activeTask;
    if (activeController) activeController.cancel();
    if (activeEnrollmentAbort) activeEnrollmentAbort.abort();
    if (!task) return;
    try {
      await task;
    } catch (error) {
      if (!["cancelled", "refused", "consent-refused"].includes(error?.code)
        && error?.name !== "AbortError") throw error;
    }
  }

  async function withTaskConsent(scopeLabel, task) {
    if (activeTask) throw new FaceExperimentalError("task-active", "Une tâche faciale est déjà en cours.");
    const abortController = new AbortController();
    activeEnrollmentAbort = abortController;
    const runningTask = (async () => {
      const grant = await consent.request({
        taskId: createTaskId(),
        scopeLabel,
        ask,
        signal: abortController.signal
      });
      if (!grant) {
        const code = abortController.signal.aborted ? "cancelled" : "consent-refused";
        throw new FaceExperimentalError(code, "Accord absent ou refusé : aucune photo n'a été lue.");
      }
      try {
        if (!consent.isValid(grant)) {
          throw new FaceExperimentalError("consent-invalid", "L'accord de cette tâche n'est plus valide.");
        }
        return await task({ signal: abortController.signal });
      } finally {
        consent.end(grant);
      }
    })();
    activeTask = runningTask;
    tasks.track({ cancel: () => abortController.abort() }, runningTask);
    try {
      return await runningTask;
    } finally {
      activeTask = null;
      activeEnrollmentAbort = null;
    }
  }

  return {
    // Réaligne les profils de session sur Famille (ajouts, corrections) ; l'état familial fait foi.
    syncMembers(list = []) {
      const incoming = new Map(list.filter(member => member && typeof member.id === "string")
        .map(member => [member.id, { ...member }]));
      for (const id of [...profileMap.keys()]) if (!incoming.has(id)) profileMap.delete(id);
      for (const [id, member] of incoming) profileMap.set(id, member);
    },
    getEligibleProfiles() {
      return eligibleMembers().map(({ id, name }) => ({ id, name: name || "Profil adulte" }));
    },
    getAuthorizedProfiles() {
      return eligibleMembers()
        .filter(isFaceAuthorizationActive)
        .map(({ id, name }) => ({ id, name: name || "Profil adulte" }));
    },
    getReferenceProfiles() {
      return Promise.all(eligibleMembers().map(async member => ({
        member,
        count: await vault.countReferences(member.id)
      }))).then(entries => entries
        .filter(({ member, count }) => count > 0 && isFaceAuthorizationActive(member))
        .map(({ member: { id, name } }) => ({ id, name: name || "Profil adulte" })));
    },
    async authorizeProfile(profileId, { individuallyAuthorized, adultConfirmedByHolder } = {}) {
      if (activeTask) throw new FaceExperimentalError("task-active", "Une tâche faciale est déjà en cours.");
      const member = profileMap.get(profileId);
      if (!member || isDeclaredMinor(member)) {
        throw new FaceExperimentalError("adult-profile-required", "Les profils déclarés mineurs ne sont pas admissibles.");
      }
      if (!isDeclaredAdult(member) && adultConfirmedByHolder !== true) {
        throw new FaceExperimentalError("adult-confirmation-required", "Le titulaire doit confirmer explicitement être majeur.");
      }
      if (individuallyAuthorized !== true) {
        throw new FaceExperimentalError("individual-authorization-required", "L'autorisation individuelle doit être confirmée séparément.");
      }
      const authorization = await enrollment.authorize(profileId);
      confirmedAdultProfileIds.add(profileId);
      return authorization;
    },
    requiresAdultConfirmation(profileId) {
      return Boolean(profileId) && !isDeclaredAdult(profileMap.get(profileId));
    },
    async enrollReference({ profileId, file, noMinorsConfirmed } = {}) {
      assertNewUseAllowed();
      requireAdultMember(profileId);
      if (noMinorsConfirmed !== true) {
        throw new FaceExperimentalError("minor-safeguard-required", "Confirmez qu'aucune photo sélectionnée ne montre de mineur.");
      }
      return withTaskConsent("Photo de référence (1)", async ({ signal }) => {
        try {
          await prepareAnalyzer({ signal });
          return await enrollment.enroll({ profileId, file, signal });
        } finally {
          await disposeAnalyzer();
        }
      });
    },
    // `files` : descripteurs { id, size, type, read() } d'un fournisseur d'octets, ou File pour compatibilité.
    async startSuggestions(files, { noMinorsConfirmed } = {}) {
      assertNewUseAllowed();
      if (noMinorsConfirmed !== true) {
        throw new FaceExperimentalError("minor-safeguard-required", "Confirmez qu'aucune photo sélectionnée ne montre de mineur.");
      }
      if (activeTask) throw new FaceExperimentalError("task-active", "Une tâche faciale est déjà en cours.");
      const list = Array.from(files || []);
      if (list.length === 0) throw new FaceExperimentalError("empty-selection", "Sélectionnez au moins une photo.");
      const authorized = eligibleMembers().filter(isFaceAuthorizationActive);
      const withReferences = [];
      for (const member of authorized) {
        if (await vault.countReferences(member.id)) withReferences.push(member);
      }
      if (withReferences.length === 0) {
        throw new FaceExperimentalError("reference-required", "Aucune référence adulte autorisée n'est disponible dans le coffre.");
      }
      const authorizedIds = new Set(withReferences.map(member => member.id));
      let rejectedKeys = new Set();
      const controller = createFaceIndexingController({
        consent,
        ask,
        analyzer: {
          analyzeItem: (item, options) => {
            if (!analyzer) throw new FaceExperimentalError("analyzer-unavailable", "Le moteur local n'est pas prêt.");
            return analyzer.analyzeItem(item, options);
          }
        },
        decodeImage,
        prepare: prepareAnalyzer,
        async loadProfiles() {
          // Rejets persistés : une réindexation ne repropose pas une attribution corrigée.
          const records = await vault.readAssociations({
            profileIds: [...authorizedIds],
            isAuthorized: profileId => authorizedIds.has(profileId)
          });
          rejectedKeys = new Set(records.filter(record => record.state === "rejected")
            .map(record => `${record.documentId}/${record.faceNumber}/${record.profileId}`));
          const templates = await vault.readCandidateTemplates({
            profileIds: withReferences.map(member => member.id),
            isAuthorized: profileId => authorizedIds.has(profileId)
          });
          try {
            activeMatchingProfiles = toMatchingProfiles(templates, FACE_EXPERIMENTAL_ENGINE_ID);
            return activeMatchingProfiles;
          } finally {
            for (const template of templates) template.values.fill(0);
          }
        },
        dispose: disposeAnalyzer,
        onState: ({ state }) => emit({ type: "state", state }),
        onStep: ({ step }) => emit({ type: "step", step }),
        onProgress: ({ total, completed }) => emit({ type: "progress", total, completed }),
        onResult({ itemId, result }) {
          if (result?.status === "skipped") {
            emit({ type: "photo", photoId: itemId, status: "skipped", reason: result.reason ?? "unknown" });
            return;
          }
          const faces = Array.isArray(result?.faces) ? result.faces : [];
          emit({ type: "photo", photoId: itemId, status: "analyzed", faceCount: faces.length });
          const documentHash = documentIdByPhotoId.get(itemId);
          const isRejected = (index, profileId) => rejectedKeys.has(`${documentHash}/${index + 1}/${profileId}`);
          suggestions.push({
            photoId: itemId,
            faces: faces.map((face, index) => {
              const candidates = Array.isArray(face?.match?.candidates)
                ? face.match.candidates
                  .filter(candidate => authorizedIds.has(candidate?.profileId) && Number.isFinite(candidate?.score)
                    && !isRejected(index, candidate.profileId))
                  .slice(0, 3)
                  .map(candidate => ({ profileId: candidate.profileId, score: candidate.score }))
                : face?.match?.status === "candidate" && authorizedIds.has(face.match.profileId)
                  && !isRejected(index, face.match.profileId)
                  ? [{ profileId: face.match.profileId, score: face.match.score }]
                  : [];
              return {
                faceNumber: index + 1,
                status: candidates.length ? "suggestion" : "unknown",
                candidates,
                confirmedProfileId: null
              };
            })
          });
        }
      });
      documentIdByPhotoId.clear();
      const descriptors = list
        .map((item, index) => (typeof item?.read === "function"
          ? item
          : describeFiles([item], () => `photo-${index + 1}`)[0]))
        .map(descriptor => ({
          ...descriptor,
          async read() {
            const file = await descriptor.read();
            const bytes = await file.arrayBuffer();
            try {
              const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
              documentIdByPhotoId.set(descriptor.id, [...new Uint8Array(digest)]
                .map(byte => byte.toString(16).padStart(2, "0")).join(""));
            } finally {
              new Uint8Array(bytes).fill(0);
            }
            return file;
          }
        }));
      const added = controller.addSelection(descriptors);
      if (added.added !== list.length) {
        throw new FaceExperimentalError("invalid-selection", "Une ou plusieurs photos ne sont pas au format ou à la taille acceptés.");
      }
      activeController = controller;
      activeTask = controller.start({
        taskId: createTaskId(),
        scopeLabel: `${list.length} photo${list.length === 1 ? "" : "s"} sélectionnée${list.length === 1 ? "" : "s"}`
      });
      tasks.track(controller, activeTask);
      try {
        const summary = await activeTask;
        if (controller.cleanupError) {
          throw new FaceExperimentalError("cleanup-failed", "La fermeture du moteur local a échoué.");
        }
        return summary;
      } finally {
        activeController = null;
        activeTask = null;
      }
    },
    getSuggestions() {
      return suggestions.map(photo => ({
        photoId: photo.photoId,
        faces: photo.faces.map(face => ({
          ...face,
          candidates: face.candidates.map(candidate => ({ ...candidate }))
        }))
      }));
    },
    async confirmSuggestion(photoId, faceNumber, profileId) {
      const photo = suggestions.find(item => item.photoId === photoId);
      const face = photo?.faces.find(item => item.faceNumber === faceNumber);
      if (!face || face.status !== "suggestion" || face.confirmedProfileId || face.dismissed
        || !face.candidates.some(candidate => candidate.profileId === profileId)
        || !isFaceAuthorizationActive(profileMap.get(profileId))) {
        throw new FaceExperimentalError("suggestion-unavailable", "Cette suggestion ne peut pas être confirmée.");
      }
      const documentId = documentIdByPhotoId.get(photoId);
      if (!documentId) {
        throw new FaceExperimentalError("photo-identity-unavailable", "L'identifiant local de la photo n'est pas disponible.");
      }
      await vault.putAssociation({
        documentId,
        faceNumber,
        profileId,
        createdAt: new Date(now()).toISOString()
      });
      face.confirmedProfileId = profileId;
      return { photoId, faceNumber, profileId, confirmed: true };
    },
    // Refus d'une suggestion : aucune association n'est écrite. Le coffre garde un seul enregistrement par
    // visage : le meilleur candidat refusé n'est pas reproposé ; les autres peuvent réapparaître à la réindexation.
    async rejectSuggestion(photoId, faceNumber) {
      const photo = suggestions.find(item => item.photoId === photoId);
      const face = photo?.faces.find(item => item.faceNumber === faceNumber);
      if (!face || face.status !== "suggestion" || face.confirmedProfileId || face.dismissed) {
        throw new FaceExperimentalError("suggestion-unavailable", "Cette suggestion ne peut pas être refusée.");
      }
      const documentId = documentIdByPhotoId.get(photoId);
      if (!documentId) {
        throw new FaceExperimentalError("photo-identity-unavailable", "L'identifiant local de la photo n'est pas disponible.");
      }
      await vault.putAssociation({
        documentId,
        faceNumber,
        profileId: face.candidates[0].profileId,
        createdAt: new Date(now()).toISOString(),
        state: "rejected"
      });
      face.dismissed = true;
      return { photoId, faceNumber, dismissed: true };
    },
    // Annule la tâche d'indexation en cours : aucune nouvelle photo n'est lue (FACE-017).
    cancelSuggestions() {
      if (!activeController) return false;
      activeController.cancel();
      return true;
    },
    // Retrait d'un profil : invalidation, annulation et attente des tâches, puis purge (FACE-028).
    async withdrawProfile(profileId) {
      if (!profileMap.has(profileId)) {
        throw new FaceExperimentalError("unknown-profile", "Le profil sélectionné n'est plus disponible.");
      }
      confirmedAdultProfileIds.delete(profileId);
      return revocation.withdraw(profileId);
    },
    // Suppression d'un membre de Famille : le profil de session disparaît, ses dérivés sont purgés.
    async onMemberDeleted(profileId) {
      profileMap.delete(profileId);
      confirmedAdultProfileIds.delete(profileId);
      return revocation.onMemberDeleted(profileId);
    },
    // Associations face-match confirmées, lisibles et modifiables après coup (FACE-015/025/027).
    // Elles restent dans le coffre, séparées des annotations manuelles ; aucun score ni gabarit.
    async listAssociations() {
      const records = await readVaultAssociations();
      return records.filter(record => record.state !== "rejected")
        .map(({ documentId, faceNumber, profileId, createdAt }) => ({ documentId, faceNumber, profileId, createdAt }));
    },
    async removeAssociation(documentId, faceNumber) {
      const removed = await vault.removeAssociation(documentId, faceNumber);
      syncSuggestionConfirmation(documentId, faceNumber, null);
      return removed;
    },
    // Corrige : l'attribution erronée est rejetée (une réindexation ne la propose plus) ; si une
    // bonne personne autorisée est fournie, elle remplace l'association du même visage.
    async correctAssociation({ documentId, faceNumber, wrongProfileId, rightProfileId } = {}) {
      const current = (await readVaultAssociations()).find(record => record.documentId === documentId
        && record.faceNumber === faceNumber && record.profileId === wrongProfileId && record.state !== "rejected");
      if (!current) {
        throw new FaceExperimentalError("association-unavailable", "Cette association n'existe plus.");
      }
      if (rightProfileId !== undefined && (rightProfileId === wrongProfileId
        || !isFaceAuthorizationActive(profileMap.get(rightProfileId)))) {
        throw new FaceExperimentalError("profile-not-authorized", "La personne choisie n'est pas autorisée.");
      }
      const createdAt = new Date(now()).toISOString();
      if (rightProfileId === undefined) {
        await vault.putAssociation({ documentId, faceNumber, profileId: wrongProfileId, createdAt, state: "rejected" });
        syncSuggestionConfirmation(documentId, faceNumber, null);
        return { state: "rejected" };
      }
      await vault.putAssociation({ documentId, faceNumber, profileId: rightProfileId, createdAt });
      syncSuggestionConfirmation(documentId, faceNumber, rightProfileId);
      return { state: "corrected", profileId: rightProfileId };
    },
    async purge() {
      let taskError = null;
      try {
        await stopActiveTask();
      } catch (error) {
        taskError = error;
      }
      const { removedTemplates, removedAssociations } = await vault.clear();
      const removedSuggestions = suggestions.length;
      suggestions.length = 0;
      documentIdByPhotoId.clear();
      confirmedAdultProfileIds.clear();
      for (const member of profileMap.values()) {
        if (!isFaceAuthorizationActive(member)) continue;
        const withdrawn = createWithdrawnFaceAuthorization({ previous: member.faceAuthorization, now });
        try {
          if (persistAuthorization) await persistAuthorization(member.id, withdrawn);
          member.faceAuthorization = withdrawn;
        } catch (error) {
          taskError ??= error;
        }
      }
      if (taskError) throw taskError;
      return { removedTemplates, removedAssociations, removedSuggestions };
    },
    async close() {
      await stopActiveTask();
      suggestions.length = 0;
      documentIdByPhotoId.clear();
    }
  };
}
