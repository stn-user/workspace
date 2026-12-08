import { basename, extname, isAbsolute, relative, resolve, sep } from "node:path";

export const FACE_E4_EXPLORATORY_COUNTS = Object.freeze({
  images: 26,
  faceImages: 19,
  faceInstances: 32,
  noFaceImages: 7,
  enrolledPeople: 4,
  unknownPeople: 0,
  unknownProbeInstances: 0
});

export class FaceE4InputError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "FaceE4InputError";
    this.code = code;
  }
}

function countDelimiters(header) {
  const counts = new Map([[",", 0], [";", 0], ["\t", 0]]);
  let quoted = false;
  for (let index = 0; index < header.length; index += 1) {
    const character = header[index];
    if (character === "\"") {
      if (quoted && header[index + 1] === "\"") {
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (!quoted && counts.has(character)) {
      counts.set(character, counts.get(character) + 1);
    }
  }
  return counts;
}

function detectDelimiter(text) {
  const header = text.split(/\r?\n/, 1)[0] ?? "";
  const counts = countDelimiters(header);
  const ordered = [...counts.entries()].sort((left, right) => right[1] - left[1]);
  if (!ordered[0] || ordered[0][1] === 0 || ordered[0][1] === ordered[1]?.[1]) {
    throw new FaceE4InputError("csv-delimiter", "Le séparateur CSV est absent ou ambigu.");
  }
  return ordered[0][0];
}

export function parseDelimitedText(text, { delimiter } = {}) {
  if (typeof text !== "string") {
    throw new FaceE4InputError("csv-text", "Le contenu CSV doit être du texte.");
  }
  const source = text.replace(/^\uFEFF/, "");
  const separator = delimiter ?? detectDelimiter(source);
  if (![",", ";", "\t"].includes(separator)) {
    throw new FaceE4InputError("csv-delimiter", "Le séparateur CSV n'est pas pris en charge.");
  }

  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  let afterQuote = false;
  const pushField = () => {
    row.push(field);
    field = "";
    afterQuote = false;
  };
  const pushRow = () => {
    pushField();
    if (row.some(value => value.trim() !== "")) rows.push(row);
    row = [];
  };

  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    if (quoted) {
      if (character === "\"" && source[index + 1] === "\"") {
        field += "\"";
        index += 1;
      } else if (character === "\"") {
        quoted = false;
        afterQuote = true;
      } else {
        field += character;
      }
      continue;
    }

    if (afterQuote) {
      if (character === separator) {
        pushField();
      } else if (character === "\n" || character === "\r") {
        if (character === "\r" && source[index + 1] === "\n") index += 1;
        pushRow();
      } else if (!/\s/.test(character)) {
        throw new FaceE4InputError("csv-quote", "Le CSV contient un champ mal cité.");
      }
      continue;
    }

    if (character === "\"" && field.length === 0) {
      quoted = true;
    } else if (character === separator) {
      pushField();
    } else if (character === "\n" || character === "\r") {
      if (character === "\r" && source[index + 1] === "\n") index += 1;
      pushRow();
    } else {
      field += character;
    }
  }
  if (quoted) throw new FaceE4InputError("csv-quote", "Le CSV contient un champ non terminé.");
  if (field !== "" || row.length > 0 || afterQuote) pushRow();
  if (rows.length < 2) throw new FaceE4InputError("csv-rows", "Le CSV doit contenir un en-tête et des lignes.");

  const headers = rows[0].map(value => value.trim());
  if (headers.some(header => !header) || new Set(headers).size !== headers.length) {
    throw new FaceE4InputError("csv-header", "Les en-têtes CSV sont vides ou dupliqués.");
  }
  return rows.slice(1).map((values, index) => {
    if (values.length !== headers.length) {
      throw new FaceE4InputError("csv-row-width", `La ligne CSV ${index + 2} n'a pas le nombre de colonnes attendu.`);
    }
    return Object.fromEntries(headers.map((header, column) => [header, values[column].trim()]));
  });
}

function requireColumns(rows, required, label) {
  if (!rows.length) throw new FaceE4InputError("csv-empty", `${label} ne contient aucune ligne.`);
  for (const column of required) {
    if (!Object.hasOwn(rows[0], column)) {
      throw new FaceE4InputError("csv-column", `Une colonne requise manque dans ${label}.`);
    }
  }
}

function parseCoordinate(value, rowNumber) {
  if (value === "") throw new FaceE4InputError("annotation-box", `Boîte vide à la ligne ${rowNumber}.`);
  const coordinate = Number(value);
  if (!Number.isFinite(coordinate) || coordinate < 0) {
    throw new FaceE4InputError("annotation-box", `Coordonnée invalide à la ligne ${rowNumber}.`);
  }
  return coordinate;
}

function parseImageDimension(value, rowNumber) {
  const dimension = Number(value);
  if (!Number.isInteger(dimension) || dimension <= 0) {
    throw new FaceE4InputError("annotation-dimensions", `Dimension d'image invalide à la ligne ${rowNumber}.`);
  }
  return dimension;
}

function safeImageName(value, rowNumber) {
  const name = value.trim();
  if (!name || name === "." || name === ".." || basename(name) !== name
    || name.includes("/") || name.includes("\\") || isAbsolute(name)) {
    throw new FaceE4InputError("image-name", `Nom d'image invalide à la ligne ${rowNumber}.`);
  }
  const extension = extname(name).toLowerCase();
  if (![".jpg", ".jpeg", ".png"].includes(extension)) {
    throw new FaceE4InputError("image-type", `Type d'image non pris en charge à la ligne ${rowNumber}.`);
  }
  return name;
}

function normalizeAnnotations(rows) {
  requireColumns(rows, [
    "image_name", "image_width", "image_height", "label_name",
    "bbox_x", "bbox_y", "bbox_width", "bbox_height", "person_id"
  ], "l'annotation");
  const images = new Map();
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    const rowNumber = index + 2;
    const imageName = safeImageName(row.image_name, rowNumber);
    const width = parseImageDimension(row.image_width, rowNumber);
    const height = parseImageDimension(row.image_height, rowNumber);
    let image = images.get(imageName);
    if (!image) {
      image = { name: imageName, width, height, faces: [], noFace: false };
      images.set(imageName, image);
    } else if (image.width !== width || image.height !== height) {
      throw new FaceE4InputError("annotation-dimensions", `Dimensions incohérentes à la ligne ${rowNumber}.`);
    }

    if (row.label_name === "NoFace") {
      if ([row.bbox_x, row.bbox_y, row.bbox_width, row.bbox_height, row.person_id]
        .some(value => value !== "")) {
        throw new FaceE4InputError("annotation-noface", `L'annotation NoFace doit être vide à la ligne ${rowNumber}.`);
      }
      if (image.noFace || image.faces.length) {
        throw new FaceE4InputError("annotation-mixed", "Une image ne peut pas mélanger Face et NoFace.");
      }
      image.noFace = true;
      continue;
    }

    if (row.label_name !== "Face" || image.noFace || !row.person_id) {
      throw new FaceE4InputError("annotation-label", `Annotation faciale invalide à la ligne ${rowNumber}.`);
    }
    const box = {
      x: parseCoordinate(row.bbox_x, rowNumber),
      y: parseCoordinate(row.bbox_y, rowNumber),
      width: parseCoordinate(row.bbox_width, rowNumber),
      height: parseCoordinate(row.bbox_height, rowNumber)
    };
    if (box.width <= 0 || box.height <= 0) {
      throw new FaceE4InputError("annotation-box", `Boîte de taille nulle à la ligne ${rowNumber}.`);
    }
    image.faces.push({ personId: row.person_id, box });
  }
  for (const image of images.values()) {
    if (image.noFace && image.faces.length) {
      throw new FaceE4InputError("annotation-mixed", "Une image ne peut pas mélanger Face et NoFace.");
    }
    if (!image.noFace && !image.faces.length) {
      throw new FaceE4InputError("annotation-empty", "Une image doit avoir une annotation Face ou NoFace.");
    }
  }
  return images;
}

function normalizeAuthorizations(rows) {
  requireColumns(rows, [
    "Code_personne", "Code_photo", "Role_demande", "Statut_inclusion"
  ], "le registre d'autorisations");
  const included = new Map();
  const validRoles = new Set(["Reference", "Sonde_connue", "Sonde_inconnue", "Exclue"]);
  const validStatuses = new Set(["Inclus", "A_verifier", "Exclu"]);

  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    const rowNumber = index + 2;
    const role = row.Role_demande;
    const status = row.Statut_inclusion;
    if (!validRoles.has(role) || !validStatuses.has(status)) {
      throw new FaceE4InputError("authorization-values", `Rôle ou statut invalide à la ligne ${rowNumber}.`);
    }
    if (role === "Exclue" || status !== "Inclus") {
      if (role === "Exclue" && status === "Inclus") {
        throw new FaceE4InputError("authorization-conflict", "Une ligne exclue ne peut pas être marquée incluse.");
      }
      continue;
    }
    if (!row.Code_personne || !row.Code_photo) {
      throw new FaceE4InputError("authorization-key", `Clé d'autorisation vide à la ligne ${rowNumber}.`);
    }
    const photoName = safeImageName(row.Code_photo, rowNumber);
    const pair = `${photoName}\u0000${row.Code_personne}`;
    if (included.has(pair)) {
      throw new FaceE4InputError("authorization-duplicate", "Le registre contient une paire incluse dupliquée.");
    }
    const record = { photoName, personId: row.Code_personne, role };
    included.set(pair, record);
  }
  return included;
}

function normalizeGroups(rows) {
  requireColumns(rows, [
    "Code_photo", "Id_groupe_acquisition", "Methode_regroupement"
  ], "la table des groupes d'acquisition");
  const groups = new Map();
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    const rowNumber = index + 2;
    const photoName = safeImageName(row.Code_photo, rowNumber);
    if (!row.Id_groupe_acquisition || !row.Methode_regroupement || groups.has(photoName)) {
      throw new FaceE4InputError("acquisition-group", `Groupe d'acquisition invalide à la ligne ${rowNumber}.`);
    }
    groups.set(photoName, {
      id: row.Id_groupe_acquisition,
      method: row.Methode_regroupement
    });
  }
  return groups;
}

function validateGroupSeparation(images, includedAuthorizations) {
  const references = new Map();
  const probes = new Map();
  for (const image of images.values()) {
    if (image.noFace) continue;
    const groupId = image.group.id;
    for (const face of image.faces) {
      if (face.role === "Reference") {
        const groups = references.get(face.personId) ?? new Set();
        groups.add(groupId);
        references.set(face.personId, groups);
      } else if (face.role === "Sonde_connue") {
        const groups = probes.get(face.personId) ?? new Set();
        groups.add(groupId);
        probes.set(face.personId, groups);
      }
    }
  }
  for (const [personId, referenceGroups] of references) {
    const probeGroups = probes.get(personId) ?? new Set();
    if ([...referenceGroups].some(group => probeGroups.has(group))) {
      throw new FaceE4InputError(
        "acquisition-group-collision",
        "Les groupes d'acquisition des références et sondes connues doivent être disjoints."
      );
    }
  }
  for (const authorization of includedAuthorizations.values()) {
    if (authorization.role === "Reference" && !references.has(authorization.personId)) {
      throw new FaceE4InputError("reference-missing", "Une référence incluse n'a pas d'annotation correspondante.");
    }
  }
}

export function validateFaceE4ExploratoryInput({
  annotationRows,
  authorizationRows,
  groupRows,
  photoNames,
  photoRoot
}) {
  if (!Array.isArray(photoNames)) {
    throw new FaceE4InputError("photo-list", "La liste locale des photos est requise.");
  }
  const images = normalizeAnnotations(annotationRows);
  const includedAuthorizations = normalizeAuthorizations(authorizationRows);
  const groups = normalizeGroups(groupRows);
  if (groups.size !== images.size || [...groups.keys()].some(name => !images.has(name))) {
    throw new FaceE4InputError("acquisition-group-set", "Les groupes doivent couvrir exactement les photos annotées.");
  }

  const actualNames = new Set(photoNames.map(name => safeImageName(name, 0)));
  if (actualNames.size !== photoNames.length || actualNames.size !== images.size
    || [...images.keys()].some(name => !actualNames.has(name))) {
    throw new FaceE4InputError("photo-set", "Le dossier photo et les annotations doivent contenir le même jeu unique.");
  }

  const faceCounts = { faceImages: 0, faceInstances: 0, noFaceImages: 0 };
  const referencePeople = new Set();
  const knownProbePeople = new Set();
  const unknownPeople = new Set();
  const unknownProbeInstances = [];

  for (const image of images.values()) {
    const group = groups.get(image.name);
    if (!group) {
      throw new FaceE4InputError("acquisition-group-missing", "Un groupe d'acquisition manque pour une photo incluse.");
    }
    image.group = group;
    if (image.noFace) {
      faceCounts.noFaceImages += 1;
      continue;
    }
    faceCounts.faceImages += 1;
    faceCounts.faceInstances += image.faces.length;
    for (const face of image.faces) {
      const pair = `${image.name}\u0000${face.personId}`;
      const authorization = includedAuthorizations.get(pair);
      if (!authorization) {
        throw new FaceE4InputError("authorization-mismatch", "Une annotation Face ne correspond pas à une autorisation incluse.");
      }
      face.role = authorization.role;
      face.photoName = image.name;
      if (authorization.role === "Reference") {
        referencePeople.add(face.personId);
        if (image.faces.filter(candidate => candidate.personId === face.personId).length !== 1) {
          throw new FaceE4InputError(
            "reference-face-ambiguous",
            "Une référence doit correspondre à une seule boîte annotée pour la personne."
          );
        }
      } else if (authorization.role === "Sonde_connue") {
        knownProbePeople.add(face.personId);
      } else if (authorization.role === "Sonde_inconnue") {
        unknownPeople.add(face.personId);
        unknownProbeInstances.push(face);
      }
    }
  }

  for (const [pair, authorization] of includedAuthorizations) {
    const image = images.get(authorization.photoName);
    if (!image || image.noFace || !image.faces.some(face => face.personId === authorization.personId)) {
      throw new FaceE4InputError("authorization-unmatched", "Une autorisation incluse n'a pas de visage annoté correspondant.");
    }
  }

  const enrolledPeople = referencePeople;
  if (images.size !== FACE_E4_EXPLORATORY_COUNTS.images
    || faceCounts.faceImages !== FACE_E4_EXPLORATORY_COUNTS.faceImages
    || faceCounts.faceInstances !== FACE_E4_EXPLORATORY_COUNTS.faceInstances
    || faceCounts.noFaceImages !== FACE_E4_EXPLORATORY_COUNTS.noFaceImages
    || enrolledPeople.size !== FACE_E4_EXPLORATORY_COUNTS.enrolledPeople
    || unknownPeople.size !== FACE_E4_EXPLORATORY_COUNTS.unknownPeople
    || unknownProbeInstances.length !== FACE_E4_EXPLORATORY_COUNTS.unknownProbeInstances) {
    throw new FaceE4InputError("dataset-counts", "Le jeu d'entrée ne correspond pas au périmètre exploratoire E.4 figé.");
  }

  if ([...knownProbePeople].some(personId => !enrolledPeople.has(personId))) {
    throw new FaceE4InputError("identity-role", "Chaque sonde connue doit appartenir à un profil avec référence incluse.");
  }
  for (const unknownPerson of unknownPeople) {
    if (enrolledPeople.has(unknownPerson)) {
      throw new FaceE4InputError("identity-role", "Une personne ne peut être à la fois enrôlée et inconnue.");
    }
  }
  for (const image of images.values()) {
    if (image.noFace) continue;
    if (image.faces.some(face => face.role === "Sonde_inconnue")
      && image.faces.some(face => face.role !== "Sonde_inconnue")) {
      throw new FaceE4InputError("identity-role", "Une sonde inconnue ne peut partager une photo avec une personne enrôlée.");
    }
  }

  validateGroupSeparation(images, includedAuthorizations);
  const resolvedRoot = photoRoot ? resolve(photoRoot) : null;
  const normalizedImages = [...images.values()].map(image => ({
    ...image,
    path: resolvedRoot ? resolve(resolvedRoot, image.name) : image.name
  })).sort((left, right) => {
    const leftReference = left.faces.some(face => face.role === "Reference");
    const rightReference = right.faces.some(face => face.role === "Reference");
    return Number(rightReference) - Number(leftReference) || left.name.localeCompare(right.name);
  });

  if (resolvedRoot && normalizedImages.some(image => {
    const relativePath = relative(resolvedRoot, image.path);
    return relativePath === ".." || relativePath.startsWith(`..${sep}`) || isAbsolute(relativePath);
  })) {
    throw new FaceE4InputError("photo-path", "Une photo est hors du dossier local autorisé.");
  }

  return {
    images: normalizedImages,
    enrolledPeople,
    unknownPeople,
    counts: {
      images: images.size,
      ...faceCounts,
      enrolledPeople: enrolledPeople.size,
      unknownPeople: unknownPeople.size
    }
  };
}

