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
  await page.goto("/#/recherche");
}

async function ask(page, question) {
  await page.locator("#experimental-index-query").fill(question);
  await page.locator("#experimental-index-form").press("Enter");
}

const cards = page => page.locator("#moments-life-search-results .moments-life-result");

test("question, résultat expliqué, photo, annotation et retour à la mémoire familiale", async ({ page }) => {
  await seedMemory(page);

  await ask(page, "Les photos d'Alex et Mina ensemble");
  const status = page.locator("#moments-life-search-status");
  await expect(status).toContainText("1 photo trouvée sur 4 photos indexées");
  await expect(cards(page)).toHaveCount(1);
  const card = cards(page).first();
  await expect(card).toContainText("plage-alex-mina.jpg");
  await expect(card.locator(".memory-result-reasons")).toContainText("Alex — annotation manuelle de cette photo");
  await expect(card.locator(".memory-result-reasons")).toContainText("Mina — annotation manuelle de cette photo");
  await expect(card).toContainText("accès à l'original non garanti");
  await expect(card.locator(".memory-result-badge")).toHaveCount(0);
  const summary = page.locator("#moments-life-memory-summary");
  await expect(summary).toContainText("annotations manuelles");
  await expect(summary).toContainText("Identifications de personnes non utilisées");
  await expect(summary).toContainText("1 photo sur 4 n'a aucune personne annotée");
  await expect(summary).not.toContainText(/score|gabarit/i);

  await ask(page, "Les photos d'Alex et Mina");
  await expect(page.locator("#experimental-index-status")).toContainText("ensemble");
  await expect(cards(page)).toHaveCount(0);

  await ask(page, "Les photos d'Alex ou Mina");
  await expect(cards(page)).toHaveCount(3);
  const groupSizes = async () => page.locator("#moments-life-search-results > li").evaluateAll(groups =>
    groups.map(group => [group.querySelector("h3").textContent, group.querySelectorAll(".moments-life-result").length]));
  expect(await groupSizes()).toEqual([["dimanche 14 juillet 2024", 2], ["vendredi 5 mai 2023", 1]]);
  await page.locator("#moments-life-grouping").selectOption("month");
  expect(await groupSizes()).toEqual([["Juillet 2024", 2], ["Mai 2023", 1]]);
  await page.locator("#moments-life-grouping").selectOption("event");
  expect(await groupSizes()).toEqual([["Sans événement associé", 2], ["Vacances", 1]]);
  await page.locator("#moments-life-grouping").selectOption("day");

  await ask(page, "Les photos des cousins");
  await expect(cards(page)).toHaveCount(1);
  await expect(cards(page).first().locator(".memory-result-reasons")).toContainText("Groupe « Les cousins » — tous les membres sont présents");

  // Accès à la personne depuis un résultat : même service, même question structurée.
  await cards(page).first().getByRole("button", { name: "Rechercher les photos : Mina" }).click();
  await expect(page.locator("#experimental-index-query")).toHaveValue("Photos de Mina");
  await expect(cards(page)).toHaveCount(2);

  // Copie locale : le détail s'ouvre sans promettre l'original.
  const ecole = cards(page).filter({ hasText: "ecole-mina.jpg" });
  await ecole.getByRole("button", { name: /Voir le détail/ }).click();
  const detail = page.locator("#photo-detail-dialog");
  await expect(detail).toBeVisible();
  await expect(detail).toContainText("Pourquoi ce résultat");
  await expect(detail).toContainText("Accès non vérifié");
  await page.locator("#photo-detail-close-action").click();

  // Annotation corrigée : la date saisie remplace la date EXIF et le résultat se met à jour.
  await ecole.getByRole("button", { name: "Corriger les annotations" }).click();
  const dialog = page.locator("#photo-annotations-dialog");
  await dialog.locator("#photo-capture-date-override").fill("2024-01-02T10:00");
  await dialog.getByRole("button", { name: /Enregistrer/ }).click();
  await expect(dialog).toBeHidden();
  const corrected = cards(page).filter({ hasText: "ecole-mina.jpg" });
  await expect(corrected).toContainText("date corrigée manuellement retenue");
  await expect(corrected).toContainText("2024-01-02");
  await expect(corrected.getByRole("button", { name: "Corriger les annotations" })).toBeFocused();

  // Une période n'est retrouvée qu'à la date corrigée.
  await ask(page, "Les photos de Mina en janvier 2024");
  await expect(cards(page)).toHaveCount(1);
  await expect(cards(page).first().locator(".memory-result-reasons")).toContainText("corrigée manuellement");
});

test("les questions non familiales gardent le parcours multi-sources", async ({ page }) => {
  await seedMemory(page);
  await ask(page, "photos de plage");
  await expect(page.locator("#moments-life-memory-summary")).toBeHidden();
});
