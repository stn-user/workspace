import { expect, test } from "@playwright/test";

const onboardingKey = "famili-ia-source-choice-complete";
// PNG fictif 1×1 : le portrait est recadré en carré puis réencodé en JPEG réduit par l'application.
const PNG_1X1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64"
);

async function open(page, hash) {
  await page.addInitScript(key => localStorage.setItem(key, "true"), onboardingKey);
  await page.route("http://127.0.0.1:11434/**", route => route.abort("connectionrefused"));
  await page.goto(hash);
  await expect(page.locator("#app-splash")).toBeHidden({ timeout: 15_000 });
}

const storedFamily = page => page.evaluate(async () => (await import("/db.js")).getAll("family"));

test("Famille est une destination du dock et Vos données se trouve dans l'Accueil", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, "/#/accueil");
  const dock = page.locator(".bottom-nav .nav-item");
  await expect(dock).toHaveText([/Accueil/, /Recherche/, /Famille/, /Foyer/, /Rappels/]);
  await expect(page.locator(".bottom-nav [data-nav='vos-donnees']")).toHaveCount(0);

  await page.locator("#view-accueil [data-open-view='vos-donnees']").first().click();
  await expect(page.locator("#view-vos-donnees")).toBeVisible();

  await page.locator(".bottom-nav [data-nav='famille']").click();
  await expect(page).toHaveURL(/#\/famille$/);
  await expect(page.locator(".bottom-nav [data-nav='famille']")).toHaveAttribute("aria-current", "page");
  await expect(page.locator("#family-members-panel")).toBeVisible();
  await page.locator("#family-open-groups").click();
  await expect(page).toHaveURL(/#\/famille\/groupes$/);
  await expect(page.locator("#add-memory-group")).toBeVisible();
});

test("le portrait est facultatif, local, modifiable et supprimable, sans effet sur l'autorisation faciale", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, "/#/famille");
  const requests = [];
  page.on("request", request => { if (!request.url().startsWith("http://127.0.0.1")) requests.push(request.url()); });

  await page.locator("#add-first-family-member").click();
  await page.fill("#member-name-input", "Nora");
  await expect(page.locator("#member-portrait-state")).toContainText("Aucun portrait");
  await expect(page.locator("#member-portrait-preview")).toHaveText("N");
  await expect(page.locator("#member-portrait-remove")).toBeHidden();
  await expect(page.locator("#member-portrait-hint")).toContainText("Ce n'est pas une référence d'identification");

  await page.setInputFiles("#member-portrait-input", { name: "nora.png", mimeType: "image/png", buffer: PNG_1X1 });
  await expect(page.locator("#member-portrait-preview img")).toBeVisible();
  await expect(page.locator("#member-portrait-choose")).toHaveText("Changer le portrait");
  await page.locator("#add-member-form [type='submit']").click();

  const card = page.locator("[data-family-member] .dm-portrait img");
  await expect(card).toHaveCount(1);
  let [member] = await storedFamily(page);
  expect(member.portrait).toMatchObject({ schemaVersion: 1, mimeType: "image/jpeg" });
  expect(member.portrait.dataUrl).toMatch(/^data:image\/jpeg;base64,/);
  expect(member.portrait.byteLength).toBeLessThanOrEqual(48 * 1024);
  expect(member.faceAuthorization).toBeUndefined();

  await page.reload();
  await expect(page.locator("#app-splash")).toBeHidden({ timeout: 15_000 });
  await expect(page.locator("[data-family-member] .dm-portrait img")).toHaveCount(1);

  await page.getByRole("button", { name: "Nora", exact: true }).click();
  await page.locator("[data-member-action='edit']").click();
  await expect(page.locator("#member-portrait-state")).toContainText("Portrait enregistré");
  await page.locator("#member-portrait-remove").click();
  await expect(page.locator("#member-portrait-state")).toContainText("Portrait retiré");
  await page.locator("#add-member-form [type='submit']").click();
  await expect(page.locator("[data-family-member] .dm-portrait")).toHaveText("N");
  [member] = await storedFamily(page);
  expect("portrait" in member).toBe(false);
  expect(requests).toEqual([]);
});

test("un fichier illisible est refusé et la fiche reste enregistrable sans portrait", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, "/#/famille");
  await page.locator("#add-first-family-member").click();
  await page.fill("#member-name-input", "Lucie");
  await page.setInputFiles("#member-portrait-input", { name: "faux.png", mimeType: "image/png", buffer: Buffer.from("pas une image") });
  await expect(page.locator("#member-form-status")).toContainText("illisible");
  await expect(page.locator("#member-portrait-preview")).toHaveText("L");
  await page.locator("#add-member-form [type='submit']").click();
  await expect(page.locator("[data-family-member]")).toHaveCount(1);
  const [member] = await storedFamily(page);
  expect("portrait" in member).toBe(false);
});

test("la fusion est proposée depuis « Organiser » et choisit la fiche à fusionner", async ({ page }) => {
  await open(page, "/#/accueil");
  await page.evaluate(async () => {
    const { put } = await import("/db.js");
    await put("family", { id: "u-a", name: "Camille", role: "Member", avatar: "C", access: "limited", birthDate: null });
    await put("family", { id: "u-b", name: "Cam", role: "Member", avatar: "C", access: "limited", birthDate: null });
  });
  await page.goto("/#/famille");
  await page.reload();
  await expect(page.locator("#app-splash")).toBeHidden({ timeout: 15_000 });
  await page.locator("#family-merge-members").click();
  await page.locator("#merge-picker-dialog").getByRole("button", { name: "Camille" }).click();
  await expect(page.getByRole("dialog", { name: /Fusionner « Camille »/ })).toBeVisible();
  await expect(page.locator("#merge-member-dialog")).toContainText("Le portrait du profil conservé est gardé");
});
