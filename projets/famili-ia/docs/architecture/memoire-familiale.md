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

## Intégration future de l'Assistant enrichi

`createAssistantService` accepte déjà `memory.answer({ question, signal })`. Un adaptateur
appellera `searchText(question)` puis citera `matches` et `coverage` comme preuves
(provenance et limites comprises) ; une `clarification` ou `not-found` devient une
abstention. L'Assistant ne reçoit jamais de score ni de donnée biométrique et n'écrit
rien. La Recherche appellera `search`/`searchText` avec les mêmes ports.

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

## Avant de raccorder l'Assistant enrichi

1. Écrire l'adaptateur `memory.answer({ question, signal })` : `interpret` puis `search`, en
   répondant seulement si la question est entièrement interprétée (sinon `null`).
2. Traduire un résultat en réponse de l'Assistant : preuves (photo, critères, provenance),
   inconnues (couverture, limites), abstention sur clarification ou absence de résultat.
3. Exclure des réponses toute association faciale seule, ou la présenter comme enrichissement
   explicite ; ne jamais transmettre de score, gabarit ou empreinte.
4. Définir comment une demande de précision est reposée dans l'Assistant et réutilisée.
5. Décider si l'adaptateur répond avant Qwen3 ou après les règles documentaires, puis ajouter
   les cas d'évaluation Assistant (`assistant-response-evaluation`) de la mémoire familiale.
6. Tester le parcours Assistant avec le même corpus que la Recherche (résultats identiques).

## Évolutions prévues (hors B-07 et B-08)

- B-09 : timeline, accès aux annotations et aux copies locales depuis un résultat, et
  présentation des précisions demandées à l'utilisateur.
- Adaptateur `memory.answer` de l'Assistant enrichi.
