import { expect, test } from "@playwright/test";

test("le worker n'extrait un gabarit de référence que pour exactement un visage", async ({ page }) => {
  test.setTimeout(120_000);
  const externalRequests = [];
  page.on("request", request => {
    const url = new URL(request.url());
    const isLoopback = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(url.hostname);
    if (url.origin !== "http://127.0.0.1:4173" && !isLoopback) externalRequests.push(request.url());
  });
  await page.goto("/");

  const output = await page.evaluate(async () => {
    const { createYuNetSFaceAnalyzer } = await import("/face-onnx-analysis.js");
    const { loadVerifiedFaceModels } = await import("/face-model-manifest.js");
    const { toMatchingProfiles } = await import("/face-engine-bridge.js");
    const { createSyntheticFaceImage, duplicateSyntheticImageHorizontally } =
      await import("/tests/fixtures/synthetic-face-image.js");

    const models = await loadVerifiedFaceModels({
      fetchModel: file => fetch(`/tests/fixtures/face-models/${file}`).then(response => response.arrayBuffer())
    });
    const analyzer = createYuNetSFaceAnalyzer({
      ...models,
      detectorThreshold: 0.3,
      nmsThreshold: 0.3,
      matchingThresholds: { minimumSimilarity: 0.99, minimumMargin: 0.05 }
    });
    const signal = new AbortController().signal;
    const noise = () => {
      const data = new Uint8ClampedArray(160 * 160 * 4);
      for (let index = 0; index < data.length; index += 4) {
        data[index] = (index * 7) % 256;
        data[index + 1] = (index * 3) % 256;
        data[index + 2] = (index * 11) % 256;
        data[index + 3] = 255;
      }
      return { width: 160, height: 160, data };
    };
    const rejection = async image => {
      try {
        await analyzer.extractReferenceTemplate({ id: "reference", image }, { signal });
        return "accepted";
      } catch (error) {
        return error.code ?? error.name;
      }
    };

    try {
      await analyzer.ready;
      const rejections = {
        noFace: await rejection(noise()),
        twoFaces: await rejection(duplicateSyntheticImageHorizontally(createSyntheticFaceImage()))
      };

      const singleImage = createSyntheticFaceImage();
      const template = await analyzer.extractReferenceTemplate({ id: "reference", image: singleImage }, { signal });
      const detached = singleImage.data.buffer.byteLength === 0;

      const analysis = await analyzer.analyzeItem({
        id: "analysis",
        image: createSyntheticFaceImage(),
        profiles: toMatchingProfiles([{ profileId: "u-synthetic", referenceId: "r1", ...template }], template.engine)
      }, { signal });
      const serialized = JSON.stringify(analysis);
      return {
        rejections,
        detached,
        engine: template.engine,
        valueCount: template.values.length,
        finite: template.values.every(Number.isFinite),
        faceCount: analysis.faces.length,
        statuses: analysis.faces.map(face => face.match.status),
        leakedKeys: ["embedding", "values", "template", "vector"].filter(key => serialized.includes(`"${key}"`))
      };
    } finally {
      await analyzer.close();
    }
  });

  expect(output.rejections).toEqual({ noFace: "no-face", twoFaces: "multiple-faces" });
  expect(output.detached).toBe(true);
  expect(output.engine).toContain("yunet-sface-onnxruntime-web@");
  expect(output.valueCount).toBe(128);
  expect(output.finite).toBe(true);
  expect(output.faceCount).toBe(1);
  expect(output.statuses).toEqual(["candidate"]);
  expect(output.leakedKeys).toEqual([]);
  expect(externalRequests).toEqual([]);
});

test("le worker refuse une commande sans version de protocole", async ({ page }) => {
  await page.goto("/");
  const response = await page.evaluate(() => new Promise(resolve => {
    const worker = new Worker("/face-onnx-analysis.worker.js", { type: "module" });
    worker.addEventListener("message", ({ data }) => {
      worker.terminate();
      resolve(data);
    });
    worker.postMessage({ type: "close", requestId: "unversioned" });
  }));
  expect(response.type).toBe("error");
  expect(response.protocolVersion).toBe(1);
  expect(response.error.message).toContain("protocole");
});
