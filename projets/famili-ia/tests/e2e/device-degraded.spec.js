import { expect, test } from "@playwright/test";

const onboardingKey = "famili-ia-source-choice-complete";
const OLLAMA = "http://127.0.0.1:11434";

// Photos fictives annotées ; aucune donnée réelle.
async function seed(page, { ollama }) {
  await page.addInitScript(key => localStorage.setItem(key, "true"), onboardingKey);
  await page.route(`${OLLAMA}/**`, route => {
    if (ollama === "missing-model" && new URL(route.request().url()).pathname === "/api/tags") {
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ models: [] }) });
    }
    return route.abort("connectionrefused");
  });
  await page.goto("/#/accueil");
  await expect(page.locator("#app-splash")).toBeHidden({ timeout: 15_000 });
  await page.evaluate(async () => {
    const { put } = await import("/db.js");
    const { createPhotoMetadata } = await import("/photo-metadata.js");
    await put("family", { id: "u-alex", name: "Alex", role: "Member", avatar: "A", access: "limited", birthDate: null });
    await put("documents", {
      id: "ph-1", name: "jardin-alex.jpg", type: "Image", isLocal: true, importedAt: "2025-01-02T10:00:00Z", date: "Session locale",
      keywords: "", summary: "", content: "",
      photoMetadata: createPhotoMetadata("ph-1", {
        captureDate: { raw: "2024-08-01 16:00", localDateTime: "2024-08-01T16:00:00", offsetMinutes: 120, source: { kind: "exif", field: "DateTimeOriginal" } }
      }),
      photoAnnotations: { schemaVersion: 1, personIds: ["u-alex"], eventTags: [], captureDateOverride: null, placeLabel: null, placeSource: null, source: "user" }
    });
  });
  await page.reload();
  await expect(page.locator("#app-splash")).toBeHidden({ timeout: 15_000 });
}

async function openDevicePanel(page) {
  await page.goto("/#/plus?section=assistant");
  await expect(page.locator("#device-items")).toBeVisible();
}

const row = (page, id) => page.locator(`#device-items [data-capability="${id}"]`);

async function expectNonModelFeaturesUsable(page) {
  // Recherche manuelle : mêmes résultats qu'avec un modèle.
  await page.goto("/#/recherche");
  await page.locator("#experimental-index-query").fill("Les photos d'Alex");
  await page.locator("#experimental-index-form").press("Enter");
  await expect(page.locator("#moments-life-search-results .moments-life-result")).toHaveCount(1);
  await expect(page.locator("#moments-life-search-results .moments-life-result").first().getByRole("button", { name: "Corriger les annotations" })).toBeVisible();

  // Question mémoire dans l'Assistant : aucun modèle sollicité.
  const requests = [];
  page.on("request", request => { if (request.url().includes(":11434/api/chat")) requests.push(request.url()); });
  await page.goto("/#/assistant");
  await page.locator("#assistant-input").fill("Les photos d'Alex");
  await page.locator("#assistant-form").press("Enter");
  const answer = page.locator("#assistant-chat .msg.ai").last();
  await expect(answer.locator(".assistant-memory-item")).toHaveCount(1);
  expect(requests).toEqual([]);

  // Export toujours disponible.
  await page.goto("/#/plus?section=data");
  const download = page.waitForEvent("download");
  await page.locator("#export-all-data").click();
  expect((await download).suggestedFilename()).toBe("famili-ia-data.json");
}

test("moteur local éteint : motif explicite, aucune requête de génération, fonctions sans modèle utilisables", async ({ page }) => {
  await seed(page, { ollama: "down" });
  await openDevicePanel(page);
  await expect(row(page, "writing")).toHaveAttribute("data-cause", "engine-unreachable");
  await expect(row(page, "writing")).toContainText("Indisponible");
  await expect(row(page, "writing")).toContainText("pas démarré");
  await expect(row(page, "writing")).toContainText("règles locales");
  await expect(row(page, "writing")).toContainText("Expérimental");
  await expect(page.locator("#device-summary")).toContainText("Le reste de l'application n'est pas affecté");
  await expect(page.locator("#device-kept")).toContainText("Export et suppression de vos données");
  // L'identification n'est pas une ligne technique : elle a sa propre rubrique, sans jargon.
  await expect(row(page, "faces")).toHaveCount(0);
  await page.goto("/#/plus?section=identification");
  await expect(page.locator("#identification-status")).toHaveAttribute("data-state", "off");
  await expect(page.locator("#identification-status")).toContainText("cette version ne l'inclut pas");
  await expect(page.locator("#settings-identification")).not.toContainText(/coffre|gabarit|biométr|YuNet|SFace/i);
  await expectNonModelFeaturesUsable(page);
});

test("modèle absent : motif distinct du moteur éteint", async ({ page }) => {
  await seed(page, { ollama: "missing-model" });
  await openDevicePanel(page);
  await expect(row(page, "writing")).toHaveAttribute("data-cause", "model-missing");
  await expect(row(page, "writing")).toContainText("pas installé");
  await expectNonModelFeaturesUsable(page);
});

test.describe("appareil mobile sans moteur local (émulation Android Chromium)", () => {
  test.use({
    userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36",
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 }
  });

  test("appareil sans moteur : motif explicite et fonctions sans modèle utilisables", async ({ page }) => {
    await seed(page, { ollama: "down" });
    await openDevicePanel(page);
    await expect(row(page, "writing")).toHaveAttribute("data-cause", "device-unsupported");
    await expect(row(page, "writing")).toContainText("n'exécute pas de modèle local");
    await expectNonModelFeaturesUsable(page);
  });
});
