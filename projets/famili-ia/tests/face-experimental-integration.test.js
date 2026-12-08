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

function setup({ beforeExtract = async () => {} } = {}) {
  const members = [
    { id: "adult-a", name: "Synthetic adult", birthDate: "1990-05-10" },
    { id: "minor-a", name: "Synthetic minor", birthDate: "2015-05-10" },
    { id: "unknown-age", name: "Synthetic unknown" }
  ];
  const prompts = [];
  const counters = { modelLoads: 0 };
  const generatedTemplateValues = [];
  const matchingVectors = [];
  const session = createFaceExperimentalSession({
    members,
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
            faces: [{ faceId: "synthetic-worker-id", match: { status: "candidate", profileId: "adult-a", score: 0.99 } }]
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
  return { session, members, prompts, counters, generatedTemplateValues, matchingVectors };
}

test("les profils d'âge inconnu ou mineurs sont exclus; la garde adulte est stricte", () => {
  assert.equal(FACE_EXPERIMENTAL_DEFAULT_ENABLED, false);
  assert.equal(isDeclaredAdult({ birthDate: "2008-01-01" }, new Date(now())), true);
  assert.equal(isDeclaredAdult({ birthDate: "2008-01-02" }, new Date(now())), false);
  assert.equal(isDeclaredAdult({ birthDate: "2015-01-01" }, new Date(now())), false);
  assert.equal(isDeclaredAdult({ birthDate: "invalid" }, new Date(now())), false);
  assert.equal(isDeclaredAdult({}, new Date(now())), false);
});

test("l'autorisation et l'enrôlement demandent des confirmations distinctes et utilisent FACE-021", async () => {
  const { session, members, prompts, generatedTemplateValues } = setup();
  assert.throws(
    () => createFaceExperimentalSession({ config: FACE_EXPERIMENTAL_CONFIG, ask: async () => "granted" }),
    error => error.code === "disabled"
  );
  assert.deepEqual(session.getEligibleProfiles(), [{ id: "adult-a", name: "Synthetic adult" }]);
  assert.throws(
    () => session.authorizeProfile("adult-a", { individuallyAuthorized: false }),
    error => error.code === "individual-authorization-required"
  );
  assert.throws(
    () => session.authorizeProfile("minor-a", { individuallyAuthorized: true }),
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
  assert.deepEqual(session.getReferenceProfiles(), []);

  await session.enrollReference({
    profileId: "adult-a",
    file: fixtureFile(1),
    noMinorsConfirmed: true
  });
  assert.deepEqual(session.getReferenceProfiles(), [{ id: "adult-a", name: "Synthetic adult" }]);
  assert.ok(generatedTemplateValues[0].every(value => value === 0));
  assert.deepEqual(members[0], {
    id: "adult-a",
    name: "Synthetic adult",
    birthDate: "1990-05-10"
  });
  assert.equal(JSON.stringify(members).includes(FACE_EXPERIMENTAL_ENGINE_ID), false);
});

test("les suggestions restent anonymisées et la confirmation et la purge sont volatiles", async () => {
  const { session, counters, matchingVectors } = setup();
  await session.authorizeProfile("adult-a", { individuallyAuthorized: true });
  await session.enrollReference({
    profileId: "adult-a",
    file: fixtureFile(1),
    noMinorsConfirmed: true
  });
  await session.startSuggestions([fixtureFile(1)], { noMinorsConfirmed: true });

  const [photo] = session.getSuggestions();
  assert.equal(photo.photoId, "photo-1");
  assert.deepEqual(photo.faces, [{
    faceNumber: 1,
    status: "suggestion",
    profileId: "adult-a",
    confirmed: false
  }]);
  assert.equal(JSON.stringify(photo).includes("score"), false);
  assert.equal(JSON.stringify(photo).includes("synthetic-worker-id"), false);
  assert.ok(matchingVectors.length > 0);
  assert.ok(matchingVectors.flat().every(value => value === 0));
  assert.deepEqual(session.confirmSuggestion(photo.photoId, 1), {
    photoId: "photo-1",
    faceNumber: 1,
    profileId: "adult-a",
    confirmed: true
  });
  assert.equal(session.getSuggestions()[0].faces[0].confirmed, true);
  assert.equal(counters.modelLoads, 2);

  assert.deepEqual(await session.purge(), { removedTemplates: 1, removedSuggestions: 1 });
  assert.deepEqual(session.getSuggestions(), []);
  assert.deepEqual(session.getAuthorizedProfiles(), []);
  assert.deepEqual(session.getReferenceProfiles(), []);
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
  assert.deepEqual(await purge, { removedTemplates: 0, removedSuggestions: 0 });
  assert.deepEqual(session.getAuthorizedProfiles(), []);
  assert.deepEqual(session.getReferenceProfiles(), []);
});
