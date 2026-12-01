# Ressources OCR embarquées

- Tesseract.js 6.0.1 worker — Apache-2.0. Licence : `licenses/tesseract.js-LICENSE.md`.
- Tesseract.js-core 6.1.2, variantes LSTM et SIMD-LSTM — Apache-2.0. Licence : `licenses/tesseract.js-core-LICENSE`.
- Modèle français `fra.traineddata` de `tesseract-ocr/tessdata_best`, révision `e12c65a915945e4c28e237a9b52bc4a8f39a0cec` — Apache-2.0. Licence : `licenses/tessdata_best-LICENSE`.

Le SHA-256 du modèle est `907743D98915C91A3906DFBF6E48B97598346698FE53AAA797E1A064FFCAC913`.
Les ressources sont servies par l’application ; le worker, le cœur WebAssembly et le modèle ne sont pas téléchargés depuis un CDN.
