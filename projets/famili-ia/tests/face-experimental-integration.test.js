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

function setup({ beforeExtract = async () => {}, vault: suppliedVault } = {}) {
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
          matchingVectors.push(...item.profiles.flatMap(profile => profile.embeddings));
          return {
            faces: [{
              faceId: "synthetic-worker-id",
              match: {
                status: "unknown",
                reason: "below-threshold",
                candidates: [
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
    async clear() {
      const removedTemplates = state.templates.length;
      const removedAssociations = state.associations.length;
      state.templates = [];
      state.associations = [];
      return { removedTemplates, removedAssociations };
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
