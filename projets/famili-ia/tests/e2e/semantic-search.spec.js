import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

const corpusNames = [
  "garantie-pompe-a-chaleur.txt",
  "entretien-adoucisseur.txt",
  "facture-isolation.txt"
];
const syntheticCorpus = await Promise.all(corpusNames.map(async name => ({
  name,
  mimeType: "text/plain",
  buffer: await readFile(new URL(`../fixtures/semantic-search-corpus/${name}`, import.meta.url))
})));
test.setTimeout(240_000);

test("recherche sémantique locale : affiche une piste exacte sans en faire une preuve", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("famili-ia-source-choice-complete", "true"));
  await page.goto("/#/importer");
  await expect(page.locator("#app-splash")).toBeHidden({ timeout: 15_000 });
  await page.locator("#import-input").setInputFiles(syntheticCorpus);
  await expect(page.locator("#import-feedback")).toHaveAttribute("data-state", "success", { timeout: 30_000 });

  await page.goto("/#/recherche");
  const search = page.getByRole("searchbox", { name: "Rechercher dans vos sources" });
  await search.fill("Jusqu'à quand mon chauffage est-il encore protégé ?");
  await search.press("Enter");

  const panel = page.locator("#semantic-search-panel");
  await expect(panel).toBeVisible();
  await expect(page.locator("#semantic-search-status")).toContainText(/pistes? sémantiques?/, { timeout: 220_000 });
  const candidate = page.locator("#semantic-search-results > li").first();
  await expect(candidate).toContainText("garantie-pompe-a-chaleur.txt");
  await expect(candidate).toContainText("Score cosinus brut");
  await expect(candidate).toContainText("n'est pas une preuve");
  await expect(candidate.locator("blockquote q")).toContainText("Le fabricant prend en charge les pannes");

  await search.fill("À quelle fréquence contrôler l’appareil qui adoucit l’eau ?");
  await search.press("Enter");
  await expect(page.locator("#semantic-search-results > li").first()).toContainText("entretien-adoucisseur.txt");

  await search.fill("Quel est le montant de la facture d’isolation ?");
  await search.press("Enter");
  await expect(page.locator("#experimental-index-results")).toContainText("facture-isolation.txt");
  await expect(page.locator("#semantic-search-results")).toBeEmpty();

  await search.fill("Quelle est la porte d’embarquement du train vers Montréal ?");
  await search.press("Enter");
  await expect(page.locator("#semantic-search-status")).toContainText("Aucune piste sémantique supplémentaire au seuil exploratoire 0,30");
  await expect(page.locator("#semantic-search-results")).toBeEmpty();

  await page.goto("/#/assistant");
  const assistantInput = page.locator("#assistant-input");
  await assistantInput.fill("Quel acteur assume les problèmes de chauffage ?");
  await assistantInput.press("Enter");
  const assistantResponse = page.locator("#assistant-chat .msg.ai").last();
  await expect(assistantResponse).toContainText("Piste sémantique à vérifier", { timeout: 220_000 });
  await expect(assistantResponse).toContainText("garantie-pompe-a-chaleur.txt");
});
