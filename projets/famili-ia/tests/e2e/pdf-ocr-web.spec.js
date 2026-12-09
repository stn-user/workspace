import { PDFDocument } from "pdf-lib";
import { expect, test } from "@playwright/test";

test("un PDF mixte est lu et indexé par OCR local sans CDN", async ({ page }) => {
  const cdnRequests = [];
  const ocrAssets = [];
  await page.addInitScript(() => localStorage.setItem("famili-ia-source-choice-complete", "true"));
  await page.route("https://cdn.jsdelivr.net/**", route => {
    cdnRequests.push(route.request().url());
    return route.abort();
  });
  page.context().on("request", request => {
    if (new URL(request.url()).pathname.includes("/ocr/")) ocrAssets.push(request.url());
  });

  await page.goto("/#/importer");
  await expect(page.locator("#app-splash")).toBeHidden({ timeout: 15_000 });

  const scanImageBase64 = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1600;
    canvas.height = 300;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas de test indisponible.");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = "#000";
    context.font = "bold 80px Arial";
    context.fillText("MONTANT TOTAL : 123 EUR", 40, 190);
    return canvas.toDataURL("image/png").split(",")[1];
  });
  const pdf = await PDFDocument.create();
  const textPage = pdf.addPage([600, 800]);
  textPage.drawText("FACTURE FICTIVE", { x: 40, y: 750, size: 24 });
  const scannedPage = pdf.addPage([600, 800]);
  const scanImage = await pdf.embedPng(Buffer.from(scanImageBase64, "base64"));
  scannedPage.drawImage(scanImage, { x: 20, y: 600, width: 560, height: 105 });
  const pdfBytes = Buffer.from(await pdf.save());

  await page.locator("#import-input").setInputFiles({
    name: "facture-ocr-synthetique.pdf",
    mimeType: "application/pdf",
    buffer: pdfBytes
  });
  await expect(page.locator("#import-feedback")).toHaveAttribute("data-state", "success", { timeout: 60_000 });
  await expect(page.locator("#import-feedback-status")).toContainText("1 fichier(s) indexé(s) sur 1");

  await page.goto("/#/recherche");
  const search = page.getByRole("searchbox", { name: "Rechercher dans vos sources" });
  const results = page.locator("#experimental-index-results");
  await search.fill("123 EUR");
  await search.press("Enter");
  await expect(results).toContainText("facture-ocr-synthetique.pdf");
  await expect(results).toContainText("123");

  await search.fill("FACTURE FICTIVE");
  await search.press("Enter");
  await expect(results).toContainText("facture-ocr-synthetique.pdf");
  expect(cdnRequests).toEqual([]);
  expect(ocrAssets.some(url => url.endsWith("/ocr/worker.min.js"))).toBe(true);
  expect(ocrAssets.some(url => /\/ocr\/core\/tesseract-core-(?:simd-)?lstm\.wasm\.js$/.test(url))).toBe(true);
  expect(ocrAssets.some(url => url.endsWith("/ocr/lang/fra.traineddata"))).toBe(true);
  expect(ocrAssets.every(url => new URL(url).origin === new URL(page.url()).origin)).toBe(true);
});
