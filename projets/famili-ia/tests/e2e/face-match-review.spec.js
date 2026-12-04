import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(key => localStorage.setItem(key, "true"), "famili-ia-source-choice-complete");
});

async function setup(page, { qualified }) {
  await page.goto("/");
  await page.evaluate(async ({ qualified }) => {
    const [{ createFaceMatchReview }, { createFaceReviewView }] = await Promise.all([
      import("/face-match-review.js"), import("/face-match-review-view.js")
    ]);
    const names = { "u-a": "Camille Synthétique", "u-b": "Alex Synthétique" };
    window.__assigned = [];
    const service = createFaceMatchReview({
      qualified: () => qualified,
      isProfileActive: id => id in names,
      annotations: { assign: async (documentId, profileId) => { window.__assigned.push([documentId, profileId]); } }
    });
    const box = { x: 0, y: 0, width: 5, height: 5 };
    service.recordAnalysis({ documentId: "doc-1", faces: [
      { faceId: "f1", box, match: { status: "candidate", profileId: "u-a" } },
      { faceId: "f2", box, match: { status: "unknown", reason: "ambiguous", candidateProfileIds: ["u-a", "u-b"] } },
      { faceId: "f3", box, match: { status: "unknown", reason: "below-threshold" } }
    ] });
    createFaceReviewView(document.querySelector("#face-review-panel"), {
      service,
      getMemberName: id => names[id],
      getDocumentLabel: id => `Photo synthétique ${id}`,
      listAssignableProfiles: () => Object.entries(names).map(([id, name]) => ({ id, name }))
    }).render();
  }, { qualified });
}

test("avant qualification, rien n'est attribué : les visages restent inconnus ou ambigus", async ({ page }) => {
  await setup(page, { qualified: false });
  const panel = page.getByRole("region", { name: "Associations de visages" });
  await expect(panel).toBeVisible();
  await expect(panel.getByRole("listitem")).toHaveCount(2);
  await expect(panel).toContainText("1 visage(s) ambigu(s) : aucune personne n'est attribuée");
  await expect(panel).toContainText("2 visage(s) non identifié(s)");
  await expect(panel).not.toContainText("reconnaissance automatique");
  await expect(panel.getByRole("button", { name: /^Corriger/ })).toHaveCount(0);
});

test("après qualification, l'association est consultable, corrigeable et supprimable avec retour", async ({ page }) => {
  await setup(page, { qualified: true });
  const panel = page.getByRole("region", { name: "Associations de visages" });
  await expect(panel).toContainText("Camille Synthétique (reconnaissance automatique, modifiable)");
  expect(await page.evaluate(() => window.__assigned)).toEqual([]);

  // Suppression puis annulation : tout est opérable au clavier, avec annonce dans la zone d'état.
  const remove = panel.getByRole("button", { name: "Supprimer l'association de Camille Synthétique sur Photo synthétique doc-1" });
  await remove.focus();
  await page.keyboard.press("Enter");
  await expect(panel.getByRole("status")).toContainText("Association de Camille Synthétique supprimée.");
  await expect(panel).not.toContainText("reconnaissance automatique");
  await panel.getByRole("button", { name: "Annuler la suppression" }).click();
  await expect(panel).toContainText("Camille Synthétique (reconnaissance automatique, modifiable)");

  // Corriger exige un choix explicite.
  const correct = panel.getByRole("button", { name: /^Corriger l'association de Camille/ });
  await correct.click();
  await expect(panel.getByRole("status")).toContainText("Choisissez la personne correcte");
  await panel.getByLabel("Personne correcte pour Photo synthétique doc-1").first().selectOption("u-b");
  await correct.click();
  await expect(panel.getByRole("status")).toContainText("Association corrigée");
  expect(await page.evaluate(() => window.__assigned)).toEqual([["doc-1", "u-b"]]);
  await expect(panel).not.toContainText("Camille Synthétique (reconnaissance");
});

test("un visage ambigu n'est attribué que par une action manuelle explicite", async ({ page }) => {
  await setup(page, { qualified: true });
  const panel = page.getByRole("region", { name: "Associations de visages" });
  const assign = panel.getByRole("button", { name: "Attribuer manuellement une personne à Photo synthétique doc-1" }).first();
  await assign.click();
  await expect(panel.getByRole("status")).toContainText("Choisissez une personne");
  expect(await page.evaluate(() => window.__assigned)).toEqual([]);
  await panel.getByLabel("Attribuer une personne manuellement pour Photo synthétique doc-1").first().selectOption("u-a");
  await assign.click();
  await expect(panel.getByRole("status")).toContainText("Personne attribuée");
  expect(await page.evaluate(() => window.__assigned)).toEqual([["doc-1", "u-a"]]);
});
