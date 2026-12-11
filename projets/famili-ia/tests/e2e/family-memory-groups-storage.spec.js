import { expect, test } from "@playwright/test";
import { stateModuleUrl } from "../helpers/app-state.js";

test("la migration IndexedDB v5 conserve les données et les groupes survivent au redémarrage", async ({ page }) => {
  await page.addInitScript(key => localStorage.setItem(key, "true"), "famili-ia-source-choice-complete");
  // Page vide : l'application n'ouvre pas la base pendant que le schéma v5 est préparé.
  await page.route("**/", route => route.fulfill({ contentType: "text/html", body: "<!doctype html><title>seed</title>" }));
  await page.goto("/");
  await page.evaluate(() => new Promise((resolve, reject) => {
    const request = indexedDB.open("FamiliIADatabase", 5);
    request.onupgradeneeded = () => {
      const db = request.result;
      for (const name of ["users", "family", "equipment", "documents", "visual_embeddings", "alerts", "source_sync"]) {
        db.createObjectStore(name, { keyPath: "id" });
      }
      for (const name of ["logs", "access_logs"]) db.createObjectStore(name, { keyPath: "id", autoIncrement: true });
    };
    request.onsuccess = () => {
      const db = request.result;
      const transaction = db.transaction("family", "readwrite");
      transaction.objectStore("family").put({ id: "u-legacy-b01", name: "Legacy synthetic", role: "Member", avatar: "L", access: "limited", birthDate: null });
      transaction.oncomplete = () => { db.close(); resolve(); };
      transaction.onerror = () => reject(transaction.error);
    };
    request.onerror = () => reject(request.error);
  }));
  await page.unroute("**/");

  await page.goto("/");
  const stateUrl = await stateModuleUrl(page);
  const first = await page.evaluate(async url => {
    const state = await import(url);
    await state.initState();
    const group = await state.addMemoryGroup({ label: "Groupe synthétique", memberIds: ["u-legacy-b01"] });
    const rejected = await state.addMemoryGroup({ label: "Fantôme", memberIds: ["absent"] }).then(() => false, () => true);
    const databases = await indexedDB.databases();
    return {
      groupId: group.id,
      rejected,
      legacyKept: state.getFamilyMembers().some(member => member.id === "u-legacy-b01"),
      version: databases.find(entry => entry.name === "FamiliIADatabase").version
    };
  }, stateUrl);
  expect(first.rejected).toBe(true);
  expect(first.legacyKept).toBe(true);
  expect(first.version).toBe(6);

  await page.reload();
  const restarted = await page.evaluate(async url => {
    const state = await import(url);
    await state.initState();
    const before = state.getMemoryGroups().map(group => ({ ...group }));
    await state.deleteFamilyMember("u-legacy-b01");
    const after = state.getMemoryGroups().map(group => ({ ...group }));
    const exported = Object.keys(state.getFullState()).includes("memoryGroups");
    await state.deleteMemoryGroup(before[0].id);
    return { before, after, exported, remaining: state.getMemoryGroups().length };
  }, await stateModuleUrl(page));

  expect(restarted.before).toEqual([{ id: first.groupId, label: "Groupe synthétique", memberIds: ["u-legacy-b01"] }]);
  expect(restarted.after).toEqual([{ id: first.groupId, label: "Groupe synthétique", memberIds: [] }]);
  expect(restarted.exported).toBe(true);
  expect(restarted.remaining).toBe(0);
});
