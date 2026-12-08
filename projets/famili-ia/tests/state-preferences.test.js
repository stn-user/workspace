import test from "node:test";
import assert from "node:assert/strict";
import { removeLegacyDirectoryScanPreferences } from "../state.js";

test("retire les préférences persistées de scan et conserve les autres réglages", () => {
  const user = {
    id: "user-test",
    preferences: {
      enableAutoScan: true,
      scanDirectories: ["ancien-dossier"],
      alertNotifications: { enabled: false }
    }
  };

  const migrated = removeLegacyDirectoryScanPreferences(user);

  assert.notEqual(migrated, user);
  assert.deepEqual(migrated.preferences, { alertNotifications: { enabled: false } });
  assert.equal(user.preferences.enableAutoScan, true);
});

test("ne remplace pas un profil sans ancien réglage de scan", () => {
  const user = { id: "user-test", preferences: { theme: "dark" } };
  assert.equal(removeLegacyDirectoryScanPreferences(user), user);
});
