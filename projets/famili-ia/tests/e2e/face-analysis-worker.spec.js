import { expect, test } from "@playwright/test";

test("50 éléments synthétiques sont analysés dans un Web Worker dédié", async ({ page }) => {
  await page.goto("/");

  const output = await page.evaluate(async () => {
    const [{ createSyntheticFaceAnalyzer }, { runFaceAnalysisTask }] = await Promise.all([
      import("/synthetic-face-analysis.js"),
      import("/face-analysis-task.js")
    ]);
    const syntheticImage = (faceId, embedding) => ({
      type: "synthetic-face-fixture",
      faces: faceId ? [{
        faceId,
        box: { x: 10, y: 12, width: 40, height: 50 },
        landmarks: [
          { x: 18, y: 25 }, { x: 40, y: 25 }, { x: 29, y: 35 },
          { x: 21, y: 45 }, { x: 37, y: 45 }
        ],
        embedding
      }] : []
    });
    const analyzer = createSyntheticFaceAnalyzer({
      profiles: [{ id: "profile-a", embeddings: [[1, 0]] }],
      thresholds: { minimumSimilarity: 0.9, minimumMargin: 0.05 }
    });
    const results = [];
    const progress = [];
    try {
      const summary = await runFaceAnalysisTask({
        items: Array.from({ length: 50 }, (_, index) => ({
          id: `synthetic-${index + 1}`,
          syntheticImage: index === 49
            ? syntheticImage(null, null)
            : syntheticImage(`face-${index + 1}`, [1, 0])
        })),
        analyzeItem: analyzer.analyzeItem,
        signal: new AbortController().signal,
        onResult: result => results.push(result),
        onProgress: update => progress.push(update)
      });
      return { summary, results, progress };
    } finally {
      analyzer.close();
    }
  });

  expect(output.summary).toEqual({ total: 50, completed: 50 });
  expect(output.results).toHaveLength(50);
  expect(output.results[0].result.faces[0]).toMatchObject({
    faceId: "face-1",
    match: {
      status: "candidate",
      profileId: "profile-a",
      requiresHumanConfirmation: true
    }
  });
  expect(output.results[49].result.faces).toEqual([]);
  expect(output.progress.at(-1)).toMatchObject({ total: 50, completed: 50 });
});

test("le worker propage l'annulation et les erreurs d'analyse", async ({ page }) => {
  await page.goto("/");

  const output = await page.evaluate(async () => {
    const [{ createSyntheticFaceAnalyzer }, { runFaceAnalysisTask }] = await Promise.all([
      import("/synthetic-face-analysis.js"),
      import("/face-analysis-task.js")
    ]);
    const syntheticImage = (faceId, embedding) => ({
      type: "synthetic-face-fixture",
      faces: faceId ? [{
        faceId,
        box: { x: 10, y: 12, width: 40, height: 50 },
        landmarks: [
          { x: 18, y: 25 }, { x: 40, y: 25 }, { x: 29, y: 35 },
          { x: 21, y: 45 }, { x: 37, y: 45 }
        ],
        embedding
      }] : []
    });
    const profiles = [{ id: "profile-a", embeddings: [[1, 0]] }];
    const thresholds = { minimumSimilarity: 0.9, minimumMargin: 0.05 };
    const controller = new AbortController();
    const analyzer = createSyntheticFaceAnalyzer({ profiles, thresholds });
    const results = [];
    let cancellationName;
    try {
      await runFaceAnalysisTask({
        items: [
          { id: "synthetic-1", syntheticImage: syntheticImage("face-1", [1, 0]) },
          { id: "synthetic-2", syntheticImage: syntheticImage("face-2", [1, 0]) }
        ],
        analyzeItem: analyzer.analyzeItem,
        signal: controller.signal,
        onResult: result => {
          results.push(result);
          controller.abort();
        }
      });
    } catch (error) {
      cancellationName = error.name;
    } finally {
      analyzer.close();
    }

    const errorAnalyzer = createSyntheticFaceAnalyzer({ profiles, thresholds });
    let analysisError;
    try {
      await errorAnalyzer.analyzeItem({
        id: "invalid-vector",
        syntheticImage: syntheticImage("face-invalid", [0, 0])
      }, {
        signal: new AbortController().signal
      });
    } catch (error) {
      analysisError = { name: error.name, message: error.message };
    } finally {
      errorAnalyzer.close();
    }
    return { cancellationName, results, analysisError };
  });

  expect(output.cancellationName).toBe("AbortError");
  expect(output.results).toHaveLength(1);
  expect(output.analysisError).toMatchObject({
    name: "TypeError",
    message: expect.stringContaining("embedding ne peut pas être nul")
  });
});
