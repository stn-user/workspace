import { expect, test } from "@playwright/test";

const onboardingKey = "famili-ia-source-choice-complete";

async function seed(page) {
  await page.addInitScript(key => localStorage.setItem(key, "true"), onboardingKey);
  await page.route("http://127.0.0.1:11434/**", route => route.abort("connectionrefused"));
  await page.goto("/#/accueil");
  await expect(page.locator("#app-splash")).toBeHidden({ timeout: 15_000 });
  await page.evaluate(async () => {
    const { put } = await import("/db.js");
    await put("family", { id: "u-src", name: "Camille", role: "Member", avatar: "C", access: "limited", birthDate: "2015-01-01" });
    await put("family", { id: "u-dst", name: "Cam", role: "Member", avatar: "C", access: "limited", birthDate: "2016-02-02",
      faceAuthorization: { status: "active", noticeVersion: "2026-12-04.1", timestamp: "2026-01-01T00:00:00.000Z" } });
    await put("family", { id: "u-other", name: "Alex", role: "Member", avatar: "A", access: "limited", birthDate: null });
    const annotations = personIds => ({ schemaVersion: 1, personIds, eventTags: [], captureDateOverride: null, placeLabel: null, placeSource: null, source: "user" });
    await put("documents", { id: "photo-1", name: "synthetic-1.jpg", type: "image", isLocal: true, photoAnnotations: annotations(["u-src", "u-other"]) });
    await put("documents", { id: "photo-2", name: "synthetic-2.jpg", type: "image", isLocal: true, photoAnnotations: annotations(["u-src", "u-dst"]) });
    await put("documents", { id: "photo-3", name: "synthetic-3.jpg", type: "image", isLocal: true, photoAnnotations: annotations(["u-other"]) });
    await put("alerts", { id: "alert-synthetic", title: "Rappel fictif", status: "active", assigneeId: "u-src" });
    await put("family_memory_groups", { id: "group-1", label: "Duo", memberIds: ["u-src", "u-dst"] });
  });
  await page.reload();
  await expect(page.locator("#app-splash")).toBeHidden({ timeout: 15_000 });
}

const snapshot = page => page.evaluate(async () => {
  const state = await import("/state.js");
  return {
    family: state.getFamilyMembers().map(({ id, name, birthDate, faceAuthorization }) => ({ id, name, birthDate, face: faceAuthorization?.status })),
    photos: Object.fromEntries(state.getDocuments().map(doc => [doc.id, doc.photoAnnotations?.personIds])),
    assignee: state.getAlerts().find(alert => alert.id === "alert-synthetic")?.assigneeId,
    groups: state.getMemoryGroups().map(group => group.memberIds)
  };
});

test("la fusion exige de résoudre les conflits, puis remappe chaque référence une fois", async ({ page }) => {
  await seed(page);
  const before = await snapshot(page);

  await page.goto("/#/famille");
  await page.locator("#manage-family-btn").click();
  const manager = page.locator("#manage-members-dialog");
  await manager.getByRole("button", { name: "Fusionner Camille dans un autre profil" }).click();
  const dialog = page.locator("#merge-member-dialog");
  await dialog.getByLabel("Profil conservé").selectOption("u-dst");
  await expect(dialog).toContainText("2 photos et 1 rappel seront rattachés à « Cam »");

  await dialog.getByRole("button", { name: "Fusionner", exact: true }).click();
  await expect(dialog).toContainText("Choisissez la valeur à conserver");
  expect(await snapshot(page)).toEqual(before);

  await dialog.locator('input[name="merge-name"][value="source"]').check();
  await dialog.locator('input[name="merge-birthDate"][value="target"]').check();
  await dialog.getByRole("button", { name: "Fusionner", exact: true }).click();
  const confirmation = page.getByRole("dialog", { name: "Fusionner ces profils ?" });
  await confirmation.getByRole("button", { name: "Annuler" }).click();
  expect(await snapshot(page)).toEqual(before);

  await dialog.getByRole("button", { name: "Fusionner", exact: true }).click();
  await confirmation.getByRole("button", { name: "Fusionner" }).click();
  await expect(dialog).toBeHidden();

  const after = await snapshot(page);
  expect(after.family).toEqual([
    { id: "u-dst", name: "Camille", birthDate: "2016-02-02", face: "withdrawn" },
    { id: "u-other", name: "Alex", birthDate: null, face: undefined }
  ].sort((a, b) => after.family.findIndex(m => m.id === a.id) - after.family.findIndex(m => m.id === b.id)));
  expect(after.photos).toEqual({ "photo-1": ["u-dst", "u-other"], "photo-2": ["u-dst"], "photo-3": ["u-other"] });
  expect(after.assignee).toBe("u-dst");
  expect(after.groups).toEqual([["u-dst"]]);

  await page.reload();
  await expect(page.locator("#app-splash")).toBeHidden({ timeout: 15_000 });
  expect(await snapshot(page)).toEqual(after);
});
