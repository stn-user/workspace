import assert from "node:assert/strict";
import test from "node:test";
import { extractReferenceTemplate } from "../face-engine-bridge.js";
import {
  FACE_EXPERIMENTAL_DEFAULT_ENABLED,
  FACE_EXPERIMENTAL_CONFIG,
  FACE_EXPERIMENTAL_ENGINE_ID
} from "../face-experimental-config.js";
import {
  createFaceExperimentalSession,
  isDeclaredAdult
} from "../face-experimental-integration.js";

const now = () => Date.UTC(2026, 0, 1);
const config = { ...FACE_EXPERIMENTAL_CONFIG, enabled: true };

function fixtureFile(marker) {
  return new Blob([Uint8Array.of(marker)], { type: "image/jpeg" });
}

function setup({ beforeExtract = async () => {}, beforeAnalyze = async () => {}, onTaskEvent, vault: suppliedVault, automatic = false, candidatesFor = null } = {}) {
  const members = [
    { id: "adult-a", name: "Synthetic adult", ageStatus: "adult" },
    { id: "adult-b", name: "Synthetic adult B", adultStatus: "adult" },
    { id: "adult-c", name: "Synthetic adult C", adultConfirmedByHolder: true },
    { id: "adult-d", name: "Synthetic adult D", ageStatus: "adult" },
    { id: "minor-a", name: "Synthetic minor", ageStatus: "minor", birthDate: "2015-05-10" },
    { id: "unknown-age", name: "Synthetic unknown" }
  ];
  const vault = suppliedVault ?? createMockVault();
  const prompts = [];
  const counters = { modelLoads: 0 };
  const generatedTemplateValues = [];
  const matchingVectors = [];
  const session = createFaceExperimentalSession({
    members,
    vault,
    config,
    now,
    onTaskEvent,
    isAutomaticEnabled: () => automatic,
    createAnalysisId: (() => { let analysis = 0; return () => `analysis-${++analysis}`; })(),
    createTaskId: (() => { let task = 0; return () => `synthetic-task-${++task}`; })(),
    createReferenceId: () => "synthetic-reference",
    ask: async ({ scopeLabel }) => {
      prompts.push(scopeLabel);
      return "granted";
    },
    loadModels: async () => {
      counters.modelLoads += 1;
      return { yunetModel: new ArrayBuffer(1), sfaceModel: new ArrayBuffer(1) };
    },
    createAnalyzer: async () => {
      const engine = {
        id: "yunet-sface-onnxruntime-web",
        version: "yunet-2023mar+sface-2021dec-ort-web-1.31.1",
        detectFaces: async image => image.faces,
        createEmbedding: async () => new Float32Array(128).fill(0.25)
      };
      return {
        ready: Promise.resolve(),
        async extractReferenceTemplate(item, { signal } = {}) {
          await beforeExtract(signal);
          const template = await extractReferenceTemplate({ engine, image: item.image, signal });
          generatedTemplateValues.push(template.values);
          return template;
        },
        async analyzeItem(item) {
          await beforeAnalyze(item);
          matchingVectors.push(...item.profiles.flatMap(profile => profile.embeddings));
          const scored = candidatesFor?.();
          return {
            faces: [{
              faceId: "synthetic-worker-id",
              match: {
                status: "unknown",
                reason: "below-threshold",
                candidates: scored ?? [
                  { profileId: "adult-a", score: 0.99 },
                  { profileId: "adult-b", score: 0.74 },
                  { profileId: "adult-c", score: 0.71 },
                  { profileId: "adult-d", score: 0.66 }
                ]
              }
            }]
          };
        },
        close: async () => {}
      };
    },
    decodeImage: async blob => {
      const marker = new Uint8Array(await blob.arrayBuffer())[0];
      return {
        width: 1,
        height: 1,
        data: new Uint8Array(4),
        faces: marker === 2 ? [{ synthetic: true }, { synthetic: true }] : [{ synthetic: true }]
      };
    }
  });
  return { session, members, prompts, counters, generatedTemplateValues, matchingVectors, vault };
}

function createMockVault(state = { templates: [], associations: [] }) {
  return {
    state,
    async putReference(profileId, referenceId, template) {
      state.templates = state.templates.filter(item =>
        item.profileId !== profileId || item.referenceId !== referenceId);
      state.templates.push({ profileId, referenceId, engine: template.engine, values: [...template.values] });
      template.values.fill(0);
    },
    async readCandidateTemplates({ profileIds, isAuthorized }) {
      return state.templates.filter(item => profileIds.includes(item.profileId) && isAuthorized(item.profileId))
        .map(item => ({ ...item, values: [...item.values] }));
    },
    async countReferences(profileId) {
      return state.templates.filter(item => item.profileId === profileId).length;
    },
    async removeReference(profileId, referenceId) {
      const before = state.templates.length;
      state.templates = state.templates.filter(item =>
        item.profileId !== profileId || item.referenceId !== referenceId);
      return state.templates.length !== before;
    },
    async listProfileIds() {
      return [...new Set(state.templates.map(item => item.profileId))];
    },
    async removeProfile(profileId) {
      const before = state.templates.length;
      state.templates = state.templates.filter(item => item.profileId !== profileId);
      state.associations = state.associations.filter(item => item.profileId !== profileId);
      return before - state.templates.length;
    },
    async putAssociation(association) {
      state.associations = state.associations.filter(item =>
        item.documentId !== association.documentId || item.faceNumber !== association.faceNumber);
      state.associations.push({ ...association, origin: "face-match" });
    },
    async readAssociations({ profileIds, isAuthorized }) {
      return state.associations.filter(item =>
        profileIds.includes(item.profileId) && isAuthorized(item.profileId)).map(item => ({ ...item }));
    },
    async removeAssociation(documentId, faceNumber) {
      const before = state.associations.length;
      state.associations = state.associations.filter(item =>
        item.documentId !== documentId || item.faceNumber !== faceNumber);
      return state.associations.length !== before;
    },
    async clear() {
      const removedTemplates = state.templates.length;
      const removedAssociations = state.associations.length;
      state.templates = [];
      state.associations = [];
      state.analyzed = [];
      state.pending = [];
      return { removedTemplates, removedAssociations };
    },
    async setPendingProposals({ documentIds, proposals }) {
      state.pending = (state.pending ?? []).filter(item => !documentIds.includes(item.documentId)).concat(proposals.map(item => ({ ...item })));
      return proposals.length;
    },
    async readPendingProposals({ profileIds, isAuthorized }) {
      return (state.pending ?? []).filter(item => profileIds.includes(item.profileId) && isAuthorized(item.profileId)).map(item => ({ ...item }));
    },
    async removePendingProposals(items) {
      const before = (state.pending ?? []).length;
      state.pending = (state.pending ?? []).filter(item => !items.some(entry => entry.documentId === item.documentId && entry.faceNumber === item.faceNumber));
      return before - state.pending.length;
    },
    async addAnalyzedPhotos(hashes) {
      state.analyzed ??= [];
      const added = hashes.filter(hash => !state.analyzed.includes(hash));
      state.analyzed.push(...added);
      return added.length;
    },
    async readAnalyzedPhotos() {
      return [...(state.analyzed ?? [])];
    },
    async clearAnalyzedPhotos() {
      const had = (state.analyzed ?? []).length > 0;
      state.analyzed = [];
      return had;
    }
  };
}

test("les profils mineurs sont exclus et une date absente exige une confirmation explicite du titulaire", async () => {
  assert.equal(FACE_EXPERIMENTAL_DEFAULT_ENABLED, false);
  assert.equal(isDeclaredAdult({ ageStatus: "adult" }), true);
  assert.equal(isDeclaredAdult({ birthDate: "1990-05-10" }), false);
  assert.equal(isDeclaredAdult({}), false);
  const { session } = setup();
  assert.deepEqual(session.getEligibleProfiles().map(profile => profile.id), [
    "adult-a", "adult-b", "adult-c", "adult-d", "unknown-age"
  ]);
  assert.equal(session.requiresAdultConfirmation("adult-a"), false);
  assert.equal(session.requiresAdultConfirmation("unknown-age"), true);
  await assert.rejects(
    session.authorizeProfile("unknown-age", { individuallyAuthorized: true }),
    error => error.code === "adult-confirmation-required"
  );
  await session.authorizeProfile("unknown-age", {
    individuallyAuthorized: true,
    adultConfirmedByHolder: true
  });
});

test("l'autorisation et l'enrôlement demandent des confirmations distinctes et utilisent FACE-021", async () => {
  const { session, members, prompts, generatedTemplateValues } = setup();
  assert.throws(
    () => createFaceExperimentalSession({ config: FACE_EXPERIMENTAL_CONFIG, ask: async () => "granted" }),
    error => error.code === "disabled"
  );
  assert.deepEqual(session.getEligibleProfiles().map(profile => profile.id), [
    "adult-a", "adult-b", "adult-c", "adult-d", "unknown-age"
  ]);
  await assert.rejects(
    session.authorizeProfile("adult-a", { individuallyAuthorized: false }),
    error => error.code === "individual-authorization-required"
  );
  await assert.rejects(
    session.authorizeProfile("minor-a", { individuallyAuthorized: true }),
    error => error.code === "adult-profile-required"
  );
  await session.authorizeProfile("adult-a", { individuallyAuthorized: true });

  await assert.rejects(
    session.enrollReference({
      profileId: "adult-a",
      file: fixtureFile(1),
      noMinorsConfirmed: false
    }),
    error => error.code === "minor-safeguard-required"
  );
  assert.deepEqual(prompts, []);

  await assert.rejects(
    session.enrollReference({
      profileId: "adult-a",
      file: fixtureFile(2),
      noMinorsConfirmed: true
    }),
    error => error.code === "multiple-faces"
  );
  assert.deepEqual(await session.getReferenceProfiles(), []);

  await session.enrollReference({
    profileId: "adult-a",
    file: fixtureFile(1),
    noMinorsConfirmed: true
  });
  assert.deepEqual(await session.getReferenceProfiles(), [{ id: "adult-a", name: "Synthetic adult" }]);
  assert.ok(generatedTemplateValues[0].every(value => value === 0));
  assert.deepEqual(members[0], {
    id: "adult-a",
    name: "Synthetic adult",
    ageStatus: "adult"
  });
  assert.equal(JSON.stringify(members).includes(FACE_EXPERIMENTAL_ENGINE_ID), false);
});

test("les trois meilleurs scores bruts sont proposés; seule la confirmation persiste et la purge l'efface", async () => {
  const { session, counters, matchingVectors, vault } = setup();
  for (const profileId of ["adult-a", "adult-b", "adult-c", "adult-d"]) {
    await session.authorizeProfile(profileId, { individuallyAuthorized: true });
    await session.enrollReference({
      profileId,
      file: fixtureFile(1),
      noMinorsConfirmed: true
    });
  }
  await session.startSuggestions([fixtureFile(1)], { noMinorsConfirmed: true });

  const [photo] = session.getSuggestions();
  assert.equal(photo.photoId, "photo-1");
  assert.deepEqual(photo.faces, [{
    faceNumber: 1,
    status: "suggestion",
    tier: "automatic",
    candidates: [
      { profileId: "adult-a", score: 0.99 },
      { profileId: "adult-b", score: 0.74 },
      { profileId: "adult-c", score: 0.71 }
    ],
    confirmedProfileId: null
  }]);
  assert.equal(JSON.stringify(photo).includes("synthetic-worker-id"), false);
  assert.ok(matchingVectors.length > 0);
  assert.ok(matchingVectors.flat().every(value => value === 0));
  assert.equal(vault.state.associations.length, 0);
  assert.deepEqual(await session.confirmSuggestion(photo.photoId, 1, "adult-b"), {
    photoId: "photo-1",
    faceNumber: 1,
    profileId: "adult-b",
    confirmed: true
  });
  assert.equal(session.getSuggestions()[0].faces[0].confirmedProfileId, "adult-b");
  assert.equal(vault.state.associations.length, 1);
  assert.equal(vault.state.associations[0].profileId, "adult-b");
  assert.equal("score" in vault.state.associations[0], false);
  assert.equal(counters.modelLoads, 5);

  assert.deepEqual(await session.purge(), {
    removedTemplates: 4,
    removedAssociations: 1,
    removedSuggestions: 1
  });
  assert.deepEqual(session.getSuggestions(), []);
  assert.deepEqual(session.getAuthorizedProfiles(), []);
  assert.deepEqual(await session.getReferenceProfiles(), []);
  assert.equal(vault.state.associations.length, 0);
});

test("une association confirmée reste dans le coffre entre deux sessions", async () => {
  const vault = createMockVault();
  const first = setup({ vault });
  await first.session.authorizeProfile("adult-a", { individuallyAuthorized: true });
  await first.session.enrollReference({
    profileId: "adult-a",
    file: fixtureFile(1),
    noMinorsConfirmed: true
  });
  await first.session.startSuggestions([fixtureFile(1)], { noMinorsConfirmed: true });
  await first.session.confirmSuggestion("photo-1", 1, "adult-a");

  const second = setup({ vault });
  assert.deepEqual(await second.vault.readAssociations({
    profileIds: ["adult-a"],
    isAuthorized: profileId => profileId === "adult-a"
  }), vault.state.associations);
  await second.session.purge();
  assert.deepEqual(vault.state.associations, []);
});

test("une purge interrompt un enrôlement avant l'écriture du gabarit", async () => {
  let markStarted;
  let releaseExtraction;
  const extractionStarted = new Promise(resolve => { markStarted = resolve; });
  const extractionGate = new Promise(resolve => { releaseExtraction = resolve; });
  const { session } = setup({
    beforeExtract: async () => {
      markStarted();
      await extractionGate;
    }
  });
  await session.authorizeProfile("adult-a", { individuallyAuthorized: true });

  const enrollment = session.enrollReference({
    profileId: "adult-a",
    file: fixtureFile(1),
    noMinorsConfirmed: true
  });
  await extractionStarted;
  const purge = session.purge();
  releaseExtraction();

  await assert.rejects(enrollment, error => error.code === "cancelled");
  assert.deepEqual(await purge, {
    removedTemplates: 0,
    removedAssociations: 0,
    removedSuggestions: 0
  });
  assert.deepEqual(session.getAuthorizedProfiles(), []);
  assert.deepEqual(await session.getReferenceProfiles(), []);
});

async function enrolled(options, profileIds = ["adult-a"]) {
  const context = setup(options);
  for (const profileId of profileIds) {
    await context.session.authorizeProfile(profileId, { individuallyAuthorized: true });
    await context.session.enrollReference({ profileId, file: fixtureFile(1), noMinorsConfirmed: true });
  }
  return context;
}

const photoDescriptor = (id, read = async () => fixtureFile(1)) => ({ id, size: 1, type: "image/jpeg", read });

test("la tâche expose états, étapes, compteurs et photos ignorées sans contenu ni score", async () => {
  const events = [];
  const { session } = await enrolled({ onTaskEvent: event => events.push(event) });
  const summary = await session.startSuggestions([
    photoDescriptor("doc-ok"),
    photoDescriptor("doc-broken", async () => { throw new Error("secret detail"); })
  ], { noMinorsConfirmed: true });

  assert.equal(summary.skipped, 1);
  assert.deepEqual(events.filter(event => event.type === "state").map(event => event.state),
    ["selecting", "awaiting-consent", "running", "completed"]);
  assert.deepEqual(events.filter(event => event.type === "step").map(event => event.step),
    ["preparing", "loading-references", "analyzing"]);
  assert.deepEqual(events.filter(event => event.type === "progress").at(-1), { type: "progress", total: 2, completed: 2 });
  assert.deepEqual(events.filter(event => event.type === "photo"), [
    { type: "photo", photoId: "doc-ok", status: "analyzed", faceCount: 1 },
    { type: "photo", photoId: "doc-broken", status: "skipped", reason: "read-failed" }
  ]);
  assert.equal(/secret detail|score/.test(JSON.stringify(events)), false);
  assert.deepEqual(session.getSuggestions().map(photo => photo.photoId), ["doc-ok"]);
});

test("annuler pendant l'analyse empêche toute nouvelle lecture", async () => {
  const events = [];
  let releaseAnalysis;
  let markAnalyzing;
  const analyzing = new Promise(resolve => { markAnalyzing = resolve; });
  const gate = new Promise(resolve => { releaseAnalysis = resolve; });
  const reads = [];
  const { session } = await enrolled({
    onTaskEvent: event => events.push(event),
    beforeAnalyze: async () => { markAnalyzing(); await gate; }
  });
  const task = session.startSuggestions([
    photoDescriptor("first", async () => { reads.push("first"); return fixtureFile(1); }),
    photoDescriptor("second", async () => { reads.push("second"); return fixtureFile(1); })
  ], { noMinorsConfirmed: true });
  await analyzing;
  assert.equal(session.cancelSuggestions(), true);
  releaseAnalysis();

  await assert.rejects(task, error => error.code === "cancelled");
  assert.deepEqual(reads, ["first"]);
  assert.equal(events.filter(event => event.type === "state").at(-1).state, "cancelled");
  assert.equal(session.cancelSuggestions(), false);
});

test("le retrait invalide le profil puis purge ses références, associations et suggestions", async () => {
  const { session, vault } = await enrolled({}, ["adult-a", "adult-b"]);
  await session.startSuggestions([photoDescriptor("doc-1")], { noMinorsConfirmed: true });
  await session.confirmSuggestion("doc-1", 1, "adult-b");
  assert.equal(vault.state.associations.length, 1);

  const outcome = await session.withdrawProfile("adult-b");
  assert.deepEqual([outcome.vaultReferences, outcome.errors], [1, []]);
  assert.deepEqual(session.getAuthorizedProfiles().map(profile => profile.id), ["adult-a"]);
  assert.deepEqual(vault.state.templates.map(item => item.profileId), ["adult-a"]);
  assert.deepEqual(vault.state.associations, []);
  const [face] = session.getSuggestions()[0].faces;
  assert.equal(face.confirmedProfileId, null);
  assert.equal(face.candidates.some(candidate => candidate.profileId === "adult-b"), false);
  await assert.rejects(session.withdrawProfile("missing"), error => error.code === "unknown-profile");
});

test("un retrait pendant une tâche l'annule et attend sa fin avant la purge", async () => {
  let releaseAnalysis;
  let markAnalyzing;
  const analyzing = new Promise(resolve => { markAnalyzing = resolve; });
  const gate = new Promise(resolve => { releaseAnalysis = resolve; });
  const reads = [];
  const { session, vault } = await enrolled({
    beforeAnalyze: async () => { markAnalyzing(); await gate; }
  }, ["adult-a", "adult-b"]);
  const task = session.startSuggestions([
    photoDescriptor("first", async () => { reads.push("first"); return fixtureFile(1); }),
    photoDescriptor("second", async () => { reads.push("second"); return fixtureFile(1); })
  ], { noMinorsConfirmed: true });
  await analyzing;
  const withdrawal = session.withdrawProfile("adult-a");
  releaseAnalysis();

  const [outcome] = await Promise.all([withdrawal, assert.rejects(task, error => error.code === "cancelled")]);
  assert.equal(outcome.cancelledTasks, 1);
  assert.deepEqual(reads, ["first"]);
  assert.deepEqual(vault.state.templates.map(item => item.profileId), ["adult-b"]);
});

test("la suppression d'un membre retire son profil de session et purge ses dérivés", async () => {
  const { session, vault } = await enrolled({}, ["adult-a", "adult-b"]);
  await session.startSuggestions([photoDescriptor("doc-1")], { noMinorsConfirmed: true });
  await session.confirmSuggestion("doc-1", 1, "adult-a");

  await session.onMemberDeleted("adult-a");
  assert.deepEqual(vault.state.templates.map(item => item.profileId), ["adult-b"]);
  assert.deepEqual(vault.state.associations, []);
  assert.equal(session.getEligibleProfiles().some(profile => profile.id === "adult-a"), false);
});

test("les autorisations sont persistées comme métadonnées seulement, à l'octroi, au retrait et à la purge", async () => {
  const persisted = [];
  const members = [{ id: "adult-a", name: "Synthetic adult", ageStatus: "adult" }];
  const context = setup();
  const session = createFaceExperimentalSession({
    members,
    vault: context.vault,
    config,
    now,
    persistAuthorization: async (id, authorization) => { persisted.push([id, authorization.status, Object.keys(authorization).sort()]); },
    ask: async () => "granted",
    loadModels: async () => ({ yunetModel: new ArrayBuffer(1), sfaceModel: new ArrayBuffer(1) }),
    createAnalyzer: async () => ({
      ready: Promise.resolve(),
      extractReferenceTemplate: async item => extractReferenceTemplate({
        engine: {
          id: "yunet-sface-onnxruntime-web",
          version: "yunet-2023mar+sface-2021dec-ort-web-1.31.1",
          detectFaces: async image => image.faces,
          createEmbedding: async () => new Float32Array(128).fill(0.25)
        },
        image: item.image
      }),
      close: async () => {}
    }),
    decodeImage: async () => ({ width: 1, height: 1, data: new Uint8Array(4), faces: [{ synthetic: true }] })
  });
  const keys = ["noticeVersion", "status", "timestamp"];
  await session.authorizeProfile("adult-a", { individuallyAuthorized: true });
  await session.withdrawProfile("adult-a");
  await session.authorizeProfile("adult-a", { individuallyAuthorized: true });
  await session.purge();
  assert.deepEqual(persisted, [
    ["adult-a", "active", keys],
    ["adult-a", "withdrawn", keys],
    ["adult-a", "active", keys],
    ["adult-a", "withdrawn", keys]
  ]);
  assert.deepEqual(session.getAuthorizedProfiles(), []);
});

test("syncMembers réaligne les profils de session sur Famille sans les purger", async () => {
  const { session } = setup();
  session.syncMembers([
    { id: "adult-a", name: "Renamed", ageStatus: "adult" },
    { id: "adult-new", name: "New", ageStatus: "adult" }
  ]);
  assert.deepEqual(session.getEligibleProfiles(), [
    { id: "adult-a", name: "Renamed" },
    { id: "adult-new", name: "New" }
  ]);
});

test("une association confirmée est consultable, retirable et corrigeable ; un rejet n'est pas reproposé", async () => {
  const { session, vault } = await enrolled({}, ["adult-a", "adult-b"]);
  const run = () => session.startSuggestions([photoDescriptor("doc-1")], { noMinorsConfirmed: true });
  await run();
  await session.confirmSuggestion("doc-1", 1, "adult-a");

  const [association] = await session.listAssociations();
  assert.deepEqual(Object.keys(association).sort(), ["analysisId", "confidence", "createdAt", "documentId", "faceNumber", "profileId", "source"]);
  assert.equal(association.source, "confirmed");
  assert.equal(association.profileId, "adult-a");
  assert.equal(/^[0-9a-f]{64}$/.test(association.documentId), true);

  assert.deepEqual(await session.correctAssociation({
    documentId: association.documentId, faceNumber: 1, wrongProfileId: "adult-a"
  }), { state: "rejected" });
  assert.deepEqual(await session.listAssociations(), []);
  assert.equal(session.getSuggestions()[0].faces[0].confirmedProfileId, null);
  await assert.rejects(session.correctAssociation({
    documentId: association.documentId, faceNumber: 1, wrongProfileId: "adult-a"
  }), error => error.code === "association-unavailable");

  // Correction prioritaire : un visage rejeté n'est plus proposé du tout par une réanalyse.
  await run();
  const [rerun] = session.getSuggestions().filter(photo => photo.photoId === "doc-1");
  assert.equal(rerun.faces[0].status, "unknown");
  assert.deepEqual(rerun.faces[0].candidates, []);
  assert.equal(vault.state.associations.some(item => item.state === "rejected" && item.profileId === "adult-a"), true);

  await session.startSuggestions([photoDescriptor("doc-2", async () => fixtureFile(3))], { noMinorsConfirmed: true });
  await session.confirmSuggestion("doc-2", 1, "adult-b");
  const [second] = await session.listAssociations();
  assert.deepEqual(await session.correctAssociation({
    documentId: second.documentId, faceNumber: 1, wrongProfileId: "adult-b", rightProfileId: "adult-a"
  }), { state: "corrected", profileId: "adult-a" });
  assert.deepEqual((await session.listAssociations()).map(item => item.profileId), ["adult-a"]);
  await assert.rejects(session.correctAssociation({
    documentId: second.documentId, faceNumber: 1, wrongProfileId: "adult-a", rightProfileId: "unknown-age"
  }), error => error.code === "profile-not-authorized");

  assert.equal(await session.removeAssociation(second.documentId, 1), true);
  assert.deepEqual(await session.listAssociations(), []);
});

test("refuser une proposition n'écrit aucune association et n'est plus proposé pour le meilleur candidat", async () => {
  const { session, vault } = await enrolled({}, ["adult-a", "adult-b"]);
  const run = () => session.startSuggestions([photoDescriptor("doc-1")], { noMinorsConfirmed: true });
  await run();
  const [photo] = session.getSuggestions();
  const best = photo.faces[0].candidates[0].profileId;
  assert.deepEqual(await session.rejectSuggestion(photo.photoId, 1), { photoId: photo.photoId, faceNumber: 1, dismissed: true });
  assert.equal(session.getSuggestions()[0].faces[0].dismissed, true);
  assert.deepEqual(await session.listAssociations(), []);
  assert.equal(vault.state.associations.every(item => item.state === "rejected"), true);
  await assert.rejects(session.confirmSuggestion(photo.photoId, 1, best), error => error.code === "suggestion-unavailable");
  await assert.rejects(session.rejectSuggestion(photo.photoId, 1), error => error.code === "suggestion-unavailable");

  await run();
  const [rerun] = session.getSuggestions();
  assert.equal(rerun.faces[0].status, "unknown");
  assert.deepEqual(rerun.faces[0].candidates, []);
  assert.equal(vault.state.associations.some(item => item.state === "rejected" && item.profileId === best), true);
});

const photoWith = (id, marker) => photoDescriptor(id, async () => fixtureFile(marker));

test("D-R6 : les photos analysées sont mémorisées par empreinte, même après annulation, et oubliées à la réanalyse globale", async () => {
  const { session, vault } = await enrolled({ automatic: false });
  await session.startSuggestions([photoWith("p1", 11), photoWith("p2", 12)], { noMinorsConfirmed: true });
  const hashes = await session.getAnalyzedPhotoHashes();
  assert.equal(hashes.length, 2);
  assert.ok(hashes.every(hash => /^[0-9a-f]{64}$/.test(hash)));
  assert.equal(session.getLastAnalysis().analyzedPhotosRecorded, true);
  assert.equal(/p1|p2/.test(JSON.stringify(vault.state.analyzed)), false);

  await session.startSuggestions([photoWith("p1-reimport", 11)], { noMinorsConfirmed: true });
  assert.equal((await session.getAnalyzedPhotoHashes()).length, 2);

  assert.equal(await session.forgetAnalyzedPhotos(), true);
  assert.deepEqual(await session.getAnalyzedPhotoHashes(), []);
});

test("D-R6 : « Tout supprimer » purge aussi les empreintes des photos analysées", async () => {
  const { session } = await enrolled({ automatic: false });
  await session.startSuggestions([photoWith("p1", 11)], { noMinorsConfirmed: true });
  assert.equal((await session.getAnalyzedPhotoHashes()).length, 1);
  await session.purge();
  assert.deepEqual(await session.getAnalyzedPhotoHashes(), []);
});

test("palier 1 : association automatique écrite avec provenance, confiance et analyse ; sans accord l'écriture est désactivée", async () => {
  const scores = { value: [{ profileId: "adult-a", score: 0.7 }, { profileId: "adult-b", score: 0.5 }] };
  const { session, vault } = await enrolled({ automatic: true, candidatesFor: () => scores.value }, ["adult-a", "adult-b"]);
  const summary = await session.startSuggestions([photoWith("p1", 11), photoWith("p2", 12)], { noMinorsConfirmed: true });
  assert.equal(summary.analysis.automatic, 2);
  assert.equal(vault.state.associations.length, 2);
  assert.ok(vault.state.associations.every(item => item.source === "auto" && item.confidence === "high" && item.analysisId === "analysis-1"));
  assert.equal(session.getSuggestions()[0].faces[0].status, "identified");
  assert.equal("score" in vault.state.associations[0], false);
  assert.deepEqual((await session.listAnalyses()).map(item => [item.analysisId, item.automatic]), [["analysis-1", 2]]);

  const off = await enrolled({ automatic: false, candidatesFor: () => scores.value }, ["adult-a", "adult-b"]);
  await off.session.startSuggestions([photoWith("p1", 11)], { noMinorsConfirmed: true });
  assert.equal(off.vault.state.associations.length, 0);
  assert.equal(off.session.getSuggestions()[0].faces[0].status, "suggestion");
});

test("D-R7 : les propositions « Plus tard » sont conservées sans score, restaurées après redémarrage et retirées une fois traitées", async () => {
  const scores = [{ profileId: "adult-a", score: 0.5 }, { profileId: "adult-b", score: 0.4 }];
  const first = await enrolled({ automatic: true, candidatesFor: () => scores }, ["adult-a", "adult-b"]);
  const { vault } = first;
  await first.session.startSuggestions([photoWith("p1", 11), photoWith("p2", 12)], { noMinorsConfirmed: true });
  assert.equal(first.session.getLastAnalysis().pendingPersisted, true);
  assert.equal(vault.state.pending.length, 2);
  assert.ok(vault.state.pending.every(item => /^[0-9a-f]{64}$/.test(item.documentId) && item.profileId === "adult-a" && item.confidence === "medium"));
  assert.equal(/score|0\.5/.test(JSON.stringify(vault.state.pending)), false);

  // Redémarrage : nouvelle session sur le même coffre ; une photo est encore dans l'inventaire, l'autre non.
  const second = setup({ vault });
  await second.session.authorizeProfile("adult-a", { individuallyAuthorized: true });
  const knownHash = vault.state.pending[0].documentId;
  const restored = await second.session.restorePending({ resolvePhotoId: hash => (hash === knownHash ? "doc-known" : null) });
  assert.equal(restored, 2);
  const [group] = second.session.getReviewGroups();
  assert.equal(group.profileId, "adult-a");
  assert.deepEqual(group.items.map(item => item.photoId).sort(), ["doc-known", `hash:${vault.state.pending[1].documentId}`].sort());
  assert.deepEqual(group.items.map(item => item.confidence), ["medium", "medium"]);

  // « Plus tard » : fermer l'écran ne retire rien ; confirmer avec une exclusion retire les deux propositions.
  assert.equal(vault.state.pending.length, 2);
  const excluded = group.items.slice(0, 1);
  const { confirmed, rejected } = await second.session.confirmGroup("adult-a", { exclude: excluded });
  assert.deepEqual([confirmed, rejected], [1, 1]);
  assert.deepEqual(vault.state.pending, []);
  assert.deepEqual(second.session.getReviewGroups(), []);

  // Une proposition déjà décidée n'est pas restaurée.
  vault.state.pending.push({ documentId: knownHash, faceNumber: 1, profileId: "adult-a", confidence: "medium" });
  const third = setup({ vault });
  await third.session.authorizeProfile("adult-a", { individuallyAuthorized: true });
  assert.equal(await third.session.restorePending(), 0);
  assert.deepEqual(vault.state.pending, []);
});

test("palier 2 : propositions regroupées par personne, validation groupée avec exclusion ; palier 3 : inconnu", async () => {
  let current = [{ profileId: "adult-a", score: 0.5 }, { profileId: "adult-b", score: 0.4 }];
  const { session, vault } = await enrolled({ automatic: true, candidatesFor: () => current }, ["adult-a", "adult-b"]);
  const summary = await session.startSuggestions([photoWith("p1", 11), photoWith("p2", 12), photoWith("p3", 13)], { noMinorsConfirmed: true });
  assert.equal(summary.analysis.review, 3);
  assert.equal(vault.state.associations.length, 0);
  const [group] = session.getReviewGroups();
  assert.equal(group.profileId, "adult-a");
  assert.equal(group.items.length, 3);

  const result = await session.confirmGroup("adult-a", { exclude: [{ photoId: "p3", faceNumber: 1 }] });
  assert.deepEqual(result, { confirmed: 2, rejected: 1 });
  assert.deepEqual(vault.state.associations.map(item => [item.state ?? "active", item.source]).sort(),
    [["active", "confirmed"], ["active", "confirmed"], ["rejected", "corrected"]]);
  assert.deepEqual(session.getReviewGroups(), []);

  current = [{ profileId: "adult-a", score: 0.3 }, { profileId: "adult-b", score: 0.1 }];
  const unknown = await session.startSuggestions([photoWith("p4", 14)], { noMinorsConfirmed: true });
  assert.equal(unknown.analysis.unknown, 1);
  assert.equal(session.getSuggestions().find(photo => photo.photoId === "p4").faces[0].status, "unknown");
});

test("une marge insuffisante empêche le palier 1 et les corrections priment sur la réanalyse", async () => {
  let current = [{ profileId: "adult-a", score: 0.7 }, { profileId: "adult-b", score: 0.65 }];
  const { session, vault } = await enrolled({ automatic: true, candidatesFor: () => current }, ["adult-a", "adult-b"]);
  const first = await session.startSuggestions([photoWith("p1", 11)], { noMinorsConfirmed: true });
  assert.equal(first.analysis.automatic, 0);
  assert.equal(first.analysis.review, 1);

  current = [{ profileId: "adult-a", score: 0.8 }, { profileId: "adult-b", score: 0.2 }];
  await session.startSuggestions([photoWith("p1", 11), photoWith("p2", 12)], { noMinorsConfirmed: true });
  const [mine] = (await session.listAssociations()).filter(item => item.analysisId === "analysis-2");
  assert.ok(mine);
  const result = await session.correctAssociations({
    items: (await session.listAssociations()).map(({ documentId, faceNumber }) => ({ documentId, faceNumber })),
    wrongProfileId: "adult-a"
  });
  assert.deepEqual(result, { corrected: 0, rejected: 2 });
  assert.deepEqual(await session.listAssociations(), []);

  const again = await session.startSuggestions([photoWith("p1", 11), photoWith("p2", 12)], { noMinorsConfirmed: true });
  assert.equal(again.analysis.automatic, 0);
  assert.equal(again.analysis.preserved, 2);
  assert.equal(vault.state.associations.every(item => item.state === "rejected"), true);
});

test("réanalyse : une identification automatique périmée est retirée, une confirmation est conservée, une analyse peut être annulée", async () => {
  let current = [{ profileId: "adult-a", score: 0.8 }, { profileId: "adult-b", score: 0.2 }];
  const { session, vault } = await enrolled({ automatic: true, candidatesFor: () => current }, ["adult-a", "adult-b"]);
  await session.startSuggestions([photoWith("p1", 11), photoWith("p2", 12)], { noMinorsConfirmed: true });
  const [, second] = await session.listAssociations();
  await session.correctAssociations({
    items: [{ documentId: second.documentId, faceNumber: 1 }], wrongProfileId: "adult-a", rightProfileId: "adult-b"
  });
  assert.equal((await session.listAssociations()).find(item => item.documentId === second.documentId).source, "corrected");

  current = [{ profileId: "adult-a", score: 0.2 }, { profileId: "adult-b", score: 0.1 }];
  const rerun = await session.startSuggestions([photoWith("p1", 11), photoWith("p2", 12)], { noMinorsConfirmed: true });
  assert.equal(rerun.analysis.preserved, 1);
  assert.equal(rerun.analysis.replaced, 1);
  const remaining = await session.listAssociations();
  assert.deepEqual(remaining.map(item => [item.profileId, item.source]), [["adult-b", "corrected"]]);

  current = [{ profileId: "adult-a", score: 0.8 }, { profileId: "adult-b", score: 0.2 }];
  await session.startSuggestions([photoWith("p5", 15), photoWith("p6", 16)], { noMinorsConfirmed: true });
  assert.equal((await session.listAssociations()).length, 3);
  assert.deepEqual(await session.cancelAnalysis("analysis-3"), { removed: 2 });
  assert.deepEqual((await session.listAssociations()).map(item => item.source), ["corrected"]);
  assert.equal(vault.state.associations.length, 1);
});

test("Famille : état par membre, retrait des références sans retrait de l'autorisation, remplacement de référence", async () => {
  const { session } = await enrolled({ automatic: true }, ["adult-a"]);
  const [status] = (await session.getMemberStatuses()).filter(item => item.id === "adult-a");
  assert.deepEqual(status, { id: "adult-a", name: "Synthetic adult", authorization: "active", references: 1, identified: 0 });
  const replaced = await session.replaceReference({ profileId: "adult-a", file: fixtureFile(1), noMinorsConfirmed: true });
  assert.equal(replaced.removed, 0);
  assert.deepEqual(await session.removeReferences("adult-a"), { removed: 1 });
  const [after] = (await session.getMemberStatuses()).filter(item => item.id === "adult-a");
  assert.equal(after.references, 0);
  assert.equal(after.authorization, "active");
});

test("une réanalyse à l'identique ne compte aucune identification modifiée", async () => {
  const scores = [{ profileId: "adult-a", score: 0.8 }, { profileId: "adult-b", score: 0.2 }];
  const { session } = await enrolled({ automatic: true, candidatesFor: () => scores }, ["adult-a", "adult-b"]);
  await session.startSuggestions([photoWith("p1", 11), photoWith("p2", 12)], { noMinorsConfirmed: true });
  const again = await session.startSuggestions([photoWith("p1", 11), photoWith("p2", 12)], { noMinorsConfirmed: true });
  assert.equal(again.analysis.automatic, 2);
  assert.equal(again.analysis.replaced, 0);
});

test("la description d'une révocation distingue références, identifications et corrections", async () => {
  const scores = [{ profileId: "adult-a", score: 0.8 }, { profileId: "adult-b", score: 0.2 }];
  const { session } = await enrolled({ automatic: true, candidatesFor: () => scores }, ["adult-a", "adult-b"]);
  await session.startSuggestions([photoWith("p1", 11), photoWith("p2", 12), photoWith("p3", 13)], { noMinorsConfirmed: true });
  const [first, second] = await session.listAssociations();
  await session.correctAssociations({ items: [{ documentId: first.documentId, faceNumber: 1 }], wrongProfileId: "adult-a" });
  await session.correctAssociations({ items: [{ documentId: second.documentId, faceNumber: 1 }], wrongProfileId: "adult-a", rightProfileId: "adult-b" });
  assert.deepEqual(await session.describeWithdrawal("adult-a"), { references: 1, identifications: 1, corrections: 1 });
  assert.deepEqual(await session.describeWithdrawal("adult-b"), { references: 1, identifications: 0, corrections: 1 });
  assert.deepEqual(await session.describeWithdrawal(), { references: 2, identifications: 1, corrections: 2 });
});
