# Reconnaissance faciale — architecture cible proposée

## Statut et périmètre

Ce document décrit une cible d'architecture demandée pour une éventuelle fonction
familiale locale. **Il ne décrit pas une fonction déjà livrée et n'autorise pas à
lui seul son implémentation avec des données réelles ou sa mise en marché.**
L'application ne raccorde actuellement aucun détecteur facial ni modèle d'embeddings
à un pipeline photo. Le contrat
(`face-engine-contract.js`), le rapprochement (`face-matching.js`), l'orchestrateur
(`face-analysis-task.js`) et le worker synthétique (`synthetic-face-analysis.js`)
restent testés avec des fixtures sans pixels. Un adaptateur réel isolé
(`face-onnx-engine.js`) exécute YuNet/SFace par ONNX Runtime Web WASM ; ses tests
utilisent uniquement des pixels RGBA générés et les poids présents sous
`tests/fixtures/face-models/`. Il n'accède ni aux photos de l'application ni aux
fiches familiales et ne stocke aucun vecteur. Un worker isolé
(`face-onnx-analysis.worker.js`) utilise maintenant l'adaptateur ; seul son test E2E
le démarre via `face-onnx-analysis.js`, sans appel depuis l'application. Le client
gère l'initialisation, les requêtes séquentielles, les erreurs, l'annulation par
terminaison du worker et sa fermeture. Modèles et pixels sont transférés au worker :
leurs buffers sont détachés côté appelant. Le worker reçoit les références pour la
seule analyse en cours, ne renvoie pas d'embeddings et ne persiste rien. Son E2E
utilise des pixels synthétiques sans profil, donc les détections restent inconnues.
Le build Vite a été revérifié après l'ajout du client ; il n'embarque ni le client,
ni le worker, ni les poids ni ONNX Runtime, puisque rien ne les importe dans
l'application.
Un worker distinct réservé au harnais E2E continue de tester le rapprochement synthétique.
Un lot E2E de 50 images RGBA synthétiques a été traité séquentiellement dans
Chromium à partir d'une source asynchrone qui génère chaque image à la demande ;
`face-analysis-task.js` reçoit le total déclaré et ne demande l'élément suivant
qu'après la fin du précédent. Les 50 résultats ont été reçus et la progression a
atteint 50/50. Le premier
élément est une image large avec deux motifs faciaux procéduraux ; au seuil test-only
0,3, YuNet retourne deux détections dont les embeddings sont calculés par SFace.
Pour l'ensemble du lot, SFace ne reçoit que les visages effectivement retournés par
YuNet et les comptes de détections et d'embeddings finis concordent. Le navigateur
n'a effectué aucune requête externe. Le même worker vérifie ensuite l'annulation
entre deux éléments après une analyse positive : le suivant ne démarre pas et le
worker se ferme proprement. Ce premier scénario ne teste que l'annulation entre
éléments. Un scénario distinct
annule après le message émis au lancement de YuNet : le test termine alors le worker
et ne reçoit aucun résultat. Cela ne démontre pas que l'AbortSignal interrompt
coopérativement un appel ONNX en cours.
Pour l'image positive, le worker passe aussi un embedding SFace au rapprochement avec
une référence synthétique temporaire et des seuils explicites propres au test ; il
vérifie la proposition à confirmer, le statut « inconnu » sans référence et le rejet
ambigu de deux références égales. Les vecteurs restent dans le worker. Ce contrôle
valide le raccordement mécanique, pas la qualité du seuil ni la reconnaissance d'une
identité réelle.
Ces essais ne valident ni la détection sur des visages réels, ni la qualité biométrique,
ni les performances sur un appareil cible.
Le décodage des photos, le raccordement à l'application et les mesures sur appareils
restent à faire. Le score maximal par profil et les seuils de rapprochement restent
non qualifiés ; aucun résultat synthétique ne vaut validation biométrique.

Contraintes produit données par l'utilisateur :

- calcul facial exclusivement sur l'appareil ; aucune photo, aucun visage, vecteur
 ou résultat d'identité envoyé à un service d'IA, stocké dans le cloud ou synchronisé ;
- OneDrive et Dropbox peuvent être des sources de photos : la lecture de leurs octets
 pour l'analyse serait une opération nouvelle, avec opt-in facial par session ; les
 octets seraient transférés au terminal puis traités localement, jamais téléversés ;
- analyse déclenchée et annulable par l'utilisateur, sans caméra active ni analyse
 faciale silencieuse en arrière-plan ;
- seuls les profils inscrits avec photo de référence peuvent recevoir une proposition
 nominative ; tout visage non rapproché ou ambigu reste « inconnu » et n'est pas
 associé automatiquement ;
- les photos de profil ne valent pas consentement au traitement biométrique ; les
 personnes concernées, les mineurs, les visiteurs et les visages inconnus restent
 soumis au cadrage E.6 avant tout essai réel ;
- photos familiales autorisées, pas d'images de lieux publics ni de vidéos ;
- sur Android, ne pas imposer de plafond applicatif de cinq photos par sélection ou
  par tâche. Accepter les sélections successives dans une même tâche si le sélecteur
  ou la plateforme limite un appel ; traiter la file progressivement avec un worker
  non bloquant et une mémoire bornée, sans élargir les permissions.

Ces contraintes sont reprises ici comme exigences de conception. « Usage familial
privé » ne constitue pas à lui seul une conclusion sur les licences, la protection
des données ou les rôles juridiques d'une application commerciale en France/UE.
Ces sujets restent à valider séparément, comme indiqué dans le [plan E.4–E.6](../../DEVELOPPEMENT_PLAN.md).

**Décision utilisateur du 2 décembre 2026 :** YuNet 2023mar + SFace 2021dec est
retenu comme candidat ; EdgeFace est écarté de ce candidat. Cette décision ne clôt
pas E.4, E.5 ou E.6 et n'autorise ni données réelles ni intégration produit. Le POC
actuel reste isolé et synthétique.

## Runtime choisi et limites du prototype

**Décision utilisateur du 2 décembre 2026 :** ONNX Runtime Web avec WASM comme
fournisseur de base ; WebGPU n'est pas activé. OpenCV.js avec DNN n'a pas été retenu.
Le runtime et l'adaptateur peuvent être testés isolément, sans autoriser l'analyse
de photos personnelles, l'enrôlement ou le raccordement produit.

| Option | Avantages | Coûts et vérifications requises |
|---|---|---|
| ONNX Runtime Web, WASM requis et WebGPU facultatif — retenu | Même API JavaScript pour les deux modèles ; le WASM est exercé en Node et dans Chromium. Un adaptateur isolé couvre le pré/post-traitement YuNet, l'alignement SFace et la sortie d'embedding sur pixels synthétiques. | Raccorder dans le worker applicatif et mesurer mémoire, temps de démarrage, inférence et taille hors ligne sur les cibles réelles ; la disponibilité de WebGPU ne peut pas être supposée. |
| OpenCV.js avec DNN | OpenCV documente l'exécution de réseaux DNN dans le navigateur, ce qui peut réduire le code d'intégration d'opérations d'image usuelles. | Vérifier qu'une version/build précise expose les opérateurs et capacités ONNX nécessaires à YuNet et SFace ; l'exemple DNN officiel ne qualifie pas ces deux modèles ni leurs API de haut niveau en JavaScript. Mesurer aussi la taille, les performances et la distribution hors ligne. |

Références : [matrice officielle des fournisseurs ONNX Runtime Web](https://onnxruntime.ai/docs/get-started/with-javascript/web.html) ;
[guide officiel OpenCV.js DNN](https://docs.opencv.org/4.11.0/d5/d86/tutorial_dnn_javascript.html).

**Vérifications effectuées le 2 décembre 2026 :** les métadonnées npm indiquent
`onnxruntime-web` 1.31.1, licence MIT, et 150 622 959 octets décompressés pour le
paquet complet. Cette taille n'est pas celle du build livré : la sortie Vite et la
taille des ressources WASM effectivement distribuées restent à mesurer. La
documentation officielle liste WASM CPU sur Chrome Android et WebGPU seulement sur
des versions de Chromium données ; le prototype doit donc garder WASM comme chemin
de base et ne pas supposer WebGPU sur les appareils visés.

Les fichiers candidats sont identifiés dans OpenCV Zoo au commit
`48b10fa505aeb51fbd127fc60a5c660040e823b7` : YuNet 2023mar (232 589 octets,
SHA-256 `8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4` ;
licence du dossier : MIT) et SFace 2021dec (38 696 353 octets,
SHA-256 `0ba9fbfa01b5270c96627c4ef784da859931e02f04419c829e83484087c34e79` ;
licence du dossier : Apache 2.0). Le total des poids est d'environ 38,9 Mo
(décimal), à ajouter au coût réel du runtime après mesure. Voir les
[notes YuNet du commit retenu](https://github.com/opencv/opencv_zoo/blob/48b10fa505aeb51fbd127fc60a5c660040e823b7/models/face_detection_yunet/README.md)
et les [notes SFace du même commit](https://github.com/opencv/opencv_zoo/blob/48b10fa505aeb51fbd127fc60a5c660040e823b7/models/face_recognition_sface/README.md).
Ces licences sont celles annoncées pour les dossiers de modèles ; elles ne
constituent pas une revue juridique de la chaîne de droits ni des données
d'entraînement. La provenance et les conditions de distribution restent à valider
dans E.6. Le paquet est ajouté au manifeste et les poids sont présents uniquement
dans `tests/fixtures/face-models/`, hors de `public/`. La suite ciblée de 22 tests
unitaires couvre le contrat, l'orchestration, le rapprochement et l'adaptateur ; les
tests moteur utilisent uniquement des pixels générés et vérifient les SHA-256 épinglés.
Le test unitaire de détection couvre deux motifs faciaux générés dans une image large,
leur placement dans les moitiés horizontales attendues et les embeddings SFace issus
des points détectés. L'E2E Chromium charge les modèles dans un worker de test, inclut
ces deux détections réelles du moteur dans le lot séquentiel de 50 et vérifie leurs
embeddings finis. Le premier embedding est transmis au helper de rapprochement avec
une référence synthétique temporaire : le test vérifie la proposition à confirmer,
le résultat « inconnu » sans référence et l'ambiguïté lorsque deux références égales
sont fournies. Les vecteurs ne quittent pas le worker ; les seuils sont propres au
test et ne qualifient pas le modèle. Il couvre aussi
l'annulation entre éléments et la fermeture du worker après un résultat positif. Un
second worker est terminé après le démarrage de l'appel YuNet ; aucun résultat n'est
reçu, sans valider l'interruption coopérative d'une inférence par ONNX Runtime. Les
deux E2E du worker synthétique précédent passent également, sans requête vers un
hôte externe. Un E2E utilise `face-onnx-analysis.js` pour initialiser
`face-onnx-analysis.worker.js`, transférer les modèles des fixtures et analyser une
image synthétique sans profil ; il vérifie les deux détections, le statut « inconnu »
et l'absence d'embeddings dans la réponse. Il vérifie aussi qu'une annulation
transmise au client rejette avec `AbortError` et arrête le worker. Le build Vite
réussit et son dossier de sortie ne contient ni le client, ni le worker, ni les
modèles, ni ONNX Runtime. Aucun test sur appareil ni mesure de distribution de
l'adaptateur intégré n'a été effectué.
Pendant l'initialisation, ORT émet des avertissements non bloquants sur des
initializers également déclarés comme entrées du graphe ; le runtime indique que
cela peut empêcher certaines optimisations. La performance n'est pas qualifiée.
Le build Vite vérifié avant l'ajout du worker n'embarque ni les poids ni les
ressources ORT. Aucun build n'a vérifié la distribution depuis cet ajout, et le
worker n'est importé par aucun parcours applicatif. Aucun test sur appareil ni mesure
de distribution de l'adaptateur intégré n'a été effectué.

## Légende

- **Existant** : capacité constatée dans le dépôt.
- **Étudié** : mesuré dans un banc local temporaire seulement.
- **À construire** : composant absent de l'application.
- **À décider** : choix de conception ou de conformité non arrêté.

## Schéma global

```mermaid
flowchart TB
    U["Utilisateur<br/>action volontaire"]
    WEB["Sélecteur local Web<br/>fichiers choisis"]
    AND["Sélecteur photo Android<br/>JPEG/PNG, pas de plafond produit de 5<br/>limites natives respectées"]
    CLOUD["OneDrive/Dropbox<br/>« Tout indexer » autorisé par l'utilisateur"]
    PROFILE["À construire<br/>profil familial + photo(s) de référence<br/>autorisation séparée de l'inscription"]
    GATE["À construire<br/>information, opt-in facial par session,<br/>portée, consentement et limites"]
    FILE["Photo locale ou octets cloud lus<br/>sur l'appareil pour cette opération"]
    DECODE["À construire<br/>décodage local, orientation et taille bornée<br/>ne pas analyser la vignette"]
    WORKER["Prototype présent<br/>worker YuNet/SFace isolé + worker fictif<br/>aucun raccordement au parcours photo"]
    DETECT["Candidat étudié<br/>YuNet — détection et points faciaux"]
    ALIGN["Candidat étudié<br/>alignement SFace"]
    MODEL["Candidat actuel<br/>YuNet 2023mar + SFace 2021dec<br/>ou moteur alternatif à licence vérifiée"]
    PROVIDER["Contrat, faux moteur et adaptateur ORT présents<br/>worker YuNet/SFace isolé, démarré par E2E<br/>pas de raccordement photo applicatif"]
    REF["Photo(s) de référence<br/>stockage local du profil à définir"]
    REFEMBED["Embedding(s) de profil<br/>persistants, uniquement pour l'inscription"]
    VAULT["Cible à construire<br/>coffre biométrique local chiffré<br/>clés, accès, rétention et purge à concevoir<br/>hors exports et synchronisation"]
    EMBED["Vecteurs des visages analysés<br/>temporaires en mémoire"]
    MATCH["À construire<br/>comparaison 1:N avec profils inscrits<br/>non-match/ambigu = « inconnu »"]
    REVIEW["À construire<br/>revue humaine : confirmer, rejeter,<br/>inconnu, corriger, séparer, annuler"]
    EPHEMERAL["Résultats temporaires<br/>mémoire de l'opération"]
    ANNOT["Après confirmation explicite<br/>association photo-personne saisie par l'utilisateur"]
    FACTS["Existant<br/>photoAnnotations / photoFacts"]
    INDEX["Existant<br/>document-index et recherche photo"]
    UI["Existant<br/>recherche Moments de vie / vues photo"]
    DELETE["À construire<br/>purge des références/gabarits et associations<br/>sans supprimer les originaux"]
    QWEN["Qwen texte<br/>reste hors du pipeline image et biométrique"]
    MODELDIST["À décider<br/>modèles présents localement<br/>ou acquisition distincte et informée"]

    U --> WEB
    U --> AND
    WEB --> GATE
    AND --> GATE
    CLOUD --> GATE
    GATE --> FILE
    FILE --> DECODE --> WORKER --> DETECT --> ALIGN --> EMBED
    PROFILE --> REF --> PROVIDER --> REFEMBED --> VAULT
    MODEL --> DETECT
    MODEL --> ALIGN
    MODEL --> EMBED
    MODEL --> PROVIDER
    MODELDIST -. "modèle local avant analyse" .-> MODEL
    EMBED --> MATCH
    VAULT --> MATCH
    MATCH --> EPHEMERAL --> REVIEW
    REVIEW -->|"accepté par la personne"| ANNOT --> FACTS --> INDEX --> UI
    REVIEW -->|"rejeté / inconnu"| EPHEMERAL
    DELETE -. "nettoyage requis" .-> REF
    DELETE -. "nettoyage requis" .-> VAULT
    DELETE -. "nettoyage existant à étendre" .-> FACTS
```

Le téléchargement éventuel des poids reste distinct de l'inférence. Pour OneDrive et
Dropbox, le périmètre demandé est celui des photos découvertes par « Tout indexer »,
mais leur lecture faciale devra demander un opt-in distinct, afficher sa portée,
être bornée et annulable. Les requêtes réseau sont limitées à la source choisie ; les
modèles ne transmettent aucun contenu. Google Drive et ses portées restent un parcours
distinct, sans élargissement implicite. Les poids et dépendances doivent être présents
localement avant une session sans réseau.

Le coffre est une cible, pas une capacité existante. Il ne contient que les embeddings
des photos de référence des profils ; les embeddings des visages trouvés dans les
photos analysées restent temporaires. Le mécanisme de chiffrement, la protection des
clés, l'accès local, les migrations et la purge doivent être conçus et vérifiés avant
toute donnée réelle. Une photo ajoutée à un profil ne constitue pas à elle seule une
autorisation biométrique. La recherche d'une personne à un âge donné dépend de dates
de naissance et de prise de vue suffisamment fiables ; le moteur facial n'est pas un
estimateur d'âge.

## Capacités réelles et raccordements envisagés

| Étape | État observé | Cible fonctionnelle |
|---|---|---|
| Profils | Profil courant et proches : nom, initiales/avatar texte et données de fiche ; aucune photo faciale de référence n'est prévue dans le formulaire actuel. | Ajouter une ou plusieurs références par profil, un état d'autorisation séparé et un retrait explicite. La photo ne vaut pas consentement. |
| Sélection et sources | Web : choix explicite de fichiers. Android : Photo Picker, actuellement limité à cinq JPEG/PNG par appel. OneDrive/Dropbox peuvent parcourir un compte autorisé, mais leurs photos sont actuellement en métadonnées seules ; Google Drive conserve son sélecteur explicite. | Aucun plafond applicatif de cinq photos par tâche Android : accepter un ensemble plus large, en ajoutant des sélections successives à la même tâche si le sélecteur ou la plateforme limite un appel. Traiter progressivement avec mémoire bornée, progression, annulation et erreurs explicites ; mesurer sur Android physique 4 Go. Pour OneDrive/Dropbox, lire les octets des photos trouvées par « Tout indexer » seulement après opt-in facial distinct ; ne pas élargir les portées sans décision dédiée. |
| Accès aux pixels | L'import conserve des métadonnées et une vignette, pas le fichier original ; les vignettes ne conviennent pas au calcul d'identité. | Charger les octets originaux sélectionnés/téléchargés dans un traitement borné et temporaire ; jamais analyser une vignette ni conserver une copie cloud par défaut. |
| Analyse | `face-onnx-engine.js` exécute les poids YuNet 2023mar et SFace 2021dec avec ONNX Runtime Web 1.31.1 en WASM ; les modèles et notices restent dans les fixtures de test. `face-onnx-analysis.worker.js` reçoit modèles et pixels par messages ; il n'est démarré que par son E2E synthétique, sans profil, sans persistance et sans renvoyer les embeddings. `face-analysis-task.js` accepte des sources asynchrones à total déclaré ; le lot E2E génère ainsi les pixels séquentiellement, sans préconstruire 50 images. Aucun raccordement au décodeur photo ou appel applicatif ; le build n'a pas été relancé depuis l'ajout du worker. | Le worker reste à intégrer dans un parcours local annulable avec erreurs explicites, puis à mesurer (mémoire, démarrage, inférence, taille hors ligne) sur les plateformes visées avant toute donnée réelle. YuNet+SFace demeure un candidat ; seuils et qualité non qualifiés. |
| Rapprochement | `photoAnnotations.personIds` représente des associations manuelles ; aucun détecteur, vecteur facial ou traitement des photos n'est intégré aux parcours de l'application. Le worker E2E utilise un embedding SFace sur une référence synthétique temporaire et vérifie les cas sans référence et ambigus ; les vecteurs ne quittent pas le worker. Les prototypes ne sont raccordés ni aux photos utilisateur ni aux fiches familiales. | Comparer les vecteurs temporaires aux seuls profils enrôlés ; non-match et ambiguïté restent « inconnu ». Une association photo-personne n'est enregistrée qu'après confirmation humaine. |
| Persistance et suppression | Aucun coffre biométrique n'existe. `deleteDocument` supprime la fiche ; l'original utilisateur n'est pas supprimé par l'application. | Coffre biométrique local chiffré pour les seuls embeddings de référence, hors exports/synchronisation ; design de clés, accès, rétention, migration et purge requis. Supprimer gabarits au retrait/changement de référence et associations à la demande, sans supprimer les originaux. |
| Recherche par âge | Recherche photo actuelle fondée sur métadonnées et annotations ; [Qwen](./assistant-evaluation.md) n'analyse pas les pixels. | Une requête comme « à deux ans » doit reposer sur dates de naissance et de prise de vue/annotations fiables, pas sur une estimation d'âge faciale. Qwen ne reçoit ni photo, ni recadrage, ni vecteur. |

Les raccordements existants se trouvent notamment dans
[`native-photo-picker.js`](../../native-photo-picker.js),
[`photo-thumbnails.js`](../../photo-thumbnails.js),
[`photo-annotations.js`](../../photo-annotations.js),
[`photo-facts.js`](../../photo-facts.js),
[`document-index.js`](../../document-index.js) et
[`state.js`](../../state.js). Leur présence ne signifie pas que le pipeline facial,
le consentement facial ou le nettoyage d'un index biométrique existent déjà.
Pour les limites d'accès aux photos et l'absence d'originaux conservés, voir aussi
[Intégration et accès aux fichiers locaux](./integration.md) et
[Conception Galerie et Journal de bord](./phase-15-photo-gallery-design.md).

## Lots d'intégration proposés

1. **Cadrer les personnes et le traitement avant des données réelles :** définir
   l'autorisation distincte par personne, le cas des mineurs et visiteurs, les
   visages inconnus, l'activation par session, le retrait et l'AIPD. Une photo de
   profil ou l'import d'une source ne vaut pas accord biométrique.
2. **Concevoir le coffre :** définir menace, chiffrement et protection des clés par
   plateforme, contrôle d'accès, données exportées ou exclues, versions, migration,
   durée et tests de purge. N'écrire aucun embedding dans le stockage applicatif
   ordinaire avant cette décision.
3. **Définir un contrat moteur remplaçable :** le contrat détection/embeddings est
   présent dans `face-engine-contract.js` et testé avec un faux moteur synthétique.
   Le faux moteur l'exerce dans le worker sur des fixtures sans pixels. Un premier
   adaptateur ONNX YuNet/SFace est testé sur des pixels générés. Un worker isolé
   reçoit les poids par message local et est démarré par un E2E sans profil ; il
   renvoie des détections/statuts, jamais d'embeddings. Il reste à raccorder ce module
   au parcours applicatif et à mesurer erreurs, annulation et ressources avant tout
   traitement réel.
4. **Créer l'enrôlement de profil :** photo(s) de référence conservées localement,
   autorisation distincte, embeddings de référence dans le coffre ; changement ou
   retrait d'une référence invalide et purge ses gabarits.
5. **Construire le parcours de rapprochement :** octets originaux, worker local
   borné, embeddings temporaires des visages détectés, comparaison aux profils
   enrôlés, réponse « inconnu » en cas d'absence/ambiguïté, puis confirmation
   manuelle avant l'association persistée.
6. **Raccorder les sources :** pour OneDrive/Dropbox, opt-in facial séparé à chaque
   session « Tout indexer », lecture limitée aux photos de l'opération, calcul local,
   taille/volume bornés, progression, arrêt et erreurs ; pas d'upload, de
   synchronisation biométrique ou de scan appli fermée. Google Drive reste un
   parcours séparé tant que son accès photo exact n'est pas validé.
7. **Évaluer E.4 :** séparer images de référence, calibration et test tenu à l'écart ;
   supprimer doublons/rafales entre ensembles. Mesurer détection, FAR/FRR, précision
   d'identification 1:N, faux profils, abstention sur inconnus, conditions et
   intervalles d'incertitude. Calibrer puis figer le seuil avant le test final ;
   les paires d'une même photo/personne ne sont pas des observations indépendantes.
8. **Valider E.5/E.6 avant activation réelle :** mesures intégrées sur Windows et
   Android physique 4 Go, dont une tâche d'au moins 50 photos synthétiques traitée
   progressivement sans plafond applicatif fixe de cinq ; revue de licence du moteur
   exact, consentement/AIPD et vérification de la purge. Aucun résultat synthétique ne
   qualifie la qualité biométrique sur des personnes réelles.

## Portes de validation avant une version commerciale

- Les licences exactes des poids YuNet/SFace distribués, leurs notices et la
  provenance des poids sources sont suffisamment documentées ; l'incertitude
  EdgeFace ne concerne le produit que si ce modèle est réintroduit.
- Les risques et obligations France/UE, dont l'AIPD mentionnée par la CNIL pour un
  projet de reconnaissance faciale, sont évalués pour le produit réel. Le présent
  schéma n'est pas un avis juridique.
- L'expérience n'attribue pas automatiquement une identité et permet de corriger
  les erreurs sans supprimer les originaux.
- Le coffre biométrique est protégé, séparé du stockage ordinaire, exclu des exports
  et synchronisations, et sa purge a été vérifiée sur chaque plateforme.
- Les résultats E.4 sont revus sur un jeu indépendant ; les ressources E.5 sont
  mesurées sur les appareils réellement ciblés.

**État des cases :** E.4, E.5 et E.6 restent ouvertes dans le plan. Ce document est
une proposition d'architecture ; il ne valide ni le modèle, ni le stockage
biométrique, ni la conformité du produit.
