import { expect, test } from "@playwright/test";

const onboardingKey = "famili-ia-source-choice-complete";
const DAY = 24 * 60 * 60 * 1000;
const future = days => new Date(Date.now() + days * DAY).toISOString();

const ACTIVE = { status: "active", productId: "premium-monthly", periodEnd: future(30), autoRenew: true };

async function seed(page) {
  await page.addInitScript(key => localStorage.setItem(key, "true"), onboardingKey);
  await page.route("http://127.0.0.1:11434/**", route => route.abort("connectionrefused"));
  await page.goto("/#/accueil");
  await expect(page.locator("#app-splash")).toBeHidden({ timeout: 15_000 });
  await page.evaluate(async () => {
    const { put } = await import("/db.js");
    const { createPhotoMetadata } = await import("/photo-metadata.js");
    for (const [id, name] of [["u-alex", "Alex"], ["u-mina", "Mina"]]) {
      await put("family", { id, name, role: "Member", avatar: name[0], access: "limited", birthDate: null });
    }
    const annotations = (personIds, eventTags = []) => ({
      schemaVersion: 1, personIds, eventTags, captureDateOverride: null, placeLabel: null, placeSource: null, source: "user"
    });
    const photo = (id, name, personIds, eventTags, localDateTime) => ({
      id, name, type: "Image", isLocal: true, importedAt: "2025-01-02T10:00:00Z", date: "Session locale", keywords: "", summary: "", content: "",
      photoMetadata: createPhotoMetadata(id, {
        captureDate: { raw: localDateTime.replace("T", " "), localDateTime, offsetMinutes: 120, source: { kind: "exif", field: "DateTimeOriginal" } }
      }),
      photoAnnotations: annotations(personIds, eventTags)
    });
    await put("documents", photo("ph-1", "plage-alex-mina.jpg", ["u-alex", "u-mina"], ["Vacances"], "2024-07-14T10:00:00"));
    await put("documents", photo("ph-2", "jardin-alex.jpg", ["u-alex"], [], "2024-08-01T16:00:00"));
    await put("documents", photo("ph-3", "ecole-mina.jpg", ["u-mina"], [], "2023-05-05T09:00:00"));
  });
  await page.reload();
  await expect(page.locator("#app-splash")).toBeHidden({ timeout: 15_000 });
}

async function setEntitlement(page, value) {
  await page.evaluate(async injected => {
    window.__faTestEntitlement = injected;
    await window.__faRefreshEntitlement();
  }, value);
}

async function openSubscription(page) {
  await page.goto("/#/plus");
  await page.locator("#settings-subscription > summary").click();
  await expect(page.locator("#subscription-state")).toBeVisible();
}

const capability = (page, id) => page.locator(`#subscription-groups [data-capability="${id}"]`);
const cards = page => page.locator("#moments-life-search-results .moments-life-result");

async function ask(page, question) {
  await page.goto("/#/recherche");
  await page.locator("#experimental-index-query").fill(question);
  await page.locator("#experimental-index-form").press("Enter");
}

async function askAssistant(page, question) {
  await page.goto("/#/assistant");
  const chat = page.locator("#assistant-chat .msg.ai");
  const before = await chat.count();
  await page.locator("#assistant-input").fill(question);
  await page.locator("#assistant-form").press("Enter");
  await expect(chat).toHaveCount(before + 1);
  return chat.nth(before);
}

const documentCount = page => page.evaluate(async () => (await (await import("/db.js")).getAll("documents")).length);

test("chaque état de droit est expliqué : fonctions disponibles, verrouillées, suspendues ou indisponibles sur l'appareil", async ({ page }) => {
  await seed(page);
  await openSubscription(page);
  await expect(page.locator("#subscription-state")).toHaveText("Essentielle");
  await expect(capability(page, "family-groups")).toContainText("Disponible");
  await expect(capability(page, "assistant-sourced-answers")).toContainText("Disponible");
  await expect(capability(page, "data-access")).toContainText("Disponible");
  await expect(capability(page, "family-exploration-search")).toContainText("Premium requis");
  await expect(capability(page, "assistant-enriched")).toContainText("Premium requis");
  await expect(page.locator("#subscription-kept")).toContainText("export et la suppression");
  await expect(capability(page, "enrichment-person-suggestions")).toHaveCount(0);

  await setEntitlement(page, { status: "pending", productId: "premium-monthly" });
  await expect(page.locator("#subscription-state")).toHaveText("Achat en attente");
  await expect(capability(page, "assistant-enriched")).toContainText("En attente de confirmation de l'achat");
  await expect(capability(page, "family-groups")).toContainText("Disponible");

  await setEntitlement(page, ACTIVE);
  await expect(page.locator("#subscription-state")).toHaveText("Premium actif");
  await expect(capability(page, "family-exploration-search")).toContainText("Disponible");
  await expect(capability(page, "assistant-enriched")).toContainText("Disponible");
  // Appareil sans enrichissements : le Premium reste actif, seuls les avantages complémentaires sont indisponibles.
  await expect(capability(page, "enrichment-written-answers")).toContainText("Non disponible sur cet appareil");
  await expect(capability(page, "enrichment-written-answers")).toContainText("avantage complémentaire");
  await expect(capability(page, "enrichment-visual-search")).toContainText("Non disponible sur cet appareil");
  await expect(page.locator("#subscription-details")).toContainText("Fin de la période en cours");

  await setEntitlement(page, { status: "grace", productId: "premium-monthly", periodEnd: future(3) });
  await expect(page.locator("#subscription-state")).toHaveText("Premium · période de grâce");
  await expect(capability(page, "assistant-enriched")).toContainText("Disponible");

  await setEntitlement(page, { status: "expired", productId: "premium-monthly" });
  await expect(page.locator("#subscription-state")).toHaveText("Premium terminé");
  await expect(capability(page, "assistant-enriched")).toContainText("Suspendue : abonnement terminé");
  await expect(capability(page, "family-exploration-search")).toContainText("Suspendue");
  await expect(capability(page, "family-groups")).toContainText("Disponible");
  await expect(capability(page, "data-access")).toContainText("Disponible");
  await expect(page.locator("#subscription-summary")).toContainText("Vos données et l'Essentielle restent accessibles");
});

test("l'état d'erreur de boutique verrouille le Premium sans toucher à l'Essentielle ni aux données", async ({ page }) => {
  // Boutique injoignable dès le démarrage et aucun droit vérifié : l'état est inconnu.
  await page.addInitScript(() => { window.__faTestEntitlement = { error: true }; });
  await seed(page);
  await openSubscription(page);
  await expect(page.locator("#subscription-state")).toHaveText("Abonnement non vérifié");
  await expect(capability(page, "assistant-enriched")).toContainText("Abonnement non vérifié");
  await expect(capability(page, "photo-annotations")).toContainText("Disponible");
  await expect(page.locator("#subscription-summary")).toContainText("Vos données restent accessibles");
});

test("la recherche avancée suit le droit ; la recherche simple, les annotations et l'export restent toujours disponibles", async ({ page }) => {
  await seed(page);
  const documentsBefore = await documentCount(page);

  // Essentielle : un seul critère.
  await ask(page, "Les photos d'Alex");
  await expect(cards(page)).toHaveCount(2);

  // Critères croisés : exploration avancée, verrouillée sans droit, avec motif et accès à l'offre.
  await ask(page, "Les photos d'Alex en 2024");
  await expect(page.locator("#moments-life-search-status")).toContainText("exploration avancée");
  await expect(page.locator("#moments-life-search-status")).toContainText("Premium");
  await expect(cards(page)).toHaveCount(0);
  await ask(page, "Les photos d'Alex et Mina ensemble");
  await expect(page.locator("#moments-life-search-status")).toContainText("plusieurs personnes ensemble");
  await expect(page.locator("#moments-life-open-offers")).toBeVisible();
  await page.locator("#moments-life-open-offers").click();
  await expect(page.locator("#subscription-state")).toBeVisible();
  await expect(page.locator("#subscription-state")).toBeFocused();

  // Premium actif : mêmes questions, résultats complets.
  await setEntitlement(page, ACTIVE);
  await ask(page, "Les photos d'Alex et Mina ensemble");
  await expect(cards(page)).toHaveCount(1);
  await ask(page, "Les photos d'Alex en 2024");
  await expect(cards(page)).toHaveCount(2);

  // Abonnement terminé : suspension de la recherche avancée seulement ; aucune donnée perdue.
  await setEntitlement(page, { status: "expired", productId: "premium-monthly" });
  await ask(page, "Les photos d'Alex en 2024");
  await expect(page.locator("#moments-life-search-status")).toContainText("exploration avancée");
  await expect(cards(page)).toHaveCount(0);
  await ask(page, "Les photos d'Alex");
  await expect(cards(page)).toHaveCount(2);
  expect(await documentCount(page)).toBe(documentsBefore);

  // Annotations : correction possible à l'état expiré.
  await cards(page).filter({ hasText: "jardin-alex.jpg" }).getByRole("button", { name: "Corriger les annotations" }).click();
  const dialog = page.locator("#photo-annotations-dialog");
  await dialog.locator("#photo-capture-date-override").fill("2024-01-02T10:00");
  await dialog.getByRole("button", { name: /Enregistrer/ }).click();
  await expect(dialog).toBeHidden();
  await expect(cards(page).filter({ hasText: "jardin-alex.jpg" })).toContainText("date corrigée manuellement retenue");

  // Export : toujours disponible.
  await page.goto("/#/plus");
  await page.locator("#settings-data summary").click();
  const download = page.waitForEvent("download");
  await page.locator("#export-all-data").click();
  expect((await download).suggestedFilename()).toBe("famili-ia-data.json");
});

test("l'Assistant enrichi suit le droit ; les réponses déjà obtenues et les données restent lisibles", async ({ page }) => {
  await seed(page);
  const requests = [];
  page.on("request", request => { if (request.url().includes(":11434/api/chat")) requests.push(request.url()); });

  const locked = await askAssistant(page, "Les photos d'Alex");
  await expect(locked.locator(".assistant-response-label")).toHaveText("FONCTION PREMIUM");
  await expect(locked.locator(".assistant-status-badge")).toContainText("Fonction Premium");
  await expect(locked.locator(".assistant-answer")).toContainText("Vos souvenirs restent accessibles dans Recherche");
  await expect(locked.locator(".assistant-memory-item")).toHaveCount(0);

  await setEntitlement(page, ACTIVE);
  const answered = await askAssistant(page, "Les photos d'Alex");
  await expect(answered.locator(".assistant-response-label")).toHaveText("MÉMOIRE FAMILIALE · 2 PHOTOS TROUVÉES");
  await expect(answered.locator(".assistant-memory-item")).toHaveCount(2);

  // Un appareil sans enrichissements n'empêche pas l'Assistant enrichi ; aucun modèle n'est appelé.
  expect(requests).toEqual([]);

  await setEntitlement(page, { status: "expired", productId: "premium-monthly" });
  const suspended = await askAssistant(page, "Les photos d'Alex");
  await expect(suspended.locator(".assistant-response-label")).toHaveText("FONCTION PREMIUM");
  await expect(suspended.locator(".assistant-answer")).toContainText("abonnement Premium est terminé");
  // La réponse obtenue pendant l'abonnement reste affichée et lisible.
  await expect(answered.locator(".assistant-memory-item")).toHaveCount(2);
  await expect(answered.locator(".assistant-memory-item").first()).toContainText(".jpg");

  await suspended.getByRole("button", { name: "Voir mon offre et les fonctions disponibles" }).click();
  await expect(page.locator("#subscription-state")).toHaveText("Premium terminé");
});
