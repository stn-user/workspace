# Protocole E.4 — qualification du rapprochement facial

**Statut : protocole de travail proposé, non figé et à faire approuver avant toute
campagne réelle.** Le harnais initial est strictement synthétique. Ses tests
valident le partitionnement et le calcul des métriques ; ils ne qualifient pas
YuNet/SFace sur des personnes. L'évaluation réelle attend les autorisations E.6 et
les décisions produit consignées dans le
[registre](../architecture/face-decision-register.md).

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

### Nouveau corpus E.4 déclaré — 8 décembre 2026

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
de correspondance seraient conservés dans une archive chiffrée. Aucun fichier
de photo, d'annotation ou d'autorisation n'a été ouvert.

| Élément | Niveau de preuve | État au 8 décembre |
|---|---|---|
| Comptage du corpus | Rapporté, cohérent arithmétiquement | Le propriétaire explique l'écart par 3 ajouts au jeu actif précédent : 2 Face et 1 NoFace. Jeu courant déclaré : 27 photos (20 Face, 34 occurrences de visages, 7 NoFace). L'ancien décompte de 25 bruts incluait 1 photo exclue et ne décrit plus le jeu courant. Aucun fichier inspecté. |
| Photos du nouveau corpus | Rapporté, périmètre à aligner | Le dossier de travail doit correspondre aux 27 photos annotées, ou chaque exclusion doit être explicitement consignée. Aucun nom de fichier ni photo n'a été examiné. |
| Formulaires signés et archive | Rapporté | Les formulaires seraient des documents V1.0 distincts des brouillons v0.3/P01–P05 du dépôt. Le propriétaire confirme que l'accord V1.0 couvre la détection sur la photo de la personne non enrôlée ; cette portée reste rapportée, les pièces et leur chiffrement effectif n'ont pas été examinés. Le propriétaire déclare qu'aucun mineur n'est inclus. |
| Table des personnes et autorisations | Rapporté | Le propriétaire déclare les tables complétées. Leur contenu et leur correspondance avec chaque photo ne sont pas vérifiés ; ne pas transmettre les identités ou les documents signés. |
| Annotations et catégories | Rapporté, schéma décrit | L'annotation géométrique utilise `label_name` (`Face`/`NoFace`), des boîtes en pixels (origine en haut à gauche, x/y/largeur/hauteur), une ligne par visage et des boîtes vides pour `NoFace`. Le propriétaire indique que la nouvelle annotation contient `person_id` sur chacune des 34 lignes Face, associé à la boîte de cette instance, sans valeur manquante. Cette version remplace le schéma antérieur décrit comme une jointure au seul niveau image. Le contenu n'a pas été inspecté ; l'alignement des personnes et rôles avec le registre d'autorisations reste à vérifier localement. Conserver cette annotation pseudonymisée hors dépôt. |
| Revue des annotations | Rapporté | Un annotateur unique a réalisé l'annotation et un contrôle de cohérence par croisement avec le registre d'autorisations ; cela ne constitue pas une revue indépendante. Les groupes de prises de vue restent estimés à partir des noms/résolutions/configurations. Le propriétaire autorise une extraction EXIF locale limitée à date/heure et modèle d'appareil, sans GPS ; elle n'a pas été effectuée et attend l'alignement du dossier sur les 27 photos. |
| Portée visée | Décision rapportée | Le propriétaire choisit une campagne formelle limitée à la détection et aux personnes connues ; l'évaluation du FAR/open-set et la clôture E.4 complète restent ouvertes. |
| Critères limités | Proposition acceptée, non figée | Le propriétaire accepte comme candidats le rappel détection ≥90 %, zéro faux positif sur les images `NoFace` du test final (la proposition initiale portait sur 6), ≥90 % de sondes connues correctement rapprochées et zéro identité erronée. Les dénominateurs et critères seront figés après réconciliation et découpage ; aucune campagne n'a eu lieu. |
| Copies de travail dans le dépôt | Absence vérifiée aux anciens chemins | `Annotation.csv` et `02-photos-autorisations.csv` ne sont plus présents aux chemins précédemment signalés dans l'arbre de travail ; le propriétaire déclare les avoir sortis du dépôt. Leur nouvel emplacement et leur chiffrement n'ont pas été inspectés. |
| Campagne réelle | Non exécutée | Aucune photo n'a été lue, hachée ou analysée pour cette campagne ; aucune qualification n'en résulte. |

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
nouveau corpus, mais leur version et leur portée n'ont pas été vérifiées. Le
protocole, les seuils, les paramètres, la rétention et le traitement des
personnes mineures restent à valider.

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

Le harnais actuel ne prend que `--synthetic` et ne lit pas de corpus réel. Il
faudra d'abord implémenter et vérifier un chemin de campagne locale, sans noms,
photos ou identifiants dans les logs, puis le valider sur données synthétiques.
La campagne réelle n'est donc pas lançable avec le script actuel, même après
fourniture des informations ci-dessus.

Conserver sans écrasement les copies, empreintes, rapports et pièces historiques
déjà retrouvés. Toute nouvelle recette doit avoir un manifeste horodaté, les
empreintes des entrées, la version du protocole/modèle, les paramètres, les
exclusions et les sorties agrégées. Garder les photos et toute table de
correspondance hors du dépôt, des journaux et des rapports partagés. Les sorties
restent candidates et mesures agrégées seulement, sans noms ni association
persistée (FACE-029). Cette mise à jour documentaire n'a traité aucune photo.

## Séparation des jeux et harnais initial

- `scripts/face-e4-evaluation.js` n'accepte pour l'instant que le mode
  `--synthetic` et fabrique ses propres données déterministes. Il ne lit aucun
  chemin de corpus ; les modes de corpus réel et d'adjudication réelle ne sont pas
  implémentés.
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
- Un futur harnais réel devra lire exclusivement un corpus autorisé depuis un
  emplacement externe au dépôt et ne produire que des résultats agrégés ; jamais
  de photo, embedding, profil, identifiant de personne ou chemin source dans Git,
  les logs CI ou un rapport public.
- Le rapport final doit identifier l'évaluateur, la version du protocole et la
  décision produit, sans être présenté comme validation légale.
