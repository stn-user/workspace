import assert from "node:assert/strict";
import test from "node:test";
import { createContentProvenance } from "../content-index.js";
import { createDocumentIndexRecord } from "../document-index.js";
import { IndexSession } from "../index-session.js";
import { migrateDocumentIndexes, rollbackDocumentIndexes } from "../document-index-migration.js";
import { findDocumentDuplicateCandidates } from "../document-deduplication.js";
import { createPhotoFactSet } from "../photo-facts.js";

test("fiche locale durable : identité, couverture vérifiée et échéance sourcée", async () => {
  const document = {
    id: "local-1",
    name: "facture.pdf",
    type: "facture",
    isLocal: true,
    content: "Échéance : 2027-03-04",
    expiryDate: "2027-03-04",
    expiryDateEvidence: "Échéance : 2027-03-04"
  };
  document.contentProvenance = await createContentProvenance(
    document,
    [document.content],
    "local-pdf"
  );

  const record = await createDocumentIndexRecord(document);
  assert.equal(record.schema, "1.2.0");
  assert.equal(record.sourceId, "local");
  assert.equal(record.itemId, "local-1");
  assert.equal(record.type, "document");
  assert.equal(record.coverage, "partial");
  assert.deepEqual(record.dates.echeance, {
    value: "2027-03-04",
    source: "extracted",
    estimated: false,
    proof: { excerpt: "Échéance : 2027-03-04", location: "ligne 1" }
  });
});

test("annotations de vision du modèle restent des estimations et sont recherchables sans preuve", async () => {
  const photo = {
    id: "synthetic-orange",
    name: "Orange synthétique.svg",
    type: "image",
    isLocal: true,
    photoModelAnnotations: {
      caption: "Une orange posée sur une table.",
      keywords: ["orange", "fruit"]
    }
  };
  photo.indexRecord = await createDocumentIndexRecord(photo);
  assert.deepEqual(photo.indexRecord.fields, [
    { name: "caption", value: "Une orange posée sur une table.", source: "auto-estimate", estimated: true, proof: null },
    { name: "keyword", value: "orange", source: "auto-estimate", estimated: true, proof: null },
    { name: "keyword", value: "fruit", source: "auto-estimate", estimated: true, proof: null }
  ]);
  const index = new IndexSession();
  index.syncDocuments([photo]);
  assert.equal(index.search("orange fruit")[0]?.itemId, photo.id);
  assert.equal(index.getAllRecords()[0].fields.some(field => field.proof), false);
});

test("date d'échéance confirmée manuellement prévaut sur l'extraction et reste attribuée à l'utilisateur", async () => {
  const document = {
    id: "confirmed-deadline",
    name: "garantie.txt",
    type: "garantie",
    isLocal: true,
    content: "Fin de garantie : 05/01/2027",
    expiryDate: "2027-01-08",
    expiryDateEvidence: "Échéance corrigée manuellement : 08/01/2027",
    expiryDateSource: "user"
  };
  document.contentProvenance = await createContentProvenance(
    document, [document.content], "local-text"
  );
  const record = await createDocumentIndexRecord(document);
  assert.deepEqual(record.dates.echeance, {
    value: "2027-01-08",
    source: "user-input",
    estimated: false,
    proof: { excerpt: "Échéance corrigée manuellement : 08/01/2027", location: null }
  });
});

test("fiche conserve emplacement local et date fournisseur sans les confondre avec une extraction", async () => {
  const record = await createDocumentIndexRecord({
    id: "drive-metadata",
    name: "contrat.txt",
    isLocal: true,
    driveSource: true,
    sourceDir: "Dossier/Contrats",
    modificationDate: "2026-10-09T12:00:00.000Z",
    content: ""
  });
  assert.deepEqual(record.location, {
    value: "Dossier/Contrats",
    source: "provider",
    estimated: false,
    proof: null
  });
  assert.deepEqual(record.dates.modification, {
    value: "2026-10-09T12:00:00.000Z",
    source: "provider",
    estimated: false,
    proof: null
  });
  assert.equal(record.coverage, "metadata");
});

test("fiche durable rattache l'empreinte déjà enregistrée au bon compte", async () => {
  const record = await createDocumentIndexRecord({
    id: "onedrive-item",
    name: "contrat.pdf",
    isLocal: true,
    oneDriveSource: true,
    oneDriveAccountFingerprint: "A".repeat(64),
    content: ""
  });
  assert.equal(record.sourceId, "onedrive");
  assert.equal(record.accountRef, "a".repeat(64));
});

test("faits du parseur : classification estimée, émetteur, montant et échéance prouvés", async () => {
  const document = {
    id: "invoice-1",
    name: "facture.txt",
    isLocal: true,
    content: "Facture EDF\nTotal TTC : 123,45 EUR\nÀ payer avant : 04/03/2027"
  };
  document.contentProvenance = await createContentProvenance(
    document,
    [document.content],
    "local-text"
  );

  const record = await createDocumentIndexRecord(document);
  const fields = Object.fromEntries(record.fields.map(field => [field.name, field]));
  assert.equal(record.coverage, "partial");
  assert.equal(fields.classification.value, "facture");
  assert.equal(fields.classification.source, "auto-estimate");
  assert.equal(fields.classification.estimated, true);
  assert.equal(fields.provider.value, "EDF");
  assert.equal(fields.provider.source, "extracted");
  assert.equal(fields.amount.value, "123.45 EUR");
  assert.equal(fields.amount.source, "extracted");
  for (const field of Object.values(fields)) {
    assert.ok(document.content.includes(field.proof.excerpt));
    assert.match(field.proof.location, /^ligne \d+$/);
  }
  assert.equal(record.dates.echeance.value, "2027-03-04");
  assert.equal(record.dates.echeance.proof.excerpt, "À payer avant : 04/03/2027");
});

test("contenu sans provenance vérifiée ne produit aucun fait d'extraction", async () => {
  const document = {
    id: "unverified",
    name: "facture.txt",
    isLocal: true,
    content: "Facture EDF\nTotal TTC : 123,45 EUR\nÉchéance : 04/03/2027",
    expiryDate: "2027-03-04",
    expiryDateEvidence: "Échéance : 04/03/2027"
  };
  const record = await createDocumentIndexRecord(document);
  assert.equal(record.coverage, "metadata");
  assert.deepEqual(record.fields, []);
  assert.deepEqual(record.dates, {});
});

test("fiche photo : conserve les annotations volontaires et la date locale", async () => {
  const document = {
    id: "photo-1",
    name: "photo.jpg",
    type: "image",
    isLocal: true,
    photoMetadata: {
      captureDate: {
        raw: "2024:07:14 10:30:00",
        localDateTime: "2024-07-14T10:30:00",
        source: { kind: "exif", field: "DateTimeOriginal" }
      }
    },
    photoAnnotations: {
      captureDateOverride: { localDateTime: "2024-07-15T11:00:00", offsetMinutes: null, source: "user" },
      personIds: ["member-1"],
      eventTags: ["Vacances"],
      placeLabel: "Paris"
    }
  };

  const record = await createDocumentIndexRecord(document);
  assert.equal(record.type, "photo");
  assert.equal(record.dates.priseDeVue.value, "2024-07-15");
  assert.equal(record.dates.priseDeVue.source, "user-input");
  assert.deepEqual(record.fields.map(({ name, value, source }) => ({ name, value, source })), [
    { name: "personIds", value: "member-1", source: "user-input" },
    { name: "eventTag", value: "Vacances", source: "user-input" },
    { name: "place", value: "Paris", source: "user-input" }
  ]);
});

test("fiche photo : utilise les faits persistés et s'abstient sur une date contradictoire", async () => {
  const exifFact = {
    id: "capture-exif",
    kind: "captureDate",
    value: { raw: "2024:07:14 10:30:00", localDateTime: "2024-07-14T10:30:00", offsetMinutes: null },
    status: "extracted",
    provenance: { kind: "exif", field: "DateTimeOriginal" },
    evidence: { kind: "metadata-field", field: "DateTimeOriginal", excerpt: "2024:07:14 10:30:00" },
    analyzedAt: null,
    review: null,
    dependsOnFactIds: []
  };
  const providerFact = {
    ...exifFact,
    id: "capture-provider",
    value: { raw: null, localDateTime: "2024-07-15T11:00:00", offsetMinutes: null },
    provenance: {
      kind: "provider", field: "takenDateTime", providerId: "onedrive", itemId: "stable-photo-id"
    },
    evidence: { kind: "metadata-field", field: "takenDateTime", excerpt: null }
  };
  const conflictedPhoto = {
    id: "photo-facts-conflict",
    name: "photo.jpg",
    type: "Image",
    isLocal: true,
    photoMetadata: {
      captureDate: {
        localDateTime: "2024-07-14T10:30:00",
        source: { kind: "exif", field: "DateTimeOriginal" }
      }
    },
    photoFacts: createPhotoFactSet("photo-facts-conflict", { facts: [exifFact, providerFact] })
  };

  const record = await createDocumentIndexRecord(conflictedPhoto);

  assert.equal(record.dates.priseDeVue, undefined);
});

test("fiche photo : indexe une paire GPS unique et s'abstient sur des coordonnées contradictoires", async () => {
  const coordinateFact = (id, latitude, longitude, provenance) => ({
    id,
    kind: "location",
    value: { latitude, longitude, altitudeMeters: null, accuracyMeters: null },
    status: "extracted",
    provenance,
    evidence: { kind: "metadata-field", field: provenance.field, excerpt: null },
    analyzedAt: null,
    review: null,
    dependsOnFactIds: []
  });
  const document = {
    id: "photo-gps-index",
    name: "photo.jpg",
    type: "Image",
    isLocal: true,
    photoFacts: createPhotoFactSet("photo-gps-index", {
      facts: [coordinateFact("gps-exif", 48.8566, 2.3522, { kind: "exif", field: "GPS" })]
    })
  };
  const record = await createDocumentIndexRecord(document);
  assert.deepEqual(record.fields.find(field => field.name === "coordinates"), {
    name: "coordinates",
    value: "48.8566, 2.3522",
    source: "extracted",
    estimated: false,
    proof: null
  });
  const previous = structuredClone(record);
  previous.fields[0].source = "user-input";
  const withoutLocation = {
    ...document,
    photoFacts: createPhotoFactSet(document.id),
    indexRecord: previous
  };
  const clearedRecord = await createDocumentIndexRecord(withoutLocation);
  assert.equal(clearedRecord.fields.some(field => field.name === "coordinates"), false);

  const conflicting = {
    ...document,
    photoFacts: createPhotoFactSet(document.id, {
      facts: [
        coordinateFact("gps-exif", 48.8566, 2.3522, { kind: "exif", field: "GPS" }),
        coordinateFact("gps-provider", 48.86, 2.35, {
          kind: "provider", field: "location", providerId: "onedrive", itemId: "photo-copy"
        })
      ]
    })
  };
  const conflictedRecord = await createDocumentIndexRecord(conflicting);
  assert.equal(conflictedRecord.fields.some(field => field.name === "coordinates"), false);
});

test("migration idempotente et reprenable après échec sans remplacer le contenu", async () => {
  const documents = [
    { id: "a", name: "a.txt", isLocal: true, content: "contenu A" },
    { id: "b", name: "b.txt", isLocal: true, content: "contenu B" }
  ];
  const stored = new Map();
  await assert.rejects(migrateDocumentIndexes(documents, async document => {
    if (document.id === "b") throw new Error("écriture interrompue");
    stored.set(document.id, structuredClone(document));
  }), /écriture interrompue/);

  const resumedInput = documents.map(document => stored.get(document.id) ?? document);
  const migrated = await migrateDocumentIndexes(resumedInput, async document => {
    stored.set(document.id, structuredClone(document));
  });
  assert.equal(migrated.length, 2);
  assert.equal(stored.get("a").content, "contenu A");
  assert.equal(stored.get("b").content, "contenu B");
  assert.deepEqual(
    await migrateDocumentIndexes(migrated, async () => assert.fail("La migration répétée ne doit rien écrire")),
    migrated
  );
});

test("migration refuse de réécrire une enveloppe chiffrée non déchiffrée", async () => {
  const ciphertext = {
    id: "encrypted",
    iv: new Uint8Array([1, 2]),
    data: new Uint8Array([3, 4])
  };
  await assert.rejects(
    migrateDocumentIndexes([ciphertext], async () => assert.fail("Aucune réécriture attendue")),
    /données chiffrées illisibles/
  );
});

test("mise à niveau de fiche 1.0 vers 1.2 sans attribuer un compte historique", async () => {
  const legacyDocument = {
    id: "legacy-index",
    name: "ancien.pdf",
    isLocal: true,
    content: "Contenu original",
    customData: { kept: true },
    indexRecord: {
      schema: "1.0.0",
      sourceId: "local",
      itemId: "legacy-index",
      type: "document",
      name: { value: "ancien.pdf", source: "provider", estimated: false, proof: null },
      dates: {},
      coverage: "metadata",
      lastCheck: null,
      fields: []
    }
  };
  const writes = [];
  const upgraded = await migrateDocumentIndexes([legacyDocument], async document => writes.push(document));
  assert.equal(upgraded[0].indexRecord.schema, "1.2.0");
  assert.equal(upgraded[0].indexRecord.location, null);
  assert.equal(upgraded[0].indexRecord.accountRef, null);
  assert.equal(writes.length, 1);

  const rolledBack = await rollbackDocumentIndexes(upgraded, async document => writes.push(document));
  assert.equal(Object.hasOwn(rolledBack[0], "indexRecord"), false);
  assert.equal(rolledBack[0].content, "Contenu original");
  assert.deepEqual(rolledBack[0].customData, { kept: true });
  assert.equal(writes.length, 2);
  assert.equal((await rollbackDocumentIndexes(rolledBack, async () => assert.fail("Aucune réécriture attendue")))[0], rolledBack[0]);
});

test("migration 1.1 reprend uniquement l'empreinte OneDrive déjà conservée", async () => {
  const accountRef = "a".repeat(64);
  const document = {
    id: "onedrive-item",
    name: "contrat.pdf",
    isLocal: true,
    oneDriveSource: true,
    oneDriveAccountFingerprint: accountRef,
    indexRecord: {
      schema: "1.1.0", sourceId: "onedrive", itemId: "onedrive-item",
      type: "document", name: { value: "contrat.pdf", source: "provider", estimated: false, proof: null },
      location: null, dates: {}, coverage: "metadata", lastCheck: null, fields: []
    }
  };
  const [migrated] = await migrateDocumentIndexes([document], async () => {});
  assert.equal(migrated.indexRecord.accountRef, accountRef);

  const unattributed = { ...document, oneDriveAccountFingerprint: undefined };
  delete unattributed.oneDriveAccountFingerprint;
  const [legacy] = await migrateDocumentIndexes([unattributed], async () => {});
  assert.equal(legacy.indexRecord.accountRef, null);
});

test("réindexation préserve les corrections utilisateur et rejette une identité incohérente", async () => {
  const document = { id: "one", name: "source.txt", isLocal: true, content: "" };
  const previous = await createDocumentIndexRecord(document);
  previous.name = { value: "Nom corrigé", source: "user-input", estimated: false, proof: null };
  previous.fields.push({
    name: "classification",
    value: "contrat",
    source: "user-input",
    estimated: false,
    proof: null
  });

  const refreshed = await createDocumentIndexRecord({ ...document, name: "nouveau.txt" }, { previous });
  assert.equal(refreshed.name.value, "Nom corrigé");
  assert.equal(refreshed.fields[0].value, "contrat");
  await assert.rejects(
    createDocumentIndexRecord(document, { previous: { ...previous, itemId: "other" } }),
    /identité/
  );
});

test("détecte les empreintes exactes et propose les noms incertains sans fusion", () => {
  const documents = [
    { sourceId: "local", id: "a", name: "Facture-énergie.pdf", sourceContentHash: `sha256:${"a".repeat(64)}` },
    { sourceId: "drive", id: "b", name: "facture energie.txt", sourceContentHash: `sha256:${"a".repeat(64)}` },
    { sourceId: "onedrive", id: "c", name: "FACTURE énergie.docx" },
    { sourceId: "onedrive", id: "d", name: "facture different.pdf", sourceContentHash: `sha256:${"b".repeat(64)}` }
  ];
  const result = findDocumentDuplicateCandidates(documents);
  assert.deepEqual(result.exactDuplicates.map(({ first, second, match }) => [
    first.sourceId, first.itemId, second.sourceId, second.itemId, match
  ]), [["drive", "b", "local", "a", "content-hash"]]);
  assert.deepEqual(result.possibleDuplicates.map(({ first, second, match }) => [
    first.sourceId, first.itemId, second.sourceId, second.itemId, match
  ]), [
    ["drive", "b", "onedrive", "c", "same-normalized-name"],
    ["local", "a", "onedrive", "c", "same-normalized-name"]
  ]);
  assert.equal(documents.length, 4);
});

test("refuse les identités invalides et ne confond pas une empreinte connue différente", () => {
  assert.throws(() => findDocumentDuplicateCandidates([{ sourceId: "local", id: "" }]), TypeError);
  assert.throws(() => findDocumentDuplicateCandidates([
    { sourceId: "local", id: "x", name: "a.txt" },
    { sourceId: "local", id: "x", name: "b.txt" }
  ]), /Identités dupliquées/);
  const result = findDocumentDuplicateCandidates([
    { sourceId: "local", id: "a", name: "contrat.pdf", sourceContentHash: `sha256:${"a".repeat(64)}` },
    { sourceId: "drive", id: "b", name: "contrat.docx", sourceContentHash: `sha256:${"b".repeat(64)}` }
  ]);
  assert.deepEqual(result, { exactDuplicates: [], possibleDuplicates: [] });
});
