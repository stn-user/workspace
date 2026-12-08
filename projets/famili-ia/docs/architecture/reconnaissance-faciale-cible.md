# Reconnaissance faciale — architecture cible proposée

## Statut et périmètre

Ce document décrit une cible d'architecture demandée pour une éventuelle fonction
familiale locale. **Il ne constitue ni une qualification, ni une autorisation de
traitement réel, ni un avis juridique ou de mise en marché.**
Le produit standard garde le traitement facial désactivé. Le build dédié
`npm run build:face-test` raccorde le worker et le coffre Android, persiste les
gabarits de référence et les associations confirmées par l'utilisateur, et permet
leur purge ; il n'est pas activé dans le build standard ou de production. Il reste
expérimental et non qualifié, réservé aux fixtures synthétiques, avec accord par
tâche, exclusion des mineurs et FACE-021 (référence plein cadre à visage unique).
Les suggestions montrent les trois meilleurs scores bruts au plus, mais aucune
association n'est écrite sans confirmation humaine. E.4 reste ouverte : aucune
qualification ni FAR n'est revendiqué, et FACE-030 n'est pas modifiée. Le build de
test ne valide ni le fournisseur Android ni les portes E.4/E.5/E.6, et n'autorise
pas de données réelles.
Un parcours QA E.5 distinct intègre le worker
ONNX et les modèles YuNet/SFace sur des fixtures synthétiques ; il ne constitue
pas un parcours produit et ne produit ni association nominative ni persistance. Le contrat
(`face-engine-contract.js`), le rapprochement (`face-matching.js`), l'orchestrateur
(`face-analysis-task.js`) et le worker synthétique (`synthetic-face-analysis.js`)
restent testés avec des fixtures sans pixels. Un adaptateur réel isolé
(`face-onnx-engine.js`) exécute YuNet/SFace par ONNX Runtime Web WASM ; ses tests
utilisent uniquement des pixels RGBA générés et les poids présents sous
`tests/fixtures/face-models/`. Il n'accède ni aux photos de l'application ni aux
fiches familiales et ne stocke aucun vecteur. Un worker isolé
(`face-onnx-analysis.worker.js`) utilise maintenant l'adaptateur. Le test E2E et
le parcours QA E.5 peuvent le démarrer ; le produit standard ne l'appelle pas. Le client
gère l'initialisation, les requêtes séquentielles, les erreurs, l'annulation par
terminaison du worker et sa fermeture. Modèles et pixels sont transférés au worker :
leurs buffers sont détachés côté appelant. Le worker reçoit les références pour la
seule analyse en cours, ne renvoie pas d'embeddings et ne persiste rien. Son E2E
utilise un lot paresseux de 50 images synthétiques via `face-analysis-task.js` ; sans
profil, les deux détections du premier élément restent inconnues.
L'E2E vérifie aussi que les buffers des modèles et de chaque image sont détachés
avant de générer l'image suivante. Cela valide le transfert séquentiel, pas une
mesure de mémoire maximale ni un test sur appareil.
Le build standard exclut le client, le worker, les poids et ONNX Runtime. Le build
`face-test` et le build QA E.5 les embarquent explicitement depuis les fixtures
locales vérifiées par SHA-256 ; `face-test` est un profil Android dédié, non activé
en production, et le parcours QA E.5 reste sans coffre ni association. Leurs
artefacts et
ses limites sont décrits dans le [protocole E.5](../validation/face-e5-protocol.md).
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

### Preuves d'isolement du parcours produit standard — 4 décembre 2026

Le prototype réellement présent, mais exclu du graphe de dépendances produit, comprend
`face-engine-contract.js`, `face-matching.js`, `face-analysis-task.js`,
`synthetic-face-engine.js`, `synthetic-face-analysis.js`,
`synthetic-face-analysis.worker.js`, `face-onnx-engine.js`,
`face-onnx-analysis.js` et `face-onnx-analysis.worker.js`. Les poids
`face_detection_yunet_2023mar.onnx` et `face_recognition_sface_2021dec.onnx` sont
uniquement dans `tests/fixtures/face-models/`. Les harnesses correspondants sont sous
`tests/e2e/` et ne sont pas des entrées de l'application. La présence d'ONNX Runtime
Web dans les dépendances npm ne le place pas dans le bundle de production.

Preuves sur le même état du code :

- Le test `tests/e2e/application.spec.js` parcourt les 11 routes standard. Il observe
  les Web Workers et les requêtes vers les modules, moteurs et poids faciaux ; résultat
  : aucun worker ni asset facial demandé (1/1 test réussi).
- `npm run build` réussit. La recherche dans `dist/` ne trouve aucun marqueur de
  client/worker/moteur facial, de modèle YuNet/SFace ni d'ONNX Runtime.
- L'APK Debug courant (`android/app/build/outputs/apk/debug/app-debug.apk`) a passé
  `:app:assembleDebug` avec Gradle 8.14.3 hors ligne. Son archive ne contient aucune
  entrée dont le nom correspond aux modules/modèles faciaux ou à l'extension `.onnx`,
  et aucun de ses JavaScript embarqués ne contient les marqueurs du prototype, des
  modèles ou d'ONNX Runtime.

**Statut : build standard sans prototype ; profil `face-test` dédié.** Aucun
parcours utilisateur standard ne déclenche le prototype ni ne l'inclut dans le
build standard Web/Android. Le profil de test explicite raccorde le parcours au
coffre Android et persiste uniquement les gabarits et associations confirmées ;
il reste désactivé en production. Cela ne qualifie pas les modèles et ne ferme
pas E.4, E.5 ou E.6.

Ces essais ne valident ni la détection sur des visages réels, ni la qualité biométrique,
ni les performances sur un appareil cible.
Une mesure exploratoire d'une seule exécution du même E2E sur Windows, avec le serveur
Vite local et Chromium headless, a relevé 96,6 ms pour charger les modèles locaux,
684 ms pour initialiser le worker/ORT, 2 354,1 ms pour le lot de 50 (47,1 ms/image)
et 208,5 ms jusqu'au premier résultat. Sur la page de test sans interface, la sonde
`requestAnimationFrame` a recueilli 140 intervalles, p95/max 16,8 ms. `performance.memory`
a indiqué 15 Mio de tas JS avant et après, arrondis au Mio et hors mémoire WASM/native.
Un échantillonnage Windows toutes les 100 ms des nouveaux processus `chrome*` a observé
au plus 814,4 Mio de working set cumulé et 660,6 Mio de mémoire privée cumulée, sur
quatre processus au maximum. Ces valeurs ne sont ni un pic garanti ni une mesure de
l'application intégrée ; la sonde sur page sans interface ne prouve pas la fluidité
utilisateur. Ce relevé unique n'est pas représentatif d'une campagne de performance.
Une mesure exploratoire a ensuite été faite sur l'AVD `FamiliIA_API36` (Android 16,
API 36, x86_64, RAM configurée à 4 Gio, `MemTotal` 4 013 816 kB) dans le WebView Shell
Chromium 133.0.6943.137, pas dans l'APK Famili-IA. Sur le même lot paresseux de
50 images synthétiques, le chargement des modèles a pris 4 234,2 ms, l'initialisation
worker/ORT 4 314,7 ms, le lot 4 227,2 ms (84,5 ms/image) et le premier résultat
480,6 ms. Les 50 résultats et buffers transférés ont été vérifiés ; les deux visages
du premier élément sont restés « unknown » sans profil, puis l'annulation après le
premier résultat a produit `AbortError` sans générer l'élément suivant.
Sur le document sans interface, la sonde `requestAnimationFrame` a recueilli
243 intervalles (p95 16,8 ms, maximum 50 ms). `performance.memory` a rapporté
10 Mio de tas JS avant et après, hors mémoire native/WASM. `ps`, échantillonné toutes
les 500 ms, a mesuré un RSS cumulé maximal de 256 132 kB (~250,1 Mio) pour un processus ;
`dumpsys meminfo` a rapporté un PSS de 82 732 kB avant et 83 180 kB après. Le contexte
WebView a été placé hors réseau après le chargement local des modèles et l'initialisation ;
aucune requête externe n'a été observée pendant la mesure.
Un précontrôle distinct depuis la page d'accueil de l'application avait néanmoins
chargé trois scripts Google (`accounts.google.com` et `apis.google.com`) ; le WebView
a été arrêté avant l'analyse, puis remplacé par le document local inerte. Aucun pixel
photo, embedding ou poids de modèle n'a été envoyé à ces hôtes, mais ces requêtes
peuvent exposer des métadonnées de connexion. Ne pas utiliser la page d'accueil pour
rejouer ce banc tant que ces chargements n'ont pas été cadrés.
Une mesure physique exploratoire a ensuite été faite le 3 décembre 2026 sur une
Galaxy Tab A8 SM-X200 (Spreadtrum T618, ARM64, Android 14/API 34, `MemTotal`
3 567 112 kB). Le test tournait dans Chrome 152.0.7977.76, pas dans le fournisseur
Android System WebView installé (158.0.8127.46), l'APK ou l'application Famili-IA.
Via une page vierge du serveur Vite local, limitée aux origines locales par CSP, trois
lots de 50 images synthétiques ont été traités : 50/50 résultats par lot, buffers
transférés, deux visages « unknown » sans profils ni embeddings exposés et annulation
après le premier résultat (`AbortError`, un seul élément généré). Selon le passage,
le chargement des modèles a pris 157–1 179,8 ms, l'initialisation worker/ORT
3 221,1–4 800,2 ms, le lot 16 114,6–17 452,2 ms (322,3–349 ms/image), le premier
résultat 1 286,8–1 609,6 ms. `requestAnimationFrame` : p95 16,7 ms sur les trois
passages, maxima 149,9–233,1 ms ; tas JS 10 Mio avant et après. Sur 55 échantillons
`ps`, le RSS cumulé des processus Chrome hors zygote a culminé à 1 156 492 kB sur
jusqu'à cinq processus ; cette somme peut compter plusieurs fois des pages mémoire
partagées et n'est pas un pic PSS garanti. `dumpsys meminfo com.android.chrome` a
fourni un PSS package de 130 841 kB au premier échantillon, 132 818 kB au maximum et
130 062 kB au dernier ; ce chiffre n'est pas un total garanti de l'arbre de processus.
La page n'a rapporté aucune requête non locale, mais la connectivité du terminal n'a
pas été désactivée : ce n'est pas un test hors ligne système. La mesure porte sur
Chrome, sans interface produit ni décodage photo ; elle ne qualifie ni l'APK ni le
WebView de l'application. Les seuils de rapprochement restent non qualifiés et aucun
résultat synthétique ne vaut validation biométrique.

Une mesure physique exploratoire distincte a ensuite utilisé Android System WebView
158.0.8127.46 sur la même tablette, confirmé par l'agent utilisateur et
`dumpsys webviewupdate`. Trois passages ont été lancés dans un APK de banc temporaire
à identifiant distinct (`fr.familiia.webviewbench`), sans remplacer ni ouvrir
l'application Famili-IA. Le document était servi par Vite local via `adb reverse`,
avec CSP et `WebViewClient` limitant les ressources aux ports loopback ; le réseau
système n'a pas été désactivé. Les trois lots synthétiques ont traité 50/50 éléments,
transféré les buffers, gardé deux détections « unknown » sans profils ni embeddings,
et validé `AbortError` pour l'annulation entre éléments et en cours d'analyse.
Chargement modèles / initialisation worker-ORT / lot de 50 / premier résultat :
1 224,5/4 964/17 809,8/1 554,6 ms ; 1 190,9/4 778,7/18 837,7/2 484,5 ms ;
1 202,4/4 462,3/18 347,7/1 922,6 ms (356,2–376,8 ms/image). `requestAnimationFrame`
a donné p95 16,7 ms, maxima 176,7/176,8/260,5 ms ; le tas JS était de 10 Mio avant
et après chaque lot. Sur 50 relevés `dumpsys meminfo` pendant deux passages, le PSS
package était de 112 323 kB au premier relevé, 131 366 kB au maximum échantillonné et
123 430 kB au dernier ; ce n'est pas un pic mémoire garanti. La page n'a observé
aucune ressource externe et l'hôte n'a journalisé aucune requête non locale, mais ce
n'est pas un test hors ligne système. L'APK temporaire et les redirections ADB ont
été supprimés après l'essai. Ce banc ne valide toujours pas l'APK ni l'intégration de
Famili-IA et ne ferme pas E.5 ; les performances sur photos et les seuils restent
non qualifiés.

Contraintes produit données par l'utilisateur :

- calcul facial exclusivement sur l'appareil ; aucune photo, aucun visage, vecteur
 ou résultat d'identité envoyé à un service d'IA, stocké dans le cloud ou synchronisé ;
- OneDrive et Dropbox peuvent être des sources de photos : la lecture de leurs octets
 pour l'analyse serait une opération nouvelle, avec accord explicite avant chaque
 indexation faciale et autorisation individuelle distincte ; les octets seraient
 transférés au terminal puis traités localement, jamais téléversés ;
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
pas E.4, E.5 ou E.6 et n'autorise pas de données réelles. FACE-031 autorise
uniquement un build de test dédié sur données synthétiques.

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
paquet complet. Cette taille n'est pas celle du build produit vérifié, qui n'importe
pas le client, le worker, le runtime ou les poids ; un artefact temporaire séparé a été
mesuré. Aucun APK n'a été construit ou inspecté dans cette étape. La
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
source asynchrone de 50 images via `face-analysis-task.js` ; il vérifie la progression
jusqu'à 50/50, les 50 résultats, les deux détections inconnues du premier élément et
l'absence d'embeddings dans la réponse. L'annulation après le premier résultat ferme
la source sans générer l'image suivante. Le client expose `onAnalysisStarted` ; l'E2E
annule après ce signal, vérifie `AbortError` et termine le worker. Cela ne démontre
pas l'interruption coopérative d'une inférence ONNX. Une référence synthétique
invalide transmise via l'orchestrateur fait remonter `TypeError` ; aucun résultat
n'est émis et la progression reste à zéro. Une requête valide suivante réussit, ce
qui vérifie la récupération du worker après erreur. Le build Vite réussit et son dossier de sortie ne contient ni le client, ni le worker,
ni les modèles, ni ONNX Runtime. Le worker synthétique ONNX a depuis été exercé sur un
appareil physique via Chrome (détails ci-dessus), mais pas dans le WebView de
l'application ni dans un APK ; aucune mesure de distribution de l'adaptateur intégré
n'a été effectuée.
Pendant l'initialisation, ORT émet des avertissements non bloquants sur des
initializers également déclarés comme entrées du graphe ; le runtime indique que
cela peut empêcher certaines optimisations. Les mesures Windows et AVD ci-dessus ne
qualifient pas l'intégration dans l'application. Le worker n'est importé par aucun
parcours applicatif ; le build de l'application n'en valide donc pas la distribution
hors ligne.

**Artefact hors ligne exploratoire (2 décembre 2026).** Un répertoire de test a été
construit dans le dossier temporaire, avec Vite 8.3.4 en mode bibliothèque et
`publicDir:false` : client 6 278 octets, worker 79 147 560 octets (WASM intégré),
modèles servis localement sous `models/`, total 118 103 797 octets avec les fixtures,
le harnais et les notices partielles. Les SHA-256 des copies YuNet/SFace correspondent
aux fixtures épinglées. Chromium a chargé le client, le worker et les deux poids depuis
`127.0.0.1`, puis le réseau a été coupé via CDP après l'initialisation : deux visages
synthétiques restent « unknown » sans profils, 50 images synthétiques supplémentaires
sont traitées, aucun embedding n'est exposé et le nombre de requêtes ne progresse pas
hors ligne (6 requêtes locales avant coupure, aucune requête externe). Cela valide
uniquement ces chemins locaux et ce bundle temporaire, pas l'application, l'APK, un
appareil Android ou une distribution produit ; l'artefact temporaire a été supprimé.
Les licences des modèles sont vérifiées à la source épinglée : les copies locales
YuNet et SFace correspondent aux blobs `LICENSE` d'OpenCV Zoo au commit indiqué dans
les fixtures ; le README SFace confirme explicitement Apache 2.0 pour les fichiers
de son répertoire. Les métadonnées officielles du registre npm pour
`onnxruntime-web@1.31.1` déclarent MIT et publient un tarball signé dont l'intégrité
SHA-512 est identique à celle épinglée dans le lockfile. En revanche, la copie locale
ne contient pas de fichier `LICENSE`/`ThirdPartyNotices.txt` exploitable pour le
runtime. L'inspection du tarball officiel via `npm pack` (511 fichiers) confirme
la présence des artefacts `ort-wasm*.wasm`, sans fichier `LICENSE`, `NOTICE`,
`ThirdPartyNotices.txt` ni répertoire de licences. Cette absence de notice dans
l'archive ne permet pas d'identifier les composants tiers du WASM ni d'établir
leurs licences ; la déclaration MIT provient uniquement des métadonnées npm.
Les références Microsoft consultées pour les notices et tags exacts renvoient 404 ;
le dépôt
miroir `chxfly/onnxruntime-v1.31.1` cité comme autre source indique
`VERSION_NUMBER=0.5.0` et un commit de 2019, donc ne prouve pas les notices de la
version 1.31.1. L'inspection de la source map de l'entrée navigateur sélectionnée ne
retrouve pas les sources des dépendances npm déclarées telles que `guid-typescript`
ou `protobufjs`, mais cela ne résout pas les composants tiers inclus dans le binaire
WASM. La notice complète du runtime reste donc à établir à partir d'une source
officielle correspondant à l'artefact exact ; aucune notice consolidée n'est
présentée comme complète et E.6 reste ouverte.

## Architecture de référence proposée pour clôturer E.4–E.6

**Statut : proposition de conception, non approuvée et non implémentée.** Elle
organise les décisions déjà prises et recommande un chemin de clôture. Elle ne
constitue ni une AIPD, ni un avis juridique, ni une qualification du moteur, ni
une autorisation de traiter des photos réelles.

Le [registre versionné](./face-decision-register.md) est la référence des statuts ;
le plan d'implémentation concret est intégré dans
[DEVELOPPEMENT_PLAN.md](../../DEVELOPPEMENT_PLAN.md). Les protocoles sont définis pour
[E.4](../validation/face-e4-protocol.md),
[E.5](../validation/face-e5-protocol.md) et
[E.6](../compliance/E6/Rgpd/face-data-lifecycle.md).

### Base déjà retenue et limites

- Traitement local par défaut ; aucune photo, aucun recadrage, embedding ou résultat
  facial n'est envoyé à Qwen ou à un autre service d'IA, ni synchronisé.
- Accord explicite de l'utilisateur avant chaque indexation faciale, distinct de
  l'autorisation individuelle déclarée pour chaque profil. Ce sont des orientations
  produit, pas une validation du fondement légal.
- `face-experimental-config.js` isole les paramètres provisoires du mode de
  développement : détection 0,35, NMS 0,35, similarité minimale 0,75 et marge
  minimale 0,1. Ils sont non calibrés, non qualifiés, indépendants de FACE-030
  (0,6/0,3) et ne sont pas dérivés des résultats E.4.
- Un profil n'est admissible que si sa date de naissance renseignée indique 18 ans
  ou plus ; avant chaque tâche photo, l'utilisateur doit aussi déclarer qu'aucune
  photo ne contient de mineur. Cette déclaration n'est pas une vérification d'âge
  ou d'autorité, ni une validation juridique.
- YuNet + SFace et ONNX Runtime Web/WASM restent le candidat expérimental non qualifié,
  pas un choix qualifié ou approuvé pour distribution.
- Les profils inscrits dont l'autorisation est active peuvent être associés
  automatiquement aux photos si les critères E.4 sont satisfaits ; aucune
  validation photo par photo n'est requise. L'utilisateur peut consulter,
  corriger ou supprimer une association après coup. Non-correspondance et
  ambiguïté restent sans attribution. Cette orientation produit est décidée,
  mais non implémentée ni qualifiée. Le build de test FACE-031 affiche des
  candidats non calibrés et n'écrit qu'après confirmation humaine ; il ne réalise
  pas l'association automatique de FACE-015.
- Distinguer les embeddings de requête des gabarits de référence : les premiers
  restent dans le worker ; les seconds ne persistent que dans le coffre et ne sont
  fournis qu'au chemin de rapprochement autorisé. Aucun des deux ne va dans l'état
  applicatif général, les journaux ou Qwen.
- Le prototype produit reste désactivé par défaut. Seul le build Android de test
  FACE-031 raccorde le coffre ; il persiste les références et les associations
  après confirmation explicite, et permet leur purge. Les reçus et autorisations
  restent en mémoire de session ; aucune annotation ni index n'est modifié. Ce
  build ne valide ni le fournisseur ni le cycle de vie et n'autorise pas de
  données réelles.

### E.4 — Qualifier le candidat avant toute proposition nominative

**Options**

1. **Considérer les essais synthétiques comme suffisants.** Avantage : rapides,
   reproductibles et sans données personnelles. Inconvénient : ils ne mesurent pas
   les erreurs sur personnes, poses, éclairages et appareils réels. Cette option ne
   peut pas clôturer E.4.
2. **Évaluer YuNet + SFace sur un corpus autorisé, séparé par personne et séance.**
   Avantage : teste le candidat déjà exercé et permet une mesure tenue à l'écart.
   Inconvénients : recrutement et autorisations coûteux, faible représentativité
   possible et risques de ré-identification des participants.
3. **Remplacer le candidat maintenant, notamment par EdgeFace.** Avantage :
   possibilité d'explorer une autre précision ou un autre coût. Inconvénients :
   absence de preuve comparative indépendante et incertitude documentaire sur
   l'artefact EdgeFace exact.

**Recommandation provisoire :** conserver YuNet + SFace comme unique candidat de la
prochaine campagne, sans le qualifier d'avance. Après feu vert E.6, constituer les
références, la calibration et le test indépendant par personne/séance (aucune
photo, rafale ou dérivation partagée entre ensembles). Figer modèle, prétraitement
et critères avant le test tenu à l'écart. Mesurer détection, FAR/FRR, identification
1:N, abstention sur inconnus, conditions d'image et intervalles d'incertitude. Ne
pas choisir un seuil à partir du test final. Si les critères échouent ou si
l'échantillon ne permet pas de borner les faux rapprochements, ne pas activer les
associations automatiques et conserver les annotations manuelles existantes.

**Impacts :** juridiquement, seules des données dont l'usage est autorisé peuvent
entrer dans la campagne ; sécurité, séparer les ensembles et ne pas exporter les
embeddings ; UX, privilégier l'abstention « inconnu » plutôt qu'une association
forcée et rendre les associations corrigibles a posteriori, sans confirmation
systématique photo par photo. Un taux d'erreur acceptable, un minimum de couverture et les
conditions d'usage sont des décisions produit à prendre avant le protocole ; la
pertinence des métriques, la taille statistique et la revue indépendante sont à
valider avec un évaluateur compétent. Aucun seuil numérique n'est fixé ici faute
d'une tolérance au risque approuvée.

### E.5 — Intégrer le traitement local et les sources par étapes

**Options**

1. **Garder le worker hors du parcours produit.** Risque et coût minimaux ; aucune
   capacité utilisateur, donc E.5 reste ouverte.
2. **Raccorder le worker ONNX/WASM existant comme worker Web local.** Réutilise les
   tests, évite un second moteur et garde les pixels hors du thread d'interface.
   Coûts : bundle QA volumineux, mémoire WASM et limites WebView. Cinq passages
   de reprise synthétiques ont depuis été mesurés sur l'APK QA/WebView de la
   Tab A8 ; cinq autres l'ont été sur Windows Chrome. Les budgets mesurés sont
   respectés, mais E.5 reste ouverte pour les écarts réseau, la coactivité et
   les limites décrites dans le [protocole](../validation/face-e5-protocol.md).
3. **Ajouter un moteur natif différent sur Android ou un service distant.** Le natif
   pourrait offrir d'autres budgets, mais introduirait runtime, dépendances,
   licences et divergences par plateforme ; le service distant contredirait le
   traitement local par défaut et exposerait des données faciales. Ces options ne
   sont pas recommandées sans mission et comparaison dédiées.

**Recommandation provisoire :** viser l'option 2, en une tranche locale minimale :

1. choisir explicitement les fichiers locaux ; afficher finalité et limites ;
   recueillir l'accord utilisateur pour cette indexation faciale ;
2. vérifier que seules les références de profils autorisées sont candidates ;
3. décoder les originaux avec taille et mémoire bornées, puis envoyer les données
   au worker ; un seul worker et une file séquentielle par tâche ;
4. garder détections, crops et embeddings temporaires dans le worker ; retourner
   seulement des statuts et propositions de profils actifs, sans embeddings dans
   l'état applicatif, les journaux ou Qwen ;
5. après qualification E.4/E.6, créer automatiquement les associations pour les
   profils autorisés, sans confirmation photo par photo ; permettre consultation,
   correction et suppression a posteriori. Garder les associations `face-match`
   distinctes des annotations manuelles : leur persistance et leur effet sur la
   recherche restent soumis à une décision séparée (FACE-025). Annulation, erreur
   et retrait arrêtent le travail et libèrent les buffers ; supprimer les dérivés
   selon le cycle de vie validé.

Respecter le plafond produit déjà retenu de 500 Mo de photos source par tâche ;
ce plafond ne prouve pas qu'une tâche tient en mémoire. Le nombre de sélections
successives du Photo Picker ne doit pas devenir un plafond produit de cinq photos.
Commencer avec des fichiers explicitement choisis localement. N'ajouter les photos
OneDrive/Dropbox ou Google Drive qu'après validation séparée de la portée d'accès,
du droit de lecture des octets et de l'information présentée ; ne pas élargir les
scopes existants. L'indexation cloud documentaire actuelle ne vaut pas autorisation
de traitement facial.

**Impacts :** juridiquement, le périmètre local est plus simple à expliquer mais
ne supprime pas les obligations relatives aux données biométriques ; sécurité,
worker isolé, données éphémères, aucune transmission et purge contrôlée ; UX,
sélection des originaux, progression, arrêt et erreurs explicites. Le choix du
périmètre source, des budgets et des plateformes est à décider ; mesures dans
l'application/WebView, Android physique 4 Go, coexistence Qwen/OCR, annulation en
cours d'inférence et comportement réseau sont à valider avant activation. Les
bancs existants restent exploratoires.

### E.6 — Consentement, personnes inscrites et tiers

**Options**

1. **Accord de l'utilisateur seulement avant l'indexation.** Fluide, mais ne
   matérialise pas l'autorisation distincte par personne déjà retenue ; à écarter
   pour l'enrôlement et les propositions nominatives.
2. **Double barrière : accord de l'utilisateur avant chaque indexation faciale,
   plus autorisation individuelle avant l'enrôlement/utilisation d'un profil.**
   Réduit le risque d'activation implicite ; demande un parcours compréhensible et
   une preuve proportionnée. C'est l'option recommandée, sous revue juridique.
3. **Traiter temporairement tous les visages rencontrés, y compris les inconnus,**
   puis ne garder que les correspondances. Simple techniquement, mais le fait de ne
   pas conserver un embedding n'établit pas à lui seul que le traitement est
   autorisé.
4. **Exclure les images contenant des personnes sans autorisation connue.** Réduit
   le périmètre de la première expérimentation, au prix d'une forte contrainte sur
   les photos de groupe. Une détection préalable pour repérer les personnes à
   exclure serait elle-même un traitement à examiner.

**Recommandation provisoire :** appliquer la double barrière. Pour un premier
pilote réel éventuel, limiter les photos à un ensemble curé de participants dont
l'autorisation est documentée et exclure les photos comportant des tiers ou
personnes non autorisées jusqu'à avis juridique. Ne pas supposer que l'accord de
l'utilisateur vaut pour ces personnes. Maintenir l'absence d'attribution pour les
visages non inscrits ou ambigus, et ne pas créer de gabarit pour un profil sans
autorisation active. La décision produit FACE-015 autorise les associations
automatiques uniquement pour les profils autorisés, après qualification E.4.

L'écran par tâche devrait décrire finalité, sources, périmètre, données, traitement
local, durée, annulation et retrait ; aucun contrôle précoché. Un reçu local
minimal (version de notice, horodatage, portée « indexation faciale locale » et
acceptation/refus) est conservé au maximum 90 jours, puis supprimé
automatiquement, conformément à FACE-016 ; aucune donnée biométrique ou de profil
n'y figure. Ce reçu ne vaut pas validation juridique. Le statut individuel doit
permettre le retrait, bloquer tout
nouveau rapprochement et déclencher l'arrêt/purge définis ci-dessous. La situation
des mineurs, le représentant légal, l'information de l'enfant et le traitement des
visiteurs/tiers exigent une validation juridique avant données réelles.

**Impacts :** juridique, la forme de l'accord et le fondement de traitement sont à
confirmer par conseil/DPO ; sécurité, minimiser les reçus et séparer les
autorisations des profils ; UX, demandes distinctes mais expliquées au bon moment,
refus sans pénalité et retrait accessible. La portée de l'accord individuel, son
renouvellement, les photos mixtes et la conservation des associations après retrait
sont des décisions à prendre ; leur licéité et la procédure mineurs/tiers sont des
validations à obtenir.

### E.6 — Coffre, clés et cycle de vie

**Options**

1. **Aucune persistance biométrique.** Risque minimal et option de développement
   la plus sûre à court terme ; rapprochement limité à une session, sans enrôlement
   durable.
2. **Coffre local chiffré avec clé protégée par la plateforme.** Meilleure
   ergonomie pour des profils réutilisables, mais exige une implémentation et des
   preuves par plateforme, migration et purge.
3. **Coffre protégé par secret utilisateur/export chiffré.** Plus portable et peut
   faciliter la récupération ; mot de passe oublié, hameçonnage, copies d'export
   et charge UX/soutien augmentent le risque.

**Direction retenue par le propriétaire le 7 décembre 2026 :**

- **Android :** clé AES-256 non exportable dans Android Keystore, AES-256-GCM
  avec nonce aléatoire et contexte authentifié par entrée, instantané chiffré
  remplacé atomiquement dans `noBackupFilesDir`, sans récupération/export.
- **iOS :** décision et fournisseur natif distincts à traiter si une cible iOS
  est ajoutée ; aucune cible iOS n'existe actuellement dans le dépôt.
- **Web navigateur :** le traitement peut rester local, mais la persistance des
  gabarits est désactivée. Une clé WebCrypto stockée dans IndexedDB n'est pas
  considérée comme équivalente à une clé protégée par Keystore/Keychain et ne
  sera pas ajoutée sans nouvelle décision et revue du modèle de menace.
- **Récupération :** aucun mécanisme de récupération ou d'export des gabarits.
  La perte de clé ou la réinstallation peut imposer un nouvel enrôlement ; les
  photos originales ne sont pas supprimées par cette politique.

Le fournisseur Android prototype et son adaptateur sont raccordés uniquement au
build de test FACE-031, mais n'ont pas été vérifiés sur appareil ni revus
indépendamment. Le snapshot conserve en clair les identifiants de
profil/référence comme métadonnées. La rotation/révocation de clé et la purge
restent à valider. Android Keystore ne garantit pas une protection matérielle
uniforme. Ne jamais placer une clé en clair dans Web Storage, les préférences ou
les logs. Ne pas promettre l'effacement physique garanti sur mémoire flash.
Conserver les originaux de l'utilisateur.

**Impacts :** juridique, finalité, rétention, droits et responsabilités sur gabarits
à valider ; sécurité, gestion des clés et résistance à la perte/compromission
nécessitent une revue de menace indépendante ; UX, perte de l'appareil et absence
de récupération doivent être comprises. L'algorithme final, le stockage photo de
référence, la durée et les règles de purge sont à décider ; les APIs disponibles
sur chaque cible, le chiffrement au repos, la rotation et la suppression sélective
sont à valider. Le [registre de cycle de vie](../compliance/E6/Rgpd/face-data-lifecycle.md)
reste le dossier détaillé de ces questions.

### E.6 — Distribution et chaîne de droits

**Options**

1. **Distribuer ONNX Runtime Web 1.31.1 et YuNet/SFace maintenant.** Avantage :
   fonctionnement hors ligne et pile déjà exercée ; inconvénient : les notices
   WASM tiers exactes restent incomplètes et la provenance d'entraînement n'est
   pas entièrement établie.
2. **Garder le runtime et les poids dans les tests jusqu'à obtention des preuves
   de distribution.** Aucun coût de conformité produit immédiat ; E.5 produit reste
   bloquée.
3. **Choisir une pile alternative avec notices et droits mieux établis.** Peut
   réduire l'incertitude documentaire ; impose une nouvelle comparaison technique,
   licence et performance.

**Recommandation provisoire :** option 2 pour les distributions actuelles. Préparer
la distribution uniquement quand les licences/notices correspondent à chaque
artefact exact et que la provenance résiduelle est examinée. Garder EdgeFace exclu
tant que ses droits exacts restent non tranchés. Ne pas confondre l'inventaire des
dépendances directes avec les notices des composants WASM. Toute proposition de
téléchargement doit aussi informer l'utilisateur des métadonnées réseau et de la
taille, sans transmettre de contenu photo ou vecteur.

**Décisions et validations :** le choix de runtime, la stratégie bundle/téléchargement
et la taille hors ligne sont des décisions produit ; l'inventaire exact des binaires,
notices officielles et obligations de redistribution doit être validé avant
publication par la revue licences/juridique.

### E.6 — AIPD et gouvernance

**Options**

1. **Déduire la conformité du traitement local et des tests synthétiques.** Rapide,
   mais ne traite ni les rôles, ni les tiers/mineurs, ni la base juridique, les
   droits et les risques résiduels ; à écarter.
2. **Compléter le dossier préparatoire puis faire conduire/revoir l'AIPD sur le
   traitement réellement retenu.** Plus lent, mais fournit un go/no-go relié aux
   flux, protections et responsables réels ; recommandé.

Compléter la préparation existante avec le flux final, les catégories de données,
les personnes concernées, les rôles, sources/permissions, durées, droits, menaces,
mesures, risques résiduels, procédure de retrait/suppression, incidents et
responsables. Désigner le responsable produit et le point de contact pour les
demandes de retrait/effacement ; documenter la réponse aux incidents et la revue
des accès. Le conseil/DPO doit valider les questions juridiques ; le responsable
du traitement approuve le risque résiduel. Cette architecture ne conclut pas
qu'une AIPD est suffisante ni que toutes les obligations ont été satisfaites.

## Ordre recommandé de clôture

1. **Décisions produit préalables :** fixer la population visée, le périmètre
   initial des sources, les seuils/critères E.4, l'accord par indexation, les
   autorisations individuelles, le sort des photos mixtes et les durées. La
   direction Android/iOS/Web et l'absence de récupération sont décidées ; les
   détails techniques du coffre restent à valider.
2. **Porte E.6 avant toute photo réelle :** avis juridique/DPO sur finalité, rôles,
   consentements, mineurs, tiers, accès aux sources et AIPD ; revue de menace et
   décision de conception du coffre. Si un point est refusé ou non résolu, maintenir
   le traitement réel et l'enrôlement bloqués.
3. **E.4 :** campagne indépendante sur le candidat avec données et participants
   autorisés, protocole, seuils et plan d'analyse figés ; publier les erreurs et
   intervalles. Échec = pas de propositions nominatives, pas de changement de modèle
   sans nouvelle comparaison et revue de droits.
4. **E.5 :** intégrer d'abord le worker dans un parcours synthétique de l'application,
   puis vérifier WebView/APK et appareil ARM cible, annulation, mémoire, Qwen/OCR,
   réseau, refus et retrait. Les connecteurs cloud restent désactivés pour la
   reconnaissance jusqu'à leur revue d'accès propre.
5. **Go/no-go final :** réunir résultats E.4, mesures E.5, avis E.6, notices exactes,
   procédures de retrait/purge et décision utilisateur. Une recommandation favorable
   n'est pas une approbation légale ; l'intégration réelle requiert une décision
   explicite séparée.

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
    CLOUD["OneDrive/Dropbox<br/>portée à valider<br/>hors première tranche locale"]
    PROFILE["À construire<br/>profil familial + photo(s) de référence<br/>autorisation séparée de l'inscription"]
    GATE["À construire<br/>information et accord avant chaque indexation<br/>autorisations individuelles, portée et limites"]
    FILE["Photo locale ou octets cloud lus<br/>sur l'appareil pour cette opération"]
    DECODE["À construire<br/>décodage local, orientation et taille bornée<br/>ne pas analyser la vignette"]
    PIPELINE["À construire après validation<br/>pipeline local annulable<br/>pas de raccordement actuel"]
    DETECT["Candidat étudié<br/>YuNet — détection et points faciaux"]
    ALIGN["Candidat étudié<br/>alignement SFace"]
    MODEL["Candidat actuel<br/>YuNet 2023mar + SFace 2021dec<br/>ou moteur alternatif à licence vérifiée"]
    REF["Photo(s) de référence<br/>stockage local du profil à définir"]
    REFEMBED["Embedding(s) de profil<br/>persistants, uniquement pour l'inscription"]
    VAULT["Cible à construire<br/>coffre biométrique local chiffré<br/>clés, accès, rétention et purge à concevoir<br/>hors exports et synchronisation"]
    EMBED["Vecteurs des visages analysés<br/>temporaires en mémoire"]
    MATCH["À construire<br/>comparaison 1:N avec profils inscrits<br/>non-match/ambigu = « inconnu »"]
    REVIEW["À construire<br/>revue humaine : confirmer, rejeter,<br/>inconnu, corriger, séparer, annuler"]
    EPHEMERAL["Résultats temporaires<br/>mémoire de l'opération"]
    ANNOT["Association automatique après qualification E.4<br/>consultation et correction a posteriori"]
    FACTS["Existant<br/>photoAnnotations / photoFacts"]
    INDEX["Existant<br/>document-index et recherche photo"]
    UI["Existant<br/>recherche Moments de vie / vues photo"]
    DELETE["À construire<br/>purge des références/gabarits et associations<br/>sans supprimer les originaux"]
    QWEN["Qwen texte<br/>reste hors du pipeline image et biométrique"]
    MODELDIST["À décider<br/>modèles présents localement<br/>ou acquisition distincte et informée"]

    subgraph ISOLATED["Prototype actuel — hors parcours standard et hors build produit"]
        direction LR
        PCLIENT["face-onnx-analysis.js<br/>client d'essai"]
        PWORKER["face-onnx-analysis.worker.js"]
        PENGINE["face-onnx-engine.js<br/>ONNX Runtime Web"]
        PFIXTURES["tests/fixtures/face-models/*.onnx"]
        PTESTS["face-engine-contract.js, face-matching.js,<br/>face-analysis-task.js, synthetic-face-*"]
        PCLIENT -. "démarré uniquement par E2E faciaux" .-> PWORKER
        PWORKER --> PENGINE
        PFIXTURES --> PWORKER
    end

    U --> WEB
    U --> AND
    WEB --> GATE
    AND --> GATE
    CLOUD --> GATE
    GATE --> FILE
    FILE --> DECODE --> PIPELINE --> DETECT --> ALIGN --> EMBED
    PROFILE --> REF --> PIPELINE
    MODEL --> DETECT
    MODEL --> ALIGN
    MODEL --> EMBED
    MODEL --> PIPELINE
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
| Sélection et sources | Web : choix explicite de fichiers. Android : Photo Picker, actuellement limité à cinq JPEG/PNG par appel. OneDrive/Dropbox peuvent parcourir un compte autorisé, mais leurs photos sont actuellement en métadonnées seules ; Google Drive conserve son sélecteur explicite. | Aucun plafond applicatif de cinq photos par tâche Android : accepter un ensemble plus large, en ajoutant des sélections successives à la même tâche si le sélecteur ou la plateforme limite un appel. Traiter progressivement avec mémoire bornée, progression, annulation et erreurs explicites ; mesurer sur Android physique 4 Go. Pour OneDrive/Dropbox, la lecture des octets est hors première tranche ; elle exige une revue distincte des portées et un accord explicite avant chaque indexation faciale, en plus de l'autorisation individuelle. |
| Accès aux pixels | L'import conserve des métadonnées et une vignette, pas le fichier original ; les vignettes ne conviennent pas au calcul d'identité. | Charger les octets originaux sélectionnés/téléchargés dans un traitement borné et temporaire ; jamais analyser une vignette ni conserver une copie cloud par défaut. |
| Analyse | `face-onnx-engine.js` exécute YuNet 2023mar et SFace 2021dec avec ONNX Runtime Web 1.31.1 en WASM. Le build standard n'importe pas le client/worker ni les poids ; `face-test` et le mode QA E.5 utilisent les fixtures locales dont les empreintes sont vérifiées. Aucun de ces parcours ne qualifie les photos réelles ni les plateformes de distribution. | Toute activation produit reste bloquée jusqu'aux validations E.4/E.6 et à la revue de distribution ; YuNet+SFace demeure non qualifié. |
| Rapprochement | Le produit standard ne réalise pas de rapprochement. Le build `face-test` affiche jusqu'à trois candidats autorisés avec score brut non calibré ; chaque association nécessite une confirmation manuelle et n'est jamais automatique. | Les sorties des évaluations E.4/E.5 restent dans leur périmètre candidats/mesures (FACE-029). `face-test` ne qualifie pas le modèle ; aucune qualification ni FAR n'est revendiqué et FACE-030 reste inchangée. |
| Persistance et suppression | Le build Android `face-test` raccorde le coffre pour les gabarits et associations confirmées, puis purge les deux ; les octets photos et scores ne sont pas enregistrés. Le build standard garde le coffre désactivé. | Cette autorisation de build test (FACE-031) n'est ni une validation du fournisseur, ni une activation de production, ni une permission d'utiliser des données réelles. |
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

1. **Décider le périmètre et lever les prérequis E.6 avant des photos réelles :**
   confirmer personnes visées, accord avant chaque indexation, autorisation
   individuelle, photos mixtes, mineurs/tiers, sources, rétention, retrait et
   conséquences de l'absence de récupération. Faire examiner finalité, rôles, base juridique, consentements et
   préparation AIPD par conseil/DPO ; définir coffre et menaces. D'ici là, garder
   l'enrôlement persistant et le traitement réel désactivés.
2. **Qualifier E.4 sur le candidat existant après autorisation :** établir un corpus
   autorisé, séparer par personne/séance références, calibration et test tenu à
   l'écart ; figer protocole et critères avant le test. Mesurer détection, FAR/FRR,
   identification 1:N, faux profils, abstention sur inconnus, conditions et
   intervalles d'incertitude. Les paires d'une même photo/personne ne sont pas des
   observations indépendantes. Si les critères échouent ou manquent de puissance,
   ne pas activer les propositions nominatives.
3. **Intégrer E.5 d'abord sur données synthétiques :** raccorder le worker local au
   parcours applicatif avec source locale, tâche annulable et séquentielle, mémoire
   bornée, statuts sans embeddings, aucun appel Qwen et aucune persistance faciale.
   Garder OneDrive/Dropbox/Google Drive hors de cette tranche.
4. **Vérifier l'application et les appareils visés :** mesures dans l'APK/WebView et
   Android physique 4 Go, coexistence Qwen/OCR, annulation en cours d'inférence,
   mémoire, réseau, erreurs, refus et retrait ; inclure une tâche d'au moins
   50 photos synthétiques sans plafond applicatif fixe de cinq. Les bancs existants
   ne remplacent pas ces mesures intégrées.
5. **Go/no-go E.6 avant activation ou distribution :** finaliser le coffre, la
   procédure de retrait/purge et les preuves de suppression ; obtenir les avis
   juridiques/sécurité pertinents et les notices exactes des modèles/runtime
   distribués. Aucun résultat synthétique ne qualifie la qualité biométrique sur
   des personnes réelles.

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
