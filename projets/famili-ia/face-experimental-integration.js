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

export function isDeclaredAdult(member, today = new Date()) {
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
  return age >= 18;
}

function createMemoryStorage() {
  const values = new Map();
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key)
  };
}

export function createVolatileFaceTemplateStore() {
  const templates = new Map();

  function wipeTemplate(template) {
    template.values.fill(0);
    templates.delete(`${template.profileId}\u0000${template.referenceId}`);
  }

  return {
    async putReference(profileId, referenceId, template) {
      const sourceValues = Array.isArray(template?.values) ? template.values : null;
      if (!profileId || !referenceId || typeof template?.engine !== "string"
        || !sourceValues || sourceValues.length === 0
        || !sourceValues.every(Number.isFinite)) {
        sourceValues?.fill(0);
        throw new FaceExperimentalError("invalid-template", "Le gabarit calculé est invalide.");
      }
      const key = `${profileId}\u0000${referenceId}`;
      const previous = templates.get(key);
      if (previous) wipeTemplate(previous);
      templates.set(key, {
        profileId,
        referenceId,
        engine: template.engine,
        values: [...sourceValues]
      });
      sourceValues.fill(0);
    },
    async readCandidateTemplates({ profileIds, isAuthorized }) {
      if (!Array.isArray(profileIds) || typeof isAuthorized !== "function") {
        throw new TypeError("Le filtre des profils autorisés est requis.");
      }
      const allowed = new Set(profileIds.filter(isAuthorized));
      return [...templates.values()]
        .filter(template => allowed.has(template.profileId))
        .map(template => ({ ...template, values: [...template.values] }));
    },
    async listProfileIds() {
      return [...new Set([...templates.values()].map(template => template.profileId))];
    },
    hasProfile(profileId) {
      return [...templates.values()].some(template => template.profileId === profileId);
    },
    async removeReference(profileId, referenceId) {
      const template = templates.get(`${profileId}\u0000${referenceId}`);
      if (!template) return false;
      wipeTemplate(template);
      return true;
    },
    async removeProfile(profileId) {
      let removed = 0;
      for (const template of [...templates.values()]) {
        if (template.profileId === profileId) {
          wipeTemplate(template);
          removed += 1;
        }
      }
      return removed;
    },
    async clear() {
      const removed = templates.size;
      for (const template of [...templates.values()]) wipeTemplate(template);
      return removed;
    },
    get size() {
      return templates.size;
    }
  };
}

function localModelLoader(signal) {
  if (import.meta.env?.DEV !== true) {
    throw new FaceExperimentalError("development-only", "Le parcours expérimental est disponible uniquement en développement.");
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

  const profileMap = new Map(members
    .filter(member => member && typeof member.id === "string")
    .map(member => [member.id, { ...member }]));
  const store = createVolatileFaceTemplateStore();
  const consent = createFaceConsentService({ storage: createMemoryStorage(), now });
  const suggestions = [];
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
    vault: store,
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
    return [...profileMap.values()].filter(member => isDeclaredAdult(member, today));
  }

  function requireAdultMember(profileId) {
    const member = profileMap.get(profileId);
    if (!member || !isDeclaredAdult(member, new Date(now()))) {
      throw new FaceExperimentalError("adult-profile-required", "Seuls les profils dont la date de naissance indique un adulte sont admissibles.");
    }
    return member;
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
      return eligibleMembers()
        .filter(member => isFaceAuthorizationActive(member) && store.hasProfile(member.id))
        .map(({ id, name }) => ({ id, name: name || "Profil adulte" }));
    },
    authorizeProfile(profileId, { individuallyAuthorized } = {}) {
      if (activeTask) throw new FaceExperimentalError("task-active", "Une tâche faciale est déjà en cours.");
      requireAdultMember(profileId);
      if (individuallyAuthorized !== true) {
        throw new FaceExperimentalError("individual-authorization-required", "L'autorisation individuelle doit être confirmée séparément.");
      }
      return enrollment.authorize(profileId);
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
    async startSuggestions(files, { noMinorsConfirmed } = {}) {
      if (noMinorsConfirmed !== true) {
        throw new FaceExperimentalError("minor-safeguard-required", "Confirmez qu'aucune photo sélectionnée ne montre de mineur.");
      }
      if (activeTask) throw new FaceExperimentalError("task-active", "Une tâche faciale est déjà en cours.");
      const list = Array.from(files || []);
      if (list.length === 0) throw new FaceExperimentalError("empty-selection", "Sélectionnez au moins une photo.");
      const authorized = eligibleMembers()
        .filter(member => isFaceAuthorizationActive(member) && store.hasProfile(member.id));
      if (authorized.length === 0) {
        throw new FaceExperimentalError("reference-required", "Aucune référence adulte autorisée n'est disponible en mémoire.");
      }
      const authorizedIds = new Set(authorized.map(member => member.id));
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
          const templates = await store.readCandidateTemplates({
            profileIds: authorized.map(member => member.id),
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
              const profileId = face?.match?.profileId;
              const isCandidate = face?.match?.status === "candidate" && authorizedIds.has(profileId);
              return {
                faceNumber: index + 1,
                status: isCandidate ? "suggestion" : "unknown",
                profileId: isCandidate ? profileId : null,
                confirmed: false
              };
            })
          });
        }
      });
      const added = controller.addSelection(describeFiles(list, (_file, index) => `photo-${index + 1}`));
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
        faces: photo.faces.map(face => ({ ...face }))
      }));
    },
    confirmSuggestion(photoId, faceNumber) {
      const photo = suggestions.find(item => item.photoId === photoId);
      const face = photo?.faces.find(item => item.faceNumber === faceNumber);
      if (!face || face.status !== "suggestion" || face.confirmed
        || !isFaceAuthorizationActive(profileMap.get(face.profileId))) {
        throw new FaceExperimentalError("suggestion-unavailable", "Cette suggestion ne peut pas être confirmée.");
      }
      face.confirmed = true;
      return { photoId, faceNumber, profileId: face.profileId, confirmed: true };
    },
    async purge() {
      const task = activeTask;
      if (activeController) activeController.cancel();
      if (activeEnrollmentAbort) activeEnrollmentAbort.abort();
      let taskError = null;
      if (task) {
        try {
          await task;
        } catch (error) {
          if (!["cancelled", "refused", "consent-refused"].includes(error?.code)) taskError = error;
        }
      }
      const removedTemplates = await store.clear();
      const removedSuggestions = suggestions.length;
      suggestions.length = 0;
      for (const member of profileMap.values()) {
        if (isFaceAuthorizationActive(member)) member.faceAuthorization = null;
      }
      if (taskError) throw taskError;
      return { removedTemplates, removedSuggestions };
    }
  };
}
