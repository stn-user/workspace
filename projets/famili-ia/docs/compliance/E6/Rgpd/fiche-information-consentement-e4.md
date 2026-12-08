# Fiche d’information et de recueil du consentement

## Nouvelle évaluation technique E.4 — reconnaissance faciale Famili-IA

**Version 0.3 — brouillon de travail du 7 décembre 2026**
**Ne pas remettre pour signature ni utiliser pour traiter des photos.** Le
protocole, les paramètres, la conservation et le traitement de la participation
des personnes mineures ne sont pas encore arrêtés. Ce document n'est ni un avis
juridique, ni une validation de conformité, ni une preuve de consentement.

## Périmètre de la passe exploratoire actuelle

La passe exploratoire E.4 actuelle est limitée aux personnes majeures. Le
responsable du projet atteste, le 8 décembre 2026, avoir vérifié localement et
hors dépôt, dans son archive chiffrée, que chaque personne incluse est majeure
et dispose d'une fiche E.4 signée. L'agent n'a inspecté ni l'archive ni les
pièces ; cette attestation n'est ni une vérification indépendante ni un avis
juridique.

Tout éventuel corpus futur comprenant des personnes mineures est hors du
périmètre de cette passe. Les verrous FACE-009 et FACE-018 restent maintenus :
aucune donnée réelle de mineur ne sera incluse ni traitée avant l'examen
compétent et la documentation préalable du processus applicable. Ce brouillon
n'autorise pas ce traitement.

## Données de la fiche à compléter pour chaque personne

| Champ | Valeur |
|---|---|
| Version remise à la personne | À compléter après validation et gel de la fiche |
| Date de remise | À compléter pour cette personne |
| Protocole E.4 | `docs/validation/face-e4-protocol.md` — brouillon ; version finale et date à fixer |
| Responsable du projet | Propriétaire du projet Famili-IA |
| Contact pour questions ou retrait | À compléter avant remise |
| Code pseudonyme de la personne | À générer sans nom, initiales ni date de naissance |
| Catégorie d’âge | À compléter localement ; ne pas inscrire de date de naissance dans les rapports |
| Photos couvertes | Codes exacts dans une annexe conservée localement |
| Rôle(s) proposé(s) des photos | Référence, sonde connue, sonde inconnue ou aucun |
| Référence locale de la preuve de décision | À compléter et conserver séparément du dépôt |

Ne pas verser dans le dépôt les photos, signatures, noms, coordonnées, pièces
d'identité ou table reliant les codes aux personnes. Cette fiche est un modèle
vierge ; les choix ne sont jamais présélectionnés.

## 1. Objet de l’évaluation

Famili-IA prépare une évaluation technique de la détection et du rapprochement
facial. Elle vise à mesurer les limites d'un candidat de travail et à décider si
des travaux supplémentaires sont nécessaires. Elle ne constitue pas une mise en
service de la reconnaissance faciale, ne crée pas d'association dans le produit
et n'entraîne pas de modèle.

Le protocole E.4 est actuellement un brouillon. Ses seuils, sa partition des
photos et ses paramètres doivent être fixés et approuvés avant l'ouverture d'un
test réel. La personne ne doit pas signer cette fiche tant que les champs
marqués « à fixer avant remise » ne sont pas renseignés dans la version qui lui
est présentée.

## 2. Modèles et traitement envisagés

Les modèles ci-dessous sont les candidats documentés, pas des modèles qualifiés.
Leur présence dans cette fiche ne confirme pas qu'ils seront utilisés pour la
campagne :

| Rôle | Fichier candidat | Empreinte SHA-256 publiée dans le dossier | Statut |
|---|---|---|---|
| Détection de visages | `face_detection_yunet_2023mar.onnx` | `8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4` | YuNet 2023mar, candidat non qualifié |
| Représentation/rapprochement | `face_recognition_sface_2021dec.onnx` | `0ba9fbfa01b5270c96627c4ef784da859931e02f04419c829e83484087c34e79` | SFace 2021dec, candidat non qualifié |

Avant remise, vérifier les empreintes des fichiers réellement utilisés et
inscrire leur version exacte dans le manifeste de campagne. La provenance
complète des données d'entraînement n'est pas établie dans le dossier E.6.

Pour les photos et usages indiqués dans l'annexe, les opérations envisagées sont
les suivantes. **Toutes les cases sont laissées décochées jusqu'au choix libre
de la personne :**

- [ ] Détecter le nombre et l'emplacement des visages.
- [ ] Créer temporairement des recadrages faciaux.
- [ ] Calculer temporairement une représentation numérique (embedding) pour
  l'évaluation.
- [ ] Comparer des photos avec une galerie de références constituée à partir de
  photos dont l'usage comme référence a été accepté.
- [ ] Utiliser certaines photos comme sondes de personnes connues.
- [ ] Utiliser certaines photos comme sondes de personnes inconnues de la galerie.
- [ ] Produire des annotations et des mesures agrégées/pseudonymisées pour E.4.
- [ ] Autre opération précisément décrite : à compléter avant remise.

Une personne dont la photo sert à évaluer le cas « inconnu » doit également être
informée de cet usage. Elle ne sera pas ajoutée à la galerie. Aucun nom ni
identifiant directement nominatif ne doit être transmis au moteur ou figurer
dans les rapports d'évaluation. Les codes pseudonymes et la table de
correspondance restent séparés et sous contrôle local.

### Paramètres à préciser avant signature

- Version datée du protocole E.4 et version du code d'évaluation.
- Version et empreinte des modèles effectivement employés.
- Prétraitement, orientation, dimensions, seuils de détection et de rapprochement.
- Règles d'affectation des photos aux références, sondes connues, sondes inconnues,
  calibration et test indépendant.
- Annotations produites (comptage, boîtes, présence/absence, correspondances
  pseudonymisées) et méthode de résolution des désaccords.
- Nombre et codes des photos qui concernent cette personne, sans ambiguïté.

Les seuils FAR/FRR et la couverture minimale ne sont pas encore arrêtés (FACE-011).
Ils ne doivent pas être choisis après examen des résultats du test.

## 3. Environnement, accès, conservation et retrait

Les propositions ci-dessous reprennent les choix de travail du propriétaire.
Elles ne sont pas encore des règles définitives et doivent être vérifiées avant
tout recueil réel :

| Sujet | Proposition à confirmer avant remise |
|---|---|
| Environnement E.4 | Traitement local sur le PC Windows du projet. Aucun usage de la Tab A8. Un éventuel essai Android sur émulateur doit être décrit séparément avant d'y copier des photos. |
| Envoi externe | Aucun envoi de photo, recadrage, embedding, code participant ou résultat facial vers Qwen, un service d'IA ou un service cloud n'est prévu. Cette absence doit être vérifiée pour le parcours exact avant la campagne. |
| Accès | Accès envisagé limité au propriétaire du projet ; à confirmer avant remise. |
| Copies de travail | Proposition : garder les copies de travail, recadrages et embeddings seulement jusqu'à la fin de l'évaluation et la vérification du rapport, puis les supprimer. La procédure doit être testée avant de promettre cette suppression. Les originaux ne sont ni déplacés ni supprimés. |
| Annotations et résultats par personne | Les conserver seulement le temps nécessaire pour vérifier le rapport et corriger les erreurs ; la date de fin exacte reste à décider avant signature. Les codes doivent permettre d'écarter les données d'une personne d'une nouvelle analyse. |
| Formulaires signés et table P01–P05 | Proposition retenue : archive chiffrée hors du dépôt, séparée des photos ; durée de conservation et méthode de sauvegarde encore à décider avant signature. |
| Résultats agrégés | Garder une copie de travail du rapport E.4 sans noms ni codes directs ; la durée et le risque de ré-identification restent à examiner. |
| Retrait | Proposition : recevoir la demande au contact indiqué, arrêter les usages futurs, retirer les copies et annotations de travail de la personne et recalculer les résultats quand c'est possible. Ne pas supprimer les originaux ni promettre le retrait d'un rapport déjà partagé. |
| Contact | Coordonnées réelles à inscrire seulement sur chaque original local sécurisé, après choix d'un moyen effectivement consulté ; ne pas les mettre dans Git ou le chat. |
| Originaux | Ne pas supprimer ni modifier les originaux de la personne ou d'une source externe. |

**En clair, « conserver » signifie décider combien de temps chaque élément est
gardé et où.** Il faut distinguer les photos originales, les copies de travail,
les recadrages/embeddings, les annotations, le rapport final, le formulaire signé
et la liste qui relie P01–P05 aux personnes. Les copies de travail ont une
proposition de fin (après vérification du rapport) ; la durée des formulaires et
de la liste de correspondance n'est pas encore décidée.

**En clair, « retrait » signifie ce qui se passe si une personne change d'avis.**
La proposition est d'arrêter tout nouvel usage, d'enlever ses copies et
annotations des analyses futures, et de recalculer les résultats lorsque c'est
possible. Cela ne supprime pas l'original de la personne et ne permet pas de
promettre l'effacement d'une copie de rapport déjà partagée.

**En clair, le « contact » est le moyen par lequel la personne peut poser une
question ou demander l'arrêt.** Le propriétaire doit choisir une adresse ou un
numéro qu'il consulte réellement et l'inscrire sur les copies locales remises
aux personnes. Ce renseignement personnel ne doit pas être ajouté à cette copie
du dépôt.

Les identifiants de profil/référence du prototype de coffre Android sont stockés
en clair comme métadonnées. Le coffre n'est pas raccordé au parcours produit et
aucun gabarit réel ne doit lui être confié dans le cadre de cette fiche.

Les photos comportant une autre personne qui n'est pas couverte par une
autorisation documentée doivent être exclues de l'évaluation. La procédure
permettant de repérer et exclure ces cas doit être définie sans analyser
biométriquement cette personne.

## 4. Éventuel corpus futur : participation d’une personne mineure

Cette section concerne exclusivement un éventuel corpus futur ; elle ne décrit
pas la passe exploratoire actuelle, qui est limitée aux adultes. Avant tout
projet distinct comportant des personnes mineures, les verrous FACE-009 et
FACE-018 imposent que le processus applicable soit examiné et documenté. Les
questions à soumettre à un conseil compétent comprennent les accords de la
personne et de son représentant légal, l'information fournie, la manière de
recueillir la volonté de l'enfant et les règles de conservation. Ce document ne
tranche pas ces questions.

Dans ce document, « conseil compétent » signifie un avocat ou un professionnel
qualifié en protection des données, biométrie et participation de personnes
mineures, chargé d'examiner cette question. Ce n'est pas une autorisation
administrative supplémentaire que le projet aurait déjà établie comme
obligatoire. Le propriétaire assume une fonction interne de protection des
données, mais cette auto-revue n'est pas une confirmation juridique indépendante.
Ce brouillon ne répond pas lui-même à la question et n'autorise aucun traitement
concernant une personne mineure.

Ne pas ajouter une personne mineure au corpus ni traiter ses photos avant que
cette question ait été examinée et que le processus de participation soit
documenté. Les détails d'identité du représentant et les pièces de vérification,
si le processus en requiert, restent dans l'archive locale chiffrée, jamais dans
le dépôt.

## 5. Choix de la personne participante

La participation est volontaire. Le choix ci-dessous s'applique uniquement aux
photos et opérations cochées, énumérées dans l'annexe de cette fiche. Toutes les
cases restent décochées jusqu'à la décision de la personne :

- [ ] J'ai reçu la version indiquée de cette fiche, compris les opérations
  décrites et pu poser mes questions.
- [ ] J'accepte la détection et l'annotation de mes visages dans les photos
  désignées.
- [ ] J'accepte la création temporaire de recadrages et d'embeddings pour les
  opérations décrites.
- [ ] J'accepte que les photos désignées servent de références pour la galerie.
- [ ] J'accepte que les photos désignées servent de sondes de personne connue.
- [ ] J'accepte que les photos désignées servent de sondes de personne inconnue,
  sans ajout à la galerie.
- [ ] J'accepte la production des mesures agrégées/pseudonymisées décrites.
- [ ] Je refuse de participer.

Ne pas interpréter une case vide, une absence de réponse ou la remise d'une photo
comme un accord. Un refus ne doit pas être remplacé par un accord implicite.

| Champ de décision | Valeur à compléter localement |
|---|---|
| Codes exacts des photos et usages acceptés | Annexe locale |
| Décision exprimée | À compléter |
| Date de la décision | À compléter |
| Modalité et référence locale de la preuve | À compléter |
| Restrictions exprimées | À compléter |
| Nom de la personne participante | À renseigner seulement sur l'original local |
| Signature ou autre preuve de décision retenue | À compléter sur l'original local |

## 6. Signature et vérification documentaire

Cette section ne doit être utilisée qu'après la revue des points ouverts ci-dessus.
Ne pas inscrire les noms ni les signatures dans une copie du dépôt.

Pour une personne mineure, les champs de la personne appelée à autoriser la
participation ne peuvent être utilisés qu'après définition et revue du processus
par un conseil compétent. Ne pas considérer la signature de la personne
participante, d'un parent ou d'un responsable comme suffisante avant cette revue.

| Vérification | Valeur à compléter localement |
|---|---|
| Code participant pseudonyme | À compléter |
| Version exacte de la fiche remise | À compléter |
| Codes de photos et usages couverts | Annexe locale |
| Vérification de l'autorisation pour chaque personne visible | À compléter |
| Pour une personne mineure : processus validé et pièces nécessaires vérifiés | Bloqué jusqu'à revue compétente |
| Protocole, modèles, paramètres et seuils identiques à la fiche remise | À compléter |
| Nom et signature de la personne participante | Original local seulement |
| Si applicable après revue : nom, qualité et preuve de décision du représentant | Original local seulement |
| Emplacement protégé de la preuve originale | À compléter |
| Vérifié par et date | À compléter |
| Écart, restriction ou exclusion | À compléter |

## 7. Conditions de gel avant toute remise

Avant de demander une décision à une personne, le responsable du projet doit :

1. faire approuver et versionner le protocole E.4, ses seuils, le code et les
   paramètres ;
2. confirmer les fichiers modèles exacts et leurs empreintes ;
3. compléter l'environnement, les accès, la rétention, les sauvegardes, le
   retrait et les limites techniques d'effacement ;
4. établir la provenance et le statut des photos et vérifier que chaque personne
   visible est couverte par une autorisation adaptée à l'usage précis ;
5. faire examiner par un conseil compétent le processus de participation des
   personnes mineures et les autres questions juridiques ouvertes ;
6. garder séparés les originaux signés, les photos, les annotations et la table
   de correspondance ; ne publier dans Git que des modèles vierges et des preuves
   non identifiantes ;
7. vérifier techniquement le parcours local exact, l'absence de transfert externe,
   les fichiers temporaires et leur suppression avant de commencer la campagne.

La présente fiche est un brouillon préparatoire. Sa complétion ou sa signature
ne suffit pas à établir une conformité juridique ni à lever les gates E.4, E.5
ou E.6.

## 8. Exemple rempli — scénario entièrement fictif

> **Exemple pédagogique uniquement.** Le code participant, les codes photo, les
> choix, les dates et les signatures ci-dessous sont fictifs. Aucun participant,
> aucune photo ni aucun consentement réels ne sont représentés. Ne pas recopier
> ces choix comme s'ils étaient ceux d'une personne réelle. Cet exemple ne rend
> pas la fiche juridiquement valide et n'est pas prêt à être remis ou signé.

### Données d'exemple

| Champ | Exemple fictif |
|---|---|
| Version remise | `EXEMPLE-0.2` — non utilisable comme version participant |
| Date de remise | `07/12/2026` — date illustrative seulement |
| Protocole E.4 | `face-e4-protocol.md` — brouillon actuel, version et seuils non figés (**bloquant**) |
| Responsable | Propriétaire du projet Famili-IA |
| Contact | `[coordonnée de contact à compléter avant toute remise]` |
| Code participant | `P-EX-001` — identifiant fictif |
| Catégorie d'âge | Adulte — fictif ; cet exemple ne couvre pas les mineurs |
| Photos couvertes | `IMG-EX-001` et `IMG-EX-002` — codes fictifs, aucun fichier correspondant |
| Rôles | `IMG-EX-001` : référence ; `IMG-EX-002` : sonde connue |
| Preuve de décision | Aucune — exemple non signé |

### Modèles et traitement d'exemple

Les fichiers et empreintes suivants sont les candidats réellement documentés
dans le projet, mais ils ne sont **pas qualifiés** et ne sont pas déclarés comme
les modèles d'une campagne réelle :

- Détection : `face_detection_yunet_2023mar.onnx`, SHA-256
  `8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4`.
- Représentation/rapprochement : `face_recognition_sface_2021dec.onnx`,
  SHA-256
  `0ba9fbfa01b5270c96627c4ef784da859931e02f04419c829e83484087c34e79`.
- Seuils, prétraitement, paramètres et version finale du protocole : non arrêtés
  (**bloquants avant tout recueil réel**).

Choix fictifs, uniquement pour illustrer la présentation des cases :

- [x] Détecter le nombre et l'emplacement des visages.
- [x] Créer temporairement des recadrages faciaux.
- [x] Calculer temporairement un embedding pour l'évaluation.
- [x] Comparer les photos désignées avec une galerie.
- [x] Utiliser `IMG-EX-001` comme référence.
- [x] Utiliser `IMG-EX-002` comme sonde connue.
- [ ] Utiliser une photo comme sonde inconnue — non inclus dans cet exemple.
- [x] Produire des mesures agrégées/pseudonymisées.
- [ ] Autre opération.

### Environnement et limites d'exemple

- Environnement proposé : PC local Windows ; aucun essai réel sur émulateur dans
  cet exemple. Un essai Android distinct exigerait un protocole et une information
  adaptés avant d'y copier des photos.
- Envoi externe : aucun envoi à Qwen ou à un service externe n'est prévu ; cette
  absence doit être vérifiée techniquement pour le parcours exact.
- Accès : propriétaire du projet seulement — valeur d'exemple à confirmer par
  inventaire réel des accès.
- Conservation des photos, dérivés, annotations et rapports : **non définie** ;
  ne pas signer avant qu'une durée, un emplacement et une procédure de retrait
  soient arrêtés et vérifiés.
- Retrait et contact : **incomplets** ; les coordonnées, le mode de demande et le
  traitement des résultats déjà agrégés restent à définir.
- Aucune association nominative n'est créée et aucun modèle n'est entraîné dans
  le scénario décrit. Le coffre Android n'est pas raccordé au parcours produit.

### Choix et preuve fictifs

- [x] La personne fictive accepte uniquement les opérations et les codes photo
  listés dans cet exemple.
- [ ] La personne fictive accepte l'usage comme sonde inconnue.
- [ ] Refus.
- Date de décision : `07/12/2026` — valeur fictive.
- Signature/preuve : **aucune** ; exemple non signé.
- Vérification par le responsable : **non effectuée**.

Cet exemple montre comment décrire un périmètre précis, mais les éléments marqués
**bloquants** empêchent de l'utiliser pour recueillir un accord réel. Pour une
personne mineure, ne pas adapter cet exemple avant la revue compétente du
processus applicable.

## Historique des versions

| Version | Date | Modification |
|---|---|---|
| 0.1 | 07/12/2026 | Création du modèle vierge préparatoire. |
| 0.2 | 07/12/2026 | Ajout d'un exemple rempli avec des codes, choix et dates entièrement fictifs. |
| 0.3 | 07/12/2026 | Explication simple de la conservation, du retrait et du contact ; ajout des choix provisoires de rangement et des fiches individuelles P01–P05. |
