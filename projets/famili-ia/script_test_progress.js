/**
 * script_test_progress.js
 * Script de test pour déclencher un import local explicite avec des fichiers simulés
 */

import { BackgroundSyncWorker } from "./background-sync.js";

// Fonction pour simuler la mise à jour de la progression (c'est ce que app.js fait)
function mockOnProgress(progressInfo) {
  console.log("Mock UI Progress Update:", progressInfo);
  // On appelle la fonction réelle si elle existe dans le scope global (app.js)
  if (typeof window.updateScanProgressUI === 'function') {
    window.updateScanProgressUI(progressInfo);
  }
}

async function runTest() {
  console.log("Démarrage du test de progression...");

  const mockFiles = Array.from({ length: 5 }, (_, index) =>
    new File([`Contenu fictif ${index + 1}`], `test${index + 1}.txt`, { type: "text/plain" })
  );
  const worker = new BackgroundSyncWorker(mockFiles, mockOnProgress, {
    getDocumentsFn: () => [],
    addDocumentFn: async () => {},
    readFileContentFn: async file => ({
      rawText: await file.text(),
      extractedSegments: [await file.text()],
      context: { type: null, expiryDate: null, expiryDateEvidence: null, provider: null }
    }),
    createContentProvenanceFn: async () => null
  });

  await worker.start();
  console.log("Test terminé.");
}

runTest();
