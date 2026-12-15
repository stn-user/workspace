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
  FACE_TIER_AUTOMATIC,
  FACE_TIER_REVIEW,
  FACE_TIER_THRESHOLDS,
  FACE_TIER_UNKNOWN,
  classifyFaceTier
} from "./face-tiers.js";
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
  createAnalysisId = () => `analysis-${globalThis.crypto.randomUUID()}`,
  // Palier 1 : écriture automatique seulement si l'utilisateur ne l'a pas désactivée (réglage fourni par l'appelant).
  isAutomaticEnabled = () => false,
  tierThresholds = FACE_TIER_THRESHOLDS,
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
  let lastAnalysis = null;

  const nowIso = () => new Date(now()).toISOString();

  // Écritures groupées quand le coffre les propose (un seul enregistrement atomique), sinon une par une.
  async function writeAssociations(records) {
    if (records.length === 0) return;
    if (typeof vault.putAssociations === "function") await vault.putAssociations(records);
    else for (const record of records) await vault.putAssociation(record);
  }

  async function dropAssociations(items) {
    if (items.length === 0) return 0;
    if (typeof vault.removeAssociations === "function") return vault.removeAssociations(items);
    let removed = 0;
    for (const item of items) {
      if (await vault.removeAssociation(item.documentId, item.faceNumber)) removed += 1;
    }
    return removed;
  }

  const findSuggestionFace = (photoId, faceNumber) =>
    suggestions.find(photo => photo.photoId === photoId)?.faces.find(face => face.faceNumber === faceNumber);

  // Une proposition traitée (confirmée, corrigée ou rejetée) n'est plus conservée ; un échec n'invalide pas l'action.
  async function dropPending(items) {
    if (items.length === 0 || typeof vault.removePendingProposals !== "function") return;
    try {
      await vault.removePendingProposals(items);
    } catch {
      // La proposition restera listée jusqu'à la prochaine lecture ; l'association écrite fait foi.
    }
  }

  // Les identifiants seuls sont retenus ; les valeurs des gabarits déchiffrés sont effacées aussitôt.
  async function listReferenceIds(profileId) {
    const templates = await vault.readCandidateTemplates({ profileIds: [profileId], isAuthorized: () => true });
    try {
      return templates.map(template => template.referenceId);
    } finally {
      for (const template of templates) template.values.fill(0);
    }
  }

  async function removeProfileReferences(profileId) {
    let removed = 0;
    for (const referenceId of await listReferenceIds(profileId)) {
      if (await vault.removeReference(profileId, referenceId)) removed += 1;
    }
    return { removed };
  }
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
  function syncSuggestionConfirmation(documentId, faceNumber, profileId, { rejected = false } = {}) {
    for (const [photoId, hash] of documentIdByPhotoId) {
      if (hash !== documentId) continue;
      const face = suggestions.find(photo => photo.photoId === photoId)?.faces
        .find(item => item.faceNumber === faceNumber);
      if (!face) continue;
      face.confirmedProfileId = profileId;
      if (profileId) {
        face.status = "identified";
        face.source = "corrected";
      } else if (face.status === "identified") {
        face.status = face.candidates.length && !rejected ? "suggestion" : "unknown";
        face.source = undefined;
      }
      if (rejected) face.dismissed = true;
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
      const analysisId = createAnalysisId();
      const automaticEnabled = isAutomaticEnabled() === true;
      const existingByFace = new Map();
      const existingByDocument = new Map();
      const pendingWrites = [];
      const pendingDrops = [];
      const analyzedHashes = new Set();
      const processedPhotoIds = new Set();
      const counts = { photos: 0, faces: 0, automatic: 0, review: 0, unknown: 0, preserved: 0, replaced: 0 };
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
          // Associations persistées : les rejets et les corrections de l'utilisateur priment sur toute analyse.
          const records = await vault.readAssociations({
            profileIds: [...authorizedIds],
            isAuthorized: profileId => authorizedIds.has(profileId)
          });
          existingByFace.clear();
          existingByDocument.clear();
          for (const record of records) {
            existingByFace.set(`${record.documentId}/${record.faceNumber}`, record);
            if (!existingByDocument.has(record.documentId)) existingByDocument.set(record.documentId, []);
            existingByDocument.get(record.documentId).push(record);
          }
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
          counts.photos += 1;
          if (documentHash) analyzedHashes.add(documentHash);
          if (documentHash) processedPhotoIds.add(itemId);
          const entries = faces.map((face, index) => {
            const faceNumber = index + 1;
            counts.faces += 1;
            const record = existingByFace.get(`${documentHash}/${faceNumber}`);
            if (record?.state === "rejected") {
              counts.preserved += 1;
              return { face: { faceNumber, status: "unknown", tier: FACE_TIER_UNKNOWN, candidates: [], confirmedProfileId: null, preserved: "rejected" } };
            }
            if (record && record.source !== "auto") {
              counts.preserved += 1;
              return { face: { faceNumber, status: "identified", tier: null, candidates: [], confirmedProfileId: record.profileId, source: record.source ?? "confirmed", preserved: "kept" } };
            }
            const rawCandidates = Array.isArray(face?.match?.candidates)
              ? face.match.candidates
                .filter(candidate => authorizedIds.has(candidate?.profileId) && Number.isFinite(candidate?.score))
                .map(candidate => ({ profileId: candidate.profileId, score: candidate.score }))
              : face?.match?.status === "candidate" && authorizedIds.has(face.match.profileId)
                && Number.isFinite(face.match.score)
                ? [{ profileId: face.match.profileId, score: face.match.score }]
                : [];
            const verdict = classifyFaceTier(rawCandidates, tierThresholds);
            let entry;
            if (verdict.tier === FACE_TIER_UNKNOWN) {
              counts.unknown += 1;
              entry = { face: { faceNumber, status: "unknown", tier: FACE_TIER_UNKNOWN, candidates: [], confirmedProfileId: null } };
            } else {
              const proposal = {
                faceNumber,
                status: "suggestion",
                tier: verdict.tier,
                candidates: rawCandidates.sort((left, right) => right.score - left.score).slice(0, 3),
                confirmedProfileId: null
              };
              entry = { face: proposal };
              if (verdict.tier === FACE_TIER_AUTOMATIC && automaticEnabled && documentHash
                && isFaceAuthorizationActive(profileMap.get(verdict.profileId))) {
                entry.write = {
                  documentId: documentHash,
                  faceNumber,
                  profileId: verdict.profileId,
                  createdAt: nowIso(),
                  source: "auto",
                  analysisId,
                  confidence: "high"
                };
                counts.automatic += 1;
              } else {
                counts.review += 1;
              }
            }
            if (record) {
              // Ancienne identification automatique : remplacée par la nouvelle, ou retirée si elle n'est plus fondée.
              // Une identification retrouvée à l'identique n'est pas comptée comme modifiée.
              if (!entry.write || entry.write.profileId !== record.profileId) counts.replaced += 1;
              if (!entry.write) pendingDrops.push({ documentId: documentHash, faceNumber });
            }
            return entry;
          });
          for (const record of existingByDocument.get(documentHash) ?? []) {
            if (record.source === "auto" && record.state !== "rejected" && record.faceNumber > faces.length) {
              pendingDrops.push({ documentId: documentHash, faceNumber: record.faceNumber });
            }
          }
          for (const entry of entries) if (entry.write) pendingWrites.push({ face: entry.face, write: entry.write });
          const index = suggestions.findIndex(photo => photo.photoId === itemId);
          if (index !== -1) suggestions.splice(index, 1);
          suggestions.push({ photoId: itemId, faces: entries.map(entry => entry.face) });
        }
      });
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
      let summary = null;
      let taskFailure = null;
      try {
        summary = await activeTask;
      } catch (error) {
        taskFailure = error;
      } finally {
        activeController = null;
        activeTask = null;
      }
      // Les résultats déjà obtenus sont conservés même si la tâche est annulée ou échoue en cours de route.
      let storageFailure = null;
      try {
        await dropAssociations(pendingDrops);
        // Un retrait d'autorisation survenu pendant l'analyse l'emporte : rien n'est écrit pour ce profil.
        const writable = pendingWrites.filter(({ write }) => isFaceAuthorizationActive(profileMap.get(write.profileId)));
        for (const { face, write } of pendingWrites) {
          if (!writable.some(item => item.write === write)) {
            face.status = "unknown";
            face.candidates = [];
            counts.automatic -= 1;
            counts.unknown += 1;
          }
        }
        await writeAssociations(writable.map(({ write }) => write));
        for (const { face, write } of writable) {
          face.status = "identified";
          face.confirmedProfileId = write.profileId;
          face.source = "auto";
        }
      } catch {
        storageFailure = new FaceExperimentalError("storage-failed",
          "Les identifications automatiques n'ont pas pu être enregistrées ; elles restent à relire.");
        counts.review += counts.automatic;
        counts.automatic = 0;
      }
      // Les photos analysées (même si la tâche est annulée ensuite) ne redeviennent pas « nouvelles » (D-R6).
      // Un échec d'enregistrement n'invalide pas l'analyse : ces photos seront simplement reproposées.
      let analyzedPhotosRecorded = true;
      if (analyzedHashes.size > 0 && typeof vault.addAnalyzedPhotos === "function") {
        try {
          await vault.addAnalyzedPhotos([...analyzedHashes]);
        } catch {
          analyzedPhotosRecorded = false;
        }
      }
      // Propositions à relire conservées (D-R7) : elles survivent au changement d'écran et au redémarrage, sans score.
      let pendingPersisted = true;
      if (processedPhotoIds.size > 0 && typeof vault.setPendingProposals === "function") {
        const documentIds = [];
        const proposals = [];
        for (const photoId of processedPhotoIds) {
          const documentId = documentIdByPhotoId.get(photoId);
          documentIds.push(documentId);
          const photo = suggestions.find(entry => entry.photoId === photoId);
          for (const face of photo?.faces ?? []) {
            if (face.status !== "suggestion" || face.confirmedProfileId || face.dismissed || !face.candidates[0]) continue;
            proposals.push({
              documentId,
              faceNumber: face.faceNumber,
              profileId: face.candidates[0].profileId,
              confidence: face.tier === FACE_TIER_AUTOMATIC ? "high" : "medium"
            });
          }
        }
        try {
          await vault.setPendingProposals({ documentIds, proposals });
        } catch {
          pendingPersisted = false;
        }
      }
      lastAnalysis = {
        analysisId,
        completedAt: nowIso(),
        cancelled: taskFailure?.code === "cancelled",
        automaticEnabled,
        skipped: summary?.skipped ?? 0,
        analyzedPhotosRecorded,
        pendingPersisted,
        ...counts
      };
      if (taskFailure) throw taskFailure;
      if (storageFailure) throw storageFailure;
      if (controller.cleanupError) {
        throw new FaceExperimentalError("cleanup-failed", "La fermeture du moteur local a échoué.");
      }
      return { ...summary, analysis: { ...lastAnalysis } };
    },
    // Relit les propositions « Plus tard » conservées dans le coffre (D-R7) : elles redeviennent des groupes à confirmer.
    // `resolvePhotoId(empreinte)` renvoie l'identifiant de la photo dans l'inventaire, ou null (photo hors de cette session).
    async restorePending({ resolvePhotoId = () => null } = {}) {
      if (typeof vault.readPendingProposals !== "function") return 0;
      const authorizedIds = eligibleMembers().filter(isFaceAuthorizationActive).map(member => member.id);
      if (authorizedIds.length === 0) return 0;
      const allowed = new Set(authorizedIds);
      const items = await vault.readPendingProposals({ profileIds: authorizedIds, isAuthorized: id => allowed.has(id) });
      const decided = new Set((await readVaultAssociations()).map(record => `${record.documentId}/${record.faceNumber}`));
      await dropPending(items.filter(item => decided.has(`${item.documentId}/${item.faceNumber}`)));
      const pending = items.filter(item => !decided.has(`${item.documentId}/${item.faceNumber}`));
      const byDocument = new Map();
      for (const item of pending) {
        if (!byDocument.has(item.documentId)) byDocument.set(item.documentId, []);
        byDocument.get(item.documentId).push(item);
      }
      let restored = 0;
      for (const [documentId, entries] of byDocument) {
        const photoId = resolvePhotoId(documentId) ?? `hash:${documentId}`;
        documentIdByPhotoId.set(photoId, documentId);
        let photo = suggestions.find(entry => entry.photoId === photoId);
        if (!photo) {
          photo = { photoId, faces: [] };
          suggestions.push(photo);
        }
        for (const entry of entries) {
          if (photo.faces.some(face => face.faceNumber === entry.faceNumber)) continue;
          photo.faces.push({
            faceNumber: entry.faceNumber,
            status: "suggestion",
            tier: entry.confidence === "high" ? FACE_TIER_AUTOMATIC : FACE_TIER_REVIEW,
            candidates: [{ profileId: entry.profileId, score: null }],
            confirmedProfileId: null
          });
          restored += 1;
        }
      }
      return restored;
    },
    getLastAnalysis() {
      return lastAnalysis ? { ...lastAnalysis } : null;
    },
    // Empreintes SHA-256 des photos déjà analysées (lecture seule) ; vide si le coffre ne les conserve pas.
    async getAnalyzedPhotoHashes() {
      return typeof vault.readAnalyzedPhotos === "function" ? vault.readAnalyzedPhotos() : [];
    },
    // Réanalyse globale explicite (D-R6) : les photos déjà analysées redeviennent « nouvelles ».
    async forgetAnalyzedPhotos() {
      if (activeTask) throw new FaceExperimentalError("task-active", "Une tâche faciale est déjà en cours.");
      return typeof vault.clearAnalyzedPhotos === "function" ? vault.clearAnalyzedPhotos() : false;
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
        createdAt: nowIso(),
        source: "confirmed",
        confidence: face.tier === FACE_TIER_AUTOMATIC ? "high" : "medium"
      });
      await dropPending([{ documentId, faceNumber }]);
      face.confirmedProfileId = profileId;
      face.status = "identified";
      face.source = "confirmed";
      return { photoId, faceNumber, profileId, confirmed: true };
    },
    // Refus d'une suggestion : le coffre garde un rejet pour le meilleur candidat, et la réindexation ne
    // touche plus à ce visage (correction prioritaire).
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
        createdAt: nowIso(),
        state: "rejected",
        source: "corrected"
      });
      await dropPending([{ documentId, faceNumber }]);
      face.dismissed = true;
      return { photoId, faceNumber, dismissed: true };
    },
    // Palier 2 : propositions à relire, regroupées par personne (meilleur candidat), sans validation photo par photo.
    getReviewGroups() {
      const groups = new Map();
      for (const photo of suggestions) {
        for (const face of photo.faces) {
          if (face.status !== "suggestion" || face.confirmedProfileId || face.dismissed) continue;
          const profileId = face.candidates[0]?.profileId;
          if (!profileId || !isFaceAuthorizationActive(profileMap.get(profileId))) continue;
          if (!groups.has(profileId)) groups.set(profileId, []);
          groups.get(profileId).push({
            photoId: photo.photoId,
            faceNumber: face.faceNumber,
            confidence: face.tier === FACE_TIER_AUTOMATIC ? "high" : "medium"
          });
        }
      }
      return [...groups].map(([profileId, items]) => ({ profileId, items }));
    },
    // Validation groupée : les visages non exclus sont confirmés ; les exclus (« Ce n'est pas cette
    // personne ») sont rejetés et ne seront plus proposés pour ce visage.
    async confirmGroup(profileId, { exclude = [] } = {}) {
      if (!isFaceAuthorizationActive(profileMap.get(profileId))) {
        throw new FaceExperimentalError("profile-not-authorized", "La personne choisie n'est pas autorisée.");
      }
      const excluded = new Set(exclude.map(item => `${item.photoId}/${item.faceNumber}`));
      const group = this.getReviewGroups().find(entry => entry.profileId === profileId);
      if (!group) return { confirmed: 0, rejected: 0 };
      const createdAt = nowIso();
      const records = [];
      const touched = [];
      for (const item of group.items) {
        const documentId = documentIdByPhotoId.get(item.photoId);
        if (!documentId) continue;
        const isExcluded = excluded.has(`${item.photoId}/${item.faceNumber}`);
        records.push(isExcluded
          ? { documentId, faceNumber: item.faceNumber, profileId, createdAt, state: "rejected", source: "corrected" }
          : { documentId, faceNumber: item.faceNumber, profileId, createdAt, source: "confirmed", confidence: item.confidence });
        touched.push({ item, isExcluded });
      }
      await writeAssociations(records);
      await dropPending(records.map(({ documentId, faceNumber }) => ({ documentId, faceNumber })));
      for (const { item, isExcluded } of touched) {
        const face = findSuggestionFace(item.photoId, item.faceNumber);
        if (!face) continue;
        if (isExcluded) {
          face.dismissed = true;
        } else {
          face.confirmedProfileId = profileId;
          face.status = "identified";
          face.source = "confirmed";
        }
      }
      return { confirmed: touched.filter(entry => !entry.isExcluded).length, rejected: touched.filter(entry => entry.isExcluded).length };
    },
    // « Ce n'est pas cette personne » pour tout le groupe.
    rejectGroup(profileId) {
      const group = this.getReviewGroups().find(entry => entry.profileId === profileId);
      return this.confirmGroup(profileId, { exclude: group?.items ?? [] });
    },
    // Annule une analyse : retire ses identifications automatiques encore intactes. Les confirmations et
    // corrections de l'utilisateur, qui ont remplacé l'enregistrement, ne sont pas touchées.
    async cancelAnalysis(analysisId) {
      const records = (await readVaultAssociations()).filter(record =>
        record.source === "auto" && record.state !== "rejected" && record.analysisId === analysisId);
      const removed = await dropAssociations(records.map(({ documentId, faceNumber }) => ({ documentId, faceNumber })));
      for (const record of records) {
        for (const [photoId, hash] of documentIdByPhotoId) {
          if (hash !== record.documentId) continue;
          const face = findSuggestionFace(photoId, record.faceNumber);
          if (face?.source === "auto") {
            face.status = "unknown";
            face.confirmedProfileId = null;
            face.source = undefined;
          }
        }
      }
      return { removed };
    },
    // Historique des analyses encore actives : regroupement des identifications automatiques par analyse.
    async listAnalyses() {
      const byAnalysis = new Map();
      for (const record of await readVaultAssociations()) {
        if (record.source !== "auto" || record.state === "rejected" || !record.analysisId) continue;
        const entry = byAnalysis.get(record.analysisId) ?? { analysisId: record.analysisId, createdAt: record.createdAt, automatic: 0 };
        entry.automatic += 1;
        if (record.createdAt < entry.createdAt) entry.createdAt = record.createdAt;
        byAnalysis.set(record.analysisId, entry);
      }
      return [...byAnalysis.values()].sort((left, right) => right.createdAt.localeCompare(left.createdAt));
    },
    // État d'identification de chaque membre admissible, pour Famille.
    async getMemberStatuses() {
      const records = (await readVaultAssociations()).filter(record => record.state !== "rejected");
      return Promise.all(eligibleMembers().map(async member => {
        const active = isFaceAuthorizationActive(member);
        return {
          id: member.id,
          name: member.name || "Profil adulte",
          authorization: active ? "active" : member.faceAuthorization?.status === "withdrawn" ? "withdrawn" : "none",
          references: await vault.countReferences(member.id),
          identified: active ? records.filter(record => record.profileId === member.id).length : 0
        };
      }));
    },
    // Conséquences d'une révocation, pour la confirmation : sans identifiant, celles de « Tout supprimer ».
    // `identifications` : associations automatiques ou confirmées ; `corrections` : corrections et rejets.
    async describeWithdrawal(profileId) {
      const records = await readVaultAssociations();
      const concerned = profileId === undefined ? records : records.filter(record => record.profileId === profileId);
      const profileIds = profileId === undefined ? eligibleMembers().map(member => member.id) : [profileId];
      let references = 0;
      for (const id of profileIds) references += await vault.countReferences(id);
      const isCorrection = record => record.state === "rejected" || record.source === "corrected";
      return {
        references,
        identifications: concerned.filter(record => !isCorrection(record)).length,
        corrections: concerned.filter(isCorrection).length
      };
    },
    // Retire les références d'une personne sans retirer son autorisation. Les identifications existantes
    // restent visibles et corrigeables ; les analyses suivantes n'identifient plus cette personne.
    async removeReferences(profileId) {
      if (activeTask) throw new FaceExperimentalError("task-active", "Une tâche faciale est déjà en cours.");
      if (!profileMap.has(profileId)) {
        throw new FaceExperimentalError("unknown-profile", "Le profil sélectionné n'est plus disponible.");
      }
      return removeProfileReferences(profileId);
    },
    // Remplace la référence : la nouvelle est créée d'abord, les anciennes ne sont retirées qu'en cas de succès.
    async replaceReference({ profileId, file, noMinorsConfirmed } = {}) {
      const previous = await listReferenceIds(profileId);
      const created = await this.enrollReference({ profileId, file, noMinorsConfirmed });
      let removed = 0;
      for (const referenceId of previous) {
        if (referenceId !== created.referenceId && await vault.removeReference(profileId, referenceId)) removed += 1;
      }
      return { ...created, removed };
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
    // Associations face-match, lisibles et modifiables après coup (FACE-015/025/027). Elles restent dans le
    // coffre, séparées des annotations manuelles ; aucun score ni gabarit, seulement la provenance
    // (`auto`, `confirmed`, `corrected`) et un niveau de confiance.
    async listAssociations() {
      const records = await readVaultAssociations();
      return records.filter(record => record.state !== "rejected")
        .map(({ documentId, faceNumber, profileId, createdAt, source, confidence, analysisId }) => ({
          documentId,
          faceNumber,
          profileId,
          createdAt,
          source: source ?? "confirmed",
          confidence: confidence ?? null,
          analysisId: analysisId ?? null
        }));
    },
    async removeAssociation(documentId, faceNumber) {
      const removed = await vault.removeAssociation(documentId, faceNumber);
      syncSuggestionConfirmation(documentId, faceNumber, null);
      return removed;
    },
    // Corrige : l'attribution erronée est rejetée (une réindexation ne la propose plus) ; si une
    // bonne personne autorisée est fournie, elle remplace l'association du même visage.
    async correctAssociation({ documentId, faceNumber, wrongProfileId, rightProfileId } = {}) {
      const { corrected } = await this.correctAssociations({
        items: [{ documentId, faceNumber }], wrongProfileId, rightProfileId
      });
      return corrected ? { state: "corrected", profileId: rightProfileId } : { state: "rejected" };
    },
    // Correction groupée : « Ce n'est pas [personne] » pour plusieurs visages en une écriture.
    async correctAssociations({ items, wrongProfileId, rightProfileId } = {}) {
      if (!Array.isArray(items) || items.length === 0) {
        throw new FaceExperimentalError("association-unavailable", "Aucune association à corriger.");
      }
      if (rightProfileId !== undefined && (rightProfileId === wrongProfileId
        || !isFaceAuthorizationActive(profileMap.get(rightProfileId)))) {
        throw new FaceExperimentalError("profile-not-authorized", "La personne choisie n'est pas autorisée.");
      }
      const records = await readVaultAssociations();
      const createdAt = nowIso();
      const writes = items.map(({ documentId, faceNumber }) => {
        const current = records.find(record => record.documentId === documentId
          && record.faceNumber === faceNumber && record.profileId === wrongProfileId && record.state !== "rejected");
        if (!current) {
          throw new FaceExperimentalError("association-unavailable", "Cette association n'existe plus.");
        }
        return rightProfileId === undefined
          ? { documentId, faceNumber, profileId: wrongProfileId, createdAt, state: "rejected", source: "corrected" }
          : { documentId, faceNumber, profileId: rightProfileId, createdAt, source: "corrected" };
      });
      await writeAssociations(writes);
      for (const { documentId, faceNumber } of items) {
        syncSuggestionConfirmation(documentId, faceNumber, rightProfileId ?? null, { rejected: rightProfileId === undefined });
      }
      return rightProfileId === undefined
        ? { corrected: 0, rejected: items.length }
        : { corrected: items.length, rejected: 0 };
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
      lastAnalysis = null;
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
