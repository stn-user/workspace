import { expect, test } from "@playwright/test";

const onboardingKey = "famili-ia-source-choice-complete";
const TECHNICAL_TERMS = /Ollama|Qwen|SigLIP|YuNet|SFace|coffre|gabarit|drive\.file|llama|ONNX|embedding/i;

async function open(page, hash = "/#/plus") {
  await page.addInitScript(key => localStorage.setItem(key, "true"), onboardingKey);
  await page.route("http://127.0.0.1:11434/**", route => route.abort("connectionrefused"));
  await page.goto(hash);
  await expect(page.locator("#app-splash")).toBeHidden({ timeout: 15_000 });
}

test.use({ viewport: { width: 390, height: 844 } });

test("la page racine est un menu de rubriques court, sans jargon ni contenu avancé déplié", async ({ page }) => {
  await open(page);
  await expect(page.locator("#settings-root .settings-group > h2")).toHaveText(["Mon espace", "Fonctions", "Confiance", "Aide"]);
  await expect(page.locator("#settings-root [data-settings-open] b, #settings-root #settings-open-notifications b, #settings-root [data-replay-demo] b"))
    .toHaveText([
      "Profil et famille", "Mémoire familiale", "Assistant et IA locale", "Identification des membres de la famille",
      "Rappels et notifications", "Abonnement", "Données et confidentialité", "Visite guidée", "Expérimental"
    ]);
  await expect(page.locator("#settings-diagnostic")).not.toHaveAttribute("open", "");
  const words = await page.locator("#view-plus").evaluate(view => view.innerText.split(/\s+/).filter(Boolean).length);
  expect(words).toBeLessThanOrEqual(110);
  expect(await page.locator("#view-plus").evaluate(view => view.getBoundingClientRect().height)).toBeLessThanOrEqual(1100);
  const rootText = await page.locator("#settings-root").innerText();
  expect(rootText).not.toMatch(TECHNICAL_TERMS);
  await expect(page.locator("#view-plus [data-replay-onboarding]")).toHaveCount(0);
});

test("chaque rubrique ouvre un écran dédié atteignable en un appui, avec retour et focus", async ({ page }) => {
  await open(page);
  const rubrics = [
    ["profile", "Profil et famille", "#edit-name"],
    ["memory", "Mémoire familiale", "#consent-photo-gps"],
    ["assistant", "Assistant et IA locale", "#device-items"],
    ["identification", "Identification des membres de la famille", "#identification-status"],
    ["subscription", "Abonnement", "#subscription-state"],
    ["data", "Données et confidentialité", "#export-all-data"],
    ["experimental", "Expérimental", "#experimental-items"]
  ];
  for (const [section, title, control] of rubrics) {
    await page.locator(`#settings-root [data-settings-open="${section}"]`).click();
    await expect(page).toHaveURL(new RegExp(`#/plus\\?section=${section}$`));
    await expect(page.locator("#settings-root")).toBeHidden();
    await expect(page.locator("#plus-title")).toHaveText(title);
    await expect(page.locator("#plus-title")).toBeFocused();
    await expect(page.locator(control)).toBeVisible();
    await page.locator("#settings-back").click();
    await expect(page.locator(`#settings-root [data-settings-open="${section}"]`)).toBeFocused();
  }
});

test("les anciennes adresses de Paramètres restent valides", async ({ page }) => {
  await open(page, "/#/plus?section=device");
  await expect(page.locator("#plus-title")).toHaveText("Assistant et IA locale");
  await page.goto("/#/plus?section=offers");
  await expect(page.locator("#plus-title")).toHaveText("Abonnement");
  await page.goto("/#/profil");
  await expect(page.locator("#plus-title")).toHaveText("Profil et famille");
});

test("les réglages d'alertes restent dans Rappels : Paramètres n'en est que l'accès", async ({ page }) => {
  await open(page);
  await page.locator("#settings-open-notifications").click();
  await expect(page).toHaveURL(/#\/alertes$/);
  await expect(page.locator("#alert-preferences-dialog")).toBeVisible();
});

test("l'identification est présentée par son bénéfice, avec ses garanties, sans terme technique", async ({ page }) => {
  await open(page, "/#/plus?section=identification");
  const screen = page.locator("#settings-identification");
  await expect(screen).toContainText("Famili-IA retrouve les personnes de votre famille");
  await expect(screen).toContainText("sur cet appareil");
  await expect(screen).toContainText("Aucune photo n'est envoyée");
  await expect(screen).toContainText("Un accord est demandé avant chaque analyse");
  await expect(screen).toContainText("n'est jamais utilisé pour reconnaître");
  const words = (await screen.innerText()).split(/\s+/).filter(Boolean).length;
  expect(words).toBeLessThanOrEqual(150);
  await expect(page.locator("[data-face-settings]")).toBeHidden();
  await expect(page.locator("#settings-identification [data-identification-pill]")).toHaveText("Version d'évaluation");
  await expect(screen).not.toContainText(/sert à le reconnaître|Bêta/);
  await expect(screen).not.toContainText(TECHNICAL_TERMS);
  await expect(page.locator("#identification-status")).toContainText("disponible dans la version d'évaluation");
  await expect(page.locator("#identification-status")).toContainText("cette version ne l'inclut pas");
  await expect(page.locator("#identification-status")).not.toContainText("Pas encore disponible");
  await screen.getByRole("button", { name: /Ouvrir Identification/ }).click();
  await expect(page).toHaveURL(/#\/famille$/);
});

test("les fonctions non stabilisées sont identifiées Expérimental ou Bêta, sans nom de modèle", async ({ page }) => {
  await open(page, "/#/plus?section=experimental");
  const items = page.locator("#experimental-items > li");
  await expect(items.locator("strong")).toHaveText([
    "Réponses rédigées sur l'appareil", "Échéances proposées", "Recherche visuelle", "Identification des membres de la famille"
  ]);
  await expect(items.nth(0).locator(".status-pill")).toHaveText("Expérimental");
  await expect(items.nth(1).locator(".status-pill")).toHaveText("Expérimental");
  await expect(items.nth(2).locator(".status-pill")).toHaveText("Bêta");
  await expect(items.nth(3).locator(".status-pill")).toHaveText("Version d'évaluation");
  await expect(page.locator("#settings-experimental")).not.toContainText(TECHNICAL_TERMS);

  await page.goto("/#/assistant");
  await expect(page.locator(".ctx .status-pill")).toHaveText("Expérimental");
  await expect(page.locator("#assistant-qwen-badge")).not.toContainText(TECHNICAL_TERMS);
  await expect(page.locator("#view-assistant")).not.toContainText(/Ollama|Qwen/);
});

test("Diagnostic avancé est visible, replié par défaut, et ne contient les détails techniques que localement", async ({ page }) => {
  await open(page);
  const requests = [];
  page.on("request", request => { if (!request.url().startsWith("http://127.0.0.1")) requests.push(request.url()); });
  await expect(page.locator("#settings-diagnostic > summary")).toBeVisible();
  await expect(page.locator("#diagnostic-list")).toBeHidden();
  await page.locator("#settings-diagnostic > summary").click();
  await expect(page.locator("#diagnostic-list")).toBeVisible();
  await expect(page.locator("#diagnostic-list")).toContainText("Ollama");
  await expect(page.locator("#diagnostic-list")).toContainText("Droits Premium");
  expect(requests).toEqual([]);
});

test("Abonnement : carte d'offre en tête, liste des fonctions repliée, libellé produit", async ({ page }) => {
  await open(page, "/#/plus?section=subscription");
  await expect(page.locator("#subscription-state")).toHaveText("Toutes les fonctions incluses");
  await expect(page.locator("#view-plus")).not.toContainText("Droits non appliqués");
  await expect(page.locator("#subscription-groups")).toBeHidden();
  await page.locator("#subscription-features > summary").click();
  await expect(page.locator("#subscription-groups [data-capability='assistant-enriched']")).toBeVisible();
  await expect(page.locator("#subscription-kept")).toContainText("export et la suppression");
});

test("Mémoire familiale : la localisation des photos s'enregistre depuis sa rubrique", async ({ page }) => {
  await open(page, "/#/plus?section=memory");
  await page.locator('label[for="consent-photo-gps"]').click();
  await expect(page.locator("#consent-photo-gps")).toBeChecked();
  await page.locator("#save-memory-settings").click();
  await expect(page.locator("#memory-save-status")).toContainText("Préférences enregistrées.");
  const stored = await page.evaluate(async () => (await import("/state.js")).getCurrentUser().privacy.photoLocationConsent);
  expect(stored).toBe(true);
});

test("Données et confidentialité reprend export, sessions, inventaire et effacement", async ({ page }) => {
  await open(page, "/#/plus?section=data");
  const screen = page.locator("#settings-data");
  await expect(screen.getByRole("heading", { name: "Exporter mes données" })).toBeVisible();
  await expect(screen.getByRole("heading", { name: "Sessions et accès" })).toBeVisible();
  await expect(screen.getByRole("button", { name: /Vos données/ })).toBeVisible();
  await expect(page.locator("#purge-all-data")).toBeVisible();
  await expect(screen).not.toContainText("drive.file");
  expect((await screen.innerText()).split(/\s+/).filter(Boolean).length).toBeLessThanOrEqual(150);
});
