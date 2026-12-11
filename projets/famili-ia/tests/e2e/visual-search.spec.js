import { expect, test } from "@playwright/test";

test("la recherche visuelle reste désactivée et sans téléchargement avant le choix explicite", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("famili-ia-source-choice-complete", "true"));
  await page.route("http://127.0.0.1:11434/**", route => route.abort("connectionrefused"));
  const modelRequests = [];
  page.on("request", request => {
    if (new URL(request.url()).hostname === "huggingface.co") modelRequests.push(request.url());
  });

  await page.goto("/#/recherche");
  await expect(page.locator("#app-splash")).toBeHidden({ timeout: 15_000 });
  const search = page.getByRole("searchbox", { name: "Rechercher dans vos sources" });
  await search.fill("chien");
  await search.press("Enter");

  const panel = page.locator("#visual-search-panel");
  await expect(panel).toBeVisible();
  await expect(panel.locator("#visual-search-status")).toContainText("désactivée");
  await expect(panel.locator("#visual-search-qualify")).toBeVisible();
  await expect(panel.locator("#visual-search-download")).toBeHidden();
  expect(await panel.evaluate(element => {
    const exactResults = document.querySelector("#experimental-index-results");
    return Boolean(exactResults.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING);
  })).toBe(true);
  expect(modelRequests).toEqual([]);
});

test("les vecteurs locaux sont réutilisés si le hash ne change pas et retirés avec la photo", async ({ page }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const {
      indexCachedPhotoThumbnails,
      rankCachedPhotoThumbnails,
      removePhotoEmbedding
    } = await import("/visual-embeddings.js");
    const photo = {
      id: "visual-search-lifecycle-test",
      isLocal: true,
      type: "image",
      photoThumbnail: {
        schemaVersion: 1,
        mimeType: "image/jpeg",
        width: 2,
        height: 2,
        byteLength: 4,
        dataUrl: "data:image/jpeg;base64,Zm9vZg=="
      }
    };
    let embeddingCalls = 0;
    const embedImage = async () => {
      embeddingCalls += 1;
      return { vector: embeddingCalls === 1 ? [1, 0] : [0, 1] };
    };
    const first = await indexCachedPhotoThumbnails([photo], { embedImage });
    const unchanged = await indexCachedPhotoThumbnails([photo], {
      embedImage: async () => { throw new Error("Un hash inchangé doit réutiliser son vecteur."); }
    });
    photo.photoThumbnail = { ...photo.photoThumbnail, byteLength: 5, dataUrl: "data:image/jpeg;base64,Zm9vYg==" };
    const changed = await indexCachedPhotoThumbnails([photo], { embedImage });
    const ranked = await rankCachedPhotoThumbnails([1, 0], [photo]);
    const removed = await removePhotoEmbedding(photo);
    const afterRemoval = await rankCachedPhotoThumbnails([1, 0], [photo]);
    return {
      first,
      unchanged,
      changed,
      embeddingCalls,
      similarity: ranked[0]?.similarity,
      removed,
      remaining: afterRemoval.length
    };
  });

  expect(result.first.indexed).toBe(1);
  expect(result.unchanged.processed).toBe(1);
  expect(result.unchanged.indexed).toBe(0);
  expect(result.changed.indexed).toBe(1);
  expect(result.embeddingCalls).toBe(2);
  expect(result.similarity).toBe(0);
  expect(result.removed).toBe(true);
  expect(result.remaining).toBe(0);
});
