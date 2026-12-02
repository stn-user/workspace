import { expect, test } from "@playwright/test";

test("50 images synthétiques passent par YuNet/SFace et l'annulation arrête le lot", async ({ page }) => {
  test.setTimeout(180_000);
  const externalRequests = [];
  page.on("request", request => {
    const url = new URL(request.url());
    const isLoopback = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(url.hostname);
    if (url.origin !== "http://127.0.0.1:4173" && !isLoopback) {
      externalRequests.push(request.url());
    }
  });
  await page.goto("/");

  const output = await page.evaluate(async () => {
    const [{ runFaceAnalysisTask }, { createSyntheticFaceImage, duplicateSyntheticImageHorizontally }] = await Promise.all([
      import("/face-analysis-task.js"),
      import("/tests/fixtures/synthetic-face-image.js")
    ]);
    const worker = new Worker("/tests/e2e/face-onnx-engine.worker.js", { type: "module" });
    function waitForMessage(worker, predicate, signal) {
      return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => finish(new Error("Le worker ONNX a expiré.")), 60_000);
        const onMessage = ({ data }) => {
          if (data?.type === "error") {
            finish(new Error(`${data.error?.name}: ${data.error?.message}`));
          } else if (predicate(data)) {
            finish(null, data);
          }
        };
        const onError = event => finish(new Error(event.message || "Le worker ONNX a échoué."));
        const onAbort = () => {
          worker.terminate();
          finish(new DOMException("Analyse photo arrêtée.", "AbortError"));
        };
        function finish(error, value) {
          clearTimeout(timeout);
          worker.removeEventListener("message", onMessage);
          worker.removeEventListener("error", onError);
          signal?.removeEventListener("abort", onAbort);
          if (error) reject(error);
          else resolve(value);
        }
        worker.addEventListener("message", onMessage);
        worker.addEventListener("error", onError);
        signal?.addEventListener("abort", onAbort, { once: true });
        if (signal?.aborted) onAbort();
      });
    }

    function createSyntheticImage(seed) {
      const width = 160;
      const height = 160;
      const data = new Uint8ClampedArray(width * height * 4);
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
          const offset = (y * width + x) * 4;
          data[offset] = (x * 17 + y * 3 + seed) % 256;
          data[offset + 1] = (x * 5 + y * 11 + seed * 3) % 256;
          data[offset + 2] = (x * 7 + y * 13 + seed * 5) % 256;
          data[offset + 3] = 255;
        }
      }
      return { width, height, data };
    }

    function analyzeItem(item, { signal }) {
      const result = waitForMessage(
        worker,
        data => data?.type === "result" && data.itemId === item.id,
        signal
      );
      worker.postMessage({
        type: "analyze",
        itemId: item.id,
        synthetic: true,
        image: item.image
      }, [item.image.data.buffer]);
      return result;
    }

    async function testInFlightCancellation() {
      const inFlightWorker = new Worker("/tests/e2e/face-onnx-engine.worker.js", { type: "module" });
      const controller = new AbortController();
      let inferenceStarted = false;
      let resultCount = 0;
      inFlightWorker.addEventListener("message", ({ data }) => {
        if (data?.type === "inference-started" && data.itemId === "cancel-during-inference") {
          inferenceStarted = true;
          controller.abort();
        }
        if (data?.type === "result" && data.itemId === "cancel-during-inference") {
          resultCount += 1;
        }
      });

      try {
        const ready = waitForMessage(inFlightWorker, data => data?.type === "ready");
        inFlightWorker.postMessage({ type: "initialize", detectorThreshold: 0.3 });
        await ready;
        const outcome = await runFaceAnalysisTask({
          items: [{
            id: "cancel-during-inference",
            image: duplicateSyntheticImageHorizontally(createSyntheticFaceImage())
          }],
          analyzeItem(item, { signal }) {
            const result = waitForMessage(
              inFlightWorker,
              data => data?.type === "result" && data.itemId === item.id,
              signal
            );
            inFlightWorker.postMessage({
              type: "analyze",
              itemId: item.id,
              synthetic: true,
              image: item.image
            }, [item.image.data.buffer]);
            return result;
          },
          signal: controller.signal,
          onResult() {}
        }).then(
          () => ({ errorName: null }),
          error => ({ errorName: error.name })
        );
        return {
          inferenceStarted,
          errorName: outcome.errorName,
          resultCount
        };
      } finally {
        inFlightWorker.terminate();
      }
    }

    try {
      const ready = waitForMessage(worker, data => data?.type === "ready");
      worker.postMessage({ type: "initialize", detectorThreshold: 0.3 });
      await ready;

      let resultCount = 0;
      let detectionCount = 0;
      let embeddingCount = 0;
      let finiteEmbeddingCount = 0;
      let positiveResult = null;
      let lastProgress = null;
      async function* createSyntheticItems() {
        for (let index = 0; index < 50; index += 1) {
          yield {
            id: index === 0 ? "synthetic-face-pair" : `synthetic-${index + 1}`,
            image: index === 0
              ? duplicateSyntheticImageHorizontally(createSyntheticFaceImage())
              : createSyntheticImage(index)
          };
        }
      }

      const summary = await runFaceAnalysisTask({
        items: createSyntheticItems(),
        totalItems: 50,
        analyzeItem,
        signal: new AbortController().signal,
        onResult({ itemId, result }) {
          resultCount += 1;
          detectionCount += result.detectionCount;
          embeddingCount += result.embeddingCount;
          finiteEmbeddingCount += result.finiteEmbeddingCount;
          if (itemId === "synthetic-face-pair") {
            positiveResult = {
              detectionCount: result.detectionCount,
              faceCenters: result.faceCenters,
              embeddingCount: result.embeddingCount,
              finiteEmbeddingCount: result.finiteEmbeddingCount,
              syntheticMatch: result.syntheticMatch,
              emptyReferenceMatch: result.emptyReferenceMatch,
              ambiguousMatch: result.ambiguousMatch
            };
          }
        },
        onProgress(update) {
          lastProgress = update;
        }
      });

      const cancellationController = new AbortController();
      let cancellationCalls = 0;
      let cancellationResultCount = 0;
      let cancellationFirstResult = null;
      let cancellationErrorName = null;
      try {
        await runFaceAnalysisTask({
          items: [
            {
              id: "cancel-positive-pair",
              image: duplicateSyntheticImageHorizontally(createSyntheticFaceImage())
            },
            { id: "must-not-start", image: createSyntheticImage(51) }
          ],
          analyzeItem(item, options) {
            cancellationCalls += 1;
            return analyzeItem(item, options);
          },
          signal: cancellationController.signal,
          onResult({ result }) {
            cancellationResultCount += 1;
            cancellationFirstResult = {
              detectionCount: result.detectionCount,
              embeddingCount: result.embeddingCount,
              finiteEmbeddingCount: result.finiteEmbeddingCount
            };
            cancellationController.abort();
          }
        });
      } catch (error) {
        cancellationErrorName = error.name;
      }

      const closed = waitForMessage(worker, data => data?.type === "closed");
      worker.postMessage({ type: "close" });
      await closed;
      const inFlightCancellation = await testInFlightCancellation();
      return {
        summary,
        resultCount,
        detectionCount,
        embeddingCount,
        finiteEmbeddingCount,
        positiveResult,
        cancellation: {
          errorName: cancellationErrorName,
          calls: cancellationCalls,
          resultCount: cancellationResultCount,
          firstResult: cancellationFirstResult
        },
        inFlightCancellation,
        lastProgress
      };
    } finally {
      worker.terminate();
    }
  });

  expect(output.summary).toEqual({ total: 50, completed: 50 });
  expect(output.resultCount).toBe(50);
  expect(output.positiveResult.detectionCount).toBe(2);
  expect(output.positiveResult.faceCenters).toHaveLength(2);
  const faceCenters = output.positiveResult.faceCenters.sort((a, b) => a - b);
  expect(faceCenters[0]).toBeLessThan(320);
  expect(faceCenters[1]).toBeGreaterThan(320);
  expect(output.positiveResult.embeddingCount).toBe(2);
  expect(output.positiveResult.finiteEmbeddingCount).toBe(2);
  expect(output.positiveResult.syntheticMatch).toEqual({
    status: "candidate",
    profileId: "synthetic-reference",
    requiresHumanConfirmation: true
  });
  expect(output.positiveResult.emptyReferenceMatch).toEqual({
    status: "unknown",
    reason: "no-enrolled-profiles"
  });
  expect(output.positiveResult.ambiguousMatch).toEqual({
    status: "unknown",
    reason: "ambiguous",
    candidateProfileIds: ["synthetic-reference-a", "synthetic-reference-b"]
  });
  expect(output.cancellation).toEqual({
    errorName: "AbortError",
    calls: 1,
    resultCount: 1,
    firstResult: {
      detectionCount: 2,
      embeddingCount: 2,
      finiteEmbeddingCount: 2
    }
  });
  expect(output.inFlightCancellation).toEqual({
    inferenceStarted: true,
    errorName: "AbortError",
    resultCount: 0
  });
  expect(output.embeddingCount).toBe(output.detectionCount);
  expect(output.finiteEmbeddingCount).toBe(output.embeddingCount);
  expect(output.lastProgress).toMatchObject({ total: 50, completed: 50 });
  expect(externalRequests).toEqual([]);
});
