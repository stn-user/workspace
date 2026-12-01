import { Capacitor } from "@capacitor/core";
import { Ocr } from "@jcesarmobile/capacitor-ocr";

const pdfjs = typeof window === "undefined"
  ? await import("pdfjs-dist/legacy/build/pdf.mjs")
  : await import("pdfjs-dist");

const maxPdfPages = 20;
const renderScale = 1.5;
let browserOcrWorkerPromise;

if (typeof window !== "undefined") {
  import("pdfjs-dist/build/pdf.worker.min.mjs?url").then((mod) => {
    pdfjs.GlobalWorkerOptions.workerSrc = mod.default;
  }).catch(() => {});
}

function getEmbeddedPageText(items) {
  return items
    .filter((item) => "str" in item)
    .map((item) => `${item.str}${item.hasEOL ? "\n" : " "}`)
    .join("")
    .trim();
}

async function recognizePage(page) {
  const isNative = Capacitor.isNativePlatform();
  if (!isNative && (typeof window === "undefined" || typeof document === "undefined")) {
    throw new Error("L’OCR PDF local nécessite un navigateur ou l’application mobile.");
  }

  const viewport = page.getViewport({ scale: renderScale });
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  const canvasContext = canvas.getContext("2d");
  if (!canvasContext) throw new Error("Impossible de préparer une page PDF pour l’OCR.");

  try {
    await page.render({ canvas, canvasContext, viewport }).promise;
    if (isNative) {
      const { results } = await Ocr.process({ image: canvas.toDataURL("image/jpeg", 0.85) });
      return results.map(({ text }) => text.trim()).filter(Boolean).join("\n");
    }

    if (!browserOcrWorkerPromise) {
      browserOcrWorkerPromise = import("tesseract.js").then(({ createWorker }) => createWorker("fra", undefined, {
        workerPath: new URL(`${import.meta.env.BASE_URL}ocr/worker.min.js`, window.location.href).href,
        corePath: new URL(`${import.meta.env.BASE_URL}ocr/core/`, window.location.href).href,
        langPath: new URL(`${import.meta.env.BASE_URL}ocr/lang/`, window.location.href).href,
        gzip: false,
        workerBlobURL: false,
        logging: false
      }));
    }

    let worker;
    try {
      worker = await browserOcrWorkerPromise;
    } catch (error) {
      browserOcrWorkerPromise = undefined;
      throw new Error("Impossible d’initialiser l’OCR PDF local. Vérifiez les ressources OCR fournies avec l’application.", { cause: error });
    }
    const { data } = await worker.recognize(canvas);
    return data.text.trim();
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

export async function readPdfFileWithSegments(file, { ocrPage = recognizePage } = {}) {
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  let pdf;
  const segments = [];

  try {
    pdf = await loadingTask.promise;
    if (pdf.numPages > maxPdfPages) {
      throw new Error(`Ce PDF contient ${pdf.numPages} pages. La limite actuelle de la démonstration est de ${maxPdfPages} pages.`);
    }

    const pageContents = [];
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const textContent = await page.getTextContent();
      const embeddedText = getEmbeddedPageText(textContent.items);

      const pageText = (embeddedText || await ocrPage(page)).trim();
      if (!pageText) {
        pageContents.push(`Page ${pageNumber}\n[Aucun texte extractible détecté sur cette page.]`);
        continue;
      }
      segments.push(pageText);
      pageContents.push(`Page ${pageNumber}\n${pageText}`);
    }
    if (!segments.length) {
      throw new Error("Aucun texte exploitable n’a été extrait de ce PDF.");
    }
    return { content: pageContents.join("\n\n"), segments };
  } finally {
    await loadingTask.destroy();
  }
}

export async function readPdfFile(file) {
  const { content } = await readPdfFileWithSegments(file);
  return content;
}
