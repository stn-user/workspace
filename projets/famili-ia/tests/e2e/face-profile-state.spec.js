import { expect, test } from "@playwright/test";
import { stateModuleUrl } from "../helpers/app-state.js";

test("l'état familial ne conserve que les métadonnées d'autorisation faciale", async ({ page }) => {
  await page.addInitScript(key => localStorage.setItem(key, "true"), "famili-ia-source-choice-complete");
  await page.goto("/");
  const stateUrl = await stateModuleUrl(page);

  const result = await page.evaluate(async url => {
    const state = await import(url);
    const profiles = await import("/face-profile-references.js");
    await state.initState();
    const id = `u-synthetic-${Date.now()}`;
    await state.addFamilyMember({ id, name: "Synthetic profile", role: "Member", avatar: "S", access: "limited", birthDate: null });
    await state.setFaceAuthorization(id, profiles.createActiveFaceAuthorization());
    const rejected = await state.setFaceAuthorization(id, { status: "active", embedding: [1, 0] })
      .then(() => false, () => true);
    const member = state.getFamilyMembers().find(entry => entry.id === id);
    const edited = { ...member, name: "Synthetic edited" };
    await state.updateFamilyMember(edited);
    const afterEdit = state.getFamilyMembers().find(entry => entry.id === id);
    const candidates = profiles.selectFaceCandidateProfileIds(state.getFamilyMembers());
    await state.deleteFamilyMember(id);
    return { rejected, keys: Object.keys(member.faceAuthorization).sort(), preserved: afterEdit.faceAuthorization.status, candidates: candidates.includes(id) };
  }, stateUrl);

  expect(result).toEqual({
    rejected: true,
    keys: ["noticeVersion", "status", "timestamp"],
    preserved: "active",
    candidates: true
  });
});
