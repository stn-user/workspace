import { expect, test } from "@playwright/test";

const onboardingKey = "famili-ia-source-choice-complete";

async function open(page) {
  await page.addInitScript(key => localStorage.setItem(key, "true"), onboardingKey);
  await page.route("http://127.0.0.1:11434/**", route => route.abort("connectionrefused"));
  await page.goto("/#/famille");
  await expect(page.locator("#app-splash")).toBeHidden({ timeout: 15_000 });
  // Session factice : trace des appels, aucun moteur ni photo réelle.
  await page.evaluate(async () => {
    const { createRecognizeSheet } = await import("/face-recognize-sheet.js");
    const calls = [];
    const state = { authorized: false, references: false, failWith: null, needsAdult: false };
    const session = {
      getEligibleProfiles: () => [{ id: "u-nora", name: "Nora" }],
      getAuthorizedProfiles: () => (state.authorized ? [{ id: "u-nora", name: "Nora" }] : []),
      getReferenceProfiles: async () => (state.references ? [{ id: "u-nora", name: "Nora" }] : []),
      requiresAdultConfirmation: () => state.needsAdult,
      authorizeProfile: async (id, options) => { calls.push(["authorize", id, options]); state.authorized = true; },
      enrollReference: async options => {
        calls.push(["enroll", options.profileId, options.noMinorsConfirmed, options.file instanceof Blob]);
        if (state.failWith) throw Object.assign(new Error("technique"), { code: state.failWith });
      },
      replaceReference: async options => { calls.push(["replace", options.profileId, options.noMinorsConfirmed]); }
    };
    const sheet = createRecognizeSheet({
      session,
      listPhotos: () => [{ documentId: "doc-1", name: "portrait-1.jpg" }, { documentId: "doc-2", name: "portrait-2.jpg" }],
      readPhoto: async id => { calls.push(["read", id]); return new Blob([Uint8Array.of(1)], { type: "image/jpeg" }); },
      grantNextTask: granted => calls.push(["grant", granted])
    });
    window.__recognize = { calls, state, open: options => { window.__result = undefined; sheet.open(options).then(result => { window.__result = result; }); } };
  });
}

const sheet = page => page.locator("dialog[data-face-recognize]");
const calls = page => page.evaluate(() => window.__recognize.calls);

test("« Terminer » exige les accords distincts, la confirmation sans mineur et une photo de référence", async ({ page }) => {
  await open(page);
  await page.evaluate(() => window.__recognize.open({ profileId: "u-nora" }));
  await expect(sheet(page)).toBeVisible();
  await expect(sheet(page).getByRole("heading", { name: "Reconnaître Nora" })).toBeVisible();
  const finish = sheet(page).locator("[data-face-recognize-finish]");
  await expect(finish).toBeDisabled();
  await expect(sheet(page).locator("[data-face-recognize-adult]")).toBeHidden();

  await sheet(page).locator("[data-face-recognize-person]").check();
  await sheet(page).locator("[data-face-recognize-analysis]").check();
  await sheet(page).locator("[data-face-recognize-no-minors]").check();
  await expect(finish).toBeDisabled();
  await sheet(page).locator(".ui-thumb").first().click();
  await expect(sheet(page).locator(".ui-thumb").first()).toHaveAttribute("aria-pressed", "true");
  await expect(finish).toBeEnabled();
  await sheet(page).locator("[data-face-recognize-person]").uncheck();
  await expect(finish).toBeDisabled();
});

test("création : accord de la personne enregistré, accord d'analyse consommé une fois, photo lue seulement après les accords", async ({ page }) => {
  await open(page);
  await page.evaluate(() => { window.__recognize.state.needsAdult = true; window.__recognize.open({ profileId: "u-nora" }); });
  const finish = sheet(page).locator("[data-face-recognize-finish]");
  await sheet(page).locator("[data-face-recognize-person]").check();
  await sheet(page).locator("[data-face-recognize-analysis]").check();
  await sheet(page).locator("[data-face-recognize-no-minors]").check();
  await sheet(page).locator(".ui-thumb").nth(1).click();
  await expect(finish).toBeDisabled();
  await sheet(page).locator("[data-face-recognize-adult]").check();
  await finish.click();
  await expect(sheet(page)).toHaveCount(0);

  expect(await calls(page)).toEqual([
    ["authorize", "u-nora", { individuallyAuthorized: true, adultConfirmedByHolder: true }],
    ["read", "doc-2"],
    ["grant", true],
    ["enroll", "u-nora", true, true],
    ["grant", false]
  ]);
  expect(await page.evaluate(() => window.__result)).toEqual({ profileId: "u-nora", replaced: false });
});

test("remplacement : l'accord de la personne déjà enregistré n'est pas redemandé et la référence est remplacée", async ({ page }) => {
  await open(page);
  await page.evaluate(() => { Object.assign(window.__recognize.state, { authorized: true, references: true }); window.__recognize.open({ profileId: "u-nora", replace: true }); });
  await expect(sheet(page).getByRole("heading", { name: "Nouvelle photo de référence pour Nora" })).toBeVisible();
  await expect(sheet(page).locator("[data-face-recognize-person]")).toBeHidden();
  await sheet(page).locator("[data-face-recognize-analysis]").check();
  await sheet(page).locator("[data-face-recognize-no-minors]").check();
  await sheet(page).locator("input[type=file]").setInputFiles({ name: "ref.png", mimeType: "image/png", buffer: Buffer.from([1, 2, 3]) });
  await expect(sheet(page)).toContainText("Fichier choisi : ref.png");
  await sheet(page).locator("[data-face-recognize-finish]").click();
  await expect(sheet(page)).toHaveCount(0);
  const recorded = await calls(page);
  expect(recorded.some(([name]) => name === "authorize")).toBe(false);
  expect(recorded).toContainEqual(["replace", "u-nora", true]);
  expect(await page.evaluate(() => window.__result)).toEqual({ profileId: "u-nora", replaced: true });
});

test("une photo avec plusieurs visages affiche une consigne claire, garde la feuille ouverte et libère l'accord d'analyse", async ({ page }) => {
  await open(page);
  await page.evaluate(() => { window.__recognize.state.failWith = "multiple-faces"; window.__recognize.open({ profileId: "u-nora" }); });
  await sheet(page).locator("[data-face-recognize-person]").check();
  await sheet(page).locator("[data-face-recognize-analysis]").check();
  await sheet(page).locator("[data-face-recognize-no-minors]").check();
  await sheet(page).locator(".ui-thumb").first().click();
  await sheet(page).locator("[data-face-recognize-finish]").click();
  await expect(sheet(page)).toContainText("Plusieurs visages ont été détectés. Choisissez une photo où la personne apparaît seule.");
  await expect(sheet(page)).toBeVisible();
  await expect(sheet(page).locator("[data-face-recognize-finish]")).toBeEnabled();
  expect((await calls(page)).at(-1)).toEqual(["grant", false]);
});

test("annuler ne lit aucune photo et n'enregistre rien", async ({ page }) => {
  await open(page);
  await page.evaluate(() => window.__recognize.open({ profileId: "u-nora" }));
  await sheet(page).locator("[data-face-recognize-cancel]").click();
  await expect(sheet(page)).toHaveCount(0);
  expect(await calls(page)).toEqual([]);
  expect(await page.evaluate(() => window.__result)).toBe(false);
});
