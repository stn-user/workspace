import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

const onboardingKey = "famili-ia-source-choice-complete";
const routes = [
  ["accueil", "/#/accueil"],
  ["recherche", "/#/recherche"],
  ["maison", "/#/maison"],
  ["famille", "/#/famille"],
  ["alertes", "/#/alertes"],
  ["detail", "/#/detail?id=playwright-missing"],
  ["assistant", "/#/assistant"],
  ["importer", "/#/importer"],
  ["profil", "/#/profil"],
  ["vos-donnees", "/#/vos-donnees"],
  ["plus", "/#/plus"]
];

const ollamaOrigin = "http://127.0.0.1:11434";

// Par défaut Ollama est coupé : les parcours restent déterministes et n'appellent jamais le vrai modèle local.
async function useIsolatedProfile(page, { ollama = "down" } = {}) {
  await page.addInitScript(key => localStorage.setItem(key, "true"), onboardingKey);
  if (ollama === "down") await page.route(`${ollamaOrigin}/**`, route => route.abort("connectionrefused"));
}

// Simule Ollama avec des données fictives : renvoie les corps de /api/chat reçus.
async function mockOllama(page) {
  const chatBodies = [];
  const cors = {
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "*",
    "access-control-allow-methods": "GET,POST,OPTIONS"
  };
  await page.route(`${ollamaOrigin}/**`, async route => {
    const request = route.request();
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    const { pathname } = new URL(request.url());
    if (pathname === "/api/tags") {
      return route.fulfill({ status: 200, headers: cors, contentType: "application/json", body: JSON.stringify({ models: [{ name: "qwen3:8b" }] }) });
    }
    if (pathname !== "/api/chat") return route.abort();
    const body = request.postDataJSON();
    chatBodies.push(body);
    const { evidence } = JSON.parse(body.messages[1].content);
    const item = evidence[0];
    const quote = item.text.trim();
    const content = JSON.stringify({
      status: "answered",
      answer: `Réponse fictive : ${quote}.`,
      claims: [{ text: `Le document indique « ${quote} ».`, citations: [{ evidenceId: item.id, quote }] }]
    });
    return route.fulfill({ status: 200, headers: cors, contentType: "application/json", body: JSON.stringify({ message: { role: "assistant", content } }) });
  });
  return chatBodies;
}

const fictionalInvoice = {
  name: "Facture piscine fictive.txt",
  mimeType: "text/plain",
  buffer: Buffer.from("FACTURE PISCINE FICTIVE\nMontant total : 321 euros TTC\nDossier de demonstration pour tests Famili-IA uniquement.")
};
const invoiceQuestion = "Quel est le montant de la piscine ?";

async function importFictionalFile(page, file) {
  await openView(page, "/#/importer");
  await page.locator("#import-input").setInputFiles(file);
  await expect(page.locator("#import-feedback")).toHaveAttribute("data-state", "success", { timeout: 30_000 });
}

async function openView(page, hash) {
  await page.goto(hash);
  await expect(page.locator("#app-splash")).toBeHidden({ timeout: 15_000 });
}

async function expectAuroreActionPill(page, selector, name) {
  const action = page.locator(selector);
  await expect(action).toBeVisible();
  await expect(action).toHaveAccessibleName(name);
  const reference = page.locator('#view-maison [data-house-category="tout"]');
  const referenceBackground = await reference.evaluate(element => getComputedStyle(element).backgroundColor);
  await expect(action).toHaveCSS("background-color", referenceBackground);
  const styles = async button => button.evaluate(element => {
    const style = getComputedStyle(element);
    return ["padding", "borderRadius", "borderColor", "backgroundColor", "color"]
      .map(property => style[property]);
  });
  expect(await styles(action)).toEqual(await styles(reference));
}

test("l’écran de garde reprend le style de l’onboarding avec le logo centré", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#/accueil");

  const splash = page.locator("#app-splash");
  const hero = splash.locator(".app-splash-hero");
  await expect(splash).toBeVisible();
  await expect(hero.locator(".logo-mark")).toBeVisible();
  await expect(hero.locator(".app-splash-name")).toHaveText("Famili-IA");
  await expect(splash.locator("h1, h2, button")).toHaveCount(0);
  await expect(splash.locator(".bgs i")).toHaveCount(3);
  await expect(splash.locator(".bgs i").first()).toHaveCSS("width", "120px");
  await expect(splash.locator(".bgs i").first()).toHaveCSS("position", "absolute");
  const halo = await hero.evaluate(element => getComputedStyle(element, "::before").backgroundImage);
  expect(halo).toContain("radial-gradient");

  const bounds = await hero.boundingBox();
  expect(bounds).not.toBeNull();
  expect(Math.abs(bounds.y + bounds.height / 2 - 422)).toBeLessThan(2);
  await expect(splash).toBeHidden({ timeout: 15_000 });
});

test("les vues standard ne chargent pas le worker du prototype facial", async ({ page }) => {
  await useIsolatedProfile(page);
  const facialWorkerUrls = [];
  const facialAssetRequests = [];
  const facialAssetPattern =
    /face-onnx-analysis|face-onnx-engine|face-analysis-task|face-matching|synthetic-face|face_detection_yunet|face_recognition_sface|onnxruntime-web|ort-wasm/i;

  page.on("worker", worker => {
    if (facialAssetPattern.test(worker.url())) facialWorkerUrls.push(worker.url());
  });
  page.on("request", request => {
    if (facialAssetPattern.test(request.url())) facialAssetRequests.push(request.url());
  });

  for (const [, hash] of routes) {
    await openView(page, hash);
  }

  expect(facialWorkerUrls).toEqual([]);
  expect(facialAssetRequests).toEqual([]);
});

test("les vues et le sélecteur d’apparence restent utilisables sur mobile et ordinateur", async ({ page }) => {
  await useIsolatedProfile(page);
  const uncaughtErrors = [];
  page.on("pageerror", error => uncaughtErrors.push(error.message));

  for (const [view, hash] of routes) {
    await openView(page, hash);
    await expect(page.locator(`#view-${view}`)).toBeVisible();
    const appearance = page.getByRole("combobox", { name: "Apparence de Famili-IA" });

    for (const width of [320, 390, 1400]) {
      await page.setViewportSize({ width, height: width < 500 ? 780 : 900 });
      await expect(appearance).toBeVisible();
      await appearance.selectOption("dark");
      await expect(page.locator("html")).toHaveAttribute("data-aurore", "dark");
      await expect(page.locator(".appearance-control .moon")).toHaveCSS("display", "inline");
      if (view === "alertes" && width === 390) {
        await page.locator("#experimental-deadline-title").click();
      }
      if (width === 390 && view === "importer") {
        await expectAuroreActionPill(page, "#view-importer .aurore-action-pill", "Voir mes fichiers");
      }
      if (width === 390 && view === "alertes") {
        await expectAuroreActionPill(page, "#experimental-deadline-refresh", "Actualiser les propositions");
      }
      const darkButtons = await page.locator(`#view-${view} .ui-button:visible`).evaluateAll(buttons =>
        buttons.map(button => {
          const style = getComputedStyle(button);
          const variant = [...button.classList].find(name => name.startsWith("ui-button--"));
          return { variant, color: style.color, background: style.backgroundColor };
        })
      );
      for (const button of darkButtons) {
        if (button.variant === "ui-button--primary") expect(button.color).toBe("rgb(255, 255, 255)");
        if (button.variant === "ui-button--secondary") {
          expect(button.color).toBe("rgb(240, 239, 255)");
          expect(button.background).not.toBe("rgb(255, 255, 255)");
        }
        if (button.variant === "ui-button--text") expect(button.color).toBe("rgb(196, 188, 255)");
        if (button.variant === "ui-button--danger") {
          expect(button.color).toBe("rgb(255, 231, 226)");
          expect(button.background).not.toBe("rgb(255, 255, 255)");
        }
      }
      if (width === 390 && ["accueil", "recherche", "maison"].includes(view)) {
        const main = page.locator(".main-content");
        await expect(main).toHaveCSS("color", "rgb(240, 239, 255)");
        const background = await main.evaluate(element => getComputedStyle(element).backgroundImage);
        expect(background).toContain("rgb(16, 18, 38)");
      }
      if (width === 390 && view === "recherche") {
        const searchAdd = page.locator("#view-recherche .aurore-kit .addbtn");
        await expect(searchAdd).toHaveAccessibleName("Ajouter des fichiers");
        const buttonStyles = await page.evaluate(() => {
          const styles = selector => {
            const button = document.querySelector(selector);
            const computed = getComputedStyle(button);
            return ["width", "height", "borderRadius", "backgroundImage", "color", "boxShadow"]
              .map(property => computed[property]);
          };
          return {
            search: styles("#view-recherche .aurore-kit .addbtn"),
            foyer: styles("#view-maison .addbtn")
          };
        });
        expect(buttonStyles.search).toEqual(buttonStyles.foyer);
      }
      await appearance.selectOption("light");
      await expect(page.locator("html")).toHaveAttribute("data-aurore", "light");
      await expect(page.locator(".appearance-control .sun")).toHaveCSS("display", "inline");

      const horizontalOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      );
      expect(horizontalOverflow, `${view} déborde à ${width}px`).toBeLessThanOrEqual(1);
      // Seul .main-content défile : le document ne doit pas avoir de second défilement vertical sous le menu.
      const documentExtra = await page.evaluate(() => document.scrollingElement.scrollHeight - innerHeight);
      expect(documentExtra, `${view} ajoute un second défilement à ${width}px`).toBeLessThanOrEqual(0);
      if (width < 500) await expect(page.locator(".bottom-nav")).toBeVisible();
      else await expect(page.locator(".sidebar")).toBeVisible();
    }

    if (view === "accueil") {
      await page.emulateMedia({ colorScheme: "dark" });
      await appearance.selectOption("system");
      await expect(page.locator("html")).toHaveAttribute("data-aurore", "dark");
      await page.emulateMedia({ colorScheme: "light" });
      await expect(page.locator("html")).toHaveAttribute("data-aurore", "light");
    }
  }

  expect(uncaughtErrors).toEqual([]);
});

test("l’onboarding personnalise le profil, garde sa démo fictive et permet de créer son espace", async ({ page }) => {
  const uncaughtErrors = [];
  page.on("pageerror", error => uncaughtErrors.push(error.message));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#/accueil");

  const onboarding = page.getByRole("dialog", { name: "Découvrir Famili-IA" });
  await expect(onboarding).toBeVisible();
  await onboarding.getByRole("button", { name: "Commencer" }).click();
  await expect(onboarding.getByRole("heading", { name: "Comment voulez-vous commencer ?" })).toBeVisible();
  await onboarding.getByRole("button", { name: /Créer mon espace/ }).click();
  await expect(onboarding.getByRole("heading", { name: "Comment vous appeler ?" })).toBeVisible();
  const name = onboarding.getByRole("textbox", { name: "Votre prénom ou surnom" });
  await expect(onboarding.locator("[data-name-initial]")).toHaveText("?");
  await expect(onboarding.locator("[data-name-greeting]")).toHaveText("là");
  await name.fill("Test Famili-IA");
  await expect(onboarding.locator("[data-name-initial]")).toHaveText("T");
  await expect(onboarding.locator("[data-name-greeting]")).toHaveText("Test");
  await name.press("Enter");

  await expect(onboarding.getByRole("heading", { name: "Où sont vos documents ?" })).toBeVisible();
  const drive = onboarding.locator('[data-source="1"]');
  await drive.click();
  await expect(drive).toHaveAttribute("aria-pressed", "true");
  await onboarding.getByRole("button", { name: "Continuer" }).click();
  await expect(onboarding.getByText("Aucun accès accordé")).toBeVisible();
  await onboarding.getByRole("button", { name: "Ouvrir mon espace" }).click();
  await expect(onboarding).toBeHidden();
  await expect(page.locator("#dashboard-user-name")).toHaveText("Test Famili-IA");

  await page.reload();
  await expect(page.locator("#app-splash")).toBeHidden({ timeout: 15_000 });
  await expect(page.locator("#dashboard-user-name")).toHaveText("Test Famili-IA");
  await page.goto("/#/plus");
  await page.locator("#view-plus [data-replay-demo]").click();
  await expect(onboarding.getByRole("heading", { name: "Toute votre famille, au même endroit" })).toBeVisible();
  await onboarding.getByRole("button", { name: "Continuer" }).click();
  await expect(onboarding.getByRole("heading", { name: /une seule mémoire/ })).toBeVisible();
  await onboarding.getByRole("button", { name: "Continuer" }).click();
  await expect(onboarding.getByRole("heading", { name: "Posez-la comme à un proche" })).toBeVisible();
  await expect.poll(() => onboarding.locator("[data-question-text]").textContent())
    .toBe("Quand se termine le contrat habitation ?");
  await expect(onboarding.getByText("Échéance : 12 décembre 2026.")).toBeVisible();
  await onboarding.getByRole("button", { name: "Continuer" }).click();
  await expect(onboarding.getByRole("heading", { name: "Retrouvez une personne dans vos souvenirs" })).toBeVisible();
  await expect(onboarding.getByText("Disponible dans la version d’évaluation")).toBeVisible();
  await onboarding.getByRole("button", { name: "Continuer" }).click();
  await expect(onboarding.getByRole("heading", { name: "Vos données restent sur votre appareil" })).toBeVisible();
  await onboarding.getByRole("button", { name: "Continuer" }).click();
  await expect(onboarding.getByText("Expérimental")).toBeVisible();
  await onboarding.getByRole("button", { name: "Continuer" }).click();
  await expect(onboarding.getByText("Aucun prix ni achat")).toBeVisible();
  await onboarding.getByRole("button", { name: "Terminer la visite" }).click();
  await expect(page).toHaveURL(/#\/plus$/);
  await expect(page.locator("#view-plus [data-replay-onboarding]")).toHaveCount(0);
  await expect(page.locator("#view-plus [data-replay-demo]")).toContainText("Visite guidée");
  await page.locator("#view-plus [data-replay-demo]").click();
  await expect(onboarding.getByRole("heading", { name: "Toute votre famille, au même endroit" })).toBeVisible();
  await expect(onboarding.getByRole("textbox", { name: "Votre prénom ou surnom" })).toHaveCount(0);
  await onboarding.getByRole("button", { name: "Quitter" }).click();
  await expect(onboarding).toBeHidden();
  await expect(page).toHaveURL(/#\/plus$/);
  await page.goto("/#/profil");
  await expect(page.locator("#profile-name")).toHaveText("Test Famili-IA");

  await page.goto("/#/plus");
  await page.locator("#view-plus [data-replay-demo]").click();
  for (let i = 0; i < 6; i++) await onboarding.getByRole("button", { name: "Continuer" }).click();
  await onboarding.getByRole("button", { name: "Créer mon espace" }).click();
  await expect(onboarding.getByRole("heading", { name: "Comment vous appeler ?" })).toBeVisible();
  await expect(onboarding.locator(".onbdots")).toHaveAttribute("aria-label", "Étape 1 sur 3");
  await onboarding.getByRole("textbox", { name: "Votre prénom ou surnom" }).fill("Espace créé après la démo");
  await expect(onboarding.locator("[data-name-initial]")).toHaveText("E");
  await expect(onboarding.locator("[data-name-greeting]")).toHaveText("Espace");
  await onboarding.getByRole("button", { name: "Continuer" }).click();
  await onboarding.getByRole("button", { name: "Continuer" }).click();
  await onboarding.getByRole("button", { name: "Ouvrir mon espace" }).click();
  await expect(onboarding).toBeHidden();
  await page.goto("/#/profil");
  await expect(page.locator("#profile-name")).toHaveText("Espace créé après la démo");
  expect(uncaughtErrors).toEqual([]);
});

test("la démo du premier lancement est une visite courte qui mène à la visite complète sans réseau externe", async ({ page }) => {
  const external = [];
  page.on("request", request => { if (!/^(http:\/\/(127\.0\.0\.1|localhost)|data:|blob:)/.test(request.url())) external.push(request.url()); });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#/accueil");
  const onboarding = page.getByRole("dialog", { name: "Découvrir Famili-IA" });
  await onboarding.getByRole("button", { name: "Commencer" }).click();
  await onboarding.getByRole("button", { name: /Découvrir avec un exemple/ }).click();
  await expect(onboarding.getByRole("heading", { name: "Toute votre famille, au même endroit" })).toBeVisible();
  await expect(onboarding.locator(".dm-portrait")).toHaveCount(4);
  await onboarding.getByRole("button", { name: "Continuer" }).click();
  await onboarding.getByRole("button", { name: "Continuer" }).click();
  await expect(onboarding.getByRole("heading", { name: "Vos données restent sur votre appareil" })).toBeVisible();
  await expect(onboarding.getByRole("button", { name: "Terminer la démo" })).toBeVisible();
  await onboarding.getByRole("button", { name: "Voir la visite complète" }).click();
  await expect(onboarding.getByRole("heading", { name: "Toute votre famille, au même endroit" })).toBeVisible();
  await expect(onboarding.locator(".onbdots")).toHaveAttribute("aria-label", "Étape 1 sur 7");
  await expect(onboarding).not.toContainText(/YuNet|SFace|SigLIP|Qwen|Ollama|faciale/);
  expect(external).toEqual([]);
});

test("la visite complète décrit l'identification livrée : À confirmer, correction, build d'évaluation, aucun nom de moteur", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#/accueil");
  const onboarding = page.getByRole("dialog", { name: "Découvrir Famili-IA" });
  await onboarding.getByRole("button", { name: "Commencer" }).click();
  await onboarding.getByRole("button", { name: /Découvrir avec un exemple/ }).click();
  await onboarding.getByRole("button", { name: "Continuer" }).click();
  await onboarding.getByRole("button", { name: "Continuer" }).click();
  await onboarding.getByRole("button", { name: "Voir la visite complète" }).click();
  for (let i = 0; i < 3; i += 1) await onboarding.getByRole("button", { name: "Continuer" }).click();
  await expect(onboarding.getByRole("heading", { name: "Retrouvez une personne dans vos souvenirs" })).toBeVisible();
  await expect(onboarding).toContainText("À confirmer");
  await expect(onboarding).toContainText("version d’évaluation");
  await expect(onboarding).not.toContainText(/YuNet|SFace|SigLIP|Qwen|Ollama|Profil et famille/);
});

test("les paramètres regroupent le profil et gardent les accès adaptés au mobile et au web", async ({ page }) => {
  await useIsolatedProfile(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await openView(page, "/#/maison");
  const appSettings = page.locator("#open-app-settings");
  await expect(appSettings).toHaveClass(/(?:^|\s)round(?:\s|$)/);
  await expect(appSettings).toHaveCSS("width", "44px");
  await expect(appSettings).toHaveCSS("height", "44px");
  await expect(appSettings.locator(".i")).toHaveCSS("width", "22px");
  await expect(appSettings.locator(".i")).toHaveCSS("height", "22px");
  await expect(appSettings.locator(".i")).toHaveCSS("fill", "none");
  await expect(appSettings.locator(".i")).toHaveCSS("stroke-width", "1.8px");
  await expect(appSettings.locator(".i")).toHaveCSS("stroke-linecap", "round");

  await page.locator("#open-app-settings").click();
  await page.locator('#settings-root [data-settings-open="profile"]').click();
  await expect(page).toHaveURL(/#\/plus\?section=profile$/);
  await expect(page.locator("#view-plus")).toBeVisible();
  await expect(page.locator("#settings-root")).toBeHidden();
  await expect(page.locator("#settings-profile")).toBeVisible();
  await expect(page.locator("#plus-title")).toHaveText("Profil et famille");
  await expect(page.locator("#plus-title")).toBeFocused();
  await expect(page.locator("#open-app-settings")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".sidebar [data-nav='profil']")).toHaveCount(0);
  await page.locator("#edit-name").fill("Alex Famili-IA");
  await page.locator("#save-profile").click();
  await expect(page.locator("#profile-save-status")).toContainText("Préférences enregistrées.");

  await page.locator("#settings-back").click();
  await expect(page).toHaveURL(/#\/plus$/);
  await expect(page.locator("#settings-root")).toBeVisible();
  await expect(page.locator("#plus-title")).toHaveText("Paramètres");
  await expect(page.locator('#settings-root [data-settings-open="profile"]')).toBeFocused();
  await expect(page.locator("#settings-root .settings-group > h2")).toHaveText(["Mon espace", "Fonctions", "Confiance", "Aide"]);
  await page.locator("#view-plus [data-appearance='dark']").click();
  await expect(page.locator("#aurore-theme")).toHaveValue("dark");
  await page.locator("#view-plus [data-appearance='light']").click();
  await page.locator('#settings-root [data-settings-open="subscription"]').click();
  await expect(page).toHaveURL(/#\/plus\?section=subscription$/);
  await expect(page.locator("#view-plus")).toContainText(/Aucun achat n['’]est proposé/);

  await page.locator("#open-app-settings").click();
  await expect(page).toHaveURL(/#\/maison$/);
  await expect(profileLink).toBeFocused();

  await openView(page, "/#/alertes");
  await page.locator("#view-alertes .alerts-data-link").click();
  await expect(page.locator("#view-vos-donnees")).toBeVisible();
  const mobileDock = page.locator(".bottom-nav .nav-item");
  await expect(mobileDock).toHaveCount(5);
  await expect(page.locator(".bottom-nav [data-nav='famille']")).toHaveAccessibleName("Famille");
  await expect(page.locator(".bottom-nav [data-nav='vos-donnees']")).toHaveCount(0);
  await expect(page.locator(".bottom-nav [aria-current='page']")).toHaveCount(0);
  await openView(page, "/#/accueil");
  await page.locator("#view-accueil [data-open-view='vos-donnees']").first().click();
  await expect(page.locator("#view-vos-donnees")).toBeVisible();

  await page.locator("#open-app-settings").click();
  await expect(page.locator("#view-plus")).toBeVisible();
  await expect(page.locator(".bottom-nav [aria-current='page']")).toHaveCount(0);

  await page.setViewportSize({ width: 1400, height: 900 });
  await openView(page, "/#/maison");
  await expect(page.locator("#open-app-settings")).toBeVisible();
  await page.locator("#open-app-settings").click();
  await expect(page.getByRole("heading", { name: "Paramètres" })).toBeVisible();
  await expect(page.locator(".sidebar [data-nav='profil']")).toHaveCount(0);
  await expect(page.locator("#settings-root")).toBeVisible();
  await page.goto("/#/profil");
  await expect(page).toHaveURL(/#\/plus\?section=profile$/);
  await expect(page.locator("#profile-name")).toBeVisible();
});

test("le swipe mobile est natif, suit l’ordre du menu et conserve l’historique", async ({ page }) => {
  await useIsolatedProfile(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await openView(page, "/#/accueil");

  const swipe = async (selector, fromX, fromY, toX, toY, pointerId) => {
    await page.evaluate(({ selector, fromX, fromY, toX, toY, identifier }) => {
      const target = document.querySelector(selector);
      const touch = (clientX, clientY) => ({ identifier, clientX, clientY });
      const dispatch = (type, clientX, clientY, touches) => {
        const event = new Event(type, { bubbles: true });
        Object.defineProperties(event, {
          touches: { value: touches },
          changedTouches: { value: [touch(clientX, clientY)] }
        });
        target.dispatchEvent(event);
      };
      dispatch("touchstart", fromX, fromY, [touch(fromX, fromY)]);
      dispatch("touchend", toX, toY, []);
    }, {
      selector, fromX, fromY, toX, toY, identifier: pointerId
    });
  };

  await swipe("#view-accueil", 260, 420, 150, 420, 1);
  await expect(page).toHaveURL(/#\/accueil$/);

  await page.evaluate(() => {
    Object.defineProperty(window.Capacitor, "getPlatform", { configurable: true, value: () => "android" });
    Object.defineProperty(window.Capacitor, "isNativePlatform", { configurable: true, value: () => true });
    Object.defineProperty(window.screen, "width", { configurable: true, value: 390 });
    Object.defineProperty(window.screen, "height", { configurable: true, value: 844 });
  });

  await swipe("#view-accueil", 260, 420, 150, 420, 2);
  await expect(page).toHaveURL(/#\/recherche$/);
  await expect(page.locator(".bottom-nav [data-nav='recherche']")).toHaveAttribute("aria-current", "page");

  await swipe("#view-recherche", 150, 420, 260, 420, 3);
  await expect(page).toHaveURL(/#\/accueil$/);
  await page.goBack();
  await expect(page).toHaveURL(/#\/recherche$/);
});

const dropboxEntries = [
  { ".tag": "file", id: "id:facture-fictive", name: "facture-piscine.txt", path_display: "/Maison/facture-piscine.txt", size: 64, rev: "version-1", server_modified: "2026-01-03T10:00:00Z" },
  { ".tag": "file", id: "id:notice-fictive", name: "notice-pompe.txt", path_display: "/Maison/notice-pompe.txt", size: 40, rev: "version-2", server_modified: "2026-01-04T10:00:00Z" }
];

// Dropbox fictif : OAuth et API simulés, aucun appel réseau réel. `gate` retient la 2e page pour tester le parcours en cours.
async function mockDropbox(page, { gate = null } = {}) {
  const origin = "http://127.0.0.1:4173";
  await page.context().route(/^https:\/\/(www\.dropbox\.com\/oauth2\/authorize|api\.dropboxapi\.com|content\.dropboxapi\.com)/, async route => {
    const url = new URL(route.request().url());
    if (url.hostname === "www.dropbox.com") {
      const redirect = `${origin}/dropbox-redirect.html?code=code-fictif&state=${encodeURIComponent(url.searchParams.get("state"))}`;
      return route.fulfill({ contentType: "text/html", body: `<script>location.replace(${JSON.stringify(redirect)})</script>` });
    }
    if (url.pathname === "/oauth2/token") {
      return route.fulfill({ json: { access_token: "jeton-fictif", token_type: "bearer", account_id: "compte-fictif", expires_in: 3600, scope: "files.metadata.read files.content.read" } });
    }
    if (url.pathname === "/2/files/list_folder") {
      return route.fulfill({ json: { entries: [dropboxEntries[0]], cursor: "suite", has_more: true } });
    }
    if (url.pathname === "/2/files/list_folder/continue") {
      if (gate) await gate;
      return route.fulfill({ json: { entries: [dropboxEntries[1]], cursor: "fin", has_more: false } });
    }
    if (url.pathname === "/2/files/download") {
      const requested = JSON.parse(route.request().headers()["dropbox-api-arg"]).path;
      const entry = dropboxEntries.find(item => item.id === requested);
      return route.fulfill({
        headers: { "Dropbox-API-Result": JSON.stringify(entry), "Access-Control-Expose-Headers": "Dropbox-API-Result" },
        body: `Document fictif ${entry.name}\nMontant : 120 euros`
      });
    }
    return route.abort();
  });
}

async function startDropboxScan(page) {
  await openView(page, "/#/importer");
  const row = page.locator("#connect-dropbox");
  await expect(row).toContainText("Lit tous les fichiers du compte, en lecture seule");
  // La connexion part directement de la ligne Dropbox, sans étape de choix intermédiaire.
  await expect(page.locator("#source-choice-dialog")).toBeHidden();
  await row.click();
  await expect(page.locator("#source-choice-title")).toHaveText("Indexation Dropbox");
  await expect(page.locator("#dropbox-status")).toContainText("Dropbox connecté");
  await expect(page.locator("#start-dropbox")).toBeFocused();
  await page.locator("#start-dropbox").click();
}

test("l’indexation Dropbox continue en arrière-plan, dialogue fermé et vue changée, puis annonce son bilan", async ({ page }) => {
  await useIsolatedProfile(page);
  await page.setViewportSize({ width: 390, height: 844 });
  let release;
  await mockDropbox(page, { gate: new Promise(resolve => { release = resolve; }) });
  await startDropboxScan(page);

  const bar = page.locator("[data-cloud-scan-bar='dropbox']");
  await expect(bar).toBeVisible();
  await expect(bar).toHaveAttribute("data-state", "running");
  await expect(bar).toHaveAccessibleName(/Indexation Dropbox en cours/);

  await page.locator("#close-source-choice").click();
  await page.locator(".bottom-nav [data-nav='recherche']").click();
  await expect(page.locator("#view-recherche")).toBeVisible();
  await expect(bar).toBeVisible();
  await expect(bar).toHaveAttribute("data-state", "running");
  await expect(page.locator("#import-dropbox-availability")).toContainText("Indexation en cours");

  release();
  await expect(bar).toHaveAttribute("data-state", "done");
  await expect(bar).toHaveAccessibleName(/Terminé · 2 fichier\(s\) parcouru\(s\), 2 copie\(s\) ajoutée\(s\)/);
  await expect(page.locator("#cloud-scan-announcer")).toContainText("Indexation Dropbox : Terminé");

  // Le détail n'apparaît qu'au clic sur la barre ; une indexation terminée est ensuite considérée comme consultée.
  await expect(page.locator("#source-choice-dialog")).toBeHidden();
  await bar.click();
  await expect(page.locator("#source-choice-dialog")).toBeVisible();
  await expect(page.locator("#dropbox-status")).toContainText("Parcours Dropbox terminé");
  await expect(bar).toBeHidden();

  const documents = await page.evaluate(async () => (await import("/db.js")).getAll("documents"));
  expect(documents.map(document => document.name).sort()).toEqual(["facture-piscine.txt", "notice-pompe.txt"]);
});

test("depuis le détail ouvert par la barre, Arrêter interrompt l’indexation Dropbox et conserve les copies déjà ajoutées", async ({ page }) => {
  await useIsolatedProfile(page);
  let release;
  await mockDropbox(page, { gate: new Promise(resolve => { release = resolve; }) });
  await startDropboxScan(page);
  await page.locator("#close-source-choice").click();

  const bar = page.locator("[data-cloud-scan-bar='dropbox']");
  await expect(bar).toHaveAttribute("data-state", "running");
  await bar.click();
  await expect(page.locator("#source-choice-dialog")).toBeVisible();
  await expect(bar).toBeVisible();
  await page.locator("#stop-dropbox").click();
  await expect(bar).toHaveAttribute("data-state", "stopped");
  await expect(bar).toHaveAccessibleName(/Arrêté.*conservées/);
  await expect(page.locator("#dropbox-status")).toContainText("Indexation Dropbox arrêtée");
  release();
});

test("chaque rappel a un responsable unique, filtrable par membre, conservé au rechargement et retiré avec le membre", async ({ page }) => {
  await useIsolatedProfile(page);
  await page.setViewportSize({ width: 390, height: 844 });
  const due = new Date(Date.now() + 20 * 86_400_000);
  const dueIso = `${due.getFullYear()}-${String(due.getMonth() + 1).padStart(2, "0")}-${String(due.getDate()).padStart(2, "0")}`;
  await openView(page, "/#/accueil");
  await page.evaluate(async dueDate => {
    const { put } = await import("/db.js");
    await put("family", { id: "u-camille", name: "Camille", role: "Member", avatar: "C", access: "limited" });
    await put("alerts", {
      id: "alert-doc-chaudiere", docId: "doc-chaudiere", source: "document", sourceId: "local", documentType: "garantie",
      title: "Garantie : Chaudière fictive", detail: "Échéance à prévoir.", type: "amber", dueDate, status: "active",
      sourceExcerpt: "Garantie jusqu’à la date indiquée.", confidence: "high"
    });
  }, dueIso);
  await page.goto("/#/alertes");
  await page.reload();
  await expect(page.locator("#app-splash")).toBeHidden({ timeout: 15_000 });

  const card = page.locator("[data-alert-card]");
  await expect(page.locator("#alert-member-filter")).toBeVisible();
  await expect(card).toContainText("Pour : Moi");

  await card.getByText("Gérer cette alerte").click();
  await card.locator("[data-alert-assignee]").selectOption("u-camille");
  await expect(card).toContainText("Pour : Camille");

  await page.locator("#alert-member-filter").selectOption({ label: "Moi" });
  await expect(page.locator("[data-alert-card]")).toHaveCount(0);
  await expect(page.locator("#alert-list")).toContainText("Aucun rappel enregistré pour ce membre");
  await page.locator("#alert-member-filter").selectOption("u-camille");
  await expect(page.locator("[data-alert-card]")).toHaveCount(1);

  await page.reload();
  await expect(page.locator("#app-splash")).toBeHidden({ timeout: 15_000 });
  await expect(page.locator("[data-alert-card]")).toContainText("Pour : Camille");

  await page.evaluate(async () => (await import("/state.js")).deleteFamilyMember("u-camille"));
  const stored = await page.evaluate(async () => (await import("/db.js")).getAll("alerts"));
  expect(stored.find(alert => alert.id === "alert-doc-chaudiere").assigneeId).toBeUndefined();
  await page.reload();
  await expect(page.locator("#app-splash")).toBeHidden({ timeout: 15_000 });
  await expect(page.locator("#alert-member-filter-wrap")).toBeHidden();
  await expect(page.locator("[data-alert-card]")).toHaveCount(1);
});

test("parcours local : report, correction avec preuve, suppression et nouvelle échéance", async ({ page }) => {
  await useIsolatedProfile(page);
  await page.setViewportSize({ width: 390, height: 844 });
  const dateAfter = days => {
    const date = new Date();
    date.setDate(date.getDate() + days);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  };
  const originalDate = dateAfter(14);
  const correctedDate = dateAfter(18);
  const proof = `Fin de garantie : ${originalDate}`;
  await importFictionalFile(page, {
    name: "garantie-parcours-fictif.txt",
    mimeType: "text/plain",
    buffer: Buffer.from(`CERTIFICAT DE GARANTIE\n${proof}\nDocument fictif.`)
  });
  await page.evaluate(async () => {
    await (await import("/state.js")).addFamilyMember({ id: "membre-fictif", name: "Camille", role: "Member", access: "limited" });
  });
  await page.goto("/#/alertes");
  const card = page.locator("[data-alert-card]");
  await expect(card).toHaveCount(1);
  await card.getByText("Gérer cette alerte").click();
  await card.locator("[data-alert-assignee]").selectOption("membre-fictif");
  await page.locator("#alert-member-filter").selectOption("membre-fictif");
  await expect(card).toContainText("Pour : Camille");
  await card.getByText("Gérer cette alerte").click();
  await card.getByRole("button", { name: "Ignorer" }).click();
  await expect(card).toHaveCount(0);
  await page.getByRole("button", { name: "Autres filtres" }).click();
  await page.locator('.alert-filter-tab[data-filter="historique"]').click();
  await expect(card).toContainText("Ignorée");
  await card.getByText("Gérer cette alerte").click();
  await card.getByRole("button", { name: "Réactiver", exact: true }).click();
  await page.getByRole("button", { name: /^À venir/ }).click();
  await expect(card).toHaveCount(1);
  await card.getByText("Gérer cette alerte").click();
  await card.getByRole("button", { name: "Reporter 1 jour" }).click();
  await expect(card).toContainText("Reportée");
  let storedAlert = await page.evaluate(async () => (await import("/state.js")).getAlerts()[0]);
  expect(storedAlert.snoozedUntil).toBe(dateAfter(1));
  await page.reload();
  await expect(page.locator("#app-splash")).toBeHidden({ timeout: 15_000 });
  await expect(card).toContainText("Pour : Camille");
  await card.getByText("Gérer cette alerte").click();
  await card.getByRole("button", { name: "Réactiver maintenant" }).click();
  await card.getByText("Gérer cette alerte").click();
  await card.getByRole("button", { name: "Reporter 7 jours" }).click();
  storedAlert = await page.evaluate(async () => (await import("/state.js")).getAlerts()[0]);
  expect(storedAlert.snoozedUntil).toBe(dateAfter(7));
  await card.getByText("Gérer cette alerte").click();
  await card.getByRole("button", { name: "Réactiver maintenant" }).click();
  await card.getByText("Gérer cette alerte").click();
  await card.getByText("Corriger la date").click();
  await card.locator('input[name="dueDate"]').fill(correctedDate);
  await card.getByRole("button", { name: "Enregistrer la date" }).click();
  await expect(card).toContainText("Date d’échéance corrigée manuellement");
  await expect(card).toContainText(proof);
  await expect(card.getByRole("button", { name: /Voir la copie/ })).toBeVisible();
  await card.getByRole("button", { name: /Voir la copie/ }).click();
  await expect(page.locator("#source-dialog")).toBeVisible();
  await expect(page.locator("#source-dialog")).toContainText("garantie-parcours-fictif.txt");
  await page.locator("#close-dialog").click();
  const documentBefore = await page.evaluate(async () => (await import("/state.js")).getDocuments()[0]);
  expect(documentBefore.expiryDateEvidence).toBe(proof);
  expect(documentBefore.expiryDate).toBe(correctedDate);
  expect((await page.evaluate(async () => (await import("/state.js")).getAlerts()[0])).assigneeId).toBe("membre-fictif");
  await page.reload();
  await expect(page.locator("#app-splash")).toBeHidden({ timeout: 15_000 });
  await expect(card).toContainText("Date d’échéance corrigée manuellement");
  await expect(card).toContainText(proof);
  await card.getByText("Gérer cette alerte").click();
  await card.getByRole("button", { name: "Supprimer le rappel" }).click();
  await page.getByRole("dialog", { name: "Supprimer le rappel ?" }).getByRole("button", { name: "Annuler" }).click();
  await expect(card).toHaveCount(1);
  await card.getByRole("button", { name: "Supprimer le rappel" }).click();
  await page.getByRole("dialog", { name: "Supprimer le rappel ?" }).getByRole("button", { name: "Supprimer le rappel" }).click();
  await expect(card).toHaveCount(0);
  expect(await page.evaluate(async () => (await import("/state.js")).getDocuments()[0])).toEqual(documentBefore);
  await page.reload();
  await expect(page.locator("#app-splash")).toBeHidden({ timeout: 15_000 });
  await expect(card).toHaveCount(0);
  await page.evaluate(async newDate => {
    const state = await import("/state.js");
    await state.addDocument({ ...state.getDocuments()[0], expiryDate: newDate });
  }, dateAfter(19));
  await page.reload();
  await expect(page.locator("#app-splash")).toBeHidden({ timeout: 15_000 });
  await expect(card).toHaveCount(1);
  await card.getByText("Gérer cette alerte").click();
  await card.getByRole("button", { name: "Supprimer le rappel" }).click();
  await page.getByRole("dialog", { name: "Supprimer le rappel ?" }).getByRole("button", { name: "Supprimer le rappel" }).click();
  await expect(card).toHaveCount(0);
  await page.evaluate(async () => {
    const state = await import("/state.js");
    await state.addDocument({ ...state.getDocuments()[0], expiryDateEvidence: "Nouvelle preuve fictive" });
  });
  await page.reload();
  await expect(page.locator("#app-splash")).toBeHidden({ timeout: 15_000 });
  await expect(card).toHaveCount(1);
  await expect(card).toContainText("Nouvelle preuve fictive");
});

test("Envoyer mes rappels produit un agenda .ics et un résumé sans aucun détail de document", async ({ page }) => {
  await useIsolatedProfile(page);
  await page.addInitScript(() => Object.defineProperty(navigator, "canShare", { value: undefined, configurable: true }));
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  const due = new Date(Date.now() + 20 * 86_400_000);
  const dueIso = `${due.getFullYear()}-${String(due.getMonth() + 1).padStart(2, "0")}-${String(due.getDate()).padStart(2, "0")}`;
  await openView(page, "/#/accueil");
  await page.evaluate(async dueDate => {
    const { put } = await import("/db.js");
    await put("alerts", {
      id: "alert-doc-prive", docId: "doc-prive", source: "document", sourceId: "local", documentType: "garantie",
      title: "Garantie : Chaudière Viessmann facture-4521.pdf", detail: "Échéance à prévoir.", type: "red", dueDate, status: "active",
      sourceExcerpt: "Contrat n° 998877, montant 1 234,56 euros", confidence: "high"
    });
  }, dueIso);
  await page.goto("/#/alertes");
  await page.reload();
  await expect(page.locator("#app-splash")).toBeHidden({ timeout: 15_000 });

  await page.getByText("Envoyer mes rappels").click();
  await expect(page.locator("#alert-export-count")).toContainText("1 rappel en cours");
  const fileDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exporter pour l'agenda (.ics)" }).click();
  const download = await fileDownload;
  expect(download.suggestedFilename()).toBe("rappels-famili-ia.ics");
  const ics = await readFile(await download.path(), "utf8");
  expect(ics).toContain("BEGIN:VCALENDAR\r\n");
  expect(ics).toContain(`DTSTART;VALUE=DATE:${dueIso.replaceAll("-", "")}`);
  expect(ics).toContain("SUMMARY:Échéance garantie · Famili-IA");
  for (const forbidden of ["Viessmann", "4521", "998877", "1 234", "doc-prive", "alert-doc"]) expect(ics).not.toContain(forbidden);
  await expect(page.locator("#alert-export-status")).toContainText("téléchargé");

  await page.getByRole("button", { name: "Copier le résumé" }).click();
  await expect(page.locator("#alert-export-status")).toContainText("Résumé copié");
  const summary = await page.evaluate(() => navigator.clipboard.readText());
  expect(summary).toContain("Garantie (à anticiper)");
  for (const forbidden of ["Viessmann", "4521", "998877"]) expect(summary).not.toContain(forbidden);

  await page.locator("[data-alert-card]").getByText("Gérer cette alerte").click();
  const singleDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exporter ce rappel (.ics)" }).click();
  expect((await singleDownload).suggestedFilename()).toBe("rappel-famili-ia.ics");
});

test("toutes les modales portent l’habillage Aurore, en sombre comme en clair", async ({ page }) => {
  await useIsolatedProfile(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await openView(page, "/#/alertes");
  const appearance = page.getByRole("combobox", { name: "Apparence de Famili-IA" });
  const expected = { dark: { color: "rgb(240, 239, 255)", surface: "rgb(16, 18, 38)" }, light: { color: "rgb(27, 31, 63)", surface: "rgb(248, 245, 255)" } };

  for (const theme of ["dark", "light"]) {
    await appearance.selectOption(theme);
    await expect(page.locator("html")).toHaveAttribute("data-aurore", theme);
    const audit = await page.evaluate(() => [...document.querySelectorAll("dialog.ui-dialog")].map(dialog => {
      dialog.showModal();
      const style = getComputedStyle(dialog);
      const result = {
        id: dialog.id, color: style.color, surface: style.backgroundImage, radius: style.borderTopLeftRadius,
        position: style.position, backdrop: getComputedStyle(dialog, "::backdrop").backdropFilter
      };
      dialog.close();
      return result;
    }));
    expect(audit.length).toBeGreaterThanOrEqual(10);
    for (const dialog of audit) {
      expect(dialog.color, `${dialog.id} (${theme}) : texte`).toBe(expected[theme].color);
      expect(dialog.surface, `${dialog.id} (${theme}) : surface`).toContain(expected[theme].surface);
      expect(dialog.radius, `${dialog.id} : bords`).toBe("26px");
      expect(dialog.position, `${dialog.id} : feuille basse mobile`).toBe("fixed");
      expect(dialog.backdrop, `${dialog.id} : fond flouté`).toContain("blur");
    }
  }
});

test("supprimer un membre ou un équipement demande une confirmation Aurore, annulable avec Échap", async ({ page }) => {
  await useIsolatedProfile(page);
  const nativeDialogs = [];
  page.on("dialog", dialog => { nativeDialogs.push(dialog.message()); void dialog.dismiss(); });
  await openView(page, "/#/accueil");
  await page.evaluate(async () => {
    const { put } = await import("/db.js");
    await put("family", { id: "u-camille", name: "Camille", role: "Member", avatar: "C", access: "limited" });
    await put("equipment", { id: "eq-pompe", name: "Pompe de piscine fictive", category: "pompe", status: "Bon état", docs: [] });
  });
  await page.goto("/#/famille");
  await page.reload();
  await expect(page.locator("#app-splash")).toBeHidden({ timeout: 15_000 });

  await page.locator("#manage-family-btn").click();
  const manager = page.locator("#manage-members-dialog");
  await expect(manager).toBeVisible();
  await manager.getByRole("button", { name: "Supprimer Camille" }).click();

  const confirmation = page.getByRole("dialog", { name: "Supprimer ce membre ?" });
  await expect(confirmation).toContainText("« Camille »");
  await expect(confirmation.getByRole("button", { name: "Annuler" })).toBeFocused();
  await expect(confirmation).toHaveCSS("color", "rgb(27, 31, 63)");
  await page.keyboard.press("Escape");
  await expect(confirmation).toBeHidden();
  await expect(manager).toContainText("Camille");

  await manager.getByRole("button", { name: "Supprimer Camille" }).click();
  await confirmation.getByRole("button", { name: "Supprimer le membre" }).click();
  await expect(manager).not.toContainText("Camille");
  const family = await page.evaluate(async () => (await import("/db.js")).getAll("family"));
  expect(family.map(member => member.id)).not.toContain("u-camille");

  await page.goto("/#/detail?id=eq-pompe");
  await page.reload();
  await expect(page.locator("#app-splash")).toBeHidden({ timeout: 15_000 });
  await page.locator("#delete-equipment").click();
  const equipmentConfirmation = page.getByRole("dialog", { name: "Supprimer cet équipement ?" });
  await expect(equipmentConfirmation).toContainText("Pompe de piscine fictive");
  await equipmentConfirmation.getByRole("button", { name: "Annuler" }).click();
  await expect(page.locator("#delete-equipment")).toBeVisible();
  await page.locator("#delete-equipment").click();
  await equipmentConfirmation.getByRole("button", { name: "Supprimer l’équipement" }).click();
  await expect(page).toHaveURL(/#\/maison$/);
  const equipment = await page.evaluate(async () => (await import("/db.js")).getAll("equipment"));
  expect(equipment.map(item => item.id)).not.toContain("eq-pompe");

  expect(nativeDialogs, "aucune boîte de dialogue native").toEqual([]);
});

test("sans rappel actif, Rappels affiche une tuile datée et explique l’état vide", async ({ page }) => {
  await useIsolatedProfile(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await openView(page, "/#/alertes");

  const emptyCard = page.locator("#alert-list .alert-empty-date");
  const today = new Date();
  const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  await expect(emptyCard).toBeVisible();
  await expect(emptyCard.locator("time")).toHaveAttribute("datetime", todayIso);
  await expect(emptyCard.locator(".bigday")).toHaveText(String(today.getDate()));
  await expect(emptyCard.locator(".mo")).toContainText(today.toLocaleDateString("fr-FR", { month: "long" }));
  await expect(emptyCard.getByRole("heading", { name: "Aucune alerte disponible" })).toBeVisible();
  await expect(emptyCard).toContainText("Les rappels confirmés apparaîtront ici.");
  await expect(emptyCard).toContainText("L’absence d’alerte ne prouve pas l’absence d’échéance.");

  await emptyCard.getByRole("button", { name: "Ajouter un document" }).click();
  await expect(page).toHaveURL(/#\/importer$/);
});

test("la gestion reste accessible directement dans Paramètres, hors de l’inventaire", async ({ page }) => {
  await useIsolatedProfile(page);
  await openView(page, "/#/plus");
  await expect(page.locator("#purge-all-data")).toBeHidden();
  await page.locator('#settings-root [data-settings-open="data"]').click();
  await expect(page.locator("#purge-all-data")).toBeVisible();
  const jsonDownload = page.waitForEvent("download");
  await page.locator("#export-all-data").click();
  expect((await jsonDownload).suggestedFilename()).toBe("famili-ia-data.json");
  await expect(page.locator("#data-export-status")).toContainText("Téléchargement de");

  const pdfDownload = page.waitForEvent("download");
  await page.locator("#export-pdf-data").click();
  expect((await pdfDownload).suggestedFilename()).toBe("famili-ia-data.pdf");
  await expect(page.locator("#data-export-status")).toContainText("Téléchargement de");

  await page.locator("#purge-all-data").click();
  await expect(page.locator("#purge-confirmation")).toBeVisible();
  await page.locator("#cancel-purge").click();
  await expect(page.locator("#purge-confirmation")).toBeHidden();
});

test("les arcs jaune et bleu filtrent l’inventaire, la légende permet le retour au total", async ({ page }) => {
  await useIsolatedProfile(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openView(page, "/#/vos-donnees");
  await page.evaluate(async () => {
    const { addDocument } = await import("/state.js");
    for (const [id, name, type] of [["p", "Photo fictive.jpg", "Image"], ["m", "Scan fictif.pdf", "PDF"]]) {
      await addDocument({ id, name, type, content: "", isLocal: true });
    }
  });
  await page.reload();
  await expect(page.locator("#summary-total")).toHaveText("2");
  await expect(page.locator("#app-splash")).toBeHidden();
  const ring = page.locator("#view-vos-donnees .coverage-ring");
  const box = await ring.boundingBox();
  for (const [x, key, file] of [[0.08, "metadata", "Scan fictif.pdf"], [0.92, "photo", "Photo fictive.jpg"]]) {
    await ring.click({ position: { x: x * box.width, y: box.height / 2 } });
    await expect(page.locator(`#inventory-legend [data-segment="${key}"]`)).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#summary-total")).toHaveText("1");
    await expect(page.locator(".inventory-card")).toHaveCount(1);
    await expect(page.locator(".inventory-card")).toContainText(file);
  }
  await page.locator('#inventory-legend [data-segment="photo"]').press("Enter");
  await expect(page.locator("#summary-total")).toHaveText("2");
  await expect(page.locator(".inventory-card")).toHaveCount(2);
});

test("supprime une seule copie OneDrive depuis Vos données sans toucher les autres copies", async ({ page }) => {
  await useIsolatedProfile(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await openView(page, "/#/vos-donnees");
  await page.evaluate(async () => {
    const { addDocument } = await import("/state.js");
    await addDocument({
      id: "onedrive-copy-to-delete",
      name: "Copie OneDrive fictive.txt",
      type: "Texte",
      content: "Contenu synthétique, sans donnée réelle.",
      isLocal: true,
      oneDriveSource: true,
      oneDriveAccountFingerprint: "a".repeat(64)
    });
    await addDocument({
      id: "local-copy-to-keep",
      name: "Copie locale à conserver.txt",
      type: "Texte",
      content: "Autre contenu synthétique.",
      isLocal: true
    });
  });
  await page.reload();

  const target = page.locator('.inventory-card[data-document-id="onedrive-copy-to-delete"]');
  const removeButton = target.getByRole("button", {
    name: "Supprimer la copie de Copie OneDrive fictive.txt de Famili-IA"
  });
  await expect(removeButton).toBeVisible();
  await removeButton.click();
  const dialog = page.getByRole("dialog", { name: "Supprimer cette copie ?" });
  await expect(dialog).toContainText("L’original sur OneDrive ne sera pas modifié.");
  await dialog.getByRole("button", { name: "Annuler" }).click();
  await expect(target).toBeVisible();

  await target.getByRole("button", {
    name: "Supprimer la copie de Copie OneDrive fictive.txt de Famili-IA"
  }).click();
  await page.getByRole("dialog", { name: "Supprimer cette copie ?" })
    .getByRole("button", { name: "Supprimer la copie" }).click();

  await expect(target).toHaveCount(0);
  await expect(page.locator('.inventory-card[data-document-id="local-copy-to-keep"]')).toBeVisible();
  await expect(page.locator("#data-inventory-status"))
    .toContainText("L’original sur OneDrive reste inchangé.");
  const remainingIds = await page.evaluate(async () => {
    const { getDocuments } = await import("/state.js");
    return (await getDocuments()).map(doc => doc.id);
  });
  expect(remainingIds).not.toContain("onedrive-copy-to-delete");
  expect(remainingIds).toContain("local-copy-to-keep");
});

test("les actions d’une photo sont iconiques et sa copie JPG se supprime depuis sa carte", async ({ page }) => {
  await useIsolatedProfile(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await openView(page, "/#/vos-donnees");
  await page.evaluate(async () => {
    const { addDocument } = await import("/state.js");
    await addDocument({
      id: "onedrive-photo-copy",
      name: "Photo OneDrive fictive.jpg",
      type: "Image",
      content: "",
      isLocal: true,
      oneDriveSource: true,
      oneDriveAccountFingerprint: "b".repeat(64)
    });
  });
  await page.reload();

  const card = page.locator('.inventory-card[data-document-id="onedrive-photo-copy"]');
  const actions = card.locator(".inventory-card-actions");
  const associateButton = card.getByRole("button", {
    name: "Associer des membres ou événements à Photo OneDrive fictive.jpg"
  });
  const deleteButton = card.getByRole("button", {
    name: "Supprimer la copie de Photo OneDrive fictive.jpg de Famili-IA"
  });
  await expect(card).toHaveCSS("display", "grid");
  await expect(actions).toHaveCSS("display", "flex");
  await expect(associateButton).toHaveCSS("width", "48px");
  await expect(deleteButton).toHaveCSS("width", "48px");
  await expect(associateButton.locator("svg use")).toHaveAttribute("href", /#i-link$/);
  await expect(deleteButton.locator("svg use")).toHaveAttribute("href", /#i-trash$/);

  await associateButton.click();
  await expect(page.locator("#photo-detail-dialog")).toBeVisible();
  await page.locator("#photo-detail-close-action").click();

  await deleteButton.click();
  const dialog = page.getByRole("dialog", { name: "Supprimer cette copie ?" });
  await expect(dialog).toContainText("ses métadonnées et ses associations");
  await dialog.getByRole("button", { name: "Supprimer la copie" }).click();
  await expect(card).toHaveCount(0);
});

test("un fichier fictif passe par Recherche, preuve Assistant et confirmation d’alerte", async ({ page }) => {
  await useIsolatedProfile(page);
  await page.setViewportSize({ width: 390, height: 844 });
  const uncaughtErrors = [];
  page.on("pageerror", error => uncaughtErrors.push(error.message));
  await openView(page, "/#/importer");

  const unsupported = {
    name: "non-pris-en-charge.exe",
    mimeType: "application/octet-stream",
    buffer: Buffer.from("fichier fictif")
  };
  const oversized = {
    name: "trop-grand.txt",
    mimeType: "text/plain",
    buffer: Buffer.alloc(1024 * 1024 + 1)
  };

  const due = new Date();
  due.setDate(due.getDate() + 14);
  const dueDate = `${due.getFullYear()}-${String(due.getMonth() + 1).padStart(2, "0")}-${String(due.getDate()).padStart(2, "0")}`;
  const contract = {
    name: "contrat-habitation-fictif.txt",
    mimeType: "text/plain",
    buffer: Buffer.from(`Contrat habitation fictif\nFin de garantie : ${dueDate}\nAucun bénéficiaire réel.`)
  };
  await page.locator("#import-input").setInputFiles([unsupported, oversized, contract]);
  await expect(page.locator("#import-feedback")).toHaveAttribute("data-state", "warning", { timeout: 30_000 });
  await expect(page.locator("#import-feedback-status")).toContainText("1 fichier(s) indexé(s) sur 3");
  await expect(page.locator("#import-file-outcomes")).toContainText("Ignoré — non-pris-en-charge.exe : Format non pris en charge.");
  await expect(page.locator("#import-file-outcomes")).toContainText("Ignoré — trop-grand.txt : Taille supérieure à la limite de 1 Mio.");
  await expect(page.locator("#import-file-outcomes")).toContainText(`Indexé — ${contract.name}`);

  await page.locator("#import-input").setInputFiles(contract);
  await expect(page.locator("#import-feedback")).toHaveAttribute("data-state", "warning");
  await expect(page.locator("#import-file-outcomes")).toContainText("Contenu identique à une copie locale déjà indexée.");

  await page.goto("/#/vos-donnees");
  await expect(page.locator("#summary-total")).toHaveText("1");
  const meter = page.locator("#inventory-meter");
  await expect(meter.locator('[data-segment=text]')).toHaveCSS("stroke-dasharray", "100px, 100px");
  await expect(meter.locator('[data-segment=demo]')).toHaveCSS("stroke-dasharray", "0px, 100px");
  await page.getByRole("button", { name: "Galerie", exact: true }).click();
  await expect(page.locator("#data-inventory-list")).toHaveCSS("display", "grid");
  await expect(page.getByRole("button", { name: `Consulter ${contract.name}` })).toContainText("Fichier local");
  await page.getByRole("button", { name: "Images", exact: true }).click();
  await expect(page.locator("#data-inventory-status")).toHaveText("0 fichier affiché sur 1");
  await expect(page.locator("#summary-total")).toHaveText("1");

  await page.goto("/#/recherche");
  const search = page.getByRole("searchbox", { name: "Rechercher dans vos sources" });
  await search.fill("Fin de garantie");
  await search.press("Enter");
  const results = page.locator("#experimental-index-results");
  await expect(results).toContainText("contrat-habitation-fictif.txt");
  await expect(results).toContainText(dueDate);

  await page.locator("#view-recherche .assistant").click();
  await expect(page.locator("#view-assistant")).toBeVisible();
  const question = page.getByRole("textbox", { name: "Votre question" });
  await question.fill("Quand se termine mon contrat habitation ?");
  await question.press("Enter");
  const chat = page.getByRole("log", { name: "Conversation avec l'assistant" });
  await expect(chat).toContainText(dueDate);
  await expect(chat).toContainText("Passage du document");
  await expect(chat).toContainText("contrat-habitation-fictif.txt");

  await page.getByRole("button", { name: "Confirmer la date et créer l’alerte" }).click();
  const deadlineDialog = page.getByRole("dialog", { name: "Confirmer l’échéance ?" });
  await expect(deadlineDialog).toContainText(`Échéance au ${dueDate}`);
  await expect(deadlineDialog).toContainText("Preuve · source");
  await expect(deadlineDialog.locator("blockquote")).toContainText("«");
  await deadlineDialog.getByRole("button", { name: "Confirmer et créer l’alerte" }).click();
  await expect(page.locator("#assistant-status")).toContainText("Échéance confirmée et alerte créée");
  await page.goto("/#/alertes");
  await expect(page.locator("#alert-list")).toContainText("contrat-habitation-fictif.txt");
  await expect(page.locator("#alert-list")).toContainText(dueDate);
  await page.reload();
  await expect(page.locator("#app-splash")).toBeHidden({ timeout: 15_000 });
  await expect(page.locator("#alert-list")).toContainText("contrat-habitation-fictif.txt");
  expect(uncaughtErrors).toEqual([]);
});

test("l’import local peut être interrompu depuis son suivi de progression", async ({ page }) => {
  await useIsolatedProfile(page);
  await openView(page, "/#/importer");

  const files = Array.from({ length: 51 }, (_, index) => ({
    name: `interruption-${index}.txt`,
    mimeType: "text/plain",
    buffer: Buffer.from(`Contenu fictif ${index}`)
  }));
  await page.locator("#import-input").setInputFiles(files);

  const stopButton = page.getByRole("button", { name: "Arrêter l’import" });
  await expect(stopButton).toBeVisible();
  await stopButton.click();
  await expect(page.locator("#scan-progress-text")).toContainText("Import interrompu");
  await expect(stopButton).toBeHidden();
  await expect(page.locator("#import-file-outcomes")).toContainText("Non traité : l’import a été arrêté avant sa lecture.");
});

test("Qwen3 répond par défaut dans Recherche et l’Assistant, sans case ni autorisation", async ({ page }) => {
  await useIsolatedProfile(page, { ollama: "mock" });
  const chatBodies = await mockOllama(page);
  await importFictionalFile(page, fictionalInvoice);

  await page.goto("/#/recherche");
  await expect(page.locator("#search-use-qwen")).toHaveCount(0);
  const search = page.getByRole("searchbox", { name: "Rechercher dans vos sources" });
  await search.fill(invoiceQuestion);
  await search.press("Enter");
  const panel = page.locator("#search-qwen-panel");
  await expect(panel).toContainText("Réponse rédigée sur votre appareil");
  await expect(panel).toContainText("Montant total : 321 euros TTC");
  await expect(page.locator("#experimental-index-results")).toContainText(fictionalInvoice.name);

  await page.locator("#view-recherche .assistant").click();
  await expect(page.locator("#assistant-use-qwen")).toHaveCount(0);
  await expect(page.locator("#assistant-qwen-badge")).toHaveText("Réponses rédigées · prêtes");
  const question = page.getByRole("textbox", { name: "Votre question" });
  await question.fill(invoiceQuestion);
  await question.press("Enter");
  const chat = page.getByRole("log", { name: "Conversation avec l'assistant" });
  await expect(chat).toContainText(/Réponse rédigée sur votre appareil/i);
  await expect(chat).toContainText("Le document indique « Montant total : 321 euros TTC »");
  await expect(page.locator("#assistant-status")).toContainText("citations sont contrôlées mot à mot");

  expect(chatBodies).toHaveLength(2);
  for (const body of chatBodies) {
    const input = JSON.parse(body.messages[1].content);
    expect(body.model).toBe("qwen3:8b");
    expect(input.evidence).toEqual([{ id: "evidence-1", text: "Montant total : 321 euros TTC", verified: true }]);
    expect(JSON.stringify(input)).not.toContain(fictionalInvoice.name);
    expect(JSON.stringify(input)).not.toContain("FACTURE PISCINE FICTIVE");
  }
});

test("sans Ollama, l’Assistant et Recherche reviennent explicitement aux règles locales", async ({ page }) => {
  await useIsolatedProfile(page);
  await importFictionalFile(page, fictionalInvoice);

  await page.goto("/#/recherche");
  const search = page.getByRole("searchbox", { name: "Rechercher dans vos sources" });
  await search.fill(invoiceQuestion);
  await search.press("Enter");
  await expect(page.locator("#experimental-index-results")).toContainText(fictionalInvoice.name);
  await expect(page.locator("#search-qwen-panel")).toContainText("La réponse rédigée n’a pas pu être préparée");
  await expect(page.locator("#search-qwen-panel")).toContainText("Les résultats locaux restent affichés");

  await page.locator("#view-recherche .assistant").click();
  await expect(page.locator("#assistant-qwen-badge")).toHaveText("Réponses rédigées non disponibles · règles locales");
  await expect(page.locator("#assistant-qwen-badge")).not.toContainText(/Ollama|Qwen/);
  const question = page.getByRole("textbox", { name: "Votre question" });
  await question.fill(invoiceQuestion);
  await question.press("Enter");
  await expect(page.getByRole("log", { name: "Conversation avec l'assistant" })).toContainText("321 euros");
  await expect(page.locator("#assistant-status")).toContainText("Réponse issue des règles locales");
  await expect(question).toBeEnabled();
});

test.describe("appareil mobile", () => {
  test.use({
    userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36",
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 }
  });

  test("Qwen3 n’est pas annoncé ni appelé tant qu’aucun runtime mobile n’est raccordé", async ({ page }) => {
    await useIsolatedProfile(page, { ollama: "mock" });
    const ollamaRequests = [];
    page.on("request", request => {
      if (request.url().startsWith(ollamaOrigin)) ollamaRequests.push(request.url());
    });
    await openView(page, "/#/assistant");
    await expect(page.locator("#assistant-qwen-badge")).toHaveText("Réponses rédigées : non disponibles sur mobile");
    const question = page.getByRole("textbox", { name: "Votre question" });
    await question.fill("Quand se termine mon contrat habitation ?");
    await question.press("Enter");
    await expect(page.getByRole("log", { name: "Conversation avec l'assistant" })).toContainText("Quand se termine mon contrat habitation ?");
    expect(ollamaRequests).toEqual([]);
  });
});
