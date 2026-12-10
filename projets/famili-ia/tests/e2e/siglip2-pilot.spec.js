import { expect, test } from "@playwright/test";

test("SigLIP 2 persiste les vecteurs image et retrouve les concepts sans réseau", async ({ page }) => {
  const externalRequests = [];
  const pageErrors = [];
  page.on("request", request => {
    const url = request.url();
    if (!url.startsWith("http://127.0.0.1:4175/") &&
        !url.startsWith("blob:http://127.0.0.1:4175/")) {
      externalRequests.push(url);
    }
  });
  page.on("pageerror", error => pageErrors.push(error.message));

  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Pilote final de recherche visuelle SigLIP 2/ })).toBeVisible();
  await page.getByRole("button", { name: "Lancer le pilote complet" }).click();
  const status = page.locator("#status");
  await expect.poll(() => status.textContent(), { timeout: 1_190_000 })
    .toMatch(/Pilote SigLIP 2 terminé|Échec technique SigLIP 2/);
  await expect(status).toContainText("Pilote SigLIP 2 terminé");
  expect(pageErrors).toEqual([]);
  expect(externalRequests).toEqual([]);

  const summary = await page.locator("html").evaluate(element =>
    JSON.parse(element.dataset.runSummary)
  );
  expect(summary.modelId).toBe("onnx-community/siglip2-base-patch16-224-ONNX");
  expect(summary.revision).toBe("dedd1e35000301332db9d8d769b3c0f9d5af72ad");
  expect(summary.fixtures).toBe(19);
  expect(summary.positives).toBe(14);
  expect(summary.negatives).toBe(5);
  expect(summary.indexed).toBe(summary.fixtures);
  expect(summary.queryCount).toBe(14);
  expect(summary.persistenceVerified).toBe(true);
  expect(summary.repeatStable).toBe(true);
  expect(Number.isFinite(summary.firstIndexedPhotoMs)).toBe(true);
  expect(Number.isFinite(summary.firstSearchResultMs)).toBe(true);
  expect(Number.isFinite(summary.singleQueryEncodingMs)).toBe(true);
  expect(Number.isFinite(summary.singleQueryRankingMs)).toBe(true);
  expect(Number.isFinite(summary.displayMs)).toBe(true);
  expect(Number.isFinite(summary.indexingWarmAverageMs)).toBe(true);
  expect(Number.isFinite(summary.recallAt3)).toBe(true);
  expect(Number.isFinite(summary.precisionAt3)).toBe(true);
  expect(summary.recallAt3).toBeGreaterThanOrEqual(0.9);
  expect(summary.firstSearchResultMs).toBeLessThan(60_000);
  expect(summary.firstIndexedPhotoMs).toBeLessThan(60_000);
  expect(summary.indexingWarmAverageMs).toBeLessThan(20_000);
  expect(await page.locator("#results li").count()).toBe(14);
  expect(await page.evaluate(async () => {
    const database = await new Promise((resolve, reject) => {
      const request = indexedDB.open("FamiliIADatabase");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const stores = [...database.objectStoreNames];
    database.close();
    return stores.includes("visual_embeddings");
  })).toBe(true);
  console.log("SigLIP 2 final pilot metrics:", JSON.stringify(summary));
});
