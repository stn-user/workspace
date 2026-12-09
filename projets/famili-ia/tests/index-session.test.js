import { test } from "node:test";
import assert from "node:assert/strict";
import { IndexSession } from "../index-session.js";
import { createIndexRecord } from "../index-record.js";
import { createContentProvenance } from "../content-index.js";
import { SemanticSearchSession } from "../semantic-search.js";
import { createDocumentIndexRecord } from "../document-index.js";
import { createPhotoFactSet } from "../photo-facts.js";
import { GoogleDriveClient, googleDriveScope, prepareDriveDocumentForIndex } from "../google-drive.js";
import { GoogleDriveSource } from "../google-drive-source.js";

const local = { id: "1", name: "Facture locale.txt", isLocal: true, content: "secret local" };
const drive = { id: "1", name: "Facture Drive.txt", isLocal: true, driveSource: true, content: "secret drive" };

function fakeEmbedding(text) {
  const vector = Array(768).fill(0);
  if (text.startsWith("task: search result | query:")) {
    vector[0] = 1;
  } else if (text.includes("Paris")) {
    vector[0] = 0.8;
    vector[1] = 0.6;
  } else {
    vector[1] = 1;
  }
  return vector;
}

test("recherche approchée : filtres exacts et périmètre de contenu vérifié préservés", () => {
  const session = new IndexSession();
  const document = { id: "1", name: "annexe.txt", isLocal: true, content: "Entretien chaudière" };
  const legacy = { ...document, driveSource: true, name: "ancienne-annexe.txt" };
  session.trustExtractedContent(document, [document.content]);
  session.syncDocuments([document, legacy]);
  const record = createIndexRecord("local", "1", {
    name: { value: document.name, source: "provider" }, type: "document", coverage: "partial",
    dates: { echeance: { value: "2027-01-05", source: "user-input" } },
    fields: [{ name: "place", value: "Lyon", source: "user-input" }]
  });
  session.updateRecord(record);
  const filters = {
    sourceId: "local", type: "document", coverage: "partial", place: "Lyon",
    dateType: "echeance", dateFrom: "2027-01-01", dateTo: "2027-01-31"
  };
  assert.equal(session.search("l'entretien de la chaudierre", filters).length, 1);
  for (const change of [
    { sourceId: "drive" }, { type: "photo" }, { coverage: "metadata" },
    { place: "Lyonn" }, { dateFrom: "2028-01-01", dateTo: "2028-01-31" }
  ]) assert.deepEqual(session.search("chaudierre", { ...filters, ...change }), []);
  assert.deepEqual(session.search("de la", filters), []);
  document.content = "Copie remplacée sans nouvelle provenance.";
  session.syncDocuments([document, legacy]);
  assert.deepEqual(session.search("chaudierre"), []);
});

test("candidats sémantiques séparés : filtres exacts, provenance et cache de session", async () => {
  const embeddedTexts = [];
  const semanticSearch = new SemanticSearchSession({
    createEmbedder: async () => async texts => {
      embeddedTexts.push(...texts);
      return texts.map(fakeEmbedding);
    }
  });
  const session = new IndexSession({ semanticSearch });
  const localDocument = {
    id: "semantic-local",
    name: "Vacances.txt",
    isLocal: true,
    content: "Souvenir près de Paris"
  };
  const driveDocument = {
    id: "semantic-drive",
    name: "Guide technique.txt",
    isLocal: true,
    driveSource: true,
    content: "Documentation de maintenance"
  };
  const photoDocument = {
    id: "semantic-photo",
    name: "Souvenir.jpg",
    type: "Image",
    isLocal: true,
    content: "Souvenir près de Paris",
    indexRecord: createIndexRecord("local", "semantic-photo", {
      type: "photo",
      name: { value: "Souvenir.jpg", source: "provider" },
      coverage: "partial"
    })
  };
  localDocument.contentProvenance = await createContentProvenance(
    localDocument, [localDocument.content], "local-text"
  );
  driveDocument.contentProvenance = await createContentProvenance(
    driveDocument, [driveDocument.content], "drive-text"
  );
  photoDocument.contentProvenance = await createContentProvenance(
    photoDocument, [photoDocument.content], "local-text"
  );
  session.trustExtractedContent(localDocument, [localDocument.content]);
  session.trustExtractedContent(driveDocument, [driveDocument.content]);
  session.trustExtractedContent(photoDocument, [photoDocument.content]);
  session.syncDocuments([localDocument, driveDocument, photoDocument]);

  const filters = { sourceId: "local" };
  const lexicalResults = session.search("séjour", filters);
  const first = await session.searchWithSemanticCandidates("séjour", filters);
  assert.deepEqual(first.lexicalResults, lexicalResults);
  assert.equal(first.semanticStatus, "ready");
  assert.equal(first.semanticCandidates.length, 1);
  assert.equal(first.semanticCandidates[0].itemId, localDocument.id);
  assert.notEqual(first.semanticCandidates[0].itemId, photoDocument.id);
  assert.ok(Math.abs(first.semanticCandidates[0].score - 0.8) < 1e-6);
  assert.deepEqual(first.semanticCandidates[0].provenance, localDocument.contentProvenance);
  assert.equal(Object.hasOwn(first.semanticCandidates[0], "proof"), false);
  assert.equal(embeddedTexts.length, 2);

  await session.searchWithSemanticCandidates("voyage", filters);
  assert.equal(embeddedTexts.length, 3);
});

test("le cache sémantique est invalidé au changement de contenu", async () => {
  const embeddedTexts = [];
  const semanticSearch = new SemanticSearchSession({
    createEmbedder: async () => async texts => {
      embeddedTexts.push(...texts);
      return texts.map(fakeEmbedding);
    }
  });
  const session = new IndexSession({ semanticSearch });
  const document = {
    id: "semantic-revision",
    name: "Note.txt",
    isLocal: true,
    content: "Souvenir près de Paris"
  };
  document.contentProvenance = await createContentProvenance(
    document, [document.content], "local-text"
  );
  session.trustExtractedContent(document, [document.content]);
  session.syncDocuments([document]);
  await session.searchWithSemanticCandidates("voyage");
  assert.equal(embeddedTexts.length, 2);

  const oldRevision = session.getRevision();
  document.content = "Document de maintenance technique";
  document.contentProvenance = await createContentProvenance(
    document, [document.content], "local-text"
  );
  session.trustExtractedContent(document, [document.content]);
  session.syncDocuments([document]);
  assert.ok(session.getRevision() > oldRevision);
  await session.searchWithSemanticCandidates("voyage");
  assert.equal(embeddedTexts.length, 4);
});

test("indisponibilité sémantique explicite sans perdre les résultats lexicaux", async () => {
  const semanticSearch = new SemanticSearchSession({
    createEmbedder: async () => {
      throw new Error("runtime local absent");
    }
  });
  const session = new IndexSession({ semanticSearch });
  const document = { ...local, content: "secret local" };
  document.contentProvenance = await createContentProvenance(
    document, [document.content], "local-text"
  );
  session.trustExtractedContent(document, [document.content]);
  session.syncDocuments([document]);

  const result = await session.searchWithSemanticCandidates("facture");
  assert.deepEqual(result.lexicalResults, session.search("facture"));
  assert.equal(result.semanticStatus, "unavailable");
  assert.deepEqual(result.semanticCandidates, []);
  assert.match(result.semanticError, /calcul sémantique local a échoué/);
});

test("recherche des documents locaux et Drive sans lecture, avec identités distinctes", () => {
  const session = new IndexSession();
  const documents = [local, drive, { id: "demo", name: "Facture démo", driveDemo: true }];
  const original = structuredClone(documents);
  session.syncDocuments(documents);
  const matches = session.search("facture");
  assert.deepEqual(matches.map(({ sourceId, itemId, coverage }) => [sourceId, itemId, coverage]), [
    ["local", "1", "metadata"], ["drive", "1", "metadata"]
  ]);
  assert.deepEqual(session.getRecordsBySource("drive").map(({ name }) => name.value), ["Facture Drive.txt"]);
  assert.deepEqual(session.search("secret"), []);
  assert.deepEqual(documents, original);
  assert.throws(() => session.getRecordsBySource("unknown"), TypeError);
});

test("rapprochement, correction, doublons et suppressions explicites par instantané", () => {
  const session = new IndexSession();
  session.syncDocuments([local, drive]);
  const corrected = createIndexRecord("local", "1", {
    name: { value: "Mon contrat", source: "user-input" }, coverage: "metadata"
  });
  session.updateRecord(corrected);
  corrected.name.value = "mutation extérieure";
  session.syncDocuments([{ ...local, name: "Renommé.txt" }, local, drive]);
  assert.equal(session.search("mon contrat")[0].name, "Mon contrat");
  const records = session.getAllRecords();
  records[0].name.value = "autre mutation";
  assert.equal(session.search("mon contrat").length, 1);
  session.syncDocuments([drive]);
  assert.deepEqual(session.search("facture").map(({ sourceId }) => sourceId), ["drive"]);
  session.syncDocuments([]);
  assert.deepEqual(session.getAllRecords(), []);
  assert.throws(() => session.updateRecord(corrected), /introuvable/);
});

test("validation atomique et refus des fiches invalides", () => {
  const session = new IndexSession();
  session.syncDocuments([local]);
  for (const input of [null, [{} , { isLocal: true, id: "x", name: "" }], [null]]) {
    assert.throws(() => session.syncDocuments(input), TypeError);
    assert.equal(session.search("facture").length, 1);
  }
  assert.throws(() => session.updateRecord({}), TypeError);
  assert.throws(() => session.search("!!!"), TypeError);
});

test("résultats du client Drive simulé réutilisés sans deuxième sélection ni lecture", async (t) => {
  const previousWindow = globalThis.window;
  globalThis.window = { google: { accounts: { oauth2: { hasGrantedAllScopes: () => true } } } };
  t.after(() => {
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
  });
  const client = new GoogleDriveClient({ apiKey: "fake", appId: "fake", clientId: "fake" });
  client.tokenClient = {
    requestAccessToken() { this.callback({ access_token: "fake", scope: googleDriveScope }); }
  };
  let pickerCalls = 0;
  let requests = 0;
  client.openPicker = async () => { pickerCalls++; return [{ id: "1", name: "Facture Drive.txt" }]; };
  client.driveRequest = async url => {
    requests++;
    return url.searchParams.get("alt") === "media"
      ? new Response("Texte privé fictif")
      : Response.json({ id: "1", name: "Facture Drive.txt", mimeType: "text/plain", size: "20" });
  };
  const source = new GoogleDriveSource({ client, sourceId: "drive" });
  const { documents: selected, status } = await source.selectFiles(1);
  assert.equal(status, "selected");
  const session = new IndexSession();
  session.trustExtractedContent(local, [local.content]);
  await prepareDriveDocumentForIndex(selected[0], session);
  session.syncDocuments([local, ...selected]);
  assert.deepEqual(session.search("facture").map(({ sourceId }) => sourceId), ["local", "drive"]);
  session.syncDocuments([local, ...selected]);
  assert.equal(pickerCalls, 1);
  assert.equal(requests, 2);
  assert.equal(session.search("privé")[0].sourceId, "drive");
  const restarted = new IndexSession();
  const stored = JSON.parse(JSON.stringify(selected[0]));
  assert.equal(await restarted.restoreDocumentContent(stored), "verified");
  restarted.syncDocuments([stored]);
  assert.equal(restarted.search("privé")[0].sourceId, "drive");
  assert.equal(pickerCalls, 1);
  assert.equal(requests, 2);
});

test("contenus vérifiés, anciens documents, corrections et suppression", () => {
  const session = new IndexSession();
  const localDoc = { ...local, content: "Impossible de résilier avant décembre" };
  const driveDoc = { ...drive, content: "Impossible de résilier avant janvier" };
  const legacy = { id: "ancien", name: "Ancien", isLocal: true, content: "résilier ancien" };
  session.trustExtractedContent(localDoc, [localDoc.content]);
  session.trustExtractedContent(driveDoc, [driveDoc.content]);
  session.syncDocuments([localDoc, driveDoc, legacy]);
  const matches = session.search("résilier");
  assert.deepEqual(matches.map(item => [item.sourceId, item.coverage]), [["local", "partial"], ["drive", "partial"]]);
  assert.ok(matches[0].reasons[0].proof.excerpt.includes("résilier"));
  const correction = session.getRecordsBySource("local")[0];
  correction.name = { value: "Titre corrigé", source: "user-input", estimated: false, proof: null };
  correction.coverage = "metadata";
  session.updateRecord(correction);
  assert.equal(session.search("résilier", { coverage: "partial" })[0].name, "Titre corrigé");
  session.syncDocuments([localDoc, driveDoc, legacy]);
  assert.equal(session.search("résilier")[0].name, "Titre corrigé");
  localDoc.content = "texte modifié sans provenance";
  session.syncDocuments([localDoc, driveDoc, legacy]);
  assert.deepEqual(session.search("résilier").map(item => item.sourceId), ["drive"]);
  session.syncDocuments([]);
  assert.deepEqual(session.search("résilier"), []);
  assert.throws(() => session.trustExtractedContent(driveDoc, ["extrait inventé"]), TypeError);
});

test("les faits persistés sont restaurés après redémarrage seulement si le contenu reste vérifié", async () => {
  const document = {
    id: "persistent-invoice",
    name: "facture.txt",
    isLocal: true,
    content: "Facture EDF\nTotal TTC : 123,45 EUR"
  };
  document.contentProvenance = await createContentProvenance(
    document, [document.content], "local-text"
  );
  document.indexRecord = await createDocumentIndexRecord(document);

  const restored = JSON.parse(JSON.stringify(document));
  const restarted = new IndexSession();
  assert.equal(await restarted.restoreDocumentContent(restored), "verified");
  restarted.syncDocuments([restored]);
  assert.equal(restarted.search("edf")[0].coverage, "partial");
  assert.ok(restarted.search("edf")[0].reasons.some(reason =>
    reason.location === "field.provider" && reason.proof.excerpt === "Facture EDF"));

  const altered = { ...restored, content: `${restored.content}\nTexte ajouté` };
  const unverified = new IndexSession();
  assert.equal(await unverified.restoreDocumentContent(altered), "invalid");
  unverified.syncDocuments([altered]);
  assert.deepEqual(unverified.search("edf"), []);
  assert.equal(unverified.search("facture")[0].coverage, "metadata");
});

test("les filtres avancés s'appliquent aux résultats de texte comme aux fiches", async () => {
  const photo = {
    id: "filtered-photo",
    name: "Vacances.jpg",
    type: "Image",
    isLocal: true,
    content: "Souvenir de vacances"
  };
  photo.contentProvenance = await createContentProvenance(
    photo, [photo.content], "local-text"
  );
  photo.indexRecord = createIndexRecord("local", photo.id, {
    type: "photo",
    name: { value: photo.name, source: "provider" },
    dates: { priseDeVue: { value: "2024-07-14", source: "provider" } },
    coverage: "partial",
    fields: [
      { name: "personIds", value: "member-1", source: "user-input" },
      { name: "place", value: "Québec", source: "user-input" },
      { name: "eventTag", value: "Vacances", source: "user-input" }
    ]
  });
  const session = new IndexSession();
  await session.restoreDocumentContent(photo);
  session.syncDocuments([photo]);
  assert.equal(session.search("souvenir", { type: "photo", personId: "member-1", place: "Quebec" }).length, 1);
  assert.equal(session.search("", { type: "photo", eventTag: "vacances" }).length, 1);
  assert.equal(session.search("souvenir", { dateType: "priseDeVue", dateFrom: "2024-01-01" }).length, 1);
  assert.deepEqual(session.search("souvenir", { dateType: "echeance" }), []);
});

test("recherche GPS : les coordonnées EXIF restent indexées sans copie textuelle vérifiée", () => {
  const photo = {
    id: "photo-gps-metadata",
    name: "photo.jpg",
    type: "Image",
    isLocal: true,
    indexRecord: createIndexRecord("local", "photo-gps-metadata", {
      type: "photo",
      name: { value: "photo.jpg", source: "provider" },
      coverage: "metadata",
      fields: [{ name: "coordinates", value: "48.8566, 2.3522", source: "extracted" }]
    })
  };
  const session = new IndexSession();

  session.syncDocuments([photo]);

  assert.equal(session.search("", {
    type: "photo",
    coordinates: "48.8566, 2.3522"
  }).length, 1);
});

test("recherche photo : les légendes et mots-clés XMP/IPTC sont recherchables sans copie textuelle", async () => {
  const photo = {
    id: "photo-description-index",
    name: "photo.jpg",
    type: "Image",
    isLocal: true,
    photoFacts: createPhotoFactSet("photo-description-index", {
      facts: [
        {
          id: "caption-xmp",
          kind: "caption",
          value: { text: "Fête familiale" },
          status: "extracted",
          provenance: { kind: "xmp", field: "dc:description" },
          evidence: { kind: "metadata-field", field: "dc:description", excerpt: null },
          analyzedAt: null,
          review: null,
          dependsOnFactIds: []
        },
        {
          id: "keyword-iptc",
          kind: "keyword",
          value: { text: "anniversaire" },
          status: "extracted",
          provenance: { kind: "iptc", field: "Keywords" },
          evidence: { kind: "metadata-field", field: "Keywords", excerpt: null },
          analyzedAt: null,
          review: null,
          dependsOnFactIds: []
        }
      ]
    })
  };
  photo.indexRecord = await createDocumentIndexRecord(photo);
  const session = new IndexSession();

  session.syncDocuments([photo]);

  assert.equal(session.search("anniversaire", { type: "photo" }).length, 1);
  assert.equal(session.search("familiale", { type: "photo" }).length, 1);
});
