import { expect, test } from "@playwright/test";

test("the ONNX worker client keeps embeddings local, leaves faces unknown, and cancels requests", async ({ page }) => {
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
    const { createSyntheticFaceImage, duplicateSyntheticImageHorizontally } =
      await import("/tests/fixtures/synthetic-face-image.js");
    const { createYuNetSFaceAnalyzer } = await import("/face-onnx-analysis.js");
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
    const analyzer = createYuNetSFaceAnalyzer({
      yunetModel,
      sfaceModel,
      detectorThreshold: 0.3,
      nmsThreshold: 0.3,
      matchingThresholds: { minimumSimilarity: 0.99, minimumMargin: 0.05 }
    });
    try {
      await analyzer.ready;
      const image = duplicateSyntheticImageHorizontally(createSyntheticFaceImage());
      const analysis = await analyzer.analyzeItem({
        id: "synthetic-positive-pair",
        image,
        profiles: []
      }, { signal: new AbortController().signal });

      const abortController = new AbortController();
      const cancelledAnalysis = analyzer.analyzeItem({
        id: "synthetic-cancelled",
        image: duplicateSyntheticImageHorizontally(createSyntheticFaceImage()),
        profiles: []
      }, { signal: abortController.signal });
      abortController.abort();
      let cancellationName = null;
      try {
        await cancelledAnalysis;
      } catch (error) {
        cancellationName = error.name;
      }
      if (cancellationName !== "AbortError") {
        throw new Error(`L'annulation devait produire AbortError, reçu : ${cancellationName}.`);
      }
      await analyzer.close();
      return { analysis, cancellationName };
    } finally {
      await analyzer.close();
    }
  });

  expect(output.analysis.itemId).toBe("synthetic-positive-pair");
  expect(output.analysis.faces).toHaveLength(2);
  expect(output.analysis.faces.map(face => face.match)).toEqual([
    { status: "unknown", reason: "no-enrolled-profiles" },
    { status: "unknown", reason: "no-enrolled-profiles" }
  ]);
  expect(output.analysis.faces.every(face => !("embedding" in face))).toBe(true);
  expect(output.cancellationName).toBe("AbortError");
  expect(externalRequests).toEqual([]);
});
