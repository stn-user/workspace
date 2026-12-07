# Protocole E.5 — intégration et ressources locales

**Statut : protocole de validation du produit, non équivalent aux bancs isolés.**
Exécuter les tests avec des fixtures synthétiques jusqu'à ce que le traitement
réel ait obtenu ses autorisations. Références : [registre des décisions](../architecture/face-decision-register.md)
et plan concret dans [DEVELOPPEMENT_PLAN.md](../../DEVELOPPEMENT_PLAN.md).

## Budgets et règles de calcul de la campagne

Les valeurs ci-dessous sont les hypothèses de campagne E.5 adoptées par le
propriétaire produit. Elles ne sont ni des résultats mesurés ni une
qualification générale du modèle ou des appareils.

| Domaine | Budget E.5 |
|---|---|
| Latence — lot Android de 50 | Médiane des passages complets ≤ 25 s ; aucun passage valide > 30 s. |
| Latence — démarrage à froid de l'analyseur | Chaque préparation à froid ≤ 8 s. |
| Mémoire — application + renderer | PSS agrégé ≤ 850 Mo. |
| Mémoire système | `MemAvailable` strictement > 512 Mo pendant le traitement. |
| Mémoire après nettoyage | Retour à < 150 Mo au-dessus du niveau initial dans la minute suivant le nettoyage. |
| Fluidité | p95 des intervalles `requestAnimationFrame` ≤ 33,3 ms ; maximum ≤ 300 ms ; zéro intervalle > 500 ms. |
| Température batterie | Maximum ≤ 40 °C et hausse maximale ≤ 8 °C par rapport au niveau initial. |
| État thermique Android | Aucun statut supérieur à « léger » (valeur Android `THERMAL_STATUS_LIGHT`, soit 1). |
| Consommation | Aucun seuil d'acceptation définitif. Réaliser un pilote instrumenté et soumettre les résultats avant de proposer un seuil. |

### Définition des passages et des mesures

- Utiliser le jeu [v2 des fixtures synthétiques](./face-e5-fixtures.md), dans
  l'ordre des noms du manifeste : 25 mosaïques sans visage puis 25 paires
  faciales procédurales. Les sélections successives forment une seule tâche de
  50 éléments. Ce jeu exerce le pipeline, mais ne constitue pas un corpus
  représentatif ni une preuve E.4.
- Le nombre proposé est d'au moins cinq passages complets sur l'APK QA et
  l'appareil cible, aligné sur `ColdPasses`/`WarmRuns` du banc existant ; figer
  ce nombre avant le premier passage. Pour chaque passage, arrêter puis relancer
  le processus de l'application sans
  effacer ses données ; ne pas réutiliser un worker déjà initialisé. Les
  passages interrompus ou en erreur sont conservés comme incidents, exclus de
  la médiane des passages valides et remplacés jusqu'à obtenir cinq passages
  complets. Publier le nombre initial, les exclusions et leurs motifs.
- Le temps de préparation à froid commence à l'accord explicite et se termine
  quand `analyzer.ready` est résolu. Il inclut le chargement local des deux
  modèles et l'initialisation ONNX, mais pas le démarrage du processus Android.
- La durée du lot commence au premier `descriptor.read()` et se termine quand
  la tâche QA a terminé son nettoyage du worker. La médiane est calculée sur
  les cinq durées valides ; chaque passage demeure soumis séparément au plafond
  de 30 s.
- Le build QA consigne en mémoire, sans donnée de photo, les durées
  `analyzerReadyMs`, `firstResultMs` et `batchMs`, ainsi que les intervalles
  d'animation. `firstResultMs` va du premier `descriptor.read()` au retour du
  premier résultat d'analyse. Ces mesures sont consultables dans
  `window.__FACE_E5_QA_LAST_METRICS__` et émises dans la
  console sous `[FACE_E5_QA_METRICS]`. Les intervalles p95 utilisent le rang le
  plus proche : `ceil(0,95 × n)`, avec intervalles mesurés pendant la tâche
  consentie jusqu'à sa fin et son nettoyage.
- Une instrumentation diagnostique opt-in du build QA produit aussi :
  durées de chargement local de chaque modèle et leur durée murale parallèle ;
  durée murale de démarrage/initialisation du worker ; création des sessions
  YuNet et SFace ; et un résiduel worker de démarrage/transfert/orchestration.
  ONNX Runtime Web ne fournissant pas de durée séparée d'initialisation WASM,
  celle-ci est incluse dans la première création de session YuNet et ne doit pas
  être présentée comme une mesure indépendante.
- Pour chaque image, le profil conserve uniquement son index de passage et des
  durées : lecture du descripteur et de l'en-tête, `createImageBitmap`, copie
  canvas, lecture RGBA, autres opérations du décodeur, YuNet, SFace, traitement
  total dans le worker, aller-retour worker/thread principal et mise à jour
  synchrone de la progression. Les durées de chaque étape sont agrégées en
  total, moyenne et pourcentage de `batchMs`; les durées de bout en bout par
  image servent à calculer moyenne et médiane. Le nettoyage du worker est
  mesuré séparément ; le résiduel du contrôleur complète les étapes jusqu'au
  temps mural du lot. Les catégories YuNet/SFace sont inclusives de leur
  pré/post-traitement respectif.
- Le navigateur remet un `File` depuis `descriptor.read()` sans nécessairement
  lire ses octets. La lecture de l'en-tête de 256 Kio est mesurée séparément ;
  toute lecture interne effectuée par `createImageBitmap` est indissociable de
  son décodage avec l'API utilisée. L'aller-retour worker moins le traitement
  mesuré dans le worker estime les transferts, l'ordonnancement et la livraison
  des messages ; ce n'est pas une mesure isolée du coût de copie. Le coût UI
  mesure le JavaScript synchrone des mises à jour DOM, pas le rendu/composition ;
  `requestAnimationFrame` reste l'indicateur distinct de fluidité.
- Les scénarios Playwright de navigation/annulation retiennent volontairement
  le premier résultat pour rendre le changement de vue déterministe. Leurs
  durées de lot et d'aller-retour ne sont donc pas des mesures de performance ;
  ils vérifient seulement la présence et la forme des métriques. Ne classer les
  goulots qu'à partir d'un passage non intercepté sur l'APK QA.
- Le canal de mesure utilise le protocole worker version 2 et n'est activé que
  lorsque le build QA demande les durées. Il ne transporte ni pixels, ni nom de
  fichier, ni profil, ni détection, ni vecteur, ni statut biométrique. Ces
  mesures n'altèrent pas l'algorithme d'analyse, mais ajoutent des appels
  `performance.now()` et un message de durée par image ; leur coût exact n'est
  pas encore mesuré. Les résultats du build instrumenté sont diagnostiques et
  ne remplacent pas une mesure de référence non instrumentée pour la décision
  de budget. Elles n'expliquent pas rétroactivement les passages précédents.
  Un passage instrumenté unique a depuis été réalisé ; son classement décrit ce
  passage seulement et ne remplace pas les résultats de la campagne.
- Échantillonner PSS, `MemAvailable` et température batterie toutes les
  secondes, de 60 s avant l'accord à 60 s après le nettoyage. Calculer à
  chaque instant le PSS total des processus de l'application plus celui des
  processus renderer WebView distincts, sans compter deux fois un PID ; le
  budget porte sur le maximum de ces sommes. Comparer le minimum de
  `MemAvailable` au budget. La référence mémoire et température est la médiane
  de la période de repos de 60 s précédant l'accord. La récupération mémoire
  est acquise lorsque cinq échantillons consécutifs (5 s) sont à < 150 Mo
  au-dessus de cette référence, au plus tard 60 s après le nettoyage.
- Démarrer `sample-device.ps1` avant le processus de l'application, puis ouvrir
  l'APK QA et attendre la période de repos de 60 s avant l'accord. Le premier
  échantillon établit ainsi la liste de référence des processus renderer avant
  leur création ; les démarrer avant l'échantillonneur les exclurait à tort du
  PSS agrégé.
- Calculer la hausse de température comme le maximum batterie observé entre
  l'accord et 60 s après nettoyage moins la référence de repos. Capturer l'état
  thermique Android à chaque seconde ; publier la valeur maximale et la
  fréquence d'échantillonnage.
- Pour la consommation, conserver au minimum le compteur de charge, le niveau
  de batterie, l'état alimenté/non alimenté et la durée de chaque passage.
  Ajouter un passage de repos de même durée et dans des conditions comparables ;
  publier les valeurs brutes et l'écart, sans déclarer de seuil avant décision.
- Dans ce protocole, `Mo` est utilisé au sens binaire (1 Mo de mesure =
  1 024 KiB issus des outils Android). Le rapport doit conserver les valeurs
  brutes en KiB pour rendre la conversion vérifiable.

### Limites des instruments disponibles

`scripts/build-android-e5-qa.ps1` construit un APK QA local et vérifie son
identité, sa signature Debug, le worker et les deux modèles embarqués. Il
utilise le build Vite `face-e5`, `cap copy android` et Gradle 8.14.3 en mode
hors ligne ; il ne lance ni ADB ni l'application. L'APK identifié par son
SHA-256 reste un artefact de test et n'est pas distribuable comme version
produit.

### État de préparation vérifié le 6 décembre 2026

Cet instantané décrit le pré-vol, avant le lancement effectif de la campagne.
Les résultats ultérieurs et la décision de qualification figurent à la fin de
ce protocole.

- `npm run fixtures:e5:verify` confirme les 50 fichiers v1 inchangés.
- `npm run fixtures:e5:v2:verify` confirme les 50 fichiers v2, leurs catégories
  et empreintes ; SHA-256 de `manifest.json` :
  `CEC95B0BE187B7AEF7447AB4A55F40500C49E8596AD7ED982023BCCA8999F37D`.
- `npm run test:e5:qa-ui` : 4 tests réussis, dont le passage intégré des
  50 fixtures v2 et la présence des métriques QA volatiles.
- `npm run android:e5:qa` : `BUILD SUCCESSFUL` en mode Gradle hors ligne. Le
  script a vérifié l'absence des modèles dans le build standard, la présence du
  worker et des deux modèles QA dans l'APK, ainsi que l'absence des fixtures
  dans `dist/` et l'APK. Paquet `fr.familiia.app`, APK Debug de 113 585 254
  octets, SHA-256
  `D1B5702DF45A811C48DF58DD55D16388B32E2D1D3A94F652D260A9B877DBFEE6`,
  conservé hors Git dans
  `%LOCALAPPDATA%\FamiliIA\face-e5-apk\famili-ia-face-e5-qa-D1B5702DF45A811C48DF58DD55D16388B32E2D1D3A94F652D260A9B877DBFEE6.apk`.
- Le 6 décembre, l'APK a été installé sur la Galaxy Tab A8 sélectionnée
  (SM-X200, Android 14, suffixe ADB `995X`) après confirmation qu'il s'agit
  d'un appareil de test dédié. Le SHA-256 installé correspond exactement à
  celui du build. Les 50 PNG v2 et le manifeste ont été copiés vers
  `/sdcard/Documents/Famili-IA-E5-v2/` ; les 51 empreintes correspondent au
  manifeste local, sans fichier supplémentaire. L'autre tablette connectée n'a
  pas été modifiée.
- L'application n'a pas encore été lancée et aucun passage ni aucune mesure de
  campagne n'a commencé. Au pré-vol, la tablette sélectionnée était alimentée
  par USB ; l'utilisateur prévoit de configurer ADB Wi-Fi et de la débrancher
  avant les passages. La campagne attend cette bascule d'environnement.

`bench-android/scripts/run-bench.ps1` lance `fr.familiia.facebench` : ses
résultats ne sont pas ceux de l'application Famili-IA intégrée. Le script
générique `sample-device.ps1` échantillonne chaque seconde le paquet demandé,
les renderers WebView distincts, la température batterie et l'état thermique ;
`appRendererPssKb` contient la somme PSS synchronisée paquet + renderer, ou
`null` si une mesure nécessaire manque. Il peut être lancé pour
`fr.familiia.app` pendant le scénario QA, mais ne lance pas le scénario et ne
remplace pas le rapport reproductible. Les preuves navigateur et les mesures de
ce banc isolé restent préliminaires jusqu'à l'exécution sur l'APK QA et
l'appareil physique cible.

## Étape préparatoire — E2E synthétique du 5 décembre 2026

`tests/e2e/face-indexing-app.spec.js` ouvre l'application shell et exerce, depuis
le navigateur, une tâche de test construite avec les modules de consentement,
contrôleur, décodeur borné, panneau et worker synthétique. Le scénario valide deux
sélections totalisant 50 PNG générés, une erreur de décodage ignorée, navigation
pendant l'analyse, refus sans lecture, annulation avant la photo suivante,
fermeture du worker et absence de contenu de gabarit dans le panneau. Le garde
réseau bloque et compte toutes les origines autres que le serveur local. Le shell
émet au démarrage une requête locale `GET /api/tags` vers Ollama ; le test la bloque
et autorise seulement cette sonde de disponibilité sans contenu. Toute requête
autre à Ollama (dont `/api/chat`) et toute origine externe font échouer le test.

Commandes ciblées :

```powershell
npm run test:e5:synthetic
npm run test:e5:qa-ui
.\scripts\validate-face-e5.ps1
```

Le mode `face-e5` (lancé en développement avec `npm run dev -- --mode face-e5`)
ajoute un seul point d'entrée QA dans l'écran Importer. Son sélecteur HTML accepte
génériquement les fichiers afin qu'Android ouvre le navigateur Fichiers plutôt que
la galerie Photos ; le contrôleur n'accepte ensuite que JPEG/PNG et leurs métadonnées
déclarées, sans appeler `read()` avant l'accord. Sur Android, choisir uniquement
`Documents/Famili-IA-E5-v2` via « Parcourir », jamais l'onglet Photos. Le parcours
utilise le contrôleur applicatif, le décodeur borné et le worker YuNet/SFace avec
les modèles de test locaux. Les sélections successives s'accumulent dans une tâche ;
le panneau global reste affiché lors des changements de vue et permet l'annulation.
Le mode QA fournit une liste de profils vide, n'écrit aucun résultat et conserve le
reçu de consentement uniquement en mémoire. Il n'est pas inclus dans le build standard.

`test:e5:qa-ui` exerce maintenant le parcours dans l'application QA avec le vrai
worker ONNX et les deux vrais modèles locaux ; le worker et les réponses modèles ne
sont pas remplacés par des mocks. L'observateur Playwright retient uniquement le
premier résultat dans les scénarios navigation/annulation pour rendre ces transitions
déterministes. Les quatre cas couvrent le refus avant toute préparation, le lot des
50 fixtures synthétiques v2, une image faciale procédurale isolée et l'annulation
depuis une autre vue. Le réseau est limité à l'origine locale, le stockage Web est comparé
avant/après, `loadProfiles()` reste vide et le worker évite explicitement l'appel au
matcher quand aucun profil n'est fourni.

Chaque jeu chargé vérifie les 50 tailles et SHA-256 contre son manifeste local.
Le v2 combine 25 mosaïques abstraites et 25 paires faciales procédurales
identiques : il exécute YuNet et SFace sur le lot complet sans introduire de
photos réelles. Un cas facial isolé vérifie aussi la détection et le statut
`unknown` sans profil, sans rapprochement ni association. Le build QA expose
uniquement des métriques volatiles de durée d'initialisation, durée du lot et
intervalles `requestAnimationFrame`; aucune donnée d'image ou biométrique n'y
figure. Les deux modèles sont demandés depuis l'origine QA locale. Aucune
fixture n'est persistée ni copiée dans le build.

Le build `npm run build:e5` inclut le worker/modèles uniquement en mode QA ; les
50 PNG restent hors de `dist/`. Le build signale des chunks volumineux, avertissement
non bloquant. Ces preuves sont **préliminaires** : elles ne constituent ni campagne
Android/WebView, ni mesure de ressources, ni validation de qualité E.4 ou juridique
E.6. Utiliser uniquement des fixtures synthétiques, sans photos utilisateur.

## Parcours intégré

### Ordre obligatoire de préparation

1. La sélection ajoute uniquement des descripteurs et leurs métadonnées déclarées ;
   aucune méthode `read()` n'est appelée.
2. `start()` ferme la sélection et demande l'accord explicite de la tâche.
3. En cas de refus, l'itérateur n'est jamais consommé : `prepare()`,
   `loadProfiles()` et `descriptor.read()` ne sont pas appelés. La source est
   libérée et `dispose()` est appelé.
4. Après accord, le contrôleur passe à l'état `running`, puis appelle une seule
   fois `prepare({ signal })`. Cette préparation peut charger le worker et ses
   modèles locaux, mais ne reçoit aucun octet photo.
5. Après la préparation, `loadProfiles()` est appelé; la campagne E.5 fournit
   une liste vide. Les descripteurs sont ensuite lus, contrôlés, décodés et
   analysés un par un.
6. Après succès, refus, annulation ou erreur — y compris une erreur de
   préparation — la source est libérée et `dispose()` est appelé. Une erreur de
   préparation fait échouer la tâche; une erreur de nettoyage est exposée par
   `cleanupError` sans remplacer l'erreur initiale.

Valider dans l'application construite :

1. sélection locale explicite, accord avant chaque tâche et refus sans lecture ;
2. ajout successif de fichiers à une seule tâche, progression et erreurs par
   fichier ;
3. traitement séquentiel dans le worker, buffers transférés, aucun embedding en
   sortie, annulation entre éléments et nettoyage sur erreur ;
4. propositions confirmables uniquement, inconnus/ambiguïtés sans écriture ;
5. retrait pendant et après une tâche, avec arrêt et purge attendus ;
6. absence d'accès cloud implicite, d'appel Qwen et de requête externe liée aux
   photos ou aux modèles pendant le test local.

## Appareils et mesures

- Tester l'APK et le WebView Android de l'application sur un appareil physique
  cible ; conserver Chromium/AVD comme tests complémentaires, non substituts.
- Tester le parcours PC Windows dans la configuration réellement distribuée.
- Exécuter un lot synthétique de 50 photos, ainsi que l'annulation, erreurs,
  changements de vue, coactivité OCR/Qwen et reprise après erreur.
- Mesurer démarrage, temps de traitement, PSS/RSS disponible, fluidité, température
  et batterie. Comparer aux budgets candidats du plan sans les transformer en
  garanties universelles.
- Répéter les mesures pertinentes et consigner appareil, OS, WebView, build,
  modèle, réseau, méthode d'échantillonnage et limites.

## Suite de tests et critères

- E2E existants : `tests/e2e/face-onnx-analysis-worker.spec.js`,
  `tests/e2e/face-analysis-worker.spec.js` et
  `tests/e2e/face-onnx-engine.spec.js` couvrent des workers/bancs synthétiques.
- `tests/e2e/face-indexing-app.spec.js` conserve le harnais synthétique indépendant ;
  `tests/e2e/face-e5-qa-interface.spec.js` vérifie le parcours QA intégré avec les
  modèles ONNX réels, le réseau local uniquement, le refus, la progression, la
  navigation, l'annulation, le nettoyage et l'absence de persistance/association.
- Un E2E réussi ne vaut pas mesure de mémoire matérielle ; une mesure sur appareil
  ne vaut pas qualification E.4 ni validation E.6.
- Toute divergence, absence d'appareil, échec réseau, fuite d'état ou dépassement
  des budgets est rapporté comme écart ; ne pas cocher E.5 sur la base d'un banc
  isolé.

## Décision de qualification E.5 — état au 7 décembre 2026

La campagne intégrée a été exécutée sur la Galaxy Tab A8 SM-X200 sous Android
14 avec les fixtures synthétiques v2. Cinq passages complets sont retenus ;
un passage est conservé comme incident mais exclu parce que l'appareil était
alimenté par USB. Une tentative à batterie faible a été interrompue avant
consentement et avant toute lecture de fichier.

| Domaine | Résultat consigné | État au regard du budget initial |
|---|---|---|
| Latence du lot | Médiane de 46,161 s ; chacun des cinq passages valides dépasse 30 s. | Non conforme aux seuils médian ≤25 s et passage ≤30 s. |
| Démarrage à froid | 5,896–6,275 s. | Conforme à ≤8 s. |
| Mémoire | PSS maximal 792,125 MiB ; `MemAvailable` minimal 785,117 MiB ; récupération en 4,851–5,009 s. | Conforme aux trois seuils mémoire. |
| Fluidité | p95 publié 33,4 ms ; deux passages dépassent 300 ms ; aucun dépassement de 500 ms. | Non conforme aux seuils p95 ≤33,3 ms et maximum ≤300 ms ; critère >500 ms conforme. |
| Thermique | Batterie maximale 30,2 °C, hausse maximale 0,8 °C, statut maximal 0. | Conforme aux seuils thermiques. |
| Réseau | Trois requêtes locales par passage ; aucune origine externe ni requête Qwen observée dans le WebView. | Conforme aux vérifications réseau rapportées ; ce n'est pas une capture au niveau des paquets. |
| Consommation | Données descriptives, sans période de repos appariée. | Aucun verdict ; le protocole ne fixe pas encore de seuil. |

Le parcours fonctionnel rapporté a validé le consentement, le refus sans
traitement, la navigation et l'annulation ; aucun résultat n'a été enregistré
et aucune association n'a été produite. Les contraintes de persistance et
d'isolation QA sont restées respectées.

**Décision de pilotage :** le budget de 25 s est considéré comme inatteignable
sur la Galaxy Tab A8 avec l'architecture et les modèles actuellement retenus.
La médiane mesurée de **46,161 s** est conservée comme référence observée, et
non comme nouveau seuil déjà approuvé. Le passage instrumenté de **55,032 s**
reste un diagnostic unique, non comparable directement à la campagne, car le
coût de son instrumentation n'est pas mesuré.

Le budget définitif de latence reste **à statuer** après consolidation des
durées individuelles et décision produit. Le compte rendu de campagne identifie
l'APK installé par le SHA-256 `21F224…FB0BD7`, distinct du SHA-256
`D1B570…DBFEE6` de l'instantané de pré-vol. Les deux APK QA sont conservés dans
le dossier local d'artefacts et leurs empreintes ont été vérifiées en lecture
seule le 7 décembre 2026. L'APK QA courant, également conservé, a le SHA-256
`6BFA63A9F6AF83BD5130B7FB3FD97C3520E320CF0049FE85B44ACF69DA95371C` et
correspond au fichier `android/app/build/outputs/apk/debug/app-debug.apk`
actuellement présent. Il s'agit d'un troisième build QA, pas de l'APK de la
campagne. L'inventaire de l'APK courant confirme la présence du worker, des
modèles YuNet/SFace et d'un artefact ONNX WASM. Ces APK sont des artefacts QA
Debug, non des releases produit.

Cette vérification établit l'identité des copies locales, mais ne constitue pas
une inspection directe de l'appareil après la campagne. Le lien avec l'APK
installé reste fondé sur le compte rendu de campagne. La valeur exacte du
passage le plus lent et les maxima bruts de fluidité ne sont pas consignés ici ;
aucune limite révisée ne doit être déduite du passage instrumenté seul.

### Décision du propriétaire — redéfinition des budgets

Le 7 décembre 2026, le propriétaire a confirmé que les objectifs initiaux de
latence ne sont pas atteignables sur la Galaxy Tab A8 4 Go avec l'architecture et
les modèles testés, au vu des cinq passages valides consignés ci-dessus. Cette
conclusion est limitée à l'appareil, au build et au protocole mesurés ; elle ne
constitue pas une impossibilité générale ni un nouveau seuil d'acceptation.

Les seuils initiaux et les résultats de cette campagne sont conservés sans
modification. De nouveaux seuils doivent être motivés et arrêtés avant la
prochaine campagne ; aucun seuil de remplacement n'est encore décidé. E.5 reste
ouverte jusqu'à cette décision et à une nouvelle campagne produisant les preuves
requises. Les sorties restent limitées aux candidats et mesures agrégées, sans
nom ni association persistée, conformément à FACE-029.

Windows reste dans le périmètre du plan tant qu'une décision documentée ne l'en
retire pas. Les éléments consignés ici ne démontrent pas à eux seuls la validation
du parcours intégré dans la configuration Windows visée.

**Conclusion : E.5 reste ouverte et non conforme aux budgets initiaux.** La
référence observée ne qualifie pas à elle seule une nouvelle limite de latence.
E.4 et E.6 restent des portes indépendantes et ne sont pas modifiées par cette
décision.
