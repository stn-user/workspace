# Mémoire familiale intelligente — service de recherche (B-07)

**Objectif produit :** retrouver des souvenirs familiaux à partir d'une personne, de
plusieurs personnes, d'un groupe, d'un événement, d'un lieu saisi ou d'une période.
Le service est le socle commun de la Recherche de souvenirs, de la recherche de
personnes et des parcours de l'Assistant enrichi.

## Principes

- **Lecture seule, locale, déterministe.** Aucun modèle IA, aucun réseau, aucune écriture.
- **Indépendant du moteur facial.** Il fonctionne sans modèle, sans qualification
  E.4/E.5/E.6 et sans association automatique. Les associations faciales sont un
  enrichissement facultatif d'une personne déjà identifiée par Famille.
- **Une seule définition des filtres et des résultats** pour tous les appelants.
- **Provenance conservée** pour chaque critère : `manual` (annotation de l'utilisateur),
  `metadata` (date EXIF ou fournisseur), `face-match` (association faciale confirmée).
- **Aucune invention :** sans critère, personne inconnue ou groupe inconnu, la requête
  est refusée (`invalid`) ; l'absence de résultat reste `not-found` avec la couverture.

## Responsabilités

1. Valider une requête structurée (`MemoryQuery`) contre les profils et groupes existants.
2. Retrouver les photos qui satisfont tous les critères ; trier de façon stable
   (date de prise de vue décroissante, date d'import, identifiant).
3. Expliquer chaque résultat : critères satisfaits, provenance, confiance et raisons.
4. Annoncer la **couverture réellement indexée** et ses limites pour les critères utilisés.
5. Interpréter une question en langage naturel via l'interpréteur déterministe existant
   (`searchText`), puis exécuter la même requête structurée.

Hors périmètre : écrire des annotations ou associations, lancer l'indexation faciale,
classer par similarité visuelle, générer du texte (Assistant), interface.

## Entrées

`createFamilyMemoryService({ getPhotos, getMembers, getGroups, getFaceAssociations?,
getEventCatalog?, getPlaceCatalog? })` — ports en lecture seule.

| Port | Source | Obligatoire |
|---|---|---|
| `getPhotos()` | documents photo de l'inventaire : `photoAnnotations`, faits datés, `importedAt`, `sourceContentHash` | oui |
| `getMembers()` | profils Famille (identité stable : l'ID du profil) | oui |
| `getGroups()` | groupes nommés `{ id, label, memberIds }` (B-01/B-03) | non |
| `getFaceAssociations()` | `[{ documentId (SHA-256), faceNumber, profileId }]` | non |
| `getEventCatalog()` / `getPlaceCatalog()` | synonymes d'événements et lieux | non |

`MemoryQuery` : `personIds[]`, `personMatch` (`all` par défaut = « ensemble », ou `any`),
`groupId`, `eventTag`, `placeLabel`, `period { basis: capture|import, year, date, from,
toExclusive }`, `personBirth { year, date }`, `limit`.

## Sorties

`{ status: results | not-found | invalid | clarification, reason, resolved { persons,
personMatch, group }, results[], totalMatches, coverage, limits[] }` avec, pour chaque
résultat, `{ photoId, photo, rank, matches[{ criterion, provenance[], … }], confidence
{ level, label, reasons[] } }`. Aucun score, vecteur, gabarit ni empreinte dans
`matches`, `coverage` ou `resolved`.

## Règles sur les associations faciales

- Prises en compte seulement si le port existe **et** que la lecture réussit ; sinon la
  recherche reste exacte sur les annotations manuelles et la couverture indique
  `unavailable` ou `error`.
- Retenues seulement si le profil existe dans Famille et que son autorisation est active
  (profil révoqué ou supprimé : absent) et si la photo est connue par son empreinte.
- Une personne trouvée uniquement par association faciale abaisse la confiance à
  « Modéré » ; une annotation manuelle de même personne garde les deux provenances.
- Depuis UX-L5, chaque correspondance de personne porte `face: { source, confidence, date }`
  (`auto`, `confirmed`, `corrected` ; un enregistrement ancien vaut `confirmed`). Textes et
  pastilles : « Saisie par vous » > « Corrigée » > « Identifiée par Famili-IA », avec historique
  et niveau de confiance (`describeFaceProvenance`). Aucun score n'est exposé. Voir
  [le rapport d'implémentation UX-L5](../ux/ux-l5-implementation-rapport.md).

## Assistant enrichi (D-01, état livré)

Le raccordement de l'Assistant est livré : voir la section ci-dessous (« Assistant enrichi (D-01) »).
Les anciennes étapes « avant de raccorder » sont réalisées.

## Langage naturel (B-08)

Le langage naturel est une couche d'interprétation au-dessus du service, sans logique de
recherche propre. `searchText(question)` : (1) `interpretMomentsLifeQuery(..., { extended: true,
groups })` produit des filtres ; (2) `toMemoryQuery` les traduit en `MemoryQuery` ; (3) `search`
exécute la requête, comme pour tout autre appelant. Les résultats, la provenance et la
couverture sont donc identiques à l'appel structuré équivalent (testé).

Le mode `extended` est facultatif : sans lui, l'interpréteur historique (utilisé par
`searchMomentsLife` et la requête d'index unifiée) répond comme avant.

| Formulation | Interprétation |
|---|---|
| « Alex et Mina ensemble », « Alex avec Mina », « tous les deux » | plusieurs personnes, toutes présentes |
| « Alex ou Mina », « au moins un des cousins » | l'une d'elles |
| « Alex et Mina » (sans précision) | demande de précision `person-combination-ambiguous` |
| « les cousins » (nom d'un groupe) | membres du groupe, tous présents par défaut (`group-all-members`) |
| « entre 2022 et 2024 », « de 2022 à 2024 » | années entières, bornes incluses |
| « en juin 2024 », « entre le 14 juillet et le 1 août 2024 » | mois ou dates, fin incluse |
| « depuis / après / avant / jusqu'en 2024 » | borne ouverte |
| « importées … » | mêmes périodes sur la date d'import |
| « l'anniversaire d'Alex » | seulement via un événement annoté ; sinon `event-not-annotated` |
| âge ou naissance avec plusieurs personnes ou un groupe | `single-person-required` |

Autres précisions demandées : `person-ambiguous` (deux profils de même nom), `group-ambiguous`,
`event-ambiguous`, `invalid-period`, `invalid-date`, `year-required`. Une demande
ambiguë ne lance aucune recherche.

## Parcours dans l'interface (B-09)

La Recherche délègue au service toute question photo entièrement interprétée : aucun filtre
choisi, ni coordonnées, ni question de source, ni terme libre restant (`interpret().remainingTerms`
vide). Les autres questions gardent le parcours multi-sources. L'interface ne contient aucune
règle de recherche : `family-memory-presentation.js` met le résultat en texte
(`describeMemoryResult`, `describeMemoryCoverage`, `toTimelineItems`) et réutilise
`groupPhotosForTimeline` (jour, mois, événement).

Chaque carte affiche, par critère, sa provenance (annotation manuelle, métadonnée, association
faciale), un badge « association faciale seule » sans annotation manuelle de la personne, la
confiance, puis des liens vers les photos d'une personne, d'un groupe ou d'un événement (nouvelle
question au même service), Famille, le détail de la copie et la correction des annotations. Une
synthèse indique les données utilisées, l'état des associations faciales et les limites de
couverture. Le détail et les cartes ne promettent jamais l'accès à l'original.

## Assistant enrichi (D-01)

L'Assistant interroge la mémoire par `memory.answer({ question, signal })`, fourni par
`family-memory-answer.js`. Cet adaptateur ne contient aucune règle de recherche.

**Même chemin que la Recherche.** `planMemoryQuestion` décide si une question relève de la
mémoire (intention photo, pas de coordonnées ni de question de source, question entièrement
interprétée, sans terme libre restant) ; la Recherche et l'Assistant l'appellent tous deux.
Ensuite `interpret` puis `search` du même service, et les mêmes fonctions de présentation
(`describeMemoryResult`, `describeMemoryCoverage`, `memoryClarificationMessage`). Une même
question donne donc les mêmes photos, lignes de provenance, confiance, données utilisées,
limites et demandes de précision (testé en Node et en navigateur).

**Priorité.** Mémoire d'abord pour les questions photo entièrement interprétées ; sinon le
parcours documentaire (index, recherche sémantique, puis Qwen3). Une question mémoire ne
sollicite jamais le modèle : aucune annotation, association ni donnée photo n'est transmise.
Le filtrage de la Recherche (filtres choisis) ne s'applique pas à l'Assistant.

**Traduction en réponse.**
- `answered` : « MÉMOIRE FAMILIALE · N PHOTOS TROUVÉES », texte factuel (nombre, critères, ce
  qui est montré), preuves normalisées par photo et par critère (annotation, métadonnée ou
  enrichissement ; provenance ; révision ; lien de source), limites et données utilisées.
- `clarification` : le même message que la Recherche, sans recherche.
- `no-evidence` : aucune photo, avec le nombre de photos indexées et les limites de couverture.
- Le contenu des photos n'est jamais décrit : seulement personnes, groupe, événement, lieu, date
  et provenance. Un bouton rouvre la même question dans la Recherche.

**Enrichissements faciaux.** Une photo trouvée uniquement par association faciale est signalée
(badge, ligne « enrichissement » et phrase de synthèse) et sa preuve est de type `enrichment`,
jamais `annotation`. Sans association disponible, la réponse l'indique ; aucun score,
gabarit ni empreinte n'apparaît.

**Péremption.** La réponse porte l'empreinte des sources (`revision()`) ; elle est marquée
« sources à actualiser » dès qu'une annotation, une date, un profil ou un groupe change.

## États dégradés (D-03)

`device-capabilities.js` décrit, sans effet de bord, l'état des fonctions qui dépendent de
l'appareil : réponses rédigées, recherche visuelle, enrichissement facial. Chaque fonction a un
état (disponible, limité, indisponible, vérification, désactivée), un motif propre (modèle absent,
moteur éteint, appareil sans moteur, appareil non qualifié, mémoire ou chaleur passagères, panne du
coffre) et la liste de ce qui reste utilisable. Le moteur de mémoire ne dépend d'aucune de ces
fonctions : une panne du coffre est citée dans les limites de couverture (code de la panne, jamais
son détail) et la recherche continue avec les annotations manuelles. Aucune bascule vers un service
distant n'existe.

## Évolutions prévues (hors B-07, B-08, D-01 et D-03)

- Vérification finale des parcours (D-04).
- Cas d'évaluation Assistant (`assistant-response-evaluation`) propres à la mémoire familiale.
- Détection de péremption sur un changement des seules associations faciales.
