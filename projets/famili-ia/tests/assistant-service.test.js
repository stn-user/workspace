import assert from "node:assert/strict";
import test from "node:test";
import { IndexSession } from "../index-session.js";
import { createAssistantService } from "../assistant-service.js";
import { LocalQwenError } from "../assistant-local-qwen.js";

const QUESTION = "Quel est le montant de la piscine ?";
const FACT = "Montant total : 321 euros TTC";

function createDocument() {
  return { id: "pool-invoice", name: "Facture piscine.txt", isLocal: true, content: `Facture fictive\n${FACT}` };
}

function createSession(documents) {
  const session = new IndexSession();
  for (const document of documents) session.trustExtractedContent(document, [document.content]);
  return session;
}

function setup({ qwen, memory, documents = [createDocument()] } = {}) {
  const session = createSession(documents);
  const errors = [];
  const service = createAssistantService({
    session,
    getDocuments: () => documents,
    rankExamples: () => [],
    memory,
    qwen,
    logger: { error: (...args) => errors.push(args) }
  });
  return { service, session, documents, errors };
}

const answeredByModel = {
  status: "answered",
  answer: "321 euros",
  claims: [{ text: "Le montant est de 321 euros TTC.", citations: [{ evidenceId: "evidence-1", quote: FACT }] }]
};

test("without a model, the service answers from the shared index and emits no phase but idle", async () => {
  const { service } = setup();
  const phases = [];
  const result = await service.ask(QUESTION, { onPhase: phase => phases.push(phase) });
  assert.equal(result.outcome, "answered");
  assert.equal(result.statusMessage, "Réponse affichée dans la conversation.");
  assert.equal(result.response.matches[0].exactFact, FACT);
  assert.deepEqual(phases, ["idle"]);
  assert.equal(service.isBusy(), false);
});

test("with no personal file, the service falls back to isolated examples", async () => {
  const session = new IndexSession();
  const service = createAssistantService({ session, getDocuments: () => [], rankExamples: () => [] });
  const result = await service.ask(QUESTION);
  assert.equal(result.outcome, "answered");
  assert.deepEqual(result.response.matches, []);
});

test("the model only receives verified evidence and its cited answer replaces the label", async () => {
  const calls = [];
  const { service } = setup({
    qwen: {
      isSupported: () => true,
      generate: async input => { calls.push(input); return answeredByModel; }
    }
  });
  const phases = [];
  const result = await service.ask(QUESTION, { onPhase: phase => phases.push(phase) });
  assert.equal(result.outcome, "answered");
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].evidence.map(item => item.text), [FACT]);
  assert.equal(result.response.label, "RÉPONSE QWEN3 LOCALE · CITATIONS CONTRÔLÉES");
  assert.equal(result.response.modelAnswer.displayText, "Le montant est de 321 euros TTC.");
  assert.deepEqual(result.response.matches[0].modelQuotes, [FACT]);
  assert.deepEqual(phases, ["generating", "idle"]);
});

test("a model failure keeps the deterministic answer and reports it explicitly", async () => {
  let failures = 0;
  const { service, errors } = setup({
    qwen: {
      isSupported: () => true,
      generate: async () => { throw new LocalQwenError("Sortie invalide."); },
      onFailure: () => { failures += 1; }
    }
  });
  const result = await service.ask(QUESTION);
  assert.equal(result.outcome, "answered");
  assert.equal(result.response.modelAnswer, undefined);
  assert.equal(result.statusMessage, "Qwen3 local n’a pas répondu : Sortie invalide. Réponse issue des règles locales.");
  assert.equal(failures, 1);
  assert.equal(errors.length, 1);
});

test("an unready model, an overlong question and missing evidence never call the model", async () => {
  let calls = 0;
  const generate = async () => { calls += 1; return answeredByModel; };
  const blocked = setup({ qwen: { isSupported: () => true, generate, getBlockedMessage: () => "Qwen3 mobile · vérification requise." } });
  assert.equal((await blocked.service.ask(QUESTION)).statusMessage,
    "Qwen3 mobile · vérification requise. Réponse issue des règles locales.");

  const long = setup({ qwen: { isSupported: () => true, generate } });
  assert.match((await long.service.ask(`${QUESTION} ${"a".repeat(500)}`)).statusMessage, /dépasse la limite de 500 caractères/);

  const noEvidence = setup({ qwen: { isSupported: () => true, generate }, documents: [] });
  assert.match((await noEvidence.service.ask(QUESTION)).statusMessage, /aucun extrait textuel vérifié et pertinent/);
  assert.equal(calls, 0);
});

test("a second question while one is running is refused, and cancel() aborts generation", async () => {
  let release;
  const { service } = setup({
    qwen: {
      isSupported: () => true,
      generate: ({ signal }) => new Promise((resolve, reject) => {
        release = resolve;
        signal.addEventListener("abort", () => reject(new LocalQwenError("annulée")), { once: true });
      })
    }
  });
  const pending = service.ask(QUESTION);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(service.isBusy(), true);
  const second = await service.ask("Autre question ?");
  assert.equal(second.outcome, "busy");
  assert.equal(service.cancel(), true);
  const result = await pending;
  assert.equal(result.outcome, "cancelled");
  assert.equal(result.response, undefined);
  assert.equal(service.isBusy(), false);
  assert.equal(service.cancel(), false);
  assert.equal(typeof release, "function");
});

test("a source changed during generation yields a stale outcome and no answer", async () => {
  const { service, documents } = setup({
    qwen: {
      isSupported: () => true,
      generate: async () => {
        documents[0].content = `Facture fictive\nMontant total : 999 euros`;
        return answeredByModel;
      }
    }
  });
  const result = await service.ask(QUESTION);
  assert.equal(result.outcome, "stale");
  assert.equal(result.response, undefined);
  assert.match(result.statusMessage, /Une source a changé pendant la génération/);
});

test("abortIfStale only cancels a running request whose context is outdated", async () => {
  let rejectGeneration;
  const { service, documents } = setup({
    qwen: {
      isSupported: () => true,
      generate: ({ signal }) => new Promise((_, reject) => {
        rejectGeneration = reject;
        signal.addEventListener("abort", () => reject(new LocalQwenError("annulée")), { once: true });
      })
    }
  });
  assert.equal(service.abortIfStale(), false);
  const pending = service.ask(QUESTION);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(service.abortIfStale(), false);
  documents[0].content = "Facture fictive\nMontant total : 1 euro";
  assert.equal(service.abortIfStale(), true);
  assert.equal((await pending).outcome, "stale");
  assert.equal(typeof rejectGeneration, "function");
});

test("an unexpected failure is logged and returned as an error outcome", async () => {
  const { service, errors } = setup({
    qwen: { isSupported: () => true, generate: async () => { throw new Error("boom"); } }
  });
  const result = await service.ask(QUESTION);
  assert.equal(result.outcome, "error");
  assert.match(result.statusMessage, /La réponse n’a pas pu être préparée/);
  assert.equal(errors.length, 1);
  assert.equal(service.isBusy(), false);
});

test("the memory adapter answers first without calling the model, or defers to documents", async () => {
  let modelCalls = 0;
  const qwen = { isSupported: () => true, generate: async () => { modelCalls += 1; return answeredByModel; } };
  const answering = setup({
    qwen,
    memory: { answer: async () => ({ label: "SOUVENIRS", answer: "2 photos", matches: [], status: "supported" }) }
  });
  const remembered = await answering.service.ask("Photos de Lucas ?");
  assert.equal(remembered.response.source, "memory");
  assert.equal(remembered.response.label, "SOUVENIRS");
  assert.equal(modelCalls, 0);

  const deferring = setup({ qwen, memory: { answer: async () => null } });
  const fallback = await deferring.service.ask(QUESTION);
  assert.equal(fallback.response.source, undefined);
  assert.equal(modelCalls, 1);
});

test("the service validates its dependencies and questions", async () => {
  assert.throws(() => createAssistantService({}), TypeError);
  assert.throws(() => createAssistantService({ session: new IndexSession(), getDocuments: () => [], memory: {} }), TypeError);
  const { service } = setup();
  await assert.rejects(() => service.ask("   "), TypeError);
});
