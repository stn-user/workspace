import { createFaceConsentService } from "./face-consent.js";
import { createFaceEnrollment } from "./face-enrollment.js";
import { createBoundedImageDecoder } from "./face-image-decoder.js";
import { createFaceIndexingController } from "./face-indexing-controller.js";
import { describeFiles } from "./face-photo-source.js";
import {
  isFaceAuthorizationActive
} from "./face-profile-references.js";
import {
  createWorkerTemplateExtractor,
  toMatchingProfiles
} from "./face-engine-bridge.js";
import { loadVerifiedFaceModels } from "./face-model-manifest.js";
import {
  FACE_EXPERIMENTAL_CONFIG,
  FACE_EXPERIMENTAL_ENGINE_ID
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
  if (import.meta.env?.MODE !== "face-test") {
    throw new FaceExperimentalError("test-build-only", "Le parcours expérimental exige le build de test dédié.");
  }
  return loadVerifiedFaceModels({
    fetchModel: async fileName => {
      const response = await fetch(`/tests/fixtures/face-models/${encodeURIComponent(fileName)}`, { signal });
      if (!response.ok) {
        throw new FaceExperimentalError("model-unavailable", "Un modèle local est indisponible.");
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
  createTaskId = () => globalThis.crypto.randomUUID()
} = {}) {
  if (config?.enabled !== true || config.thresholdsStatus !== "provisional-not-calibrated") {
    throw new FaceExperimentalError("disabled", "La fonction expérimentale est désactivée ou sa configuration n'est pas provisoire.");
  }
  if (typeof ask !== "function" || typeof loadModels !== "function"
    || typeof createAnalyzer !== "function" || typeof decodeImage !== "function") {
    throw new TypeError("Les interfaces locales de la session expérimentale sont incomplètes.");
  }
  if (!["putReference", "readCandidateTemplates", "countReferences", "removeReference",
    "removeProfile", "putAssociation", "readAssociations", "clear"]
    .every(method => typeof vault?.[method] === "function")) {
    throw new TypeError("Le coffre facial persistant est requis pour le build de test.");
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

  const profiles = {
    get: id => profileMap.get(id),
    setAuthorization: async (id, authorization) => {
      const member = profileMap.get(id);
      if (!member) throw new FaceExperimentalError("unknown-profile", "Le profil sélectionné n'est plus disponible.");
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

  function eligibleMembers() {
    const today = new Date(now());
    return [...profileMap.values()].filter(member => !isDeclaredMinor(member, today));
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
    try {
      return await runningTask;
    } finally {
      activeTask = null;
      activeEnrollmentAbort = null;
    }
  }

  return {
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
        onResult({ itemId, result }) {
          const faces = Array.isArray(result?.faces) ? result.faces : [];
          suggestions.push({
            photoId: itemId,
            faces: faces.map((face, index) => {
              const candidates = Array.isArray(face?.match?.candidates)
                ? face.match.candidates
                  .filter(candidate => authorizedIds.has(candidate?.profileId) && Number.isFinite(candidate?.score))
                  .slice(0, 3)
                  .map(candidate => ({ profileId: candidate.profileId, score: candidate.score }))
                : face?.match?.status === "candidate" && authorizedIds.has(face.match.profileId)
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
      if (!face || face.status !== "suggestion" || face.confirmedProfileId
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
        if (isFaceAuthorizationActive(member)) member.faceAuthorization = null;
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
