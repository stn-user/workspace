# Famili-IA — plan opérationnel restant

**Plan actif, révisé le 3 décembre 2026.** Il remplace la feuille de route active précédente, archivée à l'identique dans [DEVELOPPEMENT_PLAN_old.md](./DEVELOPPEMENT_PLAN_old.md). L'archive conserve les décisions, validations et cases cochées historiques ; elle ne constitue pas le plan d'exécution courant.

Ce plan détaille les six chantiers demandés : terminer et cadrer l'intégration applicative de Qwen3:8b, rendre les pages plus intuitives et y intégrer progressivement la direction graphique Prisme, ajouter une navigation par glissement sur mobile, simplifier l'indexation sans dépasser les autorisations, revoir les alertes familiales, puis décider et mettre en œuvre un modèle économique. Les capacités et états décrits ci-dessous sont le point de départ constaté, pas une promesse de livraison.

Une étude exploratoire distincte, décrite après le chantier 8, évalue l'extraction de texte des PDF, compare des modèles conversationnels et étudie la faisabilité de la reconnaissance faciale. Elle ne modifie pas le moteur actuel et n'autorise pas l'intégration de reconnaissance faciale.

Une case ne peut être cochée qu'après réalisation du parcours complet, exécution des vérifications indiquées, documentation des résultats et revue des changements. Un test simulé n'est pas une validation sur un compte fournisseur ou un appareil réel.

## 1. État de départ constaté

- L'application est un projet JavaScript/HTML/CSS avec Capacitor Android. Le dossier et la cible iOS ne sont pas présents dans le dépôt au 25 novembre 2026 ; une construction et des essais natifs iOS exigent macOS/Xcode.
- L'Assistant applicatif utilise encore `qwen3:8b`, prompt `1.1.0`, en mode local sur ordinateur, activé par défaut depuis le 28 novembre 2026 (sans opt-in). Son intégration reste expérimentale et ne doit pas être confondue avec le modèle choisi pour Cline.
- Le téléchargeur Android référence le GGUF officiel Qwen3-1.7B Q8_0, dont la licence exacte est documentée ci-dessous. Sur Galaxy Tab A8, le téléchargement et le SHA-256 sont vérifiés. Après un premier dépassement de 240 s, une optimisation limitée (batch natif 512→128, budget de sortie 512→192) a produit une réponse Qwen avec citation littérale sur fixture synthétique, visible au contrôle effectué environ 60 s après l'envoi. À ce contrôle, le PSS était de 2 471 912 Kio et le SWAP PSS de 2 365 741 Kio ; l'application était toujours active. Pas de crash/OOM observé, mais la pression mémoire reste élevée et ni la latence exacte ni le pic mémoire ne sont mesurés. Le build APK passe avec Gradle 8.14.3. Un test JVM synthétique confirme qu'un fichier Q4 préexistant n'est pas altéré par le téléchargement Q8 ; la coexistence physique et la mesure d'espace disponible restent à vérifier.
- A5 (40 cas synthétiques) a reçu une revue sémantique indépendante 40/40 `pass`, mais confirme uniquement ce contrôle. D3 (20 cas) a réussi les contrôles de décision/barrière et les huit sorties admissibles ; la lecture sémantique D3 était interne, non indépendante. A2.2 reste rejetée : les campagnes n'atteignent pas 18/18 conformes. **Qwen n'est pas qualifié globalement.** Détails : [évaluation de l'Assistant](./docs/architecture/assistant-evaluation.md).
- L'import local propose une sélection de fichiers et, sur le Web compatible, un choix explicite de dossier. Le scan natif existant est limité au répertoire Documents de l'application ; ce n'est pas un accès automatique à tout le stockage du téléphone. Les listes de formats varient selon les parcours et doivent être harmonisées avant d'annoncer une couverture complète.
- Aucun gestionnaire de glissement entre vues n'a été trouvé dans les fichiers de navigation examinés. La vue Famille et les alertes sont enregistrées localement ; aucun partage vérifié entre comptes ou appareils n'est livré.
- Aucun flux d'achat ou de facturation n'a été trouvé dans les dépendances et modules applicatifs examinés. Les offres et prix précédemment évoqués demeurent des hypothèses, pas des décisions.

## 2. Principes et règles d'exécution

- Traitement local par défaut. Ne pas transmettre documents, photos, requêtes familiales, coordonnées, index, extraits ou secrets à un service distant sans décision et information explicites.
- Ne pas demander d'accès global aux fichiers. Un scan automatique éventuel ne couvre que le périmètre précisément choisi et accordé par l'utilisateur, et seulement les formats réellement pris en charge.
- Ne pas élargir permissions, authentification, chiffrement, synchronisation, migrations, partage ou suppression sans une mission explicite, une décision documentée et des critères de validation adaptés. Ne jamais supprimer les originaux de l'utilisateur.
- Respecter les conventions d'interface de [CLAUDE.md](./CLAUDE.md), notamment les composants et tokens existants, les états d'erreur, les preuves/provenances utiles et une aide compacte placée au point d'action plutôt qu'en paragraphes répétés.
- Pour la refonte graphique, suivre le [guide d'adoption Prisme](./docs/guide/prisme.md) et ses [compositions interactives](./docs/guide/prisme.html) : adoption par vue, composants `ui-*` réutilisés, pas de nouveau thème global ni de remplacement implicite de la navigation.
- Pour chaque lot Cline, appliquer le [guide de mission et de contrôle](./docs/guide/developpement-assiste.md), lire les fichiers concernés et vérifier l'état Git avant modification. Protéger les modifications préexistantes, suivre un périmètre borné et livrer code, tests et documentation ensemble.
- La configuration souhaitée de Cline est décrite dans [`.clinerules`](../../.clinerules/execution-commandes.md) : Plan = OmniRoute / NVIDIA Poolside Laguna XS ; Act = Ollama local / `qwen3:14B`. Ce routage concerne Cline seulement ; il ne modifie pas le modèle applicatif Qwen3:8b.
- Ne pas installer de dépendance, modifier la configuration d'un fournisseur, créer de compte, effectuer un achat ou créer un commit sans autorisation adaptée.

## 3. Ordre recommandé

1. Vérifier la configuration et le protocole de travail Cline, puis prendre une base de tests/documentation.
2. Stabiliser le parcours existant de Qwen3:8b sans changer le prompt sans preuve.
3. Intégrer progressivement Prisme et simplifier les vues par lots, en commençant par une tuile de l'Accueil ; en parallèle, cadrer puis implémenter les gestes de navigation après validation du parcours cible.
4. Étudier l'accès automatique à un dossier autorisé avant tout changement de permission ou scan natif.
5. Décider si le partage des alertes est local au même appareil ou entre comptes/appareils ; n'implémenter le second qu'après décision d'architecture.
6. Choisir les offres et canaux de vente après estimation des coûts et retours utilisateur ; le paiement vient en dernier, après approbation explicite.
7. Conduire les validations sur les plateformes réellement livrées et décider du lancement ou du report.

Les étapes de recherche et de décision peuvent avancer en parallèle. Aucun chantier dépendant d'un choix sensible ne passe en implémentation tant que ce choix n'est pas approuvé.

---

## Chantier 1 — Étendre l'usage applicatif Qwen3:8b

**Objectif :** rendre Qwen3:8b utilisable, en local et sur opt-in, depuis Recherche et l'Assistant pour répondre à des questions fondées sur les documents présents dans Famili-IA. La qualification globale est une décision séparée : elle ne bloque pas une mise en œuvre expérimentale et ne doit pas être annoncée sans preuves suffisantes. Le choix Cline `qwen3:14B` ne remplace pas le modèle applicatif.

### Étapes à réaliser

- [x] **1.1 — Fixer le périmètre d'usage :** navigateur sur ordinateur, Ollama sur `127.0.0.1:11434`, modèle `qwen3:8b`, prompt `1.1.0`, usage par défaut depuis Recherche et l'Assistant (sans opt-in depuis le 28 novembre 2026), questions limitées à 500 caractères et jusqu'à huit extraits vérifiés (1 024 caractères par extrait, 8 192 au total). Pas de connaissances générales, de document complet, de nom de fichier ou d'historique transmis.
- [x] **1.2 — Intégrer Qwen à Recherche :** conserver l'index local et ses filtres pour choisir les résultats ; sur soumission explicite et opt-in, permettre une réponse Qwen à partir des seuls extraits vérifiés correspondants. Ne pas présenter cette étape comme une recherche sémantique ou un reclassement du corpus.
- [x] **1.3 — Élargir l'usage dans l'Assistant :** autoriser des questions documentaires plus générales et des réponses synthétisées à partir de plusieurs extraits et sources locales vérifiés, même sans extraction préalable d'un fait unique. Conserver les citations littérales, la provenance, l'abstention en absence de preuve et l'invalidation des réponses périmées.
- [x] **1.4 — Vérifier les cas de sécurité et d'état :** absence de preuve textuelle, fait manquant, ambiguïté, conflit, instruction hostile dans un document, citation invalide, modèle indisponible, annulation et modification du document pendant la génération. Une sortie invalide ou obsolète ne doit jamais être affichée comme une réussite.
- [x] **1.5 — Séparer mise en œuvre et qualification :** conserver l'étiquette expérimentale. La qualification globale exige un protocole versionné, des seuils de qualité, une revue sémantique indépendante reliée aux sorties exactes et des limites publiées. A2.2 demeure rejetée jusqu'à une nouvelle décision/version qui satisfait ses critères ; A5 et D3 ne sont pas des qualifications globales.
- [x] **1.6 — Trancher le déploiement mobile séparément :** ne pas appeler Ollama sur le téléphone via `127.0.0.1`, ne pas ouvrir Ollama au réseau local et ne pas élargir CORS. Une cible mobile exige une architecture et une revue dédiées avant toute implémentation.

**Critères de sortie :**

- Seuls la question et des extraits de texte vérifiés, issus du contexte local retenu, sont transmis ; jamais un document complet, un nom de fichier ou l'historique.
- Recherche conserve son index et ses filtres déterministes ; Qwen ne reçoit que les preuves des résultats correspondant à la recherche et aux filtres actifs.
- Aucun appel modèle sans extrait vérifié admissible, en cas d'ambiguïté ou de conflit ; les résultats déterministes restent visibles si Qwen est désactivé ou échoue.
- Chaque affirmation affichée passe le schéma et la validation de citations littérales ; les preuves et sources correspondantes restent visibles.
- Les réponses tardives, annulées, non citées ou liées à un instantané périmé sont écartées avec un état explicite.
- Aucun réseau externe n'est utilisé par le parcours local et aucune action ne peut être exécutée sur la seule instruction du modèle.
- Un éventuel statut « qualifié » reste distinct de l'usage expérimental et doit satisfaire les exigences de revue indépendante. La qualification n'est pas un préalable à la livraison de cet usage expérimental.

**Tests et preuves à fournir :** tests unitaires de validation/barrière et de sélection de plusieurs extraits ; tests navigateur pour Recherche et Assistant, opt-in, refus, erreur, annulation et invalidation ; vérification avec données fictives et réseau local uniquement. Noter les résultats réels sans confondre test applicatif et qualification du modèle.

### Validation de l'intégration — 27 novembre 2026

- `node --test tests/assistant-local-qwen.test.js tests/search-quality.test.js tests/assistant-qwen-development-gate.test.js` : 30/30 réussis.
- `npx playwright test tests/assistant-ui.spec.js tests/search-qwen.spec.js --grep "Qwen"` : 14/14 réussis ; inclut opt-in, refus, annulation, citations, injections et modification d'une source pendant une génération dans les deux parcours. Le premier passage a échoué sur une attente de résultat local devenue invalide après modification de la preuve ; l'assertion a été corrigée pour vérifier l'état réel « Aucun résultat », puis les 14 tests ont réussi. Le contrôle initial de l'opt-in Assistant a aussi été rejoué seul : 1/1 réussi.
- `npm run build` : réussi.
- Smoke Chromium vers Ollama local `qwen3:8b`, avec une facture synthétique uniquement : 2 appels à `/api/chat`, preuve littérale visible dans Recherche et l'Assistant, aucun appel HTTPS observé. Une première tentative de smoke n'a pas produit de résultat à cause de l'encodage du script PowerShell et d'une requête fixture mal ciblée ; le smoke corrigé a réussi.
- Ces résultats valident le branchement expérimental et ses barrières, pas la qualité sémantique générale du modèle. La qualification globale reste ouverte et A2.2 reste rejetée.

### Qwen3:8b par défaut sur PC — 28 novembre 2026

- **Décision utilisateur :** « activé sans demande d'autorisation » sur PC et pas de mode désactivable. Les cases « expérimental » de Recherche et de l'Assistant sont supprimées ; Qwen3:8b répond à chaque recherche et à chaque question de l'Assistant lorsque Ollama est disponible. Le traitement reste sur le poste (`127.0.0.1:11434`) : aucun service externe n'est appelé.
- **Détection et repli :** `checkLocalQwenAvailability()` lit seulement `GET /api/tags` (aucune donnée documentaire) et alimente le badge de l'Assistant (prêt / Ollama non démarré / modèle introuvable / non disponible sur mobile). Sans Ollama ou en cas de sortie invalide, l'Assistant affiche la réponse des règles locales avec la mention « Réponse issue des règles locales » et Recherche garde ses résultats avec un message explicite.
- **Garde-fous inchangés :** question ≤ 500 caractères, huit extraits vérifiés au plus, citations littérales, aucune action déclenchée par le modèle, invalidation des réponses périmées, annulation. Prompt `1.1.0` inchangé. Qwen3 reste **non qualifié globalement** (A2.2 rejetée) : l'interface n'affiche plus « expérimental » mais ne revendique aucune qualification.
- **Vérifié :** `npm run test:e2e` : 10/10 (dont Qwen par défaut avec Ollama simulé et données fictives, repli sans Ollama, mobile sans appel à Ollama) ; `node --test` ciblés : 31/31 ; smoke réel avec `qwen3:8b` sur une facture fictive : Recherche en 9 s, Assistant en 2 s, appels limités à `GET /api/tags` et `POST /api/chat` en local, aucune requête externe.
- **Non fait :** qualification du modèle, restauration des anciens tests navigateur Qwen (annulation, modification de source pendant génération, injections), campagnes de qualité. Android : voir la section suivante.

### Qwen3 embarqué sur Android — 29 novembre 2026

- **Décisions utilisateur :** llama.cpp natif via pont Capacitor, Qwen3-1.7B quantifié, téléchargement automatique en Wi-Fi non limité uniquement avec progression, dépendance autorisée. Qwen3:8b ne tient pas sur les appareils de test (≈ 5,2 Go) : Android utilise donc un modèle plus petit, **non évalué** (`1.1.0` du prompt inchangé).
- **Livré :** plugin `LocalLlm` (JNI + téléchargeur vérifié par SHA-256 avec reprise), sortie contrainte par grammaire GBNF, validation et citations identiques au PC, badge d'état (téléchargement %, attente du Wi-Fi, prêt), repli explicite sur les règles locales tant que le modèle n'est pas prêt. Détails et limites dans [assistant-evaluation.md](./docs/architecture/assistant-evaluation.md). Aucune permission ajoutée.
- **Vérifié :** `node --test` (Qwen Android, Ollama, recherche, barrière) : 40/40 ; `npm run test:e2e` : 10/10 ; build Web ; `gradlew :app:assembleDebug` (arm64-v8a + x86_64) ; sur l'émulateur Android 16 (x86_64, 4 Go) : téléchargement automatique du modèle (1,28 Go, SHA-256 vérifié), parcours réel import d'une facture fictive → Recherche → Assistant avec citation « Montant total : 321 euros TTC » (≈ 2 min par réponse sur l'émulateur), attente du Wi-Fi en données mobiles (0 octet transféré), reprise automatique au retour du Wi-Fi et reprise d'un fichier partiel après arrêt de l'application.
- **Non vérifié / limites :** aucun appareil Android physique (la vitesse de l'émulateur x86 n'est pas représentative d'un ARM réel ; une réponse peut durer plusieurs dizaines de secondes, délai maximal 240 s) ; qualité du modèle 1,7B non mesurée (il peut ne pas produire de citation littérale et déclencher le repli) ; pas de téléchargement en arrière-plan ; iOS non concerné ; mémoire et batterie non mesurées ; CPU ARM sans optimisation `dotprod`/`i8mm` (compatibilité prioritaire).

### Cible Android Qwen Q8_0 — intégration, optimisation limitée et essais physiques — 3 décembre 2026

**Décision utilisateur :** retenir comme cible Android `Qwen3-1.7B-Q8_0.gguf`, publié par Qwen dans le dépôt officiel `Qwen/Qwen3-1.7B-GGUF`. Le téléchargeur Android est configuré pour ce fichier et son téléchargement physique est vérifié ci-dessous. Cette décision ne change pas Qwen3:8b sur PC et ne qualifie pas le modèle ; la qualification, les autres cas du runtime et la validation de la distribution restent à faire.

**Preuve de licence du fichier cible :** à la révision immuable [`90862c4b9d2787eaed51d12237eafdfe7c5f6077`](https://huggingface.co/Qwen/Qwen3-1.7B-GGUF/tree/90862c4b9d2787eaed51d12237eafdfe7c5f6077), le [README](https://huggingface.co/Qwen/Qwen3-1.7B-GGUF/blob/90862c4b9d2787eaed51d12237eafdfe7c5f6077/README.md) et le [fichier LICENSE du même dépôt et de la même révision](https://huggingface.co/Qwen/Qwen3-1.7B-GGUF/blob/90862c4b9d2787eaed51d12237eafdfe7c5f6077/LICENSE) déclarent/fournissent Apache-2.0. Le [GGUF exact](https://huggingface.co/Qwen/Qwen3-1.7B-GGUF/blob/90862c4b9d2787eaed51d12237eafdfe7c5f6077/Qwen3-1.7B-Q8_0.gguf) est publié avec le SHA-256 `061b54daade076b5d3362dac252678d17da8c68f07560be70818cace6590cb1a` et une taille annoncée de 1 834 426 016 octets. Apache-2.0 permet l'usage et la redistribution commerciale sous ses conditions, notamment la remise d'une copie de la licence et la conservation des mentions applicables. Cette preuve vise ce fichier et cette révision seulement ; elle ne constitue pas un avis juridique ni une qualification de qualité.

**Avancement de l'intégration :**

- [x] Épingler dans `ModelDownloader.java` l'URL officielle, la révision, le nom de fichier, la taille de 1 834 426 016 octets et le SHA-256 exacts ci-dessus ; actualiser `MODEL_NAME` et le libellé côté `local-qwen-android.js`. La validation SHA-256 avant publication, le téléchargement en Wi-Fi non limité, la reprise contrôlée et la marge de 300 Mio restent inchangés.
- [x] Isoler le cache cible sous le nom `Qwen3-1.7B-Q8_0.gguf` et son fichier partiel propre. Le Q4_K_M préexistant est ainsi ignoré par le nouveau téléchargeur, conservé sans modification et jamais chargé sous l'identité Q8_0 ; aucune suppression automatique n'est ajoutée.
- [ ] Mesurer l'espace disponible et valider le téléchargement lorsque l'ancien cache Q4_K_M coexiste avec le Q8_0. Décider séparément d'une éventuelle fonction de nettoyage ; ne pas supprimer automatiquement le cache existant sans approbation explicite ni toucher aux données utilisateur.
  - [x] Test JVM avec fichiers synthétiques : le téléchargement d'un Q8 conserve octet pour octet un fichier nommé comme l'ancien cache Q4. Cela vérifie l'isolation du code, pas l'espace disponible ni la coexistence sur appareil avec un cache réel.
- [ ] Vérifier sur le runtime llama.cpp actuellement épinglé que le GGUF exact se charge et que le template, la grammaire GBNF, les citations, l'annulation, les erreurs et le repli local fonctionnent toujours. Une réponse structurée et une citation littérale ont été observées dans le retest synthétique ci-dessous ; le premier essai physique avait affiché le repli local après 240 s, mais cela n'a pas été revalidé après optimisation. Les tests Node couvrent le contrat du pont avec un plugin simulé, pas l'exécution JNI/llama.cpp. Annulation native, erreurs natives, repli sur le build optimisé et cas limites restent à vérifier. Ne mettre à jour le runtime ou les dépendances que si un échec reproductible l'exige et après validation séparée.
  - [x] `node --test tests/local-qwen-android.test.js tests/assistant-local-qwen.test.js` : 23/23 réussis sur données synthétiques ; couverture simulée des états sans modèle prêt, citation stricte, annulation, délai de 240 s, erreur `GENERATION_IN_PROGRESS`, erreur `UNSUPPORTED` et erreur native générique. Le délai applicatif rejette aussi si une génération simulée ne se termine pas après l'annulation ; une annulation pendant la vérification d'état ne démarre pas le moteur, et l'échec du pont d'annulation est journalisé. Les tests JVM du garde Java passent 3/3 et couvrent l'annulation avant démarrage et le rejet d'un chevauchement. `:app:externalNativeBuildDebug` compile le JNI pour `arm64-v8a` et `x86_64`. Le test instrumenté `:app:connectedDebugAndroidTest` passe 1/1 sur SM-X200/Android 14 et vérifie uniquement qu'un signal déjà posé est observé avant l'ouverture d'un chemin GGUF synthétique absent ; il ne valide pas l'annulation pendant le chargement ou la génération ni l'inférence llama.cpp. Une tentative manuelle supplémentaire a chargé le GGUF exact par JNI, puis s'est arrêtée avant la génération car la mémoire disponible était sous le seuil de sécurité de 512 Mio ; l'annulation pendant une génération active reste non vérifiée.
  - [x] Test instrumenté manuel sur SM-X200/Android 14 d'un chemin GGUF synthétique absent : le JNI retourne l'`IllegalStateException` attendue (« Le fichier du modèle est illisible. »), 1/1 réussi sans charger le modèle ; l'application et le cache Q8 vérifié sont restés présents. Cela couvre uniquement cet échec de chargement, pas les erreurs de contexte, génération ou repli.
- [x] Fixer avant l'essai les critères avec l'utilisateur (3 décembre 2026) : taille et SHA-256 exacts ; téléchargement seulement en Wi-Fi non limité avec au moins `SIZE_BYTES + 300 Mio` libres ; aucune donnée documentaire envoyée ; réponse structurée et citation littérale sous le délai applicatif de 240 s, sans crash/OOM ; relever l'espace, le PSS et la latence. Utiliser uniquement des fixtures synthétiques et conserver le cache Q4 intact.
- [x] Exécuter le premier essai physique sur le Galaxy Tab A8 ARM64 : téléchargement Q8_0 et empreinte exacts, puis question sur un document synthétique. Le relevé et son échec de délai sont consignés ci-dessous ; cet essai ne vaut pas réussite d'inférence.
- [x] Refaire un smoke test physique après optimisation limitée, sans changer de modèle ni de contexte : réponse Qwen structurée et citation littérale visibles sur la fixture synthétique environ 60 s après soumission ; PSS/SWAP PSS relevés, application toujours active, aucun crash/OOM observé. La latence exacte et le pic mémoire n'ont pas été mesurés ; la pression mémoire reste élevée. Ce smoke test ne qualifie pas le modèle.
- [x] Tester avec des fixtures synthétiques la reprise `.part` via HTTP 206, le redémarrage si le serveur ignore `Range`, le rejet d'un offset incohérent, le rejet d'une taille annoncée ou d'un SHA-256 incorrect, et la préservation d'un cache Q4 synthétique pendant le téléchargement Q8 (`:app:testDebugUnitTest --tests fr.familiia.app.ModelDownloaderTest`, 6/6). Ce banc JVM ne touche pas la tablette et ne prouve ni une reprise après interruption réseau réelle ni la coexistence physique et l'espace disponible avec un ancien cache Q4_K_M.
- [ ] Confirmer l'absence de trafic externe hors téléchargement du modèle. La capture par socket a échoué faute de permission Android ; conserver cette limite jusqu'à une mesure réseau adaptée.
- [x] Inclure la notice et la copie Apache-2.0 Qwen préparées dans [public/THIRD_PARTY_NOTICES.md](./public/THIRD_PARTY_NOTICES.md) et `public/licenses/Apache-2.0.txt` dans l'APK Debug ; vérifié dans l'archive à `assets/public/THIRD_PARTY_NOTICES.md` et `assets/public/licenses/Apache-2.0.txt` après `npm run build`, `npx cap copy android` et `:app:assembleDebug` avec Gradle 8.14.3. Ce contrôle ne clôt pas l'inventaire général des composants et notices d'E.6.
- [x] Terminer les tests ciblés du parcours Android, les E2E concernés, le build Web et la validation de l'APK : `node --test tests/local-qwen-android.test.js` 12/12, `npm run test:e2e` 23/23 sur Chromium local avec connecteurs isolés et fixtures synthétiques, tests JVM synthétiques du téléchargeur 6/6, `npm run build` réussi et APK Gradle 8.14.3 assemblé. Le 4 décembre 2026, nouvel APK assemblé après les changements d'annulation via `npm run build`, `npx --no-install cap copy android` et Gradle 8.14.3 `:app:assembleDebug` ; signature, identifiant du package, bundle web, notices/licence et bibliothèques JNI `arm64-v8a`/`x86_64` vérifiés dans l'archive. `:app:connectedDebugAndroidTest` a réussi 1/1 test instrumenté sur SM-X200/Android 14, avec un chemin GGUF synthétique absent ; aucun modèle n'a été chargé. Le runner a ensuite laissé le package et son répertoire privé absents ; l'APK a été réinstallé en installation neuve avec l'accord de l'utilisateur, sans restauration ni téléchargement à ce stade. Le smoke test Q8_0 antérieur a réussi sur Galaxy Tab A8 ; latence exacte et pic mémoire non mesurés. Le modèle a ensuite été re-téléchargé par le téléchargeur intégré, taille et SHA-256 épinglés vérifiés ; l'essai d'annulation active s'est arrêté sur son garde mémoire avant de lancer une génération. Coexistence physique Q4, capture réseau et annulation effective pendant le runtime restent ouvertes.

**Essai physique — Galaxy Tab A8 SM-X200, Android 14, `arm64-v8a`, 3 décembre 2026 :** le modèle a été téléchargé en Wi-Fi non limité. Avant le téléchargement, `df` indiquait 4,4 Go disponibles ; après, le fichier privé `Qwen3-1.7B-Q8_0.gguf` mesurait exactement 1 834 426 016 octets et `sha256sum` retournait `061b54daade076b5d3362dac252678d17da8c68f07560be70818cace6590cb1a`. L'espace disponible après téléchargement était de 3,3 Go. Aucun fichier Q4_K_M n'était présent sur cette installation neuve ; aucun cache ni modèle n'a été supprimé.

Le parcours démo initial n'a pas sollicité Qwen, car ses exemples ne sont pas des sources admissibles à l'Assistant. Un fichier local synthétique `Qwen-tab-a8-smoke.txt` a ensuite été importé ; la recherche déterministe a retrouvé le passage littéral `Montant total : 8 917 euros TTC` et le nom de fichier. Qwen n'a toutefois pas renvoyé de sortie dans les 240 s : l'interface a explicitement affiché le repli issu des règles locales. **Ce résultat est un échec du critère de latence, pas une réponse Qwen ni une qualification du modèle.** Les mesures `dumpsys meminfo` échantillonnées toutes les 10 s ont atteint 2 568 749 Kio de PSS et 2 247 605 Kio de SWAP PSS ; aucun crash/OOM n'a été observé. Après le délai, l'application a été arrêtée pour éviter de laisser le test consommer des ressources ; le GGUF reste présent. La fixture synthétique reste dans l'inventaire local de l'application ; aucune photo, donnée personnelle ou profil n'a été importé.

La capture des connexions par `adb shell ss` a échoué avec `Cannot open netlink socket: Permission denied`. L'isolation réseau de l'inférence est cohérente avec le code local, mais l'absence de tout trafic externe autre que le téléchargement n'est pas prouvée par une capture de l'appareil.

**Retest après optimisation — même Galaxy Tab A8, fixture synthétique :** `local-qwen-android.js` réduit `maxTokens` de 512 à 192 ; `local_llm_jni.cpp` réduit le batch natif de 512 à 128. Le contexte de 4096 et le modèle Q8_0 restent inchangés. `cap copy android` puis Gradle 8.14.3 ont produit l'APK, installé par-dessus l'application existante. Après mise à jour, le GGUF privé était toujours présent à 1 834 426 016 octets et son SHA-256 restait `061b54daade076b5d3362dac252678d17da8c68f07560be70818cace6590cb1a`. Sur `Qwen-tab-a8-smoke.txt`, l'interface a affiché « Réponse Qwen3 locale · citations contrôlées », `Montant total : 8 917 euros TTC` et sa citation littérale. La réponse était visible dans la capture prise environ 60 s après l'envoi ; la durée exacte n'a pas été instrumentée. Au relevé suivant, `dumpsys meminfo` indiquait 2 471 912 Kio de PSS et 2 365 741 Kio de SWAP PSS ; le processus de l'application était encore actif. Aucun crash/OOM n'a été observé pendant ce smoke test. Cette mesure ponctuelle n'est pas un pic mémoire ; la pression mémoire reste élevée. L'annulation, les erreurs et le repli du runtime ne sont pas revalidés par ce test.

**Vérification JNI instrumentée — Galaxy Tab A8 SM-X200, Android 14 :** le 4 décembre 2026, `:app:connectedDebugAndroidTest` a exécuté `LocalLlmNativeCancellationDeviceTest` (1/1, 0 échec). Le test pose l'annulation puis appelle `load` avec un chemin GGUF synthétique inexistant ; le JNI lève bien `CancellationException` avant toute ouverture du fichier. Ce contrôle n'a chargé aucun modèle et ne prouve pas l'annulation pendant un chargement ou une génération active. Après le test, le package et son répertoire privé n'étaient plus présents ; l'APK Debug vérifié a été réinstallé en installation neuve avec l'accord de l'utilisateur. Avec un accord distinct, le modèle a ensuite été re-téléchargé par le téléchargeur intégré ; taille et SHA-256 correspondent à la cible épinglée, et le fichier est conservé dans le cache privé.

**Tentative d'annulation active — Galaxy Tab A8 SM-X200, Android 14 :** le 4 décembre, le test manuel `cancellationInterruptsActiveNativeGenerationWithSyntheticPrompt` a trouvé le Q8 vérifié et `LocalLlmNative.load()` a réussi. Le contrôle a ensuite observé moins de 512 Mio disponibles et a libéré le modèle avant de démarrer la génération ; aucune annulation de génération active n'a donc été mesurée et aucun crash/OOM n'a été observé. La mémoire disponible est remontée à 1 967 568 Kio après libération ; l'application et le cache Q8 sont restés installés. Le garde du test rapporte désormais une mémoire insuffisante comme test ignoré : seuil avant chargement relevé à 1,75 Gio, seuil après chargement maintenu à 512 Mio. L'APK de test compile et a été installé manuellement sans désinstaller l'application. La seconde tentative autorisée n'a pas été lancée : la mémoire disponible mesurée juste avant était de 1 109 588 Kio, puis de 1 334 320 Kio après installation du test APK ; les contrôles suivants sont restés sous le seuil de 1,75 Gio : 1 397 996 Kio après libération manuelle, 1 664 836 Kio au précontrôle, 1 711 700 Kio au contrôle suivant, puis 1 083 244 Kio au dernier contrôle. L'application et le cache Q8 sont présents et la taille/SHA-256 du modèle sont toujours conformes ; aucun nouveau test n'a été démarré.

**État et limites :** le code Android vise le Q8_0 officiel dont la licence exacte est établie, et le fichier exact est présent sur la Tab A8. Une inférence réelle avec sortie Qwen et citation littérale a maintenant réussi sur une fixture synthétique après réduction du budget de génération et du batch natif ; cela ne constitue ni une évaluation de qualité ni une qualification globale. La compatibilité complète du runtime, l'annulation, les erreurs, l'autonomie et le comportement thermique restent non vérifiés. La mémoire et le swap observés sont élevés. Un test JVM synthétique confirme la préservation d'un fichier Q4 nommé comme un ancien cache, mais la coexistence physique n'est pas testée. Les anciennes installations et le cache Q4_K_M peuvent subsister ; ils ne sont plus ciblés par le nouveau téléchargeur et ne sont pas supprimés. A2.2 reste rejetée et aucune qualification globale n'est revendiquée.

---

## Chantier 2 — Rendre les pages intuitives et intégrer la direction graphique Prisme

**Objectif :** faire évoluer progressivement les vues actives vers la direction graphique Prisme, tout en rendant leur action principale, leur état et la suite à donner plus immédiatement compréhensibles. Réduire les explications répétitives, sans cacher les informations nécessaires aux décisions, à la confidentialité, à la provenance ou à la sécurité. Le parcours mobile principal comprend désormais cinq destinations : Accueil, Recherche, Foyer (route Maison), Rappels (route Alertes) et Vos données. Paramètres est accessible depuis l’en-tête ; Profil et famille est une rubrique de Paramètres, également accessible depuis Foyer. Le menu web ne duplique pas cette entrée.

### Étapes à réaliser

- [x] **2.1 — Établir l'état initial des vues :** pour Accueil, Recherche, Assistant, Importer, Alertes, Famille, Maison, détails, Profil, Vos données et les autres vues actives, relever titre, action, hiérarchie visuelle, composants, texte répété, provenance, limites et états vide/chargement/erreur/succès/action requise. Capturer les vues retenues avant toute modification. *Avancement : premier relevé et captures de dix vues à 390 px dans l'[inventaire](./docs/guide/chantier-2-inventaire.md) ; fiches de détail et états non nominaux restent à inventorier. Lot 1 (tuile Accueil) livré techniquement : −16,8 % de mots à 390 px, tests ciblés et build réussis. Lot 2 (Recherche) : −24 % à l'état vide, −14 % avec un résultat, 29 tests ciblés et build réussis. Lot 3 (Assistant) : −23 % à l'état initial, −15 % après une réponse, tests ciblés et build réussis. Lot 4 (Maison et Famille) : environ −36 % et −28 % à l'état vide, tests ciblés et build réussis. Lot 5 (Alertes) : tuile date corail, surtitre/sous-titre retirés, 20 tests ciblés et build réussis. Lot 6 (Importer et Vos données) : −13 % et −12 % de mots visibles, permissions et limites conservées, 33 tests ciblés et build réussis. Lot 7 (Profil, Plus et fiche de détail) : −25 % et −13 %, 33 tests ciblés et build réussis. Toutes les vues actives ont reçu Prisme ; validation utilisateur obtenue le 28 novembre 2026 (voir « Validation du chantier 2 » ci-dessous).*- [x] **2.2 — Définir le langage visuel et son raccordement :** utiliser la galerie Prisme et le guide d'intégration pour faire correspondre les compositions aux composants et tokens `ui-*` existants. Charger les styles Prisme de façon locale à la vue ; ne pas recolorer le `body` ni créer un système de composants concurrent. Le réagencement mobile convenu conserve les routes et fonctions métier existantes.
- [x] **2.3 — Fixer l'ordre et les objectifs des lots :** commencer par une tuile d'Accueil reliée à une action existante, puis proposer les lots cohérents suivants (preuve Recherche/Assistant, Foyer/Maison, Rappels/Alertes). Avant chaque lot, convenir avec l'utilisateur des vues concernées et du résultat attendu ; mesurer les mots/blocs avant et après. Les cinq destinations sont désormais le parcours mobile convenu ; la navigation desktop reste distincte.
- [x] **2.4 — Simplifier sans supprimer l'information utile :** garder près de l'action les permissions, le consentement, les erreurs, les limites d'accès et de couverture, les preuves/provenances, confirmations et conséquences de suppression. Ne retirer que les répétitions sans utilité décisionnelle ; conserver des libellés visibles, sans substituer des icônes ou infobulles permanentes au texte.
- [x] **2.5 — Intégrer par petits lots réversibles :** appliquer les composants Prisme aux vues ciblées en conservant les mécanismes, données et états métier existants. Réorganiser la navigation mobile conformément aux choix explicites de l'utilisateur sans supprimer les routes ; les vues secondaires restent accessibles depuis leurs liens contextuels, et Paramètres depuis l’en-tête. Respecter les illustrations comme décor (jamais une photo personnelle), les couleurs d'état sémantiques, le mouvement réduit, les tokens et les dialogues de production.
- [x] **2.6 — Valider chaque lot avant de poursuivre :** comparer les captures avant/après et vérifier la compréhension de l'action, des états et des limites ; consigner les incompréhensions et corrections, puis obtenir la validation utilisateur du parcours. Ne pas généraliser à d'autres vues avant cette validation.

**Critères de sortie :**
- Chaque vue modifiée possède un relevé avant/après de sa hiérarchie, ses composants et son nombre de mots/blocs ; les éléments conservés servent à l'action, à la sécurité, à une limite ou à un état.
- Les styles Prisme sont isolés aux vues retenues et réutilisent les tokens et composants de production ; aucune régression globale ni changement involontaire de routes, destinations ou fonctions n'est introduit.
- Aucune information requise pour le consentement, la provenance, la couverture, une erreur ou une action destructive n'a été supprimée ou reléguée dans une infobulle.
- Le parcours principal de chaque vue reste réalisable au clavier et sur petit écran ; le contenu reste accessible au lecteur d'écran et les cibles tactiles respectent les règles du projet.
- Les états vide, chargement, erreur, succès et action requise restent distincts et véridiques.
- Les illustrations restent identifiables comme décoratives et ne suggèrent pas de données ou de capacités absentes ; les couleurs n'encodent pas seules un statut.
- La validation utilisateur ou le test de compréhension prévu pour chaque lot est consigné ; une simple réduction du nombre de mots ou une ressemblance à la maquette ne suffit pas.

**Tests et preuves à fournir :** tests Playwright pertinents par vue, audit d'accessibilité ciblé, vérification responsive et captures avant/après pour les vues touchées ; tests existants de navigation simple et d'accessibilité à adapter au lieu d'ajouter un second système d'interface. Exécuter uniquement les tests structurants du lot ; consigner toute vérification non exécutée. Le test de la galerie Prisme ne valide pas à lui seul l'intégration aux vues applicatives.

### Validation du chantier 2 — 28 novembre 2026

- **Décision utilisateur :** après essais sur smartphone et dans le navigateur, le visuel de chaque vue est validé et l'ensemble du chantier est coché sur sa demande explicite.
- **Livré au-delà du périmètre initial :** navigation à cinq destinations ; Paramètres (apparence, aide, offres, Profil et famille, gestion des données) accessible depuis l'en-tête ; export, sessions et effacement local déplacés de Vos données vers Paramètres ; anneau de couverture interactif et inventaire en cartes ; tuile vide de Rappels ; kit de composants [kit-aurore](./docs/guide/kit-aurore.md).
- **Vérifié le 28 novembre 2026 :** `npm run test:e2e` : 7/7 réussis (vues et apparence à 320/390/1 400 px, onboarding, Paramètres, Rappels vide, gestion des données, anneau, import → Recherche → Assistant → alerte) ; `npm run build` réussi ; `node scripts/export-aurore-kit.js --check` réussi.
- **Limites consignées, non levées par cette coche :** seule la suite `tests/e2e/application.spec.js` est présente ; les 23 anciens tests navigateur retirés pendant la refonte (dont les parcours Qwen Recherche/Assistant et l'audit d'accessibilité) ne sont pas restaurés ; aucun essai sur appareil physique iOS ; états d'erreur et de chargement non inventoriés vue par vue ; `npm test` échoue sur le contrôle `test-sanity.mjs` (mots « Architecture » et « Phase » absents), antérieur à ces lots.

---

## Chantier 3 — Navigation entre vues par glissement sur iOS et Android

**Objectif :** permettre un changement de vue par geste horizontal sur les appareils natifs sans gêner le défilement, les champs ou les sélecteurs.

### Étapes à réaliser

- [x] **3.1 — Définir le parcours :** décision utilisateur du 29 novembre 2026 : cinq destinations principales dans l'ordre du menu (Accueil → Recherche → Foyer → Rappels → Vos données), glisser à gauche pour la suivante et à droite pour la précédente ; aucun bouclage aux extrémités. Les sous-vues ne sont pas incluses. Le swipe passe par `showView()` et garde la navigation/hash existants ; le retour système n'est pas redéfini.
- [ ] **3.2 — Vérifier la disponibilité des plateformes :** implémentation compatible avec Capacitor Android/iOS, mais aucune cible `ios/` ni environnement macOS/Xcode n'est présent. iOS n'est pas annoncé comme disponible ou validé ; cette étape reste bloquée par la création/configuration de sa cible.
- [x] **3.3 — Implémenter un geste borné :** écoute tactile passive uniquement dans le contenu des vues principales, sur Android/iOS natifs dont le plus petit côté logique est ≤ 600 px. Le mouvement doit dépasser 72 px et être nettement horizontal ; scroll vertical, formulaire, texte sélectionné, dialogue, contrôle interactif, zone horizontale défilante et multi-touch sont ignorés. Aucun plugin ni permission ajouté.
- [ ] **3.4 — Préserver les comportements existants :** `showView()` maintient les boutons, routes, hash, historique, focus, accessibilité et mouvement réduit ; Playwright confirme le retour d'historique. Lors du smoke test Android, `KEYCODE_BACK` n'a pas modifié le hash ; comme le gestionnaire natif n'a pas été modifié, le comportement attendu du retour système doit encore être confirmé sur appareil. Cette vérification reste ouverte.
- [ ] **3.5 — Valider sur appareils réels :** essais sur smartphones Android et iOS requis ; l'émulateur Android API 36 n'est pas un appareil réel et ne clôt pas cette étape.

**Critères de sortie :**

- Le geste aboutit uniquement à une destination prévue et ne saute aucune vue.
- Un mouvement vertical, un geste commencé dans un champ ou un contrôle horizontal ne change pas de vue.
- Le retour système, les boutons de navigation, l'historique et les URL/hash restent cohérents.
- Aucune navigation involontaire n'est observée pendant un scroll ou une saisie ; le geste respecte les réglages de mouvement réduit.
- Les résultats sont validés sur au moins un appareil Android et un appareil iOS ; sinon, la partie non testée reste explicitement bloquée et non cochée.

**Tests et preuves à fournir :** tests unitaires du détecteur de geste et de ses seuils, tests navigateur/tactiles pour les exclusions, build Capacitor, essais manuels sur appareils physiques, tests d'accessibilité et de navigation retour. Aucun build Web seul ne valide iOS.

### Validation partielle du swipe — 29 novembre 2026

- **Parcours retenu :** les cinq destinations du menu uniquement ; gauche = suivante, droite = précédente ; les extrémités ne bouclent pas. Le menu reste accessible par ses boutons. Les sous-vues, notamment Famille et les fiches, ne sont pas parcourues par swipe.
- **Vérifications automatisées :** `node --test tests/mobile-view-swipe.test.js` : 4/4 ; `npx playwright test tests/e2e/application.spec.js --grep "swipe mobile"` : 1/1 ; `npm run test:e2e` : 11/11. Les tests couvrent l'ordre, les seuils/axes, les exclusions, le non-déclenchement Web, l'état actif, le hash et l'historique navigateur.
- **Builds :** `npm run build` réussi (également exécuté par le build Android) ; `npm run android:check` réussi ; `npm run android:debug` réussi. APK debug : `android/app/build/outputs/apk/debug/app-debug.apk`, 52 166 398 octets, SHA-256 `8D86DB7AD56BAE10AB3780A6E911471D959E464203FF3B5684F404A69B03F747`.
- **Smoke natif émulé :** Android 16 / API 36, émulateur x86_64. Des événements tactiles WebView ont parcouru `#/maison` → `#/alertes` → `#/vos-donnees`, le geste à l'extrémité n'a pas bouclé et le geste inverse a ramené à `#/alertes`. Un premier geste commencé sur une tuile interactive a été ignoré comme prévu. Le test `KEYCODE_BACK` n'a pas changé le hash.
- **Limites / critères ouverts :** aucun smartphone physique Android et aucune cible/appareil iOS testés. Les gestes sur émulateur et les tests Playwright simulés ne les remplacent pas. Les étapes 3.2, 3.4 (confirmation du retour système) et 3.5 restent ouvertes ; aucune validation iOS n'est revendiquée.

---

## Chantier 4 — Simplifier et fiabiliser l'indexation des fichiers autorisés

**Objectif :** réduire les sélections répétitives en évaluant un parcours de scan d'un périmètre explicitement autorisé, sans prétendre accéder à tous les fichiers du téléphone ou du cloud.

### Étapes à réaliser

- [ ] **4.1 — Établir la matrice réelle :** inventorier les formats analysables, les limites par parseur, les points d'entrée et les APIs disponibles sur Web, Android et iOS. Expliquer les différences constatées entre sélection de fichiers, sélection de dossier et répertoire Documents de l'application.
- [ ] **4.2 — Étudier les permissions et les sélecteurs officiels :** pour chaque plateforme, préciser si l'utilisateur peut accorder un accès à un dossier, si cet accès persiste, comment il est révoqué et quelles limites s'appliquent aux fichiers distants. Vérifier les règles officielles au moment de la mission. Ne pas demander un accès global au stockage.
- [ ] **4.3 — Soumettre un choix produit avant l'implémentation :** comparer sélection multiple, dossier choisi explicitement, dossiers favoris et scan récurrent explicitement activé. Présenter les données lues, la portée, la fréquence, l'espace indexé, les coûts/ressources, l'arrêt et la révocation. Demander une décision si le périmètre d'accès s'élargit.
- [ ] **4.4 — Concevoir le parcours autorisé :** afficher le périmètre avant scan, permettre d'exclure des sous-dossiers/formats, montrer la progression réelle, pause/annulation, erreurs, éléments ignorés et reprise. Ne rien indexer avant confirmation de la portée.
- [ ] **4.5 — Implémenter par plateforme validée :** parcourir seulement le dossier ou la source accordé ; traiter les fichiers pris en charge ; conserver provenance et couverture ; réagir correctement à la perte d'accès ou au fichier déplacé.
- [ ] **4.6 — Protéger le cycle de vie :** vérifier ce qui est copié dans Famili-IA, où les extraits/index sont conservés, comment réindexer et supprimer les copies applicatives sans supprimer les originaux. Ne pas synchroniser le contenu vers un fournisseur par défaut.

**Critères de sortie :**

- « Tous les fichiers pris en charge » signifie tous les fichiers admissibles **dans le périmètre choisi et accessible**, jamais l'ensemble du stockage sans restriction.
- Refus, annulation, autorisation partielle, révocation et source inaccessible ne sont ni présentés comme une indexation complète ni traités comme un succès.
- Les formats non supportés, fichiers corrompus, fichiers volumineux et erreurs sont signalés ; les compteurs distinguent découverts, indexés, ignorés et échoués.
- Aucun original n'est déplacé ou supprimé. L'utilisateur peut arrêter le scan et retirer l'index/copie Famili-IA selon les mécanismes existants.
- Les sélecteurs, filtres de formats et indicateurs de couverture reflètent les capacités réellement testées sur la plateforme.

**Tests et preuves à fournir :** fixtures synthétiques par type de fichier ; tests unitaires des formats et du scan borné ; tests d'intégration permission accordée/refusée/révoquée, reprise, doublons et fichiers illisibles ; essais sur appareils Android/iOS requis avant de cocher leur plateforme. Un test simulé ne prouve pas l'accès à une bibliothèque réelle.

**Décision bloquante :** aucune permission globale, surveillance en arrière-plan ou indexation automatique récurrente ne sera activée par défaut. Toute évolution de ce type exige une mission et une décision explicites sur les permissions, la fréquence et les données conservées.

### Avancement — 29 novembre 2026 (aucune case cochée)

- **Décisions utilisateur :** « Tout indexer » par source (OneDrive, Dropbox) pendant que l'application est ouverte (option A), sans jeton conservé ni service appli fermée ; Google Drive reste sur « fichiers choisis » (`drive.file`). Une tâche de fond Android appli fermée (option B) n'est pas engagée : elle exigerait une mission séparée (jeton chiffré, service, revue sécurité).
- **Cause du blocage constaté :** aucun `.env.local` au build, donc les trois connecteurs s'affichaient « non configurés ». L'utilisateur a créé `.env.local` (six variables renseignées, ignoré par Git) ; après redémarrage de Vite, Google, OneDrive et Dropbox passent à l'état prêt sur le Web. Voir [connexion aux sources](./docs/guide/connexion-sources.md).
- **Livré :** les parcours OneDrive/Dropbox ne s'arrêtent plus à la fermeture du dialogue (défaut constaté : ils étaient interrompus) ; barre de suivi fine dans toutes les vues, détail (statut, arrêt, revue) au clic ; connexion lancée directement depuis les lignes Google Drive/OneDrive/Dropbox de l'Importer (dialogue de choix supprimé, permissions conservées sur les lignes, erreurs de connexion affichées sur la ligne, annulation Dropbox par nouveau clic, messages Microsoft explicites) ; dialogue réduit au détail « Indexation <source> » ; tests Playwright isolés de `.env.local`.
- **Vérifié :** `npm run test:e2e` 13/13, dont deux tests Dropbox simulés (connexion directe depuis la ligne, continuation dialogue fermé et vue changée, barre, détail au clic, arrêt) ; le premier échoue bien avec l'ancien comportement. Contrôle visuel de la barre et du détail à 390 px et en 1280 px.
- **Non vérifié / limites :** aucune connexion réelle effectuée par l'assistant (fenêtre OAuth non pilotable, identifiants jamais saisis) ; indexation réelle OneDrive/Dropbox/Google à valider par l'utilisateur. Le hash Microsoft Android codé dans `app.js` a été aligné sur la clé de debug de cette machine et l'utilisateur a mis à jour Microsoft Entra ; la connexion OneDrive native reste à confirmer sur Android. Le mobile suspend l'application en arrière-plan : le parcours s'arrête alors (Dropbox reprend via son point de reprise). Les formats cloud restent TXT/Markdown/PDF ; DOCX/XLSX et photos locales ne sont pas lus depuis le cloud (métadonnées seules). Aucun appareil Android/iOS réel testé. Étapes 4.1 à 4.6 restent ouvertes.

---

## Chantier 5 — Gestion et partage des alertes familiales

**Objectif :** clarifier qui voit et gère une alerte, puis permettre un partage réel uniquement après décision sur l'identité, les autorisations et le transport. Aujourd'hui, la persistance familiale est locale et aucun partage inter-comptes/appareils n'est établi.

### Étapes à réaliser

- [x] **5.1 — Cartographier l'existant :** documenter sources d'une alerte, preuve, échéance, statut, report, notifications et association à un membre ; distinguer les alertes locales des notifications réellement envoyées. *Réalisé le 29 novembre 2026 : voir [alertes et partage](./docs/architecture/alertes-partage.md), section 1, établie à partir du code ; 18 tests unitaires existants rejoués (18/18).*
- [x] **5.2 — Définir les scénarios :** traiter séparément plusieurs membres utilisant un même appareil et plusieurs comptes/appareils. Définir qui peut créer, consulter, corriger, reporter, acquitter ou supprimer une alerte. *Décidé le 29 novembre 2026 : S1 (même appareil : responsable unique par alerte, sans restriction d'actions, car l'appareil est ouvert à tous ses utilisateurs) + S3 (envoi ponctuel). S2 (multi-comptes/appareils) non engagé.*
- [x] **5.3 — Décider les données partagées :** choisir explicitement si le partage porte uniquement sur un résumé d'alerte, sa date et son statut, ou aussi sur une preuve/extrait/document. Définir consentement, destinataires, révocation, rétention, historique et comportement hors ligne. *Décidé : résumé seul (catégorie, date, niveau). Consentement : action explicite à chaque envoi. Destinataires : choisis par l'utilisateur hors de l'application. Révocation : impossible après envoi, et l'interface le dit. Rétention : aucune trace de l'envoi ; sur Android le fichier est réécrit dans le cache privé de l'application. Hors ligne : fonctionne sans réseau.*
- [x] **5.4 — Étudier identité et architecture :** examiner les besoins de compte, d'appartenance au foyer, d'autorisations, de synchronisation, de chiffrement, de conflits, de révocation et de notifications. Préparer les risques et alternatives sans introduire de backend ou d'autorisation dans ce cadrage. *Étude réalisée (section 4 : options A à E, points communs, recommandation) ; aucun backend, permission ni code applicatif ajouté.*
- [x] **5.5 — Obtenir une décision utilisateur avant développement :** valider le scénario retenu, les rôles et les données transférées. Si l'architecture change authentification, chiffrement, synchronisation ou permissions, obtenir une mission dédiée. *Décision obtenue le 29 novembre 2026 : option B (S1 + S3, résumé seul, un responsable par alerte). Aucune authentification, chiffrement, synchronisation ni permission n'est modifié, donc aucune mission dédiée n'est requise pour ce périmètre.*
- [ ] **5.6 — Implémenter et vérifier le périmètre approuvé :** ajouter le parcours complet, ses états d'erreur, la réconciliation des modifications et la désactivation ; maintenir l'alerte locale comme comportement explicite en l'absence de partage. *Livré et vérifié sur navigateur et émulateur Android (voir « Avancement ») ; reste à confirmer l'import du fichier dans un agenda réel et le partage depuis un téléphone physique.*

**Critères de sortie :**

- L'interface dit clairement si une alerte est locale, partagée, en attente ou non synchronisée ; aucun partage n'est inféré d'une fiche familiale locale.
- Chaque membre n'accède qu'aux actions autorisées ; les changements, reports, corrections, conflits et suppressions sont cohérents entre appareils autorisés.
- Le retrait d'un membre ou la révocation bloque tout nouvel accès sans supprimer les originaux ; la propagation des suppressions et la conservation des traces sont documentées.
- Une erreur réseau, un conflit hors ligne ou une permission expirée n'efface pas un choix utilisateur ni ne crée de fausse confirmation.
- Aucune action, notification système ou échéance nouvelle n'est déclenchée par le modèle seul.

**Tests et preuves à fournir :** tests unitaires des rôles et transitions de statut, tests d'intégration multi-profils synthétiques, scénarios hors ligne/conflits/révocation, contrôle des données transférées, tests UI et revue sécurité/confidentialité adaptée. Si aucun backend ou second appareil réel n'est disponible, le partage reste non validé.

### Avancement — 29 novembre 2026 (5.1 à 5.5 cochées ; 5.6 ouverte jusqu'à l'import dans un vrai agenda)

- **Constats clés :** aucune alerte n'était liée à un membre ; `role`/`access` des fiches ne sont jamais appliqués (sur un appareil partagé, aucun contrôle d'accès réel) ; les notifications ne partent que si l'application est ouverte (API navigateur, aucune notification push) ; l'identité d'une alerte dépend de l'identifiant local du document, donc inutilisable entre appareils ; « Marquer comme lue » n'est pas enregistré.
- **Décisions utilisateur :** d'abord S2 (multi-appareils), puis **révision en faveur de l'option B** : fichier agenda (.ics) ou résumé que l'utilisateur envoie lui-même. Périmètre retenu : S1 + S3 ; données **résumé seul** ; **un seul responsable** par alerte ; **@capacitor/share autorisé** pour l'envoi sur Android. S2 n'est pas engagé : il changerait authentification, chiffrement et synchronisation et exigerait une mission dédiée ([alertes et partage](./docs/architecture/alertes-partage.md), section 6). Aucun backend, compte ni notification push n'est ajouté.
- **Livré :** (A) responsable unique par alerte (« Pour : … », sélecteur dans « Gérer cette alerte », filtre par membre, suppression d'un membre → retour au profil courant) ; (B) « Envoyer mes rappels » : agenda .ics (tous les rappels en cours du membre filtré, ou un seul rappel) et résumé texte à copier. Fichier et résumé ne contiennent que catégorie, date et niveau (alarme 3 jours avant, identifiant stable non réversible) : jamais le titre, l'extrait, l'identifiant du document ni le responsable. L'interface précise qu'un envoi ne peut être ni retiré ni mis à jour. Ce n'est **pas** un contrôle d'accès.
- **Vérifié :** 9 tests unitaires nouveaux (attribution, réconciliation, format .ics, absence de fuite, repli RFC 5545, résumé) ; 2 tests navigateur nouveaux (attribution/filtre/rechargement ; téléchargement réel du .ics, résumé copié, export d'un seul rappel, sans nom ni extrait) : `npm run test:e2e` 15/15, 31/31 en tests Node ciblés, build Web réussi. **Sur l'émulateur Android 16 :** `navigator.share` est absent et le téléchargement blob ne crée aucun fichier ; avec `@capacitor/share`, le menu de partage système s'ouvre avec le fichier écrit dans le cache privé, sans erreur ; aucune permission ajoutée à l'APK (`INTERNET` et `ACCESS_NETWORK_STATE` déjà présentes).
- **Non vérifié / limites :** import du .ics dans un agenda réel (Google Agenda, Outlook, Apple) ; partage vers une vraie application sur un téléphone physique (l'émulateur n'offrait que Bluetooth) ; iOS ; aucun suivi des envois ni révocation (par conception). 5.6 reste donc ouverte. Le fichier .ics est réécrit sous le même nom dans le cache privé Android et n'est pas supprimé après l'envoi.

---

## Chantier 6 — Définir puis mettre en place le modèle de monétisation

**Objectif :** choisir une offre durable à partir de la valeur utilisateur et des coûts réels ; ne pas ajouter un prix, un paywall ou des achats avant décision.

### Étapes à réaliser

- [ ] **6.1 — Recueillir les usages et la valeur :** préparer un pilote sans paiement, des scénarios synthétiques et un questionnaire de retour ; identifier les usages indispensables, récurrents et coûteux. Ne pas annoncer comme disponibles les fonctions expérimentales ou prévues.
- [ ] **6.2 — Définir les principes gratuits/payants :** proposer une matrice d'offres et la faire décider. Préserver l'accès aux données, aux preuves essentielles, à l'export et à la suppression, y compris après expiration ou résiliation ; ne pas vendre les données personnelles.
- [ ] **6.3 — Estimer les coûts :** distinguer coûts locaux, stockage, sauvegarde/synchronisation, notifications, support, paiements et services tiers ; établir les hypothèses, fourchettes et coûts par utilisateur/offre.
- [ ] **6.4 — Choisir les canaux et le modèle d'achat :** comparer Web, Google Play et App Store selon les règles officielles en vigueur, frais, taxes, annulation, remboursements, restauration, support et nécessité d'un backend. Ne pas présumer un fournisseur ou un prix.
- [ ] **6.5 — Décider offre, prix et entitlements :** définir identifiants de droits indépendants de l'UI, usage hors ligne, transition d'offre, partage de foyer et expiration ; obtenir une décision produit et les validations réglementaires nécessaires.
- [ ] **6.6 — Implémenter les achats seulement après approbation :** vérifier les transactions côté serveur si l'architecture l'exige, garder les secrets hors client, traiter achat/restauration/annulation/échec/remboursement/expiration et fournir un accès clair à la résiliation.

**Critères de sortie :**

- Les offres et les prix sont approuvés et cohérents avec des coûts documentés, pas déduits d'une ancienne hypothèse.
- Les règles et obligations de chaque boutique sont vérifiées dans leur documentation officielle au moment du choix.
- Aucun secret de facturation n'est dans le client ou le dépôt ; les droits ne reposent pas uniquement sur une préférence locale falsifiable.
- Expiration, remboursement, perte de réseau ou changement d'offre ne bloquent jamais l'accès aux données personnelles, à leur export ou à leur suppression.
- L'achat, la restauration, l'annulation, l'expiration et l'erreur sont éprouvés en environnement de test des boutiques avant toute vente réelle.

**Tests et preuves à fournir :** tests unitaires des transitions d'entitlement, scénarios de facturation sandbox par canal retenu, tests UI de gestion/résiliation, vérification des données et permissions transférées, estimation de coûts vérifiable et revue légale/confidentialité avant commercialisation.

---

## Chantier 7 — Validation transversale et décision de livraison

- [ ] **7.1 — Consolider la matrice capacité/source/plateforme :** marquer disponible, expérimental, simulé, bloqué ou absent ; préciser accès, couverture, tests et limites.
- [ ] **7.2 — Valider les builds et appareils concernés :** Web, Android et iOS uniquement lorsque chaque cible est construite, installée et testée ; conserver les clés de signature hors dépôt.
- [ ] **7.3 — Rejouer les tests ciblés et les tests de non-régression :** utiliser les commandes du projet et ajouter les suites globales seulement quand l'étendue le justifie ; consigner les appareils, versions, résultats et limites.
- [ ] **7.4 — Réaliser les revues sécurité/confidentialité et accessibilité :** vérifier les flux de données, permissions, erreurs, révocation, données familiales, exports/suppressions, lecteurs d'écran, contrastes et navigation tactile selon les lots.
- [ ] **7.5 — Prendre une décision Go/No-Go :** livrer seulement les fonctions validées sur les plateformes annoncées ; garder expérimental ou reporter tout critère incomplet.

**Critères de sortie :** aucun connecteur, partage, traitement de modèle, permission, achat ou comportement mobile n'est annoncé au-delà des preuves disponibles ; les résultats et risques résiduels sont publiés dans la documentation utilisateur et technique.

**Tests et preuves à fournir :** commandes exactes exécutées, résultats bruts utiles, rapport de revue, builds associés à leurs empreintes, tests réels autorisés et liste explicite des validations non réalisées.

---

## Chantier 8 — Recherche sémantique (EmbeddingGemma) et vision des photos *(cadrage ajouté le 29 novembre 2026)*

**Objectif :** améliorer la recherche de documents (PDF inclus) par le sens et rendre les photos indexées retrouvables par leur contenu visuel, en local. Ce chantier est **cadré, non commencé** ; l'utilisateur l'a demandé pour une phase ultérieure. Il peut être placé avant la décision Go/No-Go (7.5) si l'on souhaite l'inclure dans la première livraison.

**État de départ constaté :** EmbeddingGemma (`embeddinggemma:latest`, 768 dimensions) est installé dans Ollama et mesuré seulement par `npm run benchmark:search-embeddings` ; il n'est appelé par aucun écran. Qwen3:8b est un modèle texte et ne voit pas les images. Les PDF sont lus par `pdfjs-dist` (OCR mobile expérimental pour les scans) ; les photos ne sont retrouvées que par métadonnées et annotations saisies. Les mesures disponibles viennent de corpus synthétiques : EmbeddingGemma retrouve mieux les documents (top-1 95,8 % contre 70,8 % pour le lexical) mais ne s'abstient pas seul (0/10 sur les requêtes sans réponse).

### Étapes à réaliser

- [ ] **8.1 — Mesurer EmbeddingGemma sur du texte réel de PDF :** évaluer sur le texte extrait par page, en conservant preuve et provenance, avec un corpus indépendant (documents fictifs ou autorisés) et des requêtes sans réponse. Séparer les PDF scannés (OCR).
- [ ] **8.2 — Cadrer le pipeline hybride :** recherche lexicale/métadonnées + EmbeddingGemma pour proposer des candidats, abstention déterministe conservée, Qwen3 uniquement pour formuler une réponse à partir de preuves vérifiées. Décider si les vecteurs sont calculés à la volée ou persistés ; s'ils sont persistés, définir protection, export, recalcul et suppression avec la source (les embeddings sont des données personnelles dérivées).
- [ ] **8.3 — Cadrer un modèle de vision local pour les photos :** comparer des candidats locaux (famille Qwen3-VL, par exemple 2B/4B/8B via Ollama, et Qwen2.5-VL ; tailles et licences à revérifier sur les sources officielles) selon qualité en français, mémoire, vitesse sur PC et sur Android. Produire des légendes et mots-clés locaux marqués comme générés par un modèle, distincts des annotations de l'utilisateur, recherchables mais jamais présentés comme des faits.
- [ ] **8.4 — Décisions utilisateur avant implémentation :** modèles retenus, traitement des photos en lot (consentement explicite, arrêt, suppression des dérivés avec la photo), plateformes visées, espace disque et temps acceptables. **Aucune reconnaissance faciale ni identification de personnes** : exclue de ce chantier, elle demande une mission et une revue légale distinctes.
- [ ] **8.5 — Implémenter par lots réversibles :** d'abord la recherche sémantique des documents, puis la vision photo ; état de couverture visible (photos analysées / non analysées), repli sur l'existant en cas d'indisponibilité du modèle.
- [ ] **8.6 — Valider :** campagnes de qualité sur corpus indépendant, revue sémantique indépendante des légendes, tests de non-régression, mesures sur appareil réel ; ne rien annoncer comme qualifié sans preuves.

**Critères de sortie :** traitement 100 % local par défaut, sans envoi de photo, texte ou vecteur à un service externe ; abstention préservée lorsqu'aucune preuve n'existe ; légendes de vision identifiées comme générées et supprimées avec la photo ; aucun traitement de visage ; limites de qualité publiées ; le modèle ne déclenche aucune action.

---

## Étude exploratoire — Modèles conversationnels et reconnaissance faciale

**Statut :** en cours — essais locaux partiels réalisés, sans intégration ni sélection définitive. Le chantier 8 conserve son périmètre sans traitement de visage. L'étude faciale est distincte et ne pourra pas utiliser de photos identifiables sans autorisation et consentement appropriés.

### Étapes à réaliser

- [x] **E.1 — Préparer le banc d'essai local :** matériel relevé : AMD Ryzen 7 260, 31,3 Go de RAM, NVIDIA GeForce RTX 5070 Laptop GPU (8 151 Mio de VRAM), environ 800,9 Go libres sur C:. Protocole local établi : modèles conversationnels Q4_K_M, contexte 4 096 et un modèle chargé à la fois ; PDF synthétiques numériques/scannés/mixtes ; corpus facial décrit dans les rapports comme autorisé (27 JPG; 2 MOV volontairement exclus du périmètre JPG). La preuve d'autorisation n'a pas été retrouvée dans les pièces examinées. Les 27 copies de revue correspondent par SHA-256 aux 27 JPG actuels, mais aucun manifeste contemporain des exécutions historiques n'a été retrouvé. L'absence de transfert de données personnelles est rapportée dans les documents; une capture réseau de ces exécutions historiques n'a pas été retrouvée.
- [x] **E.2 — Valider l’extraction locale des PDF sur le périmètre fonctionnel :** confirmer l’import, l’extraction locale et la recherche sur des PDF textuels et scannés, sans transfert externe. Validation : les 5 PDF fournis (10 pages) sont retrouvés par recherche ; sur le scan de 6 pages, 6 segments OCR et les pages 1 à 6 dans l’ordre ; aucune erreur ni aucun avertissement visible. Tesseract.js 6.0.1 avec `tessdata_best` est validé comme candidat fonctionnel Web local pour ces échantillons, pas comme choix de production. La fidélité contre une transcription, les mises en page complexes, la mémoire totale, la comparaison d’autres moteurs, Android et les scans via les connecteurs cloud restent explicitement hors périmètre et non mesurés. Les erreurs de caractères observées sont consignées comme limite.
- [x] **E.3 — Comparer les modèles conversationnels :** comparaison locale des modèles Q4_K_M sur les mêmes scénarios synthétiques, avec contexte de 4 096, température 0 et seed 42. Taille installée, chargement, premier jeton, débit, contrôles de français/contexte, appels d’outils simulés et mémoire sont mesurés ci-dessous. Le résultat est limité à ce jeu de test ; il ne qualifie pas globalement la qualité du français et n’autorise pas une intégration. Le modèle actuel de Famili-IA reste inchangé jusqu’à une décision ultérieure.
- [ ] **E.4 — Évaluer le rapprochement avec des profils inscrits :** reprendre YuNet 2023mar + SFace 2021dec sur Windows, candidats confirmés par le propriétaire, avec poids, empreintes et prétraitement à figer. Le propriétaire réconcilie le jeu courant à 27 photos (20 Face, 34 occurrences de visages, 7 NoFace) par l'ajout de 3 photos au jeu actif antérieur de 24 ; l'ancien compte de 25 bruts incluait une photo exclue. Le dossier local doit être aligné sur les 27 ou toute exclusion documentée. Les formulaires signés V1.0 sont distincts des brouillons du dépôt et rapportés comme couvrant la détection sur la photo inconnue ; ils n'ont pas été examinés. Le propriétaire rapporte que la nouvelle annotation lie un `person_id` à chaque boîte Face, sans valeur manquante ; les rôles doivent encore être alignés localement avec le registre d'autorisations. L'annotation a été faite par une seule personne avec contrôle de cohérence, sans revue indépendante documentée. Les groupes d'acquisition sont estimés. Les copies d'annotations et d'autorisations ont été sorties du dépôt selon le propriétaire ; leur absence aux anciens chemins est vérifiée. Aucun JPG ni justificatif n'a été ouvert. Le propriétaire choisit une campagne formelle limitée à la détection et aux personnes connues ; l'unique sonde inconnue ne permet pas d'évaluer le FAR, et cette portée ne clôt pas E.4. Les critères limités acceptés comme candidats restent à figer après découpage. Le calibrateur `scripts/face-e4-evaluation.js` reste synthétique ; `scripts/face-e4-local-runner.js` autorise uniquement une passe exploratoire locale après les garde-fous, pas une campagne de qualification.
- [ ] **E.5 — Tester les moteurs ensemble et les sources :** valider le parcours intégré local avec les moteurs documentaires sans transfert facial vers un service d'IA. Les budgets de reprise approuvés le 7 décembre 2026 sont consignés dans le [protocole E.5](./docs/validation/face-e5-protocol.md). Cinq passages intégrés sur 50 fixtures synthétiques ont été mesurés sur la Tab A8 et cinq sur Windows Chrome 158.0.8127.108 ; les critères de latence et de fluidité mesurés respectent les budgets de reprise, et les critères mémoire/thermiques Android mesurés sont respectés. Les seuils et résultats initiaux restent historiques et inchangés. E.5 demeure ouverte : les tentatives réseau Windows interceptées doivent être revues, aucune capture paquet/système n'a été faite et la coactivité OCR/Qwen n'a pas été mesurée. La télémétrie thermique Windows est indisponible et ses compteurs mémoire ne sont pas comparables au PSS Android. Les résultats sont QA/synthétiques, non une validation de release produit. La lecture photo cloud est une extension distincte, après revue des accès et accord explicite avant chaque indexation, en plus de l'autorisation individuelle.
- [ ] **E.6 — Décider avant toute donnée réelle ou intégration produit :** documenter les licences et la provenance des outils, modèles et poids ; cadrer l'accord par tâche, l'autorisation individuelle, les mineurs, les inconnus/tiers, l'AIPD, les accès cloud, le coffre, les clés, la conservation et la suppression. Le propriétaire indique assumer en interne les fonctions de projet, sécurité et protection des données ; ces fonctions cumulées ne constituent pas une revue indépendante ni un avis juridique. **Cadrage produit :** application grand public France/UE, Windows et Android d'entrée de gamme (4 Go). Les conditions applicables avant une recette réelle et toute décision de mise en service restent à établir. Voir le [registre des décisions](./docs/architecture/face-decision-register.md) et le [cycle de vie](./docs/compliance/E6/Rgpd/face-data-lifecycle.md).

**Livrable et critères de sortie :** rapport comparatif mesuré, limites et erreurs explicites, recommandation argumentée et décision utilisateur distincte pour chaque outil ou moteur. L'étude ne vaut ni validation juridique ni autorisation de mise en production ; aucune reconnaissance faciale ne sera intégrée avant consentement explicite, revue juridique et décision sur la protection et la suppression des données biométriques.

**Schéma d'intégration cible demandé :** voir [Reconnaissance faciale — architecture cible proposée](./docs/architecture/reconnaissance-faciale-cible.md). Ce document distingue les capacités déjà présentes des composants à construire et des choix encore ouverts ; il ne clôt pas E.4, E.5 ou E.6.

**Références d'exécution :** le [registre versionné des décisions](./docs/architecture/face-decision-register.md) distingue les décisions confirmées des candidats et validations à obtenir ; le plan d'implémentation complet figure ci-dessous. Les protocoles E.4/E.5/E.6 sont liés aux tests pertinents. Le [skill d'implémentation](../../.github/skills/famili-ia-face-implementation/SKILL.md) s'applique uniquement aux travaux faciaux de Famili-IA.

#### Plan d'implémentation concret — v1.0 (4 décembre 2026)

Ce plan est l'ordre de travail concret ; il ne constitue ni une autorisation de
traiter des photos réelles, ni une qualification du moteur, ni une validation
juridique. Le statut des décisions est défini dans le
[registre versionné](./docs/architecture/face-decision-register.md). Les prototypes
et tests des lots de développement utilisent uniquement des données synthétiques.
Cocher une étape seulement après réalisation et preuve ; aucune étape ci-dessous
n'est considérée comme terminée par la création de ce plan.

##### Lot 1 — Gestion des consentements

1. **Objectif :** imposer l'accord explicite de l'utilisateur avant chaque indexation, indépendamment de l'autorisation de chaque personne inscrite.
2. **Fonctionnalités :** dialogue d'information, refus par défaut, accord par tâche, annulation coopérative et reçu minimal local (version, horodatage, portée, acceptation/refus), supprimé à 90 jours.
3. **À créer :** `face-consent.js`, `tests/face-consent.test.js`, `tests/e2e/face-consent.spec.js`.
4. **À modifier :** `app.js`, `index.html`, `styles.css`.
5. **Composants :** service de consentement, dialogue accessible et garde de démarrage de tâche ; aucune donnée biométrique dans l'état général.
6. **Dépendances :** tests synthétiques autonomes ; préalable aux lots 2, 5 et 7.
7. **Risques :** confondre accord de l'utilisateur et autorisation individuelle ; journaliser trop d'informations ; réutiliser un accord périmé.
8. **Critères :** nouvel accord à chaque indexation ; refus/absence = aucun accès aux fichiers ; aucune valeur sensible en log.
9. **Complexité :** Moyenne.

- [x] Décider le contenu/version du reçu et l'information avec les responsables concernés. *Décision produit confirmée le 4 décembre 2026 : reçu local limité à la version de notice, l'horodatage, la portée « indexation faciale locale » et la décision (acceptation/refus), supprimé au plus tard après 90 jours ; dialogue utilisateur non spécialiste. Voir FACE-016. Cette décision n'est pas une validation juridique.*
- [x] Implémenter l'écran et la garde de démarrage. *`face-consent.js` (accord en mémoire par tâche, reçu local expirant, `runConsentedFaceAnalysisTask`, annulation coopérative et état `cancelled`), dialogue `#face-consent-dialog` et panneau d'état/annulation `#face-task-panel` (`face-task-panel.js`, masqué par défaut) dans `index.html`. Le build `face-test` réutilise le dialogue et conserve le reçu en mémoire seulement ; il ne constitue pas un parcours standard, ne satisfait pas le reçu produit à 90 jours et ne valide pas les exigences E.6. Le panneau historique reste non raccordé. L'expiration du reçu produit est purgée pendant l'exécution ou au démarrage suivant, pas pendant que l'application est fermée.*
- [x] Exécuter les tests de refus, nouvel accord, annulation et absence de données sensibles dans les logs. *`node --test tests/face-consent.test.js tests/face-analysis-task.test.js` (17 tests) et `npx playwright test tests/e2e/face-consent.spec.js` (4 tests, dont l'annulation par bouton visible), données synthétiques uniquement ; ne constitue pas une validation juridique.*

##### Lot 2 — Profils et photos de référence

1. **Objectif :** associer une ou plusieurs références à un profil dont l'autorisation individuelle est active.
2. **Fonctionnalités :** sélection volontaire, aperçu, retrait d'une référence et statut d'autorisation séparé.
3. **À créer :** `face-profile-references.js`, `face-enrollment.js`, `tests/face-enrollment.test.js`.
4. **À modifier :** `app.js`, `state.js` (métadonnées non biométriques uniquement) et la vue profil/famille existante.
5. **Composants :** adaptateur de sélection, traitement éphémère de la référence et liaison avec le coffre. Ne pas copier l'original ; le fournisseur Android prototype conserve un instantané chiffré et des identifiants de profil/référence en métadonnées.
6. **Dépendances :** lot 1 ; écriture persistante dépend des lots 3 et 4.
7. **Risques :** utiliser une référence après retrait ; conserver la photo source par inadvertance ; exposer un vecteur dans l'état applicatif.
8. **Critères :** profil non autorisé jamais candidat ; annulation avant coffre sans écriture ; aucun original ni embedding dans `state.js`.
9. **Complexité :** Forte.

- [x] Définir les métadonnées de profil non biométriques et le parcours de retrait d'une référence. *Décisions FACE-018/019 : `faceAuthorization = { status, noticeVersion, timestamp }` par profil, jusqu'au retrait explicite ; `setFaceAuthorization` dans `state.js`, `withdrawAuthorization`/`removeReference` dans `face-enrollment.js`. Le build de test FACE-031 utilise une autorisation de session et persiste les gabarits au coffre Android, sans modifier `state.js`. La purge de suppression de membre et son raccordement au cycle produit restent au lot 7 ; ce build n'en constitue pas la preuve.*
- [ ] Implémenter sélection, aperçu et enrôlement derrière les interfaces des lots 1, 3 et 4. *Partiel : `face-enrollment.js` et la vue expérimentale utilisent le worker via FACE-021 ; le profil `face-test` persiste les références dans le coffre Android, uniquement dans un build dédié. Aucun aperçu dédié n'est fourni ; la persistance des métadonnées produit, le retrait durable et la vérification plateforme restent absents. Tests synthétiques uniquement ; cette tranche ne qualifie pas E.4 ni E.6.*
- [x] Tester refus, annulation et séparation stricte entre état familial et gabarits. *`node --test tests/face-enrollment.test.js` (6 tests) et `npx playwright test tests/e2e/face-profile-state.spec.js` (état IndexedDB limité aux métadonnées) ; données synthétiques uniquement.*

##### Lot 3 — Coffre biométrique local

1. **Objectif :** isoler les gabarits de référence dans un stockage local protégé, distinct du stockage applicatif ordinaire.
2. **Fonctionnalités :** schéma versionné, séparation par profil, lecture/écriture contrôlées, migration, révocation et erreurs explicites.
3. **À créer :** `face-vault.js`, `face-vault-schema.js`, tests du coffre ; fournisseurs natifs Android/iOS, sans persistance biométrique dans le navigateur Web.
4. **À modifier :** pont Capacitor/Android si nécessaire ; pas de clé dans Web Storage, préférences ou logs.
5. **Composants :** interface de coffre commune et faux adaptateur de tests. Décision du propriétaire du 7 décembre 2026 : Android AES-256-GCM avec clé non exportable Android Keystore, instantané chiffré dans `noBackupFilesDir`, aucune récupération/export ; navigateur sans persistance biométrique. iOS est reporté jusqu'à l'existence d'une cible.
6. **Dépendances :** fournisseur Android raccordé uniquement au build de test FACE-031 et non vérifié sur appareil. Restent la revue sécurité, la vérification cryptographique/native, la rotation/révocation de clé, la validation de la purge et les conséquences de suppression/désinstallation ; pas de fournisseur Web à développer. La cible iOS n'existe pas dans le dépôt et nécessitera macOS/Xcode.
7. **Risques :** perte/compromission de clé, migration partielle, fausse promesse d'effacement physique.
8. **Critères :** tests synthétiques de séparation, intégrité, erreurs, migration et purge ; fournisseur réel approuvé par plateforme avant données réelles.
9. **Complexité :** Forte.

- [ ] Vérifier et faire revoir le fournisseur natif avant toute persistance produit. *La décision Android AES-256-GCM/Keystore/`noBackupFilesDir` est consignée. `face-vault-android.js` est désormais raccordé au seul profil `face-test` ; aucune preuve de vérification sur appareil ni revue indépendante n'est encore produite. Les identifiants de profil/référence et le hash photo restent des métadonnées en clair dans l'instantané ; les contenus gabarit/association sont scellés. Rotation/révocation de clé et iOS restent ouverts.*
- [x] Implémenter l'interface et l'adaptateur fictif ; conserver le coffre produit désactivé. *`face-vault.js` (coffre injecté, instantanés versionnés, séparation par profil, lecture limitée aux profils autorisés, échec fermé) et `face-vault-schema.js` ; coffre par défaut `createDisabledFaceVault` : écriture refusée (`disabled`), retraits sans effet. Adaptateur mémoire et « sealer » de test dans `tests/helpers/fake-face-vault.js`. Le fournisseur Android prototype est séparé et n'est appelé par aucun parcours de l'application.*
- [x] Vérifier le contrat du coffre avec le sealer fictif. *`node --test tests/face-vault.test.js` (11 tests) valide séparation, échec fermé, migration et retrait sur adaptateurs synthétiques ; le « sealer » de test n'est pas un chiffrement. Ces tests ne valident pas la sécurité cryptographique du fournisseur Android.*

##### Lot 4 — Intégration du worker YuNet/SFace

1. **Objectif :** rendre le worker existant utilisable par un contrôleur de tâche sans exposer les embeddings des photos analysées.
2. **Fonctionnalités :** protocole de messages versionné, chargement, séquençage, erreurs, annulation et libération des buffers.
3. **À créer :** manifeste/chargeur de modèles et tests de contrat.
4. **À modifier :** `face-onnx-analysis.js`, `face-onnx-analysis.worker.js`, `face-onnx-engine.js` et, si nécessaire, `face-analysis-task.js`.
5. **Composants :** client worker, liaison d'inférence/rapprochement, vérification des artefacts ; seuls statuts/propositions sortent du worker.
6. **Dépendances :** tests synthétiques autonomes ; intégration des profils dépend des lots 2 et 3.
7. **Risques :** inclure les modèles au build avant revue de distribution ; résultats tardifs après annulation ; inférence déjà lancée non interrompue.
8. **Critères :** E2E synthétiques sur résultats, absence d'embedding en sortie, erreurs, annulation et zéro appel réseau.
9. **Complexité :** Moyenne.

- [x] Raccorder le client/worker au contrat interne sans importer le worker dans les parcours Qwen. *Protocole versionné (`face-worker-protocol.js`, version 1 vérifiée dans les deux sens), commande `enroll-reference` dans le worker et `extractReferenceTemplate` dans `face-onnx-analysis.js`, liaison `face-engine-bridge.js` (extraction avec contrôle « exactement un visage », profils issus du coffre filtrés par autorisation active). Aucun import dans les parcours Qwen ni dans `app.js`. Limites : le décodage JPEG/PNG vers pixels RGBA est injecté (`decodeImage`, lot 5) ; la sortie `requiresHumanConfirmation: true` de l'analyse (héritée avant FACE-015) n'est pas encore révisée (lot 6).*
- [x] Garder poids et runtime hors du build produit jusqu'au feu vert de distribution. *`face-model-manifest.js` ne contient que les empreintes SHA-256 et tailles ; `loadVerifiedFaceModels` refuse tout artefact différent. `npm run build` : aucun module facial, poids ni runtime ONNX dans `dist/` (recherche des marqueurs du worker et du protocole).*
- [x] Exécuter les E2E synthétiques d'erreur, annulation, résultat « inconnu » et absence d'embedding en sortie. *`tests/e2e/face-reference-worker.spec.js` (2 tests) en plus des E2E faciaux existants (10/10 réussis avec les autres suites faciales) ; aucun appel réseau externe. Limites : les images sont des motifs synthétiques, pas de vrais visages ; l'annulation en cours d'inférence continue de terminer le worker (comportement existant), la garde du lot 1 laisse l'analyse finir ; mesure sur appareil non faite.*

##### Lot 5 — Pipeline d'indexation locale

1. **Objectif :** orchestrer source locale, consentement, décodage, worker et fin de tâche.
2. **Fonctionnalités :** sélections successives, progression, limites de tâche, annulation, erreurs par fichier et nettoyage.
3. **À créer :** `face-indexing-controller.js`, `face-photo-source.js`, tests du contrôleur.
4. **À modifier :** `app.js`, `native-photo-picker.js`, `index.html`, `styles.css`.
5. **Composants :** machine d'états, décodeur borné, source asynchrone, file séquentielle et adaptation du worker. Première tranche : fichiers explicitement sélectionnés localement.
6. **Dépendances :** interfaces des lots 1–4 ; lot 3 requis pour utiliser les références persistantes.
7. **Risques :** pression mémoire au décodage, travail tardif après navigation, activation implicite de sources distantes.
8. **Critères :** flux synthétique séquentiel ; arrêt avant l'élément suivant ; ressources libérées ; aucun accès réseau ni Qwen.
9. **Complexité :** Forte.

- [x] Implémenter la sélection locale successive et la machine d'états de tâche. *`face-photo-source.js` (descripteurs `{ id, size, type, read() }`, sélections cumulées, plafond de 500 Mo par tâche, plus de cinq photos acceptées, refus individuels par code sans nom ni contenu) et `face-indexing-controller.js` (états `selecting`, `awaiting-consent`, `running`, `completed`, `cancelled`, `refused`, `failed`, un contrôleur par tâche). Aucun fichier n'est lu avant l'accord ; le hash photo est calculé localement après cet accord. Le profil de build dédié `face-test` est raccordé à `app.js`, `index.html` et `styles.css` ; seules les références et associations confirmées sont persistées dans le coffre Android, sans annotation automatique. Le sélecteur natif Android demeure inchangé. Aucun test sur photo réelle ni mesure plateforme n'a été exécuté.*
- [x] Ajouter décodage borné, progression, annulation et nettoyage sur succès/erreur. *`face-image-decoder.js` : dimensions lues dans l'en-tête PNG/JPEG, refus avant décodage au-delà de 50 millions de pixels, réduction du bord le plus long à 2 048 px, fermeture du bitmap, pixels RGBA transférables. Bornes provisoires non mesurées sur appareil (FACE-023). Progression via le runner ; annulation selon FACE-017 ; `dispose()` et libération de la source sur succès, refus, annulation et erreur ; un échec de libération est exposé (`cleanupError`) sans masquer le résultat. Une erreur de lecture ou de décodage ignore la photo (statut `skipped` avec un code) ; une panne de l'analyseur fait échouer la tâche.*
- [x] Tester une tâche synthétique sans réseau, sans Qwen et sans génération de l'élément suivant après annulation. *`node --test tests/face-indexing-controller.test.js` (17 tests) et `npx playwright test tests/e2e/face-indexing-pipeline.spec.js` (3 tests : 8 photos PNG synthétiques en deux sélections avec décodeur et worker ONNX réels, refus, annulation depuis le panneau) ; aucune requête externe. Limites : images synthétiques ; pas de mesure mémoire ni appareil réel ; E.5 reste ouverte.*

##### Lot 6 — Consultation, correction et ambiguïtés

1. **Objectif :** rendre consultables et corrigibles les associations établies automatiquement après qualification E.4.
2. **Fonctionnalités :** consulter, corriger ou supprimer une association ; traiter les non-correspondances et ambiguïtés comme inconnues.
3. **À créer :** `face-match-review.js`, `tests/face-match-review.test.js`, `tests/e2e/face-match-review.spec.js`.
4. **À modifier :** `app.js`, `photo-annotations.js`, `photo-facts.js`.
5. **Composants :** présentation accessible des associations et corrections par le mécanisme d'annotation existant ; aucune validation photo par photo.
6. **Dépendances :** sortie du lot 5 et qualification E.4 avant toute association nominative réelle.
7. **Risques :** score présenté comme certitude, rapprochement erroné ou correction destructive involontaire.
8. **Critères :** associations attribuées uniquement selon les critères validés ; ambiguïté = inconnu ; correction/suppression explicite et réversible selon les décisions de cycle de vie.
9. **Complexité :** Moyenne.

- [x] Construire la consultation accessible des associations, inconnus et ambiguïtés, avec correction et suppression. *`face-match-review-view.js` (panneau `#face-review-panel` dans `index.html`, masqué par défaut) : libellés insérés en texte, boutons étiquetés par personne et photo, zone d'état `role="status"`, suppression réversible, correction et attribution manuelle exigeant un choix explicite ; aucun score ni vecteur affiché. Testé au clavier avec des données synthétiques. Limites : non raccordé à `app.js` ; pas de lecteur d'écran réel testé ; libellés de photos et de personnes fournis par l'appelant.*
- [x] Prévoir l'écriture automatique des associations uniquement après qualification E.4/E.6. *`face-match-review.js` : `FACE_AUTOMATIC_ASSOCIATIONS_QUALIFIED = false` reste inchangé. Le build dédié FACE-031 suit un autre flux : 1 à 3 candidats avec score brut, puis une écriture dans le coffre uniquement après confirmation manuelle ; aucun score ni vecteur n'est stocké. Le modèle reste séparé de `photoAnnotations` (FACE-025) ; `photo-annotations.js`, `photo-facts.js`, la recherche et l'index ne sont pas modifiés. E.4 reste ouverte ; le build de test ne qualifie pas l'écriture automatique.*
- [x] Tester association qualifiée, ambiguïté sans attribution et correction/suppression a posteriori. *`node --test tests/face-match-review.test.js` (12 tests) et `npx playwright test tests/e2e/face-match-review.spec.js` (3 tests), données synthétiques. `requiresHumanConfirmation` supprimé de la sortie du rapprochement et du worker (FACE-026) ; suites faciales : 92/92 tests unitaires et 18/18 E2E réussis.*

##### Lot 7 — Révocation et suppression

1. **Objectif :** propager retrait et suppression à l'accès au profil, aux tâches actives, aux gabarits et aux dérivés.
2. **Fonctionnalités :** invalidation immédiate, annulation de tâches, purge idempotente et trace minimale de résultat.
3. **À créer :** `face-revocation.js`, `face-purge.js`, tests de purge.
4. **À modifier :** lots 1–3 et 5–6 ; modèle d'annotation pour tracer l'origine des associations.
5. **Composants :** coordinateur de retrait, purge du coffre, invalidation des tâches et nettoyage des dérivés. Distinguer les associations issues de la reconnaissance des annotations indépendantes ; préserver les originaux.
6. **Dépendances :** schéma de coffre et provenance des associations automatiques et manuelles.
7. **Risques :** dérivés oubliés, course avec worker actif, effacement d'un original utilisateur.
8. **Critères :** retrait immédiat des profils candidats ; purge répétable ; tests prouvant la préservation des originaux.
9. **Complexité :** Forte.

- [x] Décider la politique applicable aux associations faciales déjà confirmées après retrait. *Décision produit du 4 décembre 2026 (FACE-027) : séparation stricte des provenances ; les associations `face-match` sont des données dérivées et révocables, purgées au retrait d'autorisation, à la suppression d'un membre ou au nettoyage ; les annotations manuelles ne sont jamais supprimées par ces opérations.*
- [x] Implémenter invalidation, arrêt des tâches et purge idempotente des dérivés. *`face-revocation.js` (retrait, suppression de membre, nettoyage ; registre de tâches annulées et attendues avant purge), `face-purge.js` (références du coffre + associations `face-match`, rejouable, erreurs par étape sans contenu), `invalidateAuthorization` dans `face-enrollment.js`, `listProfileIds` dans le coffre, `purgeProfile`/`listProfileIds` dans la revue, crochet `onFamilyMemberDeleted` dans `state.js`. Limites : rien n'est branché dans `app.js` (le crochet et le coordinateur restent à câbler) ; aucune trace persistante du résultat (contenu et rétention à décider) ; l'effacement physique n'est pas garanti ; les tâches en cours sont toutes annulées, pas seulement celles du profil ; la purge à la suppression d'un membre dépend du câblage ou du nettoyage `cleanup()` ; le comportement existant de `deleteFamilyMember` (retrait du membre supprimé des annotations des photos) est inchangé.*
- [x] Tester l'absence de réutilisation du profil retiré et la préservation des originaux. *`node --test tests/face-revocation.test.js` (11 tests) et `npx playwright test tests/e2e/face-revocation.spec.js` (état réel : suppression de membre, échec du listener sans annulation de la suppression, nettoyage) ; 103/103 tests unitaires faciaux et connexes, 19/19 E2E faciaux et 19/19 `application.spec.js` réussis. Les originaux ne sont jamais lus ni modifiés : les modules de purge n'importent rien et ne référencent ni annotations, ni fichiers, ni réseau (test de source). Données synthétiques uniquement.*

##### Lot 8 — Validation E.4

1. **Objectif :** produire une mesure indépendante et reproductible du candidat ; les fixtures synthétiques seules ne qualifient pas le modèle.
2. **Fonctionnalités :** adjudication, calibration séparée, test indépendant, métriques 1:N/FAR/FRR, inconnus et incertitude.
3. **À créer :** [protocole E.4](./docs/validation/face-e4-protocol.md), `scripts/face-e4-evaluation.js`, `scripts/face-e4-local-runner.js`, `scripts/face-e4-local-schema.js`, `scripts/face-e4-exploratory.js`, `scripts/face-e4-inference.worker.js` et leurs tests. Tout corpus autorisé reste hors Git.
4. **À modifier :** `face-matching.js` pour le classement Top-1 sans seuil ; aligner le runner et le décodeur borné sur l'orientation EXIF `from-image` observée dans Chromium, sans hypothèse de pixels bruts. Valider le redimensionnement orienté sur fixtures synthétiques. Seuils test/production distincts.
5. **Composants :** partitionnement sans fuite, contrôle de doublons/rafales, métriques et rapport agrégé.
6. **Dépendances :** critères produit fixés et feu vert E.6 avant tout corpus réel ; harnais synthétique démarrable immédiatement.
7. **Risques :** fuite entre calibrage et test, dépendance des paires, corpus insuffisant ou biaisé.
8. **Critères :** protocole figé avant test tenu à l'écart ; intervalles et limites publiés ; aucune proposition nominative si critères non atteints.
9. **Complexité :** Forte.

- [ ] Adjuger les annotations et approuver le protocole/les critères avant d'ouvrir le test final.
- [x] Tester le partitionnement et les métriques du harnais sur fixtures synthétiques. *`scripts/face-e4-evaluation.js --synthetic` (rapport agrégé `synthetic-mechanics-only`, qualification=false) et `node --test tests/face-e4-evaluation.test.js` (5 tests : séparation calibration/test, personnes et acquisitions liées, doublons, métriques 1:N/FAR/FRR et intervalles bootstrap par personne). Limites : vecteurs et annotations synthétiques ; pas de détection de quasi-doublons ni de qualification modèle.*
- [x] Implémenter et valider le runner exploratoire local sur le périmètre réduit 26/19/32/7 (images/Face/boîtes/NoFace, 4 profils enrôlés, aucun inconnu) avec des fixtures synthétiques seulement. *Le précontrôle exige que `image_width`/`image_height` correspondent aux dimensions non redimensionnées décodées par Chromium en mode EXIF `from-image` et bloque avant le worker en cas d'écart ; le décodeur borné redimensionne dans le même repère. Un JPEG EXIF 6 synthétique vérifie le comportement Chromium et le redimensionnement ; aucun corpus réel n'est utilisé par ces tests. Les contrôles de jointures, rôles, statuts, groupes, doublons binaires, mesures agrégées et limites restent couverts. Le worker journalise les seuils FACE-030 et `maxDetections=8400`. La passe exploratoire ne clôt pas E.4.*
- [ ] Avant tout passage réel, vérifier les entrées autorisées et franchir les préalables E.6 ; consigner les entrées autorisées, appliquer les seuils FACE-030 sans ajustement sur le corpus et archiver le rapport agrégé hors dépôt. Le contrôle binaire SHA-256 ne remplace pas la recherche humaine de quasi-doublons.
- [ ] Après le feu vert E.6, exécuter l'évaluation indépendante et consigner le go/no-go E.4.

##### Lot 9 — Validation E.5

1. **Objectif :** mesurer le pipeline intégré dans le WebView/APK et sur les cibles matérielles.
2. **Fonctionnalités :** parcours E2E synthétique, mémoire/latence, fonctionnement local, coexistence Qwen/OCR, annulation et erreurs.
3. **À créer :** [protocole E.5](./docs/validation/face-e5-protocol.md), `tests/e2e/face-indexing-app.spec.js`, `scripts/validate-face-e5.ps1`, rapport reproductible.
4. **À modifier :** `package.json` pour une commande ciblée ; config Playwright seulement si nécessaire.
5. **Composants :** instrumentation d'une tâche synthétique, mesures d'appareil et capture des requêtes réseau.
6. **Dépendances :** lots 4–7 pour E2E intégré ; essais synthétiques démarrables plus tôt.
7. **Risques :** confondre Chromium/AVD avec l'app réelle ; interpréter des mesures ponctuelles comme garanties.
8. **Critères :** lot synthétique de 50 photos sur appareil cible ; budgets candidats mesurés et écarts rapportés.
9. **Complexité :** Forte.

- [x] Ajouter l'E2E applicatif synthétique et le contrôle des requêtes réseau. *`tests/e2e/face-e5-qa-interface.spec.js` (4 tests réussis) exerce le mode QA dans Importer avec le vrai worker ONNX et les vrais modèles locaux : refus sans préparation, 50 fixtures vérifiées par SHA-256, navigation, progression 50/50, annulation et fermeture du worker. Les 50 mosaïques canoniques ne déclenchent aucune détection ; un cas facial procédural séparé prouve l'inférence SFace et un statut `unknown` sans profils. Le worker n'appelle pas le matcher quand `loadProfiles()` retourne `[]` ; aucune association ni persistance. Le test bloque les origines externes et vérifie l'absence d'appel Qwen. `tests/e2e/face-indexing-app.spec.js` conserve le harnais shell indépendant. Preuves navigateur préliminaires uniquement : elles ne remplacent pas la campagne Android/WebView, les mesures E.5, ni les validations E.4/E.6 ; voir le protocole E.5.*
- [x] Mesurer l'APK/WebView et les plateformes matérielles visées selon le protocole E.5. *Cinq passages valides chacun sur Galaxy Tab A8/WebView et Windows Chrome 158.0.8127.108, sur 50 fixtures synthétiques et l'artefact QA ; les budgets de reprise applicables sont respectés. La première mesure Chrome 158.0.8127.38 est conservée mais exclue de l'agrégat homogène.*
- [x] Consigner les résultats, écarts et limites avant toute décision d'activation. *Résultats, tentatives réseau bloquées, limites, exclusions et manifestes SHA-256 consignés dans le protocole et le dossier local de campagne ; E.5 reste ouverte pour les éléments explicitement listés.*

> **État au 7 décembre 2026 :** la campagne initiale sur Tab A8 reste évaluée
> selon ses seuils historiques. Cinq nouveaux passages Android et cinq Windows
> homogènes sous Chrome 158.0.8127.108 respectent les budgets de reprise
> applicables aux mesures réalisées. E.5 reste ouverte pour la revue des
> tentatives réseau, l'absence de capture réseau système et la coactivité
> OCR/Qwen ; voir les réserves du [protocole E.5](./docs/validation/face-e5-protocol.md).

##### Lot 10 — Validation E.6

1. **Objectif :** obtenir séparément le go/no-go juridique, sécurité et distribution sur le traitement construit.
2. **Fonctionnalités :** examen du flux, consentements, coffre, purge, permissions, licences/notices, responsabilités et dossier AIPD.
3. **À créer :** fiche de décision de mise en service et preuves associées.
4. **À modifier :** cycle de vie, préparation AIPD, dossier conseil/DPO et README E.6.
5. **Composants :** dossier de preuves lié aux versions d'application, modèle, coffre, tests et décisions.
6. **Dépendances :** revue juridique préalable avant données réelles ; clôture finale après lots 7–9 et revue des artefacts distribués.
7. **Risques :** prendre un brouillon pour un avis légal ; confondre conformité, sécurité et performance.
8. **Critères :** avis/décisions attribués aux responsables ; documentation correspondant au flux livré ; aucun déploiement si une validation bloquante manque.
9. **Complexité :** Forte.

- [ ] Obtenir le feu vert préalable avant toute photo réelle ou persistance de gabarit.
- [ ] Compléter les preuves de sécurité, cycle de vie, licences et distribution de la version cible.
- [ ] Consigner la décision finale E.6 et les éventuelles réserves sans assimiler tests et avis juridique.

##### Chemin critique et parallélisme

Chemin d'activation : **décisions produit → lot 1 → lot 3 → lot 2 → lots 4–5
→ lots 6–7 → résultats E.4/E.5 (lots 8–9) → gate final E.6 (lot 10)**.

Les interfaces et tests synthétiques des lots 1, 3, 4 et 8 sont parallélisables.
L'interface du lot 2 peut être simulée avant le coffre. Le lot 10 peut préparer sa
revue pendant le développement, mais son avis final doit porter sur le flux réel.
E.4/E.5 peuvent avancer sur des fixtures synthétiques ; ces essais ne remplacent
pas leur validation réelle.

##### Ordre conseillé pour un développeur seul

1. Établir le registre et les interfaces des lots 1, 3, 4 et 8, sans données réelles.
2. Développer consentement et worker sur fixtures synthétiques ; écrire les tests ciblés.
3. Obtenir les décisions nécessaires au coffre, puis développer les lots 3 et 2.
4. Raccorder le lot 5 ; terminer confirmation et révocation (lots 6–7).
5. Après gate juridique préalable, exécuter la campagne E.4, puis les mesures E.5 intégrées.
6. Clore E.6 sur les preuves de la version et des artefacts exacts.

##### Décisions produit et validations juridiques

**À arbitrer par le produit :** plateformes réellement supportées par la première
version ; conservation ou non de la photo de référence ; contenu/durée du reçu ;
seuils d'acceptation et couverture ; sort des associations déjà confirmées après
retrait ; stratégie de récupération de clé.

**Réservé au conseil juridique/DPO :** fondement et conditions du traitement ;
validité/portée des autorisations, mineurs et représentants ; traitement des tiers
et non-inscrits ; information et exercice des droits ; nécessité/contenu final de
l'AIPD ; rôles et durées juridiquement justifiées ; interprétation juridique des
licences et obligations de distribution. L'équipe technique prépare les preuves,
elle ne tranche pas ces questions.

##### Développement immédiat sans attendre la validation E.6

Peuvent démarrer avec des données synthétiques : dialogue/garde de consentement au
moyen d'un texte provisoire, contrats de coffre et faux adaptateur, intégration de
test du worker, pipeline séquentiel, écran de revue avec candidats fictifs, purge
d'un coffre simulé, protocole/harnais E.4 synthétique et instrumentation E.5.
Aucune photo réelle, lecture photo cloud ou distribution produit des modèles/runtime
ne précède les gates applicables. FACE-031 autorise séparément la persistance dans
le build Android de test dédié avec données synthétiques uniquement.

##### Roadmap chronologique

| Phase | Lots | Sortie |
|---|---|---|
| A — Socle synthétique | 1, 4, interface/faux coffre du 3, harnais du 8 | Contrats et tests ; aucune donnée réelle |
| B — Décisions et prérequis | décisions produit, première revue du 10 | Gate préalable avant toute photo réelle |
| C — Parcours | 3, 2, 5, 6, 7 | Enrôlement, indexation, revue et retrait |
| D — Qualification | 8 et 9 | Résultats E.4 et mesures E.5 |
| E — Mise en service | validation finale du 10 | Go/no-go sur la version réellement livrée |

##### Plan de convergence vers la solution cible — 7 décembre 2026

Ce plan organise la construction du coffre local, du parcours de reconnaissance
faciale et de l'usage de Qwen sans attendre la clôture des campagnes pour avancer
sur le code. E.4, E.5 et E.6 restent des gates pour les données réelles, la
persistance biométrique et la distribution ; elles ne bloquent pas les travaux
synthétiques ni les composants locaux qui n'activent pas ces usages.

**État constaté :** Qwen3:8b est déjà utilisé par Recherche et l'Assistant sur
PC via Ollama ; Qwen3-1.7B-Q8_0 est intégré sur Android via llama.cpp. Il n'y a
pas lieu de créer un second moteur Qwen. Les modules faciaux de consentement,
worker, orchestration, coffre, revue et purge existent. Le fournisseur Android
Keystore et son adaptateur Capacitor sont raccordés au seul build de test FACE-031,
mais n'ont pas encore été validés sur appareil. Le dépôt ne contient pas de cible iOS.

**Invariants de réalisation :** traitement facial local ; aucun octet photo,
recadrage, embedding, profil ou résultat facial vers Qwen ; aucun gabarit
persistant dans l'état général, les exports ou la synchronisation ; aucune
association automatique persistée tant que les gates applicables ne sont pas
franchies. FACE-031 autorise les associations confirmées dans le build de test
dédié avec des fixtures synthétiques. Les originaux ne sont jamais
supprimés par le coffre ou la purge.

| Étape | Travail | Résultat et critère de passage | État |
|---|---|---|---|
| 1 — Architecture du coffre | Fixer les primitives, le stockage, les clés, les sauvegardes, la suppression et les erreurs par plateforme. Android : clé AES-256 non exportable dans Android Keystore, AES-256-GCM avec nonce aléatoire et contexte authentifié, instantané chiffré dans `noBackupFilesDir`; aucune récupération/export. iOS Keychain seulement quand une cible iOS existe ; aucune persistance de gabarit dans le navigateur. | Décision du propriétaire documentée le 7 décembre 2026 ; elle n'est ni une revue indépendante ni une autorisation d'activer le parcours produit. | Décidée pour Android ; iOS non applicable à ce dépôt |
| 2 — Fournisseur natif | Fournisseur Android derrière `face-vault.js`, avec remplacement atomique de l'instantané, échec fermé, format versionné et stockage exclu des sauvegardes. Raccordé uniquement au build de test FACE-031 ; revue et vérifications appareil restent requises avant tout usage produit. Préparer l'adaptation iOS séparément. | Vérifications cryptographiques et natives sur données synthétiques ; aucune donnée réelle. Ne pas promettre l'effacement physique des mémoires flash. | Raccordé au build de test ; non vérifié sur appareil, production désactivée |
| 3 — Profils et enrôlement | Raccorder l'autorisation individuelle, la sélection/aperçu et l'enrôlement existants à l'interface, sans copie de l'original ni gabarit dans `state.js`. | Référence acceptée seulement avec autorisation active, exactement un visage détecté et coffre disponible ; retrait fail-closed. | À faire |
| 4 — Parcours facial local | Raccorder le contrôleur, le décodeur borné, le worker YuNet/SFace et le dialogue de consentement à une tâche locale annulable. Qwen demeure hors du flux ; résultats limités aux candidats et compteurs. | Tests logiciels avec fixtures synthétiques, zéro lecture avant accord, aucune requête réseau ni sortie d'embedding. | À faire |
| 5 — Revue et cycle de vie | Raccorder revue, correction, retrait et purge au modèle de données de l'application ; préserver les annotations manuelles et les originaux. | Écriture bloquée tant que la règle d'association n'est pas compatible avec le registre et le contrat d'implémentation ; purge rejouable et erreurs visibles. | À faire |
| 6 — Qwen dans l'application | Conserver les intégrations PC/Android existantes ; maintenir la frontière question + extraits textuels vérifiés. Ne jamais utiliser Qwen pour détection, rapprochement ou décision d'identité. | Mise à jour ou remplacement du modèle seulement avec une décision et une preuve propres à la plateforme ; aucune donnée faciale dans ses entrées. | Base déjà intégrée |
| 7 — Qualification et distribution | Poursuivre séparément E.4, E.5 et E.6, puis examiner les modèles, notices et artefacts exacts. | La clôture des lots et la décision de mise en service portent sur la version effectivement livrée ; elles ne sont pas déduites des tests logiciels synthétiques. | Ouvert |

**Décision de l'étape 1 :** le propriétaire a retenu le 7 décembre 2026
l'architecture Android Keystore/AES-256-GCM/`noBackupFilesDir`, sans
récupération ni export, et l'absence de persistance biométrique Web. La cible
iOS reste distincte et non implémentable tant qu'aucune cible iOS n'existe.
L'étape 2 a ajouté le fournisseur natif et son adaptateur JS, sans les raccorder
au parcours produit. Le coffre par défaut demeure désactivé. Les vérifications
sur appareil, la revue du code natif et les gates E.4/E.5/E.6 restent requises
avant tout usage réel ou activation produit.

##### Répertoires cibles

Conserver provisoirement la convention actuelle des modules `face-*.js` à la
racine ; ne pas déplacer les prototypes pendant leur raccordement.

```text
projets/famili-ia/
├── face-consent.js, face-profile-references.js, face-enrollment.js
├── face-vault.js, face-vault-schema.js
├── face-indexing-controller.js, face-photo-source.js
├── face-match-review.js, face-revocation.js, face-purge.js
├── face-onnx-analysis.js, face-onnx-analysis.worker.js  # existants
├── public/face-models/                                 # après feu vert de distribution
├── android/app/src/main/java/<namespace>/              # fournisseur natif si retenu
├── tests/face-*.test.js, tests/e2e/face-*.spec.js
├── tests/fixtures/                                     # synthétique uniquement
├── scripts/face-e4-evaluation.js, scripts/validate-face-e5.ps1
└── docs/validation/face-e4-protocol.md, face-e5-protocol.md
```

##### Tickets prêts à créer

1. Créer le contrat et les tests du consentement par tâche.
2. Ajouter le dialogue accessible de refus par défaut.
3. Créer l'interface du coffre et son adaptateur de test.
4. Décider et valider le fournisseur de clé par plateforme.
5. Créer le service d'enrôlement sans stockage d'original dans l'état commun.
6. Raccorder le client YuNet/SFace au contrat worker et tester les sorties.
7. Ajouter le chargeur versionné des modèles, sans les distribuer avant validation.
8. Créer l'orchestrateur local séquentiel, annulable et borné.
9. Ajouter les sélections successives Android à une même tâche.
10. Créer l'écran de revue et l'écriture uniquement après confirmation.
11. Tracer l'origine des associations faciales confirmées.
12. Créer le retrait et la purge idempotente qui préservent les originaux.
13. Figer le protocole et les critères E.4 avant le test tenu à l'écart.
14. Créer le harnais E.4 et ses tests synthétiques de partitionnement/métriques.
15. Exécuter E.4 après autorisation, publier résultats et limites.
16. Ajouter l'E2E applicatif synthétique E.5 et le contrôle réseau.
17. Mesurer E.5 sur les appareils cibles et consigner les écarts.
18. Obtenir la revue juridique, sécurité et licences E.6 sur la version livrée.

#### Suivi existant et critères d'intégration — E.3 à E.6

Les cases et preuves qui suivent conservent le suivi de l'étude et des gates ; elles
ne remplacent pas le plan d'implémentation ci-dessus et restent la source de statut
des étapes E.3 à E.6.

1. **E.3 — Conserver les frontières des modèles existants :** Qwen3:8b sur PC et
   Qwen3-1.7B sur Android sont déjà intégrés. Le benchmark E.3 sur scénarios
   synthétiques ne justifie pas de remplacement ni de qualification globale ;
   le changement Android ci-dessous répond au contrôle de licence, pas au benchmark.
   A2.2 reste non qualifiée. Garder l'analyse faciale indépendante : ne transmettre à Qwen ni
   photo, ni recadrage, ni embedding, et ne lui confier aucune décision d'identité.
   - [x] État actuel consigné : intégrations Qwen présentes, parcours facial
     raccordé uniquement au build de test FACE-031 ; aucun changement de modèle
     n'est justifié par le benchmark.
   - [x] Cartographier les points de construction et d'envoi des requêtes Qwen sur
     PC et Android, puis vérifier leurs champs réellement sérialisés. Ne conserver
     que la question et les éléments textuels documentaires vérifiés prévus par
     leurs contrats ; exclure les octets photo, recadrages, embeddings et données
     de profil.
   - [x] Vérifier que le worker facial et ses résultats ne sont pas importés ni
     routés vers le contexte Qwen, les journaux ou une action d'identité.
   - [x] Ajouter ou compléter des tests de non-régression avec des marqueurs
     synthétiques (photo et embedding) pour les chemins PC et Android ; inspecter
     les requêtes capturées et vérifier que ces marqueurs n'y figurent pas.
   - [x] Exécuter les tests ciblés des contextes documentaires et des deux clients
     Qwen ; consigner le résultat sans assimiler cette vérification à une
     qualification de qualité du modèle.
2. **E.6 — Arrêter le cycle de vie avant d'ajouter la persistance :**
   - [x] Consigner les décisions utilisateur du 3 décembre 2026 : coffre local
     chiffré pour les seuls gabarits de référence ; opt-in de tâche/source et
     consentement facial distinct par personne ; pas d'exclusion produit des
     mineurs une fois le consentement approprié établi, sous réserve de la procédure
     représentant légal/enfant et de sa validation juridique ; plafond de 500 Mo
     de photos source par tâche.
   - [x] Décision du 4 décembre 2026 : accord explicite utilisateur avant chaque
     indexation faciale, distinct de l'autorisation faciale individuelle. La portée
     juridique, les visages non inscrits et les modalités d'enregistrement/retrait
     restent à valider.
   - [x] Préparer un brouillon du cycle de vie et du registre cryptographique dans
     [`face-data-lifecycle.md`](./docs/compliance/E6/Rgpd/face-data-lifecycle.md) ;
     aucun algorithme, mécanisme de clés ou processus de purge n'est choisi ni livré.
   - [ ] Réaliser l'AIPD et la revue France-UE ; valider notamment la procédure de
     consentement, y compris pour les mineurs, avant toute donnée réelle.
   - [ ] Concevoir et valider le chiffrement du coffre, la gestion/protection des
     clés, l'accès local, la conservation, la révocation et la purge.
   - [ ] Vérifier la provenance et les licences des versions exactes des artefacts
     redistribués ; consigner la décision et les notices à joindre.
   - [ ] Confirmer que les permissions des fournisseurs sont suffisantes sans
     élargissement implicite et qu'aucun contenu photo ou vecteur ne part vers un
     service d'IA. Aucun gabarit persistant ne doit être créé avant validation des
     points précédents.
3. **E.4 — Qualifier avant d'afficher des propositions nominatives :**
   - [ ] Arbitrer les désaccords d'annotation déjà constatés et documenter les
     décisions.
   - [ ] Séparer les références, la calibration et le test tenu à l'écart, sans
     doublons de photo ou de rafale entre ensembles.
   - [ ] Fixer les critères d'acceptation et les seuils avant le test indépendant ;
     mesurer FAR/FRR, identification 1:N, abstention sur inconnus, conditions,
     temps et mémoire.
   - [ ] Publier les résultats et limites. Si les critères ne sont pas atteints,
     ne pas activer les associations automatiques. Non-correspondance et
     ambiguïté restent sans attribution ; aucune validation utilisateur photo par
     photo n'est requise après qualification.
4. **E.5 — Raccorder le parcours local :**
   - [ ] Relier le worker ONNX existant à une tâche applicative annulable, après
     validation E.4/E.6, en n'utilisant que les octets originaux.
   - [ ] Garder les embeddings d'analyse éphémères dans le worker ; ajouter
     progression, erreurs explicites, libération des buffers et file séquentielle
     à mémoire bornée.
   - [ ] Vérifier l'annulation entre et pendant les inférences et le nettoyage des
     ressources sur succès, erreur et arrêt.
   - [ ] N'activer les associations automatiques qu'après qualification E.4 et
     validation E.6 ; rendre leur consultation/correction accessible après coup.
     Garder l'enrôlement persistant bloqué jusqu'à validation du coffre et des
     décisions E.6.
5. **E.5 — Ajouter les sources par étapes :**
   - [ ] Traiter les sources locales et cloud autorisées sans plafond fixe du
     nombre de photos ; permettre les sélections Android successives dans la même
     tâche. Respecter le plafond de 500 Mo de photos source par tâche, tous les
     éléments confondus.
   - [ ] Pour Google Drive, conserver le Picker et la sélection explicite, sans
     scan du Drive entier ni élargissement OAuth implicite. **État constaté :**
     `app.js` applique actuellement `maxDriveFiles = 50` aux fichiers Drive de
     tous types (ce n'est pas une limite de cinq photos) ; les photos restent en
     métadonnées seules et la sélection est traitée séquentiellement dans son
     gestionnaire, pas par une tâche de fond durable.
   - [ ] **Cible demandée :** supprimer le plafond fixe total en nombre pour une
     tâche photo, tout en respectant le plafond de 500 Mo par tâche ; traiter la
     file en tâche locale de fond pendant que l'application reste ouverte, avec
     progression, arrêt, erreurs, mémoire bornée et ajout de sélections
     successives si le Picker limite un appel.
   - [ ] Vérifier d'abord que la lecture des octets photo est permise par la portée
     et les méthodes API validées ; conserver les limites par fichier et le
     périmètre explicitement choisi.
   - [ ] Ajouter Google Drive, OneDrive et Dropbox selon leurs capacités et
     autorisations validées, avec opt-in de tâche et consentements faciaux requis ;
     aucune synchronisation biométrique. Une session s'arrête à la fermeture de
     l'application ; l'exécution après fermeture n'est pas dans ce lot.
6. **Valider le lot intégré avant activation :**
   - [ ] Tester erreurs, annulation entre et pendant inférence, révocation,
     doublons, reprises de sélection, absence de fuite réseau et suppression des
     dérivés avec des fixtures synthétiques.
   - [ ] Vérifier plus de 50 éléments synthétiques et un total maximal de 500 Mo
     par tâche pour la file Drive.
   - [ ] Mesurer le parcours intégré dans le WebView Android physique 4 Go et sur
     Windows : mémoire, fluidité, démarrage, inférence, batterie et taille hors
     ligne. Les mesures existantes sur banc isolé ne remplacent pas ces tests.
   - [ ] N'activer le parcours utilisateur qu'après satisfaction des critères
     E.4/E.6 et des validations sources correspondantes.

#### Scénario d'implémentation demandé — rapprochement avec profils (2 décembre 2026)

**Note de version :** ce scénario daté conserve l'historique du cadrage. Son
exigence de confirmation humaine avant chaque association est remplacée par
FACE-015. En cas de différence avec les règles et lots actuels, appliquer le
[registre versionné](./docs/architecture/face-decision-register.md) et le plan
d'implémentation concret v1.0 présenté plus haut dans cette section.

**Cible fonctionnelle, non implémentée :** un profil familial peut recevoir une ou
plusieurs photos de référence et une autorisation biométrique distincte. YuNet + SFace
est le premier moteur candidat derrière un contrat interne remplaçable ; seul un
profil inscrit peut recevoir une proposition nominative. Les autres visages sont
« inconnus » ; après qualification, les profils inscrits autorisés peuvent être
associés automatiquement, avec consultation/correction a posteriori et sans
confirmation photo par photo. Les embeddings de
référence seraient persistés dans un coffre local chiffré ; les embeddings des photos
analysées restent éphémères. Les photos cloud sont une source seulement : OneDrive et
Dropbox selon le périmètre « Tout indexer », après accord explicite avant chaque
indexation faciale et autorisation individuelle, avec
calcul local et aucune synchronisation/IA cloud. Android conserve cinq photos par
sélection et traite les lots successivement.

**Étapes de réalisation :**

1. Définir consentement distinct par personne, mineurs, visiteurs, traitement des
   visages inconnus, retrait, source et portée de chaque session ; compléter l'AIPD
   et la revue juridique avant les données réelles. L'ajout d'une photo au profil
   n'est pas une preuve de consentement.
2. Concevoir le coffre chiffré : mécanisme de chiffrement et clés par plateforme,
   accès, export/synchronisation, durée, remplacement de photo, évolution du modèle,
   retrait, purge et tests de restauration/suppression. Ces choix ne sont pas arrêtés.
3. Créer et tester sur données synthétiques le contrat interchangeable du moteur,
   le worker local, la détection, l'alignement, la comparaison, le résultat « inconnu »
   et l'annulation. Le test synthétique valide le raccordement, pas la fiabilité
   biométrique.
4. Ajouter l'enrôlement de références et la revue manuelle, sans rendre les profils
   admissibles au rapprochement tant que l'autorisation séparée n'est pas validée.
5. Ajouter la lecture locale des octets OneDrive/Dropbox pendant une session
   explicitement autorisée, avec limites de volume/taille, progression, arrêt,
   erreurs et sans requête vers un service d'IA. Ne pas étendre silencieusement les
   portées OAuth ; Google Drive reste à cadrer séparément.
6. Après le jalon E.6, mesurer sur des données réelles autorisées : références
   d'inscription distinctes des photos test, séparation par événement/rafale, seuil
   figé avant le jeu final, visages connus/inconnus, faux profils et conditions
   notamment l'écart d'âge. Une recherche « à deux ans » dépendra des dates de
   naissance et de prise de vue fiables, pas d'une estimation d'âge par le visage.
7. Valider E.5 sur PC et téléphone Android physique 4 Go, avec lots de cinq, budgets
   candidats, annulation, suppression et absence d'envoi des images/embeddings.

**Prototype technique vérifié (tests seulement) :** le contrat, le rapprochement,
l'orchestrateur, le worker synthétique et l'adaptateur YuNet/SFace existent sans être
raccordés aux photos ni aux profils de l'application. Les vérifications ciblées ont
réussi : 22 tests unitaires, avec vérification des SHA-256 épinglés pour les deux
poids, et 4 tests E2E Chromium. Une image large générée par code, avec deux motifs
faciaux synthétiques côte à côte, déclenche deux détections YuNet au seuil test-only
0,3 ; les boîtes sont mappées sur les moitiés attendues et les points détectés sont
transmis à SFace, qui produit deux embeddings finis de 128 valeurs. Ce contrôle
valide le raccordement sur cette image seulement, pas la qualité du seuil ni la
détection sur des visages réels. Le lot E2E de 50 images RGBA générées est traité
séquentiellement dans un worker WASM, avec 50 résultats et progression 50/50 ; son
premier élément contient les deux motifs positifs et SFace ne reçoit que les
détections effectivement retournées par YuNet. Les autres entrées demeurent
synthétiques et ne qualifient pas la qualité. Une tâche suivante est annulée après
son premier élément positif ; le second ne démarre pas et le worker se ferme
correctement. Cela couvre l'annulation entre éléments, pas l'interruption pendant une
inférence. Un scénario distinct annule après le message émis au lancement de YuNet :
le worker est terminé et aucun résultat n'est reçu, sans preuve que l'AbortSignal
interrompt coopérativement un appel ONNX en cours. Les tests incluent aussi la
propagation d'erreurs.
Aucune requête externe n'a été observée durant l'E2E ONNX. Le premier lancement E2E
par chemins de fichiers n'a sélectionné aucun test ; la relance par titres a réussi.
Le lot ne contient aucune photo ni donnée réelle et ne mesure pas un parcours intégré,
la qualité biométrique ou les performances sur Windows/Android. Le build Vite a réussi :
63 fichiers générés (24 119 521 octets), sans poids YuNet/SFace ni référence à ONNX
Runtime dans les sorties. Le chunk principal fait 546,84 kB et déclenche l'avertissement
de taille de Vite. La suite complète et un appareil Android n'ont pas été vérifiés dans
ce lot.

**État :** cadrage utilisateur reçu ; aucune fonctionnalité ni stockage biométrique
n'a été ajouté. E.4, E.5 et E.6 restent ouvertes. Les tests de performance ou de
raccordement sur données synthétiques ne permettront pas de déclarer YuNet/SFace
fiables sur des photos familiales réelles.

### Résultats partiels — essais locaux de décembre 2026

- **PDF réels — échantillons locaux fournis par l’utilisateur :** 5 PDF, 10 pages et 13,93 Mo au total ; 1 page contenait du texte incorporé et 9 étaient des scans. Dans un navigateur Chromium isolé, le lot a terminé avec l’état `success` en 23,9 s, sans erreur ni avertissement visible. Les 5 documents ont été retrouvés par une recherche dans Famili-IA ; pour chacun, le terme de test était tiré localement du texte extrait. Sur le PDF scanné de 6 pages, les 6 pages ont fourni un segment OCR, les marqueurs de page 1 à 6 sont restés dans l’ordre et l’extraction a pris 9,84 s. Aucune donnée n’a été envoyée à une origine externe : les requêtes externes observées ont été bloquées pendant le test. Aucun nom de fichier ni extrait n’est consigné ici. L’utilisateur constate quelques erreurs de caractères ; sans transcription de référence, la fidélité et le taux d’erreur ne sont pas quantifiables. Ces essais valident uniquement ces échantillons et ne mesurent pas la mémoire totale, l’ordre de lecture dans des mises en page complexes, les performances Android ni les scans importés depuis les connecteurs cloud.
- **PDF/OCR — essais synthétiques et implémentation de référence :** sur un PDF mixte synthétique de deux pages, `pdfjs-dist` a extrait le texte natif de la première page et Tesseract.js 6.0.1 (core 6.1.2, modèle français `tessdata_best` de 3,97 Mo) a reconnu exactement le texte imprimé de la page scannée. Rendu PDF.js à l’échelle 1,5 : 17 ms ; initialisation OCR : 153 ms ; OCR : 264 ms, confiance 95. Un second scan synthétique peu contrasté et incliné d’environ 0,57° a été reconnu en 200 ms, confiance 95. À la demande de l’utilisateur, le lecteur partagé traite maintenant les pages PDF sans texte incorporé avec Tesseract.js ; les segments OCR rejoignent l’index, tandis que les avertissements ou pages sans texte reconnu ne deviennent pas des preuves. Le worker, les variantes WASM LSTM/SIMD-LSTM et le modèle français sont fournis dans `public/ocr` (17,77 Mo de fichiers statiques avec licences ; une variante WASM est chargée selon le navigateur), avec la provenance du modèle. Les chemins worker, cœur et langue sont locaux et `workerBlobURL` est désactivé ; aucun CDN n’est utilisé par l’OCR. Le traitement concerne les PDF, pas l’OCR Web des images. Le test E2E synthétique vérifie le PDF mixte, l’indexation des pages textuelle et scannée et l’absence de requêtes CDN. Vérifications : 40/40 tests unitaires ciblés, 1/1 test E2E, build réussi (avertissement Vite sur le chunk principal de 546,84 kB). Les essais synthétiques seuls ne validaient pas les documents réels ; le périmètre fonctionnel est désormais couvert par les échantillons locaux ci-dessus. L’écriture manuscrite, les mises en page complexes, les performances mobiles, la mémoire totale du WASM et les scans via Google Drive/OneDrive/Dropbox restent non évalués.
- **Modèles conversationnels — E.3 validée, essai synthétique local :** Ollama 0.40.19 ; les trois modèles étaient déjà installés, tous Q4_K_M, et ont été chargés puis déchargés un par un. Options communes : contexte 4 096, température 0, seed 42 ; tâches identiques d’extraction, d’abstention, de formulation française, de rappel de contexte et trois appels d’outils simulés. Aucune donnée personnelle ni aucun service distant utilisé.

  | Modèle Ollama | Taille installée | Paramètres (`ollama show`) | Chargement / premier jeton à froid | Débit médian à chaud | RSS hôte supplémentaire* | VRAM GPU |
  |---|---:|---:|---:|---:|---:|---:|
  | `qwen3:1.7b` | 1,36 Go | 2,0B | 2,15 / 2,23 s | 212,3 jetons/s | 722 Mio | 1 820 Mio |
  | `phi4-mini:latest` | 2,49 Go | 3,8B | 2,67 / 2,70 s | 114,5 jetons/s | 954 Mio | 3 108 Mio |
  | `alibayram/smollm3:latest` | 1,92 Go | 3,1B | 2,46 / 2,51 s | 137,9 jetons/s | 699 Mio | 2 346 Mio |

  Les trois modèles ont réussi les contrôles synthétiques d’extraction des champs, d’abstention exacte (`INCONNUE`), de phrase française et de rappel multi-tour. Appels routables via l’API Ollama : Qwen3 3/3 ; Phi-4-mini 0/3 et SmolLM3 0/3 (descriptions ou arguments seulement émis comme texte). Pour l’usage avec outils simulés, Qwen3 1,7B est donc le candidat préliminaire le plus convaincant et le plus rapide sur ce test ; ce résultat n’est pas une décision d’intégration. *RSS calculée comme l’écart du groupe Ollama/llama-server au repos ; ce n’est pas la mémoire totale du système. Corpus très limité, qualité générale du français non qualifiée. Les trois modèles ont été déchargés après mesure ; VRAM revenue à zéro.
- **Reconnaissance faciale :** analyse autorisée, locale et éphémère de 27 JPG ; 2 MOV exclus. Aucune photo ni aucun vecteur n'a été envoyé ou enregistré. La version YuNet dynamique 2026may n'a pas été retenue pour les mesures, l'installation OpenCV 5.1.0 utilisée n'étant pas construite avec ONNX Runtime ; les mesures utilisent YuNet statique 2023mar, seuil 0,9, SFace 2021dec et EdgeFace XS gamma 0,6. À une dimension maximale de 640 px, YuNet a produit 33 détections, avec 7 images sans détection et une confiance médiane de 0,925 ; détection moyenne : 13,09 ms/image sur CPU (CUDA indisponible). À 960 px : 32 détections et 28,51 ms/image ; à 1 280 px : 29 détections et 48,97 ms/image. La variation selon l'échelle montre que ces comptages ne sont pas une mesure de rappel ou de précision : aucune vérité terrain n'est disponible.
- **Comparaison contrôlée des vecteurs :** tailles des poids : YuNet 2023mar 0,22 Mo, SFace 36,9 Mo, EdgeFace XS 6,94 Mo. Sur les 33 visages détectés à 640 px, les deux moteurs ont comparé le même recadrage aligné, puis quatre transformations synthétiques du recadrage. Similarité cosinus médiane avant/après transformation : réduction 56→112 px, SFace 0,967 / EdgeFace 0,982 ; luminosité, 0,998 / 0,999 ; JPEG qualité 60, 0,965 / 0,979 ; rotation de 5°, 0,957 / 0,968. Inférence CPU moyenne observée : environ 20 ms/embedding SFace et 6 ms/embedding EdgeFace. Ces résultats artificiels ne mesurent ni l'identification, ni les faux rapprochements ou regroupements ; le pipeline utilise aussi l'alignement SFace commun pour isoler les embeddings, et ne constitue pas encore une comparaison de bout en bout.
- **Licences et étapes restantes :** la revue documentaire E.6 ci-dessous précise les licences de YuNet et SFace, le statut non tranché de la chaîne de droits du fichier ONNX EdgeFace exact et l'absence de licence explicite pour le GGUF Android épinglé. Aucune revue juridique complète ni analyse des droits des jeux d'entraînement n'a été menée. E.5 et E.6 restent incomplets ; aucun critère de sortie n'est coché et aucune intégration n'est autorisée par ces essais.

#### E.4 — Mesures complémentaires sur le corpus annoté (1 décembre 2026, partielles)

- **Corpus et confidentialité :** analyse locale des 27 JPG annotés ; les 2 MOV ont été exclus. Les annotations contiennent 35 visages attribués à 6 identifiants pseudonymisés et 7 photos explicitement sans visage ; aucun visage n'est marqué « inconnu ». Les photos, annotations et vecteurs sont restés en mémoire locale pendant l'essai ; aucun fichier de résultat biométrique n'a été écrit. L'utilisateur a ensuite annoté 10 visages avec des accessoires/occlusions ; les 25 conditions vides ont été confirmées comme « sans accessoire ». Le corpus ne couvre pas assez les conditions distinctes de profil, d'éclairage ou de flou pour les comparer.
- **Détection :** Python 3.15.2, OpenCV 5.1.0, YuNet statique 2023mar, dimension maximale 640 px, seuil 0,9 ; correspondance un-à-un des boîtes au seuil IoU 0,5. Sur 35 boîtes de vérité terrain : 33 vrais positifs, 0 faux positif, 2 faux négatifs (précision 100 %, rappel 94,3 %, F1 97,1 %). Confiance médiane 0,9251 ; détection médiane 13,23 ms/image sur CPU. Ces mesures ont été calculées avant la revue indépendante du 2 décembre 2026 ; les désaccords découverts ensuite empêchent de les considérer comme confirmées.
- **Rapprochement :** comparaison SFace 2021dec / EdgeFace XS γ=0,6 sur les 33 visages détectés et attribués. Les deux réseaux reçoivent les mêmes détections YuNet et les mêmes recadrages alignés par OpenCV SFace ; c'est une comparaison des embeddings, pas de pipelines complets indépendants. En excluant les paires d'une même photo, le corpus donne 115 paires de même identité et 397 de personnes différentes. AUC calculée sur l'ensemble : SFace 0,9438, EdgeFace 0,9901. Au seuil EER ajusté sur ce même ensemble, EER : 15,8 % pour SFace et 5,4 % pour EdgeFace ; ces seuils ne sont pas des seuils de production.
- **Vérification leave-one-photo-out :** seuil recalculé sur les autres photos de chaque pli (20 plis utilisables ; graine 42 pour affecter chaque paire à un pli de test), puis évalué sur les paires tenues à l'écart. SFace : 18/115 faux rejets (15,7 %) et 65/397 fausses acceptations (16,4 %). EdgeFace : 10/115 faux rejets (8,7 %) et 21/397 fausses acceptations (5,3 %). EdgeFace est meilleur sur cet échantillon, mais conserve des erreurs et le nombre de personnes/photos est trop faible pour qualifier le modèle.
- **Risque de regroupement :** avec un regroupement exploratoire par composantes connexes (liaison simple) au seuil EER ajusté sur toutes les paires, les deux moteurs produisent chacun un groupe mêlant plusieurs identités : 246 paires de personnes différentes cohabitent dans le groupe SFace et 220 dans celui d'EdgeFace. Le chaînage des ressemblances amplifie donc les erreurs pair-à-pair ; aucun regroupement automatique n'est acceptable sur cette base. Ce résultat est descriptif et le seuil utilisé est ajusté sur le même corpus.
- **Temps et mémoire :** médianes par visage alignement partagé 0,10 ms, SFace 19,85 ms, EdgeFace 5,79 ms. Chargement : YuNet 78,32 ms, SFace 81,21 ms, EdgeFace 96,18 ms. Avec OpenCV DNN CPU, un thread et sans CUDA disponible dans le paquet utilisé, le RSS du processus Python est passé de 37,1 Mio avant chargement à 123,7 Mio après chargement ; pic échantillonné 272,5 Mio (+235,4 Mio par rapport à la base, incluant bibliothèques et buffers, et non la mémoire totale du système).
- **Provenance des poids essayés :** YuNet 2023mar (232 589 octets, SHA-256 `8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4`) et SFace 2021dec (38 696 353 octets, SHA-256 `0ba9fbfa01b5270c96627c4ef784da859931e02f04419c829e83484087c34e79`) depuis [OpenCV Zoo au commit 48b10fa](https://github.com/opencv/opencv_zoo/tree/48b10fa505aeb51fbd127fc60a5c660040e823b7). EdgeFace XS γ=0,6 (7 277 264 octets, SHA-256 `9206e2eb13a2761d7b5b76e13016d4b9acd3fa3535a9a09939f3adacd139a5ff`) est le fichier [`edgeface_xs_gamma_06.onnx`](https://github.com/yakhyo/edgeface-onnx/releases/download/weights/edgeface_xs_gamma_06.onnx) du [release de l'exporteur ONNX](https://github.com/yakhyo/edgeface-onnx/releases/tag/weights). Le README du release indique une licence MIT et l'export des poids PyTorch officiels d'[EdgeFace](https://github.com/otroshi/edgeface) ; l'applicabilité de cette licence à l'asset et la chaîne de droits des poids source restent à clarifier en E.6.
- **Garde-fous envisagés, non implémentés :** ne jamais attribuer un nom ou une identité automatiquement ; présenter les groupes comme propositions à confirmer, permettre « inconnu », attribution, fusion, séparation et annulation manuelles. Pour l'incrémentalité, comparer un SHA-256 de la photo et la version/configuration des modèles : ignorer une photo inchangée déjà traitée avec la même configuration ; toute modification de photo ou de moteur demanderait une réanalyse explicite, et la suppression de la source supprimerait ses dérivés. Aucun écran, stockage de gabarits ni test d'incrémentalité n'a été ajouté.

- **Analyse par condition :** les tags se chevauchent (lunettes/eyewear : 4 visages ; bonnet/casquette : 2 ; tétine : 4 ; main devant le visage : 2 ; pose tournée : 1 ; grimace : 2). La détection YuNet retrouve 25/25 visages « sans accessoire » et 8/10 avec accessoire/occlusion. Pour les embeddings, 33 visages détectés et attribués forment 512 paires entre photos. Chaque seuil de test est calibré par EER sur les seules paires sans accessoire, en excluant les deux photos du test ; les seuils varient de 0,3864 à 0,512 pour SFace et de 0,353 à 0,5041 pour EdgeFace.

  | Moteur / paires de test | Paires même identité ; faux rejets (FRR) | Paires différentes ; fausses acceptations (FAR) |
  |---|---:|---:|
  | SFace — sans accessoire | 63 ; 9 (14,3 %) | 227 ; 37 (16,3 %) |
  | SFace — avec accessoire/occlusion | 52 ; 12 (23,1 %) | 170 ; 20 (11,8 %) |
  | EdgeFace — sans accessoire | 63 ; 6 (9,5 %) | 227 ; 16 (7,0 %) |
  | EdgeFace — avec accessoire/occlusion | 52 ; 6 (11,5 %) | 170 ; 3 (1,8 %) |

  Sur ce petit échantillon, ces résultats appuient l'hypothèse d'une meilleure tenue d'EdgeFace aux accessoires, sans la qualifier : les paires ne sont pas indépendantes et les seuils restent instables. Les cas « avec accessoire » incluent des annotations combinées et ne permettent pas d'isoler l'effet de chaque accessoire.

#### Revue indépendante à l'aveugle — 2 décembre 2026

Le réviseur a annoté les 27 photos : 35 lignes de visages et 7 photos sans visage, comme dans le jeu initial. Le nombre de visages concorde sur 17/27 photos ; 10 photos diffèrent, dont 6 désaccords présence/absence. Les copies et leur correspondance avec les originaux ont été vérifiées par SHA-256, sans différence.

Les boîtes sont renseignées dans les deux feuilles, mais l'appariement un-à-un par photo qui maximise l'IoU ne donne que 2/25 paires à IoU ≥ 0,5 (médiane 0,134). Les étiquettes d'identité ne sont donc pas comparables de façon fiable sur cette base. Le réviseur a marqué 19 visages avec une condition, contre 10 dans le jeu initial ; les descriptions libres et les catégories initiales ne permettent pas une comparaison exacte.

L'adjudication reste à faire ; aucune annotation initiale ou indépendante n'a été remplacée. Protocole retenu : compter tout visage clairement identifiable, même partiel, masqué ou de profil ; annoter la zone faciale du front/temples au menton en excluant cheveux et arrière-plan ; utiliser des tags communs pour lunettes, couvre-chef, tétine, occlusion, pose tournée/profil, expression, autre ou aucun. Les décisions restent humaines et les cas incertains doivent rester signalés.

**E.4 reste non cochée :** revue indépendante réalisée, mais désaccords d'annotation non arbitrés ; corpus petit, conditions accessoires peu nombreuses et autres variations insuffisamment représentées, aucun corpus de test indépendant, erreurs de regroupement observées, correction manuelle et incrémentalité seulement cadrées. Ces résultats ne valent ni qualification ni autorisation d'intégration.

**Décision utilisateur du 2 décembre 2026 :** EdgeFace est écarté du candidat
d'implémentation en raison de l'incertitude documentaire sur sa chaîne de droits ;
YuNet 2023mar + SFace 2021dec est retenu comme candidat pour une implémentation
ultérieure. Ce choix n'efface pas les erreurs E.4 de SFace et ne clôt pas l'étude.

### E.5 — Essai combiné hors ligne (partiel)

**Cible de sélection Android :** la limite actuelle de cinq photos par appel du sélecteur est un détail d'implémentation, pas un plafond produit. Le parcours cible doit permettre de soumettre plus de cinq photos (par exemple 50) à une même tâche ; si Android ou le sélecteur impose une limite par appel, l'utilisateur peut ajouter des sélections successives à cette tâche sans devoir terminer l'indexation précédente. Traiter la file progressivement avec un worker non bloquant, mémoire bornée, progression, annulation et erreurs explicites. Valider notamment un lot de 50 photos synthétiques sur un appareil Android physique de 4 Go. Cette cible ne promet ni une quantité illimitée ni la poursuite du traitement après fermeture de l'application ; les limites pratiques doivent être mesurées et signalées plutôt que remplacées par un plafond fixe de cinq.

Les mentions d'absence de test sur appareil dans les notes de prototype ci-dessous décrivent
l'état antérieur à la mesure physique exploratoire de la Galaxy Tab A8 consignée dans la
checklist de progression ; elles ne valident toujours pas l'application ou son WebView.

- **Prototypes synthétiques uniquement :** `face-matching.js` compare des vecteurs numériques fournis par l'appelant, sans lire de photo ni accéder aux fiches familiales. Il exige des seuils explicites, émet au mieux une proposition à confirmer humainement et laisse les scores sous le seuil ou ambigus en « inconnu ». Pour plusieurs références, le prototype retient le meilleur score cosinus par profil ; cette agrégation et les seuils sont non qualifiés. `face-analysis-task.js` séquence les éléments, transmet l'annulation et diffuse progression/résultats sans les accumuler. `synthetic-face-analysis.js` exerce dans un Web Worker le faux parcours détection → embedding → rapprochement via `synthetic-face-engine.js` et `face-engine-contract.js`, sur des fixtures sans pixels. `face-onnx-engine.js` est un premier adaptateur YuNet 2023mar/SFace 2021dec utilisant ONNX Runtime Web 1.31.1 en WASM ; il est testé sur des pixels RGBA générés avec les poids conservés dans `tests/fixtures/face-models/`. Une image large avec deux motifs faciaux synthétiques déclenche deux détections YuNet au seuil test-only 0,3 ; les boîtes sont mappées sur les moitiés attendues et les points détectés alimentent SFace. L'E2E ONNX comprend cette image dans le lot de 50 éléments séquencés : deux détections et deux embeddings finis sont vérifiés dans Chromium WASM, sans landmarks artificiels. Les deux autres tests E2E couvrent le worker synthétique antérieur (lot de 50 éléments, annulation, erreurs). Aucun test ne traite de photo réelle ni de donnée de profil. Les tests vérifient les SHA-256 des modèles contre les empreintes documentées ; les licences déclarées ainsi que les limites de provenance sont consignées dans [l'architecture cible](./docs/architecture/reconnaissance-faciale-cible.md). Les 22 tests unitaires ciblés passent. Le build Vite a réussi et n'embarque ni modèles ni références au runtime ONNX ; aucun appareil n'a été testé. L'adaptateur n'est pas dans le worker applicatif. Aucun enrôlement, stockage biométrique, interface ou parcours photo n'est raccordé ; E.4, E.5 et E.6 restent ouvertes.
- **Prototypes synthétiques uniquement :** `face-matching.js` compare des vecteurs numériques fournis par l'appelant, sans lire de photo ni accéder aux fiches familiales. Il exige des seuils explicites, émet au mieux une proposition à confirmer humainement et laisse les scores sous le seuil ou ambigus en « inconnu ». Pour plusieurs références, le prototype retient le meilleur score cosinus par profil ; cette agrégation et les seuils sont non qualifiés. `face-analysis-task.js` séquence les éléments, transmet l'annulation et diffuse progression/résultats sans les accumuler. `synthetic-face-analysis.js` exerce dans un Web Worker le faux parcours détection → embedding → rapprochement via `synthetic-face-engine.js` et `face-engine-contract.js`, sur des fixtures sans pixels. `face-onnx-engine.js` est un premier adaptateur YuNet 2023mar/SFace 2021dec utilisant ONNX Runtime Web 1.31.1 en WASM ; il est testé sur des pixels RGBA générés avec les poids conservés dans `tests/fixtures/face-models/`. Une image large avec deux motifs faciaux synthétiques déclenche deux détections YuNet au seuil test-only 0,3 ; les boîtes sont mappées sur les moitiés attendues et les points détectés alimentent SFace. L'E2E ONNX comprend cette image dans le lot de 50 éléments séquencés : deux détections et deux embeddings finis sont vérifiés dans Chromium WASM, sans landmarks artificiels. Les deux autres tests E2E couvrent le worker synthétique antérieur (lot de 50 éléments, annulation, erreurs). Aucun test ne traite de photo réelle ni de donnée de profil. Les tests vérifient les SHA-256 des modèles contre les empreintes documentées ; les licences déclarées ainsi que les limites de provenance sont consignées dans [l'architecture cible](./docs/architecture/reconnaissance-faciale-cible.md). Les 22 tests unitaires ciblés passent. Le build Vite a réussi et n'embarque ni modèles ni références au runtime ONNX ; aucun appareil n'a été testé. Aucun worker n'est encore raccordé au parcours photo applicatif ; aucun enrôlement, stockage biométrique, interface ou parcours photo n'est raccordé. E.4, E.5 et E.6 restent ouvertes.
- **Worker YuNet/SFace isolé :** `face-onnx-analysis.worker.js` reçoit les modèles et les seuils par message local, traite une image RGBA avec une liste temporaire de références, et ne renvoie pas les embeddings. Il n'effectue aucune requête réseau ni persistance. Son E2E ne fournit aucun profil : les deux visages synthétiques restent « inconnu ». Le worker n'est démarré que par les tests, pas par l'application ; le build et les appareils n'ont pas été vérifiés depuis son ajout.
- **Client du worker YuNet/SFace :** `face-onnx-analysis.js` gère initialisation, analyse séquentielle, erreurs, annulation et fermeture. Il transfère les buffers des modèles et des pixels au worker, ce qui les détache chez l'appelant ; aucune référence n'est conservée entre requêtes. Son E2E utilise `runFaceAnalysisTask` avec une source asynchrone de 50 images synthétiques, vérifie les 50 résultats et la progression, puis annule après le premier résultat et confirme que l'image suivante n'est pas générée. Il vérifie aussi le détachement des buffers des modèles et de chaque image avant la génération de la suivante ; cela valide le transfert, pas la mémoire maximale sur appareil. Les visages sans profils restent inconnus et aucun embedding n'est exposé. Le client expose `onAnalysisStarted` ; l'E2E annule après ce signal, vérifie `AbortError` et la terminaison du worker, sans démontrer l'interruption coopérative d'une inférence ONNX. Une référence synthétique invalide est analysée via l'orchestrateur : le `TypeError` remonte, aucun résultat n'est émis et la progression ne dépasse pas l'état initial. Le worker traite ensuite une requête valide, confirmant qu'il reste réutilisable après cette erreur. Le build Vite réussit sans inclure ce client, le worker, les modèles ou ONNX Runtime ; aucun test sur appareil n'a été réalisé.

- **Raccordement synthétique au rapprochement :** le worker E2E transmet un embedding SFace au helper avec des références vectorielles synthétiques temporaires et des seuils explicites propres au test. Il vérifie une proposition qui requiert confirmation humaine, le statut « inconnu » sans référence et le rejet ambigu de deux références égales ; aucun vecteur ne quitte le worker. Cette mécanique de prototype est historique et ne définit pas la cible produit FACE-015 ; elle ne teste ni la qualité biométrique ni les seuils.
- **Flux de lot synthétique :** `face-analysis-task.js` accepte des itérables synchrones ou asynchrones ; une source non-tableau doit déclarer `totalItems`. L'E2E ONNX produit ses 50 images avec un générateur asynchrone, une à la fois, sans créer les 50 buffers au préalable. L'annulation est vérifiée avant de demander l'élément suivant et ferme le générateur. Cela démontre la consommation séquentielle des pixels synthétiques, pas une borne mémoire mesurée sur les appareils ni dans le parcours applicatif.
- **Annulation du worker ONNX :** après le lot synthétique de 50 éléments, une tâche de deux éléments est interrompue après le premier résultat YuNet/SFace positif ; l'orchestrateur ne démarre pas le second élément et le worker se ferme. Un test distinct annule après le message émis au démarrage de l'appel YuNet ; le worker est terminé et aucun résultat n'est reçu. Cela ne qualifie pas l'interruption coopérative d'une inférence ONNX déjà lancée.
- **OCR local :** le test E2E `pdf-ocr-web.spec.js` a réussi (1/1) avec un PDF mixte synthétique ; le texte rasterisé « MONTANT TOTAL : 123 EUR » a été reconnu puis retrouvé par recherche. Les ressources OCR venaient de la même origine. Le banc synchronisé décrit plus bas a ensuite chevauché l'OCR avec les inférences locales Qwen et photo.
- **Parcours documentaire :** PDF textuel d'une page généré avec des données fictives et photo synthétique portant uniquement l'annotation manuelle « anniversaire ». L'extraction PDF, la recherche déterministe et l'interprétation de question ont préparé une preuve vérifiée. La recherche retrouve la photo par son annotation, mais `prepareAssistantContext` l'exclut des preuves de Qwen faute de contenu visuel vérifié.
- **Pipeline photo :** après accord explicite, traitement local des 27 JPG déjà utilisés en E.4, dimension maximale 640 px, YuNet 2023mar au seuil 0,9, alignement SFace 2021dec et embeddings SFace et EdgeFace XS γ=0,6. Les trois poids ont été vérifiés par SHA-256 contre les mesures E.4. Résultat : 33 détections et 33 embeddings valides par moteur. Les vecteurs ont été calculés en mémoire puis abandonnés ; aucun rapprochement d'identité n'a été exécuté et aucun vecteur ni résultat par photo n'a été écrit.
- **Inférences simultanées et réseau :** Ollama `qwen3:8b` (contexte 4 096) a répondu à la question fictive avec citation littérale, en 1,84 s. Son inférence a chevauché celle de YuNet/SFace/EdgeFace pendant 1,84 s ; le modèle (5 586 592 726 octets signalés en VRAM) est resté chargé avant et après. OpenCV DNN tournait sur CPU, un thread, CUDA indisponible. Les seules origines réseau observées pendant ce banc étaient Ollama et un signal de synchronisation sur `127.0.0.1`. Aucune photo ni aucun vecteur n'a été transmis.
- **Chevauchement des trois charges :** un harnais Playwright temporaire a synchronisé le début de `worker.recognize` avec `qwen3:8b` via le contrat local existant et YuNet/SFace/EdgeFace sur les mêmes 27 JPG, au seuil YuNet de 0,9. Les trois intervalles se sont chevauchés pendant **330 ms** : OCR 335 ms, Qwen 2,15 s, inférences photo 842 ms. YuNet a détecté 33 visages et les deux moteurs ont produit 33 sorties finies chacun. L'appel Qwen ne contenait que la preuve de facture synthétique « MONTANT TOTAL : 123 EUR » ; aucune photo ni aucun vecteur n'a été transmis. Le navigateur n'a effectué que des requêtes vers `127.0.0.1`.
- **Ressources observées :** chargement des modèles photo : 180 ms ; traitement des 27 images dans le banc précédent : 3,25 s (120,55 ms/image). Pendant le banc synchronisé, RSS Python maximal : 223 Mo, RSS du processus Node/Playwright : 261 Mo, minimum de mémoire système disponible échantillonnée : 12,10 Go. Ces mesures ponctuelles ne comprennent ni le RSS du navigateur ni celui d'Ollama ; la VRAM n'a pas été remesurée pendant ce banc. OpenCV a émis des avertissements de cible DNN, sans invalider les sorties.
- **Budget candidat, à mesurer et ajuster :** décision utilisateur du 3 décembre 2026 : plafond de **500 Mo de photos source par tâche**, tous fichiers de la tâche confondus, plutôt qu'un plafond quotidien ou un plafond de cinq photos. Au plafond, arrêter proprement la tâche et signaler les éléments non traités, sans supprimer les originaux ni modifier les permissions ou la synchronisation. Sur le PC Windows de référence : viser au plus 1 Gio de RSS additionnel pour l'application/OCR/photo, au moins 2 Gio de mémoire système disponible, au moins 1 Gio de VRAM libre avec Qwen3:8b actif, et un lot de 500 Mo traité en 30 min maximum. Sur un Android d'entrée de gamme à 4 Go de RAM : viser au plus 512 Mio de PSS additionnelle pour l'application/OCR/photo, au moins 1 Gio de mémoire système disponible, un seul worker photo à la fois et un lot de 500 Mo en 60 min maximum. Ne pas exiger Qwen3:8b sur Android avant d'avoir qualifié le moteur et le modèle local sur cet appareil. Sur les deux plateformes, viser un délai d'interaction p95 ≤150 ms et aucune tâche bloquant l'interface >250 ms. Mesurer aussi batterie et température, sans seuil de rejet initial. Ces valeurs sont des candidats révisables, pas des critères automatiques de refus ; les tests de volume utiliseront des données synthétiques.
- **Mesure candidate sur le PC Windows :** un harnais local temporaire a traité 497 619 683 octets au total (27 JPG déjà autorisés et 234 JPG synthétiques), avec OCR d'un PDF fictif et Qwen3:8b sur une preuve fictive. Le lot photo a pris 13,39 s ; les trois intervalles se sont chevauchés pendant 650 ms. YuNet a détecté 33 visages et SFace/EdgeFace ont chacun produit 33 sorties valides. L'augmentation maximale du RSS de l'arbre de processus du harnais était de 227 Mo ; le minimum de mémoire système disponible était de 11,52 Go et la VRAM libre minimale du RTX 5070 de 2 271 Mio pendant Qwen. Les seuils de volume, délai, RAM système et VRAM candidats ont été respectés dans ce harnais, mais ces mesures ne qualifient pas l'application intégrée.
- **Fluidité PC, mesure exploratoire :** pendant le même type de charge locale, 15 clics synthétiques sur une sonde Playwright dans la vue Importer ont donné un p95 Event Timing de 72 ms. Une tâche longue de 93 ms a été observée ; aucune n'a dépassé 250 ms. Cela mesure la réactivité du navigateur sous cette charge, pas le parcours réel d'un pipeline photo intégré.
- **Vérifications automatisées :** 62 tests ciblés réussis sur l'extraction PDF, la recherche multi-sources, le contexte assistant, les métadonnées photo et le contrat Qwen ; test E2E OCR réussi (1/1), banc temporaire synchronisé réussi (1/1), mesure PC du lot de 500 Mo réussie (1/1) et sonde de fluidité PC réussie (1/1). Le corpus multi-sources fictif a confirmé 0 appel réseau, précision/rappel de 100 % et 10/10 abstentions correctes. Des avertissements PDF.js sur les polices standard/indexation ont été émis pendant les tests unitaires.
- **Limites et décision :** les mesures Windows, AVD et Galaxy Tab A8 via Chrome sont des bancs exploratoires, pas l'intégration ni le fonctionnement d'un pipeline photo dans l'application. Le cœur de comparaison vectorielle n'est raccordé ni aux photos ni aux profils et ne qualifie aucun seuil. Aucun essai ne valide une légende ou la compréhension visuelle d'une photo ; Qwen ne reçoit que la preuve documentaire synthétique. La mesure physique n'a utilisé ni l'APK ni le fournisseur WebView Android de l'application ; PSS complet, chaleur, batterie, décodage photo et fluidité d'interface intégrée restent à mesurer. Les seuils demeurent ajustables sur preuve, sans refus automatique. E.5 reste non cochée ; aucune intégration biométrique ni synchronisation n'a été ajoutée.

### E.6 — Revue préalable France/UE (partielle, sans intégration)

**Périmètre :** Famili-IA est envisagée comme application commerciale grand public en France/UE. Les plateformes retenues pour les essais sont Windows et Android 4 Go ; une mesure Android physique exploratoire a été faite sur Galaxy Tab A8 via Chrome, mais pas dans l'APK ni le WebView de l'application. Le traitement local reste le défaut demandé, mais ne supprime pas les obligations liées aux données personnelles ou biométriques.

| Composant examiné | Licence et provenance relevées | Conclusion commerciale provisoire |
|---|---|---|
| YuNet 2023mar, poids testés depuis [OpenCV Zoo, commit `48b10fa`](https://github.com/opencv/opencv_zoo/tree/48b10fa505aeb51fbd127fc60a5c660040e823b7/models/face_detection_yunet) | Le fichier [`LICENSE`](https://github.com/opencv/opencv_zoo/blob/48b10fa505aeb51fbd127fc60a5c660040e823b7/models/face_detection_yunet/LICENSE) est MIT ; sa copie locale correspond au blob upstream `4cdf89a445b7e84d2352700309440f8428be5f71`. | Licence du fichier vérifiée ; utilisation commerciale possible en principe sous réserve de conserver les mentions et la licence. Provenance et droits des données d'entraînement non audités séparément. |
| SFace 2021dec, poids testés depuis [OpenCV Zoo, commit `48b10fa`](https://github.com/opencv/opencv_zoo/tree/48b10fa505aeb51fbd127fc60a5c660040e823b7/models/face_recognition_sface) | Le [`README`](https://github.com/opencv/opencv_zoo/blob/48b10fa505aeb51fbd127fc60a5c660040e823b7/models/face_recognition_sface/README.md) dit explicitement que les fichiers du répertoire sont sous Apache-2.0 ; le fichier [`LICENSE`](https://github.com/opencv/opencv_zoo/blob/48b10fa505aeb51fbd127fc60a5c660040e823b7/models/face_recognition_sface/LICENSE) et sa copie locale correspondent au blob upstream `d645695673349e3947e8e5ae42332d0ac3164cd7`. | Licence du fichier vérifiée ; utilisation commerciale possible en principe sous réserve de fournir la licence et les notices requises. Provenance et droits des données d'entraînement non audités séparément. |
| ONNX Runtime Web 1.31.1, entrée navigateur WASM | Les [métadonnées npm officielles](https://registry.npmjs.org/onnxruntime-web/1.31.1) déclarent MIT et donnent le tarball/intégrité épinglés dans le lockfile. Les paquets locaux ne contiennent pas de notice complète du runtime. La référence Microsoft `ThirdPartyNotices.txt` fournie renvoie 404 ; le miroir [`chxfly/onnxruntime-v1.31.1`](https://github.com/chxfly/onnxruntime-v1.31.1) consulté indique `VERSION_NUMBER=0.5.0` et un commit de 2019, donc n'est pas une preuve pour 1.31.1. | La déclaration MIT du package est établie, mais pas les notices des composants tiers effectivement inclus dans le WASM ni la chaîne de droits complète. Ne pas traiter la notice runtime comme finalisée avant d'avoir une source officielle correspondant à l'artefact exact. |
| EdgeFace XS γ=0,6 | Le fichier effectivement testé est [`edgeface_xs_gamma_06.onnx`](https://github.com/yakhyo/edgeface-onnx/releases/download/weights/edgeface_xs_gamma_06.onnx), 7 277 264 octets, SHA-256 `9206e2eb13a2761d7b5b76e13016d4b9acd3fa3535a9a09939f3adacd139a5ff` ; il correspond au digest déclaré par le [release `weights`](https://github.com/yakhyo/edgeface-onnx/releases/tag/weights). Le README de ce release indique MIT, donne le lien de ce fichier et précise que les poids ONNX sont exportés depuis les poids PyTorch officiels ; le [LICENSE à la racine du commit `e5fe780`](https://github.com/yakhyo/edgeface-onnx/blob/e5fe78095c59fca94b442c49d09c64bf7c7b7539/LICENSE) est MIT. Le release ne fournit pas de licence séparée comme asset adjacent au binaire. Le [dépôt EdgeFace d'origine](https://github.com/otroshi/edgeface) déclare BSD-3-Clause ; la [fiche Idiap du checkpoint XS-GAMMA](https://huggingface.co/Idiap/EdgeFace-XS-GAMMA) affiche CC BY-NC-SA 4.0. | **Statut non tranché : ni interdiction commerciale du fichier ONNX exact, ni chaîne de droits entièrement établie.** La publication de cet asset dans un dépôt MIT est un élément favorable, mais il faut confirmer que cette licence couvre bien l'ONNX distribué et que son export depuis les poids d'origine est autorisé sous ces conditions. Demander une clarification écrite au distributeur/détenteur des droits avant de conclure à une exclusion commerciale ou de l'intégrer à une distribution commerciale. |
| Qwen3:8b sur PC (Ollama) | `ollama show --license qwen3:8b` déclare Apache-2.0 ; `ollama show` indique Q4_K_M. Le runtime Ollama n'est pas embarqué par Famili-IA. | Licence favorable à l'évaluation locale. Avant distribution ou recommandation d'une version précise, consigner le digest exact du modèle et les notices correspondantes. |
| Qwen3-1.7B Q4_K_M communautaire (modèle Android précédent) | Le modèle de base [Qwen3-1.7B](https://huggingface.co/Qwen/Qwen3-1.7B) déclare Apache-2.0. L'API Hugging Face de la révision épinglée `e5e31bf4d96de5da2ce124fa86673f0be7c82346` confirme Qwen comme créateur, bartowski comme quantificateur et llama.cpp b5200 comme base ; elle ne fournit pas de champ de licence et la liste des fichiers de cette révision ne contient pas de fichier `LICENSE`. Le [README exact](https://huggingface.co/lmstudio-community/Qwen3-1.7B-GGUF/raw/e5e31bf4d96de5da2ce124fa86673f0be7c82346/README.md) ne précise pas de licence pour le GGUF. | **Droits du fichier GGUF exact non confirmés.** Blocage pour les anciennes versions qui le téléchargent/distribuent ; le nouveau code ne le cible plus. Les copies Q4 préexistantes restent stockées, non chargées et non supprimées automatiquement. |
| Qwen3-1.7B Q8_0 officiel (cible du code Android) | À la révision [`90862c4b9d2787eaed51d12237eafdfe7c5f6077`](https://huggingface.co/Qwen/Qwen3-1.7B-GGUF/tree/90862c4b9d2787eaed51d12237eafdfe7c5f6077), le [README](https://huggingface.co/Qwen/Qwen3-1.7B-GGUF/blob/90862c4b9d2787eaed51d12237eafdfe7c5f6077/README.md) déclare Apache-2.0 et le [LICENSE de la même révision](https://huggingface.co/Qwen/Qwen3-1.7B-GGUF/blob/90862c4b9d2787eaed51d12237eafdfe7c5f6077/LICENSE) contient cette licence. Le fichier [`Qwen3-1.7B-Q8_0.gguf`](https://huggingface.co/Qwen/Qwen3-1.7B-GGUF/blob/90862c4b9d2787eaed51d12237eafdfe7c5f6077/Qwen3-1.7B-Q8_0.gguf) publie le SHA-256 `061b54daade076b5d3362dac252678d17da8c68f07560be70818cace6590cb1a` et la taille 1 834 426 016 octets. | **Licence et droits commerciaux documentés** sous réserve des obligations Apache-2.0. Téléchargement/hash vérifiés sur la Tab A8 ; un smoke test synthétique après optimisation a produit une réponse structurée et une citation littérale. La latence exacte et le pic mémoire ne sont pas mesurés ; la pression mémoire reste élevée et la qualité n'est pas évaluée. La notice et la copie Apache-2.0 sont incluses dans l'APK Debug. |
| llama.cpp Android | Le code épinglé au commit [`074f1f3`](https://github.com/ggml-org/llama.cpp/tree/074f1f3f730c1d17f34645d62c1859c74bedbdd8) déclare MIT. | Licence compatible en principe avec une distribution commerciale sous réserve des notices. Inventorier aussi les composants natifs et dépendances transitives effectivement livrés. |
| OCR et lecture PDF | Les notices locales [OCR](./public/ocr/THIRD_PARTY_NOTICES.md) couvrent Tesseract.js 6.0.1, tesseract.js-core 6.1.2 et `tessdata_best` français, sous Apache-2.0. Les dépendances déclarent aussi Apache-2.0 pour `pdfjs-dist` 6.4.299 et MIT pour `@jcesarmobile/capacitor-ocr` 0.3.0. | Les notices OCR existantes ne forment pas encore l'inventaire de distribution complet : ajouter/valider les notices PDF.js, du plugin natif et des dépendances transitives dans les artefacts commerciaux. |

Les licences déclarées ne remplacent pas une vérification de la provenance et des droits des corpus d'entraînement, ni une revue complète des dépendances distribuées. Ce relevé est une vérification documentaire préliminaire, pas un avis juridique.

**Cadrage réglementaire à faire valider :** l'article 4(14) du [RGPD](https://eur-lex.europa.eu/eli/reg/2016/679/oj?locale=fr) définit les données biométriques à partir d'un traitement technique de caractéristiques physiques permettant ou confirmant l'identification unique ; ses articles 6 et 9 doivent être examinés ensemble pour la base légale et l'exception applicable. La [CNIL sur la reconnaissance faciale](https://www.cnil.fr/fr/definition/reconnaissance-faciale) qualifie les gabarits faciaux de données biométriques et indique qu'un projet de reconnaissance faciale doit au minimum faire l'objet d'une AIPD ; l'article 35 du RGPD encadre cette analyse. Le traitement local ne suffit donc pas à établir la conformité. La qualification des rôles (éditeur, utilisateur et éventuels tiers), l'application au cas précis, les obligations du [règlement (UE) 2024/1689 sur l'intelligence artificielle](https://eur-lex.europa.eu/eli/reg/2024/1689/oj?locale=fr) et les modalités de commercialisation nécessitent une revue juridique France/UE.

**Vérification complémentaire des sources officielles — 2 décembre 2026 :** la page CNIL distingue la détection de visage de la reconnaissance (authentification ou identification), décrit le gabarit comme donnée biométrique et demande au minimum une AIPD pour tout projet de reconnaissance faciale. Dans le règlement IA, l'interdiction souvent citée de l'identification biométrique à distance en temps réel dans les espaces accessibles au public vise le contexte répressif ; elle ne constitue pas une interdiction générale de tout usage familial local de photos. Cela ne préjuge ni de la qualification exacte d'un regroupement familial de visages au titre du règlement IA, ni des obligations RGPD : le périmètre produit réel doit être examiné par un conseil compétent. La version consolidée du règlement IA consultée sur EUR-Lex est datée du 27 juillet 2026. Sources : [CNIL — Reconnaissance faciale](https://www.cnil.fr/fr/definition/reconnaissance-faciale), [RGPD — EUR-Lex](https://eur-lex.europa.eu/eli/reg/2016/679/oj/fra/), [règlement IA — EUR-Lex](https://eur-lex.europa.eu/eli/reg/2024/1689/oj/fra/). Cette vérification documentaire n'est pas un avis juridique.

**Décisions et garanties encore ouvertes, à ne pas présumer implémentées :**

- Définir les personnes concernées et la finalité exacte, notamment le traitement de photos contenant des mineurs, des visiteurs ou des tiers ; préciser qui donne le consentement, sa portée, son retrait et la base légale pertinente. L'import d'une photo ne vaut pas consentement à créer un gabarit.
- Si un traitement est retenu, le rendre distinctement activable, informé et révocable ; limiter les associations automatiques aux profils autorisés après qualification E.4/E.6. Prévoir « inconnu » en cas d'incertitude et permettre consultation, correction et séparation a posteriori, sans confirmation photo par photo ni fusion automatique de profils.
- Définir avant tout stockage les protections et accès aux gabarits, leur durée, leur export éventuel et leur suppression. La suppression doit couvrir les dérivés de l'application (gabarits, associations, caches, index et copies), sans supprimer les originaux de l'utilisateur.
- Réaliser l'AIPD et les revues légales requises avant toute expérimentation produit ou mise en marché ; établir aussi la transparence sur le téléchargement des modèles. Le téléchargement Android depuis Hugging Face et son CDN n'envoie pas de documents, photos ou vecteurs, mais expose au fournisseur des métadonnées de connexion (dont l'adresse IP). Aucun contenu personnel ne doit être transmis à un service externe sans décision et information explicites.

**État de fermeture des études :** E.4 reste **partielle**. Les 27 JPG historiques et leurs copies de revue sont retrouvés et leurs correspondances SHA-256 établies ; les 2 MOV étaient volontairement hors périmètre. Les annotations initiales, la ground truth finale adjudicée, les preuves d'autorisation et un manifeste contemporain des exécutions historiques ne sont pas retrouvés. Pour le nouveau corpus, le propriétaire explique que le jeu actif antérieur de 24 photos (18 Face, 6 NoFace) a été complété par 3 photos ; le jeu courant est déclaré à 27 photos (20 Face, 34 occurrences de visages, 7 NoFace). L'ancien décompte de 25 bruts incluait une photo exclue. Le dossier local doit être aligné sur le nouveau jeu ou toute exclusion documentée. Les formulaires V1.0 signés sont rapportés comme couvrant la détection sur la photo inconnue, mais ne sont pas examinés. Le propriétaire indique que la nouvelle annotation lie un `person_id` à chaque boîte Face ; le fichier n'a pas été inspecté et les rôles restent à vérifier avec le registre d'autorisations. Une annotation par une seule personne avec contrôle de cohérence, sans revue indépendante, est déclarée. Le propriétaire choisit une campagne limitée à la détection et aux personnes connues ; l'unique sonde inconnue ne permet pas d'évaluer le FAR et cette portée ne clôt pas E.4. Les critères limités restent à figer après découpage. Ces éléments ne changent pas le statut des preuves historiques. Les métriques de modèle restent **rapportées**, sans script historique ni exports bruts permettant de les reproduire ; elles ne qualifient pas YuNet/SFace. E.5 reste **partielle** : cinq passages de reprise sur Tab A8 et cinq sur Windows Chrome 158.0.8127.108, sur fixtures synthétiques et artefacts QA, respectent les budgets applicables aux mesures réalisées. La campagne historique reste conservée sous ses seuils initiaux ; les requêtes Windows interceptées, l'absence de capture réseau système et la coactivité OCR/Qwen restent à examiner. Le mode QA et ses artefacts ne constituent pas une intégration produit standard ni une release. Les hashes d'APK pré-vol, de campagne et de l'APK QA courant sont distingués dans le [protocole E.5](./docs/validation/face-e5-protocol.md). E.6 reste **partielle** : la licence Apache-2.0 du Qwen Q8_0 exact est établie et sa notice est incluse dans l'APK examiné; les licences YuNet/SFace sont identifiées pour les fichiers épinglés. L'APK QA courant contient toutefois les modèles faciaux et un artefact ONNX WASM; l'inventaire complet des composants/notices distribués reste à finaliser avant toute distribution de cette pile. La provenance complète des données d'entraînement demeure un risque documentaire. Les décisions juridiques/DPO, de sécurité, de consentement et de distribution restent ouvertes; le fournisseur Android de coffre est un prototype non raccordé ni validé, et aucune purge biométrique n'est intégrée au produit.

**Mise à jour FACE-031 (8 décembre 2026) :** les mentions antérieures « non raccordé » ou « aucune purge intégrée » décrivent le build standard/production et précèdent cette exception. Le build Android `face-test` raccorde le coffre pour des données synthétiques ; sa purge n'a pas été vérifiée sur appareil. E.4 reste ouverte : aucun résultat ne qualifie le système et aucun FAR n'est revendiqué.

**Blocages et suite :** pour E.4, les preuves du corpus historique et ses mesures restent non reconstituables. Le propriétaire réconcilie le jeu courant à 27 photos (20 Face, 34 occurrences de visages, 7 NoFace), après 3 ajouts au jeu actif antérieur de 24 ; aligner le dossier local sur ces 27 photos ou documenter toute exclusion. Le propriétaire confirme que la V1.0 couvre la détection de la personne non enrôlée, mais les pièces restent non examinées. Le lien boîte-personne est rapporté comme présent dans la nouvelle annotation via `person_id` pour chaque Face ; vérifier localement l'alignement des codes et rôles avec le registre d'autorisations. Les groupes de prise de vue restent estimés. Une seule personne inconnue/une seule photo ne soutient pas une qualification FAR. Les annotations n'ont pas de revue indépendante documentée. Les critères limités acceptés comme candidats restent à figer après découpage, et le découpage calibration/test doit être justifié. Le calibrateur `scripts/face-e4-evaluation.js` reste synthétique ; le runner `scripts/face-e4-local-runner.js` est disponible pour une passe exploratoire après vérification des dimensions CSV, des autorisations, des groupes, des paramètres YuNet/NMS et des préalables E.6. Il ne qualifie pas E.4 et n'évalue pas le FAR. Les copies d'annotations et d'autorisations ont été sorties du dépôt selon le propriétaire, et leur absence aux anciens chemins est vérifiée. Les 2 MOV sont hors périmètre et ne sont pas un blocage. Pour E.5, conserver les campagnes de reprise satisfaisant leurs budgets applicables sans effacer l'échec historique aux seuils initiaux ; examiner les requêtes Windows interceptées, compléter la preuve réseau et évaluer la coactivité OCR/Qwen avant toute clôture. La qualification de la release produit reste distincte. Pour E.6, la licence du Qwen Q8_0 exact est documentée et l'APK QA contient la notice; la licence Q4_K_M reste inconnue uniquement pour les versions qui le téléchargent/distribuent. Les modèles faciaux sont présents dans l'APK QA, pas dans le build standard vérifié antérieurement; les notices des composants WASM restent à examiner pour tout artefact qui les distribue. Le coffre, les clés, le cycle de conservation, la validation de la purge sur appareil et les validations juridiques/DPO/sécurité/distribution restent ouverts. Ces réserves ne sont ni des avis juridiques ni des conclusions de conformité.

### Checklist de progression — reconnaissance faciale

Les cases cochées attestent uniquement les preuves indiquées ci-dessous ; elles ne
ferment pas E.4, E.5 ou E.6. Ces identifiants gardent le périmètre défini plus haut :
qualification du rapprochement (E.4), essais des moteurs et sources (E.5), puis
décision préalable aux données réelles ou à l'intégration (E.6). La vérification
des licences et notices est un élément de l'inventaire de distribution, pas une
clôture de ces étapes.

**Prototype isolé, données synthétiques uniquement**

- [x] YuNet/SFace et ONNX Runtime Web WASM exercés dans un worker/client isolé, sans appel depuis l'application, persistance biométrique ni données personnelles.
- [x] E2E Chromium : source paresseuse de 50 images, progression/résultats, buffers transférés, visages sans profil inconnus, erreur propagée puis récupération, annulation et absence de requêtes externes.
- [x] Confirmer l'isolement dans les 11 routes utilisateur standard : le test `tests/e2e/application.spec.js` observe les workers et requêtes faciales ; aucun worker ni asset facial n'est chargé (1/1 réussi).
- [x] Vérifier le build standard Web/APK examiné le 4 décembre : aucun modèle YuNet/SFace ni runtime ONNX facial dans ce build. **Périmètre de cette preuve : build standard uniquement.** Le mode QA E.5 est distinct et son APK contient volontairement le worker, les modèles YuNet/SFace et l'artefact ONNX WASM ; voir le [protocole E.5](./docs/validation/face-e5-protocol.md). L'APK QA n'est pas une release produit.

**À réaliser avant toute intégration produit**

- [x] Rejouer les tests unitaires faciaux ciblés, les E2E faciaux et le build Vite sur le même état du code : 22/22 tests unitaires et 4/4 E2E réussis ; `npm run build` réussit. La recherche dans `dist` ne trouve ni worker facial, ni ONNX Runtime, ni poids. Avertissements non bloquants : ORT répète que des initializers des modèles sont aussi déclarés comme entrées ; Vite signale un chunk existant supérieur à 500 kB.
- [ ] Finaliser la mesure d'une distribution hors ligne isolée et vérifier ses notices/licences ; ne pas confondre cette mesure avec une validation de distribution produit.
  - [x] Mesure préliminaire avec Vite en mode bibliothèque, sans écriture sur disque : client 6 271 octets ; worker 79 147 560 octets (20 945 275 octets compressés gzip), avec un payload `data:application/wasm;base64` intégré. Poids séparés : YuNet 232 589 octets (202 569 gzip), SFace 38 696 353 octets (35 880 435 gzip). Total brut avec client et poids : 118 082 773 octets ; somme gzip des fichiers : 57 030 560 octets. Ce n'est pas la taille d'un APK ni celle de la distribution actuelle, où ces éléments sont absents.
  - [x] Vérifier les licences des artefacts faciaux : YuNet MIT et SFace Apache-2.0 au commit OpenCV Zoo épinglé ; les copies locales des deux fichiers `LICENSE` correspondent aux blobs upstream et le README SFace confirme explicitement la portée de sa licence. Le registre npm officiel déclare MIT pour `onnxruntime-web@1.31.1` et son intégrité correspond au lockfile. Cela ne valide pas les droits des données d'entraînement ni les notices des composants WASM tiers ; E.6 reste ouverte.
  - [x] Construire un artefact temporaire autonome avec Vite 8.3.4 (`configFile:false`, `publicDir:false`) : client 6 278 octets, worker 79 147 560 octets, poids YuNet/SFace copiés sous `models/` et SHA-256 identiques aux fixtures ; total du répertoire 118 103 797 octets, fixtures synthétiques et notices partielles comprises. Chromium a chargé les ressources depuis `127.0.0.1`, puis le réseau a été désactivé après initialisation : deux visages synthétiques restent « unknown » sans profils, 50 images synthétiques supplémentaires sont traitées, aucun embedding n'est exposé et aucune requête ne survient hors ligne. Aucun asset `public/` n'est inclus. Artefact temporaire supprimé après l'essai ; ce résultat ne représente ni le build produit ni un APK.
  - [ ] Finaliser les notices de distribution du runtime avant de l'ajouter à une distribution produit ; ne pas présenter une notice partielle comme complète. La déclaration MIT du paquet est identifiée. Le mode QA E.5 embarque actuellement un artefact WASM dans un APK de test; son inventaire de composants/notices reste incomplet. Cela ne qualifie pas une release produit. Si un composant effectivement redistribué a une licence inconnue, incompatible ou violée, la distribution de cet artefact doit rester en attente d'une décision compétente. Les poids de test restent hors du build standard.
    - [x] Inspecter le tarball npm officiel (`npm pack`, 511 fichiers) : les [métadonnées npm](https://registry.npmjs.org/onnxruntime-web/1.31.1) déclarent MIT et publient un tarball signé dont l'intégrité SHA-512 correspond au lockfile. L'archive contient les artefacts `ort-wasm*.wasm`, mais aucun fichier `LICENSE`, `LICENSE.txt`, `NOTICE`, `NOTICE.txt`, `ThirdPartyNotices.txt` ni répertoire `licenses/`. Cela établit l'absence de notices embarquées dans l'archive, pas l'identité ni les licences des composants tiers du WASM ; la déclaration MIT provient uniquement des métadonnées npm.
    - [ ] Identifier les composants tiers inclus dans le WASM et établir les notices applicables à partir d'une source Microsoft officielle correspondant à l'artefact exact. Les références Microsoft consultées pour les notices/tag exacts renvoient 404. Les liens vers `chxfly/onnxruntime-v1.31.1` et `oss-evaluation-repository/microsoft-onnxruntime` ne constituent pas des sources Microsoft officielles ; le premier indique en outre `VERSION_NUMBER=0.5.0` et un commit de 2019. L'entrée JS navigateur sélectionnée n'inclut pas les sources de dépendances npm telles que `guid-typescript` ou `protobufjs` dans sa source map, mais cela ne documente pas les composants du WASM. Cette lacune reste un risque documentaire tant qu'aucune incompatibilité ou violation n'est démontrée ; une licence inconnue ou incompatible pour un composant qui serait effectivement redistribué bloquerait cet artefact.
- [x] Mesurer de façon exploratoire le chemin ONNX Web avec 50 images synthétiques sur Windows, AVD Android 4 Go et appareil Android physique 4 Go (Chrome et hôte temporaire isolé utilisant Android System WebView) ; observer démarrage, durée, mémoire, fluidité et annulation. Ces mesures isolées ne ferment pas E.5 et ne valident ni l'APK ni le WebView de l'application Famili-IA.
  - [x] Windows, mesure exploratoire du seul E2E Chromium de test (`npm run test:e2e -- tests/e2e/face-onnx-analysis-worker.spec.js`, 1/1 réussi, 11,5 s) : modèles locaux chargés en 96,6 ms ; initialisation worker/ORT en 684 ms ; 50 images en 2 354,1 ms (47,1 ms/image en moyenne), premier résultat en 208,5 ms ; sonde `requestAnimationFrame` sur page de test sans interface, 140 intervalles, p95/max 16,8 ms. `performance.memory` rapporte 15 Mio de tas JS avant et après (arrondi au Mio, hors mémoire WASM/native). Échantillonnage Windows des nouveaux processus `chrome*` toutes les 100 ms : maximum observé cumulé 814,4 Mio de working set et 660,6 Mio de mémoire privée, jusqu'à quatre processus. Une seule exécution ; ce sont des observations du banc, pas un pic mémoire garanti, une mesure de l'application intégrée ou une validation de fluidité utilisateur.
  - [x] AVD Android 4 Gio exploratoire : `FamiliIA_API36`, Android 16/API 36 x86_64, WebView Shell Chromium 133.0.6943.137, `hw.ramSize=4G` (MemTotal 4 013 816 kB). Banc isolé sur document local inerte, serveur Vite et fixtures locales ; réseau du WebView coupé après chargement des modèles et initialisation. Lot paresseux synthétique : 50/50 résultats, buffers transférés, deux visages du premier élément « unknown » sans profils ; annulation au premier résultat : 1 élément généré, `AbortError`. Mesures : chargement modèles 4 234,2 ms ; initialisation worker/ORT 4 314,7 ms ; lot 4 227,2 ms (84,5 ms/image), premier résultat 480,6 ms. Sonde sans interface : 243 intervalles `requestAnimationFrame`, p95 16,8 ms, max 50 ms ; tas JS 10 Mio avant/après (hors mémoire native/WASM). `ps` toutes les 500 ms : RSS cumulé maximal observé 256 132 kB (~250,1 Mio), un processus ; `dumpsys meminfo` PSS avant/après 82 732/83 180 kB. Aucun appel réseau externe pendant la mesure. Ce banc WebView n'est pas l'APK ni l'interface produit, l'échantillon RSS n'est pas un pic garanti et l'AVD x86_64 ne prédit pas les performances d'un téléphone ARM.
    Note : un précontrôle depuis la page d'accueil a chargé trois scripts Google (`accounts.google.com` et `apis.google.com`). Le WebView a été arrêté avant l'analyse ; aucun pixel photo, embedding ou poids de modèle n'a été envoyé, mais ces requêtes peuvent exposer des métadonnées de connexion. La mesure finale a utilisé un document local inerte, sans requête externe, puis a désactivé le réseau pendant l'inférence.
  - [x] Galaxy Tab A8 SM-X200, Android 14/API 34, Spreadtrum T618 (`ums512`), arm64-v8a ; `MemTotal` 3 567 112 kB. Mesure dans Chrome 152.0.7977.76 (WebView installé 158.0.8127.46, mais non utilisé), via Vite local, page vierge limitée aux origines locales par CSP ; le réseau de l'appareil n'a pas été désactivé. Trois lots synthétiques : chargement modèles / initialisation worker-ORT / lot de 50 / premier résultat : 1 179,8/4 800,2/16 114,6/1 286,8 ms ; 435,7/3 600,9/17 452,2/1 609,6 ms ; 157/3 221,1/17 234/1 402,1 ms. Débit moyen 322,3–349 ms/image. Chaque lot : 50/50, buffers détachés, deux visages « unknown » sans profils ni embeddings, annulation après le premier résultat (`AbortError`, un seul élément généré). Sonde sans interface : p95 `requestAnimationFrame` 16,7 ms aux trois passages, maxima 149,9/233,1/216,4 ms ; tas JS 10 Mio avant/après. Échantillonnage `ps` (55 relevés) : RSS cumulé des processus Chrome hors zygote, 746 892 kB au premier relevé, pic observé 1 156 492 kB sur cinq processus au plus, 767 056 kB au dernier ; la somme RSS peut compter plusieurs fois la mémoire partagée et n'est pas un pic PSS garanti. `dumpsys meminfo com.android.chrome` : PSS package 130 841/132 818/130 062 kB (premier/max/dernier relevé, pas un total garanti de l'arbre de processus). Aucun contenu non local n'a été rapporté par la page ; ce n'est pas une validation hors ligne système. Chrome et le banc sans interface ne représentent ni l'application, ni son WebView, ni l'APK ; chaleur, batterie, décodage photo et intégration restent non mesurés.
- [x] Galaxy Tab A8 SM-X200, Android 14/API 34, T618, arm64-v8a (`MemTotal` 3 567 112 kB), dans Android System WebView 158.0.8127.46, confirmé par l'agent utilisateur et `dumpsys webviewupdate`. Trois passages dans un APK de banc temporaire `fr.familiia.webviewbench`, à identifiant distinct ; Famili-IA est restée installée et intacte. Vite et le collecteur étaient sur loopback via `adb reverse` ; CSP et `WebViewClient` limitaient les requêtes aux deux ports locaux. Chargement modèles / initialisation worker-ORT / lot de 50 / premier résultat : 1 224,5/4 964/17 809,8/1 554,6 ms ; 1 190,9/4 778,7/18 837,7/2 484,5 ms ; 1 202,4/4 462,3/18 347,7/1 922,6 ms, soit 356,2–376,8 ms/image. Chaque lot : 50/50, buffers transférés, deux visages « unknown » sans profils ni embeddings ; annulation entre éléments et en cours d'analyse : `AbortError`. `requestAnimationFrame` p95 16,7 ms, maxima 176,7/176,8/260,5 ms ; tas JS 10 Mio avant/après. Sur 50 relevés `dumpsys meminfo fr.familiia.webviewbench` pendant deux passages, PSS package premier/max/dernier : 112 323/131 366/123 430 kB ; pic échantillonné, non garanti. Aucune ressource externe observée dans la page et aucun accès non local journalisé par l'hôte ; le réseau système n'a pas été désactivé, donc ce n'est pas un test hors ligne système. L'APK de test a été désinstallé et les redirections retirées. Ce banc synthétique distinct ne valide pas l'APK ni l'intégration WebView de Famili-IA ; E.5 reste ouverte.
- [ ] **E.6 — préalable aux données réelles :** consigner les rôles internes cumulés par le propriétaire et les limites de l'auto-revue ; examiner finalité, personnes concernées (dont mineurs, visiteurs et tiers), autorisations, AIPD, cadre France/UE et artefacts exacts. L'accord du propriétaire pour préparer une recette locale n'établit pas les autorisations des personnes représentées ni une conclusion juridique.
- [ ] **E.4 — qualification :** après satisfaction des prérequis applicables, évaluer si les 27 JPG retrouvés permettent des ensembles autorisés et indépendants de calibration/test ; arbitrer les annotations, puis mesurer détection, FAR/FRR, identification 1:N et abstention sur inconnus. Figer les seuils avant le test tenu à l'écart. Produire uniquement candidats et mesures agrégées sans noms ni association persistée (FACE-029).
- [ ] **E.6 — protections :** définir et faire valider menace, chiffrement et clés, accès, rétention, migrations, exclusion des exports/synchronisations et purge des gabarits/dérivés. Ne pas implémenter de coffre ni d'enrôlement avant cette validation.
- [ ] Faire une revue de décision documentée des critères E.4/E.5/E.6. Les décisions produit ultérieures sur toute association nominative doivent être distinctes de la sortie candidate-only des qualifications. Seulement après validation et autorisation explicite, définir un lot distinct de raccordement produit : opt-in local, comportement d'association, « inconnu », annulation, erreurs, suppression des dérivés sans supprimer les originaux.

---

## Backlog à requalifier après les six chantiers prioritaires

Les éléments ci-dessous restent ouverts dans l'archive et ne sont ni annulés ni déclarés réalisés par ce plan. Leur priorité et leurs critères devront être réévalués après les chantiers ci-dessus :

- [ ] Terminer les connecteurs et validations réelles des sources (Drive, OneDrive, Dropbox, Photos/iCloud) sans confondre tests simulés et accès fournisseur.
- [ ] Décider séparément de la synchronisation multi-appareils et des services d'arrière-plan ; cadrer révocation, chiffrement et conflits.
- [ ] Évaluer la recherche sémantique/EmbeddingGemma et toute approche RAG sur corpus indépendant avant intégration. *(Cadré au chantier 8.)*
- [ ] Étudier séparément la vision photo et toute identification biométrique. *(Vision photo cadrée au chantier 8 ; étude exploratoire faciale inscrite séparément, sans autoriser l'intégration ni l'usage de photos identifiables sans consentement et revue juridique.)*
- [ ] Terminer les préparatifs de bêta et de distribution, dont une cible iOS, support, confidentialité et procédures de mise à jour/retour arrière.

## Rapport de lot obligatoire

Pour chaque lot, le compte rendu doit indiquer : identifiant et périmètre, état Git initial, fichiers modifiés, décisions et blocages, critères vérifiés/partiels/non vérifiés, commandes réellement exécutées avec résultats exacts, vérifications non faites, risques résiduels et changements préexistants préservés. Une synthèse Cline ne remplace ni les tests, ni l'examen du diff, ni une revue indépendante lorsqu'elle est requise.
