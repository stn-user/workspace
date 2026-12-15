import { expect, test } from "@playwright/test";

const onboardingKey = "famili-ia-source-choice-complete";

async function seed(page, hash = "/#/accueil") {
  await page.addInitScript(key => localStorage.setItem(key, "true"), onboardingKey);
  await page.route("http://127.0.0.1:11434/**", route => route.abort("connectionrefused"));
  await page.goto("/#/accueil");
  await expect(page.locator("#app-splash")).toBeHidden({ timeout: 15_000 });
  await page.evaluate(async () => {
    const { put } = await import("/db.js");
    await put("family", { id: "u-nora", name: "Nora", role: "Member", avatar: "N", access: "limited", birthDate: null });
    for (let index = 1; index <= 8; index += 1) {
      await put("documents", {
        id: `photo-${index}`, name: `souvenir-${index}.jpg`, type: "image", isLocal: true,
        importedAt: `2026-12-${String(index).padStart(2, "0")}T10:00:00.000Z`,
        photoAnnotations: { schemaVersion: 1, personIds: ["u-nora"], eventTags: [], captureDateOverride: null, placeLabel: null, placeSource: null, source: "user" }
      });
    }
  });
  await page.reload();
  await expect(page.locator("#app-splash")).toBeHidden({ timeout: 15_000 });
  await page.goto(hash);
}

test("Accueil : bande « Souvenirs récents » (six photos les plus récentes), sans carte d'identification hors build d'évaluation", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seed(page);
  const memories = page.locator("#home-memories");
  await expect(memories).toBeVisible();
  const buttons = page.locator("#home-memories-list .ui-thumb");
  await expect(buttons).toHaveCount(6);
  await expect(buttons.first()).toHaveAttribute("aria-label", "Ouvrir la photo souvenir-8.jpg");
  await expect(page.locator("#home-nudge")).toBeHidden();
  await buttons.first().click();
  await expect(page.locator("#photo-detail-dialog")).toBeVisible();
  await page.locator("#photo-detail-close-action").click();
  await page.locator("#home-memories-all").click();
  await expect(page.locator("#view-recherche")).toHaveAttribute("data-search-mode", "photos");
});

test("Foyer ne porte plus « Profil et famille » ; la barre latérale web parle de Foyer et de Rappels comme le mobile", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await seed(page, "/#/maison");
  await expect(page.locator("#view-maison")).not.toContainText("Profil et famille");
  await expect(page.locator("#view-maison [data-open-view='profil']")).toHaveCount(0);
  await expect(page.locator(".sidebar .nav-item")).toHaveText(["Accueil", "Recherche", "Famille", "Foyer", "Rappels", "Assistant", "Importer", "Vos données"]);
});

test("Importer : « autres façons » et « formats » sont réunis dans une seule rubrique repliée", async ({ page }) => {
  await seed(page, "/#/importer");
  const disclosure = page.locator("#view-importer details.prov", { hasText: "Autres façons d’ajouter et formats" });
  await expect(disclosure).toHaveCount(1);
  await expect(page.locator("#view-importer details.prov")).toHaveCount(1);
  await expect(disclosure.locator(".drop-formats", { hasText: "Formats et limites" })).toBeHidden();
  await disclosure.locator("summary").click();
  await expect(disclosure.locator("#btn-folder")).toBeVisible();
  await expect(disclosure.locator(".drop-formats", { hasText: "Formats et limites" })).toBeVisible();
});

test("Vos données : le bilan, les sources et l'inventaire sont trois blocs distincts", async ({ page }) => {
  await seed(page, "/#/vos-donnees");
  const sections = page.locator("#view-vos-donnees > section, #view-vos-donnees > .data-inventory");
  await expect(page.locator("#view-vos-donnees section.trust")).toHaveCount(2);
  await expect(page.locator("#data-trust-title")).toBeVisible();
  await expect(page.locator("#data-sources-title")).toHaveText("Sources");
  await expect(page.locator("#data-sources-title")).toBeVisible();
  await expect(page.locator("#data-inventory-title")).toHaveText("Inventaire");
  expect(await sections.count()).toBeGreaterThanOrEqual(2);
  await expect(page.locator("section.trust:has(#data-trust-title) details.srcdet")).toHaveCount(0);
  await expect(page.locator("section.data-sources details.srcdet")).toHaveCount(1);
});
