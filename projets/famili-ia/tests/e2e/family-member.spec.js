import { expect, test } from "@playwright/test";

const onboardingKey = "famili-ia-source-choice-complete";

async function seed(page, photoCount = 30) {
  await page.addInitScript(key => localStorage.setItem(key, "true"), onboardingKey);
  await page.route("http://127.0.0.1:11434/**", route => route.abort("connectionrefused"));
  await page.goto("/#/accueil");
  await expect(page.locator("#app-splash")).toBeHidden({ timeout: 15_000 });
  await page.evaluate(async count => {
    const { put } = await import("/db.js");
    await put("family", { id: "u-nora", name: "Nora", role: "Member", avatar: "N", access: "limited", birthDate: null });
    await put("family", { id: "u-alex", name: "Alex", role: "Member", avatar: "A", access: "limited", birthDate: null });
    const annotations = personIds => ({ schemaVersion: 1, personIds, eventTags: [], captureDateOverride: null, placeLabel: null, placeSource: null, source: "user" });
    for (let index = 1; index <= count; index += 1) {
      await put("documents", { id: `photo-${index}`, name: `synthetic-${index}.jpg`, type: "image", isLocal: true, photoAnnotations: annotations(index === 1 ? ["u-alex"] : ["u-nora"]) });
    }
    await put("family_memory_groups", { id: "group-1", label: "Duo", memberIds: ["u-nora", "u-alex"] });
  }, photoCount);
  await page.reload();
  await expect(page.locator("#app-splash")).toBeHidden({ timeout: 15_000 });
}

test("une carte de membre ouvre sa fiche en écran plein : groupes, onglets de photos, pagination progressive", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seed(page);
  await page.goto("/#/famille");
  await page.getByRole("button", { name: "Nora", exact: true }).click();

  await expect(page).toHaveURL(/#\/famille\/membre\/u-nora$/);
  await expect(page.locator("#family-member-title")).toHaveText("Nora");
  await expect(page.locator("#family-member-title")).toBeFocused();
  await expect(page.locator("#family-members-panel")).toBeHidden();
  const content = page.locator("[data-family-member-content]");
  await expect(content).toContainText("Duo");
  await expect(content.getByText("Famili-IA ne reconnaît pas encore")).toHaveCount(0);

  await expect(content.locator("[data-tab='manual']")).toHaveText("Saisies par vous · 29");
  await expect(content.locator("[data-tab='auto']")).toHaveText("Reconnues · 0");
  await expect(content.locator("[data-tab='corrected']")).toHaveText("Corrigées · 0");
  await expect(content.locator(".ui-thumb")).toHaveCount(24);
  await content.locator("[data-member-more]").click();
  await expect(content.locator(".ui-thumb")).toHaveCount(29);
  await expect(content.locator("[data-member-more]")).toHaveCount(0);

  await content.locator("[data-tab='auto']").click();
  await expect(content).toContainText("Aucune photo dans cette catégorie pour le moment.");
  await expect(content.locator("[data-tab='auto']")).toBeFocused();
  await expect(content).toContainText("n'est jamais utilisée pour reconnaître Nora");

  await content.locator("[data-tab='manual']").click();
  await content.locator(".ui-thumb").first().click();
  await expect(page.locator("#photo-detail-dialog")).toBeVisible();
  await expect(page.locator("#photo-detail-people [data-photo-person='u-nora'] .ui-provenance")).toHaveText("Saisie par vous");
  await expect(page.locator("#photo-detail-people [data-photo-wrong]")).toHaveCount(0);
  await expect(page.locator("#photo-annotations-form")).toBeVisible();
  await expect(page.locator("#photo-detail-dialog")).toContainText("Ce n'est pas l'original");
});

test("la fiche permet de modifier le membre ; sans identification disponible, aucune action de reconnaissance n'est proposée", async ({ page }) => {
  await seed(page, 3);
  await page.goto("/#/famille/membre/u-alex");
  const content = page.locator("[data-family-member-content]");
  await expect(content.locator("[data-member-action='replace'], [data-member-action='stop'], [data-member-identification]")).toHaveCount(0);
  await expect(page.locator("#family-open-identification")).toBeHidden();
  await content.locator("[data-member-action='edit']").click();
  await expect(page.locator("#add-member-dialog")).toBeVisible();
});

test("Famille : les groupes ont leur écran, annoncé par une ligne ; la fusion annonce d'emblée ce qui n'est pas repris", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seed(page, 2);
  await page.goto("/#/famille");
  await expect(page.locator("#family-groups-row-count")).toHaveText("1 groupe");
  await expect(page.locator("#memory-groups-panel")).toBeHidden();
  await page.locator("#family-open-groups").click();
  await expect(page.locator("#memory-groups-panel")).toBeVisible();
  await expect(page.locator("[data-memory-group]")).toContainText("Duo");

  await page.goto("/#/famille");
  await page.locator("#family-merge-members").click();
  await page.locator("#merge-picker-dialog").getByRole("button", { name: "Nora" }).click();
  const dialog = page.getByRole("dialog", { name: /Fusionner « Nora »/ });
  const note = dialog.getByText("Les autorisations et références d'identification ne sont pas fusionnées");
  await expect(note).toBeVisible();
  const order = await dialog.evaluate(node => {
    const text = [...node.querySelectorAll("form > *")].map(child => child.textContent);
    return text.findIndex(value => value.includes("ne sont pas fusionnées")) < text.findIndex(value => value.includes("seront rattachés"));
  });
  expect(order).toBe(true);
});

test("le panneau d'identification n'est plus sur Famille ; sans le build d'évaluation, l'écran Identification le dit", async ({ page }) => {
  await seed(page, 1);
  await page.goto("/#/famille");
  await expect(page.locator("#face-experimental-root")).toBeHidden();
  await expect(page.locator("#view-famille > [data-family-home] #face-experimental-root")).toHaveCount(0);
  await page.goto("/#/famille/identification");
  await expect(page.locator("[data-family-identification-unavailable]")).toBeVisible();
});
