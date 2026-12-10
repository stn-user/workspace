import { expect, test } from "@playwright/test";

test("SigLIP 2 classe le corpus synthétique local sans requêtes externes", async ({ page }) => {
  const externalRequests = [];
  const pageErrors = [];
  page.on("request", request => {
    const url = request.url();
    if (!url.startsWith("http://127.0.0.1:4174/") &&
        !url.startsWith("blob:http://127.0.0.1:4174/")) {
      externalRequests.push(url);
    }
  });
  page.on("pageerror", error => pageErrors.push(error.message));

  await page.goto("/");
  await expect(page.getByRole("heading", { name: /POC SigLIP 2/ })).toBeVisible();
  await page.getByRole("button", { name: "Lancer les 3 passes de test" }).click();
  const status = page.locator("#status");
  await expect.poll(() => status.textContent(), { timeout: 1_190_000 })
    .toMatch(/POC terminé|Échec technique SigLIP 2/);
  await expect(status).toContainText("POC terminé");
  expect(pageErrors).toEqual([]);
  expect(externalRequests).toEqual([]);

  const summary = await page.locator("html").evaluate(element =>
    JSON.parse(element.dataset.runSummary)
  );
  expect(summary.modelId).toBe("onnx-community/siglip2-base-patch16-224-ONNX");
  expect(summary.revision).toBe("dedd1e35000301332db9d8d769b3c0f9d5af72ad");
  expect(summary.fixtures).toBe(12);
  expect(summary.positives).toBe(7);
  expect(summary.negatives).toBe(5);
  expect(summary.passes).toBe(3);
  expect(summary.completedResults).toBe(36);
  expect(summary.ranked).toHaveLength(7);
  expect(Number.isInteger(summary.positiveCertain)).toBe(true);
  expect(Number.isFinite(summary.firstResultMs)).toBe(true);
  expect(Number.isFinite(summary.hotAverageMs)).toBe(true);
  expect(summary.ranked.every(query => query.photos.length === 12)).toBe(true);
  expect(summary.ranked.every(query => Number.isFinite(query.marginVsBestOther))).toBe(true);
  expect(await page.locator("#results li").count()).toBe(7);
  console.log("SigLIP 2 POC metrics and rankings:", JSON.stringify(summary));
});
