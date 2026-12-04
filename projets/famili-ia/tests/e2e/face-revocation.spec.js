import { expect, test } from "@playwright/test";
import { stateModuleUrl } from "../helpers/app-state.js";

test("supprimer un membre purge ses dérivés faciaux sans toucher aux annotations manuelles des autres", async ({ page }) => {
  await page.addInitScript(key => localStorage.setItem(key, "true"), "famili-ia-source-choice-complete");
  await page.goto("/");
  const stateUrl = await stateModuleUrl(page);

  const result = await page.evaluate(async url => {
    const state = await import(url);
    const [{ createFaceMatchReview }, { createFacePurge }, { createFaceRevocation, createFaceTaskRegistry }] =
      await Promise.all([import("/face-match-review.js"), import("/face-purge.js"), import("/face-revocation.js")]);
    const { createActiveFaceAuthorization, isFaceAuthorizationActive } = await import("/face-profile-references.js");
    await state.initState();

    const suffix = Date.now();
    const gone = `u-gone-${suffix}`;
    const kept = `u-kept-${suffix}`;
    for (const id of [gone, kept]) {
      await state.addFamilyMember({ id, name: id, role: "Member", avatar: "S", access: "limited", birthDate: null });
      await state.setFaceAuthorization(id, createActiveFaceAuthorization());
    }
    const review = createFaceMatchReview({
      qualified: () => true,
      isProfileActive: id => isFaceAuthorizationActive(state.getFamilyMembers().find(member => member.id === id))
    });
    const box = { x: 0, y: 0, width: 1, height: 1 };
    review.recordAnalysis({ documentId: "doc-1", faces: [
      { faceId: "f1", box, match: { status: "candidate", profileId: gone } },
      { faceId: "f2", box, match: { status: "candidate", profileId: kept } }
    ] });
    const vaultCalls = [];
    const vault = { listProfileIds: async () => [], removeProfile: async id => { vaultCalls.push(id); return 0; } };
    const revocation = createFaceRevocation({
      enrollment: { invalidateAuthorization: async () => {} },
      purge: createFacePurge({ vault, review }),
      tasks: createFaceTaskRegistry(),
      listMembers: () => state.getFamilyMembers(),
      isAuthorized: isFaceAuthorizationActive
    });
    let failing = false;
    const unsubscribe = state.onFamilyMemberDeleted(async id => {
      if (failing) throw new Error("listener failure with secret detail");
      await revocation.onMemberDeleted(id);
    });

    await state.deleteFamilyMember(gone);
    const afterDeletion = {
      memberRemoved: !state.getFamilyMembers().some(member => member.id === gone),
      purgedProfiles: review.listProfileIds(),
      vaultCalls: [...vaultCalls]
    };

    // Un échec du listener n'annule pas la suppression du membre.
    failing = true;
    await state.deleteFamilyMember(kept);
    const afterFailure = {
      memberRemoved: !state.getFamilyMembers().some(member => member.id === kept),
      associationsStillStored: review.listProfileIds()
    };
    unsubscribe();
    failing = false;
    const cleanup = await revocation.cleanup();
    return { gone, kept, afterDeletion, afterFailure, cleanup, remaining: review.listProfileIds() };
  }, stateUrl);

  expect(result.afterDeletion).toEqual({ memberRemoved: true, purgedProfiles: [result.kept], vaultCalls: [result.gone] });
  expect(result.afterFailure).toEqual({ memberRemoved: true, associationsStillStored: [result.kept] });
  expect(result.cleanup.associations).toBe(1);
  expect(result.remaining).toEqual([]);
});
