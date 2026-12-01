import { Capacitor } from "@capacitor/core";
import { Filesystem } from "@capacitor/filesystem";
import { Ocr } from "@jcesarmobile/capacitor-ocr";
import { parseDocument } from "./document-parser.js";
import { readPdfFileWithSegments } from "./document-reader.js";

// mammoth/xlsx sont chargés à la demande : le bundle principal (et le test
// natif Node) évite ainsi les parser superflus.
const loadMammoth = () => import("mammoth");
const loadXLSX = () => import("xlsx");

/**
 * Reads a DOCX file and extracts text content
 */
async function readDocxFile(fileBlob) {
  const arrayBuffer = await fileBlob.arrayBuffer();
  const mammoth = await loadMammoth();
  const input = typeof window === "undefined"
    ? { buffer: new Uint8Array(arrayBuffer) }
    : { arrayBuffer };
  const result = await mammoth.extractRawText(input);
  return result.value;
}

/**
 * Reads an Excel file (XLSX) and extracts text content
 */
async function readExcelFile(fileBlob) {
  const arrayBuffer = await fileBlob.arrayBuffer();
  const XLSX = await loadXLSX();
  const workbook = XLSX.read(arrayBuffer, { type: 'array' });

  let text = "";
  workbook.SheetNames.forEach(sheetName => {
    const worksheet = workbook.Sheets[sheetName];
    const sheetText = XLSX.utils.sheet_to_csv(worksheet);
    text += `\n--- Feuille : ${sheetName} ---\n${sheetText}`;
  });

  return text.trim();
}

/**
 * Reads a text file (TXT/MD) from blob
 */
async function readTextFile(fileBlob) {
  return await fileBlob.text();
}

/**
 * Get file extension
 */
function getFileExtension(filename) {
  return filename.split('.').pop().toLowerCase();
}

/**
 * Read a file based on its extension
 */
async function readFileContent(fileBlob, filename) {
  const extension = getFileExtension(filename);
  let textContent;
  let extractedSegments = [];

  switch (extension) {
    case 'pdf':
      {
        const pdf = await readPdfFileWithSegments(fileBlob);
        textContent = pdf.content;
        extractedSegments = pdf.segments;
      }
      break;
    case 'docx':
      textContent = await readDocxFile(fileBlob);
      extractedSegments = textContent.trim() ? [textContent] : [];
      break;
    case 'doc':
      textContent = "Fichier Word au format ancien (.doc), non pris en charge. Enregistrez-le au format .docx pour extraire son texte.";
      break;
    case 'xlsx':
    case 'xls':
      textContent = await readExcelFile(fileBlob);
      extractedSegments = textContent.trim() ? [textContent] : [];
      break;
    case 'txt':
    case 'md':
      textContent = await readTextFile(fileBlob);
      extractedSegments = [textContent];
      break;
    case 'jpg':
    case 'jpeg':
    case 'png':
    case 'heic':
    case 'heif':
    case 'webp':
      textContent = await readImageFile(fileBlob);
      if (Capacitor.isNativePlatform() && textContent.trim() &&
          textContent !== "Aucun texte détecté sur cette image.") {
        extractedSegments = [textContent];
      }
      break;
    default:
      throw new Error(`Format de fichier non supporté : .${extension}`);
  }

  // Intégration du parser pour classification intelligente
  const documentContext = parseDocument(textContent, filename);

  // Retourner à la fois le texte brut et le contexte structuré
  return {
    rawText: textContent,
    extractedSegments,
    context: documentContext
  };
}

/**
 * Read an image file and extract text via OCR (canvas-based).
 * Note: On the web (non-native platform), OCR is intentionally limited to encourage
 * using the native mobile app for full scanning/OCR capabilities.
 */
async function readImageFile(fileBlob) {
  if (!Capacitor.isNativePlatform()) {
    // In web demo, OCR is not available without native platform.
    // Return a placeholder indicating the image was selected but OCR not available.
    return `Image ${fileBlob.name} sélectionnée. L'extraction de texte par OCR n'est disponible que sur l'application mobile native.`;
  }

  // Use the existing OCR pipeline adapted for images
  // We'll render the image to a canvas and use the Ocr service
  const img = new Image();
  const url = URL.createObjectURL(fileBlob);

  return new Promise((resolve, reject) => {
    img.onload = async () => {
      try {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(url);
          throw new Error('Impossible de préparer le canvas pour l\'OCR.');
        }

        // Set canvas to image dimensions
        canvas.width = img.width;
        canvas.height = img.height;

        // Draw image onto canvas
        ctx.drawImage(img, 0, 0);

        // Use the OCR service to process the canvas image
        const { results } = await Ocr.process({ image: canvas.toDataURL('image/jpeg', 0.85) });
        const extractedText = results.map(({ text }) => text.trim()).filter(Boolean).join('\n');

        URL.revokeObjectURL(url);
        resolve(extractedText || 'Aucun texte détecté sur cette image.');
      } catch (error) {
        URL.revokeObjectURL(url);
        reject(error);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Impossible de charger l\'image.'));
    };

    img.src = url;
  });
}

/**
 * Scans a directory using the File System Access API (Browser/Desktop).
 */
async function scanDirectoryWeb(dirHandle, path = "") {
  const supportedExtensions = new Set(['txt', 'md', 'pdf', 'docx', 'xlsx', 'xls', 'jpg', 'jpeg', 'png', 'heic', 'heif', 'webp']);
  const files = [];

  for await (const entry of dirHandle.values()) {
    const fullPath = path ? `${path}/${entry.name}` : entry.name;
    if (entry.kind === 'directory') {
      files.push(...(await scanDirectoryWeb(entry, fullPath)));
    } else if (entry.kind === 'file' && supportedExtensions.has(getFileExtension(entry.name))) {
      const file = await entry.getFile();
      files.push({
        name: entry.name,
        extension: getFileExtension(entry.name),
        blob: file,
        path: fullPath,
        content: null
      });
    }
  }
  return files;
}

/**
 * List files in a directory recursively.
 * Uses native Capacitor filesystem on mobile, or prompts for directory on web.
 */
/**
 * List files in a directory recursively.
 * Uses native Capacitor filesystem on mobile, or prompts for directory on web.
 */
async function listLocalFiles(directoryPath = "") {
  try {
    if (!Capacitor.isNativePlatform()) {
      // Use File System Access API to pick a directory
      if ('showDirectoryPicker' in window) {
        try {
          const dirHandle = await window.showDirectoryPicker();
          return await scanDirectoryWeb(dirHandle);
        } catch (err) {
          console.error("User cancelled or API not supported:", err);
          return [];
        }
      }
      return [];
    }

    const { files } = await Filesystem.readdir({
      path: directoryPath,
      directory: Filesystem.Directory.Documents
    });

    const supportedExtensions = new Set(['txt', 'md', 'pdf', 'docx', 'xlsx', 'xls', 'jpg', 'jpeg', 'png', 'heic', 'heif', 'webp']);
    const allFiles = [];

    async function scanDirectory(dirPath) {
      const { files } = await Filesystem.readdir({
        path: dirPath,
        directory: Filesystem.Directory.Documents
      });

      for (const file of files) {
        if (file.name.startsWith('.')) continue; // Skip hidden

        const fullPath = dirPath ? `${dirPath}/${file.name}` : file.name;

        if (file.type === 'directory') {
          await scanDirectory(fullPath);
        } else if (supportedExtensions.has(getFileExtension(file.name))) {
          allFiles.push({ name: file.name, path: fullPath });
        }
      }
    }

    await scanDirectory(directoryPath);

    const batchSize = 5;
    const results = [];
    for (let i = 0; i < allFiles.length; i += batchSize) {
      const batch = allFiles.slice(i, i + batchSize);
      const batchResults = await Promise.all(batch.map(async file => {
        try {
          const { data } = await Filesystem.readFile({
            path: file.path,
            directory: Filesystem.Directory.Documents
          });

          const binaryString = atob(data);
          const bytes = new Uint8Array(binaryString.length);
          for (let j = 0; j < binaryString.length; j++) bytes[j] = binaryString.charCodeAt(j);

          return {
            name: file.name,
            extension: getFileExtension(file.name),
            blob: new Blob([bytes], { type: `application/octet-stream` }),
            path: file.path,
            content: null
          };
        } catch (error) {
          console.warn(`Erreur lors du stockage du fichier ${file.name}:`, error);
          return null;
        }
      }));
      results.push(...batchResults.filter(r => r !== null));
    }
    return results;
  } catch (error) {
    console.error("Error listing local files:", error);
    throw error;
  }
}


/**
 * Request permissions for file system access (Android/iOS)
 */
async function requestPermissions() {
  if (!Capacitor.isNativePlatform()) {
    // On web, permissions are handled by the browser via file input
    return { granted: true };
  }

  try {
    // Utilisation du plugin @capacitor/filesystem pour demander les permissions
    // Note: nécessite une configuration native côté Android (AndroidManifest.xml) et iOS (Info.plist)
    const status = await Filesystem.requestPermissions();
    return { granted: status.publicStorage === 'granted' || status.storage === 'granted' };
  } catch (error) {
    console.error("Error requesting permissions:", error);
    return { granted: false };
  }
}

/**
 * Get accessible directories (Documents, Downloads, Pictures, DCIM)
 */
async function getAccessibleDirectories() {
  if (!Capacitor.isNativePlatform()) {
    return [];
  }

  try {
    // List common directories we want to access for comprehensive scanning
    const directories = ['Documents', 'Download', 'Pictures', 'DCIM', 'Music'];
    const accessible = [];

    for (const dir of directories) {
      try {
        await Filesystem.stat({
          path: dir,
          directory: Filesystem.Directory.Documents
        });
        accessible.push(dir);
      } catch (error) {
        // Directory doesn't exist or not accessible
        console.warn(`Directory ${dir} not accessible:`, error);
      }
    }

    return accessible;
  } catch (error) {
    console.error("Error getting accessible directories:", error);
    return [];
  }
}

export {
  listLocalFiles,
  scanDirectoryWeb,
  readFileContent,
  readImageFile,
  requestPermissions,
  getAccessibleDirectories
};