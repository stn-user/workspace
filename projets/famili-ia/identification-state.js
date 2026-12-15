// État de l'identification pour l'interface (R2, phase 7quater). Aucun accès au DOM ni au coffre : les fonctions
// dérivent l'état, les compteurs, l'action principale et les textes à partir de la session d'identification.
// Aucun changement du moteur, des seuils ni des paliers (FACE-011, FACE-037/038).

export const IDENTIFICATION_STATES = Object.freeze(["none", "ready", "review", "done", "running"]);
export const ANALYSIS_SCOPES = Object.freeze(["new", "import", "selection", "all"]);

const SHA256_HEX = /^[0-9a-f]{64}$/;

/** « 1 photo » / « 3 photos » ; un nombre invalide compte comme zéro. */
export function plural(value, one, many) {
  const count = Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
  return `${count} ${count === 1 ? one : many}`;
}

/** Empreinte SHA-256 en hexadécimal minuscule, avec ou sans préfixe « sha256: » ; null si elle est absente ou invalide. */
export function normalizePhotoHash(value) {
  if (typeof value !== "string") return null;
  const hex = value.replace(/^sha256:/i, "").toLowerCase();
  return SHA256_HEX.test(hex) ? hex : null;
}

/**
 * Photos à analyser selon le périmètre choisi (D-R6) :
 * - « new » : photos jamais analysées par le moteur ; une photo déjà analysée ne redevient pas nouvelle lorsqu'elle est
 *   réimportée (même empreinte). Une photo sans empreinte exploitable ne peut pas être prouvée analysée : elle est nouvelle ;
 * - « import » : toutes les photos d'un import ; « selection » : les photos choisies ; « all » : réanalyse globale explicite.
 * Aucune case par photo n'est requise : `selectedIds` ne sert que pour « selection ».
 */
export function selectAnalysisScope({ photos = [], analyzedHashes = [], scope = "new", importId, selectedIds = [] } = {}) {
  if (!ANALYSIS_SCOPES.includes(scope)) throw new TypeError(`Périmètre d'analyse inconnu : ${scope}`);
  const analyzed = new Set(analyzedHashes.map(normalizePhotoHash).filter(Boolean));
  const seen = new Set();
  const unique = photos.filter(photo => photo && typeof photo.id === "string" && !seen.has(photo.id) && seen.add(photo.id));
  const isNew = photo => {
    const hash = normalizePhotoHash(photo.hash);
    return hash === null || !analyzed.has(hash);
  };
  const chosen = new Set(selectedIds);
  let picked;
  switch (scope) {
    case "new":
      picked = unique.filter(isNew);
      break;
    case "import":
      picked = unique.filter(photo => importId !== undefined && photo.importId === importId);
      break;
    case "selection":
      picked = unique.filter(photo => chosen.has(photo.id));
      break;
    default:
      picked = unique;
  }
  return {
    scope,
    photoIds: picked.map(photo => photo.id),
    total: picked.length,
    newCount: unique.filter(isNew).length,
    alreadyAnalyzed: unique.length - unique.filter(isNew).length
  };
}

/**
 * Lit les données de la session nécessaires à l'état ; aucune écriture. `photos` provient de l'inventaire local.
 * `session` expose getMemberStatuses, getLastAnalysis, getReviewGroups, listAssociations et describeWithdrawal.
 */
export async function readIdentificationInputs(session, { photos = [], running = false, progress = null } = {}) {
  const [members, associations, analyzedHashes, deleteAllImpact] = await Promise.all([
    session.getMemberStatuses(),
    session.listAssociations(),
    typeof session.getAnalyzedPhotoHashes === "function" ? session.getAnalyzedPhotoHashes() : [],
    session.describeWithdrawal()
  ]);
  return {
    running,
    progress,
    members,
    analysis: session.getLastAnalysis(),
    reviewGroups: session.getReviewGroups(),
    associations,
    analyzedHashes,
    photos,
    deleteAllImpact
  };
}

/**
 * État du hub Identification, déterministe :
 * « running » (analyse en cours) > « none » (aucune personne avec référence) > « review » (groupes à confirmer, y compris
 * ceux conservés après redémarrage, D-R7) > « ready » (jamais analysé, ou nouvelles photos) > « done ».
 */
export function deriveIdentificationState({
  running = false,
  progress = null,
  members = [],
  analysis = null,
  reviewGroups = [],
  associations = [],
  analyzedHashes = [],
  photos = [],
  deleteAllImpact = null
} = {}) {
  const withReference = members.filter(member => member.authorization === "active" && member.references > 0);
  const toConfirm = reviewGroups.reduce((sum, group) => sum + group.items.length, 0);
  const scope = selectAnalysisScope({ photos, analyzedHashes, scope: "new" });
  const hasAnalysed = analysis !== null || analyzedHashes.length > 0;

  let state;
  if (running) state = "running";
  else if (withReference.length === 0) state = "none";
  else if (toConfirm > 0) state = "review";
  else if (!hasAnalysed || scope.newCount > 0) state = "ready";
  else state = "done";

  const counters = {
    recognized: associations.length,
    toConfirm,
    unknown: analysis ? analysis.unknown : null
  };
  const groupCount = reviewGroups.length;
  const card = describeCard({ state, scope, toConfirm, groupCount, progress, withReference: withReference.length, photoCount: photos.length });
  return {
    state,
    counters,
    // Résumé affiché seulement une fois qu'une analyse existe et qu'aucune n'est en cours.
    showSummary: hasAnalysed && !running && withReference.length > 0,
    primaryAction: card.action,
    title: card.title,
    text: card.text,
    actionLabel: card.actionLabel,
    progress: running ? normalizeProgress(progress) : null,
    newPhotos: scope.newCount,
    analyzedPhotos: scope.alreadyAnalyzed,
    people: members.map(member => ({ id: member.id, name: member.name, authorization: member.authorization, references: member.references, identified: member.identified })),
    deleteAllImpact
  };
}

/**
 * Message actionnable pour un échec de création ou de remplacement de référence : dit quoi faire, sans détail technique.
 */
export function describeReferenceFailure(error) {
  switch (error?.code) {
    case "no-face":
      return "Aucun visage n'a été détecté. Choisissez une photo de face, bien éclairée, où la personne apparaît seule.";
    case "multiple-faces":
      return "Plusieurs visages ont été détectés. Choisissez une photo où la personne apparaît seule.";
    case "too-large":
    case "decode-failed":
    case "unreadable-exif-orientation":
    case "unreadable-dimensions":
    case "unavailable":
      return "Cette photo n'a pas pu être lue. Choisissez une autre photo JPEG ou PNG, ou réimportez-la.";
    case "not-authorized":
      return "L'accord de cette personne n'est pas enregistré. Cochez son accord, puis recommencez.";
    case "consent-refused":
    case "cancelled":
      return "Accord non donné : aucune photo n'a été lue. Cochez l'accord d'analyse pour continuer.";
    case "model-unavailable":
      return "Les modèles locaux ne sont pas installés sur cet appareil : la reconnaissance n'est pas disponible ici.";
    default:
      return typeof error?.message === "string" && error.message ? error.message : "La photo de référence n'a pas pu être créée. Réessayez avec une autre photo.";
  }
}

export function normalizeProgress(progress) {
  const total = Number.isFinite(progress?.total) && progress.total > 0 ? Math.floor(progress.total) : 0;
  const completed = Number.isFinite(progress?.completed) ? Math.min(Math.max(Math.floor(progress.completed), 0), total) : 0;
  return {
    completed,
    total,
    percent: total === 0 ? 0 : Math.round((completed / total) * 100),
    text: `${completed} sur ${plural(total, "photo", "photos")} · sur cet appareil`
  };
}

function describeCard({ state, scope, toConfirm, groupCount, progress, photoCount }) {
  switch (state) {
    case "running":
      return { title: "Analyse en cours…", text: normalizeProgress(progress).text, action: "cancel", actionLabel: "Annuler l'analyse" };
    case "none":
      return {
        title: "Commencez par une personne",
        text: "Choisissez une photo où elle apparaît seule : Famili-IA la retrouvera ensuite dans vos photos.",
        action: "recognize",
        actionLabel: "Reconnaître une personne"
      };
    case "review":
      return {
        title: `${plural(toConfirm, "photo", "photos")} à confirmer`,
        text: "Famili-IA hésite : confirmez en un geste, personne par personne.",
        action: "review",
        actionLabel: groupCount > 1 ? "Confirmer les groupes" : "Confirmer le groupe"
      };
    case "ready": {
      const count = scope.newCount;
      if (count === 0) {
        return {
          title: "Prêt à analyser vos photos",
          text: photoCount === 0 ? "Aucune photo importée à analyser pour le moment." : "Aucune nouvelle photo à analyser pour le moment.",
          action: null,
          actionLabel: null
        };
      }
      return {
        title: "Prêt à analyser vos photos",
        text: `${plural(count, "nouvelle photo peut", "nouvelles photos peuvent")} être analysée${count === 1 ? "" : "s"}, sur cet appareil.`,
        action: "analyse",
        actionLabel: `Analyser ${plural(count, "nouvelle photo", "nouvelles photos")}`
      };
    }
    default:
      return {
        title: "Tout est à jour",
        text: "Les nouvelles photos seront proposées à la prochaine analyse.",
        action: "rerun",
        actionLabel: "Analyser de nouveau"
      };
  }
}

/**
 * État d'identification d'un membre pour sa carte et sa fiche (R3), à partir d'une entrée de `getMemberStatuses`.
 * « configured » : autorisation active et référence présente ; sinon la personne reste « À configurer ».
 */
export function describeMemberState(entry) {
  if (!entry || entry.authorization !== "active" || !(entry.references > 0)) {
    return { configured: false, label: "À configurer", detail: "Famili-IA ne reconnaît pas encore cette personne." };
  }
  const identified = entry.identified > 0 ? plural(entry.identified, "photo reconnue", "photos reconnues") : null;
  return {
    configured: true,
    label: identified ?? "Prêt à retrouver dans vos photos",
    detail: identified ? `${identified} · photo de référence prête` : "Prêt à retrouver dans vos photos · photo de référence prête"
  };
}

/**
 * Photos d'un membre par origine, sans lire d'octets : « auto » (reconnues, automatiques ou confirmées),
 * « manual » (saisies par l'utilisateur), « corrected » (corrigées). Une association dont la photo n'est plus dans
 * l'inventaire reste comptée, sans aperçu. Une photo n'apparaît qu'une fois par origine.
 */
export function selectMemberPhotos({ memberId, documents = [], associations = [] }) {
  const byHash = new Map();
  for (const document of documents) {
    const hash = normalizePhotoHash(document?.sourceContentHash);
    if (hash) byHash.set(hash, document);
  }
  const label = document => document?.name || document?.originalName || "Photo hors de cette session";
  const fromAssociations = predicate => {
    const seen = new Set();
    const items = [];
    for (const association of associations) {
      if (association.profileId !== memberId || !predicate(association) || seen.has(association.documentId)) continue;
      seen.add(association.documentId);
      const document = byHash.get(association.documentId) ?? null;
      items.push({ id: `face:${association.documentId}`, label: label(document), document });
    }
    return items;
  };
  const manual = documents
    .filter(document => Array.isArray(document?.photoAnnotations?.personIds) && document.photoAnnotations.personIds.includes(memberId))
    .map(document => ({ id: `doc:${document.id}`, label: label(document), document }));
  return {
    auto: fromAssociations(association => association.source !== "corrected"),
    manual,
    corrected: fromAssociations(association => association.source === "corrected")
  };
}
