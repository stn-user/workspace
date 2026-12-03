import { expect, test } from "@playwright/test";

test("the ONNX worker client processes a 50-image synthetic batch and cancels safely", async ({ page }) => {
  test.setTimeout(120_000);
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
    const { runFaceAnalysisTask } = await import("/face-analysis-task.js");
    const { createSyntheticFaceImage, duplicateSyntheticImageHorizontally } =
      await import("/tests/fixtures/synthetic-face-image.js");
    const { createYuNetSFaceAnalyzer } = await import("/face-onnx-analysis.js");
    const benchmarkStartedAt = performance.now();
    const [yunetModel, sfaceModel] = await Promise.all([
      fetch("/tests/fixtures/face-models/face_detection_yunet_2023mar.onnx").then(response => {
        if (!response.ok) throw new Error(`Impossible de charger YuNet (${response.status}).`);
        return response.arrayBuffer();
      }),
      fetch("/tests/fixtures/face-models/face_recognition_sface_2021dec.onnx").then(response => {
        if (!response.ok) throw new Error(`Impossible de charger SFace (${response.status}).`);
        return response.arrayBuffer();
      })
    ]);
    const modelsLoadedAt = performance.now();
    const analyzer = createYuNetSFaceAnalyzer({
      yunetModel,
      sfaceModel,
      detectorThreshold: 0.3,
      nmsThreshold: 0.3,
      matchingThresholds: { minimumSimilarity: 0.99, minimumMargin: 0.05 }
    });
    const modelBuffersDetached = yunetModel.byteLength === 0 && sfaceModel.byteLength === 0;
    try {
      await analyzer.ready;
      const workerReadyAt = performance.now();

      function readJsHeapMegabytes() {
        const memory = performance.memory;
        return memory && Number.isFinite(memory.usedJSHeapSize)
          ? Math.round(memory.usedJSHeapSize / 1024 / 1024)
          : null;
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

      let generated = 0;
      let transferredImageBuffers = 0;
      let resultCount = 0;
      let firstResult = null;
      let lastProgress = null;
      const resultTimes = [];
      const frameIntervals = [];
      let previousFrameTime = null;
      let frameProbeActive = true;
      let animationFrameHandle = null;
      function sampleFrame(timestamp) {
        if (previousFrameTime !== null) frameIntervals.push(timestamp - previousFrameTime);
        previousFrameTime = timestamp;
        if (frameProbeActive) animationFrameHandle = requestAnimationFrame(sampleFrame);
      }
      const jsHeapBeforeBatchMb = readJsHeapMegabytes();
      animationFrameHandle = requestAnimationFrame(sampleFrame);
      const batchStartedAt = performance.now();
      async function* createSyntheticItems() {
        for (let index = 0; index < 50; index += 1) {
          generated += 1;
          const image = index === 0
            ? duplicateSyntheticImageHorizontally(createSyntheticFaceImage())
            : createSyntheticImage(index);
          yield {
            id: index === 0 ? "synthetic-positive-pair" : `synthetic-${index + 1}`,
            image,
            profiles: []
          };
          if (image.data.buffer.byteLength !== 0) {
            throw new Error(`Le buffer de pixels ${index + 1} n'a pas été transféré.`);
          }
          transferredImageBuffers += 1;
        }
      }

      const summary = await runFaceAnalysisTask({
        items: createSyntheticItems(),
        totalItems: 50,
        analyzeItem: analyzer.analyzeItem,
        signal: new AbortController().signal,
        onResult({ itemId, result }) {
          resultTimes.push(performance.now());
          resultCount += 1;
          if (itemId === "synthetic-positive-pair") firstResult = result;
        },
        onProgress(update) {
          lastProgress = update;
        }
      });
      const batchDurationMs = performance.now() - batchStartedAt;
      frameProbeActive = false;
      cancelAnimationFrame(animationFrameHandle);
      const jsHeapAfterBatchMb = readJsHeapMegabytes();
      const sortedFrameIntervals = [...frameIntervals].sort((left, right) => left - right);
      const frameIntervalP95Ms = sortedFrameIntervals.length
        ? Math.round(sortedFrameIntervals[Math.ceil(sortedFrameIntervals.length * 0.95) - 1] * 10) / 10
        : null;
      const frameIntervalMaxMs = sortedFrameIntervals.length
        ? Math.round(sortedFrameIntervals[sortedFrameIntervals.length - 1] * 10) / 10
        : null;
      const benchmark = {
        modelFetchMs: Math.round((modelsLoadedAt - benchmarkStartedAt) * 10) / 10,
        workerInitializationMs: Math.round((workerReadyAt - modelsLoadedAt) * 10) / 10,
        batchMs: Math.round(batchDurationMs * 10) / 10,
        firstResultMs: Math.round((resultTimes[0] - workerReadyAt) * 10) / 10,
        averageBatchMsPerImage: Math.round((batchDurationMs / 50) * 10) / 10,
        frameCount: frameIntervals.length,
        frameIntervalP95Ms,
        frameIntervalMaxMs,
        jsHeapBeforeBatchMb,
        jsHeapAfterBatchMb
      };

      let workerAnalysisError = null;
      let invalidTaskResultCount = 0;
      const invalidTaskProgress = [];
      try {
        await runFaceAnalysisTask({
          items: [{
            id: "synthetic-invalid-reference",
            image: duplicateSyntheticImageHorizontally(createSyntheticFaceImage()),
            profiles: [{ id: "invalid-synthetic-reference", embeddings: [] }]
          }],
          analyzeItem: analyzer.analyzeItem,
          signal: new AbortController().signal,
          onResult() {
            invalidTaskResultCount += 1;
          },
          onProgress(update) {
            invalidTaskProgress.push(update);
          }
        });
      } catch (error) {
        workerAnalysisError = { name: error.name, message: error.message };
      }
      const afterWorkerError = await analyzer.analyzeItem({
        id: "synthetic-after-worker-error",
        image: duplicateSyntheticImageHorizontally(createSyntheticFaceImage()),
        profiles: []
      }, { signal: new AbortController().signal });

      const cancellationController = new AbortController();
      let cancellationGenerated = 0;
      let cancellationResultCount = 0;
      let cancellationErrorName = null;
      async function* createCancellationItems() {
        cancellationGenerated += 1;
        yield {
          id: "cancel-after-first-result",
          image: duplicateSyntheticImageHorizontally(createSyntheticFaceImage()),
          profiles: []
        };
        cancellationGenerated += 1;
        yield { id: "must-not-start", image: createSyntheticImage(51), profiles: [] };
      }
      try {
        await runFaceAnalysisTask({
          items: createCancellationItems(),
          totalItems: 2,
          analyzeItem: analyzer.analyzeItem,
          signal: cancellationController.signal,
          onResult() {
            cancellationResultCount += 1;
            cancellationController.abort();
          }
        });
      } catch (error) {
        cancellationErrorName = error.name;
      }

      const abortController = new AbortController();
      let startedItemId = null;
      const cancelledAnalysis = analyzer.analyzeItem({
        id: "synthetic-cancelled-after-start",
        image: duplicateSyntheticImageHorizontally(createSyntheticFaceImage()),
        profiles: []
      }, {
        signal: abortController.signal,
        onAnalysisStarted({ itemId }) {
          startedItemId = itemId;
          abortController.abort();
        }
      });
      let cancellationName = null;
      try {
        await cancelledAnalysis;
      } catch (error) {
        cancellationName = error.name;
      }
      if (cancellationName !== "AbortError") {
        throw new Error(`L'annulation devait produire AbortError, reçu : ${cancellationName}.`);
      }
      if (startedItemId !== "synthetic-cancelled-after-start") {
        throw new Error("L'annulation n'a pas attendu le démarrage annoncé par le worker.");
      }
      await analyzer.close();
      return {
        summary,
        generated,
        transferredImageBuffers,
        modelBuffersDetached,
        resultCount,
        benchmark,
        firstResult,
        lastProgress,
        workerAnalysisError,
        invalidTaskResultCount,
        invalidTaskProgress,
        afterWorkerError,
        betweenItemsCancellation: {
          generated: cancellationGenerated,
          resultCount: cancellationResultCount,
          errorName: cancellationErrorName
        },
        startedItemId,
        cancellationName
      };
    } finally {
      await analyzer.close();
    }
  });

  console.log(`FACE_ONNX_BENCHMARK ${JSON.stringify(output.benchmark)}`);
  expect(output.summary).toEqual({ total: 50, completed: 50 });
  expect(output.generated).toBe(50);
  expect(output.modelBuffersDetached).toBe(true);
  expect(output.transferredImageBuffers).toBe(50);
  expect(output.resultCount).toBe(50);
  expect(output.lastProgress).toMatchObject({ total: 50, completed: 50 });
  expect(output.firstResult.faces).toHaveLength(2);
  expect(output.firstResult.faces.map(face => face.match)).toEqual([
    { status: "unknown", reason: "no-enrolled-profiles" },
    { status: "unknown", reason: "no-enrolled-profiles" }
  ]);
  expect(output.firstResult.faces.every(face => !("embedding" in face))).toBe(true);
  expect(output.workerAnalysisError).toMatchObject({
    name: "TypeError",
    message: "Le profil invalid-synthetic-reference doit avoir au moins un vecteur de référence."
  });
  expect(output.invalidTaskResultCount).toBe(0);
  expect(output.invalidTaskProgress).toEqual([
    { total: 1, completed: 0, currentItemId: null }
  ]);
  expect(output.afterWorkerError.faces).toHaveLength(2);
  expect(output.afterWorkerError.faces.every(face =>
    face.match.status === "unknown" && !("embedding" in face)
  )).toBe(true);
  expect(output.betweenItemsCancellation).toEqual({
    generated: 1,
    resultCount: 1,
    errorName: "AbortError"
  });
  expect(output.startedItemId).toBe("synthetic-cancelled-after-start");
  expect(output.cancellationName).toBe("AbortError");
  expect(externalRequests).toEqual([]);
});
