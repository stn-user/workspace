import assert from "node:assert/strict";
import test from "node:test";
import { IndexSession } from "../index-session.js";
import { createAssistantService } from "../assistant-service.js";
import { LocalQwenError, generateLocalQwenAnswer } from "../assistant-local-qwen.js";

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
  assert.equal(result.response.label, "RÉPONSE RÉDIGÉE SUR VOTRE APPAREIL · CITATIONS CONTRÔLÉES");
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
  assert.equal(result.statusMessage, "La réponse rédigée n’a pas pu être préparée : Sortie invalide. Réponse issue des règles locales.");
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

test("every answer carries a normalized status and complete evidence", async () => {
  const deterministic = await setup().service.ask(QUESTION);
  const { assistant } = deterministic.response;
  assert.equal(assistant.status, "answered");
  assert.equal(assistant.evidence.length, 1);
  assert.deepEqual(Object.keys(assistant.evidence[0]).sort(),
    ["accountRef", "id", "itemId", "kind", "name", "provenance", "revision", "sourceId", "sourceLink", "text"]);
  assert.equal(assistant.evidence[0].text, FACT);
  assert.equal(assistant.evidence[0].sourceLink.kind, "copy");

  const modelled = await setup({ qwen: { isSupported: () => true, generate: async () => answeredByModel } })
    .service.ask(QUESTION);
  assert.equal(modelled.response.assistant.status, "answered");
  assert.deepEqual(modelled.response.assistant.citations.map(item => item.quote), [FACT]);

  const abstained = await setup({
    qwen: { isSupported: () => true, generate: async () => ({ status: "abstained", answer: "Non établi.", claims: [] }) }
  }).service.ask(QUESTION);
  assert.equal(abstained.response.assistant.status, "no-evidence");

  const unknown = await setup().service.ask("Quel est le numéro de la mutuelle ?");
  assert.equal(unknown.response.assistant.status, "no-evidence");
});

test("a model citation missing from the evidence is refused and the local answer is kept", async () => {
  const { service } = setup({
    qwen: {
      isSupported: () => true,
      generate: async () => ({ ...answeredByModel,
        claims: [{ text: "x", citations: [{ evidenceId: "evidence-9", quote: FACT }] }] })
    }
  });
  const result = await service.ask(QUESTION);
  assert.equal(result.outcome, "answered");
  assert.equal(result.response.modelAnswer, undefined);
  assert.equal(result.response.assistant.status, "answered");
});

test("memory answers need complete evidence to be factual", async () => {
  const proof = { id: "m-1", kind: "annotation", text: "Lucas à Noël 2025", name: "Noël.jpg", sourceId: "local",
    accountRef: null, itemId: "p1", provenance: "Stockage local", revision: "abc",
    sourceLink: { kind: "search", sourceId: "local", accountRef: null, itemId: "p1" } };
  const answer = evidence => setup({ memory: { answer: async () => ({ answer: "1 photo", matches: [], status: "supported", evidence }) } })
    .service.ask("Photos de Lucas ?");
  assert.equal((await answer([proof])).response.assistant.status, "answered");
  assert.equal((await answer([])).response.assistant.status, "no-evidence");
  assert.equal((await answer([{ ...proof, revision: "" }])).response.assistant.status, "no-evidence");
});

test("ambiguous sources, stale revisions and clarifications never yield a factual status", async () => {
  const documents = [
    { id: "a", name: "Facture A piscine.txt", isLocal: true, content: "Montant total : 100 euros" },
    { id: "b", name: "Facture B piscine.txt", isLocal: true, content: "Montant total : 200 euros" }
  ];
  const conflict = await setup({ documents }).service.ask(QUESTION);
  assert.equal(conflict.response.assistant.status, "conflict");
  const clarification = await setup().service.ask("Quel ?");
  assert.equal(clarification.response.assistant.status, "clarification");
  const { normalizeAssistantAnswer } = await import("../assistant-evidence.js");
  const response = (await setup().service.ask(QUESTION)).response;
  assert.equal(normalizeAssistantAnswer(response, { isCurrent: () => false }).status, "stale");
});

test("a multi-document comparison shows every value, conflicts and missing sources", async () => {
  const docs = (...contents) => contents.map((content, index) => ({
    id: `pool-${index}`, name: `Devis piscine ${index + 1}.txt`, isLocal: true, content }));
  const compare = async documents => (await setup({ documents }).service.ask(QUESTION)).response.assistant;

  const divergent = await compare(docs("Montant total : 100 euros", "Montant total : 200 euros"));
  assert.equal(divergent.status, "conflict");
  assert.equal(divergent.comparison.verdict, "divergent");
  assert.deepEqual(divergent.comparison.rows.map(row => row.value), ["Montant total : 100 euros", "Montant total : 200 euros"]);
  assert.ok(divergent.comparison.rows.every(row => divergent.evidence.some(item => item.id === row.evidenceId)));

  const concordant = await compare(docs("Montant total : 100 euros", "Montant total : 100 euros"));
  assert.equal(concordant.status, "answered");
  assert.equal(concordant.comparison.verdict, "concordant");

  const incomplete = await compare(docs("Montant total : 100 euros", "Devis piscine sans montant indiqué"));
  assert.equal(incomplete.comparison.verdict, "incomplete");
  assert.deepEqual(incomplete.comparison.missing, ["Devis piscine 2.txt"]);
  assert.equal(incomplete.comparison.rows[1].value, null);

  assert.equal((await setup().service.ask(QUESTION)).response.assistant.comparison, null);
});

test("when the engine is unsupported, the fallback names the cause and the answer stays sourced", async () => {
  const { service } = setup({ qwen: { isSupported: () => false, describeUnavailable: () => "Ce type d'appareil n'exécute pas de modèle local." } });
  const result = await service.ask(QUESTION);
  assert.equal(result.response.assistant.fallback.reason, "model-absent");
  assert.match(result.response.assistant.fallback.message, /Ce type d'appareil n'exécute pas de modèle local\. Réponse issue des règles locales\./);
  assert.equal(result.response.matches[0].exactFact, FACT);
});

test("each fallback reason is distinguished and never presented as a generated answer", async () => {
  const reasonOf = async (options, question = QUESTION) => {
    const result = await setup(options).service.ask(question);
    assert.equal(result.outcome, "answered");
    assert.equal(result.response.modelAnswer, undefined);
    assert.equal(result.response.assistant.status, "answered");
    return result.response.assistant.fallback?.reason;
  };
  const failing = error => ({ qwen: { isSupported: () => true, generate: async () => { throw error; } } });

  assert.equal(await reasonOf(), "model-absent");
  assert.equal(await reasonOf({ qwen: { isSupported: () => true, getBlockedMessage: () => "Modèle bloqué.",
    generate: async () => answeredByModel } }), "model-blocked");
  assert.equal(await reasonOf(failing(new LocalQwenError("délai", "timeout"))), "timeout");
  assert.equal(await reasonOf(failing(new LocalQwenError("Ollama inaccessible"))), "model-error");
  assert.equal(await reasonOf({ qwen: { isSupported: () => true, generate: async input =>
    generateLocalQwenAnswer(input, { requestRawOutput: async () => "pas du JSON" }) } }), "invalid-output");
  assert.equal(await reasonOf({ qwen: { isSupported: () => true, generate: async () => answeredByModel } },
    `${QUESTION}${" piscine".repeat(80)}`), "question-too-long");
  const generated = await setup({ qwen: { isSupported: () => true, generate: async () => answeredByModel } }).service.ask(QUESTION);
  assert.equal(generated.response.assistant.fallback, null);

  const nothing = await setup({ qwen: { isSupported: () => true, generate: async () => answeredByModel } })
    .service.ask("Quel est le numéro de la mutuelle ?");
  assert.equal(nothing.response.assistant.status, "no-evidence");
  assert.equal(nothing.response.assistant.fallback.reason, "no-admissible-evidence");
});
