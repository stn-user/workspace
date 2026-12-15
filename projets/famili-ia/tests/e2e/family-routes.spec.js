import { expect, test } from "@playwright/test";

const onboardingKey = "famili-ia-source-choice-complete";

async function open(page, hash) {
  await page.addInitScript(key => localStorage.setItem(key, "true"), onboardingKey);
  await page.route("http://127.0.0.1:11434/**", route => route.abort("connectionrefused"));
  await page.goto(hash);
  await expect(page.locator("#app-splash")).toBeHidden({ timeout: 15_000 });
}

const dockFamille = page => page.locator(".bottom-nav [data-nav='famille']");

test("les routes de Famille s'affichent avec retour, focus sur le titre et dock Famille actif", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const requests = [];
  page.on("request", request => { if (!request.url().startsWith("http://127.0.0.1")) requests.push(request.url()); });
  await open(page, "/#/famille/identification");

  const title = page.locator("#family-identification-title");
  await expect(title).toBeVisible();
  await expect(title).toBeFocused();
  await expect(page).toHaveTitle(/Identification \| Famili-IA/);
  await expect(dockFamille(page)).toHaveAttribute("aria-current", "page");
  await expect(page.locator("#family-members-panel")).toBeHidden();

  await page.evaluate(() => { location.hash = "#/famille/identification/a-confirmer"; });
  await expect(page.locator("#family-review-title")).toBeFocused();
  await expect(page.locator("[data-family-screen-panel='a-confirmer'] [data-family-back]")).toContainText("Identification");

  await page.locator("[data-family-screen-panel='a-confirmer'] [data-family-back]").click();
  await expect(page).toHaveURL(/#\/famille\/identification$/);
  await expect(title).toBeFocused();

  await page.locator("[data-family-screen-panel='identification'] [data-family-back]").click();
  await expect(page).toHaveURL(/#\/famille$/);
  await expect(page.locator("#family-title")).toBeFocused();
  await expect(page.locator("#family-members-panel")).toBeVisible();
  await expect(dockFamille(page)).toHaveAttribute("aria-current", "page");
  expect(requests).toEqual([]);
});

test("la fiche membre et les groupes s'ouvrent par leur route, la fiche inconnue le dit, le dock ramène à Famille", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, "/#/accueil");
  await page.evaluate(async () => {
    const { put } = await import("/db.js");
    await put("family", { id: "u-route", name: "Nora", role: "Member", avatar: "N", access: "limited", birthDate: null });
  });
  await page.reload();
  await expect(page.locator("#app-splash")).toBeHidden({ timeout: 15_000 });

  await page.goto("/#/famille/membre/u-route");
  await expect(page.locator("#family-member-title")).toHaveText("Nora");
  await expect(page.locator("#family-member-title")).toBeFocused();
  await expect(page.locator("[data-family-member-missing]")).toBeHidden();

  await page.evaluate(() => { location.hash = "#/famille/membre/inconnu"; });
  await expect(page.locator("[data-family-member-missing]")).toBeVisible();

  await page.evaluate(() => { location.hash = "#/famille/groupes"; });
  await expect(page.locator("#family-groups-title")).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(page.locator("[data-family-screen-panel='groupes'] [data-family-back]")).toBeFocused();

  await dockFamille(page).click();
  await expect(page).toHaveURL(/#\/famille$/);
  await expect(page.locator("#add-memory-group")).toBeHidden();
  await expect(page.locator("#family-open-groups")).toBeVisible();

  await page.goBack();
  await expect(page.locator("#family-groups-title")).toBeVisible();
});

test("une route de Famille inconnue et l'alias #/famille ouvrent l'accueil de Famille", async ({ page }) => {
  await open(page, "/#/famille/inconnu/ailleurs");
  await expect(page.locator("#family-members-panel")).toBeVisible();
  await expect(page.locator("[data-family-screen-panel]:visible")).toHaveCount(0);
});

test("les composants communs sont accessibles au clavier et n'interprètent aucun HTML", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await open(page, "/#/famille");
  const result = await page.evaluate(async () => {
    const ui = await import("/ui-components.js");
    const sheets = await import("/ui-sheets.js");
    const host = document.createElement("div");
    host.id = "r1-host";
    document.body.append(host);
    const events = { selection: null, tab: null, action: 0 };
    const card = ui.createActionCard({ title: "<b>Titre</b>", text: "Texte", actionLabel: "Agir", onAction: () => { events.action += 1; } });
    const busy = ui.createActionCard({ state: "busy", title: "En cours", actionLabel: "Ignoré" });
    const grid = ui.createThumbnailGrid({
      items: [{ id: "p1", label: "Photo 1" }, { id: "p2", label: "Photo 2" }],
      selectable: true,
      onChange: set => { events.selection = [...set]; }
    });
    const tabs = ui.createPhotoTabs({
      label: "Photos",
      selected: "auto",
      tabs: [{ id: "auto", label: "Reconnues", count: 3 }, { id: "manual", label: "Saisies par vous", count: 0 }],
      onSelect: id => { events.tab = id; }
    });
    host.append(card.element, busy.element, grid, tabs, ui.createProvenancePill("manual"), ui.createProvenancePill("identified"), ui.createProvenancePill("corrected"));
    card.button.click();
    grid.querySelector("[data-thumb-id='p2']").click();
    tabs.querySelector("[data-tab='manual']").click();
    return {
      events,
      titleHtml: card.element.querySelector("b").innerHTML,
      busyRole: busy.element.getAttribute("role"),
      busyButtons: busy.element.querySelectorAll("button").length,
      pressed: [...grid.querySelectorAll("button")].map(b => b.getAttribute("aria-pressed")),
      tabsPressed: [...tabs.querySelectorAll("button")].map(b => b.getAttribute("aria-pressed")),
      tabLabel: tabs.querySelector("[data-tab='auto']").textContent,
      pills: [...host.querySelectorAll(".ui-provenance")].map(p => p.textContent),
      sizes: [...host.querySelectorAll("button")].map(b => Math.round(b.getBoundingClientRect().height)),
      count: [sheets.formatCount(0, "photo", "photos"), sheets.formatCount(1, "photo", "photos"), sheets.formatCount(5, "photo", "photos")]
    };
  });
  expect(result.events).toEqual({ selection: ["p2"], tab: "manual", action: 1 });
  expect(result.titleHtml).toBe("&lt;b&gt;Titre&lt;/b&gt;");
  expect(result.busyRole).toBe("status");
  expect(result.busyButtons).toBe(0);
  expect(result.pressed).toEqual(["false", "true"]);
  expect(result.tabsPressed).toEqual(["false", "true"]);
  expect(result.tabLabel).toBe("Reconnues · 3");
  expect(result.pills).toEqual(["Saisie par vous", "Identifiée par Famili-IA", "Corrigée"]);
  expect(Math.min(...result.sizes)).toBeGreaterThanOrEqual(44);
  expect(result.count).toEqual(["0 photos", "1 photo", "5 photos"]);
});

test("la feuille destructive annule par défaut, par Échap et sans interpréter de HTML ; elle ne confirme que sur demande", async ({ page }) => {
  await open(page, "/#/famille");
  const outcomes = await page.evaluate(async () => {
    const { confirmDestructiveSheet } = await import("/ui-sheets.js");
    const run = async act => {
      const decision = confirmDestructiveSheet({ title: "Arrêter de reconnaître <i>Nora</i> ?", items: ["2 photos reconnues"], keep: "Vos photos restent.", confirmLabel: "Supprimer" });
      await new Promise(resolve => setTimeout(resolve, 0));
      const dialog = document.querySelector("dialog[data-ui-sheet]");
      const info = { focused: document.activeElement?.hasAttribute("data-sheet-cancel"), heading: dialog.querySelector("h2").textContent, italics: dialog.querySelectorAll("i").length, class: dialog.className };
      act(dialog);
      return { info, confirmed: await decision, remaining: document.querySelectorAll("dialog[data-ui-sheet]").length };
    };
    return {
      cancel: await run(dialog => dialog.querySelector("[data-sheet-cancel]").click()),
      escape: await run(dialog => dialog.dispatchEvent(new Event("cancel", { cancelable: false })) && dialog.close()),
      confirm: await run(dialog => dialog.querySelector("[data-sheet-confirm]").click())
    };
  });
  expect(outcomes.cancel.info).toMatchObject({ focused: true, heading: "Arrêter de reconnaître <i>Nora</i> ?", italics: 0 });
  expect(outcomes.cancel.info.class).toContain("ui-dialog");
  expect([outcomes.cancel.confirmed, outcomes.escape.confirmed, outcomes.confirm.confirmed]).toEqual([false, false, true]);
  expect([outcomes.cancel.remaining, outcomes.escape.remaining, outcomes.confirm.remaining]).toEqual([0, 0, 0]);
});
