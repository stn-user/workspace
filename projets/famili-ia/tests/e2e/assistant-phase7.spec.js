import { expect, test } from "@playwright/test";

const onboardingKey = "famili-ia-source-choice-complete";
const ollamaOrigin = "http://127.0.0.1:11434";
const question = "Quel est le montant de la piscine ?";
const invoice = (name, amount) => ({
  name,
  mimeType: "text/plain",
  buffer: Buffer.from(`FACTURE PISCINE FICTIVE\nMontant total : ${amount} euros TTC\nDonnées fictives pour tests uniquement.`)
});

async function openView(page, hash) {
  await page.goto(hash);
  await expect(page.locator("#app-splash")).toBeHidden({ timeout: 15_000 });
}

async function importFiles(page, files) {
  await openView(page, "/#/importer");
  await page.locator("#import-input").setInputFiles(files);
  await expect(page.locator("#import-feedback")).toHaveAttribute("data-state", "success", { timeout: 30_000 });
}

// Ollama est simulé avec des données fictives : `chat` décide de la réponse à /api/chat.
async function useProfile(page, { chat = null } = {}) {
  await page.addInitScript(key => localStorage.setItem(key, "true"), onboardingKey);
  const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "GET,POST,OPTIONS" };
  await page.route(`${ollamaOrigin}/**`, async route => {
    if (!chat) return route.abort("connectionrefused");
    const request = route.request();
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    const { pathname } = new URL(request.url());
    if (pathname === "/api/tags") {
      return route.fulfill({ status: 200, headers: cors, contentType: "application/json", body: JSON.stringify({ models: [{ name: "qwen3:8b" }] }) });
    }
    return chat(route, cors, request.postDataJSON());
  });
}

async function ask(page, text = question) {
  await openView(page, "/#/assistant");
  const input = page.getByRole("textbox", { name: "Votre question" });
  await input.fill(text);
  await input.press("Enter");
  return page.getByRole("log", { name: "Conversation avec l'assistant" });
}

function defineScenarios({ withModel }) {
  test("réponse factuelle : statut, origine et citation ouvrable", async ({ page }) => {
    await useProfile(page);
    await importFiles(page, invoice("Facture piscine A.txt", 321));
    const chat = await ask(page);
    await expect(chat).toContainText("Appuyée par une preuve · Origine : Règles locales");
    await expect(chat).toContainText("Passage du document");
    await expect(chat).toContainText("Montant total : 321 euros TTC");
    await chat.getByRole("button", { name: "Voir la copie de Facture piscine A.txt" }).click();
    const source = page.getByRole("dialog", { name: "Facture piscine A.txt" });
    await expect(source).toBeVisible();
    await expect(source).toContainText("Montant total : 321 euros TTC");
  });

  test("abstention : aucune preuve ne produit une information non établie", async ({ page }) => {
    await useProfile(page);
    await importFiles(page, invoice("Facture piscine A.txt", 321));
    const chat = await ask(page, "Quel est le numéro de la mutuelle ?");
    await expect(chat).toContainText("Information non établie");
    await expect(chat).not.toContainText("321");
    await expect(chat.getByRole("button", { name: "Explorer dans Recherche" })).toBeVisible();
  });

  test("conflit : les deux valeurs sont visibles et aucune n'est retenue", async ({ page }) => {
    await useProfile(page);
    await importFiles(page, [invoice("Facture piscine A.txt", 321), invoice("Facture piscine B.txt", 450)]);
    const chat = await ask(page);
    await expect(chat).toContainText("Sources en conflit : aucune valeur retenue");
    const comparison = chat.getByRole("region", { name: "Comparaison des documents" });
    await expect(comparison).toContainText("Facture piscine A.txt : « Montant total : 321 euros TTC »");
    await expect(comparison).toContainText("Facture piscine B.txt : « Montant total : 450 euros TTC »");
  });

  test("refus d'action : sans confirmation, aucune alerte n'est créée", async ({ page }) => {
    await useProfile(page);
    const due = new Date();
    due.setDate(due.getDate() + 14);
    const dueDate = `${due.getFullYear()}-${String(due.getMonth() + 1).padStart(2, "0")}-${String(due.getDate()).padStart(2, "0")}`;
    await importFiles(page, {
      name: "contrat-habitation-fictif.txt",
      mimeType: "text/plain",
      buffer: Buffer.from(`Contrat habitation fictif\nFin de garantie : ${dueDate}\nAucun bénéficiaire réel.`)
    });
    const chat = await ask(page, "Quand se termine mon contrat habitation ?");
    await chat.getByRole("button", { name: "Confirmer la date et créer l’alerte" }).click();
    await page.getByRole("dialog", { name: "Confirmer l’échéance ?" }).getByRole("button", { name: "Annuler" }).click();
    await expect(page.locator("#assistant-status")).toContainText("aucune alerte ni notification n’a été créée");
    await expect(page.getByRole("dialog", { name: "Confirmer l’échéance ?" })).toBeHidden();
  });

  if (!withModel) return;

  test("erreur du modèle : la réponse locale reste affichée avec la raison du repli", async ({ page }) => {
    await useProfile(page, { chat: (route, cors) => route.fulfill({ status: 500, headers: cors, body: "{}" }) });
    await importFiles(page, invoice("Facture piscine A.txt", 321));
    const chat = await ask(page);
    await expect(chat).toContainText("Réponse issue des règles locales, sans synthèse générée");
    await expect(chat).toContainText("Montant total : 321 euros TTC");
    await expect(page.locator("#assistant-status")).toContainText("La réponse rédigée n’a pas pu être préparée");
    await expect(page.locator("#assistant-status")).not.toContainText(/Ollama|Qwen/);
  });

  test("annulation : la question est conservée et aucune réponse n'est ajoutée", async ({ page }) => {
    let release;
    const hold = new Promise(resolve => { release = resolve; });
    await useProfile(page, { chat: async route => { await hold; await route.abort(); } });
    await importFiles(page, invoice("Facture piscine A.txt", 321));
    await openView(page, "/#/assistant");
    const input = page.getByRole("textbox", { name: "Votre question" });
    const before = await page.locator("#view-assistant .msg.ai").count();
    await input.fill(question);
    await input.press("Enter");
    await page.getByRole("button", { name: "Annuler la rédaction" }).click();
    await expect(page.locator("#assistant-status")).toContainText("Rédaction annulée");
    await expect(input).toHaveValue(question);
    await expect(page.locator("#view-assistant .msg.ai")).toHaveCount(before);
    release();
  });
}

test.describe("Assistant Web", () => defineScenarios({ withModel: true }));

test.describe("Assistant Android (émulation mobile, sans Qwen)", () => {
  test.use({
    userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36",
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 }
  });
  defineScenarios({ withModel: false });
});
