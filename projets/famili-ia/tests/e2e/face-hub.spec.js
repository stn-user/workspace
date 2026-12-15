import { expect, test } from "@playwright/test";

const onboardingKey = "famili-ia-source-choice-complete";
const hash = char => char.repeat(64);

async function open(page) {
  await page.addInitScript(key => localStorage.setItem(key, "true"), onboardingKey);
  await page.route("http://127.0.0.1:11434/**", route => route.abort("connectionrefused"));
  await page.goto("/#/famille");
  await expect(page.locator("#app-splash")).toBeHidden({ timeout: 15_000 });
}

test("le hub affiche une seule action principale par état, les trois chiffres et les personnes", async ({ page }) => {
  await open(page);
  const rendered = await page.evaluate(async () => {
    const { deriveIdentificationState } = await import("/identification-state.js");
    const { renderIdentificationHub } = await import("/identification-view.js");
    const person = { id: "u-a", name: "Nora", authorization: "active", references: 1, identified: 4 };
    const photos = [{ id: "p1", hash: "a".repeat(64) }, { id: "p2", hash: "b".repeat(64) }];
    const group = { profileId: "u-a", items: [{ photoId: "p1", faceNumber: 1 }, { photoId: "p2", faceNumber: 1 }] };
    const cases = {
      none: { members: [] },
      ready: { members: [person], photos },
      review: { members: [person], reviewGroups: [group], analysis: { unknown: 3 }, analyzedHashes: ["a".repeat(64)], photos, associations: [{}, {}] },
      done: { members: [person], analysis: { unknown: 3 }, analyzedHashes: ["a".repeat(64), "b".repeat(64)], photos, associations: [{}] },
      running: { members: [person], running: true, progress: { completed: 3, total: 12 } }
    };
    const clicks = [];
    const out = {};
    for (const [name, input] of Object.entries(cases)) {
      const host = document.createElement("div");
      document.body.append(host);
      const derived = deriveIdentificationState(input);
      renderIdentificationHub(host, {
        derived,
        hasAnalysis: true,
        onAction: action => clicks.push([name, action]),
        onPerson: id => clicks.push([name, `person:${id}`]),
        onRerun: () => clicks.push([name, "rerun"]),
        onCancelAnalysis: () => clicks.push([name, "cancel-analysis"]),
        onCancelRun: () => clicks.push([name, "cancel-run"])
      });
      out[name] = {
        state: host.querySelector("[data-identification-state]").dataset.identificationState,
        title: host.querySelector(".ui-action-card__title").textContent,
        buttons: [...host.querySelectorAll(".ui-action-card button")].map(button => button.textContent),
        stats: [...host.querySelectorAll("[data-stat]")].map(cell => `${cell.dataset.stat}:${cell.querySelector("b").textContent}`),
        progress: host.querySelector("progress")?.value ?? null,
        people: host.querySelectorAll("[data-identification-person]").length
      };
      host.querySelector(".ui-action-card button")?.click();
      host.querySelector("[data-identification-person]")?.click();
      host.querySelector("[data-identification-action='rerun']")?.click();
    }
    return { out, clicks };
  });
  expect(rendered.out.none).toMatchObject({ state: "none", title: "Commencez par une personne", buttons: ["Reconnaître une personne"], stats: [] });
  expect(rendered.out.ready).toMatchObject({ state: "ready", buttons: ["Analyser 2 nouvelles photos"], stats: [] });
  expect(rendered.out.review).toMatchObject({ state: "review", title: "2 photos à confirmer", buttons: ["Confirmer le groupe"], stats: ["recognized:2", "toConfirm:2", "unknown:3"] });
  expect(rendered.out.done).toMatchObject({ state: "done", title: "Tout est à jour", buttons: ["Analyser de nouveau"], stats: ["recognized:1", "toConfirm:0", "unknown:3"] });
  expect(rendered.out.running).toMatchObject({ state: "running", buttons: ["Annuler l'analyse"], progress: 3, people: 1 });
  expect(rendered.clicks).toContainEqual(["none", "recognize"]);
  expect(rendered.clicks).toContainEqual(["ready", "analyse"]);
  expect(rendered.clicks).toContainEqual(["review", "review"]);
  expect(rendered.clicks).toContainEqual(["done", "rerun"]);
  expect(rendered.clicks).toContainEqual(["running", "cancel-run"]);
  expect(rendered.clicks).toContainEqual(["done", "person:u-a"]);
});

test("« À confirmer » : grille par personne, toutes bonnes par défaut, vignette touchée = écartée, bouton chiffré, Plus tard et état vide", async ({ page }) => {
  await open(page);
  const result = await page.evaluate(async () => {
    const { renderReviewScreen } = await import("/identification-review-view.js");
    const host = document.createElement("div");
    host.id = "r6-host";
    document.body.append(host);
    const calls = [];
    const groups = [{ profileId: "u-a", name: "Nora", items: ["1", "2", "3"].map(key => ({ key: `p${key}/1`, label: `Photo ${key}`, src: null })) }];
    const handlers = {
      onConfirm: async (profileId, excluded) => { calls.push(["confirm", profileId, excluded]); },
      onReject: async profileId => { calls.push(["reject", profileId]); },
      onLater: () => calls.push(["later"]),
      onBack: () => calls.push(["back"])
    };
    renderReviewScreen(host, { groups, ...handlers });
    window.__r6 = { calls, host, handlers, renderEmpty: () => renderReviewScreen(host, { groups: [], ...handlers }) };
    return true;
  });
  expect(result).toBe(true);
  const host = page.locator("#r6-host");
  const confirm = host.locator("[data-review-confirm]");
  await expect(confirm).toHaveText("Confirmer 3 photos");
  await expect(host.locator("[data-review-reject]")).toBeVisible();
  await expect(host.locator(".ui-thumb[aria-pressed='true']")).toHaveCount(0);

  await host.locator(".ui-thumb").nth(1).click();
  await expect(confirm).toHaveText("Confirmer 2 photos · 1 écartée");
  await confirm.click();
  expect(await page.evaluate(() => window.__r6.calls)).toEqual([["confirm", "u-a", ["p2/1"]]]);

  await host.locator(".ui-thumb").nth(0).click();
  await host.locator(".ui-thumb").nth(2).click();
  await expect(confirm).toHaveText("Aucune de ces photos n'est Nora");
  await expect(host.locator("[data-review-reject]")).toBeHidden();
  await host.locator(".ui-thumb").nth(0).click();
  await host.locator("[data-review-reject]").click();
  expect((await page.evaluate(() => window.__r6.calls)).at(-1)).toEqual(["reject", "u-a"]);

  await host.locator("[data-review-later]").click();
  expect((await page.evaluate(() => window.__r6.calls)).at(-1)).toEqual(["later"]);

  await page.evaluate(() => window.__r6.renderEmpty());
  await expect(host).toContainText("Rien à confirmer");
  await host.getByRole("button", { name: "Retour à Identification" }).click();
  expect((await page.evaluate(() => window.__r6.calls)).at(-1)).toEqual(["back"]);
});

test("fiche photo : provenance par personne, correction en trois appuis (photo, « Ce n'est pas », personne), « Une autre personne »", async ({ page }) => {
  await open(page);
  await page.evaluate(async () => {
    const { renderPhotoPeople } = await import("/photo-sheet-view.js");
    const host = document.createElement("div");
    host.id = "r7-host";
    document.body.append(host);
    const calls = [];
    const entries = [
      { profileId: "u-a", name: "Nora", kind: "manual", text: "Saisie par vous", wrongable: false },
      { profileId: "u-b", name: "Alex", kind: "identified", text: "Identifiée automatiquement par Famili-IA le 15/12/2026 (confiance élevée), non revue par vous ; vous pouvez la corriger", wrongable: true },
      { profileId: "u-c", name: "<i>Léo</i>", kind: "corrected", text: "Corrigée par vous ; cette correction prime sur toute nouvelle analyse", wrongable: true }
    ];
    renderPhotoPeople(host, {
      entries,
      choices: [{ id: "u-a", name: "Nora" }, { id: "u-b", name: "Alex" }],
      onCorrect: async (entry, right) => { calls.push([entry.profileId, right]); }
    });
    window.__r7 = { calls };
  });
  const host = page.locator("#r7-host");
  await expect(host.locator(".ui-provenance")).toHaveText(["Saisie par vous", "Identifiée par Famili-IA", "Corrigée"]);
  await expect(host.locator("[data-photo-wrong]")).toHaveCount(2);
  await expect(host.locator("[data-photo-person='u-a'] [data-photo-wrong]")).toHaveCount(0);
  await expect(host.locator("[data-photo-person='u-b'] .photo-person__choices")).toBeHidden();

  await host.locator("[data-photo-person='u-b'] [data-photo-wrong]").click();
  await expect(host.locator("[data-photo-person='u-b'] [data-photo-right]")).toHaveText(["Nora", "Une autre personne"]);
  await host.locator("[data-photo-person='u-b'] [data-photo-right]").first().click();
  expect(await page.evaluate(() => window.__r7.calls)).toEqual([["u-b", "u-a"]]);

  await host.locator("[data-photo-person='u-c'] [data-photo-wrong]").click();
  await host.locator("[data-photo-person='u-c'] [data-photo-right='']").click();
  expect((await page.evaluate(() => window.__r7.calls)).at(-1)).toEqual(["u-c", null]);
  await expect(host.locator("i")).toHaveCount(0);
});

async function prepareAnalyzeSheet(page) {
  await open(page);
  await page.evaluate(async () => {
    const { createAnalyzeSheet } = await import("/face-analyze-sheet.js");
    const photos = [
      { documentId: "d1", name: "un.jpg", hash: `sha256:${"a".repeat(64)}`, importId: "2026-12-01" },
      { documentId: "d2", name: "deux.jpg", hash: `sha256:${"b".repeat(64)}`, importId: "2026-12-01" },
      { documentId: "d3", name: "trois.jpg", hash: `sha256:${"c".repeat(64)}`, importId: "2026-12-10" }
    ];
    const sheet = createAnalyzeSheet({ listPhotos: () => photos });
    window.__analyze = options => { window.__choice = undefined; sheet.open(options).then(choice => { window.__choice = choice; }); };
  });
}

const dialog = page => page.locator("dialog[data-face-analyze-sheet]");

test("« Autoriser cette analyse » : les nouvelles par défaut, accord valable une fois, aucune case par photo", async ({ page }) => {
  await prepareAnalyzeSheet(page);
  await page.evaluate(hashValue => window.__analyze({ scope: "new", analyzedHashes: [hashValue] }), hash("a"));
  await expect(dialog(page).getByRole("button", { name: "Les nouvelles (2)" })).toHaveAttribute("aria-pressed", "true");
  await expect(dialog(page).locator("input[type=checkbox]")).toHaveCount(2);
  const go = dialog(page).locator("[data-face-analyze-go]");
  await expect(go).toHaveText("Analyser 2 photos");
  await expect(go).toBeDisabled();
  await dialog(page).locator("[data-face-analyze-agree]").check();
  await expect(go).toBeDisabled();
  await dialog(page).locator("[data-face-analyze-no-minors]").check();
  await expect(go).toBeEnabled();
  await expect(dialog(page)).toContainText("Mon accord ne vaut que pour cette fois");
  await go.click();
  expect(await page.evaluate(() => window.__choice)).toEqual({ scope: "new", photoIds: ["d2", "d3"], noMinorsConfirmed: true });
  await expect(dialog(page)).toHaveCount(0);
});

test("périmètres « Un import » et « Ma sélection » ; « Toutes » n'existe que pour la réanalyse globale ; annuler ne renvoie rien", async ({ page }) => {
  await prepareAnalyzeSheet(page);
  await page.evaluate(() => window.__analyze({ scope: "new", analyzedHashes: [] }));
  await expect(dialog(page).getByRole("button", { name: "Toutes" })).toHaveCount(0);
  await dialog(page).locator("[data-face-analyze-agree]").check();
  await dialog(page).locator("[data-face-analyze-no-minors]").check();

  await dialog(page).getByRole("button", { name: "Un import…" }).click();
  await expect(dialog(page).locator("[data-face-analyze-go]")).toBeDisabled();
  await dialog(page).locator("[data-face-analyze-import]").selectOption("2026-12-01");
  await expect(dialog(page).locator("[data-face-analyze-go]")).toHaveText("Analyser 2 photos");

  await dialog(page).getByRole("button", { name: "Ma sélection…" }).click();
  await dialog(page).locator(".ui-thumb").nth(2).click();
  await expect(dialog(page).locator("[data-face-analyze-go]")).toHaveText("Analyser 1 photo");
  await dialog(page).locator("[data-face-analyze-go]").click();
  expect(await page.evaluate(() => window.__choice)).toEqual({ scope: "selection", photoIds: ["d3"], noMinorsConfirmed: true });

  await page.evaluate(() => window.__analyze({ scope: "all", analyzedHashes: [] }));
  await expect(dialog(page).getByRole("button", { name: "Toutes" })).toHaveAttribute("aria-pressed", "true");
  await dialog(page).locator("[data-face-analyze-cancel]").click();
  expect(await page.evaluate(() => window.__choice)).toBeNull();
});
