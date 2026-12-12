import assert from "node:assert/strict";
import test from "node:test";
import {
  AssetProviderError,
  createAssetProviderRegistry,
  createSelectionDescriptors,
  createSessionFileProvider,
  listIndexablePhotos
} from "../family-memory-indexing.js";
import { createConsentedController } from "./helpers/face-indexing-fixtures.js";

const fakeFile = (size = 1000, type = "image/jpeg") => ({ size, type, arrayBuffer: async () => new ArrayBuffer(size) });
const photo = (id, extra = {}) => ({ id, name: `${id}.jpg`, type: "Image", isLocal: true, ...extra });

function setup() {
  const session = createSessionFileProvider();
  return { session, registry: createAssetProviderRegistry([session]) };
}

test("classe les photos sans lire d'octets et signale les motifs d'exclusion", () => {
  const { session, registry } = setup();
  let reads = 0;
  session.register("ok", { ...fakeFile(), arrayBuffer: async () => { reads += 1; } });
  session.register("pdf-like", fakeFile(1000, "application/pdf"));
  session.register("huge", fakeFile(50 * 1024 * 1024));
  const documents = [
    photo("ok"),
    photo("gone"),
    photo("pdf-like"),
    photo("huge"),
    photo("cloud", { isLocal: false, oneDriveSource: true }),
    { id: "doc", name: "facture.pdf", type: "PDF", isLocal: true }
  ];
  const { indexable, nonIndexable } = listIndexablePhotos(documents, registry);
  assert.deepEqual(indexable.map(entry => entry.documentId), ["ok"]);
  assert.deepEqual(nonIndexable.map(({ documentId, reason }) => [documentId, reason]), [
    ["gone", "bytes-unavailable"],
    ["pdf-like", "unsupported-type"],
    ["huge", "invalid-size"],
    ["cloud", "not-local"]
  ]);
  assert.equal(reads, 0);
});

test("normalise image/jpg et refuse de sélectionner une photo non indexable", () => {
  const { session, registry } = setup();
  session.register("a", fakeFile(10, "image/jpg"));
  const documents = [photo("a"), photo("missing")];
  assert.equal(createSelectionDescriptors(["a"], documents, registry)[0].type, "image/jpeg");
  assert.throws(() => createSelectionDescriptors(["a", "missing"], documents, registry),
    error => error instanceof AssetProviderError && error.code === "not-indexable");
});

test("retainOnly et clear libèrent les références ; une lecture ultérieure échoue proprement", async () => {
  const { session, registry } = setup();
  session.register("a", fakeFile());
  session.register("b", fakeFile());
  session.retainOnly(["a"]);
  assert.deepEqual([session.has("a"), session.has("b")], [true, false]);
  session.clear();
  await assert.rejects(registry.read("a"), error => error.code === "unavailable");
});

test("le moteur lit via le fournisseur seulement après l'accord de la tâche", async () => {
  for (const decision of ["refused", "granted"]) {
    const { session, registry } = setup();
    const file = fakeFile();
    const providerReads = [];
    session.register("a", file);
    const provider = {
      id: "spy",
      has: id => session.has(id),
      describe: id => session.describe(id),
      read: async id => { providerReads.push(id); return session.read(id); }
    };
    const spied = createAssetProviderRegistry([provider]);
    const ctx = createConsentedController({ decision });
    const descriptors = createSelectionDescriptors(["a"], [photo("a")], spied);
    ctx.controller.addSelection(descriptors);
    assert.deepEqual(providerReads, []);
    await (decision === "granted"
      ? ctx.controller.start({ taskId: "t1" })
      : assert.rejects(ctx.controller.start({ taskId: "t1" })));
    assert.deepEqual(providerReads, decision === "granted" ? ["a"] : []);
    assert.ok(registry);
  }
});
