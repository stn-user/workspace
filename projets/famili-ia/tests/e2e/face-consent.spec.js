import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(key => localStorage.setItem(key, "true"), "famili-ia-source-choice-complete");
});

test("les reçus expirés sont supprimés au démarrage de l'application", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("famili-ia-face-consent-receipts", JSON.stringify([{
      noticeVersion: "ancienne-notice",
      timestamp: "2025-01-01T00:00:00.000Z",
      scope: "local-facial-indexing",
      decision: "refused",
      expiresAt: "2025-04-01T00:00:00.000Z"
    }]));
  });
  await page.goto("/");
  await expect.poll(() => page.evaluate(() => localStorage.getItem("famili-ia-face-consent-receipts"))).toBeNull();
});

async function startTask(page, taskId, { pauseAnalysis = false } = {}) {
  await page.evaluate(async ({ id, pauseAnalysis }) => {
    const { createFaceConsentService, createFaceConsentDialog, runConsentedFaceAnalysisTask } =
      await import("/face-consent.js");
    window.__pauseAnalysis = pauseAnalysis;
    window.__consent ??= createFaceConsentService();
    const request = window.__consent.request.bind(window.__consent);
    window.__consent.request = async options => {
      const grant = await request(options);
      window.__grant = grant;
      return grant;
    };
    window.__reads = window.__reads ?? [];
    window.__outcome = null;
    window.__states = [];
    if (pauseAnalysis) {
      window.__analysisFinished = new Promise(resolve => { window.__finishAnalysis = resolve; });
      window.__analysisStarted = false;
    }
    window.__task = runConsentedFaceAnalysisTask({
      consent: window.__consent,
      taskId: id,
      scopeLabel: "Photos synthétiques",
      ask: createFaceConsentDialog(document.querySelector("#face-consent-dialog")),
      items: [{ id: "synthetic-1" }],
      analyzeItem: async item => {
        window.__reads.push(item.id);
        if (pauseAnalysis) {
          window.__analysisStarted = true;
          await window.__analysisFinished;
        }
        return { status: "unknown" };
      },
      onResult: () => { window.__results = (window.__results ?? 0) + 1; },
      onState: update => window.__states.push(update.state)
    }).then(() => { window.__outcome = "done"; }, error => { window.__outcome = error.code ?? error.name; });
  }, { id: taskId, pauseAnalysis });
}

test("le dialogue refuse par défaut et ne lit aucune photo", async ({ page }) => {
  await page.goto("/");
  await startTask(page, "task-1");
  const dialog = page.getByRole("dialog", { name: "Autoriser cette indexation ?" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("checkbox")).not.toBeChecked();
  await expect(dialog.getByRole("button", { name: "Autoriser pour cette tâche" })).toBeDisabled();
  await expect(dialog.getByRole("button", { name: "Refuser", exact: true })).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect.poll(() => page.evaluate(() => window.__outcome)).toBe("refused");
  expect(await page.evaluate(() => window.__reads)).toEqual([]);
  expect(await page.evaluate(() => window.__consent.getReceipts().map(receipt => receipt.decision))).toEqual(["refused"]);
});

test("le bouton d'annulation du panneau arrête la tâche après la photo en cours", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(async () => {
    const { createFaceConsentService, runConsentedFaceAnalysisTask } = await import("/face-consent.js");
    const { createFaceTaskPanel } = await import("/face-task-panel.js");
    const panel = createFaceTaskPanel(document.querySelector("#face-task-panel"));
    const controller = new AbortController();
    panel.attach(() => controller.abort());
    window.__reads = [];
    window.__results = 0;
    window.__finish = null;
    window.__outcome = null;
    window.__task = runConsentedFaceAnalysisTask({
      consent: createFaceConsentService(),
      taskId: "panel-task",
      ask: async () => "granted",
      signal: controller.signal,
      items: [{ id: "s1" }, { id: "s2" }],
      analyzeItem: async item => {
        window.__reads.push(item.id);
        await new Promise(resolve => { window.__finish = resolve; });
        return { status: "unknown" };
      },
      onResult: () => { window.__results += 1; },
      onProgress: panel.onProgress,
      onState: panel.onState
    }).then(() => { window.__outcome = "done"; }, error => { window.__outcome = error.code ?? error.name; });
  });
  const panel = page.locator("#face-task-panel");
  const cancel = panel.getByRole("button", { name: "Annuler l'analyse" });
  await expect(panel).toContainText("Analyse en cours");
  await expect(cancel).toBeEnabled();

  await cancel.click();
  await expect(panel).toContainText("Annulation demandée");
  await expect(cancel).toBeDisabled();
  expect(await page.evaluate(() => window.__outcome)).toBeNull();

  await page.evaluate(() => window.__finish());
  await expect(panel).toContainText("Tâche annulée");
  expect(await page.evaluate(() => window.__outcome)).toBe("cancelled");
  expect(await page.evaluate(() => [window.__reads, window.__results])).toEqual([["s1"], 0]);
});

test("l'accord ne vaut que pour une tâche : la suivante redemande", async ({ page }) => {
  await page.goto("/");
  await startTask(page, "task-1");
  const dialog = page.getByRole("dialog", { name: "Autoriser cette indexation ?" });
  await dialog.getByRole("checkbox").check();
  await dialog.getByRole("button", { name: "Autoriser pour cette tâche" }).click();
  await expect.poll(() => page.evaluate(() => window.__outcome)).toBe("done");
  expect(await page.evaluate(() => window.__reads)).toEqual(["synthetic-1"]);

  await startTask(page, "task-2");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("checkbox")).not.toBeChecked();
  await dialog.getByRole("button", { name: "Refuser", exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.__outcome)).toBe("refused");
  expect(await page.evaluate(() => window.__reads)).toEqual(["synthetic-1"]);
  const receipts = await page.evaluate(() => window.__consent.getReceipts());
  expect(receipts.map(receipt => receipt.decision)).toEqual(["accepted", "refused"]);
  expect(Object.keys(receipts[0]).sort()).toEqual(["decision", "expiresAt", "noticeVersion", "scope", "timestamp"]);
});

test("retirer l'accord pendant l'analyse attend sa fin, puis annule sans résultat ni nouvelle photo", async ({ page }) => {
  await page.goto("/");
  await startTask(page, "task-cancelled", { pauseAnalysis: true });
  const dialog = page.getByRole("dialog", { name: "Autoriser cette indexation ?" });
  await dialog.getByRole("checkbox").check();
  await dialog.getByRole("button", { name: "Autoriser pour cette tâche" }).click();
  await expect.poll(() => page.evaluate(() => window.__analysisStarted)).toBe(true);

  await page.evaluate(() => window.__consent.withdraw(window.__grant));
  expect(await page.evaluate(() => window.__outcome)).toBeNull();
  await page.evaluate(() => window.__finishAnalysis());
  await expect.poll(() => page.evaluate(() => window.__outcome)).toBe("cancelled");
  expect(await page.evaluate(() => window.__reads)).toEqual(["synthetic-1"]);
  expect(await page.evaluate(() => window.__results ?? 0)).toBe(0);
  expect(await page.evaluate(() => window.__states)).toEqual(["awaiting-consent", "running", "cancelled"]);
});
