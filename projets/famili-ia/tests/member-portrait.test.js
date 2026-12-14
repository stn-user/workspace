import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import {
  getMemberPortraitDataUrl,
  normalizeOptionalMemberPortrait,
  prepareMemberPortrait,
  validateMemberPortrait
} from "../member-portrait.js";
import { resolveMemberMerge } from "../family-member-merge.js";
import { selectFaceCandidateProfileIds } from "../face-profile-references.js";

const portrait = {
  schemaVersion: 1, mimeType: "image/jpeg", width: 2, height: 2, byteLength: 4,
  dataUrl: "data:image/jpeg;base64,/9j/2Q=="
};

test("refuse les portraits dont le format, la taille ou le contenu sont incohérents", () => {
  for (const fields of [
    { schemaVersion: 2 }, { mimeType: "image/svg+xml" },
    { width: 321 }, { height: 0 }, { width: 1.5 },
    { byteLength: 48 * 1024 + 1 }, { byteLength: 5 },
    { dataUrl: "https://example.invalid/portrait.jpg" },
    { dataUrl: "data:image/jpeg;base64,YWJjZA==" },
    { dataUrl: "data:image/jpeg;base64,A" }
  ]) assert.throws(() => validateMemberPortrait({ ...portrait, ...fields }));
  assert.throws(() => validateMemberPortrait(null));
});

test("ne conserve ni nom de fichier, ni métadonnées, ni donnée faciale dans un portrait", () => {
  assert.deepEqual(
    validateMemberPortrait({ ...portrait, fileName: "fictif.jpg", exif: { date: "2001" }, template: [1, 2] }),
    portrait
  );
});

test("l'absence de portrait est valide et un portrait illisible retombe sur l'initiale", () => {
  assert.equal(normalizeOptionalMemberPortrait(undefined), null);
  assert.equal(normalizeOptionalMemberPortrait(null), null);
  assert.equal(getMemberPortraitDataUrl({ name: "Nora" }), null);
  assert.equal(getMemberPortraitDataUrl({ portrait: { ...portrait, byteLength: 99 } }), null);
  assert.equal(getMemberPortraitDataUrl({ portrait }), portrait.dataUrl);
});

test("refuse les formats non pris en charge et les fichiers vides ou trop grands avant décodage", async () => {
  await assert.rejects(prepareMemberPortrait({ type: "image/svg+xml", size: 20 }), /JPEG, PNG ou WebP/);
  await assert.rejects(prepareMemberPortrait({ type: "image/jpeg", size: 0 }), /non vide/);
  await assert.rejects(prepareMemberPortrait({ type: "image/png", size: 10 * 1024 * 1024 + 1 }), /10 Mio/);
});

test("la fusion conserve le portrait de la cible et ne reprend celui de la source qu'en son absence", () => {
  const other = { ...portrait, dataUrl: "data:image/jpeg;base64,/9j/2Q==" };
  const source = { id: "a", name: "Camille", portrait: other };
  const target = { id: "b", name: "Camille", portrait };
  assert.equal(resolveMemberMerge(source, target).portrait, portrait);
  assert.equal(resolveMemberMerge(source, { id: "b", name: "Camille" }).portrait, other);
  assert.equal("portrait" in resolveMemberMerge({ id: "a", name: "Camille" }, { id: "b", name: "Camille" }), false);
  assert.equal("portrait" in resolveMemberMerge(source, { id: "b", name: "Camille", portrait: { schemaVersion: 9 } }), true);
});

test("un portrait n'autorise ni ne désigne aucun profil pour la reconnaissance faciale", () => {
  const withPortrait = { id: "a", name: "Nora", portrait };
  const authorized = { id: "b", name: "Lucie", faceAuthorization: { status: "active", noticeVersion: "2026-12-04.1", timestamp: "2026-01-01T00:00:00.000Z" } };
  assert.deepEqual(selectFaceCandidateProfileIds([withPortrait, authorized]), ["b"]);
});

test("aucun module de reconnaissance faciale ne lit le portrait d'un membre", () => {
  const root = new URL("../", import.meta.url);
  const faceModules = readdirSync(root).filter(name => /^face-.*\.js$/.test(name));
  assert.ok(faceModules.length > 10);
  for (const name of faceModules) {
    assert.doesNotMatch(readFileSync(new URL(name, root), "utf8"), /\bportrait\b/i, name);
  }
});
