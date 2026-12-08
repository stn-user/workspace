# Protocole E.4 — qualification du rapprochement facial

**Statut : protocole de travail proposé, non figé et à faire approuver avant toute
campagne réelle.** Le harnais initial est strictement synthétique. Ses tests
valident le partitionnement et le calcul des métriques ; ils ne qualifient pas
YuNet/SFace sur des personnes. Les campagnes de qualification restent soumises
aux autorisations E.6 et aux décisions produit consignées dans le
[registre](../architecture/face-decision-register.md). Une passe exploratoire
locale est rapportée plus loin ; elle ne vaut pas qualification et ne lève pas
ces prérequis.

## Annotations et ouverture du test

- Avant tout accès au corpus réel, faire adjuger les annotations discordantes par
  une procédure approuvée ; tracer versions et provenance des corrections hors du
  dépôt.
- Définir les critères produit et faire approuver/fixer le protocole, les modèles,
  le prétraitement et la grille de calibration avant d'ouvrir le test indépendant.
- Le registre FACE-011 n'a pas encore fixé les seuils, tolérances FAR/FRR ni la
  couverture minimale. Le brouillon E.6 bloque l'accès aux données réelles : ces
  décisions et autorisations restent des prérequis, pas des valeurs à déduire du
  harnais synthétique.

### État du corpus historique — 7 décembre 2026

Les éléments ci-dessous décrivent une évaluation exploratoire historique déjà
rapportée. Ils ne constituent pas la campagne prospective décrite par ce protocole,
ne qualifient pas le modèle et n'autorisent aucune nouvelle analyse réelle.

| Élément | Niveau de preuve | État |
|---|---|---|
| Composition actuelle | Établi | 27 JPG retrouvés; les 27 copies de revue ont des SHA-256 identiques aux originaux actuels. |
| Périmètre MOV | Établi par déclaration utilisateur | Les 2 MOV étaient volontairement exclus avant les analyses; le protocole porte sur des JPG. Leur absence actuelle n'est pas un écart. |
| Lien avec les exécutions historiques | Partiellement établi | Les copies de revue correspondent aux originaux actuels; aucun manifeste contemporain des entrées des benchmarks n'a été retrouvé. |
| Revue indépendante | Établi pour le paquet retrouvé | Feuille de revue et synthèse retrouvées; 17/27 accords de comptage, 21/27 accords présence/absence et 2/25 paires à IoU ≥ 0,5 sont confirmés par la synthèse. |
| Autorisations | Non retrouvées dans les pièces examinées | Les rapports décrivent le corpus comme autorisé, mais aucun justificatif n'a été retrouvé. |
| Annotations initiales / adjudication finale | Non retrouvées / incomplètes | Les annotations initiales ne sont pas présentes; le modèle de ground truth adjudicée reste vierge. |
| Mesures historiques de modèle | Rapportées | Les métriques figurent dans les documents E.4/E.6, mais les scripts historiques, exports bruts et journaux permettant de les reproduire n'ont pas été retrouvés. |

Le 7 décembre 2026, le propriétaire indique que des preuves d'autorisation
existent hors du dépôt et qu'il les vérifiera localement. Elles ne sont ni
transmises ni examinées dans le présent dossier. Le statut documentaire reste
donc « non vérifié » ; aucune photo ne doit être lue avant confirmation que les
preuves couvrent chaque personne et l'activité précise de qualification.

### Nouveau corpus E.4 déclaré — 8 décembre 2026 (état initial avant la passe rapportée)

Le propriétaire précise que le jeu courant comprend 27 photos : 20 avec visage
(34 occurrences) et 7 sans visage. Trois photos ont été ajoutées au jeu actif
déclaré précédemment de 24 photos (18 avec visage, 6 sans visage) : deux Face et
une NoFace. Le décompte antérieur de 25 fichiers bruts incluait aussi une photo
exclue ; il est historique et ne décrit plus le jeu courant. Le propriétaire
rapporte que la nouvelle annotation associe un `person_id` à chacune des 34
boîtes Face, sans valeur manquante. Elle indique 4 personnes enrôlées et 1
personne inconnue ; la répartition des rôles par photo reste à vérifier avec le
registre d'autorisations. Le dossier local doit être aligné sur ces 27 photos
ou toute exclusion documentée avant extraction EXIF. Les formulaires signés
seraient des documents V1.0 distincts des brouillons du dépôt, et les fichiers
de correspondance seraient conservés dans une archive chiffrée. À cette étape
initiale, avant la passe exploratoire rapportée plus bas, aucun fichier de photo,
d'annotation ou d'autorisation n'avait été ouvert.

| Élément | Niveau de preuve | État au 8 décembre |
|---|---|---|
| Comptage du corpus | Rapporté, cohérent arithmétiquement | Le propriétaire explique l'écart par 3 ajouts au jeu actif précédent : 2 Face et 1 NoFace. Jeu courant déclaré : 27 photos (20 Face, 34 occurrences de visages, 7 NoFace). L'ancien décompte de 25 bruts incluait 1 photo exclue et ne décrit plus le jeu courant. Aucun fichier inspecté. |
| Photos du nouveau corpus | Rapporté, périmètre à aligner | Le dossier de travail doit correspondre aux 27 photos annotées, ou chaque exclusion doit être explicitement consignée. Aucun nom de fichier ni photo n'a été examiné. |
| Formulaires signés et archive | Attestation du responsable, 8 décembre 2026 | Le responsable atteste avoir vérifié localement, hors dépôt et dans son archive chiffrée, que toutes les personnes incluses dans cette passe exploratoire sont majeures et disposent chacune d'une fiche E.4 signée. Les pièces ne sont pas inspectées par l'agent ; aucune identité, signature ni copie de l'archive n'est versée au dépôt. Cette attestation n'est ni une vérification indépendante ni un avis juridique. Aucun mineur n'est inclus dans cette passe ; FACE-009 et FACE-018 restent maintenus pour tout corpus futur. |
| Table des personnes et autorisations | Rapporté | Le propriétaire déclare les tables complétées. Leur contenu et leur correspondance avec chaque photo ne sont pas vérifiés ; ne pas transmettre les identités ou les documents signés. |
| Annotations et catégories | Rapporté, schéma décrit | L'annotation géométrique utilise `label_name` (`Face`/`NoFace`), des boîtes en pixels (origine en haut à gauche, x/y/largeur/hauteur), une ligne par visage et des boîtes vides pour `NoFace`. Le propriétaire indique que la nouvelle annotation contient `person_id` sur chacune des 34 lignes Face, associé à la boîte de cette instance, sans valeur manquante. Cette version remplace le schéma antérieur décrit comme une jointure au seul niveau image. Le contenu n'a pas été inspecté ; l'alignement des personnes et rôles avec le registre d'autorisations reste à vérifier localement. Conserver cette annotation pseudonymisée hors dépôt. |
| Revue des annotations | Rapporté | Un annotateur unique a réalisé l'annotation et un contrôle de cohérence par croisement avec le registre d'autorisations ; cela ne constitue pas une revue indépendante. Les groupes de prises de vue restent estimés à partir des noms/résolutions/configurations. Le propriétaire autorise une extraction EXIF locale limitée à date/heure et modèle d'appareil, sans GPS ; elle n'a pas été effectuée et attend l'alignement du dossier sur les 27 photos. |
| Portée visée | Décision rapportée | Le propriétaire choisit une campagne formelle limitée à la détection et aux personnes connues ; l'évaluation du FAR/open-set et la clôture E.4 complète restent ouvertes. |
| Critères limités | Proposition acceptée, non figée | Le propriétaire accepte comme candidats le rappel détection ≥90 %, zéro faux positif sur les images `NoFace` du test final (la proposition initiale portait sur 6), ≥90 % de sondes connues correctement rapprochées et zéro identité erronée. Les dénominateurs et critères seront figés après réconciliation et découpage ; aucune campagne formelle de qualification n'a eu lieu. |
| Copies de travail dans le dépôt | Absence vérifiée aux anciens chemins | `Annotation.csv` et `02-photos-autorisations.csv` ne sont plus présents aux chemins précédemment signalés dans l'arbre de travail ; le propriétaire déclare les avoir sortis du dépôt. Leur nouvel emplacement et leur chiffrement n'ont pas été inspectés. |
| Passe exploratoire locale | Rapport agrégé rapporté par le propriétaire, 8 décembre 2026 | Une exécution locale unique est rapportée sur 26 images avec FACE-030 (`0.6`/`0.3`). Le résumé fourni est consigné ci-dessous ; l'exécution et ses entrées n'ont pas été vérifiées indépendamment. `qualification: false` ; cette passe ne clôt pas E.4. |

Le brouillon de fiche d'information version 0.3 et les fiches P01–P05 préparés
dans le dépôt indiquent expressément « non prêts à signer ». Le propriétaire
précise que les documents V1.0 signés sont distincts de ces brouillons. Leur
contenu n'a pas été consulté ; la version seule ne vérifie pas la portée de
l'autorisation ou l'adéquation du processus, notamment pour toute personne
mineure.

Ne pas remettre dans le dépôt les annotations, autorisations ou tables de
correspondance. Vérifier localement que l'archive chiffrée couvre les personnes
et photos retenues. Ne pas communiquer les noms, coordonnées, signatures, table
de correspondance ou photos dans le chat.

Le script [`face-e4-evaluation.js`](../../scripts/face-e4-evaluation.js) reste
synthétique et n'est pas le script des mesures historiques. Ne pas traiter les
résultats rapportés comme une qualification indépendante ou un go/no-go E.4.

### Décision du propriétaire — préparation d'une nouvelle recette locale

Le 7 décembre 2026, le propriétaire du projet a autorisé la préparation d'une
nouvelle recette locale sur le même périmètre des 27 JPG retrouvés si les preuves
historiques nécessaires restent manquantes. Cet accord porte sur l'usage du
propriétaire pour la recette ; il ne prouve ni la provenance des images ni
l'autorisation des personnes représentées, et ne constitue pas un avis juridique.
Une [fiche d'information et de recueil du consentement](../compliance/E6/Rgpd/fiche-information-consentement-e4.md)
est disponible comme brouillon vierge version 0.3 ; elle n'est pas prête à
signer. Le propriétaire rapporte maintenant des formulaires signés pour un
nouveau corpus, mais leur version et leur portée n'ont pas été vérifiées par
l'agent. Le protocole, les seuils, les paramètres et la rétention restent à
valider. Tout éventuel corpus futur comprenant des personnes mineures reste
hors périmètre et soumis aux verrous FACE-009/FACE-018.

Avant toute lecture ou analyse des JPG, il faut vérifier localement que les
preuves annoncées existent, couvrent les personnes et l'activité prévues,
confirmer que les droits et autorisations nécessaires couvrent cette activité,
fixer le protocole et les
critères FACE-011, et établir les annotations/adjudications nécessaires. La
composition actuelle des 27 images n'établit pas qu'elles permettent une
séparation suffisante entre références, calibration et test indépendant. Si le
corpus ne satisfait pas ces critères, ne pas le forcer : documenter le manque et
demander une décision avant tout élargissement.

### Informations et prérequis à réunir avant une nouvelle campagne

1. Confirmer localement, sans transmettre les pièces, la version exacte des
   formulaires signés, leur portée et leur correspondance avec chaque personne
   et chaque photo incluse. Donner seulement des nombres agrégés dans les échanges.
   Si le corpus contient des mineurs, le processus applicable doit d'abord être
   examiné et documenté ; les formulaires seuls ne ferment pas ce point.
2. Vérifier la table d'autorisation par photo, les personnes tierces/non
   autorisées, les refus ou retraits, et documenter les exclusions. Aucun
   identifiant réel ne doit apparaître dans les sorties E.4.
3. Décrire le schéma de `Annotation.csv` : sens de `label_name`, convention et
   unités des boîtes, identifiants de photo, codage des personnes inconnues,
   couverture des images et règles d'annotation. Confirmer que chaque visage
   pertinent a été annoté et que les désaccords ont une procédure de résolution.
   Une auto-relecture par le propriétaire ne constitue pas une revue indépendante.
4. Le propriétaire rapporte que le nouveau fichier d'annotation lie chaque
   boîte Face à un `person_id` pseudonyme. Avant les métriques d'identité,
   vérifier localement que ces codes correspondent aux personnes autorisées et
   que les rôles (référence, sonde connue, sonde inconnue) concordent dans le
   registre d'autorisations. Cette vérification doit rester agrégée dans les
   échanges ; ne pas ajouter les identités ni la table de correspondance au
   dépôt.
5. Établir des groupes d'acquisition vérifiables. Les estimations actuelles
   fondées sur les noms, résolutions et scènes ne suffisent pas à prouver un
   découpage indépendant. Une extraction locale limitée aux dates/heures et
   modèles d'appareil peut aider si ces métadonnées existent ; ne pas extraire
   les coordonnées GPS, qui ne sont pas nécessaires à cette tâche. Les groupes
   devront être revus et gelés avant la séparation calibration/test. Le
   propriétaire autorise l'extraction locale des seules dates/heures et du modèle
   d'appareil, sans GPS. Il confirme que l'accord V1.0 couvre la détection sur la
   photo inconnue, mais cette déclaration n'a pas été vérifiée sur la pièce.
   Aligner le dossier de travail sur le jeu courant de 27 photos (20 Face,
   7 NoFace), ou documenter toute exclusion, avant l'extraction.
6. Décider et figer les critères de la portée limitée avant d'ouvrir le test :
   rappel/précision de détection, seuils et abstention pour les personnes connues.
   FACE-011 complet (plafond FAR/open-set, tolérance FRR et couverture) reste à
   décider pour une campagne ultérieure.

### Proposition de critères — campagne limitée (à approuver)

Cette proposition ne vaut pas décision FACE-011 complète ni validation de mise
en service. Les seuils de 90 % et zéro faux positif sont acceptés comme
candidats pour le jeu courant déclaré de 34 occurrences et 7 images `NoFace`.
Les critères finaux porteront sur le jeu réellement isolé et le test indépendant
figés avant l'exécution :

- **Détection :** rappel d'au moins 90 % des 34 visages (au moins 31 détectés)
  et zéro détection sur les 7 images `NoFace`, si le test final porte sur tout le
  jeu courant. Si le test est un sous-ensemble ou le seuil est calibré avec ce
  corpus, les dénominateurs doivent être recalculés sur le seul test tenu à
  l'écart.
  Publier les comptes bruts ; ces effectifs ne démontrent pas un taux d'erreur
  généralisable à d'autres photos.
- **Rapprochement connu :** au moins 90 % des sondes connues du sous-ensemble de
  test préétabli correctement rapprochées, aucune identité erronée ; les autres
  requêtes doivent s'abstenir et rester « inconnu ». Le nombre de sondes de test
  doit être fixé après le découpage par groupes, avant l'exécution, et publié.
- **Sonde inconnue :** ne pas l'utiliser pour revendiquer un FAR. Dans la portée
  limitée, elle peut contribuer à la détection uniquement ; l'identification
  open-set et le taux de fausse acceptation restent non évalués.
- **Interprétation :** même si ces critères sont atteints, le résultat ne vaut
  que pour le corpus et les personnes testés. Quatre personnes enrôlées, une
  sonde inconnue et une annotation sans seconde revue ne soutiennent pas une
  revendication de performance générale ni la clôture complète E.4.

Les valeurs 90 % / zéro erreur sont une proposition prudente à discuter, non des
seuils approuvés. La capacité de corriger ensuite une photo est une mesure de
récupération et ne remplace pas l'évaluation des erreurs.

La correction manuelle d'une association erronée est une mesure de récupération,
pas un seuil de qualité et pas une preuve que le taux de fausse acceptation est
acceptable. La politique de décision doit encore fixer le compromis FAR/FRR et
la couverture ; une orientation prudente est de privilégier l'absence de fausse
identification et de tolérer davantage d'abstentions.
6. Le candidat et la plateforme sont déclarés : YuNet 2023mar + SFace 2021dec
   sur Windows. Figer les poids et empreintes exacts, le prétraitement, les
   seuils de détection/calibration et les versions logicielles avant le test.
7. Après satisfaction des points précédents, donner une autorisation explicite
   pour la tâche précise (corpus, environnement local et date/périmètre). Cette
   confirmation ne remplace pas les autorisations individuelles ni les validations
   encore requises.

`scripts/face-e4-evaluation.js` reste limité à `--synthetic`. Le chemin distinct
`scripts/face-e4-local-runner.js` permet une passe exploratoire locale et a été
validé sur données synthétiques ; il ne réalise ni adjudication réelle ni
qualification formelle. Une exécution exploratoire locale unique est maintenant
rapportée ci-dessous ; elle ne remplace pas une campagne de qualification.
Avant toute campagne formelle, les CSV doivent inclure les dimensions
`image_width`/`image_height`, les autorisations et groupes doivent passer le
précontrôle, les seuils E.4 gelés par FACE-030 (`scoreThreshold=0.6`,
`nmsThreshold=0.3`) doivent être appliqués, et les préalables applicables E.6
doivent être satisfaits. Le runner bloque l'inférence si les dimensions ne
concordent pas.

Conserver sans écrasement les copies, empreintes, rapports et pièces historiques
déjà retrouvés. Toute nouvelle recette doit avoir un manifeste horodaté, les
empreintes des entrées, la version du protocole/modèle, les paramètres, les
exclusions et les sorties agrégées. Garder les photos et toute table de
correspondance hors du dépôt, des journaux et des rapports partagés. Les sorties
restent candidates et mesures agrégées seulement, sans noms ni association
persistée (FACE-029). Cette mise à jour documentaire n'a traité aucune photo.

## Séparation des jeux et harnais initial

- `scripts/face-e4-evaluation.js` n'accepte que le mode `--synthetic` et fabrique
  ses propres données déterministes ; il ne lit aucun corpus. Le runner
  exploratoire distinct qui lit le schéma local est décrit ci-dessous ; il ne fait
  ni adjudication réelle ni qualification formelle.
- Le partitionnement déterministe relie les personnes et leurs groupes
  d'acquisition, puis garde chaque composante entière dans calibration ou test.
  Les deux partitions doivent contenir des personnes enrôlées et inconnues.
- Dans chaque partition, les personnes enrôlées ont une galerie et des sondes
  provenant de groupes d'acquisition distincts ; les inconnus ne fournissent que
  des sondes. Une image dont l'empreinte synthétique est dupliquée est rejetée
  avant partitionnement. Un groupe d'acquisition représente les rafales, séances
  ou dérivations à garder ensemble.
- La calibration balaie uniquement les grilles de similarité et de marge et le
  plafond FAR explicitement fournis. Elle minimise le FRR observé sous ce plafond.
  Les mêmes seuils calibrés sont ensuite mesurés sur la partition test tenue à
  l'écart ; ils ne sont ni des seuils produit approuvés ni des seuils de production.
- Les mesures sont au niveau requête : identification correcte 1:N parmi les
  personnes enrôlées, FRR = requêtes enrôlées non identifiées correctement, FAR =
  requêtes de personnes inconnues acceptées, couverture acceptée et abstention
  inconnue. Une mauvaise identité attribuée à une personne enrôlée compte comme
  FRR et est aussi rapportée en méprise.
- Les intervalles à 95 % utilisent un bootstrap percentile par personne, séparé
  pour FAR et FRR ; les sondes d'une personne restent groupées. Le nombre de
  grappes est publié. Des grappes trop peu nombreuses, notamment une seule,
  rendent l'intervalle non informatif et interdisent toute conclusion qualité.
- Les empreintes exactes sont contrôlées par le harnais. La détection des
  quasi-doublons et l'adjudication des dérivations restent une étape humaine à
  définir et prouver avant tout corpus réel ; le harnais synthétique ne les
  automatise pas.

### Runner exploratoire sur le schéma E.4

`scripts/face-e4-local-runner.js` est séparé du partitionneur/calibrateur
`scripts/face-e4-evaluation.js`. Il accepte un dossier externe au dépôt, une
annotation, un registre d'autorisations et `03-groupes-acquisition.csv`. Avant
tout décodage, il contrôle le périmètre réduit de 26 images (19 images Face,
32 boîtes, 7 NoFace), les quatre personnes de référence, l'absence de sonde
inconnue, les jointures incluses et la séparation des groupes de référence et
de sondes connues. Chaque ligne d'annotation doit fournir `image_width` et
`image_height`, constants pour toutes les annotations d'une même photo. Le runner
décode chaque image avec Chromium en mode `from-image`, qui applique l'orientation
EXIF observée. Le contrôle exige que les dimensions CSV correspondent exactement
aux dimensions de la bitmap Chromium non redimensionnée ; un écart bloque avant
le chargement du worker. Un tag EXIF non neutre ne bloque pas à lui seul. Le
décodeur borné tient compte de l'orientation EXIF pour calculer les dimensions
de redimensionnement. Le mode et le contrôle sont couverts par un JPEG synthétique
orienté. Le runner vérifie aussi les doublons binaires
SHA-256, pas les quasi-doublons visuels, qui reposent sur `Id_groupe_acquisition`.
Les lignes `A_verifier`, `Exclu` et `Exclue` ne sont pas incluses ; les valeurs
inconnues ou contradictions de statut font échouer le précontrôle.

Pour une référence E.4 située dans une image multi-visages, le runner n'autorise
l'enrôlement que si `person_id` désigne exactement une boîte annotée. Il extrait
les pixels de cette boîte dans l'image décodée, rejette les boîtes invalides,
chevauchantes, absentes ou ambiguës, puis exige exactement une détection dans le
recadrage avant de calculer l'embedding. Le recadrage est réservé à l'enrôlement
exploratoire ; les métriques de détection continuent d'utiliser l'image entière.
La séparation des `Id_groupe_acquisition` entre référence et sondes connues reste
stricte. Cette règle E.4 ne modifie pas FACE-021 ni le parcours d'enrôlement
produit, qui exige toujours exactement un visage détecté dans la photo entière.

Pour cette seule passe exploratoire E.4, le responsable a fixé a priori
`scoreThreshold=0.6` et `nmsThreshold=0.3` (FACE-030), sans reprendre les
valeurs de `face-e5-qa.js` ou `bench.js` et sans ajustement sur le corpus réel.
Le runner rejette toute autre paire d'arguments avant de lire les CSV ou les
photos. Ces valeurs ne définissent aucun seuil global de production.

Le décodage JPEG/PNG borné s'exécute dans Chromium local, via un serveur
éphémère limité à `127.0.0.1`; le worker Node charge YuNet/SFace dont les
empreintes sont contrôlées par `face-model-manifest.js`. Le rapport consigne les
paramètres effectivement utilisés par le worker : `scoreThreshold`,
`nmsThreshold` et `maxDetections`. La limite est fixée à 8 400, le nombre maximal
d'ancres YuNet (80² + 40² + 20²), et n'est donc pas ajustée au corpus. Les deux
seuils de détection sont obligatoires en ligne de commande ; aucun seuil de
rapprochement n'est calibré. Le runner exige
`--annotation-coordinates chromium-exif-oriented-pixels` : les boîtes sont mises
à l'échelle depuis les dimensions vérifiées dans le repère orienté par Chromium.

La sortie JSON ne contient que des compteurs et mesures agrégés : détection,
contrôles NoFace, Top-1 fermé pour les sondes connues et résumé min/médiane/max
des scores Top-1. Aucune sonde inconnue n'est incluse ; aucun FAR, seuil
d'acceptation, score par photo, nom, identifiant, chemin, vecteur ou association
n'est produit. Le rapport est marqué exploratoire et ne vaut ni qualification
E.4, ni validation juridique. Une tentative exploratoire antérieure sur le
corpus réel s'est arrêtée avant la publication d'un rapport ; elle ne constitue
ni une campagne ni une qualification. Une exécution exploratoire ultérieure est
rapportée ci-dessous ; elle ne clôt pas E.4.

### Résumé agrégé de la passe exploratoire locale — 8 décembre 2026

Résumé communiqué par le propriétaire pour une exécution locale unique :

| Champ | Valeur |
|---|---:|
| Images traitées | 26 |
| FACE-030 `scoreThreshold` / `nmsThreshold` | 0.6 / 0.3 |
| `knownProbeIdentification.detectedFaces` | 28 |
| `knownProbeIdentification.top1Evaluated` | 25 |
| Similarité Top-1 minimale / médiane / maximale | 0.270 / 0.640 / 0.814 |
| `qualification` | `false` |

Ce résumé est rapporté, non vérifié indépendamment. Le champ `detectedFaces`
compte les sondes connues associées à une détection par correspondance de boîte.
Le champ `top1Evaluated` ne compte que celles qui passent ensuite la vérification
de disponibilité des profils de référence et produisent un classement non vide.
Le code ne publie pas l'attribution individuelle des trois cas d'écart ; aucune
cause plus précise n'est inférée ici.

Le minimum Top-1 de 0.270, avec une médiane de 0.640 et un maximum de 0.814,
est un point de vigilance. Ces valeurs ne justifient pas de calibrer ou modifier
un seuil sur ce lot. Cette passe exploratoire ne constitue ni une qualification,
ni une campagne formelle, et ne clôt pas E.4.

En cas d'échec, le runner écrit sur stderr un unique objet JSON de la forme
`{"error":{"step":"…","subcode":"…","message":"…"}}`. Les étapes sont
`preflight`, `worker-init`, `enroll`, `probe` et `report`. Le message technique
est limité et filtré avant affichage pour exclure les chemins, noms de fichiers,
identifiants de personnes/photos et valeurs numériques individuelles. Aucun
rapport partiel ni aide CLI n'est émis avec l'erreur. Le worker transmet son
code et son message au runner ; les erreurs de recadrage de référence sont
classées `enroll`. Cette forme de diagnostic est testée uniquement avec des
fixtures synthétiques et ne révèle pas la cause d'une tentative antérieure.

Validation synthétique du runner et du contrat ONNX :

```powershell
node --test tests\face-e4-exploratory.test.js tests\face-onnx-engine.test.js tests\face-indexing-controller.test.js tests\face-matching.test.js
```

Un test Chromium distinct crée un JPEG synthétique portant l'orientation EXIF 6 ;
il vérifie que les dimensions retournées par Chromium sont orientées et que le
redimensionnement borné conserve ce repère. Aucun fichier réel n'est utilisé par
ce test. Le test d'intégration crée 26 PNG noirs temporaires sans personne réelle, avec
le schéma 19/32/7, quatre profils enrôlés et aucune sonde inconnue, puis lance le vrai décodage
local et le worker YuNet/SFace. Il vérifie également qu'un désaccord synthétique
de dimensions bloque avant le chargement du worker, puis contrôle les paramètres
agrégés publiés. Un échec synthétique d'initialisation du worker vérifie le
format structuré et le filtrage des chemins et identifiants ; les tests dédiés
vérifient séparément les rôles multi-visages,
les sondes connues, le contrôle NoFace et le rejet d'une collision de groupes.
Cela ne valide pas les annotations ni la qualité sur le corpus réel.

Lancer uniquement le scénario mécanique synthétique :

```powershell
node scripts\face-e4-evaluation.js --synthetic
node --test tests\face-e4-evaluation.test.js
```

Le rapport porte toujours `status: synthetic-mechanics-only` et
`qualification: false`, et ne contient que des compteurs, mesures agrégées,
seuils de calibration synthétique et limites.

## Mesures et rapport

- Détection : précision/rappel, faux positifs/négatifs et conditions d'image.
- Rapprochement : FAR/FRR, identification 1:N, taux d'abstention et couverture.
- Rapporter les intervalles d'incertitude en tenant compte du regroupement par
  personne/séance ; ne pas traiter toutes les paires comme observations
  indépendantes.
- Publier les critères décidés avant le test, le nombre de personnes/séances,
  les erreurs, les exclusions, les limites et le comportement de « inconnu ».
- Échec, échantillon insuffisant ou intervalles incompatibles avec les critères :
  aucune proposition nominative ; pas de seuil choisi après coup.

## Tests et traçabilité

- Tests de mécanique existants : `tests/face-matching.test.js`,
  `tests/face-onnx-engine.test.js`, `tests/face-analysis-task.test.js` et les E2E
  du worker. Ils valident des fonctions et fixtures synthétiques, pas la qualité
  biométrique.
- Tests du premier jalon : `tests/face-e4-evaluation.test.js` vérifie les
  partitions reproductibles sans fuite de personne/acquisition, le rejet des
  doublons et annotations non adjugées, l'isolation calibration/test et les
  métriques/intervalles sur données synthétiques.
- Le runner local reste manuel et ne doit être lancé sur le corpus réel qu'après
  confirmation du repère de coordonnées, gel des seuils YuNet/NMS et franchissement
  des décisions préalables E.6. Enregistrer toute sortie agrégée hors du dépôt ;
  jamais de photo, embedding, profil, identifiant de personne ou chemin source dans
  Git, les logs CI ou un rapport public.
- Le rapport final doit identifier l'évaluateur, la version du protocole et la
  décision produit, sans être présenté comme validation légale.
