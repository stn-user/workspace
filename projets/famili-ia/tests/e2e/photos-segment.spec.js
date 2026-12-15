import { expect, test } from "@playwright/test";

const onboardingKey = "famili-ia-source-choice-complete";

async function seed(page) {
  await page.addInitScript(key => localStorage.setItem(key, "true"), onboardingKey);
  await page.route("http://127.0.0.1:11434/**", route => route.abort("connectionrefused"));
  await page.goto("/#/accueil");
  await expect(page.locator("#app-splash")).toBeHidden({ timeout: 15_000 });
  await page.evaluate(async () => {
    const { put } = await import("/db.js");
    await put("family", { id: "u-nora", name: "Nora", role: "Member", avatar: "N", access: "limited", birthDate: null });
    await put("family", { id: "u-alex", name: "Alex", role: "Member", avatar: "A", access: "limited", birthDate: null });
    const annotations = personIds => ({ schemaVersion: 1, personIds, eventTags: [], captureDateOverride: null, placeLabel: null, placeSource: null, source: "user" });
    await put("documents", { id: "photo-1", name: "plage-nora.jpg", type: "image", isLocal: true, photoAnnotations: annotations(["u-nora"]) });
    await put("documents", { id: "photo-2", name: "jardin-alex.jpg", type: "image", isLocal: true, photoAnnotations: annotations(["u-alex"]) });
    await put("documents", { id: "photo-3", name: "noel-nora-alex.jpg", type: "image", isLocal: true, photoAnnotations: annotations(["u-nora", "u-alex"]) });
    await put("documents", { id: "doc-1", name: "facture-chaudiere.pdf", type: "pdf", isLocal: true });
  });
  await page.reload();
  await expect(page.locator("#app-splash")).toBeHidden({ timeout: 15_000 });
  await page.goto("/#/recherche");
}

test("segments Documents / Photos : le segment Photos filtre par personne et par origine, et dit la couverture", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seed(page);
  const view = page.locator("#view-recherche");
  await expect(view).toHaveAttribute("data-search-mode", "docs");
  await expect(page.locator("#photos-search-panel")).toBeHidden();
  await expect(page.locator("#visual-search-panel")).toBeHidden();

  await page.locator("#search-mode [data-search-mode='photos']").click();
  await expect(view).toHaveAttribute("data-search-mode", "photos");
  await expect(page.locator("#search-mode [data-search-mode='photos']")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#photos-people .fchip")).toHaveText(["Nora", "Alex"]);
  // Sans identification disponible (build standard), seules les photos saisies existent.
  await expect(page.locator("#photos-origin .fchip")).toHaveText(["Toutes", "Saisies par vous"]);
  await expect(page.locator("#photos-coverage")).toHaveText("3 photos indexées dans Famili-IA.");

  await page.locator("#photos-people [data-photo-person='u-nora']").click();
  await expect(page.locator("#moments-life-search-results .moments-life-result, #moments-life-search-results > li")).toHaveCount(2);
  await expect(page.locator("#moments-life-search")).toContainText("Photos de Nora");
  await page.locator("#photos-origin [data-photo-origin='manual']").click();
  await expect(page.locator("#moments-life-search")).toContainText("Origine : Saisies par vous");
  await expect(page.locator("#moments-life-search-results > li")).toHaveCount(2);

  await page.locator("#photos-people [data-photo-person='u-alex']").click();
  await expect(page.locator("#moments-life-search-results > li")).toHaveCount(2);
  await page.locator("#photos-people [data-photo-person='u-alex']").click();
  await expect(page.locator("#experimental-index-results")).toBeHidden();
});

test("une question sur des photos tapée dans Documents ouvre le segment Photos ; un résultat ouvre la fiche photo", async ({ page }) => {
  await seed(page);
  await page.locator("#experimental-index-query").fill("Photos de Nora");
  await page.locator("#experimental-index-form").evaluate(form => form.requestSubmit());
  await expect(page.locator("#view-recherche")).toHaveAttribute("data-search-mode", "photos");
  await expect(page.locator("#moments-life-search")).toBeVisible();
  await page.getByRole("button", { name: /Voir le détail/ }).first().click();
  await expect(page.locator("#photo-detail-dialog")).toBeVisible();
  await expect(page.locator("#photo-detail-people .ui-provenance").first()).toHaveText("Saisie par vous");
});
