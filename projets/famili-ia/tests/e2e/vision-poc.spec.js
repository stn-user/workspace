import { expect, test } from "@playwright/test";

test("SmolVLM traite les fixtures locales et injecte des annotations traçables dans Recherche", async ({ page }) => {
  const unexpectedRequests = [];
  page.on("console", message => {
    if (message.type() === "error") console.error(`[browser] ${message.text()}`);
  });
  page.on("pageerror", error => console.error(`[pageerror] ${error.message}`));
  page.on("request", request => {
    const url = request.url();
    if (!url.startsWith("http://127.0.0.1:4173/") &&
        !url.startsWith("blob:http://127.0.0.1:4173/")) {
      unexpectedRequests.push(url);
    }
  });
  await page.goto("/#/recherche");
  await expect(page.locator("#photo-vision-poc")).toBeVisible();
  await page.locator("#photo-vision-poc-consent").check();
  await page.locator("#photo-vision-poc-start").click();
  const status = page.locator("#photo-vision-poc-status");
  await expect.poll(async () => {
    const text = await status.textContent();
    return /Analyse terminée|Échec technique|Échec du worker|Échec de préparation/.test(text);
  }, { timeout: 590_000 }).toBe(true);
  await expect(status).toContainText("Analyse terminée");
  await expect(page.locator("#photo-vision-poc-results li")).toHaveCount(6);
  await expect(page.locator("#photo-vision-poc-results li").first()).toContainText("Provenance vérifiable");
  await expect(page.locator("#photo-vision-poc-results li").first())
    .toContainText("HuggingFaceTB/SmolVLM-256M-Instruct@d039ab0d4b9311b617e8ffec1d06c8464364aeb3");
  expect(unexpectedRequests).toEqual([]);
  console.log("SmolVLM POC metrics:", await page.locator("#photo-vision-poc-metrics").textContent());
  console.log("SmolVLM POC annotations:", await page.locator("#photo-vision-poc-results").innerText());

  const generatedResults = page.locator("#photo-vision-poc-results li");
  const allTitles = [];
  const positiveCases = [];
  for (let index = 0; index < await generatedResults.count(); index += 1) {
    const result = generatedResults.nth(index);
    const candidateTitle = (await result.locator("h3").textContent()).trim();
    allTitles.push(candidateTitle.toLocaleLowerCase("fr"));
    const keywordLine = await result.locator("p").nth(1).textContent();
    const candidateTerm = keywordLine.replace(/^Mots-clés proposés :\s*/, "")
      .split(",")
      .map(keyword => keyword.trim())
      .find(keyword => keyword.length > 2 &&
        !candidateTitle.toLocaleLowerCase("fr").includes(keyword.toLocaleLowerCase("fr")));
    if (candidateTerm) positiveCases.push({ title: candidateTitle, term: candidateTerm });
  }
  const distinctPositiveCases = positiveCases.filter((item, index, entries) =>
    entries.findIndex(entry => entry.title === item.title) === index &&
    !allTitles.some(title => title !== item.title.toLocaleLowerCase("fr") &&
      title.includes(item.term.toLocaleLowerCase("fr")))
  ).slice(0, 2);
  expect(distinctPositiveCases, "Deux photos doivent fournir un terme modèle distinct de leurs noms").toHaveLength(2);

  const query = page.locator("#experimental-index-query");
  const searchStatus = page.locator("#experimental-index-status");
  const photoRows = page.locator("#moments-life-search-results > li");
  for (const positiveCase of distinctPositiveCases) {
    await query.fill("");
    await query.press("Enter");
    await expect(photoRows).toHaveCount(0);
    await query.fill(positiveCase.term);
    await query.press("Enter");
    await expect.poll(async () => {
      const topTitles = (await photoRows.allTextContents()).slice(0, 3).join("\n");
      return topTitles.includes(positiveCase.title);
    }).toBe(true);
    const topTitles = (await photoRows.allTextContents()).slice(0, 3).join("\n");
    expect(topTitles).toContain(positiveCase.title);
  }

  await query.fill("");
  await query.press("Enter");
  await expect(photoRows).toHaveCount(0);
  await query.fill("Quelle est la capitale du Japon ?");
  await query.press("Enter");
  await expect(photoRows).toHaveCount(0);
  await expect(searchStatus).toContainText("Aucun résultat");
});
