# Famili-IA — plan opérationnel restant

**Plan actif, révisé le 27 novembre 2026.** Il remplace la feuille de route active précédente, archivée à l'identique dans [DEVELOPPEMENT_PLAN_old.md](./DEVELOPPEMENT_PLAN_old.md). L'archive conserve les décisions, validations et cases cochées historiques ; elle ne constitue pas le plan d'exécution courant.

Ce plan détaille les six chantiers demandés : terminer et cadrer l'intégration applicative de Qwen3:8b, rendre les pages plus intuitives et y intégrer progressivement la direction graphique Prisme, ajouter une navigation par glissement sur mobile, simplifier l'indexation sans dépasser les autorisations, revoir les alertes familiales, puis décider et mettre en œuvre un modèle économique. Les capacités et états décrits ci-dessous sont le point de départ constaté, pas une promesse de livraison.

Une étude exploratoire distincte, décrite après le chantier 8, évalue l'extraction de texte des PDF, compare des modèles conversationnels et étudie la faisabilité de la reconnaissance faciale. Elle ne modifie pas le moteur actuel et n'autorise pas l'intégration de reconnaissance faciale.

Une case ne peut être cochée qu'après réalisation du parcours complet, exécution des vérifications indiquées, documentation des résultats et revue des changements. Un test simulé n'est pas une validation sur un compte fournisseur ou un appareil réel.

## 1. État de départ constaté

- L'application est un projet JavaScript/HTML/CSS avec Capacitor Android. Le dossier et la cible iOS ne sont pas présents dans le dépôt au 25 novembre 2026 ; une construction et des essais natifs iOS exigent macOS/Xcode.
- L'Assistant applicatif utilise encore `qwen3:8b`, prompt `1.1.0`, en mode local sur ordinateur, activé par défaut depuis le 28 novembre 2026 (sans opt-in). Son intégration reste expérimentale et ne doit pas être confondue avec le modèle choisi pour Cline.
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

- [x] **E.1 — Préparer le banc d'essai local :** matériel relevé : AMD Ryzen 7 260, 31,3 Go de RAM, NVIDIA GeForce RTX 5070 Laptop GPU (8 151 Mio de VRAM), environ 800,9 Go libres sur C:. Protocole local établi : modèles conversationnels Q4_K_M, contexte 4 096 et un modèle chargé à la fois ; PDF synthétiques numériques/scannés/mixtes ; corpus facial explicitement autorisé (27 JPG, 2 MOV exclus), YuNet à seuil 0,9 et dimension maximale 640 px. Aucune donnée personnelle n'a été transmise à un service distant. Les méthodes et limites de mesure sont consignées ci-dessous.
- [x] **E.2 — Valider l’extraction locale des PDF sur le périmètre fonctionnel :** confirmer l’import, l’extraction locale et la recherche sur des PDF textuels et scannés, sans transfert externe. Validation : les 5 PDF fournis (10 pages) sont retrouvés par recherche ; sur le scan de 6 pages, 6 segments OCR et les pages 1 à 6 dans l’ordre ; aucune erreur ni aucun avertissement visible. Tesseract.js 6.0.1 avec `tessdata_best` est validé comme candidat fonctionnel Web local pour ces échantillons, pas comme choix de production. La fidélité contre une transcription, les mises en page complexes, la mémoire totale, la comparaison d’autres moteurs, Android et les scans via les connecteurs cloud restent explicitement hors périmètre et non mesurés. Les erreurs de caractères observées sont consignées comme limite.
- [x] **E.3 — Comparer les modèles conversationnels :** comparaison locale des modèles Q4_K_M sur les mêmes scénarios synthétiques, avec contexte de 4 096, température 0 et seed 42. Taille installée, chargement, premier jeton, débit, contrôles de français/contexte, appels d’outils simulés et mémoire sont mesurés ci-dessous. Le résultat est limité à ce jeu de test ; il ne qualifie pas globalement la qualité du français et n’autorise pas une intégration. Le modèle actuel de Famili-IA reste inchangé jusqu’à une décision ultérieure.
- [ ] **E.4 — Comparer les approches de reconnaissance faciale :** évaluer YuNet + SFace et EdgeFace sur une photothèque de test locale autorisée, dans des conditions variées. Mesurer détection, erreurs de rapprochement et de regroupement (notamment les faux regroupements), temps et mémoire. Prévoir attribution et correction manuelles des personnes, ainsi qu'une analyse incrémentale qui ne retraitera pas une photo déjà analysée.
- [ ] **E.5 — Tester les moteurs ensemble hors ligne :** après les évaluations séparées, vérifier sur des données de test que l'extraction PDF, l'interprétation de la demande, les fonctions déterministes de recherche et le pipeline photo peuvent coexister sans transmission réseau ni dépassement des ressources acceptables.
- [ ] **E.6 — Décider avant toute intégration :** documenter les licences et la provenance des outils, modèles et poids, et examiner leurs conditions de redistribution commerciale ; cadrer consentement, obligations relatives aux données biométriques, protection, conservation et suppression des gabarits. Définir les plateformes et coûts en stockage avant toute proposition d'intégration.

**Livrable et critères de sortie :** rapport comparatif mesuré, limites et erreurs explicites, recommandation argumentée et décision utilisateur distincte pour chaque outil ou moteur. L'étude ne vaut ni validation juridique ni autorisation de mise en production ; aucune reconnaissance faciale ne sera intégrée avant consentement explicite, revue juridique et décision sur la protection et la suppression des données biométriques.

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
- **Licences et étapes restantes :** les dépôts de modèles OpenCV indiquent MIT pour YuNet et Apache-2.0 pour SFace ; le dépôt d'export ONNX EdgeFace indique MIT et affirme exporter les poids officiels. Les droits de redistribution commerciale propres aux poids EdgeFace, leur provenance complète et les données d'entraînement restent à confirmer. Aucune revue juridique n'a été menée. E.5 (essai combiné hors ligne), les critères d'erreur faciale nécessitant une vérité terrain anonymisée, et E.6 restent incomplets ; aucun critère de sortie n'est coché et aucune intégration n'est autorisée par ces essais.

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
