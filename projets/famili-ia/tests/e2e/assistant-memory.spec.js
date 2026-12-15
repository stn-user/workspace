import { expect, test } from "@playwright/test";

const onboardingKey = "famili-ia-source-choice-complete";

async function seedMemory(page) {
  await page.addInitScript(key => localStorage.setItem(key, "true"), onboardingKey);
  await page.route("http://127.0.0.1:11434/**", route => route.abort("connectionrefused"));
  await page.goto("/#/accueil");
  await expect(page.locator("#app-splash")).toBeHidden({ timeout: 15_000 });
  await page.evaluate(async () => {
    const { put } = await import("/db.js");
    const { createPhotoMetadata } = await import("/photo-metadata.js");
    for (const [id, name] of [["u-alex", "Alex"], ["u-mina", "Mina"], ["u-sam", "Sam"]]) {
      await put("family", { id, name, role: "Member", avatar: name[0], access: "limited", birthDate: null });
    }
    await put("family_memory_groups", { id: "g-cousins", label: "Les cousins", memberIds: ["u-alex", "u-mina"] });
    const annotations = (personIds, eventTags = []) => ({
      schemaVersion: 1, personIds, eventTags, captureDateOverride: null, placeLabel: null, placeSource: null, source: "user"
    });
    const photo = (id, name, personIds, eventTags, localDateTime, importedAt) => ({
      id, name, type: "Image", isLocal: true, importedAt, date: "Session locale", keywords: "", summary: "", content: "",
      photoMetadata: createPhotoMetadata(id, {
        captureDate: { raw: localDateTime.replace("T", " "), localDateTime, offsetMinutes: 120, source: { kind: "exif", field: "DateTimeOriginal" } }
      }),
      photoAnnotations: annotations(personIds, eventTags)
    });
    await put("documents", photo("ph-1", "plage-alex-mina.jpg", ["u-alex", "u-mina"], ["Vacances"], "2024-07-14T10:00:00", "2025-01-02T10:00:00Z"));
    await put("documents", photo("ph-2", "jardin-alex.jpg", ["u-alex"], [], "2024-07-14T16:00:00", "2025-01-02T10:01:00Z"));
    await put("documents", photo("ph-3", "ecole-mina.jpg", ["u-mina"], [], "2023-05-05T09:00:00", "2025-01-02T10:02:00Z"));
    await put("documents", photo("ph-4", "paysage.jpg", [], [], "2024-03-03T09:00:00", "2025-01-02T10:03:00Z"));
  });
  await page.reload();
  await expect(page.locator("#app-splash")).toBeHidden({ timeout: 15_000 });
}

async function askSearch(page, question) {
  await page.goto("/#/recherche");
  await page.locator("#experimental-index-query").fill(question);
  await page.locator("#experimental-index-form").press("Enter");
}

async function askAssistant(page, question) {
  await page.goto("/#/assistant");
  await page.locator("#assistant-input").fill(question);
  await page.locator("#assistant-form").press("Enter");
  return page.locator("#assistant-chat .msg.ai").last();
}

const text = locator => locator.evaluateAll(nodes => nodes.map(node => node.textContent.trim()));

async function readSearch(page) {
  const cards = page.locator("#moments-life-search-results .moments-life-result");
  await expect(page.locator("#moments-life-search-status")).not.toBeEmpty();
  return {
    names: await cards.locator("strong").evaluateAll(nodes => nodes.map(node => node.textContent.replace(/^\d+\.\s*/, ""))),
    reasons: await text(cards.locator(".memory-result-reasons > li > span")),
    summary: (await page.locator("#moments-life-search-status").textContent()).trim().split(" Critères")[0],
    limits: await text(page.locator("#moments-life-memory-limits li"))
  };
}

async function readAssistant(answer) {
  return {
    names: await text(answer.locator(".assistant-memory-item > strong")),
    reasons: await text(answer.locator(".assistant-memory-item .memory-result-reasons > li")),
    summary: (await answer.locator(".assistant-memory .assistant-proof-label").textContent()).trim(),
    limits: await text(answer.locator(".assistant-memory-limits li"))
  };
}

test("une même question donne les mêmes résultats, preuves et limites dans la Recherche et dans l'Assistant", async ({ page }) => {
  await seedMemory(page);
  for (const question of ["Les photos d'Alex et Mina ensemble", "Les photos d'Alex ou Mina", "Les photos des cousins"]) {
    await askSearch(page, question);
    await expect(page.locator("#moments-life-search-results .moments-life-result").first()).toBeVisible();
    const fromSearch = await readSearch(page);

    const answer = await askAssistant(page, question);
    await expect(answer.locator(".assistant-memory")).toBeVisible();
    const fromAssistant = await readAssistant(answer);

    expect(fromAssistant.names, question).toEqual(fromSearch.names);
    expect(fromAssistant.reasons, question).toEqual(fromSearch.reasons);
    expect(fromAssistant.summary, question).toBe(fromSearch.summary);
    expect(fromAssistant.limits, question).toEqual(fromSearch.limits);
  }
});

test("réponse traçable depuis l'Assistant : origine, provenance, limites, sans modèle, puis retour à la Recherche", async ({ page }) => {
  await seedMemory(page);
  const ollamaRequests = [];
  page.on("request", request => { if (request.url().includes(":11434/api/chat")) ollamaRequests.push(request.url()); });
  await page.goto("/#/assistant");
  await page.waitForTimeout(500);
  const before = ollamaRequests.length;

  const answer = await askAssistant(page, "Les photos d'Alex et Mina ensemble");
  await expect(answer.locator(".assistant-response-label")).toHaveText("MÉMOIRE FAMILIALE · 1 PHOTO TROUVÉE");
  await expect(answer.locator(".assistant-status-badge")).toContainText("Origine : Mémoire familiale locale");
  await expect(answer).toContainText("Je ne décris pas le contenu des photos");
  await expect(answer.locator(".assistant-memory-item")).toContainText("plage-alex-mina.jpg");
  await expect(answer.locator(".memory-result-reasons")).toContainText("Alex — annotation manuelle de cette photo");
  await expect(answer.locator(".assistant-memory")).toContainText("Données utilisées : annotations manuelles");
  await expect(answer.locator(".assistant-memory")).toContainText("Identifications de personnes non utilisées");
  await expect(answer.locator(".assistant-memory-limits")).toContainText("1 photo sur 4 n'a aucune personne annotée");
  await expect(answer.locator(".assistant-memory")).not.toContainText(/score|gabarit/i);
  expect(ollamaRequests.length - before, "aucune génération de modèle pour une question mémoire").toBe(0);

  await answer.getByRole("button", { name: "Voir ces souvenirs dans Recherche" }).click();
  await expect(page.locator("#experimental-index-query")).toHaveValue("Les photos d'Alex et Mina ensemble");
  await expect(page.locator("#moments-life-search-results .moments-life-result")).toHaveCount(1);
});

test("les précisions et l'absence de résultat sont les mêmes ; les questions non familiales restent documentaires", async ({ page }) => {
  await seedMemory(page);
  await askSearch(page, "Les photos d'Alex et Mina");
  const searchMessage = (await page.locator("#experimental-index-status").textContent()).trim();
  expect(searchMessage).toContain("ensemble");
  const clarification = await askAssistant(page, "Les photos d'Alex et Mina");
  await expect(clarification.locator(".assistant-status-badge")).toContainText("Mémoire familiale locale");
  await expect(clarification.locator(".assistant-answer")).toHaveText(searchMessage);
  await expect(clarification.locator(".assistant-memory-item")).toHaveCount(0);

  const none = await askAssistant(page, "Les photos de Sam");
  await expect(none.locator(".assistant-response-label")).toHaveText("AUCUN SOUVENIR TROUVÉ");
  await expect(none.locator(".assistant-memory-limits")).toContainText("n'a aucune personne annotée");

  const documentary = await askAssistant(page, "Les photos de plage");
  await expect(documentary.locator(".assistant-memory")).toHaveCount(0);
  await expect(documentary.locator(".assistant-status-badge")).not.toContainText("Mémoire familiale locale");
});
