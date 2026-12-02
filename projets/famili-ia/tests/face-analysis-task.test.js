import assert from "node:assert/strict";
import test from "node:test";
import { runFaceAnalysisTask } from "../face-analysis-task.js";

function syntheticItems(count) {
  return Array.from({ length: count }, (_, index) => ({ id: `synthetic-${index + 1}` }));
}

test("processes 50 synthetic items sequentially and streams progress and results", async () => {
  const items = syntheticItems(50);
  const results = [];
  const progress = [];
  let active = 0;
  let maxActive = 0;

  const summary = await runFaceAnalysisTask({
    items,
    analyzeItem: async item => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      await Promise.resolve();
      active -= 1;
      return { status: "unknown", itemId: item.id };
    },
    signal: new AbortController().signal,
    onResult: result => results.push(result),
    onProgress: update => progress.push(update)
  });

  assert.deepEqual(summary, { total: 50, completed: 50 });
  assert.equal(maxActive, 1);
  assert.equal(results.length, 50);
  assert.equal(results[49].itemId, "synthetic-50");
  assert.equal(progress.length, 51);
  assert.deepEqual(progress.at(-1), {
    total: 50,
    completed: 50,
    currentItemId: "synthetic-50"
  });
});

test("consumes async item sources one at a time with a declared total", async () => {
  let activeItems = 0;
  let maxActiveItems = 0;
  let producedItems = 0;
  let sourceClosed = false;
  const results = [];

  async function* createItems() {
    try {
      for (let index = 0; index < 3; index += 1) {
        activeItems += 1;
        producedItems += 1;
        maxActiveItems = Math.max(maxActiveItems, activeItems);
        try {
          yield { id: `stream-${index + 1}` };
        } finally {
          activeItems -= 1;
        }
      }
    } finally {
      sourceClosed = true;
    }
  }

  const summary = await runFaceAnalysisTask({
    items: createItems(),
    totalItems: 3,
    analyzeItem: async item => {
      await Promise.resolve();
      return { itemId: item.id };
    },
    signal: new AbortController().signal,
    onResult: result => results.push(result)
  });

  assert.deepEqual(summary, { total: 3, completed: 3 });
  assert.equal(producedItems, 3);
  assert.equal(maxActiveItems, 1);
  assert.equal(activeItems, 0);
  assert.equal(sourceClosed, true);
  assert.deepEqual(results.map(({ itemId }) => itemId), ["stream-1", "stream-2", "stream-3"]);
});

test("does not request another streamed item after cancellation", async () => {
  const controller = new AbortController();
  let producedItems = 0;
  let sourceClosed = false;

  async function* createItems() {
    try {
      for (let index = 0; index < 3; index += 1) {
        producedItems += 1;
        yield { id: `cancel-stream-${index + 1}` };
      }
    } finally {
      sourceClosed = true;
    }
  }

  await assert.rejects(runFaceAnalysisTask({
    items: createItems(),
    totalItems: 3,
    analyzeItem: async () => ({ status: "unknown" }),
    signal: controller.signal,
    onResult: () => {},
    onProgress: update => {
      if (update.completed === 1) controller.abort();
    }
  }), { name: "AbortError" });

  assert.equal(producedItems, 1);
  assert.equal(sourceClosed, true);
});

test("rejects streamed sources that do not match their declared total", async () => {
  const common = {
    analyzeItem: async item => ({ itemId: item.id }),
    signal: new AbortController().signal,
    onResult: () => {}
  };

  async function* oneItem() {
    yield { id: "stream-one" };
  }
  await assert.rejects(runFaceAnalysisTask({
    ...common,
    items: oneItem(),
    totalItems: 2
  }), /moins d'éléments/);

  async function* twoItems() {
    yield { id: "stream-one" };
    yield { id: "stream-two" };
  }
  let processedItems = 0;
  await assert.rejects(runFaceAnalysisTask({
    ...common,
    items: twoItems(),
    totalItems: 1,
    analyzeItem: async item => {
      processedItems += 1;
      return { itemId: item.id };
    }
  }), /plus d'éléments/);
  assert.equal(processedItems, 1);
});

test("stops between items when the task is cancelled", async () => {
  const controller = new AbortController();
  const processed = [];
  const results = [];

  await assert.rejects(runFaceAnalysisTask({
    items: syntheticItems(3),
    analyzeItem: async item => {
      processed.push(item.id);
      return { status: "unknown" };
    },
    signal: controller.signal,
    onResult: result => results.push(result),
    onProgress: update => {
      if (update.completed === 1) controller.abort();
    }
  }), { name: "AbortError" });

  assert.deepEqual(processed, ["synthetic-1"]);
  assert.equal(results.length, 1);
});

test("passes the cancellation signal to the analyzer and discards late results", async () => {
  const controller = new AbortController();
  let receivedSignal;
  const results = [];

  await assert.rejects(runFaceAnalysisTask({
    items: syntheticItems(1),
    analyzeItem: async (_item, { signal }) => {
      receivedSignal = signal;
      controller.abort();
      return { status: "candidate" };
    },
    signal: controller.signal,
    onResult: result => results.push(result)
  }), { name: "AbortError" });

  assert.equal(receivedSignal, controller.signal);
  assert.equal(results.length, 0);
});

test("propagates analyzer errors without reporting a successful result", async () => {
  const failure = new Error("synthetic analyzer failed");
  const results = [];
  let attempted = 0;

  await assert.rejects(runFaceAnalysisTask({
    items: syntheticItems(2),
    analyzeItem: async () => {
      attempted += 1;
      throw failure;
    },
    signal: new AbortController().signal,
    onResult: result => results.push(result)
  }), error => error === failure);

  assert.equal(attempted, 1);
  assert.equal(results.length, 0);
});

test("rejects duplicate item identifiers and missing result handlers", async () => {
  const common = {
    analyzeItem: async () => ({ status: "unknown" }),
    signal: new AbortController().signal,
    onResult: () => {}
  };
  await assert.rejects(runFaceAnalysisTask({
    ...common,
    items: [{ id: "duplicate" }, { id: "duplicate" }]
  }), /double/);
  await assert.rejects(runFaceAnalysisTask({
    ...common,
    items: syntheticItems(1),
    onResult: undefined
  }), /récepteur de résultats/);
});
