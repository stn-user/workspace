# Famili-IA — plan de développement jusqu'au lancement

**Plan actif — révisé le 14 décembre 2026 (Phase 7ter UX ajoutée).**

La version détaillée précédente, avec son historique et ses preuves, est conservée dans
[DEVELOPPEMENT_PLAN_old_2026-12-08.md](./DEVELOPPEMENT_PLAN_old_2026-12-08.md).
L'archive antérieure [DEVELOPPEMENT_PLAN_old.md](./DEVELOPPEMENT_PLAN_old.md) est
également préservée.

## Objectif et méthode

Finaliser d'abord les fonctionnalités prévues, puis réaliser **une campagne globale
de validation à la fin**, avant la décision de lancement. Les tests unitaires et
les vérifications ciblées nécessaires pendant le développement restent obligatoires
pour livrer chaque fonctionnalité ; ils ne sont pas la campagne globale.

Ordre de priorité : terminer l'import et l'indexation autorisés, compléter les
fonctions documentaires et familiales, intégrer la recherche sémantique et
finaliser la recherche photo par métadonnées et annotations humaines et intégrer
la recherche visuelle SigLIP 2 conditionnelle (Phase 4 révisée après les POC),
finir les parcours mobiles, puis intégrer les trois piliers de la Phase 7 :
Assistant enrichi, monétisation et mémoire familiale intelligente. Traiter ensuite
le chantier transverse d'utilisabilité IA Android, puis geler les fonctionnalités
et mener la campagne globale.

## État de départ

| Domaine | Déjà construit | À finaliser ou intégrer |
|---|---|---|
| Documents et sources | Import local, index et filtres de recherche ; parcours pour Google Drive, OneDrive et Dropbox. | Matrice complète des formats, validation des accès réels aux fournisseurs, limites de couverture, erreurs et cycle de vie des copies. Les sélecteurs et parcours implémentés ne prouvent pas qu'un compte réel a été validé. |
| Lecture et OCR | Extraction PDF et OCR local des pages PDF scannées. | Cas réels représentatifs, écritures manuscrites, mises en page complexes, limites de performance et couverture mobile. |
| Recherche et Assistant | Recherche déterministe locale ; Qwen3:8b sur PC et Qwen 1,7B Q8_0 ciblé sur Android, avec citations et repli local. | Stabilisation documentaire Web/Android atteinte en Phase 2. Qwen Android reste trop lent pour un usage quotidien sur Tab A8 ; aucun profil alternatif n'est actuellement retenu. La Phase 7bis vise des profils d'inférence et une activation conditionnelle après qualification locale, implémentées mais non validées sur appareil, sans modifier la Phase 3 ; iOS reste à la Phase 6. La qualité globale n'est pas qualifiée. |
| Foyer, profils et rappels | Équipements et profils locaux ; rappels liés aux documents, affectation locale et export manuel en résumé ou `.ics`. | Valider le partage système sur téléphone et l'import dans un agenda réel. Aucun compte familial ni partage/synchronisation entre appareils n'est engagé. |
| Photos | Recherche intégrée par métadonnées et annotations humaines ; intégration produit SigLIP 2 par embeddings en cours, activation après qualification locale fail-closed. | Florence-2 et SmolVLM restent rejetés. La Phase 4 reste ouverte jusqu'aux validations Web et Android réelles ; aucun autre modèle ou benchmark comparatif n'est prévu. |
| Mobile | Application Web et cible Android Capacitor ; interface réorganisée pour mobile. | Vérifications réelles Web/Android restantes. iOS est reporté à la Phase 6. |
| Reconnaissance faciale | Profil Android `face-test` dédié : coffre local, gabarits et associations uniquement après confirmation humaine ; standard/production désactivés. | Vérification technique sur appareil et gates distinctes. E.4 reste ouverte ; aucune qualification ni FAR n'est revendiqué et aucune donnée réelle n'est autorisée par FACE-031. |
| Offre et lancement | Aucun achat ou système de facturation n'est implémenté. | Décider si le lancement est payant ; préparer la distribution et sa validation seulement après décision. |

## Architecture et règles de réalisation

- Garder le traitement local par défaut. Ne pas transmettre de documents, photos,
  extraits, requêtes familiales ou vecteurs à un service externe sans décision et
  information explicites.
- Ne pas élargir les permissions, l'authentification, la synchronisation, le
  chiffrement, les accès cloud ou la suppression sans décision dédiée. Un test
  simulé n'est pas une validation sur un compte fournisseur ou un appareil réel.
- Limiter les scans à la source ou au dossier explicitement choisi. Pas de scan
  global, de tâche en arrière-plan ni de conservation de jeton supplémentaire sans
  décision.
- Respecter les conventions d'interface de [CLAUDE.md](./CLAUDE.md) et les
  composants/tokens existants. Mettre à jour la documentation liée à chaque
  changement de parcours ou d'architecture.
- Pour chaque lot, exécuter les tests ciblés pertinents et consigner les limites.
  Reporter la suite de tests transversale et les essais globaux à la dernière phase.
- Ne pas promouvoir le profil `face-test` en production. FACE-031 autorise
  uniquement la persistance locale dans le build de test dédié sur données
  synthétiques et après confirmation humaine.

## Phases de développement

### Phase 0 — Fixer le périmètre de lancement

- [x] Phase atteinte — plateformes, fonctions obligatoires et limites actuelles
  actées le 8 décembre 2026 dans ce plan.

**Priorité : décisions utilisateur reçues le 8 décembre 2026 ; les phases
suivantes en traduisent les conséquences fonctionnelles et techniques.**

- **Plateformes du lancement initial : Web et Android.** iOS reste en cible,
  mais son implémentation et sa validation sont reportées à la Phase 6 ; aucun
  critère des Phases 1 à 5 n'en dépend.
- **Fonctions requises au lancement :** mémoire familiale locale (recherche photo
  par métadonnées disponibles, annotations humaines et parcours de personnes,
  événements et périodes), Assistant enrichi et monétisation. SigLIP 2 est retenu
  comme recherche visuelle locale facultative, activée uniquement après
  qualification de l'appareil. Le rapprochement facial reste soumis à ses gates
  indépendantes et ne peut pas être annoncé comme actif avant leur clôture.
- **Accès et connecteurs :** maintenir les portées et le mode de fonctionnement
  actuels ; pas de scan en arrière-plan ni de jeton conservé.
- **Partage :** rester sur les données locales et l'export manuel ; pas de
  synchronisation multi-appareils.
- **Recherche photo :** couvrir les métadonnées effectivement disponibles dans
  l'inventaire et les annotations saisies par l'utilisateur. Les sources cloud
  peuvent ne fournir que des métadonnées ; la recherche visuelle utilise
  uniquement les vignettes déjà présentes dans le cache local, sans nouvelle
  permission, récupération d'original ni promesse de couverture exhaustive.
- **Assistant enrichi :** local uniquement ; aucun fournisseur distant au lancement.
- **Reconnaissance faciale :** cible de production automatique après les gates
  E.4/E.5/E.6 et les revues requises. Le profil de test FACE-031 reste synthétique,
  manuel et distinct ; ce choix de cible n'autorise pas de données réelles.

**Sortie :** périmètre Web/Android et les trois fonctions requises actés ;
limites restantes documentées comme conservées ou explicitement révisées.

### Limites actuelles et solutions possibles

| Domaine | Limite actuelle | Solutions possibles et conséquences |
|---|---|---|
| Accès aux fichiers locaux | Sélection explicite de fichiers ; choix de dossier sur les plateformes Web compatibles ; accès Android natif limité au répertoire Documents de l'application. Pas d'accès global ni de scan récurrent en arrière-plan. | **A — Maintenir :** sélection actuelle, permissions minimales, mais sélection répétée. **B — Dossier choisi :** mémoriser uniquement un ou plusieurs dossiers accordés par l'utilisateur lorsque l'API de la plateforme le permet ; rendre l'accès révocable, sans tâche en arrière-plan. **C — Scan automatique/arrière-plan :** demande des autorisations, de la persistance et d'un cycle de vie supplémentaires ; mission et revue dédiées nécessaires. |
| Connecteurs cloud | Google Drive utilise le sélecteur et `drive.file` (fichiers choisis). OneDrive (`Files.Read`) et Dropbox (`files.metadata.read`/`files.content.read`) peuvent parcourir le compte autorisé via « Tout indexer ». Aucun jeton n'est conservé ; le scan s'arrête lorsque l'application passe en arrière-plan. Photos cloud : métadonnées seulement pour le moment. Les capacités dépendent aussi des identifiants présents au build. Voir le [guide des sources](./docs/guide/connexion-sources.md). | **A — Maintenir :** conserver les portées et scans actuels, sans jeton persistant. **B — Réduire le périmètre parcouru :** choisir des fichiers ou dossiers dans l'application lorsque l'API le permet ; vérifier que la portée OAuth du fournisseur ne reste pas plus large que ce parcours. **C — Scan récurrent/arrière-plan :** conserver un accès réutilisable et traiter après fermeture ; nécessite une décision explicite sur les jetons, permissions, révocation, erreurs et sécurité. |
| Partage familial | Profils et rappels stockés sur l'appareil ; les champs `role`/`access` ne protègent pas les données. L'envoi manuel `.ics`/résumé ne partage qu'un rappel ponctuel et ne peut pas être révoqué ; pas de compte, synchronisation ou notification push. Voir l'[étude des alertes](./docs/architecture/alertes-partage.md). | **A — Maintenir :** données locales et export manuel, sans promesse de confidentialité entre personnes utilisant le même appareil. **B — Dossier cloud partagé :** s'appuyer sur un compte/dossier tiers ; conflits, accès et révocation restent dépendants du fournisseur. **C — Synchronisation Famili-IA :** comptes/invitations, backend, chiffrement, droits par membre, gestion des conflits, suppression/révocation et coûts ; chantier d'architecture et revue sécurité dédiés. |
| Photos | Recherche intégrée par métadonnées et annotations humaines ; les photos cloud peuvent être limitées aux métadonnées disponibles. | **Phase 4 révisée :** intégrer les embeddings SigLIP 2 locaux avec activation conditionnelle, sans génération, élargissement OAuth ni analyse en arrière-plan ; voir [l'architecture de recherche visuelle](./docs/architecture/recherche-visuelle.md). |
| Assistant enrichi | L'Assistant documentaire existant travaille localement avec Qwen et des extraits vérifiés. Comparaisons de modèles et fournisseur distant non intégrés ; aucun service distant n'est choisi. | **A — Local uniquement :** réponses, comparaisons et propositions d'action à partir de preuves, avec validation déterministe et confirmation utilisateur. **B — Local par défaut + distant facultatif :** aperçu précis des éléments transmis et consentement explicite à chaque requête ; ajouter contrat, coûts, conservation et passerelle sécurisée. Voir la [conception de l'Assistant enrichi](./docs/architecture/assistant-enrichi.md). |
| Reconnaissance faciale | `face-test` Android seulement, fixtures synthétiques, coffre non validé sur appareil et confirmation humaine avant persistance. Aucune donnée réelle ; E.4 est ouverte, sans qualification ni FAR ; E.6 reste un brouillon préparatoire. | **A — Garder test uniquement :** aucune capacité biométrique au lancement. **B — Étudier une intégration réelle après les gates :** E.4/E.5/E.6, revue sécurité et décisions applicables terminées d'abord ; traitement local, accord par tâche distinct de l'autorisation individuelle, contrôle des mineurs et purge. Le comportement d'association devra être arbitré : FACE-031 exige une confirmation dans le build de test, tandis que FACE-015 décrit une association automatique après qualification. |

Ces options ne valent pas autorisation d'élargir les accès ou de traiter des données
réelles. Un choix de solution sera traduit en portée, critères d'acceptation et
mission avant l'implémentation correspondante.

**Choix du responsable reçus le 8 décembre 2026 :**

- Maintenir les accès actuels : Google Drive reste limité aux fichiers choisis ;
  OneDrive/Dropbox restent accessibles à la demande dans leurs portées actuelles,
  au premier plan, sans jeton persistant.
- Pour la Phase 1, limiter les plateformes à Web et Android ; reporter iOS à la
  Phase 6. L'import local reste déclenché uniquement par une sélection explicite :
  aucun accès persistant à un dossier et aucun scan automatique.
- Pour OneDrive, une nouvelle tentative recommence à la racine ; aucun checkpoint
  n'est attendu en Phase 1. Le risque XLS/XLSX est suivi séparément et ne bloque
  pas cette phase.
- Garder les rappels locaux et l'export manuel ; ne pas engager le partage entre
  appareils.
- Inclure toutes les photos auxquelles les connecteurs donnent actuellement accès
  dans la cible de vision locale : Google Drive seulement pour les fichiers choisis ;
  OneDrive/Dropbox dans une tâche « Tout indexer » explicitement lancée. Un accord
  explicite précède chaque tâche ; les photos ne sont pas analysées en arrière-plan
  et les portées OAuth ne sont pas élargies.
- Garder l'Assistant enrichi local ; l'option distante n'est pas retenue pour le
  lancement.
- Viser les associations faciales automatiques après fermeture des gates et revues
  requises, conformément à FACE-015. Le build FACE-031 reste manuel et synthétique ;
  E.4 reste ouverte, sans FAR, et aucune donnée réelle n'est autorisée par cette
  décision de périmètre.

### Phase 1 — Terminer l'import et l'indexation des sources autorisées

- [x] Phase atteinte

**Priorité : P1 — fonctionnalité centrale.**

**Décisions de périmètre obligatoires :**

- Web et Android uniquement ; iOS est reporté à la Phase 6 et n'est pas un critère
  de sortie ici.
- L'import local ne démarre qu'après une sélection explicite de fichiers ou de
  photos. Aucun dossier n'est mémorisé et aucun scan ne démarre au lancement ;
  les anciens réglages de scan automatique sont supprimés au prochain chargement.
- OneDrive recommence depuis la racine après arrêt ou échec ; aucun checkpoint
  n'est requis. XLS/XLSX reste accepté selon les limites actuelles ; son risque
  d'extraction est un sujet séparé, non bloquant.

**Critères de sortie**

- [x] Formats et limites importés depuis une politique commune et validés après
  sélection : TXT/Markdown/Word/Excel 1 Mio, PDF 10 Mio, JPEG/PNG 20 Mio.
- [x] Sélection locale explicite uniquement ; aucune préférence de dossier ou
  activation d'auto-scan ne peut relancer une indexation au démarrage.
- [x] Le bilan par fichier distingue les copies indexées, les fichiers ignorés
  (format/taille non pris en charge ou doublon exact), les échecs avec motif et
  les éléments non traités après arrêt.
- [x] Les imports locaux inscrivent une empreinte SHA-256 ; une copie locale
  identique déjà indexée ou répétée dans la sélection n'est pas réenregistrée.
- [x] Les tests automatisés ciblés couvrent les résultats par fichier, les
  doublons, la migration des anciennes préférences et le parcours Web :
  24 tests Node et 1 test Playwright réussis ; `npm run build` et
  `npm run android:debug` produisent les builds Web et Android.
- [x] L'APK s'installe et les parcours d'import local/photo fonctionnent sur un
  appareil Android réel, avec un fichier valide, un format rejeté, une taille
  excessive, un doublon et une interruption.
- [x] Validation réelle des connecteurs sur Web et Android, avec un compte de test
  dédié par fournisseur (Google Drive, OneDrive personnel, Dropbox) :
  autorisation, sélection/parcours, résultat indexé ou ignoré, arrêt/reconnexion,
  et suppression de la copie Famili-IA sans modification de l'original.
- [x] OneDrive : après arrêt ou échec, relancer « Tout indexer » et vérifier que
  la nouvelle tentative repart de la racine, sans afficher de reprise/checkpoint.
- [x] Mettre à jour la matrice des sources et l'intégration locale avec les
  comportements réellement validés.

**Validations terrain confirmées les 8 et 9 décembre 2026 :**

- Web : import local, Google Drive, OneDrive et Dropbox testés. Les copies
  supprimées depuis Famili-IA n'ont pas supprimé les originaux des fournisseurs.
- Android : Galaxy Tab A8 (`SM_X200`, Android 14/API 34). L'APK installée
  correspond au build vérifié, SHA-256
  `FB710A22D145AA3BB6A48E564244A4EBB499911461269850559E7239F50A6DE3`.
  Import local (fichier valide, doublon, taille excessive et interruption),
  photo, Google Drive, OneDrive et Dropbox confirmés conformes sur l'appareil.
  Le sélecteur Android a écarté le `.exe` non pris en charge avant import.
- OneDrive : après relance, la requête repart de
  `/v1.0/me/drive/root/children` ; aucun checkpoint n'est affiché ni requis.
- Dropbox Android : l'utilisateur a confirmé le parcours sur le compte de test,
  l'indexation, la consultation et la suppression de la copie Famili-IA sans
  suppression de l'original Dropbox.

Ces validations sont des essais fonctionnels sur comptes de test ; elles ne
constituent ni une approbation fournisseur pour la production ni une validation
des parcours iOS.

**Risque XLS/XLSX hors blocage Phase 1 :** les formats restent proposés et bornés
à 1 Mio, mais la qualité d'extraction complexe n'est pas un critère de sortie de
cette phase ; suivre ce risque dans une mission distincte.

### Phase 2 — Finaliser les parcours documentaires et l'Assistant existant

- [x] Phase atteinte

**Priorité : P1 — stabilisation fonctionnelle, sans campagne de qualification globale.**

- Compléter les états d'indisponibilité, téléchargement, erreur, annulation et repli
  de Qwen sur les plateformes déjà ciblées.
- Sur Android, traiter les points fonctionnels restants du moteur local : annulation,
  reprise, erreurs natives et comportement quand le modèle n'est pas prêt. Mesurer
  les ressources pendant les essais ciblés ; conserver une réponse locale explicite
  si le moteur ne peut pas répondre.
- Reporter la voie d'inférence iOS à la Phase 6 ; cette phase vérifie uniquement
  les moteurs et parcours Web/Android.
- Préserver les preuves, citations littérales, provenance et abstention ; aucune
  action ne doit être déclenchée par le modèle seul.
- Maintenir l'OCR PDF local et corriger les défauts de lecture rencontrés, avec
  couverture explicite des pages sans texte, des erreurs et des documents volumineux.

**Sortie :** les parcours documentaires Web/Android ont des états véridiques et
compréhensibles. Aucune qualification globale de Qwen n'est revendiquée.

**Clôture (9 décembre 2026) :** les validations fonctionnelles Web/Android,
citations, annulation/reprise et lecture documentaire sont confirmées. Les mesures
ciblées sur Galaxy Tab A8 montrent une latence incompatible avec les seuils
d'usage quotidien ; elles constituent une décision produit, pas un blocage de
Phase 2. Qwen3-1.7B Q8_0 reste la cible du code Android actuel, sans adoption de
Qwen3 0.6B ni de Q4_K_M. La Phase 7bis vise désormais des profils qualifiés
localement et une activation conditionnelle, désormais implémentés côté
application mais non validés sur appareil ;
la Phase 3 conserve intégralement son objectif de recherche sémantique. Les mesures
et leurs limites sont conservées dans
[assistant-evaluation.md](./docs/architecture/assistant-evaluation.md).

### Phase 3 — Intégrer la recherche sémantique de documents

- [x] Phase atteinte

**Statut : clôturée le 9 décembre 2026 sur corpus synthétique ; le seuil reste exploratoire et ne constitue pas une qualification générale.**

Premier lot implémenté et validé :

1. [x] Pipeline local EmbeddingGemma ONNX Q4, ONNX Runtime Web/WASM CPU,
   vecteurs 768D et segments transmis à `IndexSession.trustExtractedContent`.
2. [x] Résultats lexicaux et candidats sémantiques séparés ; filtres exacts
   réutilisés ; identité, segment et provenance conservés sans créer de preuve.
3. [x] Vecteurs gardés en mémoire de session et invalidés au changement de révision.
   Aucune persistance, export ou purge de vecteurs n'est nécessaire.
4. [x] Échec du runtime exposé explicitement sans supprimer les résultats lexicaux.
   Le build standard exclut les poids ; `build:semantic-test` les inclut.

À réaliser avant la clôture :

5. [x] Raccorder l'expérience de Recherche : résultats lexicaux affichés d'abord,
   puis jusqu'à trois pistes documentaires sémantiques avec score brut, segment
   exact, provenance et avertissement visible. États d'attente, d'indisponibilité
   et de build standard explicites ; aucun score ne crée une preuve. Tests unitaires
   et Playwright sur corpus synthétique réussis.
6. [x] Raccorder les pistes admissibles à l'Assistant en développement et dans
   le profil `semantic-test` : ajout après les résultats lexicaux, déduplication,
   maximum trois candidats au seuil exploratoire de 0,30, libellé visible de
   piste à vérifier. Les faits ne sont extraits que des segments vérifiés et
   doivent aussi correspondre à un terme sujet de la question ; le score seul
   n'est jamais une preuve. Les faits contradictoires déclenchent l'ambiguïté.
   Tests unitaires et Playwright réussis. Le build standard reste désactivé.
7. [x] Valider sur le build de test dans une WebView Android réelle le classement,
   la facture lexicale et l'abstention sur le corpus synthétique. Le seuil
   exploratoire de 0,30 conserve les pistes attendues (0,430 chauffage, 0,428
   adoucisseur), masque les pistes sous le seuil et n'affiche rien pour la
   requête hors sujet. Temps observés estimatifs : 10–15 s à froid, 2–3 s à
   chaud. Ces quatre requêtes ne qualifient pas le seuil au-delà du corpus testé.
   La validation Assistant sur tablette est également réussie : la piste chauffage
   est restée à vérifier, le montant de facture a été cité depuis la bonne source,
   et une question hors sujet a obtenu « Aucune source correspondante ».
   Mesure mémoire après ces essais : PSS total 2 468 413 Ko (SwapPss 2 368 760 Ko,
   RSS 114 184 Ko). Il s'agit d'un instantané de l'application complète après
   plusieurs requêtes, pas d'une mesure isolée du modèle ni d'une paire froid/chaud.
   La campagne globale reste réservée à la Phase 8.

**Sortie :** la recherche sémantique fonctionne localement sur des sources
autorisées, reste explicable et ne dégrade pas la recherche existante.

### Phase 4 — Recherche photo et intégration visuelle conditionnelle

- [ ] Phase atteinte — intégration produit en cours ; clôture après les tests
  ciblés, le build sans poids et les validations réelles Web/Android.

**Décision produit : SigLIP 2 est retenu pour une recherche locale facultative,
activée seulement après qualification matérielle et runtime.** Florence-2 et
SmolVLM-256M-Instruct restent définitivement rejetés ; aucun autre modèle ni
benchmark comparatif n'est autorisé. Les résultats visuels demeurent des indices
séparés, sans générer texte, mots-clés ou annotations, et ne modifient jamais
l'ordre des résultats exacts, métadonnées ou annotations humaines.

L'implémentation se limite aux vignettes déjà présentes dans le cache local. Elle
ne lit ni ne télécharge d'originaux cloud, n'ajoute aucune permission et ne lance
aucune tâche en arrière-plan. Un premier usage exécute une préqualification sans
modèle, puis demande une action explicite avant tout téléchargement des poids.
Qualification, encodage, vecteurs et classement restent locaux. Les appareils
pour lesquels les mesures requises sont indisponibles ou dépassent les seuils
restent Non compatibles ; la recherche existante demeure disponible.

Les seuils, mesures par plateforme, états utilisateur et critères de clôture
figurent dans [l'architecture de recherche visuelle](./docs/architecture/recherche-visuelle.md).
Ils sont des valeurs initiales configurables et ne certifient pas un modèle
particulier d'appareil.

**Mesures historiques du pilote SigLIP 2** — elles décrivent l'ancien parcours
synthétique et motivent l'activation conditionnelle ; elles ne constituent pas
les seuils définitifs de l'architecture produit ci-dessus.

**Résultats du dernier pilote SigLIP 2**

Le pilote isolé a évalué le checkpoint local
`onnx-community/siglip2-base-patch16-224-ONNX` (`dedd1e35000301332db9d8d769b3c0f9d5af72ad`),
avec 19 images synthétiques (14 positives, comprenant une variante transformée
par concept, et 5 distracteurs) et 14 formulations françaises des sept concepts.
Un vecteur image par fixture a été relu depuis IndexedDB avant classement ; les
embeddings texte n'ont pas été persistés. Aucun appel réseau externe n'a été
observé sur Web et le modèle est chargé depuis les assets locaux.

| Mesure | Web | Android WebView — Galaxy Tab A8 |
| --- | ---: | ---: |
| Modèle prêt à froid | 2,57 s | 17,83 s |
| Premier vecteur image stocké, depuis le lancement | 4,73 s | 34,93 s |
| Indexation totale des 19 images | 30,60 s | 281,60 s |
| Moyenne d'indexation chaude | 1,59 s/photo | 14,70 s/photo |
| Premier résultat froid complet (indexation + première recherche) | 35,01 s | 311,23 s |
| Encodage d'une requête texte | 1,59 s | 11,51 s |
| Classement | 0,001 s | 0,024 s |
| Recall@3 | 96,4 % | 96,4 % |
| Precision@3 | 64,3 % | 64,3 % |
| PSS max. application + renderer | Non disponible dans le navigateur | 2 242 700 kB |
| Parcours complet et répétabilité | 19/19, répétitions stables | Marqueur final émis, 19/19 et 14 requêtes |

Le test Android a émis `SIGLIP2_PILOT_COMPLETED` avec les métriques ci-dessus.
Le collecteur PSS initial n'écoutait que le tag `chromium` et a donc manqué le tag
`Capacitor/Console`, atteignant son délai de 1 200 s ; son filtre a été corrigé
sans relancer le pilote. Les 361 échantillons PSS de ce parcours restent exploitables.
Aucun OOM n'a été attribué au processus Famili-IA, mais le pic agrégé de 2,24 Go
et des signes de pression mémoire Android ne permettent pas de qualifier le profil
comme suffisamment sûr. La recherche texte à 11,51 s sur Tab A8 n'est pas réactive.

Le checkpoint ONNX combiné exige les entrées image et texte à chaque exécution.
Le pilote fournit donc une entrée neutre pour la modalité non utilisée et écarte
son embedding : les données et le classement suivent bien les deux étapes prévues,
mais l'exécution ne bénéficie pas du coût d'un encodeur réellement séparé. Cette
limite et les coûts Android motivent le garde-fou matériel et le benchmark local ;
ils ne sont plus une décision de rejet de SigLIP 2.

**Fonctionnalités déjà atteintes sans modèle de vision**

- Les photos présentes dans l'inventaire participent à la Recherche unifiée,
  avec leurs noms, dates de prise de vue/import et champs descriptifs embarqués
  XMP/IPTC lorsqu'ils sont disponibles et vérifiables.
- L'utilisateur peut associer des membres et événements, saisir un lieu et
  corriger la date de prise de vue. Ces champs sont identifiés comme saisies
  humaines et indexés séparément des métadonnées.
- Les requêtes photo existantes interprètent personne, événement, lieu, date et
  filtres d'import ; les résultats donnent accès au détail, aux annotations et à
  leur provenance. La recherche visuelle intégrée ajoute des suggestions
  distinctes uniquement quand l'appareil est qualifié.
- Les sources cloud peuvent ne donner accès qu'aux métadonnées ; la phase ne
  promet pas une couverture exhaustive. Les embeddings n'utilisent que les
  vignettes déjà présentes localement.

Ces capacités sont couvertes par les tests ciblés d'annotations, de faits photo,
d'index et d'interprétation de requêtes ; le 10 décembre 2026, 76 tests ciblés
ont réussi. Le build standard a également été vérifié sans poids ONNX, worker ou
artefact du POC vision.

**Lots d'intégration**

1. Ajouter les seuils configurables et la préqualification fail-closed, avec les
   mesures natives Android et les mesures navigateur disponibles.
2. Après action explicite, télécharger les poids dans un cache local dédié ;
   benchmarker deux fois le chargement à froid, l'encodage image/texte, la
   mémoire et la stabilité avec des entrées synthétiques.
3. Indexer incrémentalement une seule vignette déjà en cache par photo ; stocker
   le vecteur, son hash, la référence source/compte/photo et la version du modèle
   dans IndexedDB.
4. Ajouter les suggestions classées dans un panneau distinct de la Recherche ;
   préserver strictement les résultats exacts, les métadonnées et les
   annotations humaines.
5. Ajouter l'annulation, la désactivation, la requalification et la suppression
   confirmée des poids ; supprimer aussi le vecteur lorsqu'une photo est
   supprimée de Famili-IA.
6. Valider les tests ciblés, les builds Web/Android sans poids, l'absence de
   réseau avant action explicite et les parcours sur navigateurs et appareil
   Android réels.

La génération de descriptions, de mots-clés et d'annotations automatiques reste
hors périmètre. Aucun accès, permission, transfert de photo ou tâche en arrière-
plan n'est ajouté. Les appareils qui n'exposent pas de mesures mémoire fiables
restent désactivés ; iOS n'est pas déclaré validé sans projet natif et essai réel.

**Candidats vérifiés dans la stack actuelle**

La stack installée contient Transformers.js 4.3.2 et ONNX Runtime Web 1.31.1 ;
son code inclut les architectures Florence-2 et SmolVLM. Le POC Florence-2 a
été exécuté dans Chromium et dans la WebView Capacitor d'une Galaxy Tab A8 sous
Android 14. Florence-2 est rejeté pour le produit ; les mesures et raisons
consolidées figurent après les critères de sortie.

| Candidat | Compatibilité et capacité | Licence / limite | Décision |
|---|---|---|---|
| Florence-2-base-ft, ONNX Q4 | 230 M paramètres ; exécution testée sur WASM CPU dans Chromium et WebView Android. [Dépôt ONNX](https://huggingface.co/onnx-community/Florence-2-base-ft). | MIT ; les sorties observées sont principalement en anglais. [Fiche Microsoft](https://huggingface.co/microsoft/Florence-2-base-ft). | **POC exécuté, modèle rejeté** : qualité, langue et latence ne satisfont pas les critères produit. |
| SmolVLM-256M-Instruct, ONNX Q4 | 256 M paramètres ; architecture Transformers.js et poids ONNX Q4 évalués dans le même profil isolé sur WASM CPU Web et WebView Android. | Apache-2.0 ; la fiche modèle déclare l'anglais, donc le français n'est pas garanti. Révision et SHA-256 épinglés pour le POC. [Fiche et licence](https://huggingface.co/HuggingFaceTB/SmolVLM-256M-Instruct). | **POC exécuté, modèle rejeté** : qualité et performances hors critères sur Web ; aucun résultat dans le seuil froid Android. |
| SigLIP 2 base patch16 224, ONNX Q4F16 | Embeddings image et texte, sans génération ; Transformers.js 4.3.2 et ONNX Runtime Web 1.31.1 sur WASM CPU, modèle épinglé à la révision `dedd1e35000301332db9d8d769b3c0f9d5af72ad`. | Pilote final historique et base de l'intégration locale conditionnelle. | **Retenu sous activation conditionnelle** : les mesures historiques Android échouent aux seuils d'expérience ; l'appareil est donc désactivé si son propre benchmark échoue. |
| ViT-GPT2 image-captioning, ONNX | Exemple `image-to-text` Transformers.js déjà exporté en ONNX ; non évalué dans ce lot. [Dépôt ONNX](https://huggingface.co/Xenova/vit-gpt2-image-captioning). | Mentionné comme référence historique uniquement ; aucune évaluation prévue. | Non retenu ; aucune expérimentation ne sera lancée. |

Les variantes WebGPU n'ont pas été évaluées. Florence-2 et SmolVLM restent rejetés
pour la génération de texte. SigLIP 2 est l'unique approche retenue pour
l'intégration ; il n'y aura ni comparaison supplémentaire ni autre essai de
modèle. Les résultats synthétiques du pilote ne qualifient pas tous les appareils.

**Architecture historique de génération — abandonnée**

Cette architecture décrivait la génération de descriptions et de mots-clés.
Elle est conservée uniquement comme historique des POC Florence-2/SmolVLM et
ne constitue plus une feuille de route. Ne pas implémenter ses traitements ou
ses critères ; la stratégie actuelle est documentée plus haut et dans
[l'architecture de recherche visuelle](./docs/architecture/recherche-visuelle.md).

1. Construire un POC isolé `vision-test` avec le seul jeu de poids choisi et les
   mêmes vues Recherche que l'application. Le profil de test est un mécanisme de
   distribution/validation, pas un écran de démonstration ; le build standard
   n'embarque pas les poids avant validation de leur redistribution.
2. À la demande, réutiliser les adaptateurs photo des sources existantes, réduire
   l'image en mémoire à une taille plafonnée, puis traiter une photo à la fois
   avec une seule session modèle locale. Ne pas conserver les pixels/crops après
   l'opération.
3. Enregistrer une légende `caption` et des mots-clés `keyword` (libellés issus
   de la détection d'objets) comme suggestions locales liées à l'identité et au
   hash du contenu de la photo. Utiliser `photoFacts`, puis le même
   `document-index` et formulaire de Recherche ; ne pas ajouter d'embeddings
   photo ni de second moteur de recherche dans cette phase. Les champs du modèle
   restent exclus des déductions d'événements et de toute action automatique.
4. Afficher séparément « métadonnée », « saisi/confirmé par vous » et
   « proposition du modèle — à vérifier », près de chaque résultat photo.

**Cycle de vie historique non implémenté**

- Conserver pour chaque proposition : type caption/keyword, statut `suggested`,
  source `model`, identifiant/révision du modèle, tâche/prompt versionné,
  date d'analyse et hash du contenu. Ne jamais fabriquer une confiance calibrée :
  `photo-facts.js` exige actuellement `calibratedScore` pour une preuve modèle ;
  adapter le schéma pour représenter explicitement « non calibré » avant la
  persistance.
- L'utilisateur peut confirmer, corriger, rejeter ou purger les propositions.
  Une confirmation reste identifiée comme sortie modèle revue par l'utilisateur ;
  une correction crée une annotation `user` distincte et l'ancienne proposition
  est marquée rejetée/supplantée.
- Une nouvelle analyse du même hash/modèle est idempotente. Un hash ou une
  révision de modèle différente remplace les seules propositions modèle périmées,
  jamais les métadonnées ni les annotations humaines. Les suggestions rejetées
  n'apparaissent plus dans les résultats.
- La purge modèle retire les faits et champs d'index issus du modèle sans toucher
  à l'original, aux métadonnées ou aux annotations humaines. La suppression d'une
  photo suit le parcours existant et purge tous ses dérivés.

**Critères du POC initial — évaluation terminée, objectifs non atteints**

1. **POC court :** 6 images synthétiques sans personne, dans un navigateur Web et
   la WebView d'une Galaxy Tab A8. Le modèle Q4 se charge localement, retourne
   pour au moins 5/6 une description française correcte et 3–5 mots-clés utiles ;
   deux questions de recherche positives retrouvent la photo visée dans les
   trois premiers résultats et une question hors sujet n'invente pas de
   correspondance. Aucun envoi photo/annotation réseau.
2. **Intégration produit :** le formulaire Recherche retrouve les champs modèle
   et indique leur provenance ; filtres et résultats préexistants restent
   inchangés. Persistance après rechargement, confirmation/correction/rejet,
   réanalyse sur hash différent et purge séparée sont couverts par tests.
3. **Validation terrain :** tâche explicite, progression, arrêt entre deux
   photos, erreur/reprise et couverture exacte vérifiés sur Web et Android réel.
   Sur Tab A8, le POC mesure chargement à froid, durée par photo à chaud et PSS ;
   seuils proposés : premier résultat en moins de 60 s, analyse chaude en moins
   de 20 s/photo, hausse PSS maximale de 800 Mio et aucune fermeture/erreur OOM.
4. **Clôture :** les 6 images passent le parcours, au moins 5/6 descriptions et
   recherches positives satisfont les critères, les deux cas négatifs abstiennent,
   aucune annotation modèle n'est montrée comme humaine/métadonnée, la purge
   préserve originaux et annotations manuelles, et aucune permission OAuth n'a
   changé. Les conditions de redistribution des poids sont vérifiées avant toute
   diffusion du modèle.

**Sortie initiale non atteinte et remplacée :** l'intégration de descriptions et
mots-clés générés n'est pas retenue après les deux POC négatifs.

**Résultat du POC Florence-2 — rejeté**

- Web : les six images synthétiques ont été traitées et indexées temporairement
  dans Recherche ; une recherche par mot-clé généré retrouve le résultat, sa
  provenance et le hash source sont visibles. Aucun appel réseau externe n'a
  été observé.
- Qualité : aucune description n'est en français. Seuls le vélo et la plante
  sont décrits de façon globalement reconnaissable ; les légendes de la pizza,
  du piano et de la guitare sont incorrectes, et plusieurs mots-clés sont faux.
  Le seuil d'au moins 5/6 descriptions correctes et 3–5 mots-clés utiles n'est
  pas atteint.
- Latence Web : modèle chargé en 1,6 s ; premier résultat en 43,5 s ; inférence
  moyenne chaude de 44,0 s/photo (39,8–49,9 s), contre un seuil de 20 s/photo.
  La variation de heap JavaScript mesurée était nulle, mais ne couvre pas la
  mémoire WASM.
- Android : la première photo synthétique a produit la même légende après
  environ 4 min 20 s (résolution de mesure de 15 s), au-delà du seuil de 60 s ;
  le reste du corpus a été arrêté en conséquence. La mesure PSS échantillonnée
  était de 281 190 kB au repos et 414 925 kB au maximum observé (+133 735 kB) ;
  ce relevé partiel ne qualifie pas la mémoire sur le corpus complet.
- Le build standard a été vérifié sans worker Florence ni fichier `.onnx`. Le
  profil APK dédié `.visiontest` (361 665 106 octets) embarque le modèle MIT à
  la révision épinglée et reste réservé aux essais.

**Décision historique après Florence-2 :** aucun troisième modèle génératif n'a
été lancé. SmolVLM a ensuite été rejeté, puis le POC exploratoire SigLIP 2 a été
exécuté ; son pilote final est maintenant clôturé dans la décision de Phase 4
ci-dessus. Aucun autre modèle ne sera évalué.

**Résultat du POC SmolVLM-256M-Instruct — rejeté**

- Web : le test des six mêmes images synthétiques a expiré après 590 s avec
  seulement 4/6 résultats. Le premier résultat est arrivé en 149,4 s ; les deux
  intervalles chauds observables étaient de 139,2 s et 159,5 s, bien au-delà des
  seuils de 60 s à froid et 20 s/photo à chaud.
- Qualité : aucune des quatre sorties partielles n'était une description
  française suffisamment correcte ; exemples observés : « The answer is 3 »,
  pizza décrite comme une tarte aux pommes et guitare rapprochée d'un tabla/luth.
  Aucune ligne de mots-clés conforme à la consigne n'a été produite. Le test
  expirant avant ses assertions finales, l'absence de requêtes externes sur Web
  n'est pas déclarée validée.
- Android : sur Galaxy Tab A8 Android 14, le modèle était prêt vers 9 s, mais
  aucun premier résultat n'est arrivé dans le seuil de 60 s ; essai arrêté à
  65 s. Aucun accès réseau externe n'a été observé. PSS de départ échantillonné :
  271 785 kB ; maximum échantillonné : 434 195 kB (+162 410 kB) ; après arrêt :
  183 789 kB. Ces échantillons ne constituent pas un profil mémoire complet.

**Résultat du POC exploratoire initial SigLIP 2 par embeddings — historique**

- Corpus : 12 illustrations synthétiques (7 concepts attendus et 5 négatifs ou
  ambigus) ; 7 requêtes françaises ; modèle unique `onnx-community/siglip2-base-patch16-224-ONNX`,
  révision épinglée ci-dessus. Aucun vecteur n'est persisté.
- Web : modèle prêt en 2,64 s ; premier résultat en 6,61 s depuis le lancement ;
  moyenne chaude de 3,47 s/image sur 35 résultats mesurés après le premier.
  Les 36 traitements des trois passes ont réussi, sans erreur ni requête externe
  observée ; le PSS n'est pas disponible dans ce navigateur.
- Classement Web : 6/7 concepts attendus au rang 1 et 7/7 dans le top 3.
  « Anniversaire » arrive au rang 2, derrière « gâteau » ; pour « chien », le
  cheval négatif est presque à égalité (similarités cosinus 0,10144 contre
  0,10183). Aucun négatif ne dépasse le seuil exploratoire sigmoid 0,5, mais
  aucun des 7 positifs ne le dépasse non plus : ce seuil abstentionniste ne
  confirme donc aucune correspondance positive certaine.
- Android : sur Galaxy Tab A8 SM-X200 Android 14, le parcours isolé a affiché
  25/36 images calculées (passe 3/3) au point de contrôle, puis le suivi a expiré
  après 1 200 s sans bilan final ni marqueur de complétion. Les temps froid/chaud
  et la stabilité Android ne sont donc pas qualifiés. Un échantillonnage diagnostic
  borné à 180 s (51 échantillons, processus applicatif et renderer WebView associé)
  a observé un PSS agrégé maximal de 2 250 365 kB à 19,1 s ; après le pic initial,
  les relevés sont restés autour de 1,73 à 1,81 million de kB jusqu'à 180 s. Ce
  maximum partiel n'est pas le pic d'un parcours complet ; le renderer a aussi
  rapporté plus de 1,2 million de kB de swap PSS lors d'un relevé ponctuel.
  Aucune erreur OOM directe n'a été identifiée dans les journaux du dernier essai,
  mais la pression mémoire observée et l'absence de fin de parcours ne permettent
  pas de valider le critère de stabilité ou d'absence d'erreur mémoire.
- Ce POC initial ne correspondait pas à l'architecture produit à deux étapes :
  il recalculait les embeddings texte pour chaque image, ne persistait pas les
  vecteurs et son suivi Android était incomplet. Son statut exploratoire a été
  remplacé par le pilote final documenté dans la décision de Phase 4 ci-dessus.

**Critères de clôture de la Phase 4**

1. Les tests ciblés couvrent la qualification, chaque palier, les mesures
   manquantes, l'échec, l'annulation, la désactivation et la suppression du
   modèle.
2. Des tests confirment l'indexation incrémentale des seules vignettes locales,
   l'invalidation par hash/version et la suppression d'un vecteur avec sa photo.
3. La recherche visuelle apparaît dans son panneau distinct ; les résultats
   exacts, leurs filtres, les métadonnées et les annotations humaines ne sont
   jamais dégradés ou écrasés.
4. Les builds standard Web et Android réussissent sans poids SigLIP embarqués ;
   aucune requête réseau ne part avant le téléchargement explicitement demandé,
   et les opérations après cache s'exécutent localement.
5. Le parcours complet est validé sur Web et sur Android WebView réel. iOS ne
   peut pas être annoncé comme validé sans projet natif et essai réel ; des
   mesures manquantes doivent y maintenir l'état Non compatible.

**État : critères non encore clôturés.** L'intégration et les tests ciblés sont
en cours. Les 25 tests unitaires ciblés et les deux tests Playwright visuels
passent ; ils vérifient notamment l'absence de requête Hugging Face avant action
explicite, le panneau séparé, la réutilisation/invalidation par hash et la
suppression du vecteur associé. `npm run android:debug` réussit et le build
standard `dist` ne contient aucun poids ONNX, safetensors ou `.bin`. Ces tests
n'exécutent pas l'inférence avec le modèle réel et ne valident pas les requêtes
après cache. Le parcours réel Web et le parcours complet sur Android WebView,
y compris les mesures mémoire natives, restent à valider ; la compilation du
plugin Android n'est pas une validation sur appareil. Les mesures historiques
du pilote et les tests de l'ancienne recherche photo ne remplacent pas ces
preuves. La campagne globale pré-lancement reste réservée à la fin du plan.

**Séquencement confirmé le 13 décembre 2026 :** la Phase 4 est déjà atteinte et
en cours ; aucun lot préalable ne bloque son entrée. D-03 et D-04A sont clôturés.
D-04 reste ouvert uniquement pour C-03 à C-06 ; ces lots ne sont pas des
dépendances de la Phase 4 et ne doivent pas retarder sa poursuite.
Les prochains blocages de clôture de la Phase 4 sont :

1. compléter les preuves ciblées des critères 1 à 3 : états/paliers et erreurs,
   annulation/désactivation/suppression, indexation incrémentale des seules
   vignettes locales, invalidation hash/version, suppression liée à la photo et
   absence de dégradation des résultats existants ;
2. vérifier le parcours produit complet sur Web et Android WebView réel après
   téléchargement explicitement demandé, y compris les opérations après cache
   et l'absence de requêtes externes pendant le traitement local ;
3. consigner sur Android réel les mesures natives et la stabilité du parcours.

Les 25 tests unitaires ciblés, les deux tests Playwright visuels et les builds
standards sans poids sont déjà réussis, mais ne suffisent pas à eux seuls à
clôturer ces critères. iOS demeure reporté à la Phase 6.

### Phase 5 — Achever les fonctions du foyer et des rappels

- [ ] Phase atteinte

**Priorité : P2 — terminer le périmètre local déjà décidé.**

- Finaliser les parcours d'affectation, filtre, report, correction et retrait des
  rappels associés aux profils locaux.
- Terminer le partage ponctuel approuvé : vérifier le fichier `.ics` et le résumé
  sur un téléphone réel, puis leur import dans les agendas retenus. Montrer
  clairement qu'un envoi ponctuel n'est ni synchronisé ni révocable.
- Préserver l'accès aux sources et les preuves des échéances ; ne pas présenter
  un profil familial local comme un compte ou un contrôle d'accès.
- Garder la synchronisation entre appareils, les invitations et les notifications
  push hors périmètre tant qu'une mission distincte ne les autorise pas.

**Sortie :** gestion locale cohérente et parcours d'export ponctuel utilisable sur
les plateformes incluses dans le lancement.

**Validation terrain partielle :** parcours local Android et imports Google Agenda
Web / Outlook Web essayés sur tablette ; Google Agenda Android, les détails de
l'import Outlook et l'essai sur téléphone réel restent à vérifier. Observations et
limites : [alertes et partage](docs/architecture/alertes-partage.md#9-validation-terrain-partielle--tablette-android-et-web).

### Phase 6 — Compléter les parcours et capacités mobiles retenus

- [ ] Phase atteinte

**Priorité : P3 — développement plateforme, avant la campagne finale.**

- Valider et corriger les parcours natifs Android des fonctionnalités retenues,
  notamment import, OCR, Assistant, partage, données et navigation.
- Créer et configurer la cible iOS Capacitor, implémenter ses adaptations
  nécessaires et produire un build installable ; iOS fait partie du lancement.
- Terminer l'intégration des gestes de navigation sur les appareils annoncés et
  conserver une navigation par commandes accessible.

**Sortie :** aucune capacité mobile n'est annoncée pour une plateforme sans build et
parcours correspondants.

### Phase 7 — Backlog d'implémentation commercialisable

- [ ] Phase atteinte

Web et Android sont prioritaires. Le traitement des photos, souvenirs et requêtes
familiales reste local ; aucune photo, donnée biométrique, preuve ou requête n'est
envoyée à un fournisseur IA. Aucun contenu n'est traité pour le compte de l'éditeur.
Export et suppression restent accessibles, y compris après expiration d'un
abonnement. Toute action qui modifie les données exige une validation humaine.
Les prérequis E.4, E.5 et E.6 restent pilotés indépendamment et ne sont pas rouverts
par ce backlog. **Décision de pilotage FACE-033 (12 décembre 2026) :** ils ne
bloquent plus l'intégration logicielle, le raccordement au produit ni les parcours
finaux de la Phase 7 ; ils restent des gates pour toute activation ou revendication
(qualification, FAR, données réelles). Indicateurs et garde-fous sont conservés ;
FACE-007 (distribution des poids), FACE-009/018 (mineurs), FACE-012 (pas de
persistance Web) et FACE-026 restent applicables.

#### Arbitrages ouverts — recommandation pour poursuivre sans bloquer les autres lots

- **Écriture d'une association faciale :** la règle de cette mission (validation
  humaine avant toute écriture) entre en conflit avec FACE-015 (association
  automatique après qualification). Recommandation : traiter l'association comme
  une écriture, montrer une suggestion et exiger sa confirmation explicite avant
  persistance ; garder l'écriture automatique désactivée jusqu'à arbitrage. Cela
  ne modifie ni ne rouvre E.4/E.5/E.6.
- **Offre et prix :** recommandation de départ : gratuit pour fonctions
  documentaires, profils locaux, annotations manuelles et recherche explicite ;
  Premium pour l'Assistant enrichi et l'exploration en langage naturel de la
  mémoire. Les prix mensuel/annuel et les limites Premium sont à fixer avant
  publication du catalogue ; les services et écrans peuvent avancer avec un
  catalogue configurable.
- **Droits Web/Android :** recommandation pour la première version : achats et
  restaurations propres à chaque plateforme, sans entitlement partagé ni compte
  Famili-IA. Android utilise Google Play Billing. Pour le Web, retenir un paiement
  hébergé et un service d'entitlement ne traitant que des métadonnées de facturation,
  jamais le contenu local. Un compte ou transfert de droit entre plateformes
  nécessiterait une décision distincte ; les adaptateurs peuvent être développés
  sans l'activer.

#### Format d'estimation

Efforts en jours-personne (j.p.), développement et tests ciblés compris, hors
délais de validation des boutiques : S = 1–2, M = 3–5, L = 6–10. Les nouveaux
fichiers cités sont à créer ; les fichiers existants sont à faire évoluer.
Chaque tâche porte une case de suivi : `[ ]` signifie à faire et `[x]` validée
selon son critère d'acceptation et les preuves notées dans la tâche. La case de
phase reste décochée tant que tous les lots ne sont pas clôturés.

## Lot A — Assistant enrichi

### A-01 — Créer le service et l'orchestration unique
- [x] Validée — 12 décembre 2026

- **Objectif :** centraliser une requête Assistant sans dupliquer les moteurs de
  Recherche ou de mémoire.
- **Description :** créer `assistant-service.js` avec une entrée unique
  `ask()`/`cancel()`, un état de requête versionné et des adaptateurs injectés pour
  l'index documentaire, la mémoire familiale et le modèle local. Une requête ne
  change ni les filtres ni les résultats des autres vues.
- **Fichiers impactés :** `assistant-service.js` (nouveau), `assistant-context.js`,
  `app.js`, `tests/assistant-service.test.js` (nouveau).
- **Dépendances :** aucune ; fondation du Lot A.
- **Effort estimé :** M (3–5 j.p.).
- **Critère d'acceptation :** tests démontrent un seul chemin d'orchestration pour
  les requêtes documentaires, les requêtes mémoire, l'annulation, l'état obsolète
  et l'erreur technique.
- **Statut (12 décembre 2026) : livré.** `createAssistantService()` expose
  `ask()`, `cancel()`, `abortIfStale()` ; adaptateurs injectés pour l'index, les
  exemples, la recherche sémantique, la mémoire (`memory.answer()`, non branché
  avant D-01) et Qwen. `app.js` ne conserve que le pilotage de l'interface. Tests :
  `tests/assistant-service.test.js` et E2E Assistant/sémantique ciblés.

### A-02 — Normaliser preuves, citations et inconnues
- [x] Validée — 12 décembre 2026

- **Objectif :** garantir que chaque réponse factuelle correspond à une preuve
  locale consultable.
- **Description :** définir les statuts `answered`, `clarification`, `no-evidence`,
  `conflict`, `stale` et `error`; associer à chaque preuve un identifiant,
  provenance, révision et lien de source. Les photos fournissent seulement des
  annotations et faits explicitement enregistrés, jamais une description visuelle
  inventée par le LLM.
- **Fichiers impactés :** `assistant-service.js`, `assistant-context.js`,
  `assistant-local-qwen.js`, `tests/assistant-local-qwen.test.js`,
  `tests/assistant-service.test.js`.
- **Dépendances :** A-01.
- **Effort estimé :** M (3–5 j.p.).
- **Critère d'acceptation :** citation absente, non littérale, révision périmée,
  source ambiguë ou fait non établi donne un état explicite sans réponse factuelle.
- **Statut (12 décembre 2026) : livré.** `assistant-evidence.js` normalise chaque
  réponse en `response.assistant` : statut (`answered`, `clarification`,
  `no-evidence`, `conflict`, `stale`, `error`), preuves (id, texte, provenance,
  révision, lien de source) et citations. `answered` exige des preuves complètes ;
  une citation non littérale ou hors preuves fait refuser la réponse Qwen et garde
  la réponse locale. Les réponses mémoire doivent fournir leurs preuves. Tests :
  `tests/assistant-service.test.js` ; E2E Assistant ciblés. L'affichage dédié des
  statuts dans l'interface relève de A-05.

### A-03 — Ajouter les comparaisons multi-documents
- [x] Validée — 12 décembre 2026

- **Objectif :** comparer plusieurs pièces personnelles sans masquer leurs
  contradictions.
- **Description :** sélectionner les passages vérifiés de chaque document,
  présenter les valeurs concordantes et divergentes côte à côte, et demander une
  précision si les pièces ou le champ comparé sont ambigus. Ne pas inférer une
  priorité ou une conclusion non écrite.
- **Fichiers impactés :** `assistant-service.js`, `assistant-context.js`,
  `assistant-local-qwen.js`, `tests/assistant-service.test.js`,
  `tests/assistant-response-evaluation.test.js`.
- **Dépendances :** A-01, A-02.
- **Effort estimé :** M (3–5 j.p.).
- **Critère d'acceptation :** une comparaison à deux sources cite chacune des
  affirmations et rend visibles les conflits ; aucune source manquante n'est
  remplacée par une supposition.
- **Statut (12 décembre 2026) : livré.** `buildAssistantComparison()`
  (`assistant-evidence.js`) produit `response.assistant.comparison` : une ligne par
  document (valeur vérifiée liée à sa preuve, ou `null`), verdict `concordant`,
  `divergent` ou `incomplete`, sources manquantes listées. Une divergence donne le
  statut `conflict` sans valeur retenue ; l'Assistant l'affiche en liste côte à
  côte. Aucune génération Qwen n'est lancée sur des sources en conflit. Tests :
  `tests/assistant-service.test.js` ; E2E Assistant ciblés.

### A-04 — Garantir le repli déterministe
- [x] Validée — 12 décembre 2026

- **Objectif :** maintenir une réponse utile et honnête quand le modèle local est
  absent, incompatible, annulé ou invalide.
- **Description :** réutiliser les règles déterministes et résultats locaux ;
  distinguer l'absence de modèle, l'erreur et l'absence de preuve. Le repli ne
  prétend jamais être une synthèse générative réussie.
- **Fichiers impactés :** `assistant-service.js`, `assistant-local-qwen.js`,
  `search-utils.js`, `app.js`, `tests/assistant-service.test.js`.
- **Dépendances :** A-01, A-02.
- **Effort estimé :** S (1–2 j.p.).
- **Critère d'acceptation :** tests couvrent modèle absent, délai, annulation,
  sortie invalide, aucun extrait admissible et réponse déterministe explicite.
- **Statut (12 décembre 2026) : livré.** `response.assistant.fallback` porte la
  raison du repli : `model-absent`, `model-blocked`, `timeout`, `invalid-output`,
  `model-error`, `question-too-long`, `no-admissible-evidence` (`null` si Qwen a
  répondu) ; `LocalQwenError` expose un `code`. L'annulation garde l'issue
  `cancelled`. L'Assistant précise « sans synthèse générée ». Tests :
  `tests/assistant-service.test.js` ; E2E Assistant ciblés.

### A-05 — Terminer l'interface Assistant
- [x] Validée — 12 décembre 2026

- **Objectif :** livrer le parcours de question, réponse, preuve, inconnue et
  action proposée sur Web et Android.
- **Description :** relier la vue existante au service unique ; afficher les
  preuves ouvrables, l'origine des réponses, les conflits, l'état dégradé et les
  propositions d'action. Toute écriture reste en brouillon jusqu'à confirmation
  humaine.
- **Fichiers impactés :** `index.html`, `app.js`, `styles.css`,
  `tests/e2e/assistant-phase7.spec.js` (nouveau).
- **Dépendances :** A-01 à A-04.
- **Effort estimé :** M (4–6 j.p.).
- **Critère d'acceptation :** parcours E2E Web et Android vérifie question,
  citation ouvrable, abstention, conflit, erreur du modèle, annulation et refus
  d'action sans confirmation.
- **Statut (12 décembre 2026) : livré.** Chaque réponse affiche son statut
  normalisé et son origine (règles locales, Qwen3 local ou mémoire familiale),
  la comparaison côte à côte, la note de repli, la citation avec « Voir la copie »
  et l'action d'échéance soumise à confirmation. Preuve :
  `tests/e2e/assistant-phase7.spec.js` — 6 scénarios Web et 4 scénarios en
  émulation mobile Android (UA Android, viewport 390 px, sans Qwen). Limite : pas
  d'essai sur appareil Android réel ; l'annulation et l'erreur du modèle ne sont
  exercées qu'en Web, Qwen n'étant pas disponible sur mobile.

**Clôture du Lot A :** A-01 à A-05 passent leurs tests ciblés ; toutes les réponses
factuelles sont traçables ; le modèle n'écrit jamais dans les données.

## Lot B — Mémoire familiale intelligente

### B-01 — Définir les contrats et la persistance locale des groupes
- [x] Validée — 12 décembre 2026

- **Objectif :** fournir aux parcours une identité stable pour les personnes et
  groupes de mémoire.
- **Description :** conserver les IDs des profils familiaux existants pour les
  personnes ; ajouter un magasin IndexedDB de groupes nommés contenant seulement
  un ID, un libellé et des IDs de membres. Les groupes restent locaux, exportables
  selon le mécanisme de données existant, sans comptes ni partage.
- **Fichiers impactés :** `db.js`, `state.js`, `family-memory-groups.js` (nouveau),
  `tests/family-memory-groups.test.js` (nouveau), `tests/db.test.js` (nouveau).
- **Dépendances :** aucune ; fondation du Lot B.
- **Effort estimé :** S (1–2 j.p.).
- **Critère d'acceptation :** migration IndexedDB conserve les données existantes ;
  groupes et liens de membres survivent au redémarrage et rejettent les IDs absents.
- **Statut (12 décembre 2026) : livré.** `family-memory-groups.js` définit le
  contrat (`id`, `libellé`, `memberIds`, aucun autre champ) ; `db.js` passe en
  version 6 avec le magasin `family_memory_groups` (inclus dans la purge) ;
  `state.js` expose `getMemoryGroups`, `addMemoryGroup`, `updateMemoryGroup`,
  `deleteMemoryGroup`, répare au chargement les membres disparus et retire un
  membre supprimé des groupes. Les groupes figurent dans l'export existant
  (`getFullState`). Preuve : `tests/family-memory-groups.test.js` (4 cas) et
  `tests/e2e/family-memory-groups-storage.spec.js` (migration réelle v5 → v6 dans
  Chromium, redémarrage, rejet d'un ID absent). Écart : `tests/db.test.js` n'a pas
  été créé, la migration étant vérifiée sur un vrai IndexedDB plutôt qu'avec un
  faux en Node. Limites : pas d'interface (B-03) ; Chromium uniquement, pas
  d'essai Android.

### B-02 — Livrer le cycle de vie des personnes et la fusion
- [x] Validée — 12 décembre 2026

- **Objectif :** gérer création, correction, fusion et suppression sans perdre les
  associations liées.
- **Description :** réutiliser les profils de Famille. Ajouter une fusion confirmée
  avec profil cible, aperçu des champs conflictuels, remappage des annotations
  photo et responsables de rappels dans une mutation cohérente. Ne pas fusionner
  les autorisations faciales ni transférer de gabarit ; exiger une nouvelle
  autorisation du profil cible. Préserver la suppression actuelle et son nettoyage.
- **Fichiers impactés :** `state.js`, `db.js`, `app.js`, `index.html`, `styles.css`,
  `tests/family-member-state.test.js` (nouveau), `tests/e2e/family.spec.js` (nouveau).
- **Dépendances :** B-01.
- **Effort estimé :** L (6–10 j.p.).
- **Critère d'acceptation :** fusion confirmée remappe chaque référence prévue une
  seule fois ; annulation ne modifie rien ; conflit non résolu bloque la fusion ;
  suppression préserve les photos et preuves originales et purge seulement les
  dérivés appartenant au profil supprimé.
- **Statut (12 décembre 2026) : livré.** `family-member-merge.js` (fonctions pures)
  et `mergeFamilyMembers` dans `state.js` ; bouton « Fusionner » dans la gestion
  des membres (`app.js`), avec choix du profil cible, valeur à conserver pour
  chaque conflit (nom, date de naissance), nombre de photos et rappels
  concernés, puis confirmation. Remappe annotations photo (dédupliquées, faits et
  index recalculés), responsables de rappels et groupes ; la source est supprimée
  en dernière écriture, donc une panne laisse la fusion relançable. L'autorisation
  faciale active du profil cible est retirée (nouvelle autorisation exigée),
  aucune autorisation ni gabarit n'est transféré, et les dérivés de la source
  sont purgés par le mécanisme existant de suppression. Création, correction et
  suppression sont inchangées. Preuve : `tests/family-member-merge.test.js` et
  `tests/e2e/family.spec.js`, plus les specs existantes de suppression et de
  révocation faciale. Écart : `tests/family-member-state.test.js` n'a pas été créé
  (l'état n'est testable que dans le navigateur). Limites : les gabarits du profil
  cible, devenu non autorisé, sont purgés par le `cleanup()` existant du
  coordinateur et non par la fusion ; le profil de l'utilisateur ne peut pas être
  la source ; pas d'essai Android.

### B-03 — Créer et gérer les groupes familiaux
- [x] Validée — 12 décembre 2026

- **Objectif :** permettre de rechercher un ensemble de personnes récurrent.
- **Description :** ajouter créer, renommer, modifier les membres et supprimer un
  groupe local ; la suppression du groupe ne supprime ni personnes ni photos.
- **Fichiers impactés :** `family-memory-groups.js`, `state.js`, `app.js`,
  `index.html`, `styles.css`, `tests/family-memory-groups.test.js`,
  `tests/e2e/family-memory-groups.spec.js` (nouveau).
- **Dépendances :** B-01, B-02.
- **Effort estimé :** M (3–5 j.p.).
- **Critère d'acceptation :** groupe modifiable et supprimable depuis Famille ;
  suppression de membre nettoie les références au groupe sans effacer les autres
  membres.
- **Statut (12 décembre 2026) : livré.** Panneau « Groupes » dans Famille
  (`index.html`, `app.js`) : création, renommage, choix des membres et
  suppression confirmée, via les fonctions de `state.js` de B-01 ; la suppression
  d'un membre retire sa référence des groupes (B-01/B-02). Preuve : second
  scénario de `tests/e2e/family.spec.js`. Écarts : pas de fichier
  `tests/e2e/family-memory-groups.spec.js` (scénario placé dans `family.spec.js`) ;
  `styles.css` inchangé (styles existants réutilisés). Limites : pas d'essai
  Android réel ; pas de vérification visuelle sur mobile.

### B-04 — Sélectionner les photos locales à indexer
- [x] Validée — 12 décembre 2026 (périmètre : photos de la session active, FACE-032)

- **Objectif :** relier l'indexation au corpus que l'utilisateur a effectivement
  importé et dont les octets sont présents localement.
- **Description :** remplacer le sélecteur autonome du build expérimental par une
  sélection dans l'inventaire local. Exclure explicitement les entrées en
  métadonnées seules ou sans octets photo accessibles ; n'élargir aucun scope
  fournisseur et ne lire aucune photo avant l'accord de tâche. Décision FACE-032 :
  les octets viennent d'une abstraction `AssetProvider` (session `File`, futurs
  OneDrive, Google Drive, stockage Android) ; aucun octet n'est persisté.
- **Fichiers impactés :** `family-memory-indexing.js` (nouveau),
  `face-experimental-integration.js`, `face-experimental-view.js`,
  `background-sync.js`, `app.js`, `docs/architecture/face-decision-register.md`,
  `tests/family-memory-indexing.test.js` (nouveau). `face-photo-source.js`,
  `face-indexing-controller.js`, `index.html` et `tests/face-indexing-controller.test.js`
  inchangés : ils consommaient déjà des descripteurs `{ id, size, type, read() }`.
- **Dépendances :** B-02 ; l'« adaptateur local » est le fournisseur de session
  introduit ici (aucun adaptateur persistant n'existait).
- **Effort estimé :** M (4–6 j.p.).
- **Critère d'acceptation :** l'utilisateur sélectionne uniquement les copies
  locales disponibles ; les photos sans octets sont signalées non indexables ;
  aucun contenu n'est lu avant le consentement propre à la tâche.
- **Statut (12 décembre 2026) : livré.** L'import local enregistre la référence du
  `File` en mémoire (`onSourceFile` de `background-sync.js`) ; le build de test
  liste les photos de l'inventaire en indexables ou non indexables avec motif
  (source non locale, copie indisponible, format, taille) sans lire d'octet, puis
  construit les descripteurs du contrôleur existant. Les références sont libérées
  à la purge des données et élaguées quand la photo quitte l'inventaire. Preuve :
  `tests/family-memory-indexing.test.js` (4 tests, dont lecture du fournisseur
  seulement après accord), 43 tests Node ciblés, builds standard et `face-test`,
  5 specs Playwright ciblées (import, interruption, parcours facial synthétique).
  Limites : après un redémarrage, les photos sont « non indexables : réimportez » ;
  aucun adaptateur cloud ou Android persistant ; le parcours Playwright du nouvel
  écran de sélection n'existe pas (build `face-test` Android uniquement) ; aucune
  donnée réelle, E.4 toujours ouverte.
- **Backlog issu de FACE-032 (non planifié, décision requise) :** adaptateurs
  `AssetProvider` pour OneDrive, Google Drive et le stockage Android ; chacun
  exige sa décision (droits, scopes, information utilisateur, tests réseau) avant
  tout code.

### B-05 — Intégrer progression, annulation et consentements
- [ ] À faire

- **Objectif :** rendre l'indexation compréhensible et contrôlable dans
  l'application standard.
- **Description :** afficher périmètre, étapes réellement exécutées, compteurs,
  erreurs par photo, annulation et fin. Réutiliser worker, décodeur borné et
  coffre Android existants ; garder l'accord par tâche distinct de l'autorisation
  individuelle et connecter la révocation au nettoyage sérialisé.
- **Fichiers impactés :** `family-memory-indexing.js`,
  `face-experimental-integration.js`, `face-indexing-controller.js`,
  `face-consent.js`, `face-revocation.js`, `face-purge.js`, `app.js`,
  `index.html`, `styles.css`, `tests/face-revocation.test.js`,
  `tests/e2e/face-indexing-app.spec.js`.
- **Dépendances :** B-04.
- **Effort estimé :** L (6–10 j.p.).
- **Critère d'acceptation :** progression dérivée du worker, annulation empêche
  toute nouvelle photo, erreurs visibles, révocation invalide le profil puis
  purge ses dérivés ; aucune annotation manuelle n'est effacée par la purge.
- **Statut (12 décembre 2026) : livré partiellement, non validé.** Première
  livraison limitée au profil `face-test` ; réalignée ensuite sur FACE-033 (voir
  « Relecture » ci-dessous).
  Le contrôleur émet maintenant les étapes réellement atteintes ; la session
  expose états, étapes, compteurs et photos ignorées avec code (sans nom, contenu
  ni score), `cancelSuggestions()`, `withdrawProfile()` et `onMemberDeleted()`
  branchés sur `createFaceRevocation`/`createFacePurge` et le registre de tâches
  (invalidation, annulation avec attente, purge coffre et suggestions de session).
  La vue affiche le suivi, l'annulation et le retrait ; la suppression d'un membre
  de Famille déclenche la purge. L'accord par tâche reste distinct de
  l'autorisation individuelle. Preuve : 5 nouveaux tests dans
  `tests/face-experimental-integration.test.js` (progression, erreurs, annulation,
  retrait y compris pendant une tâche, suppression de membre) ; 61 tests Node
  ciblés, build `face-test`, specs `face-indexing-app` et `face-revocation`.
  Écarts : `family-memory-indexing.js`, `index.html`, `styles.css`,
  `face-consent.js` et `face-purge.js` inchangés ; `tests/face-revocation.test.js`
  non modifié. Restent à faire avant validation : test navigateur de la vue
  (suivi, annulation, retrait) ; test que la purge ne touche pas les annotations
  manuelles dans ce parcours (la session n'y a aucun accès, vérifié seulement par
  conception) ; essai sur appareil ; décision sur l'activation hors `face-test`.
- **Relecture B-05 à la lumière de FACE-033 (12 décembre 2026).**
  *Réellement terminé :* progression issue du contrôleur, erreurs par photo sans
  contenu, annulation, retrait/suppression → invalidation, attente des tâches et
  purge ; accord par tâche distinct de l'autorisation individuelle (tests Node).
  *Limité uniquement par les anciennes contraintes (levé) :* parcours réservé au
  build `face-test` et à ses fixtures ; autorisation de profil perdue à chaque
  session ; profils figés au montage ; libellés « build de test / E.4 ouverte ».
  *Ajusté :* indicateur de build `VITE_FACE_MEMORY=1` (défaut désactivé, `face-test`
  inchangé) qui raccorde le parcours à l'application standard — le build sans
  indicateur ne contient ni l'interface ni aucun `.onnx`, vérifié ; autorisation
  persistée comme métadonnées seules via `setFaceAuthorization` (octroi, retrait,
  purge) ; `syncMembers` réaligne les profils sur Famille ; URL des modèles
  configurable (`VITE_FACE_MODEL_BASE_URL`, défaut `/models/face`) avec erreur
  explicite si les poids ne sont pas installés ; libellés sans mention du build de
  test, sans revendication de qualification.
  *Garde-fous conservés (non liés à E.4/E.5/E.6) :* FACE-007 (aucun poids dans le
  build standard, distribution à décider), FACE-009/018 (mineurs, confirmation du
  titulaire à chaque session), FACE-012 (coffre Android seulement, pas de
  persistance Web), accord par tâche, données synthétiques tant qu'aucune
  autorisation de données réelles n'existe.
  *Reste avant validation :* test navigateur de la vue ; essai sur appareil ;
  décision de distribution des poids ; arbitrage Web (coffre désactivé : le
  parcours y échoue explicitement à l'enrôlement).

### B-06 — Relier les rapprochements aux personnes avec confirmation
- [ ] Partiellement livré — non validé

- **Objectif :** transformer les candidats en associations locales consultables,
  sans confondre suggestion et donnée confirmée.
- **Description :** créer/adopter un port de stockage face-match distinct des
  annotations manuelles ; présenter personne candidate, origine et photo ; garder
  le rejet d'une association afin qu'une réindexation ne la réintroduise pas.
  Suivre la règle actuelle de confirmation humaine avant persistance. La
  divergence avec FACE-015 est signalée ci-dessus : garder l'écriture
  automatique désactivée jusqu'à arbitrage explicite.
- **Fichiers impactés :** `face-match-review.js`, `face-match-review-view.js`,
  `face-vault.js`, `face-vault-android.js`, `family-memory-indexing.js`,
  `tests/face-match-review.test.js`, `tests/face-revocation.test.js`.
- **Dépendances :** B-05 ; l'arbitrage FACE-015 n'est plus bloquant (FACE-033) :
  l'écriture automatique reste désactivée par son garde-fou.
- **Effort estimé :** M (4–6 j.p.).
- **Critère d'acceptation :** candidat non confirmé absent des résultats ; après
  confirmation, association `face-match` visible avec provenance ; correction ou
  retrait est persistant et ne modifie pas les annotations manuelles. Aucun
  gabarit, score ou photo n'est exporté ou envoyé.
- **Statut (12 décembre 2026) : livré partiellement, non validé.** Les
  associations confirmées restent dans le coffre, séparées des annotations
  manuelles (FACE-025/027). Ajouts : `face-vault-schema.js` accepte un état
  optionnel `rejected` (les enregistrements actifs gardent exactement leur format) ;
  la session expose `listAssociations`, `removeAssociation` et
  `correctAssociation` (rejet seul, ou remplacement par une personne autorisée) ;
  un rejet persisté n'est plus reproposé à la réindexation du même visage ; la vue
  affiche photo, visage, personne et origine, avec Corriger, Rejeter et Supprimer,
  sans score ni gabarit ; le rejet part avec la purge du profil. Preuve : 1 test de
  session et 1 test de coffre nouveaux ; 79 tests Node ciblés ; builds standard
  (interface absente), indicateur et `face-test`. Écarts : `face-match-review.js`
  et `face-match-review-view.js` (prototype à stockage volatil) ne sont pas
  branchés — la session s'appuie sur le coffre ; `family-memory-indexing.js` et
  `tests/face-revocation.test.js` inchangés. Décision FACE-015 : l'écriture
  automatique reste derrière `FACE_AUTOMATIC_ASSOCIATIONS_QUALIFIED = false`
  (garde-fou conservé, FACE-033) ; le mode manuel est le comportement livré, et
  le rejet persistant est prêt pour le mode automatique. Restent : test navigateur
  de la vue (le coffre Android est requis), « candidat non confirmé absent des
  résultats » à vérifier dans le service de recherche (B-07), essai sur appareil.

### B-07 — Construire le service de recherche de mémoire
- [x] Validée — 12 décembre 2026 (périmètre : service ; raccordement des appelants en B-08/B-09)

- **Objectif :** exposer une recherche unifiée et réutilisable par Recherche et
  l'Assistant. Capacité visée : retrouver des souvenirs familiaux à partir d'une
  personne, d'un groupe, d'une période ou d'un critère. Les associations faciales
  ne sont qu'un enrichissement facultatif ; le service ne dépend ni d'un modèle IA,
  ni de E.4/E.5/E.6, ni des associations automatiques. Architecture :
  `docs/architecture/memoire-familiale.md`.
- **Description :** créer `family-memory-service.js` avec adaptateurs en lecture
  pour annotations, profils, groupes et associations face-match autorisées.
  Distinguer provenance manuelle, métadonnée et face-match ; ne pas recopier les
  gabarits ou fusionner les magasins. Inclure la couverture réellement indexée.
- **Fichiers impactés :** `family-memory-service.js` (nouveau),
  `moments-life-search.js`, `photo-annotations.js`, `face-match-review.js`,
  `state.js`, `tests/family-memory-service.test.js` (nouveau).
- **Dépendances :** B-01, B-02, B-06.
- **Effort estimé :** M (4–6 j.p.).
- **Critère d'acceptation :** mêmes filtres et résultats quel que soit l'appelant ;
  provenance exacte conservée ; profil révoqué/supprimé absent ; aucun résultat
  biométrique sans activation autorisée.
- **Statut (12 décembre 2026) : livré.** `family-memory-service.js` : ports en
  lecture seule (photos, profils, groupes ; associations faciales, catalogues
  d'événements et de lieux facultatifs) ; requête structurée (personnes avec
  « toutes » ou « l'une d'elles », groupe, événement, lieu saisi, période de prise de
  vue ou d'import, limite) ; `searchText` s'appuie sur l'interpréteur existant. Chaque
  résultat porte critères, provenance (`manual`, `metadata`, `face-match`) et
  confiance ; couverture et limites sont annoncées ; requêtes sans critère ou avec
  personne/groupe inconnu refusées. Associations faciales : seulement si le port
  existe et répond, profil existant à autorisation active ; sinon recherche exacte
  sur les annotations manuelles. Preuve : `tests/family-memory-service.test.js`
  (9 tests dont parité avec `searchMomentsLife` sur le corpus d'évaluation) et
  34 tests Node de recherche de moments, de requête et d'index unifié inchangés.
  `moments-life-search.js` exporte désormais ses utilitaires de date et de photo.
  Écarts : `photo-annotations.js`, `face-match-review.js` et `state.js` inchangés
  (les ports lisent les accesseurs existants). Limites : aucun appelant n'est encore
  raccordé (Recherche : B-08/B-09 ; Assistant : adaptateur `memory.answer` futur) ;
  l'interpréteur reste mono-personne tant que B-08 n'est pas fait ; photos hors
  session absentes du port facial si leur empreinte n'est pas connue.

### B-08 — Ajouter les recherches multi-personnes, groupes, événements et périodes
- [x] Validée — 12 décembre 2026 (périmètre : interprétation et service ; appelants en B-09)

- **Objectif :** répondre aux recherches de souvenirs formulées par critères
  familiaux compréhensibles.
- **Description :** étendre l'interpréteur à plusieurs personnes (toutes présentes
  pour « ensemble »), groupe nommé, tags d'événements et intervalles de dates ;
  conserver demandes de précision sur les noms et événements ambigus. Un
  anniversaire n'est retourné que s'il existe une annotation d'événement
  explicite, pas sur la seule base d'une date de naissance.
- **Fichiers impactés :** `moments-life-query.js`, `moments-life-search.js`,
  `family-memory-service.js`, `tests/moments-life-query.test.js`,
  `tests/moments-life-search.test.js`, `tests/moments-life-corpus.test.js`.
- **Dépendances :** B-03, B-07.
- **Effort estimé :** L (6–10 j.p.).
- **Critère d'acceptation :** cas automatisés vérifient personne seule, intersection
  de deux personnes, groupe, événement annoté, année/période, ambiguïté et
  couverture vide ; les résultats correspondent au corpus annoté, sans identité
  ou événement inventé.
- **Statut (12 décembre 2026) : livré.** Principe : le langage naturel est une
  couche d'interprétation au-dessus de `family-memory-service.js`, sans logique de
  recherche propre ; `searchText` = interpréteur → `toMemoryQuery` → `search`.
  `interpretMomentsLifeQuery` gagne un mode facultatif `extended` (+ `groups`) :
  plusieurs personnes (« ensemble », « avec », « ou », « au moins un »), groupe nommé
  (tous présents par défaut, signalé), mois, années et dates en intervalle, bornes
  ouvertes (depuis, après, avant, jusqu'en) sur prise de vue ou import, anniversaire
  seulement via un événement annoté. Précisions demandées sans recherche :
  combinaison de personnes, groupe/personne/événement ambigus, période ou date
  invalide, âge ou naissance avec plusieurs personnes. Sans `extended`, l'interpréteur
  historique et ses appelants répondent comme avant (testé). Preuve :
  `tests/family-memory-service.test.js` (+4 tests : 11 formulations comparées à leur
  requête structurée — résultats, correspondances et couverture identiques —,
  clarifications, couverture vide, anniversaire) et `tests/moments-life-query.test.js`
  (+1) ; 39 tests Node de recherche, requête, corpus et index unifié. Écarts :
  `moments-life-search.js` et `tests/moments-life-search.test.js` /
  `tests/moments-life-corpus.test.js` inchangés (le corpus historique sert de
  parité) ; le corpus d'évaluation annoté n'a pas de cas multi-personnes : les cas
  étendus sont dans la suite du service. Limites : aucun appelant UI ni Assistant ;
  « Alex et Mina » seul demande une précision (choix volontaire) ; un seul événement
  par question ; formulations françaises usuelles seulement, pas de langage libre.

### B-09 — Finaliser timeline, détails et accès aux sources
- [x] Validée — 12 décembre 2026 (Web/Chromium ; Android non essayé)

- **Objectif :** rendre les résultats mémoire explorables et corrigeables.
- **Description :** réutiliser le regroupement existant par jour/mois/événement ;
  ajouter accès au groupe/personne et à l'annotation depuis le résultat, conserver
  provenance, date corrigée et limites d'accès à l'original.
- **Fichiers impactés :** `photo-timeline.js`, `app.js`, `index.html`,
  `styles.css`, `tests/e2e/moments-life.spec.js` (nouveau).
- **Dépendances :** B-07, B-08.
- **Effort estimé :** M (3–5 j.p.).
- **Critère d'acceptation :** les groupes de résultats sont exacts, la copie locale
  s'ouvre, les annotations sont corrigeables et l'interface ne promet pas l'accès
  à l'original lorsqu'il n'est pas vérifié.
- **Statut (12 décembre 2026) : livré.** Parcours Recherche → résultat expliqué →
  détail de la copie → annotation → retour à la mémoire. `app.js` délègue à
  `family-memory-service.js` toute question photo entièrement interprétée
  (`interpret` : sans filtre choisi, sans coordonnées ni question de source, sans
  terme libre restant) ; sinon le parcours multi-sources habituel est conservé. Aucune
  règle de recherche dans l'interface : `family-memory-presentation.js` ne fait que
  mettre en texte (provenance, données utilisées, limites, entrées de timeline). Les
  cartes réutilisent la timeline jour/mois/événement et affichent, par critère, sa
  provenance (annotation manuelle, métadonnée, association faciale), un badge
  « association faciale seule » quand aucune annotation manuelle ne l'appuie, la
  confiance, les données utilisées, l'état des associations faciales et les limites de
  couverture. Accès depuis un résultat : photos d'une personne, d'un groupe ou d'un
  événement (nouvelle question au même service), Famille, détail de la copie,
  correction des annotations avec retour du focus sur la carte. Une date corrigée
  s'affiche comme retenue malgré la date EXIF contradictoire (`photo-timeline.js`).
  Le détail et les cartes indiquent que l'accès à l'original n'est pas vérifié.
  Preuve : `tests/family-memory-presentation.test.js` (4 tests : groupes exacts par
  jour/mois/événement, provenance, face seule, couverture),
  `tests/e2e/moments-life.spec.js` (2 scénarios Chromium) ; 47 tests Node ciblés ;
  specs `family`, `semantic-search`, `visual-search` et 4 tests `application`
  (photos, Recherche, Assistant) inchangés. Écarts : `index.html` et `styles.css`
  reçoivent un panneau de synthèse minimal ; `vision-poc.spec.js` exige sa
  configuration dédiée (`test:vision-poc`) et n'a pas été exécuté. Limites :
  association faciale seule vérifiée en Node, pas en navigateur (coffre Android
  requis) ; Web seulement, pas d'essai Android ; les filtres choisis, coordonnées,
  questions de source et termes libres restent sur le parcours multi-sources, hors
  service.

**Clôture du Lot B :** cycle de vie personne/groupe fonctionnel ; recherche locale
multi-personnes, événement et période opérationnelle ; annotations et associations
restent séparées par provenance ; indexation est annulable et contrôlée.
- **Statut (12 décembre 2026) : Lot B clos** sur décision du responsable, au regard
  des critères B-01 à B-09. B-05 et B-06 restent « partiellement livrés » (voir leurs
  statuts : test navigateur de la vue faciale, essai appareil, distribution des poids).
  Le raccordement de l'Assistant à la mémoire n'est pas dans le Lot B : il est porté
  par **D-01** (voir ci-dessous).

## Lot C — Monétisation

### C-01 — Implémenter le catalogue Gratuit/Premium
- [x] Validée — 12 décembre 2026 (contrat et frontière ; valeurs commerciales hors périmètre)

- **Objectif :** centraliser les produits, périodes et droits utilisés par
  l'interface et les services.
- **Description :** créer une configuration versionnée avec produits mensuel et
  annuel, fonctionnalités par entitlement et états de disponibilité. Recommandation
  de droits : fonctions de base et annotations manuelles gratuites ; Assistant
  enrichi et recherche mémoire en langage naturel Premium. Ne pas conditionner
  export, suppression ou accès aux données déjà locales.
- **Fichiers impactés :** `premium-products.js` (nouveau),
  `tests/premium-products.test.js` (nouveau), `index.html`, `app.js`.
- **Dépendances :** arbitrage des prix et droits ; le contrat et les tests peuvent
  être codés avant publication des valeurs commerciales.
- **Effort estimé :** S (1–2 j.p.).
- **Critère d'acceptation :** l'offre et les droits sont lus depuis un catalogue
  unique ; scénario Free/Premium et mensuel/annuel couvert par tests ; données
  existantes jamais masquées ou supprimées.
- **Statut (12 décembre 2026) : livré et validé** après décision du responsable sur la
  frontière : recherches avancées (multi-personnes, groupes dans les requêtes, périodes,
  critères croisés), Assistant enrichi, questions libres avancées et comparaisons =
  Premium ; gestion familiale, groupes, annotations, recherche simple, Assistant sourcé,
  export et suppression = Essentielle ; enrichissements automatiques = avantage
  complémentaire selon l'appareil, jamais la promesse principale.
  `premium-products.js` décrit l'offre par la valeur utilisateur et non par des composants : aucun modèle ni
  moteur n'y figure. Plans Essentielle / Premium ; capacités avec palier, dépendance
  facultative à une aptitude locale abstraite et état de déploiement ; règle
  d'accès `resolveAccess()` pour chaque état de droit (`free`, `pending`, `active`,
  `grace`, `expired`, `error`) qui conserve toujours l'accès aux données existantes ;
  produits mensuel et annuel sans prix (fournis par la boutique) et identifiants
  boutique à `null`, donc rien de proposable ; fonction « suggestions de personnes »
  non annoncée. Preuve : `tests/premium-products.test.js` (11 tests). Proposition et
  15 arbitrages (3 décidés) : `docs/architecture/offre-premium.md`. Écarts : `index.html` et
  `app.js` inchangés (le texte « offres non définies » reste exact jusqu'à C-05) ;
  aucune lecture du catalogue par l'interface avant C-05/D-02. Restent à décider avant les
  achats : prix et périodes, limites, politique hors ligne, droits Web/Android,
  fournisseurs, avantages famille, bêta, volet juridique.

### C-02 — Créer le service d'entitlements locaux
- [x] Validée — 12 décembre 2026 (service et contrat d'adaptateur ; boutiques réelles : C-03/C-04)

- **Objectif :** traduire l'état de la boutique en droits applicatifs cohérents.
- **Description :** créer un `entitlement-service.js` avec états `free`,
  `active`, `grace`, `expired`, `pending`, `error`; cache local explicite,
  horodatage de dernière vérification, expiration et événements d'actualisation.
  La source de vérité d'achat reste l'adaptateur de boutique, pas une valeur UI
  modifiable.
- **Fichiers impactés :** `entitlement-service.js` (nouveau),
  `premium-products.js`, `db.js`, `state.js`,
  `tests/entitlement-service.test.js` (nouveau).
- **Dépendances :** C-01.
- **Effort estimé :** M (3–5 j.p.).
- **Critère d'acceptation :** restauration/expiration met à jour les droits sans
  supprimer ni verrouiller consultation, export ou suppression des données.
- **Statut (12 décembre 2026) : livré.** `entitlement-service.js` : états `free`,
  `active`, `grace`, `expired`, `pending`, `error` ; l'état ne change que par une
  réponse de boutique validée (statut, produit connu, fin de période ISO ; toute réponse
  hors contrat est refusée sans écraser le dernier droit vérifié) ou par la lecture du
  cache ; instantané figé (aucune valeur d'interface ne fixe le droit) avec produit,
  fin de période, renouvellement automatique, dernière vérification, source et
  indicateur « non vérifié » ; `refresh`, `restore` (adaptateur dédié, sinon requête),
  `load` sans requête, `clear`, `subscribe` (événements d'actualisation),
  vérifications simultanées fusionnées, annulation ; `getAccess` applique le catalogue.
  Une période écoulée ne donne aucun droit : fin certaine si le renouvellement
  automatique est coupé, état d'erreur « à vérifier » sinon. Le cache (un seul
  enregistrement validé, d'une seule plateforme) vit dans `source_sync` via
  `createEntitlementStateCache()` (`state.js`) ; le service ne lit, n'écrit ni ne
  supprime aucune autre donnée (testé). Preuve : `tests/entitlement-service.test.js`
  (15 tests) ; avec le catalogue, 26 tests Node ; build standard ; trois specs
  `family`/`face-profile-state` inchangées. Écarts : `db.js` inchangé (magasin existant
  réutilisé, sans migration) ; aucun adaptateur Play ni Web (C-03/C-04, interface
  testée par des adaptateurs fictifs). Limites : politique hors ligne par défaut =
  aucune prolongation propre (`offlineToleranceMs = 0`, arbitrage 9) ; un cache
  local reste modifiable par le propriétaire de l'appareil, d'où la vérification
  auprès de la boutique à chaque démarrage et, pour le Web, une preuve serveur (C-04) ;
  la purge complète des données efface le cache et la restauration le reconstruit.

### C-03 — Intégrer Google Play Billing
- [ ] En cours — adaptateur et build Android prêts ; configuration et essais Play réels restants

- **Décision de gouvernance approuvée :**
  [registre RevenueCat C-03](./docs/architecture/c03-revenuecat-governance-decision.md).
  RevenueCat + Google Play Billing sont retenus pour Android. RevenueCat Billing
  + Stripe sont la cible Web future, hors de ce lot. Les risques résiduels
  documentés ont été acceptés ; le blocage de gouvernance est levé. Les
  conditions permanentes interdisent tout contenu Famili-IA, identifiant
  familial/publicitaire ou attribut utilisateur supplémentaire.
- **Produit :** périodes mensuelle et annuelle ; aucun essai gratuit, promotion
  ou publicité au lancement. Android et Web restent indépendants, sans compte,
  partage d'entitlement ou synchronisation interplateforme au lancement.
- **Rapport d'implémentation et validation :**
  [C-03 RevenueCat Android](./docs/architecture/c03-revenuecat-implementation.md).
  L'adaptateur C-02, le catalogue/achat/restauration, les tests fictifs,
  l'enregistrement du plugin natif et la compilation Android debug sont
  implémentés. Le lot reste ouvert : le projet RevenueCat, les produits/base
  plans Play, la clé SDK publique et les essais réels ne sont pas configurés ou
  vérifiés. Le rapport initial de blocage est conservé comme historique :
  [contrôle préalable](./docs/architecture/c03-revenuecat-decision-blockage.md).
  Les questions préparées au support n'ont pas été envoyées et ne bloquent plus
  la décision approuvée :
  [questions et grille](./docs/architecture/c03-revenuecat-questions-decision.md).

- **Rapport de cadrage (13 décembre 2026) :**
  [Google Play Billing — C-03](./docs/architecture/google-play-billing-cadrage.md).
  Les constats d'état qu'il contient sont historiques et précédents à
  l'intégration partielle.
- **Décisions proposées (13 décembre 2026) :**
  [Décisions C-03](./docs/architecture/google-play-billing-decisions.md).
  Leurs recommandations de backend et de pont maintenus par Famili-IA sont
  historiques et ont été remplacées par la
  [comparaison d'architecture de monétisation](./docs/architecture/monetisation-architecture-comparison.md).
  RevenueCat Android est approuvé ; RevenueCat Billing + Stripe constituent
  une cible Web future séparée. Le code Android est intégré ; aucun achat réel
  ou transfert de contenu n'a été exécuté.

- **Objectif :** permettre l'achat Android mensuel/annuel, la restauration et la
  lecture de l'état d'abonnement.
- **Description :** l'adaptateur RevenueCat Android est implémenté derrière
  C-02 ; Google Play Billing reste le canal de paiement. La validation de
  production/sandbox est isolée dans C-03B. N'envoyer que les données de
  transaction nécessaires, jamais le contenu local.
- **Fichiers impactés :** `revenuecat-android-adapter.js`,
  `entitlement-service.js`, `app.js`, configuration Capacitor/Vite, tests et
  rapport d'implémentation ; aucun backend de facturation Famili-IA.
- **Dépendances satisfaites :** C-01, C-02, approbation produit et compatibilité
  de build Capacitor 8 / RevenueCat 15.2.0. Restent la configuration RevenueCat
  et Play et les comptes de test. Détail :
  [comparaison d'architecture](./docs/architecture/monetisation-architecture-comparison.md).
- **Spike :** Capacitor 8 / RevenueCat 15.2.0 compatibles au build ; module
  natif compilé avec AGP 8.13.0 / Gradle 8.14.3 et APK debug produit. Le
  wrapper est préservé. Le retour d'achat sur appareil réel reste à vérifier.
- **Dépendances restantes :** projet RevenueCat, entitlement `premium`,
  offering RevenueCat avec packages `MONTHLY`/`ANNUAL`, produits/base plans et
  prix Play, `VITE_REVENUECAT_ANDROID_API_KEY` dans `.env.local` ignoré par Git,
  license testers et validation des flux/données réels.
- **Critère de clôture :** query, achat et restauration vérifiés sur Play réel ;
  états actifs, absents, annulés, en attente, expirés et erreurs établis ;
  réponse non vérifiée/incomplète sans droit ; données envoyées observées et
  absence de contenu/attributs interdits confirmée ; documentation de validation
  achevée. Ne pas commencer C-04.

### C-03B — Validation réelle RevenueCat Android
- [ ] Bloqué — prérequis locaux indisponibles (14 décembre 2026)

- **Objectif :** prouver sur Android et Google Play de test le catalogue réel,
  l'achat de test, la restauration, l'expiration simulée, l'annulation et les
  flux réseau ; confirmer l'absence de données Famili-IA.
- **Contrôle de disponibilité :** `adb devices -l` ne retourne aucun appareil ;
  `VITE_REVENUECAT_ANDROID_API_KEY` est absent de `.env.local`. Aucun compte de
  test ni piste Play n'est vérifiable depuis cet environnement ; aucun achat,
  capture ou journal réel n'est affirmé.
- **Protocole et registre des preuves :**
  [C-03B — Validation réelle RevenueCat Android](./docs/validation/revenuecat-c03b-validation.md).
  Cette pièce est un protocole, pas un rapport de tests passés. Les scénarios
  C03B-01 à C03B-07 couvrent prix mensuel/annuel, annulation de la feuille
  d'achat et du renouvellement, achat license-tester, restauration, expiration
  simulée et inspection des requêtes vers Play/RevenueCat.
- **Prérequis :** appareil Android dédié connecté, clé publique SDK configurée
  localement sans la partager, projet/entitlement/offering RevenueCat, produits
  et base plans Play de test, piste interne et license testers actifs. Vérifier
  avant toute confirmation que Play indique explicitement une transaction de
  test ; aucun compte ni moyen de paiement de production.
- **Livrables attendus :** captures d'écran, build et SDK identifiés, journaux
  expurgés, traces réseau locales et inventaire des champs réellement observés
  avec source, destinataire, finalité et valeurs masquées. Ne pas inventer les
  champs invisibles ; consigner toute limite de capture.
- **Critère de sortie :** scénarios et preuves datées complétés ; aucune donnée
  Famili-IA, identité familiale/publicitaire ou attribut interdit transmis ;
  aucune autorisation Premium sur réponse annulée, erronée, non vérifiée ou
  incomplète ; aucune donnée locale supprimée à expiration.

### C-04 — Livrer la stratégie d'abonnement Web
- [ ] À faire

- **Objectif :** proposer l'achat et le renouvellement Premium dans la version Web.
- **Description :** créer un `web-billing-adapter.js` et le raccordement à la
  cible future approuvée RevenueCat Billing + Stripe, dans le cadre séparé de
  C-04. RevenueCat Web SDK et RevenueCat Billing remplaceront l'API
  d'entitlements Famili-IA.
  L'achat Web restera distinct de l'achat Android et aucun transfert ne sera
  activé sans compte. Aucun contenu Famili-IA ne rejoint ces services.
- **Fichiers impactés :** adaptateur RevenueCat Web (nouveau),
  `package.json`, `package-lock.json`, `entitlement-service.js` et tests ciblés ;
  les endpoints Famili-IA de checkout/webhook décrits dans la proposition
  initiale ne sont pas prévus avec l'architecture recommandée.
- **Dépendances :** C-01, C-02, approbation du fournisseur, du DPA et du modèle
  d'identité ; projet RevenueCat, configuration Stripe/RevenueCat Billing,
  prix et comptes de test.
- **Effort estimé :** M/L (5–8 j.p., estimation à confirmer par spike).
- **Critère d'acceptation :** paiement réussi, refusé, annulé, renouvelé et expiré
  sont représentés sans ambiguïté ; preuve de paiement/entitlement vérifiable ;
  les seules données transmises sont celles de la transaction.

### C-05 — Créer l'écran d'offres et d'achat
- [ ] À faire

- **Objectif :** expliquer les offres et démarrer un achat depuis les points
  Premium.
- **Description :** remplacer le texte actuel « offres non définies » par
  comparaison Gratuit/Premium, prix fournis par la boutique, périodes, limites,
  avantages famille et action d'achat. Afficher la portée plateforme de
  l'abonnement et l'indisponibilité lorsque la boutique échoue.
- **Fichiers impactés :** `index.html`, `app.js`, `styles.css`,
  `premium-products.js`, `tests/e2e/premium-offers.spec.js` (nouveau).
- **Dépendances :** C-01, C-03 et C-04.
- **Effort estimé :** M (3–5 j.p.).
- **Critère d'acceptation :** prix et période affichés viennent du store actif ;
  avec RevenueCat, de l'offre RevenueCat du canal actif ; aucune offre ne semble
  achetée avant retour confirmé de la boutique.

### C-06 — Créer l'écran Abonnement, restauration et expiration
- [ ] À faire

- **Objectif :** gérer le droit actif et le cycle de vie après l'achat.
- **Description :** montrer l'état, la plateforme, la période et la date
  d'expiration connue ; proposer restaurer et ouvrir la gestion/résiliation de la
  boutique. À expiration, suspendre uniquement les nouvelles fonctions Premium ;
  préserver données, consultation, export et suppression.
- **Fichiers impactés :** `index.html`, `app.js`, `styles.css`,
  `entitlement-service.js`, adaptateurs Android/Web,
  `tests/e2e/premium-subscription.spec.js` (nouveau).
- **Dépendances :** C-02 à C-05.
- **Effort estimé :** S/M (2–4 j.p., estimation à confirmer après choix du SDK).
- **Critère d'acceptation :** cas achat, restauration, expiration, résiliation
  demandée et erreur sont visibles ; résilier n'efface rien ; le délai de fin de
  droit suit la réponse de la boutique ; la restauration et la gestion sont
  proposées par le fournisseur du canal d'achat.

**Clôture du Lot C :** offre et produits configurés ; achat, restauration et cycle
de vie prouvés séparément sur Play et Web ; entitlements cohérents ; droits d'accès
aux données conservés indépendamment de l'abonnement.

## Lot D — Intégration finale

### D-01 — Relier Assistant et mémoire
- [x] Validée — 12 décembre 2026 (Web/Chromium ; Android non essayé)

- **Objectif :** rendre la mémoire interrogeable en langage naturel sans créer une
  deuxième recherche.
- **Description :** fournir à `assistant-service.js` le contrat de
  `family-memory-service.js` ; convertir les résultats et annotations en preuves
  locales typées. Pour les photos, répondre sur personne, tag, période et
  provenance uniquement ; renvoyer les photos à consulter plutôt que prétendre
  décrire leur contenu.
- **Périmètre précisé (12 décembre 2026, après B-09) :** D-01 porte l'adaptateur
  `memory.answer()` (appel de `interpret` puis `search`, réponse seulement si la
  question est entièrement interprétée) ; la traduction des résultats en preuves,
  inconnues et abstentions ; la reprise des clarifications ; le traitement explicite
  d'une association faciale seule (enrichissement signalé, jamais présentée comme
  annotation) sans score, gabarit ni empreinte ; l'ordre de priorité de la mémoire
  face à l'index documentaire, à la recherche sémantique et à Qwen3 ; la vérification
  de cohérence Assistant / Recherche sur un même corpus. Les états dégradés relèvent
  de D-03 et la vérification finale de D-04. Détail : `docs/architecture/memoire-familiale.md`.
- **Fichiers impactés :** `assistant-service.js`, `family-memory-service.js`,
  `assistant-context.js`, `app.js`, `tests/assistant-service.test.js`,
  `tests/e2e/assistant-memory.spec.js` (nouveau).
- **Dépendances :** A-01 à A-04, B-07 à B-09.
- **Effort estimé :** M (3–5 j.p.).
- **Critère d'acceptation :** questions sur une personne, plusieurs personnes,
  événement annoté et période produisent les mêmes résultats qu'en Recherche ;
  ambiguïté et absence de couverture restent explicites.
- **Statut (12 décembre 2026) : livré.** `family-memory-answer.js` fournit
  `memory.answer()` à `assistant-service.js` (déjà prévu à A-01) et la planification
  `planMemoryQuestion`, désormais utilisée aussi par la Recherche : même éligibilité, même
  service (`interpret`, `search`), mêmes fonctions de présentation. Mémoire prioritaire pour
  les questions photo entièrement interprétées, sans jamais solliciter le modèle ; sinon
  parcours documentaire inchangé. Réponses `answered` (preuves par photo et par critère :
  provenance, révision, lien de source), `clarification` (même message que la Recherche) et
  `no-evidence` (photos indexées et limites) ; contenu des photos jamais décrit ;
  association faciale seule signalée (badge, ligne, preuve de type `enrichment`) sans score,
  gabarit ni empreinte ; bouton de retour vers la Recherche ; réponse marquée « à actualiser »
  quand les sources changent (`revision()`). Preuve : `tests/family-memory-answer.test.js`
  (8 tests dont l'égalité stricte Recherche/Assistant sur 8 questions) ; 3 scénarios de
  `tests/e2e/assistant-memory.spec.js` (résultats, preuves, limites et précisions identiques
  dans les deux vues, aucune requête de génération de modèle) ; 15 specs `assistant-phase7`,
  `moments-life` et `assistant-memory` et 4 tests `application` ; 29 tests Node ciblés.
  Écarts : fichier `family-memory-answer.js` ajouté ; `assistant-service.js` et
  `assistant-context.js` inchangés (le port existait) ; l'adaptateur n'ajoute pas de cas à
  `assistant-response-evaluation`. Limites : photos seulement (pas de réponses sur les
  documents via la mémoire) ; péremption non déclenchée par un changement des seules
  associations faciales ; association faciale seule vérifiée en Node, pas en navigateur ;
  Web seulement. États dégradés : D-03 ; vérification finale : D-04.

### D-02 — Raccorder Premium aux fonctionnalités
- [x] Validée — 12 décembre 2026 (Web/Chromium ; Android non essayé ; droits non appliqués par défaut, voir statut)

- **Objectif :** appliquer Free/Premium sans couper l'accès aux données locales.
- **Description :** vérifier l'entitlement avant lancement de l'Assistant enrichi,
  des fonctions mémoire Premium et de l'indexation qualifiée ; afficher le motif
  du verrouillage et un accès aux offres. Ne pas verrouiller profils, annotations
  manuelles, consultation, export ou suppression.
- **Fichiers impactés :** `entitlement-service.js`, `premium-products.js`,
  `assistant-service.js`, `family-memory-service.js`, `family-memory-indexing.js`,
  `app.js`, `index.html`, tests unitaires associés.
- **Dépendances :** A-05, B-09, C-01 à C-06.
- **Effort estimé :** S (1–2 j.p.).
- **Critère d'acceptation :** tests Free, Premium actif, boutique hors ligne et
  abonnement expiré vérifient chaque capacité ; aucune transition n'efface ou ne
  rend illisible une donnée déjà locale.
- **Statut (12 décembre 2026) : livré, application des droits désactivée par défaut.**
  `premium-access.js` est l'unique point d'interrogation des droits (catalogue de C-01 +
  état de C-02 + aptitudes locales) ; aucune frontière nouvelle. Les six états (free,
  pending, active, grace, expired, error) sont expliqués dans Paramètres › « Abonnement et
  fonctionnalités » (fonctions par groupe, motif, conservation après expiration). Recherche :
  `classifyMemoryQuery` verrouille avant toute lecture les requêtes avancées (groupe,
  plusieurs personnes, période bornée, critères croisés) ; message de motif et bouton vers
  l'offre. Assistant : toute question mémoire passe par `assistant-enriched` (réponse
  « Fonction Premium », aucun modèle appelé), la réponse rédigée par le modèle et la
  comparaison suivent `enrichment-written-answers` / `assistant-enriched`, la recherche
  visuelle suit `enrichment-visual-search`, les nouvelles suggestions faciales sont gardées
  par `guardNewUse` (autorisation, retrait, purge et gestion des associations non touchés).
  Appareil sans enrichissements : Premium actif, seuls les avantages complémentaires sont
  « non disponibles sur cet appareil ». Après expiration : suspension de l'avancé seulement,
  réponses déjà obtenues, annotations, export et suppression intacts (nombre de documents
  identique vérifié). Preuve : `tests/premium-access.test.js` (6) et les 87 tests Node ciblés ;
  `npm run test:premium` (4 scénarios Chromium, configuration dédiée) ; 15 specs
  `assistant-memory`, `moments-life`, `assistant-phase7` et le test Paramètres d'`application`.
  Limites : **`VITE_PREMIUM_GATING` reste inactif par défaut** (aucun achat possible, C-03/C-04,
  et politique testeurs, arbitrage n° 12, non arrêtée) : l'écran affiche « Droits non
  appliqués » ; l'activation est une décision de diffusion. Adaptateur de boutique fictif
  réservé à `VITE_PREMIUM_TEST_ADAPTER=1`. Pas de test Node dédié pour le verrouillage du
  service mémoire, de l'Assistant et de `guardNewUse` (couverts par l'E2E). Indexation qualifiée
  (`family-memory-indexing.js`) non modifiée. Appareil Android et boutique réelle non essayés.
  Interprétation à confirmer : les questions mémoire de l'Assistant exigent `assistant-enriched`
  même simples, la Recherche gardant la recherche simple gratuite.

### D-03 — Traiter les appareils incompatibles et états dégradés
- [x] Validée — 13 décembre 2026 (Web/Chromium, émulation mobile et panneau sur Pixel 10a réel ; coffre non essayé, build dédié requis)

- **Objectif :** conserver une expérience utilisable sans modèle ou matériel
  compatible.
- **Description :** relier l'état de qualification locale existant ; désactiver
  seulement l'inférence/indexation indisponible, expliquer la limite et préserver
  recherche manuelle, annotations et timeline. Ne jamais basculer vers un service
  distant.
- **Fichiers impactés :** `local-ai.js`, `local-ai-policy.js`,
  `assistant-service.js`, `family-memory-indexing.js`, `app.js`, `index.html`,
  `tests/e2e/assistant-memory.spec.js`.
- **Dépendances :** A-04, B-05, D-01.
- **Effort estimé :** M (3–5 j.p.).
- **Critère d'acceptation :** modèle absent, appareil non qualifié, manque de
  mémoire et erreur de coffre affichent un état explicite ; les fonctions non
  dépendantes du modèle restent utilisables.
- **Statut (12 décembre 2026) : livré.** `device-capabilities.js` (module pur) décrit pour
  chaque fonction dépendante de l'appareil son état (disponible, limité, indisponible,
  vérification, désactivée), son motif et ce qui reste utilisable : réponses rédigées (modèle
  absent, moteur éteint, appareil sans moteur, appareil non qualifié, mémoire ou chaleur
  passagères, profil limité — états de `local-ai.js` reliés, non redéfinis), recherche visuelle
  (mémoire insuffisante, modèle absent du cache, appareil incompatible, choix de l'utilisateur) et
  enrichissement facial (fonction non activée, panne du coffre : clé, stockage, entrée altérée,
  version). Paramètres › « Fonctions disponibles sur cet appareil » les affiche avec la liste
  de ce qui reste toujours accessible (recherche, annotations, timeline, questions mémoire
  sans modèle, réponses sourcées, export, suppression). L'Assistant nomme la cause quand le moteur
  n'est pas pris en charge (`describeUnavailable`) ; la Recherche et l'Assistant citent le motif
  d'une panne du coffre dans les limites de couverture (`describeVaultFailure`, code seul, jamais
  le détail technique) et continuent avec les annotations manuelles. Aucune bascule vers un
  service distant. `family-memory-indexing.js` et `local-ai-policy.js` non modifiés (inutile).
  Preuve : `tests/device-capabilities.test.js` (6), nouveaux cas dans
  `family-memory-service.test.js` et `assistant-service.test.js` (80 + 23 tests Node ciblés au
  total) ; `tests/e2e/device-degraded.spec.js` (3 : moteur éteint, modèle absent, appareil sans
  moteur — recherche, annotation, question mémoire sans requête de génération, export) ;
  15 specs `assistant-memory`, `moments-life`, `assistant-phase7`, 4 scénarios Premium, test
  Paramètres d'`application`, build standard.
  Limites : l'appareil non qualifié, le manque de mémoire et la panne du coffre sont prouvés en Node
  (correspondance des états et limites de couverture), pas en navigateur ni sur un appareil
  Android ; le panneau relit le coffre à l'ouverture, sans surveillance continue ; l'état de la
  recherche visuelle est lu à l'ouverture du panneau ; le coffre facial n'est monté qu'avec
  `VITE_FACE_MEMORY=1`. Indexation interrompue par le manque de mémoire (B-05) : non traitée
  séparément. **Essai Redmi Note 17 Pro (13 décembre 2026) :** Android 16/API 36 ; APK standard
  mis à jour avec `adb install -r`, sans effacer les données. L'écran des capacités n'a pas pu être
  consulté : écran en veille et Xiaomi a refusé les entrées ADB (`INJECT_EVENTS`), y compris après
  activation demandée du réglage de sécurité et un redémarrage autorisé. Aucun build `VITE_FACE_MEMORY=1`
  n'a été installé ; le coffre n'a pas été lu et aucune donnée biométrique n'a été manipulée. Réserve
  Android réelle non levée. **Reprise de contrôle ADB (13 décembre 2026) :** `adb devices -l`
  détecte le Redmi `2607DRA18G` (Android 16/API 36) en état `device`, donc le transport ADB est
  autorisé. En revanche, `adb shell input keyevent KEYCODE_WAKEUP` échoue avec
  `SecurityException: Injecting input events ... INJECT_EVENTS` (code de sortie 255). HOME n'a pas
  été envoyé ; la campagne a été arrêtée à cette étape, sans contournement ni développement Xiaomi.
  **Vérification complémentaire sur Google Pixel 10a (13 décembre 2026) :** Android 17/API 37 ;
  réveil, HOME et TAP ADB acceptés. En mode avion, Paramètres affiche une fonction limitée ou
  indisponible sur l'appareil : les réponses par modèle local sont indisponibles, « en attente d'une
  connexion Wi-Fi », avec maintien des règles locales et de leurs citations. Le panneau ne donne pas
  de nom/version distincte du modèle. La recherche visuelle est désactivée avec ce motif ; recherche
  par date, lieu, événement, personne et annotations annoncée disponible. Les associations faciales
  sont désactivées car la fonction n'est pas activée dans cette version ; annotations manuelles,
  recherche et timeline restent disponibles, et le panneau indique que le coffre n'est pas modifié.
  Ces motifs sont explicites et cohérents avec le build standard hors ligne. Le coffre n'a pas été
  testé : le build standard n'active pas `VITE_FACE_MEMORY=1` et un build dédié aurait été nécessaire.
  Aucune donnée biométrique n'a été créée ou importée.

### D-04 — Vérifier les parcours intégrés de Phase 7
- [ ] Vérification partielle — parcours hors ligne démontré sur Pixel 10a ; reste ouvert uniquement pour C-03 à C-06

- **Objectif :** confirmer les critères de clôture sur les fonctionnalités livrées,
  sans lancer une campagne globale.
- **Description :** exécuter les tests unitaires ciblés des services modifiés,
  E2E assistant/mémoire/achat et builds Web/Android concernés. Utiliser uniquement
  données synthétiques ; les essais Play se font dans l'environnement de test de
  la boutique. Ne pas relancer E.4, E.5 ou E.6.
- **Fichiers impactés :** `tests/assistant-service.test.js`,
  `tests/family-memory-service.test.js`, tests ciblés `tests/e2e/`,
  `package.json` (scripts ciblés si nécessaire), configuration de build Android.
- **Dépendances :** A-05, B-09, C-06, D-01 à D-03.
- **Effort estimé :** M (3–5 j.p.).
- **Critère d'acceptation :** les tests ciblés et builds déclarés pour chaque
  plateforme passent ; tout échec ou prérequis externe non satisfait reste
  explicitement bloquant, sans être masqué par un résultat simulé.
- **Statut (12 décembre 2026) : vérification partielle, non clôturée.** Exécuté sans
  campagne globale ni E.4/E.5/E.6 : 202 tests Node ciblés (assistant, mémoire familiale,
  groupes, fusion, droits, entitlements, états dégradés, coffre, IA locale, annotations,
  timeline) passés ; 26 specs Chromium (assistant, mémoire, états dégradés, groupes, revue
  face-match, révocation, indexation synthétique) et 4 scénarios Premium passés ; build Web
  standard et APK Android de test (`npm run android:debug`, Gradle 8.14.3, `cap copy`) réussis,
  APK vérifié non-release. Critères de clôture : 1 (Assistant) et 2 (mémoire) vérifiés sur
  Web ; 3 (face-match séparé, derrière flag) vérifié par les specs face ; 5 vérifié Web
  (états Premium, appareils sans moteur) ; 6 respecté (aucun E.4/E.5/E.6 relancé ni déclaré
  terminé). **Critère 4 (achats et restauration) non vérifiable : C-03 à C-06 non réalisés**
  (décisions externes : produits boutique, fournisseur, tarifs) ; aucun achat n'est simulé
  comme réussi. Sur la Tab A8 (SM-X200, essai technique, jamais référence de performance),
  l'APK debug démarre ; Paramètres affiche les états dégradés prévus (« IA locale non vérifiée »,
  recherche visuelle et associations faciales désactivées, données toujours accessibles, droits non
  appliqués). Le modèle Qwen déjà présent a été qualifié avec des scénarios textuels fictifs ; le
  résultat était « mémoire disponible insuffisante » et la qualification n'a pas été relancée.
  Deux photos synthétiques sans personne ont été importées sans toucher aux données antérieures.
  Une recherche sur le nom exact `photo-test-synthetique-jardin.jpg` retourne la photo attendue ;
  la fiche affiche son annotation d'événement et distingue la vignette locale de l'original, dont
  l'accès est explicitement non vérifié. L'éditeur d'annotations et de date corrigée s'ouvre ;
  aucun changement n'y a été enregistré. L'export n'a pas été déclenché sur la tablette, car il
  pourrait inclure les documents préexistants sur l'appareil.
  **Vérification complémentaire sur un AVD Android 16/API 36 neuf**, sans réseau et contenant
  uniquement les deux photos synthétiques : la recherche `jardin` retourne une photo ; l'événement
  et la date corrigée (11 décembre 2026) sont enregistrés et visibles dans le résultat ; le détail
  confirme que seule la vignette locale est affichée et que l'accès à l'original n'est pas vérifié.
  L'inventaire affiche les deux photos importées. Les actions d'export JSON et PDF affichent un
  message de réussite, mais aucun fichier correspondant n'a été trouvé dans le stockage partagé
  ni dans les fichiers privés de l'application ; ce défaut a été investigué et corrigé dans D-04A
  ci-dessous. Coffre facial réel et achats non essayés. Les autres parcours
  « Android » restent de l'émulation mobile dans Chromium ; droits Premium non appliqués par défaut
  (`VITE_PREMIUM_GATING`). **Vérification complémentaire Pixel 10a (13 décembre 2026), hors ligne :**
  build standard installé sur une installation Famili-IA absente, sans remplacement de données.
  Une seule photo synthétique (`photo-test-synthetique-jardin.jpg`) a été importée. La recherche
  `jardin` retourne une photo ; une annotation manuelle synthétique `Essai-Pixel-Synthetique` a été
  ajoutée, puis la recherche de cet événement retourne la même photo. Le détail affiche la vignette
  locale, la date d'import (2026-12-13), l'absence de date de prise de vue et d'association manuelle
  de personne, ainsi que l'événement. Il précise que l'accès à l'original n'est pas vérifié et que
  seule la copie locale est affichée. L'événement a été créé pour ce test : il n'existait pas avant
  l'import. Mesures indicatives : `am start -W` à froid 718 ms ; recherche événement jusqu'à la
  capture d'écran 1 470 ms ; ouverture du détail jusqu'à la capture 1 741 ms. Ces deux dernières
  mesures incluent la commande ADB et   la capture d'écran, et ne sont pas des temps de rendu isolés. **Décision de pilotage
  (13 décembre 2026) :** les parcours hors ligne demandés sont démontrés sur appareil réel avec
  données synthétiques ; D-04 reste ouvert uniquement pour les dépendances C-03 à C-06 déjà
  identifiées dans le plan.

### D-04A — Investigation et correction de l'export Android
- [x] Validée — 13 décembre 2026 (création, présence et vérification des exports Android réel ; ouverture tierce du PDF non démontrée et non bloquante)

- **Cause racine :** JSON et PDF utilisaient une URL `blob:` puis un clic sur un lien de téléchargement.
  Android WebView ne fournit pas le téléchargement navigateur attendu ; l'interface affichait pourtant
  le succès sans vérifier la création du fichier. Le partage natif seul n'est pas une solution fiable :
  l'AVD de test ne disposait d'aucune application destinataire.
- **Correction :** sur Android, écrire chaque export sous un nom horodaté dans
  `Documents/Famili-IA/`, puis vérifier l'URI locale, la taille et la relecture exacte avant d'afficher
  le succès. Le PDF est transmis au système de fichiers en base64. Les échecs d'écriture ou de
  vérification restent visibles dans l'interface. Le téléchargement Web est conservé ; iOS garde son
  partage natif après vérification. Les permissions Capacitor sont limitées à Android 10 (API 29) et
  antérieur ; aucune permission de stockage n'est nécessaire sur l'AVD Android 16.
- **Preuve Android :** AVD neuf Android 16/API 36, réseau désactivé, données fictives uniquement.
  JSON présent et listé dans `Documents/Famili-IA/` :
  `famili-ia-data-2026-12-12T11-30-40-640Z.json` (771 octets), relu depuis l'AVD et parsé avec
  `JSON.parse`. PDF présent dans le même dossier :
  `famili-ia-data-2026-12-12T11-30-43-552Z.pdf` (1 659 octets), relu depuis l'AVD ; signature
  `%PDF-1.7`, une page et extraction de 18 éléments texte par PDF.js. La vue Documents
  Android liste le PDF avec son type et sa taille, mais l'AVD indique « Can't open file » : aucun
  lecteur PDF compatible n'y est installé. L'ouverture dans une application native reste donc à
  confirmer sur un Android disposant d'un lecteur ; aucun essai n'a été fait sur la tablette contenant
  des données préexistantes. Les Android 10 et antérieurs n'ont pas été testés.
- **Essai Redmi Note 17 Pro (13 décembre 2026) :** Android 16/API 36 ; APK standard mis à jour avec
  `adb install -r`, sans effacer les données. Le démarrage à froid par `am start -W` a indiqué
  `TotalTime: 1022 ms` et les journaux app indiquent la fin de l'initialisation, mais l'écran est
  resté en veille/noir ; le rendu visible n'est pas confirmé. Xiaomi a refusé les entrées ADB
  (`INJECT_EVENTS`) malgré le réglage de sécurité activé selon l'utilisateur et un redémarrage
  autorisé. Lors de la reprise, l'appareil était détecté comme `device`, mais l'action de réveil a
  de nouveau échoué (`SecurityException`, code 255) ; HOME n'a pas été tenté. Aucun clic, export ou
  lecture de document du Redmi n'a donc été effectué. La réserve d'ouverture PDF sur appareil réel
  reste ouverte. **Vérification complémentaire Pixel 10a (13 décembre 2026), hors ligne :** export
  JSON créé et vérifié par l'application dans `Documents/Famili-IA` :
  `famili-ia-data-2026-12-13T17-28-19-594Z.json` (9 595 octets). `stat` et `adb pull` confirment
  sa présence ; le JSON a été parsé avec succès. Export PDF créé et vérifié dans le même dossier :
  `famili-ia-data-2026-12-13T17-29-04-320Z.pdf` (1 669 octets) ; `stat` et `adb pull` confirment
  sa présence, avec signature `%PDF-1.7` et marqueur `%%EOF`. L'ouverture a été tentée via
  l'intention Android `VIEW` ; elle a conduit à l'écran de conditions de Mi Browser, qui a été
  refusé. Aucun contenu PDF n'a été rendu par un lecteur ; l'ouverture native reste donc à confirmer.
  Les deux exports contiennent uniquement les données fictives de l'installation neuve et la photo
  synthétique de ce test. Les copies synthétiques temporaires dans `Download` ont été retirées ;
  les deux exports restent sur le Pixel pour vérification.
  **Décision de clôture (13 décembre 2026) :** D-04A est clôturé. La création, l'écriture,
  la présence, la taille et la relecture des exports sont démontrées sur Android réel ; le JSON
  est parsé et le PDF présente sa signature et son marqueur de fin. L'ouverture dans une application
  tierce n'a pas été démontrée, car elle a présenté des conditions de confidentialité refusées.
  Conformément à la décision de pilotage, cette ouverture reste une limite documentée mais n'est
  plus un critère bloquant de clôture ; aucun défaut de génération ou d'écriture n'a été observé.
- **Vérifications ciblées :** 4 tests Node `verified-export.test.js`, le scénario E2E ciblé JSON/PDF
  de `application.spec.js`, `node --check app.js` et `node --check verified-export.js` passent ;
  `npm run android:debug` produit l'APK debug. Aucune suite complète Famili-IA n'a été relancée.

**Clôture du Lot D :** mêmes contrats de résultats et droits sur Assistant,
Recherche et achats ; états dégradés compréhensibles ; tests ciblés Web/Android
passants, sans élargissement au corpus de tests global.


## Ordre d'exécution, chemin critique et clôture

**Ordre optimal :** A-01 et B-01 en parallèle ; A-02 à A-04 puis A-05 ; B-02,
B-03 et B-04 après B-01 ; B-05 après B-04 ; B-06 après B-05 et l'arbitrage
FACE-015 ; B-07 après B-01/B-02/B-06 ; B-08 puis B-09 ; C-01/C-02 en parallèle
avec A/B, puis C-03/C-04 et C-05/C-06 ; enfin D-01 à D-04.

**Clarification de la Phase 4 (13 décembre 2026) :** elle est déjà atteinte ;
aucun lot C ou D ne bloque son entrée. C-03 à C-06 restent des prérequis de
clôture de D-04 uniquement. Pour terminer la Phase 4, suivre ses critères de
clôture : valider le parcours produit complet sur Web et Android WebView réel,
confirmer le traitement local après cache et recueillir les mesures natives
requises. La validation iOS n'est pas exigée avant la Phase 6.

**Chemin critique :** B-01 → B-02 → B-04 → B-05 → B-06 → B-07 → B-08 → B-09
→ D-01 → D-02/D-03 → D-04. En parallèle : A-01 → A-02/A-03/A-04 → A-05 ;
C-01 → C-02 → C-03/C-04 → C-05 → C-06. Le raccordement au moteur face-match
peut rester derrière le feature flag si son arbitrage ou ses prérequis indépendants
ne sont pas clos ; cela ne bloque pas la mémoire manuelle.

**Développement parallélisable :** un contributeur peut avancer sur A-01 à A-04,
un autre sur B-01 à B-05 après accord des contrats de données, et un troisième
sur C-01/C-02. B-06 et D-01 doivent attendre leurs interfaces stables. C-03 et
C-04 peuvent être réalisés séparément derrière le même contrat d'entitlement.

**Critères objectifs de clôture de la Phase 7 :**

1. Assistant Web/Android répond à partir des sources locales et preuves valides,
   expose inconnues et conflits, compare plusieurs documents et ne modifie rien
   sans confirmation.
2. Mémoire locale gère personnes, fusion, groupes, annotations, indexation
   contrôlée, recherches par une ou plusieurs personnes, période et événement,
   ainsi que la timeline et l'accès à la copie.
3. Les associations faciales restent séparées, locales et masquées si le flag ou
   les gates les désactivent ; aucun gabarit n'est exporté ou transmis.
4. Achats et restauration mensuels/annuels fonctionnent sur chaque canal retenu ;
   expiration/résiliation préservent les données, l'export et la suppression.
5. Free/Premium, appareils incompatibles et erreurs de boutique ont des états UI
   explicites ; tests ciblés et builds Web/Android réussissent.
6. Aucun prérequis E.4/E.5/E.6 n'a été requalifié ni présenté comme terminé par
   la Phase 7. La campagne globale reste dans sa phase finale.

**Reste à réaliser après backlog :** estimation initiale de 83–137 jours-personne,
tests ciblés inclus, hors délais de boutiques et décisions de prix/fournisseur.
Environ 30 % de la Phase 7 est déjà présent (Assistant documentaire local,
profils/annotations/recherche/timeline manuels) ; environ 70 % reste à intégrer.
Pour une seule personne à temps plein, ordre de grandeur 17–28 semaines ; deux
personnes peuvent réduire le calendrier à environ 10–18 semaines si les interfaces
A/B/C sont stabilisées et les tâches parallèles réellement séparées.

### Phase 7bis — Adapter l'IA locale aux capacités réelles sur Android

- [ ] Phase atteinte

**Positionnement :** chantier après stabilisation de l'Assistant enrichi et avant
la Phase 8. Il ne modifie pas les objectifs de la Phase 3 et ne rouvre pas la
clôture de la Phase 2.

Qwen3-1.7B Q8_0 reste la **référence actuelle**, mais ne constitue plus une cible
obligatoire pour tous les appareils. Le choix futur d'un autre modèle ou d'une
quantification exige sa propre validation fonctionnelle et technique ; aucune
variante n'est présumée utilisable. Les paliers et la sélection dynamique décrits
ci-dessous sont une cible de la Phase 7bis, pas une capacité déjà livrée.

#### Qualification locale

Qualifier l'appareil à la première utilisation de l'IA locale, pas au démarrage
général. Le parcours est local, explicite, annulable et utilise uniquement des
questions et extraits synthétiques.

1. Vérifier les capacités du runtime, la mémoire et le stockage disponibles avant
   chargement.
2. Mesurer à froid et à chaud une question simple et une question documentaire
   avec citation.
3. Mesurer le délai jusqu'à la **première réponse utile visible** et celui jusqu'à
   la réponse complète : un simple indicateur de chargement ne compte pas comme
   réponse.
4. Observer le PSS disponible, la mémoire système, la pression mémoire, l'état
   thermique, les erreurs, l'annulation et la reprise.
5. Conserver séparément temps de téléchargement, chargement et génération. Le
   benchmark est borné et interrompu en cas de risque ou de dépassement.

Les seuils sont des valeurs initiales configurables à calibrer sur des appareils
réels. Une fiche technique, la RAM totale, une marque ou une version Android ne
suffisent jamais à déclarer un appareil compatible. Si une mesure indispensable
est indisponible, la qualification échoue de manière explicite.

#### Paliers et profils d'inférence

| Palier | Qualification proposée | Profil associé |
| --- | --- | --- |
| **Compatible** | Réponses complètes à froid et à chaud : ≤ 10 s en simple et ≤ 15 s en documentaire ; première réponse utile ≤ 5 s ; stabilité et garde-fous mémoire et thermiques respectés. | Profil local qualifié offrant le contexte et la longueur de réponse nécessaires ; streaming si sûr et disponible. |
| **Compatible limité** | Réponses complètes à froid et à chaud : ≤ 20 s en simple et ≤ 30 s en documentaire ; première réponse utile ≤ 10 s ; mêmes exigences de sécurité et de qualité. | Profil local qualifié plus économe : contexte ou longueur réduits, sans perdre les preuves, citations ni abstention. Interface informant des limites. |
| **Non compatible** | Aucun profil ne satisfait les limites, runtime ou mesures indispensables indisponibles, erreur bloquante ou pression mémoire/thermique excessive. | Inférence locale désactivée ; recherche et règles locales existantes restent disponibles avec une indication explicite. |

Ces délais incluent le chargement à froid lorsqu'il est nécessaire. Le système
choisit parmi les **seuls profils préalablement validés** ; il ne télécharge ni
ne sélectionne automatiquement un modèle non qualifié. Les règles actuelles de
téléchargement Android, notamment le Wi-Fi non limité et la vérification
d'intégrité, restent applicables.

#### Fonctionnement et garde-fous

- Réévaluer les ressources avant une génération et surveiller leur évolution
  pendant celle-ci. En cas de pression mémoire, de surchauffe, d'erreur ou
  d'instabilité, interrompre ou suspendre l'inférence, libérer les ressources et
  informer l'utilisateur.
- Permettre une nouvelle qualification après changement du runtime, du profil ou
  des conditions matérielles ; ne pas conserver indéfiniment une décision devenue
  obsolète.
- Étudier le maintien du modèle en mémoire **au premier plan uniquement**, avec
  libération adaptée à la mémoire, à la batterie et à la température.
- Préserver l'annulation, la reprise et la réactivité des commandes.
- Introduire le streaming seulement si les contenus affichés respectent les
  contrôles de citations et de sécurité ; ne jamais présenter une réponse
  documentaire non vérifiée comme validée. À défaut, afficher une attente
  explicite et une annulation utilisable.
- Conserver les citations littérales, leurs sources, l'abstention en cas de preuve
  insuffisante et les résultats de recherche existants. Un profil plus léger ne
  doit pas contourner ces règles.
- Maintenir le traitement local : aucun transfert de question, document ou extrait.
  Une architecture distante exigerait une décision distincte et un accord
  explicite.

#### Information utilisateur

Afficher les états **vérification**, **disponible**, **disponible avec limites**
et **indisponible**, sans présenter une mesure temporaire comme une incompatibilité
définitive.

> **IA locale indisponible pour le moment.** Les ressources de cet appareil ne
> permettent pas actuellement de garantir une réponse suffisamment rapide et
> stable. Vous pouvez continuer à utiliser la recherche et les réponses issues
> des règles locales.

Proposer, lorsque pertinent, une nouvelle vérification après libération des
ressources ou refroidissement de l'appareil. Indiquer explicitement lorsqu'une
réponse provient des règles locales plutôt que du modèle.

#### Critères de sortie

- Les paliers, profils et seuils sont documentés et testés, y compris mesures
  absentes, annulation, erreurs, pression mémoire et état thermique.
- Chaque profil activable est validé sur ses parcours simple et documentaire, à
  froid et à chaud, avec mesures consignées sur plusieurs appareils réels.
- Une matrice de profils de référence, fondée sur des mesures réelles, documente
  les appareils Compatible, limité et Incompatible ; la qualification locale
  reste disponible mais n'est pas la seule source de compatibilité.
- Les citations, l'abstention, la qualité des réponses, l'annulation et la reprise
  restent correctes pour chaque profil retenu.
- Le streaming éventuel ne publie pas de contenu documentaire non vérifié ; sinon,
  l'attente et l'annulation restent compréhensibles.
- Aucun arrêt bloquant attribuable au manque de mémoire n'est observé dans les
  parcours de validation ; les limites de mesure sont documentées.
- Les états indisponibles ou limités et le repli local sont explicites ; aucun
  transfert externe inattendu n'est observé.
- Les résultats, appareils, versions, seuils et limites sont consignés avant de
  cocher la phase.

**État d'implémentation (11 décembre 2026) — phase non clôturée.**

*Livré et testé en local (tests unitaires, build Web et APK debug) :*
[local-ai-policy.js](./local-ai-policy.js) (seuils initiaux, préqualification,
classification, sélection de profil, pression runtime) et
[local-ai.js](./local-ai.js) (qualification explicite et annulable sur textes
fictifs : question simple à froid, question documentaire et question simple à
chaud ; citations validées ; décision conservée 30 jours et invalidée si le modèle
ou la politique change). Le moteur Android applique le profil actif, refuse toute
génération sans profil et surveille la mémoire et l'état thermique avant et
pendant chaque réponse. Le plugin natif expose mémoire, stockage, état thermique
(Android 10+), temps de chargement et temps du premier jeton. Un panneau de
l'Assistant propose « Vérifier l'IA locale » et son annulation ; la recherche et
les règles locales restent disponibles. Seuils : préqualification à 3,2 Gio de
mémoire disponible ; Compatible ≤ 5 s première réponse, 10 s simple, 15 s
documentaire ; limité ≤ 10 s, 20 s, 30 s ; benchmark borné à 90 s. Tests :
[local-ai.test.js](./tests/local-ai.test.js).

*Choix de conception à connaître :* le profil `reference-q8` (4 passages, 192
jetons) est le seul validé ; le profil `reduced-context-q8` (2 passages) n'est pas
validé, donc un appareil classé « limité » reste sans IA locale tant que
`allowUnvalidatedProfiles` n'est pas activé après validation. Sans mesure
thermique (Android < 10), l'appareil est Non compatible. Les mesures sont celles de
l'application ; elles n'isolent pas le PSS du seul moteur natif. Un chargement déjà
effectué du modèle réduit la part « à froid » de la mesure.

**Lot de validation complémentaire (11 décembre 2026).** La qualification
locale reste dans le produit mais n'est pas le seul moyen d'établir la
compatibilité : des profils matériels de référence sont désormais construits à
partir de mesures réelles, consignées dans la
[matrice de compatibilité initiale](./docs/validation/local-ai-device-matrix.md)
(rapports bruts dans [`docs/validation/local-ai/`](./docs/validation/local-ai/)).
Outils : `npm run android:local-ai-validation` (APK debug avec point d'entrée de
mesure, jamais distribué), `scripts/validate-local-ai.mjs` et
`scripts/run-local-ai-emulators.ps1` (profils d'émulateur 4/6/8/12 Go).

*Résultats.* Galaxy Tab A8 (3,40 Gio) : **Incompatible**, confirmé par la
préqualification (1,48 – 1,58 Gio disponibles) et par la mesure brute
(218 – 384 s par réponse, mémoire faible signalée par Android). Google Pixel
10a (7,39 Gio, Android 17/API 37) : un run exploratoire non qualifiant sur
Qwen3-1.7B Q8_0 et la build dynamique a chargé le modèle en 80,8 s puis généré
48 jetons en 34,5 s ; premier jeton recalculé ≈ 20,0 s, PSS après chargement
2,90 Gio, pic pendant génération 2,53 Gio, minimum disponible échantillonné
0,88 Gio, statut thermique maximal 0, sans crash ni échec mémoire. Le run a
commencé à 1,29 Gio disponibles (< 3,2 Gio) : cela réfute une frontière absolue
d'exécution, mais pas la prudence du seuil et ne qualifie pas le Pixel. Les temps
ne suffisent pas à établir une expérience acceptable ; scénario documentaire,
mesures à chaud, répétitions et validation qualité/citations manquent. Détail :
[matrice et run exploratoire](./docs/validation/local-ai-device-matrix.md).
Émulateurs : 4 Go refusé par la mémoire ; 6, 8 et 12 Go préqualifiés mais refusés
par les temps. Téléchargement vérifié (1 834 426 016 octets, 270 s, SHA-256
conforme). Activation, désactivation, refus mémoire et thermique avant génération,
arrêt en cours de génération et reprise restent des validations de logique
(limites ×39 et pressions injectées), pas des verdicts produit.

*Calibration.* Seuil de préqualification mémoire **maintenu à 3,2 Gio** (PSS
historique mesuré ≈ 2,4 Gio + marge de 0,75 Gio). Le run Pixel montre que ce
seuil n'est pas une condition nécessaire à toute exécution : le modèle a répondu
une fois sous le seuil, avec un minimum mémoire mesuré de 0,88 Gio pendant la
génération. Cela n'établit pas une marge sûre et ne change aucun critère. Les
seuils de temps, de marge mémoire et thermique restent **non calibrés** ; aucun
appareil n'a été qualifié Compatible ou limité.

*Évaluation de la chaîne native* ([détail](./docs/validation/native-build-evaluation.md)).
Le moteur est compilé sans extension CPU (`GGML_NATIVE=OFF`, aucun `-march`).
Mesure A/B sur la Tab A8 : dotprod + FP16 accélèrent le prefill de ~1,5× mais
n'améliorent pas la génération (~66 % du temps) ; gain total −3 % à −8 %, dans le
bruit. Le goulot de la tablette est donc surtout la mémoire et le SoC : elle reste
Incompatible même avec une build optimisée. L'hypothèse « le moteur n'est pas
représentatif » est confirmée en partie (build sous-optimale) mais n'explique pas
l'écart. L'émulateur, limité par la machine virtuelle, ne permet pas d'arbitrer.
Le gain sur appareils récents (i8mm, plus de mémoire) n'est pas mesuré en A/B :
**les profils matériels et seuils de temps ne doivent pas être fixés avant des
mesures répétées et comparatives, associées à une validation qualité, sur un
appareil réel de 6 à 8 Go.** Voie de production : variantes Android de ggml (`GGML_BACKEND_DL` +
`GGML_CPU_ALL_VARIANTS`). Sur Pixel 10a, la build dynamique a sélectionné
`android_armv9.0_1` (SVE2) et généré une réponse ; i8mm est présent mais la
variante i8mm n'a pas été forcée dans ce run. Il n'y a pas de comparaison statique
/ dynamique sur cet appareil. Le drapeau reste désactivé jusqu'à la validation
ciblée des variantes et des profils candidats. Une compilation statique dotprod
planterait sur les appareils sans cette extension.

*Build dynamique et banc natif — lots A à C* ([rapport](./docs/validation/native-dynamic-variants-report.md)).
Les variantes CPU de ggml sont compilées en bibliothèques dynamiques derrière
`-PfamiliaCpuVariants=true`, **désactivé par défaut** (build standard inchangé).
Les 7 variantes Android compilent (SVE2/SME comprises, aucune retirée) ; le contenu
natif grossit de +6,6 Mio (≈ +6,4 Mio pour arm64, estimation initiale surévaluée).
Le chargeur JNI sélectionne la variante par capacités puis par score ggml, se replie
sur la suivante et journalise son choix : 7 scénarios sur 7 validés sur la Tab A8
(variante `armv8.2-dotprod-fp16`, repli forcé, variante non prise en charge refusée
sans crash, chargement de toutes les variantes sans SIGILL, échec propre sans
variante). La Tab A8 sert aux **tests techniques uniquement** : elle n'est pas une
référence de performance. **Aucun seuil, palier ni profil n'est modifié.** Conclusion :
ni « limites du matériel » ni « limites du build » n'est établie pour les appareils
cibles ; le banc de référence (`scripts/bench-local-llm.mjs`, plan
`scripts/plans/native-ab-redmi-8gb.json`) attend le Redmi Note 17 Pro, et le drapeau
reste désactivé jusqu'à confirmation d'une variante i8mm sans plantage.
**Campagne comparative exploratoire réalisée sur Pixel 10a — 14 décembre
2026 ; Phase 7bis toujours ouverte.** Le Pixel 10a (Android 17/API 37, Tensor
G4, cible Android 8 Go) est le principal appareil de mesure. Le run exploratoire
précédent de Qwen3-1.7B Q8_0 (chargement ≈ 80,8 s, premier jeton recalculé
≈ 20 s, décodage ≈ 3,31 jetons/s) montre qu'un démarrage est possible sous le
seuil de préqualification, mais ne constitue ni une qualification ni une mesure
directement comparable à la campagne. La comparaison des trois candidats et
ses limites sont consignées dans la [matrice de compatibilité](./docs/validation/local-ai-device-matrix.md)
et le [rapport brut](./docs/validation/local-ai/native/pixel-10a-model-comparison-2026-12-14T01-25-22-554Z.json).
Les dix questions par candidat ont été exécutées sans crash, mais des réponses
factuelles erronées et des sorties JSON incomplètes au plafond de 192 jetons
ont été observées. Qwen2.5-0.5B Q4_K_M est le plus réactif dans ce run ; aucun
candidat ne démontre une qualité suffisante pour le lancement. Reprendre
Qwen3-1.7B Q8_0 avec le même protocole avant tout arbitrage.

**Candidats à mesurer :**

1. Qwen3-0.6B Q4_K_M — même famille que la référence, modèle léger pour
   l'exécution locale.
2. Qwen3-0.6B Q8_0 — même architecture, pour mesurer le coût de la
   quantification par rapport au candidat Q4_K_M.
3. Qwen2.5-0.5B-Instruct Q4_K_M — candidat multilingue léger.

Avant le test, épingler pour chaque artefact sa provenance, son nom/version,
sa taille, son SHA-256 et les conditions de licence applicables ; vérifier
l'intégrité avant mesure. Ces modèles restent réservés au banc tant que leur
licence et leur qualité ne sont pas validées. Consigner la mémoire disponible,
le statut thermique Android et la température de la batterie au début de la
campagne. Corriger le calcul erroné de `firstTokenMs` du banc ; si la correction
n'est pas intégrée, décrire la méthode de recalcul et l'appliquer à tous les
candidats de manière identique.

Pour tous les candidats, conserver le même appareil, la même build et le même
runtime, les mêmes paramètres, le même prompt et le même contexte synthétique.
Consigner les conditions et l'état de chaque mesure afin que les résultats
soient reproductibles, sans modifier d'autre facteur entre candidats.

**Mesures et protocole :**

- Chargement : temps de chargement du modèle.
- Réactivité : premier jeton corrigé et temps total de génération.
- Débit : jetons/s en préfill et en décodage.
- Mémoire : mémoire disponible avant chargement, PSS après chargement, PSS
  maximal observé et minimum de mémoire disponible observé.
- Thermique : statut thermique Android et température batterie au début et à la
  fin.
- Issue de chaque essai : succès, erreur, abandon ou arrêt forcé par Android.
- Qualité : utiliser les mêmes 10 prompts Famili-IA synthétiques pour tous les
  modèles, couvrant question familiale simple, recherche d'information
  personnelle fictive, résumé, organisation, conversation, ambiguïté, demande
  multilingue simple, reformulation, question de mémoire et synthèse. Attribuer
  à chaque réponse uniquement « satisfaisant », « acceptable » ou
  « insuffisant », avec une justification ; ne pas établir de classement
  subjectif.

**Livrable attendu :** un rapport comparatif avec un tableau des trois modèles
(taille du fichier, chargement, premier jeton corrigé, débit, mémoire et
température), les issues et évaluations justifiées, ainsi qu'une analyse qui
répond explicitement :

1. Quel modèle offre la meilleure réactivité ?
2. Quel modèle offre le meilleur compromis qualité/latence ?
3. Quel modèle paraît le plus réaliste pour un lancement Famili-IA sur
   smartphone Android 8 Go ?
4. Les résultats justifient-ils de poursuivre ou non l'évaluation de
   Qwen3-1.7B ?

Conclure par une recommandation exploratoire distinguant candidat recommandé,
candidat secondaire et candidat à écarter. Cette recommandation n'est pas une
décision d'adoption : aucun modèle ni profil n'est qualifié par cette campagne,
et aucun seuil, palier ou critère de qualification n'est modifié. Consigner les
résultats et limites dans la documentation de validation avant toute décision
ultérieure de Phase 7bis.

Le run Pixel est un premier indice, pas un profil : il ne modifie pas le seuil
de préqualification de 3,2 Gio, ne permet pas de conclure à l'acceptabilité UX
et ne qualifie aucune quantification. Garder séparément les essais exploratoires
sous le seuil et les critères de qualification produit. Ensuite, mesurer un
appareil réel de 12 Go+, valider le profil limité et tester streaming/rétention
du modèle au premier plan. La préqualification avant téléchargement reste à
traiter ; vérifier aussi les pressions mémoire et thermiques réelles. Les durées
de la Tab A8 varient fortement (103/151 s le 9 décembre, 218 – 384 s ensuite) :
une qualification unique n'est pas une garantie permanente.

### Phase 7ter — UX, démonstration produit et valorisation des fonctionnalités

- [ ] Phase atteinte

**Ouverte le 14 décembre 2026 pendant l'attente des prérequis C-03B** (compte Google
Play, RevenueCat, produits et pistes de test). Elle ne dépend pas de C-03B, n'ajoute
aucun travail de monétisation et **ne modifie aucune interface avant décision** : le
premier livrable est un état des lieux complet et priorisé.

**Objectif :** vérifier que les fonctionnalités réalisées sont visibles et compréhensibles,
identifier celles qui manquent dans les interfaces, planifier la modernisation des écrans,
mettre à jour la démonstration et la maquette de référence. À clôturer avant le gel
fonctionnel de la Phase 8.

**État (14 décembre 2026) — audit livré, refonte non commencée.** Les quatre rapports
ci-dessous sont des constats et des propositions : aucun correctif, aucune capture de
validation sur appareil physique, aucun test d'utilisateurs.

| Lot | Livrable | Résultat principal |
|---|---|---|
| U-01 | [Audit de gestion des membres](./docs/ux/u01-audit-membres-famille.md) | Un membre = nom, initiale, date de naissance facultative ; aucune photo dans le modèle ni l'interface. La **fusion et les groupes ne sont atteignables que par l'URL `#/famille`** (ou le bouton d'un résultat de recherche). Recommandation : portrait d'affichage facultatif, **séparé** de toute référence faciale. |
| U-02 | [Audit des écrans](./docs/ux/u02-audit-ecrans.md) | Trois écrans prioritaires : **Paramètres** (656 mots, 4 827 px déplié), **Famille** et **Recherche › souvenirs**. Navigation et vocabulaire incohérents entre mobile et web ; jargon technique visible (Ollama, Qwen, SigLIP). |
| U-03 | [Proposition de démonstration](./docs/ux/u03-proposition-demo-produit.md) | La démo actuelle ne montre que documents, preuve et rappel. Parcours découverte de 60 s et visite optionnelle couvrant mémoire familiale, groupes, Assistant, local, données et Essentielle/Premium, sans reconnaissance faciale ni promesse d'achat. |
| U-04 | [Plan d'évolution de Prisme Aurore](./docs/ux/u04-plan-evolution-prisme-aurore.md) | Nouvelle structure (option A : Famille dans le dock), écrans à modifier, à ajouter et à retirer, lots UX-L0 à UX-L7 et validations. |

**Décisions du responsable produit :** D-UX-1 (Famille dans le dock mobile, Vos données dans
l'Accueil), D-UX-2 (portrait facultatif de membre) et D-UX-3 (portrait distinct de toute
référence faciale) **validées le 14 décembre 2026**, ainsi que D-UX-4 (vocabulaire principal :
**« Mémoire familiale »**), D-UX-5 (visite guidée proposée au premier lancement et accessible depuis
Aide) et D-UX-6 (fonctionnalités expérimentales explicitement identifiées). Décisions D-UX-7 à
D-UX-11 **validées et appliquées en UX-L3** : pastille Expérimental pour les réponses rédigées
(D-UX-7), réglages d'alertes dans Rappels (D-UX-8), D-UX-9 **révisée** (l'identification des membres
est conservée et présentée par son bénéfice, sans jargon), Diagnostic avancé visible, replié et
local (D-UX-10), entrée unique « Visite guidée » (D-UX-11). Voir aussi le tableau de
[U-04](./docs/ux/u04-plan-evolution-prisme-aurore.md).

**UX-L1 — Portraits des membres et accès Famille : livré le 14 décembre 2026**
([rapport](./docs/ux/ux-l1-rapport.md), [gouvernance du portrait](./docs/architecture/portrait-membre-gouvernance.md)).
Dock mobile Accueil · Recherche · Famille · Foyer · Rappels ; tuiles Ma famille et Vos données dans
l'Accueil ; Modifier et Fusionner visibles sur chaque carte de Famille ; portrait facultatif local
(≤ 320 px, ≤ 48 Kio, supprimable, aucune migration), sans lien avec la reconnaissance faciale, aucun
mécanisme facial activé. Tests unitaires du projet (784) et Playwright ciblés réussis, build Web
réussi ; Playwright Premium, face-e5, SigLIP, PDF/OCR et appareil réel non exécutés. Reste pour les
lots suivants : doublons de cercle (Foyer, Paramètres), groupes et jetons de personne sans portrait,
Paramètres, Vos données, Recherche, démo et prototype Prisme Aurore (dock obsolète). **La phase 7ter
reste ouverte.**

**UX-L2 — Proposition de refonte de Paramètres : livrée le 14 décembre 2026, sans modification de
code** ([rapport](./docs/ux/ux-l2-parametres-proposition.md)). Mesure : 656 mots et ≈ 4 593 px à
390 px une fois tout déplié (729 px replié). Proposition : menu de rubriques (Profil et famille,
Mémoire familiale, Apparence, Assistant et IA locale, Rappels et notifications, Abonnement,
Données et confidentialité, Aide et visite guidée, Expérimental, Diagnostic avancé), inventaire des
actions, jargon à reformuler ou déplacer (Ollama, Qwen, SigLIP, `drive.file`, « Droits non
appliqués »), intégration Premium par une carte « Votre offre » sans liste de 13 capacités, budgets
de contenu et numérotation proposée des lots UX-L3 à UX-L8. Les décisions D-UX-7 à D-UX-11 ont été
prises et sont appliquées par UX-L3.

**UX-L3 — Nouvelle architecture de Paramètres : livrée le 14 décembre 2026**
([rapport](./docs/ux/ux-l3-parametres-rapport.md)). Menu de rubriques en quatre groupes (Mon
espace, Fonctions, Confiance, Aide) ; chaque rubrique est un écran dédié de `plus`
(`?section=…`, alias `profil`, `device`, `offers` conservés) ; rubriques nouvelles Mémoire
familiale, Identification des membres de la famille, Expérimental ; Diagnostic avancé replié et
local ; Visite guidée en entrée unique ; abonnement en carte d'offre avec liste repliée. Jargon
(Ollama, Qwen, SigLIP, `drive.file`, « Droits non appliqués ») remplacé par un vocabulaire produit ;
pastilles Expérimental (réponses rédigées, échéances proposées) et Bêta (recherche visuelle,
identification). Mesure à 390 px : de 656 mots et ≈ 4 593 px (tout déplié) à 80 mots et 1 040 px
pour la racine, 52 à 166 mots et ≤ 1 090 px par rubrique. Aucune fonction supprimée ; modèles,
Premium, facturation et reconnaissance faciale inchangés. Tests : 785 unitaires, 36 + 10 + 16
Playwright ciblés et 4 Premium réussis, build Web réussi ; suites des builds dédiés, appareil réel,
320/820 px et mode sombre non exécutés. Écarts : racine ≈ 1,2 écran et Données et confidentialité à
166 mots (budgets UX-L2 : 1 écran, 150 mots) ; gestion du modèle de recherche visuelle toujours
dans Recherche ; cercle dupliqué conservé jusqu'à UX-L5. **La phase 7ter reste ouverte.**

**UX-L4 — Démonstration, Prisme Aurore et documentation UX : livré le 14 décembre 2026**
([rapport](./docs/ux/ux-l4-rapport.md)). Démo refondue en sept scènes (Famille, Mémoire familiale,
Recherche, Identification des membres, Confidentialité, Assistant, Premium) ; visite courte au
premier lancement et visite complète depuis Aide ; identification présentée par son bénéfice avec
son état réel (non disponible dans cette version), sans jargon, Premium sans prix ni achat. Prototype
`prisme-aurore.html` aligné (dock avec Famille, portraits, Paramètres par rubriques, visite guidée) ;
kit exporté par `export-aurore-kit.js`. Documentation synchronisée (`MAQUETTE_UI_MOBILE.md`,
`RELEASE_NOTES.md`, documents historiques signalés). Tests : 785 unitaires, `application` et
`settings-structure` Playwright (34), build et `--check` du kit réussis ; builds dédiés, appareil
réel, 320/820 px, mode sombre et `TEST_UTILISATEUR.md` non vérifiés. **La phase 7ter reste ouverte.**

**U-05 — Audit de vérité produit sur l'identification des membres : livré le 14 décembre 2026**
([rapport](./docs/ux/u05-audit-verite-identification.md)), sans modification de code. Constat :
moteur (détection, profils, associations manuelles confirmées, révocation, coffre Android) implémenté
et testé sur données synthétiques, mais monté seulement dans `face-test` ou `VITE_FACE_MEMORY=1` ; rien
dans le build standard ; écriture automatique bloquée (`FACE_AUTOMATIC_ASSOCIATIONS_QUALIFIED = false`) ;
E.4/E.5/E.6 ouvertes. Recherche d'une personne opérationnelle par annotations manuelles. La phrase
« Pas encore disponible dans cette version : aucune photo n'est analysée » est partiellement exacte.
**Recommandation : option B** (présenter ce qui existe, l'identification automatique « à venir », sans
« rapprochement automatique » ni pastille Bêta) ; la correction de la démo, du prototype et des
libellés est soumise à la décision du responsable produit. Preuves : 178 tests Node ciblés réussis ;
Playwright faciaux 19 réussis, 1 test périmé en échec (`face-reference-worker`, protocole v2). Aucun essai
sur appareil. **La phase 7ter reste ouverte.**

**U-06 — Préparation de l'activation contrôlée de l'identification : livré le 14 décembre 2026**
([rapport](./docs/ux/u06-activation-controlee-identification.md)), sans modification de code.
Recommandation : **option B**. Aucun obstacle technique ne rend la fonction impossible ; à faire avant
une version d'essai Android dédiée : profil de build avec poids (W1), validation du coffre natif sur
appareil (W2), première exécution du parcours de bout en bout (W3), habillage produit (W4), soit 4 à
7 j.p. ; autorisation du responsable requise pour des photos réelles (W5). Standard inchangé.

**Activation contrôlée (FACE-034) — avancement du 14 décembre 2026**
([rapport](./docs/validation/face-activation-controlee-rapport.md)). W1 livré (APK `fr.familiia.app.facetest`,
`npm run android:face-test`, `npm run check:face-isolation`) ; W2 validé sur Tab A8 (test instrumenté et
14/14 contrôles natifs du coffre) ; W3 exécuté deux fois sur Tab A8 avec 26 photos réelles (3 références,
analyse ≈ 2,1 s/photo, confirmation, refus, révocation avec purge vérifiée) ; W4 livré (libellés, refus
d'une proposition, portrait ≠ référence, rafraîchissement des personnes). Critère de sortie atteint sur Tab A8 ;
restent la mesure sur Pixel 10a, un essai par un utilisateur de test et la qualification de la fiabilité.
Le lot reste ouvert côté diffusion (aucune diffusion générale).

**Face-L0 — Qualification Pixel 10a : réalisée le 15 décembre 2026**
([rapport](./docs/validation/face-l0-rapport.md)). Même APK, même corpus (26 photos réelles) et mêmes
références que sur la Tab A8, deux exécutions identiques : référence ≈ 5 s, analyse 18,5 s (≈ 0,71 s/photo,
≈ 3× plus rapide que la Tab A8), révocation 1,8 s, PSS ≤ 675 Mo en analyse, batterie jusqu'à 34,3 °C, statut
thermique 0, aucun plantage ; coffre natif validé (test instrumenté et 14/14). Aucun blocage technique ;
restent des conditions non techniques pour le produit standard (distribution des poids, qualification de la
fiabilité, source de photos persistante, gates E.4/E.5/E.6, garde par capacité d'appareil). Aucune
modification d'UX.

**UX-L5 + Face-L1 — Intégration produit de l'identification : livré le 15 décembre 2026**
([UX-L5](./docs/ux/ux-l5-rapport.md), [Face-L1](./docs/ux/face-l1-rapport.md), FACE-035). Place définie : pilier
de la proposition de valeur, d'abord en version d'évaluation. Parcours Famille cible (état par membre,
références, résultats par personne, correction, révocation), concepts portrait / référence / autorisation /
accord d'analyse et vocabulaire définitifs, comportement cible de Recherche (provenances « Saisie par vous »,
« Corrigée », « Identifiée par Famili-IA »). Stratégie d'automatisation recommandée : modèle D (paliers,
relecture groupée par personne, frein, annulation par analyse) ; palier automatique désactivé tant que les seuils
ne sont pas décidés (FACE-011) ; politique de correction ; diffusion : A maintenant, B ensuite. Messages corrigés
dans le produit : « Pas encore disponible dans cette version » remplacé par « Disponible dans la version
d'évaluation », pastille « Version d'évaluation », portrait ≠ référence, jargon « facial » retiré des messages,
scène d'identification de la visite guidée. **Non implémenté** : refonte de l'écran Famille, provenances dans
Recherche, évolution du schéma du coffre, écriture automatique. Aucun modèle ni seuil modifié. Tests : 7 specs
Playwright ciblés réussis. La phase 7ter reste ouverte.

**FACE-036 — décisions de pilotage du 15 décembre 2026** (registre v3.0). Modèle D adopté comme stratégie cible ;
l'identification automatique est un objectif produit ; écritures automatiques activées seulement après
qualification des seuils ; seuils non définis à ce stade ; **campagne de mesure dédiée requise avant toute
activation automatique** (conservation locale du score, de la marge, du statut, du palier et du résultat de
relecture, sans photo ni nom ; aucun seuil modifié avant décision) ; diffusion A (version d'évaluation) puis B
(activation volontaire via Paramètres avancés) ; modèles hors du build standard tant que ces conditions ne sont
pas satisfaites. État du code inchangé : `FACE_AUTOMATIC_ASSOCIATIONS_QUALIFIED = false`, build standard sans
poids ni worker. Prochain lot à cadrer : campagne de mesure des seuils (non démarrée).

**FACE-L2 — Campagne de mesure des seuils : réalisée le 15 décembre 2026**
([rapport](./docs/validation/face-l2-rapport.md), [jeu anonymisé](./docs/validation/face-l2-dataset.csv),
[recommandation](./docs/validation/face-l2-recommandation-seuils.md)). 33 visages, 26 photos, 4 personnes (3 enrôlées),
moteur de l'application exécuté sur PC avec réseau externe bloqué ; aucun seuil appliqué, aucune écriture
automatique activée. Scores : personnes enrôlées 0,27–0,81 (médiane 0,65), personne non enrôlée −0,03–0,10 ;
le seuil provisoire 0,75 ne retient que 7–15 % des visages. Simulation à 0,60 / marge 0,10 : 50–55 % en palier 1
(0 erreur observée, erreur plausible jusqu'à 17,6–20,4 %), 21–23 % en palier 2, 24–27 % inconnus. Recommandation
non appliquée : palier 1 ≥ 0,60 et marge ≥ 0,10, palier 2 ≥ 0,35 et marge ≥ 0,05. FACE-011 instruite sur ce corpus,
non qualifiée : corpus restreint (identique à Face-L0), une seule personne non enrôlée, aucun apparenté ; une
seconde campagne plus large est requise avant toute décision d'activation.

**UX-L5 (implémentation) — Intégration produit de l'identification : livrée le 15 décembre 2026**
([rapport](./docs/ux/ux-l5-implementation-rapport.md), FACE-037). Seuils FACE-011 **provisoires** adoptés pour
l'intégration et les essais élargis du build d'évaluation, sans qualification : palier 1 (similarité ≥ 0,60, marge
≥ 0,10) association automatique ; palier 2 (≥ 0,35, ≥ 0,05) validation groupée par personne ; palier 3 inconnu.
Réalisé : état d'identification sur les cartes de Famille et par personne (références, remplacement, suppression,
révocation), résultats par personne avec provenance, correction individuelle ou groupée (« Ce n'est pas… »),
résumé d'analyse, annulation et relance d'analyse, corrections persistantes prioritaires sur les réanalyses,
cycle de vie documenté, provenances « Saisie par vous / Corrigée / Identifiée par Famili-IA » dans Recherche et
Assistant, démonstration et Paramètres alignés. Coffre : champs facultatifs `source`, `analysisId`, `confidence`
sans changement de version ; écriture et retrait groupés. Build standard inchangé. **Non fait :** essai sur
Pixel 10a, filtre « Provenance » dans Recherche, persistance des propositions à relire, qualification des seuils
(seconde campagne requise). La phase 7ter reste ouverte.

**FACE-038 et UX-L5R — Harmonisation documentaire et validation réelle : réalisées le 15 décembre 2026**
([FACE-038](./docs/architecture/face-decision-register.md), [rapport UX-L5R](./docs/ux/UX-L5R-rapport.md)). FACE-038
consolide FACE-015/026/031/035/036/037 : build standard inchangé ; dans le build d'évaluation `faceTest`, palier 1
(association automatique écrite dans le coffre, corrigeable, révocable, désactivable), palier 2 groupé par personne,
palier 3 sans association ; aucune qualification. UX-L5R : parcours complet exécuté sur Pixel 10a avec le moteur réel
(3 exécutions, 32/32 contrôles à la dernière) : paliers 16 / 9 / 8 sur 33 visages, corrections conservées à la
réanalyse (6/6, rejets 3/3), révocation et coffre vérifiés, aucune erreur ni plantage. Aucune anomalie bloquante ;
à traiter : relecture groupée sans vignette (A1), révocation sans confirmation (A2). Décision : **essais personnels
élargis possibles dans le build d'évaluation, par lots progressifs** ; redémarrage de l'application, volumes
au-delà de 26 photos et qualification des seuils non vérifiés. La phase 7ter reste ouverte.

**UX-L5R-FIX — Finalisation avant essais élargis : réalisée le 15 décembre 2026**
([rapport](./docs/ux/UX-L5R-FIX-rapport.md)). Relecture groupée avec vignettes, confirmation chiffrée avant
révocation et « Tout supprimer », textes de provenance et de résumé corrigés, persistance après fermeture complète
vérifiée conforme sur Pixel 10a (45/45 contrôles). Anomalie corrigée : après redémarrage, réimporter une photo déjà
indexée ne rétablissait pas sa copie de session, donc aucune réanalyse possible ; l'import la rattache désormais.
Aucun seuil, modèle ni moteur modifié. **Décision : build d'évaluation prêt pour des essais personnels élargis, par
lots progressifs** ; volumes au-delà de 26 photos et qualification des seuils non vérifiés. La phase 7ter reste ouverte.

**UX-L6 — Maquette simplifiée de l'identification : livrée le 15 décembre 2026, sans modification du code de l'application**
([fiche de conception](./docs/ux/ux-l6-maquette-identification.md), FACE-039). `prisme-aurore.html` complété : fiche membre
en écran plein, sous-écran Identification à une seule action principale, relecture « À confirmer » en grille de
vignettes, feuilles « Reconnaître » et « Autoriser cette analyse », fiche photo avec correction en un geste,
Recherche › Photos (recherche visuelle conservée dans Recherche), groupes et fusion, Accueil. **Enfants inclus dans la
cible avec accord du titulaire de l'autorité parentale (FACE-039)** : non implémenté, FACE-009/018 restent appliquées
dans le build d'évaluation, validation juridique requise. Prototype testé en navigateur (33 contrôles) ; kit exporté
inchangé. À valider avant toute implémentation ; source de photos persistante à instruire. La phase 7ter reste ouverte.

**Limites de l'audit :** mesures à 390 px en état vide, sans données photo ; écrans avec
données, mode sombre et autres largeurs non relevés ; aucun appareil réel.

**Critères de sortie :**

1. Décisions D-UX-1 à D-UX-6 consignées.
2. Lots UX-L1 à UX-L5 livrés avec tests ciblés, mesures avant/après et validation du
   responsable produit ; le lot Offres et Abonnement (anciennement nommé UX-L6 dans U-04, à ne pas confondre avec la
   maquette simplifiée UX-L6 du 15 décembre) vient après C-03B, C-05 et C-06. La refonte de l'application issue de la
   maquette UX-L6 est planifiée dans la phase 7quater.
3. Chaque fonction annoncée atteignable en deux appuis au plus depuis la navigation ou
   l'Accueil.
4. Démonstration, `RELEASE_NOTES.md`, `MAQUETTE_UI_MOBILE.md` et prototype Prisme Aurore
   alignés sur le produit réel ; aucune fonction `not-announced` ni promesse de partage.
5. Aucune permission, synchronisation ou transfert de données ajouté ; aucune
   requalification de la reconnaissance faciale.

### Phase 7quater — Refonte Famille, Identification et Recherche Photos (vers la maquette simplifiée)

- [ ] Phase atteinte

**Ouverte le 15 décembre 2026 — non démarrée.** Ce lot applique à l'application la maquette
[prisme-aurore.html](./docs/guide/prisme-aurore.html) complétée par UX-L6 ([fiche de conception](./docs/ux/ux-l6-maquette-identification.md)) :
fiche membre en écran plein, sous-écran Identification à une seule action principale, relecture « À confirmer » en grille
de vignettes, correction en un geste, Recherche › Photos. Elle **remplace le panneau d'identification actuel** (4 865 px
avec 4 membres en build d'évaluation, contre 1 707 px en standard) sans perdre les comportements validés par UX-L5R et
UX-L5R-FIX. **Aucun lot n'est commencé avant la validation de R0.**

**Règles de la phase :**

- Aucun seuil, modèle ni moteur n'est modifié (FACE-011, FACE-037/038 inchangés). Le build standard reste sans poids ni worker
  (`npm run check:face-isolation`).
- **Enfants (FACE-039) :** la refonte conçoit et intègre tous les éléments de la maquette, y compris statut Adulte/Enfant,
  pastille « Enfant » et accord du titulaire de l'autorité parentale (décision D-R8 de R0). Les garde-fous FACE-009/018 sont
  levés **après** la refonte, selon la section finale de cette phase : ils ne limitent pas le design, mais le traitement
  effectif d'un enfant (accord conçu, revue juridique, FACE-040) n'est activé et annoncé qu'à cette levée.
- Garder les repères `data-face-*` (ou les mapper explicitement) pour que le pilote `scripts/face-device-l5r.mjs` reste rejouable.
- Réutiliser le kit Aurore ; ne pas modifier les exports générés à la main (`assets/prisme/aurore-kit.css`, `aurore-icones.svg`) ;
  styles propres à l'application dans `styles.css`. Toute évolution du kit passe par `prisme-aurore.html` puis `export-aurore-kit.js`.
- Chaque fonction annoncée reste atteignable en deux appuis au plus depuis le dock ou l'Accueil ; 48 px, clavier, mouvement
  réduit, 320 à 1 366 px, mode sombre.
- Ne cocher un lot qu'avec ses preuves (tests ciblés, mesures avant/après à 390 px, essai sur Pixel 10a pour les lots
  d'identification). Ne rien cocher sur la seule base de la maquette.

**Ordre et chemin critique :** R0 → R1 → R2 → R3 → R4 → R5 (**le panneau actuel n'est retiré qu'une fois R3, R4 et R5 livrés
ensemble**, car il est aujourd'hui le seul moyen de créer une référence et de lancer une analyse) → R6 → R7 → R8 → R9 → R10 → R11.
R8 peut démarrer après R2 ; R9 après R3.

#### R0 — Valider la maquette et trancher les décisions préalables
- [x] Validé

- **Objectif :** figer la cible avant d'écrire du code.
- **Description :** consigner comme **cible de la refonte** l'ensemble des éléments présentés par la maquette
  [prisme-aurore.html](./docs/guide/prisme-aurore.html) et sa fiche [UX-L6](./docs/ux/ux-l6-maquette-identification.md), tels que
  définis, et les faire valider par le responsable produit. La refonte visuelle et fonctionnelle de l'interface porte sur la
  totalité de ces éléments ; les garde-fous (FACE-009/018, section « Levée du blocage ») sont levés **après** la refonte et ne
  restreignent pas le design livré.
  - **Famille :** « Ma famille » avec cartes de membres (portrait facultatif, pastille « Enfant », état d'identification
    « N photos reconnues » / « À configurer ») ; une carte ouvre la fiche membre ; section « Organiser » : Identification (badge
    du nombre à confirmer, pastille « Version d'évaluation »), Groupes, Fusionner des membres ; bouton d'ajout de membre.
  - **Fiche membre (écran plein) :** portrait, nom, Adulte/Enfant, groupes ; carte d'état (« Famili-IA reconnaît X » /
    « ne reconnaît pas encore X » avec action « Reconnaître X ») ; photos en trois onglets (Reconnues, Saisies par vous,
    Corrigées) en grille de vignettes, ouvrant la fiche photo ; Modifier la fiche ; Remplacer la photo de référence ;
    « Arrêter de reconnaître X » avec confirmation chiffrée ; rappel que le portrait n'est jamais utilisé pour reconnaître.
  - **Identification (sous-écran de Famille) :** une seule action principale selon l'état (Aucune référence → « Reconnaître une
    personne » ; Prêt à analyser → « Analyser N nouvelles photos » ; À confirmer → « Confirmer le groupe / les groupes » ; Tout
    est à jour → « Analyser de nouveau ») ; progression avec annulation ; trois chiffres (Reconnues / À confirmer / Non
    reconnues) ; « Relancer l'analyse » et « Annuler cette analyse » ; liste des personnes renvoyant aux fiches ; lien vers les
    réglages. Le sélecteur « Maquette · afficher l'état » est un outil de démonstration, hors produit.
  - **Feuille « Reconnaître » :** choix de la personne, **deux accords distincts** (celui de la personne ou, pour un enfant, du
    titulaire de l'autorité parentale ; puis celui de l'analyse de la photo de référence), choix de la photo de référence,
    « Terminer » désactivé tant que les accords et la photo manquent ; textes adaptés adulte/enfant ; la photo n'est pas copiée,
    seule une empreinte chiffrée reste sur l'appareil.
  - **Feuille « Autoriser cette analyse » :** périmètre (« Les nouvelles », « Un import… », « Ma sélection… »), quatre rappels
    (analyse sur l'appareil ; seules les personnes enregistrées sont reconnues ; photos d'enfants analysées avec l'autorisation
    du représentant ; correction, annulation et arrêt possibles), une case « J'autorise cette analyse. Mon accord ne vaut que
    pour cette fois » (FACE-003), bouton « Analyser N photos ».
  - **« À confirmer » :** regroupement par personne ; grille de vignettes, toutes les photos bonnes par défaut, on touche celles
    qui ne montrent pas la personne ; « Confirmer N photos · M écartées » ; « Aucune de ces photos n'est X » ; « Plus tard » ;
    état vide « Rien à confirmer ».
  - **Fiche photo et correction :** personnes avec provenance (Saisie par vous / Identifiée par Famili-IA / Corrigée) ;
    correction en un geste (« Ce n'est pas X » puis « C'est qui ? », autre membre ou « Une autre personne ») ; événement et lieu ;
    la correction prime sur les analyses futures.
  - **Recherche › Photos :** segments Documents / Photos ; filtres par personne et par origine ; recherche visuelle (Bêta)
    **conservée dans Recherche**, résultats présentés comme suggestions de classement ; couverture dite honnêtement (« N photos
    analysées sur M ») ; « Pourquoi cette photo ? » ouvre la fiche photo ; état vide explicite.
  - **Accueil :** bande « Souvenirs récents » et carte « N photos à confirmer » (build d'évaluation).
  - **Paramètres › Identification :** texte court, interrupteur « Identifier automatiquement » (désactivé : tout passe par
    « À confirmer »), « Tout supprimer » avec confirmation chiffrée, lien vers Famille, rappel de l'accord avant chaque analyse
    et de l'accord parental, état de disponibilité.
  - **Groupes et fusion :** écran Groupes (liste, création/modification par feuille, suppression sans effet sur personnes ni
    photos) ; feuille de fusion annonçant que photo de référence et autorisation ne sont pas reprises.
  - **Enfants (FACE-039) :** inclus dans la cible : statut Adulte/Enfant sur la fiche (son changement annule l'autorisation),
    pastille « Enfant », accord du titulaire de l'autorité parentale distinct de l'accord de chaque analyse, retrait avec même
    purge, disparition de la case « aucune photo ne montre de mineur ». Le design est livré avec la refonte ; la levée effective
    de FACE-009/018 (accord conçu, revue juridique, décision FACE-040) intervient ensuite, selon la section finale de la phase.
  - **Vocabulaire :** Reconnues / À confirmer / Non reconnues ; « Reconnaître » ; « Arrêter de reconnaître » ; « photo de
    référence » ; « image de la fiche » (le portrait).
- **Décisions à consigner :** D-R1 fiche membre en écran plein ; D-R2 Identification en sous-écran de Famille avec fiche par
  personne ; D-R3 vocabulaire ci-dessus ; D-R4 recherche visuelle conservée dans Recherche ; D-R5 accord d'analyse avant chaque
  analyse (pas d'accord par lot) ; **D-R6** « nouvelles photos » = photos jamais analysées par le moteur d'identification : une
  photo déjà analysée ne redevient pas nouvelle lorsqu'elle est réimportée, et une réanalyse globale reste possible par action
  explicite de l'utilisateur (R2) ; **D-R7** les propositions « Plus tard » sont persistantes : elles survivent au changement
  d'écran, à la fermeture et au redémarrage de l'application, et leurs groupes restent visibles dans l'espace Identification
  jusqu'à validation, correction ou rejet (R6) ; D-R8 enfants inclus dans le design de la refonte, garde-fous levés après elle.
  Les décisions D-R6 et D-R7 n'élargissent ni permission ni source ; leur stockage reste local, dans le coffre scellé, sans nom,
  photo ni score (R2, R6).
- **Fichiers impactés :** `docs/ux/ux-l6-maquette-identification.md`, `DEVELOPPEMENT_PLAN.md`.
- **Dépendances :** aucune.
- **Effort estimé :** XS (< 1 j.p.).
- **Critère d'acceptation :** tous les éléments ci-dessus sont consignés dans la fiche UX-L6 et dans ce plan ; décisions D-R1 à
  D-R8 explicites ; écarts « maquette / produit » de la fiche tous traités (réalisés dans un lot ou reportés explicitement).
- [x] Éléments de la maquette consignés comme cible de la refonte (Famille, fiche, Identification, feuilles, À confirmer, fiche photo, Recherche, Accueil, Paramètres, groupes/fusion, enfants)
- [x] Décisions D-R1 à D-R8 consignées (fiche plein écran ; hub sous Famille ; vocabulaire ; recherche visuelle dans Recherche ; accord avant chaque analyse ; « nouvelles photos » ; « Plus tard » persistant ; enfants dans le design)
- [x] Décision sur la notion de « nouvelles photos » (D-R6, voir R2) et sur la persistance de « Plus tard » (D-R7, voir R6)

#### R1 — Socle : routes, composants et accessibilité
- [x] Validé (tests ciblés réussis ; vérification multi-largeurs et thèmes reportée à la fin de R11 par décision du responsable)

- **Objectif :** disposer des routes et des composants communs avant les écrans.
- **Description :** ajouter les routes `#/famille/membre/<id>`, `#/famille/identification`, `#/famille/identification/a-confirmer`
  et `#/famille/groupes` (alias `#/famille` conservé), avec retour, focus sur le titre et dock « Famille » actif ; extraire les
  composants réutilisables : carte d'action (état), pastille de provenance (Saisie par vous / Corrigée / Identifiée par
  Famili-IA), grille de vignettes sélectionnables, feuille de confirmation destructive avec décompte (existe déjà dans
  `face-experimental-view.js`), onglets de photos. Ajouter les composants manquants au prototype/kit uniquement s'ils sont
  réutilisés ailleurs.
- **Fichiers impactés :** `app.js` (routage `showView`, hash), `index.html`, `styles.css`, nouveaux modules d'interface
  (`family-member-view.js`, `identification-view.js`, `ui-sheets.js`), `tests/e2e/family-portrait.spec.js`, `tests/e2e/application.spec.js`.
- **Dépendances :** R0.
- **Effort estimé :** M (3–5 j.p.).
- **Critère d'acceptation :** routes atteignables au clavier et par le dock, retour et focus corrects, anciens liens valides,
  composants documentés dans le kit ; aucune requête réseau ni permission ajoutée.
- [x] Routes et alias, avec tests Playwright (`tests/e2e/family-routes.spec.js`, `tests/family-routes.test.js` : 3 + 5 tests ciblés réussis le 15 décembre 2026)
- [x] Composants communs (carte d'action, provenance, grille de vignettes, onglets, feuille destructive) : `ui-components.js`, `ui-sheets.js`, documentés dans `docs/guide/kit-aurore.md`
- [ ] Vérification 320 / 390 / 820 px, clair et sombre : **reportée à la passe de tests ciblés de fin de R11** (décision du responsable, 15 décembre 2026 ; seuls 320 et 390 px ont été exercés par les tests de R1)
- **Décision de pilotage (15 décembre 2026) :** aucune exécution de test pendant R2 à R10 ; une passe de tests ciblés a lieu à la fin de R11. Les tests de ces lots sont écrits mais non exécutés tant que cette passe n'a pas eu lieu ; aucun de leurs critères ne doit être présenté comme vérifié avant elle.

#### R2 — Couche de présentation de l'identification (sans interface)
- [x] Validé (52 tests unitaires ciblés réussis le 15 décembre 2026)

- **Objectif :** séparer la logique d'état de l'affichage pour que les écrans restent simples et testables.
- **Description :** créer un module sans DOM qui dérive l'état du hub (`none` / `ready` / `review` / `done` / `running`), les
  trois compteurs, l'action principale proposée et les textes (singulier/pluriel) à partir de la session
  (`getMemberStatuses`, `getLastAnalysis`, `getReviewGroups`, `listAssociations`, `describeWithdrawal`). Définir « nouvelles
  photos » (D-R6) : les photos **jamais analysées** par le moteur d'identification ; une photo déjà analysée ne redevient pas
    nouvelle lorsqu'elle est réimportée (reconnue par son empreinte SHA-256). Conserver pour cela, **dans le coffre scellé**,
    uniquement l'empreinte des photos déjà analysées (aucun nom, aucune photo, aucun score). Une réanalyse globale reste possible
    par action explicite de l'utilisateur (« Relancer l'analyse »). Exposer le périmètre d'analyse
  (nouvelles / un import / sélection) sans cases par photo par défaut. **Aucun changement du moteur ni des seuils.**
- **Fichiers impactés :** `identification-state.js` (nouveau), `face-experimental-integration.js` (lecture seule + liste des
    photos analysées), `face-vault.js` / `face-vault-schema.js` (champ facultatif, sans nouvelle version de schéma si
  possible), `tests/identification-state.test.js` (nouveau), `tests/face-vault.test.js`.
- **Dépendances :** R0.
- **Effort estimé :** M (3–5 j.p.).
- **Critère d'acceptation :** quatre états + état « en cours » dérivés de façon déterministe ; compteurs égaux à ceux du résumé
  d'analyse ; empreintes des photos analysées purgées par « Tout supprimer » et par la révocation de la dernière personne ;
  aucune donnée nominative ajoutée au coffre.
- [x] Module d'état et textes, avec tests
- [x] « Nouvelles photos » (D-R6 : jamais analysées, réimport sans effet, réanalyse globale explicite) : stockage minimal, purge, tests coffre
- [x] Périmètre d'analyse (nouvelles / un import / sélection) sans cases par photo par défaut (logique ; l'interface arrive avec R5)
- **État d'avancement (15 décembre 2026) :** implémenté et vérifié par `node --test tests/family-routes.test.js tests/identification-state.test.js tests/face-vault.test.js tests/face-experimental-integration.test.js` (52 réussis, 0 échec). `identification-state.js` (état, compteurs, textes, périmètre), empreintes SHA-256 scellées dans le coffre (`face-vault.js`, champ facultatif `analyzed`, schéma inchangé), session (`getAnalyzedPhotoHashes`, `forgetAnalyzedPhotos`), tests dans `tests/identification-state.test.js`, `tests/face-vault.test.js`, `tests/face-experimental-integration.test.js`. Les empreintes sont aussi purgées quand la dernière référence disparaît. Limite : une personne enregistrée après une analyse n'a pas vu les photos déjà analysées, qui restent « non nouvelles » ; la réanalyse globale (action « Analyser de nouveau », périmètre `all`, après `forgetAnalyzedPhotos`) les reprend.

#### R3 — Famille et fiche membre en écran plein
- [ ] Validé

- **Objectif :** faire de Famille le point d'entrée lisible et de la fiche membre le lieu des actions par personne.
- **Description :** Famille : cartes de membres avec état (« N photos reconnues », « À configurer »), ligne Identification avec
  badge du nombre à confirmer, lignes Groupes et Fusionner ; **supprimer le panneau d'identification de cette vue** (au
  moment indiqué par l'ordre de la phase). Fiche membre : portrait, nom, groupes, carte d'état, trois onglets de photos
  (Reconnues, Saisies par vous, Corrigées) en grille de vignettes avec pagination progressive, Modifier la fiche,
  Remplacer la photo de référence, Arrêter de reconnaître (confirmation chiffrée existante), message « le portrait n'est pas
  la référence ». Groupes et fusion deviennent des écrans/feuilles (le message de fusion annonce dès le début que référence
  et autorisation ne sont pas reprises).
- **Fichiers impactés :** `index.html`, `app.js` (`renderFamilyMembers`, groupes, fusion), `family-member-view.js`,
  `face-experimental-view.js` (extraction), `styles.css`, `tests/e2e/family-portrait.spec.js`, `tests/e2e/family.spec.js`.
- **Dépendances :** R1, R2.
- **Effort estimé :** L (6–10 j.p.).
- **Critère d'acceptation :** Famille ≤ 1 800 px à 390 px avec 4 membres (mesure avant : 1 707 px standard, 4 865 px évaluation) ;
  fiche atteignable en un appui depuis la carte ; aucune fonction retirée ; onglets conformes aux provenances du coffre.
- [x] Écran Famille (cartes avec état, lignes Identification / Groupes ; « Fusionner » reste sur chaque carte)
- [x] Fiche membre (état, onglets de photos, actions)
- [x] Groupes et fusion en écrans/feuilles ; message de fusion anticipé
- [ ] Mesures avant/après et tests Playwright : tests Playwright réussis (15 specs, 15 réussis le 15 décembre 2026) ; **mesure à 390 px (≤ 1 800 px avec 4 membres) non faite**
- **État d'avancement (15 décembre 2026) :** implémenté ; tests ciblés R1 à R3 réussis (`family-routes`, `family-member`, `family`, `family-portrait` : 15 réussis). Reste la mesure à 390 px avant de cocher « Validé ». Livré : cartes cliquables vers `#/famille/membre/<id>` avec état « À configurer » / « N photos reconnues » (build d'évaluation), fiche en écran plein (`family-member-view.js` : portrait, groupes, carte d'état, onglets Reconnues / Saisies par vous / Corrigées en grille paginée par 24, Modifier, Remplacer la référence, Arrêter de reconnaître avec confirmation chiffrée), section « Organiser » (Identification en build d'évaluation avec badge, Groupes), écran Groupes (identifiants conservés), message de fusion placé avant les conflits. Tests : `tests/e2e/family-member.spec.js`, `tests/identification-state.test.js`, specs `family*.spec.js` adaptées.
- **Reporté explicitement :** (1) la ligne « Fusionner des membres » de la maquette n'est pas ajoutée : « Fusionner » reste sur chaque carte (aucune fonction retirée) ; (2) « Reconnaître » et « Remplacer la photo de référence » ouvrent le panneau d'identification actuel (feuille dédiée en R4) ; la ligne Identification y mène aussi jusqu'à R5 (`IDENTIFICATION_HUB_READY`) ; (3) le panneau d'identification n'est pas supprimé de Famille avant R3 + R4 + R5 (règle d'ordre de la phase) ; (4) statut Adulte/Enfant : non ajouté (D-R8, activation après la levée FACE-009/018) ; (5) « Arrêter de reconnaître » utilise le retrait d'autorisation existant (`withdrawProfile`, FACE-028) : la personne devra être autorisée à nouveau.

#### R4 — Parcours « Reconnaître une personne »
- [ ] Validé

- **Objectif :** ramener la création d'une référence à une feuille de quatre appuis environ.
- **Description :** feuille unique : choix de la personne, **deux accords distincts** (accord de la personne, puis accord de la
  photo), choix de la photo de référence parmi les photos importées (vignettes) ou un fichier, « Terminer » ; remplacement de
  la référence depuis la fiche. Intégrer les textes et le statut Adulte/Enfant de la maquette (accord du titulaire de l'autorité
    parentale pour un enfant, D-R8). Conserver les contrôles existants : exactement un visage détecté (FACE-021), création avant
    suppression de l'ancienne référence ; les contrôles « profil adulte déclaré » et « aucune personne mineure » restent actifs
    dans le moteur jusqu'à la levée FACE-009/018 (section finale), sans limiter le design. Les messages d'erreur disent quoi faire (aucun visage, plusieurs visages).
- **Fichiers impactés :** `identification-view.js`, `face-experimental-view.js`, `face-experimental-integration.js`
  (inchangé sauf appels), `index.html`, `styles.css`, `tests/e2e/face-*.spec.js`.
- **Dépendances :** R1, R2, R3.
- **Effort estimé :** M (3–5 j.p.).
- **Critère d'acceptation :** création, remplacement et suppression de référence conformes aux tests UX-L5R (2.1 à 2.5) ;
  boutons désactivés tant que les accords ou la photo manquent ; aucun octet de photo conservé.
- [ ] Feuille « Reconnaître » (accords, photo, terminer)
- [ ] Remplacement et suppression de la référence depuis la fiche
- [ ] Messages d'erreur actionnables
- **État d'avancement (15 décembre 2026) :** implémenté, **tests écrits mais non exécutés** (passe ciblée en fin de R11) ; aucune case cochée. `face-recognize-sheet.js` : feuille unique (personne, accord de la personne puis accord d'analyse de la photo, confirmation « aucune personne mineure » conservée jusqu'à la levée FACE-009/018, photo de référence parmi les photos importées en vignettes ou fichier, « Terminer » désactivé tant qu'il manque un accord ou la photo) ; l'accord d'analyse coché vaut accord de la tâche (FACE-003, consommé une fois, libéré en cas d'échec) ; contrôles du moteur inchangés (profil adulte déclaré, un seul visage FACE-021, création avant suppression) ; messages d'erreur actionnables (`describeReferenceFailure`) ; boutons « Reconnaître » / « Remplacer la photo de référence » de la fiche branchés sur la feuille ; suppression depuis la fiche par « Arrêter de reconnaître » (R3). Le panneau actuel garde création/analyse jusqu'à R5. Tests : `tests/e2e/face-recognize-sheet.spec.js` (session factice), `tests/identification-state.test.js`.

#### R5 — Hub Identification et « Analyser mes photos » (et retrait du panneau actuel)
- [ ] Validé

- **Objectif :** une seule action principale par état et un accord clair avant chaque analyse.
- **Description :** sous-écran Identification : carte d'action selon l'état, progression avec annulation, résumé en trois
  chiffres (Reconnues / À confirmer / Non reconnues), Relancer, Annuler cette analyse (retire seulement les identifications
  automatiques de l'analyse), liste des personnes renvoyant à leur fiche, accès aux réglages. Feuille « Autoriser cette analyse »
  (périmètre, rappels dont celui des enfants, une case, accord valable pour cette analyse seulement ; la case « aucune personne
    mineure » est remplacée par le texte de la maquette, son retrait effectif dans le moteur suivant la levée FACE-009/018). Les paliers 1, 2 et 3 sont réutilisés tels quels. **Retirer le panneau actuel de
  Famille** dans ce lot, avec R3 et R4.
- **Fichiers impactés :** `identification-view.js`, `face-experimental-view.js` (suppression du panneau), `app.js`, `index.html`,
  `styles.css`, `face-consent.js` (textes de l'accord), `index.html` (dialogue d'accord), `tests/e2e/face-consent.spec.js`.
- **Dépendances :** R1, R2, R3, R4.
- **Effort estimé :** L (6–10 j.p.).
- **Critère d'acceptation :** analyse complète depuis le nouvel écran en trois appuis après la configuration ; résumé identique
  aux compteurs de la session ; annulation et relance fonctionnelles ; **plus aucun panneau d'identification dans Famille** ;
  pilote `face-device-l5r.mjs` adapté et rejoué sur Pixel 10a (voir R11).
- [ ] Hub (carte d'action, progression, résumé, relancer, annuler l'analyse)
- [ ] Feuille « Autoriser cette analyse »
- [ ] Retrait du panneau actuel et des styles associés
- [ ] Essai rapide sur Pixel 10a (références + analyse) avant de poursuivre
- **État d'avancement (15 décembre 2026) :** implémenté, **tests écrits mais non exécutés** (passe ciblée en fin de R11) ; aucune case cochée, aucun essai Pixel. Livré : `face-identification.js` (remplace `face-experimental-view.js`, supprimé) monté dans l'écran `#/famille/identification` ; hub (`identification-view.js` : carte d'action par état, progression avec annulation, trois chiffres, Relancer, Annuler cette analyse, personnes renvoyant aux fiches, réglages : identification automatique et « Tout supprimer » avec confirmation chiffrée) ; feuille « Autoriser cette analyse » (`face-analyze-sheet.js` : Les nouvelles / Un import / Ma sélection, rappels, accord valable une fois = accord de la tâche FACE-003, confirmation « aucune personne mineure » conservée jusqu'à la levée) ; panneau d'identification retiré de Famille (création de référence, liste à cases, résumé et styles associés supprimés) ; `IDENTIFICATION_HUB` : la ligne de Famille mène à l'écran ; hors build d'évaluation l'écran indique que la fonction n'est pas disponible. Les paliers et le moteur sont inchangés. Tests : `tests/e2e/face-hub.spec.js`, `tests/e2e/family-member.spec.js`.
- **Provisoire jusqu'à R6/R7 :** les sections « À relire » (cases) et « Photos identifiées » (correction groupée) restent sous le hub pour ne retirer aucune fonction ; l'action « Confirmer le groupe » y fait défiler. **Pilote `scripts/face-device-l5r.mjs` et `face-device-w3.mjs` non adaptés** : leurs repères du panneau supprimé (création de référence, liste de photos à cocher) n'existent plus ; à mapper en R10/R11. Le réglage automatique et « Tout supprimer » rejoignent Paramètres en R9.

#### R6 — « À confirmer » : relecture groupée en grille
- [ ] Validé

- **Objectif :** valider un groupe d'un geste, en voyant les photos.
- **Description :** écran par personne : grille de vignettes (vignette locale de la photo, comme `reviewPreview`), toutes les
  photos bonnes par défaut, on touche celles qui ne montrent pas la personne, bouton « Confirmer N photos · M écartées »,
  « Aucune de ces photos n'est … », « Plus tard » (D-R7) : les propositions « Plus tard » sont **persistantes** et conservées dans le
    coffre scellé (empreinte de la photo, numéro de visage, personne, niveau de confiance ; **aucun score**) ; elles survivent au
    changement d'écran, à la fermeture et au redémarrage, et leurs groupes restent visibles dans l'espace Identification jusqu'à
    validation, correction ou rejet. Les
  écartées sont enregistrées comme rejets (priment sur les analyses futures).
- **Fichiers impactés :** `identification-view.js`, `face-experimental-integration.js` (`getReviewGroups`, `confirmGroup`,
  persistance des propositions), `face-vault*.js`, `styles.css`, `tests/face-experimental-integration.test.js`, `tests/e2e/`.
- **Dépendances :** R2, R5.
- **Effort estimé :** M (3–5 j.p.).
- **Critère d'acceptation :** deux appuis pour confirmer un groupe sans exception ; vignettes chargées sans débordement ; rejets
  non reproposés après réanalyse (tests UX-L5R 6.1 à 6.4) ; comportement après fermeture et redémarrage conforme à D-R7 (groupes « Plus tard » toujours visibles dans Identification).
- [ ] Grille de vignettes et confirmation de groupe
- [ ] « Plus tard » et état vide
- [ ] Persistance des propositions (D-R7, retenue) avec tests et purge
- **État d'avancement (15 décembre 2026) :** implémenté, **tests écrits mais non exécutés** (passe ciblée en fin de R11) ; aucune case cochée. Livré : écran `#/famille/identification/a-confirmer` (`identification-review-view.js`) : grille de vignettes par personne, toutes les photos bonnes par défaut, vignette touchée = écartée, bouton « Confirmer N photos · M écartées » (devient « Aucune de ces photos n'est X » si tout est écarté), lien « Aucune de ces photos n'est X », « Plus tard », état vide « Rien à confirmer » ; les écartées sont enregistrées comme rejets (priment sur les analyses futures) ; l'action du hub y mène ; les sections « À relire » à cases sont supprimées. Persistance D-R7 : bloc scellé facultatif `pending` du coffre (empreinte de la photo, numéro de visage, personne, confiance ; **aucun score** ni nom de photo), remplacé par photo à chaque analyse, retiré à la confirmation, au rejet ou à la correction, purgé avec le profil, « Tout supprimer » et la dernière référence ; relu au montage (`restorePending`) : les groupes restent dans Identification après changement d'écran, fermeture et redémarrage. Limite : après redémarrage, un groupe dont la photo n'est plus dans l'inventaire de la session reste listé sans aperçu (FACE-032) ; il peut être confirmé ou écarté. Tests : `tests/face-vault.test.js`, `tests/face-experimental-integration.test.js`, `tests/e2e/face-hub.spec.js`.

#### R7 — Fiche photo et correction en un geste
- [ ] Validé

- **Objectif :** corriger depuis la photo en trois appuis, sans les trois boutons de l'ancien écran.
- **Description :** feuille « Fiche photo » (remplace le détail de photo et l'association) : personnes avec provenance, date et
  confiance (une seule phrase), « Ce n'est pas [personne] » puis « C'est qui ? » (autre membre ou personne non enregistrée),
  correction prioritaire sur les analyses futures, événement et lieu saisis, rappel « ce n'est pas l'original ». Réutiliser
  `correctAssociations`, `removeAssociation` et l'annotation manuelle existante (source de vérité, FACE-027).
- **Fichiers impactés :** `index.html` (`photo-detail-dialog`, `photo-annotations-dialog`), `app.js`, `family-memory-presentation.js`
  (`describeFaceProvenance`), `styles.css`, `tests/e2e/moments-life.spec.js`, `tests/e2e/assistant-memory.spec.js`.
- **Dépendances :** R1, R2.
- **Effort estimé :** M (3–5 j.p.).
- **Critère d'acceptation :** correction en trois appuis ; une annotation manuelle n'est jamais modifiée par l'identification ;
  mêmes libellés de provenance dans Famille, Recherche et Assistant.
- [ ] Fiche photo (provenance, correction en un geste)
- [ ] Fusion des deux dialogues existants sans perte d'annotation
- [ ] Tests de non-régression Recherche / Assistant
- **État d'avancement (15 décembre 2026) :** implémenté, **tests écrits mais non exécutés** (passe ciblée en fin de R11) ; aucune case cochée. Livré : `#photo-detail-dialog` devient la « Fiche photo » unique (le dialogue `#photo-annotations-dialog` est supprimé ; « Corriger les annotations » ouvre la fiche sur le formulaire, annotations manuelles et leurs identifiants inchangés) : section « Personnes » avec provenance par personne (Saisie par vous / Identifiée par Famili-IA / Corrigée, une phrase avec date et confiance), « Ce n'est pas X » puis « C'est qui ? » (autre membre autorisé ou « Une autre personne ») : toucher la bonne personne corrige aussitôt, soit photo → « Ce n'est pas » → personne ; correction via `correctAssociations` (prime sur les analyses futures, annotations manuelles jamais modifiées), rappel « Ce n'est pas l'original », événement et lieu saisis. Module `photo-sheet-view.js`. Specs adaptées : `moments-life`, `application`, `premium-access`, `family-member` ; nouveau cas dans `face-hub.spec.js`. Hors build d'évaluation, seules les personnes saisies sont listées (aucune correction). La section « Photos identifiées » du hub (correction groupée) est conservée ; à réexaminer en R10.

#### R8 — Recherche › Photos
- [ ] Validé

- **Objectif :** rendre la mémoire familiale visible dans Recherche sans la charger.
- **Description :** segments « Documents / Photos » ; le segment Photos reprend les résultats de mémoire familiale avec filtres
  personne et **Origine** (Saisies par vous / Identifiées / Corrigées, prévu mais non réalisé en UX-L5) ; la **recherche
  visuelle reste dans Recherche** (option Bêta du segment Photos, une ligne d'état du modèle, résultats présentés comme
  suggestions de classement) ; la couverture est dite honnêtement (« N photos analysées sur M ») ; sortir de la production le POC
  de recherche visuelle et les pistes sémantiques sans valeur utilisateur (build de test seulement) ; un résultat ouvre la fiche
  photo (R7).
- **Fichiers impactés :** `index.html`, `app.js` (vue Recherche), `family-memory-service.js` (filtre d'origine),
  `family-memory-presentation.js`, `visual-embeddings.js` (inchangé), `styles.css`, `tests/e2e/moments-life.spec.js`,
  `tests/e2e/visual-search.spec.js`.
- **Dépendances :** R2 (compteurs), R7 pour la fiche photo.
- **Effort estimé :** L (6–10 j.p.).
- **Critère d'acceptation :** Recherche à vide ≤ 450 px ; filtres personne × origine corrects (tests unitaires et Playwright) ;
  aucune requête réseau ajoutée ; recherche visuelle inchangée fonctionnellement.
- [ ] Segments et filtres (personne, origine)
- [ ] Recherche visuelle (Bêta) intégrée au segment Photos
- [ ] Couverture et textes d'absence de résultat
- [ ] POC et pistes sémantiques retirés du build de production
- **État d'avancement (15 décembre 2026) :** implémenté, **tests écrits mais non exécutés** (passe ciblée en fin de R11) ; aucune case cochée, aucune mesure de la hauteur de Recherche à vide (≤ 450 px). Livré : segments « Documents / Photos » (Photos par défaut absent : Documents) ; segment Photos : pastilles personne et origine (Toutes / Saisies par vous / Identifiées / Corrigées ; seules « Toutes » et « Saisies par vous » sans identification), résultats de la mémoire familiale (même service), recherche visuelle Bêta affichée dans ce segment avec sa ligne d'état, couverture « N photos analysées sur M » (build d'évaluation) ou « N photos indexées » (standard), résultat → fiche photo (R7). Service : filtre `origin` (`manual`, `identified`, `corrected`) seul ou croisé avec une personne, sans changer la classification des droits. Une question sur des photos tapée dans Documents ouvre Photos ; des photos trouvées avec des documents sont signalées par « N photos correspondantes dans Photos ». POC de vision (`vision-test`) et pistes sémantiques (`DEV` / `semantic-test`) étaient déjà exclus de la production : vérifié, non modifié. Tests : `tests/family-memory-service.test.js`, `tests/photo-search-segment.test.js`, `tests/e2e/photos-segment.spec.js`. Limite : les filtres du segment ne s'appliquent qu'aux recherches interprétées par la mémoire familiale ou sans texte ; une recherche texte documentaire classique les ignore.

#### R9 — Accueil, Paramètres et nettoyages
- [ ] Validé

- **Objectif :** aligner les écrans périphériques sur la maquette.
- **Description :** Accueil : bande « Souvenirs récents » et carte « N photos à confirmer » (build d'évaluation seulement) ;
  Paramètres › Identification : texte ≤ 150 mots, interrupteur « Identifier automatiquement », « Tout supprimer » avec
  confirmation chiffrée, lien vers Famille ; Foyer : retirer « Profil et famille » ; Importer : regrouper « autres façons » et
  « formats » ; Vos données : séparer bilan, sources et inventaire ; barre latérale web : libellés « Foyer » et « Rappels »
  identiques au mobile ; textes de Paramètres › Données et confidentialité ramenés au budget.
- **Fichiers impactés :** `index.html`, `app.js`, `styles.css`, `tests/e2e/settings-structure.spec.js`,
  `tests/e2e/application.spec.js`, `tests/e2e/device-degraded.spec.js`.
- **Dépendances :** R3, R5.
- **Effort estimé :** M (3–5 j.p.).
- **Critère d'acceptation :** mesures à 390 px conformes aux budgets de UX-L2 (racine Paramètres 1 écran ; rubriques ≤ 150 mots) ;
  aucune fonction retirée ; build standard sans carte ni texte d'identification non disponible.
- [ ] Accueil (Souvenirs récents, carte à confirmer)
- [ ] Paramètres › Identification et « Tout supprimer »
- [ ] Foyer, Importer, Vos données, barre latérale web
- **État d'avancement (15 décembre 2026) :** implémenté, **tests écrits mais non exécutés** (passe ciblée en fin de R11) ; aucune case cochée, aucune mesure à 390 px (budgets UX-L2). Livré : Accueil : bande « Souvenirs récents » (six photos locales les plus récentes, ouvrant la fiche photo ; « Tout voir » mène à Recherche › Photos) et carte « N photos à confirmer » (build d'évaluation seulement, jamais sans proposition en attente) ; Paramètres › Identification : texte réduit (≤ 150 mots, vérifié par test), interrupteur « Identifier automatiquement » et « Tout supprimer » avec confirmation chiffrée (build d'évaluation, déplacés depuis le hub), lien vers Famille ; Foyer : ligne « Profil et famille » retirée (le profil reste atteint par Paramètres) ; Importer : « autres façons » et « formats » réunis dans une rubrique repliée ; Vos données : bilan, Sources et Inventaire en blocs distincts (identifiants conservés) ; barre latérale web : « Foyer » et « Rappels » ; Paramètres › Données et confidentialité : textes resserrés (≤ 150 mots, vérifié par test). Tests : `tests/e2e/home-settings-cleanup.spec.js`, `settings-structure.spec.js` et `application.spec.js` adaptés. Hors périmètre non modifié : la rubrique Mémoire familiale et la visite guidée (R10).

#### R10 — Démonstration, documentation et tests
- [ ] Validé

- **Objectif :** que le produit, la démonstration et la documentation disent la même chose.
- **Description :** mettre à jour la visite guidée (scènes Famille et Identification), `MAQUETTE_UI_MOBILE.md`,
  `RELEASE_NOTES.md`, `CLAUDE.md`, `docs/guide/kit-aurore.md`, le prototype si l'application s'en écarte, le pilote
  `face-device-l5r.mjs` (repères et parcours) et la documentation des tests ; compléter les specs Playwright de bout en bout
  (parcours Famille, Identification, À confirmer, Recherche › Photos) avec un coffre simulé.
- **Fichiers impactés :** `onboarding.js`, `docs/guide/*`, `docs/ux/*`, `MAQUETTE_UI_MOBILE.md`, `RELEASE_NOTES.md`, `CLAUDE.md`,
  `scripts/face-device-l5r.mjs`, `tests/e2e/`.
- **Dépendances :** R3 à R9.
- **Effort estimé :** M (3–5 j.p.).
- **Critère d'acceptation :** `node --test tests/*.test.js *.test.js` et les specs ciblées passent ; `export-aurore-kit.js --check`
  réussi ; les textes décrivent l'état réellement livré, y compris pour les enfants tant que leur levée n'est pas faite.
- [ ] Visite guidée et textes produit
- [ ] Documentation (kit, maquette mobile, notes de version, CLAUDE.md)
- [ ] Specs de bout en bout et pilote Pixel adaptés

- **État d'avancement (15 décembre 2026) :** partiellement livré, **tests écrits mais non exécutés**, aucune case cochée. Fait : visite guidée (scène Identification : « À confirmer » ; récapitulatif : Paramètres au lieu de « Profil et famille »), `MAQUETTE_UI_MOBILE.md`, `RELEASE_NOTES.md`, `CLAUDE.md` ; nouveau cas dans `application.spec.js` pour la visite ; les specs R3–R9 couvrent déjà Famille, Identification, À confirmer, Recherche › Photos. **Non fait : le pilote `scripts/face-device-l5r.mjs` n'est pas remappé** (il porte seulement un avertissement listant les nouveaux repères) ; `docs/guide/kit-aurore.md` non modifié (aucun changement de composant) ; `export-aurore-kit.js --check` non lancé.
#### R11 — Validation sur appareil et clôture de la phase
- [ ] Validé

- **Objectif :** prouver que le nouveau parcours fonctionne avec le moteur réel.
- **Description :** rejouer sur Pixel 10a, build d'évaluation, le parcours complet de UX-L5R/UX-L5R-FIX avec les nouveaux écrans
  (références, analyse, paliers, À confirmer, corrections, réanalyse, révocation, redémarrage) ; mesurer Famille, Recherche,
  Identification avant/après ; accessibilité (clavier, TalkBack), 320 / 820 px, mode sombre ; comparer le nombre d'appuis aux
  estimations de la maquette. Consigner commandes, versions, appareil, résultats, anomalies et limites dans un rapport
  `docs/ux/UX-R-rapport.md`. Données de test effacées de l'appareil après l'essai ; aucune photo, aucun nom, aucune empreinte
  versés au dépôt.
- **Fichiers impactés :** `docs/ux/UX-R-rapport.md` (nouveau), `docs/validation/ux-r-pixel-10a.json` (nouveau).
- **Dépendances :** R3 à R10.
- **Effort estimé :** M (3–5 j.p.).
- **Critère d'acceptation :** tous les contrôles du pilote adapté passent ; aucune anomalie bloquante ; réponse explicite à :
  « les nouveaux écrans sont-ils au moins aussi sûrs et complets que le panneau remplacé ? ».
- [ ] Pilote rejoué sur Pixel 10a, tous contrôles réussis
- [ ] Mesures avant/après, accessibilité, 320 / 820 px, mode sombre
- [ ] Rapport consigné et plan mis à jour

**Critères de sortie de la phase :**

1. Lots R0 à R11 validés avec leurs preuves.
2. Famille, Identification, À confirmer, fiche photo et Recherche › Photos conformes à la maquette validée ; panneau actuel supprimé.
3. Aucun seuil, modèle ni moteur modifié ; build standard inchangé ; aucune permission ni synchronisation ajoutée.
4. Les éléments « enfants » de la maquette sont intégrés au design ; leur traitement effectif n'est activé et annoncé que lorsque
   la section suivante est close.

#### Levée du blocage « mineurs » (FACE-009 / FACE-018 → FACE-039)

**État : non en vigueur.** FACE-039 est une cible de conception. Tant que cette section n'est pas close, FACE-009 et FACE-018
s'appliquent dans le build d'évaluation : les enfants ne sont pas pris en charge (case « aucune personne mineure » avant chaque
tâche, exclusion des profils mineurs de l'identification), l'écran Paramètres › Identification le dit, et aucune photo réelle
d'enfant n'est utilisée. La levée exige : **un mécanisme d'accord conçu et implémenté, une validation juridique (autorité
parentale, information de l'enfant, base légale, conservation) et la décision du responsable produit.** FACE-034 ne couvre que
des adultes : les essais sur des photos réelles d'enfants demandent une **autorisation séparée**.

Cette section peut être menée en parallèle de R0 à R11 pour les étapes de conception et juridiques ; **M4 à M8 ne commencent
qu'après M3.**

##### M0 — Cadrer la levée
- [ ] Validé

- [ ] Confirmer le périmètre : enfants de la famille de l'utilisateur, traitement strictement local, aucune diffusion
- [ ] Lister les décisions à prendre et leurs responsables (produit, conseil juridique, DPO, sécurité)
- [ ] Interdire explicitement l'usage de photos réelles d'enfants avant M6 (aucun essai, aucun corpus)

##### M1 — Concevoir le mécanisme d'accord
- [ ] Validé

- [ ] Qui donne l'accord : titulaire de l'autorité parentale ; cas de plusieurs titulaires, de désaccord et de tiers (grands-parents, garde partagée)
- [ ] Information adaptée : texte pour le titulaire et, selon l'âge, pour l'enfant (finalité, local, retrait, conservation)
- [ ] Preuve minimale conservée localement (statut, version de l'information, date, portée, type de titulaire déclaré) sans donnée biométrique ; évolution du schéma d'autorisation (`FACE-019` n'autorise aujourd'hui que `status`, `noticeVersion`, `timestamp`)
- [ ] Cycle de vie : retrait à tout moment avec la même purge (FACE-028), passage à la majorité (renouvellement de l'accord par la personne devenue adulte), changement de statut Adulte/Enfant (l'autorisation est annulée)
- [ ] Distinction maintenue entre accord de la personne, accord de l'enfant selon son âge et accord d'analyse avant chaque analyse (FACE-003)
- [ ] Spécification d'interface (feuille « Reconnaître » enfant, fiche, Paramètres) alignée sur la maquette UX-L6
- [ ] Décision sur les enfants dont l'apparence change (remplacement de la photo de référence, durée de validité d'une référence)

##### M2 — Validation juridique et protection des données
- [ ] Validé

- [ ] Dossier remis à un conseil qualifié / DPO : FACE-039, M1, `docs/compliance/E6/Rgpd/face-data-lifecycle.md`, cycle de vie, textes d'information
- [ ] Avis écrit sur : autorité parentale et capacité à consentir, base légale, information de l'enfant selon son âge, durée de conservation, droits (accès, retrait, effacement), traitement purement domestique
- [ ] Mise à jour de l'AIPD (`docs/compliance/E6/Rgpd/`) pour les données de mineurs ; mesures complémentaires éventuelles
- [ ] Conditions éventuelles de l'avis traduites en exigences testables
- [ ] **Aucune interprétation juridique n'est tenue pour acquise par ce plan, par l'équipe de développement ni par un test**

##### M3 — Décision du responsable produit
- [ ] Validé

- [ ] Décision écrite de lever FACE-009/018 pour le build d'évaluation, avec la portée exacte (qui, quels builds, quelles limites)
- [ ] Nouvelle décision **FACE-040** au registre (remplace FACE-009/018 comme règle en vigueur, précise FACE-039) ; version du registre incrémentée
- [ ] Décision sur la diffusion : aucune extension au build standard ni à une diffusion générale par cette décision
- [ ] Point de départ de M4 consigné ; si l'avis M2 est défavorable ou conditionnel, retour à M1

##### M4 — Implémenter le mécanisme d'accord (synthétique seulement)
- [ ] Validé

- [ ] Modèle de membre : statut Adulte / Enfant explicite (la date de naissance reste facultative) ; migration sans perte
- [ ] Autorisation : champs ajoutés au schéma (`face-profile-references.js`, `state.js`) avec rejet de toute autre clé ; versionnage de l'information
- [ ] Remplacer l'exclusion des mineurs (`isDeclaredMinor`, `requireAdultMember`, case « aucune personne mineure ») par le contrôle d'accord de M1 dans `face-experimental-integration.js`, `face-experimental-view.js`, `face-consent.js` ; **le build standard reste inchangé**
- [ ] Interface : statut Adulte/Enfant sur la fiche, feuille « Reconnaître » enfant, texte de la feuille d'analyse, Paramètres, visite guidée
- [ ] Passage à la majorité et changement de statut : autorisation annulée et à renouveler
- [ ] Révocation d'un enfant : même purge que pour un adulte (références, identifications, corrections, empreintes d'analyse)
- [ ] Tests unitaires et de bout en bout **avec données synthétiques uniquement** : accord requis, refus, retrait, purge, majorité, aucun accès sans accord

##### M5 — Vérification technique et revue
- [ ] Validé

- [ ] `npm run check:face-isolation` : build standard sans poids ni worker
- [ ] Revue sécurité du coffre pour les nouvelles données ; aucune donnée d'enfant dans `state.js` hors métadonnées d'autorisation, dans les exports ordinaires ni dans la synchronisation
- [ ] Contrôle que l'Assistant, les journaux et les réponses n'exposent aucune donnée d'identification d'enfant
- [ ] Relecture indépendante du mécanisme par la personne désignée en M0

##### M6 — Autorisation distincte des essais sur photos réelles d'enfants
- [ ] Validé

- [ ] Décision écrite du responsable produit, **séparée de FACE-034** : appareil, corpus, enfants concernés, durée, finalité
- [ ] Accord préalable du titulaire de l'autorité parentale pour chaque enfant concerné, consigné hors dépôt
- [ ] Protocole d'essai court : traitement strictement local, aucune photo, aucun nom, aucune empreinte versés au dépôt, mesures anonymisées, effacement de l'appareil après l'essai
- [ ] Interdiction de réutiliser le corpus adulte de Face-L0 / L2 / UX-L5R pour cette décision
- [ ] Essai sur Pixel 10a avec le pilote adapté, rapport `docs/ux/UX-M-rapport.md`

##### M7 — Mise à jour de l'interface et des textes
- [ ] Validé

- [ ] Paramètres › Identification : retirer la mention « les enfants ne sont pas encore pris en charge » seulement après M3 et M5
- [ ] Visite guidée, notes de version et maquette : annoncer les enfants uniquement dans l'état réellement livré
- [ ] Registre et plan : FACE-009/018 marquées remplacées par FACE-040, FACE-039 passée de « cible » à « implémentée »

##### M8 — Clôture de la levée
- [ ] Validé

- [ ] Avis juridique obtenu et consigné (M2)
- [ ] Décision de levée consignée (M3 / FACE-040)
- [ ] Mécanisme d'accord implémenté, testé en synthétique et revu (M4, M5)
- [ ] Autorisation d'essai sur photos réelles d'enfants obtenue et essai réalisé (M6)
- [ ] Aucune anomalie bloquante ; limites consignées
- [ ] **Seulement alors :** les enfants sont pris en charge dans le build d'évaluation ; tant qu'un seul de ces points manque, FACE-009/018 restent en vigueur

### Phase 8 — Geler les fonctionnalités et réaliser la campagne globale

- [ ] Phase atteinte

**Dernière phase avant lancement — ne pas démarrer avant la fin des phases retenues.**

1. Geler les changements fonctionnels et établir la matrice de validation par
   plateforme, source et parcours.
2. Exécuter une campagne de bout en bout couvrant import, indexation, recherche
   lexicale/sémantique, PDF/OCR, Assistant, foyer, rappels, exports, données,
   annulation, erreurs, suppression et états dégradés.
3. Répéter les parcours sur chaque plateforme incluse au lancement ; utiliser des
   comptes, appareils et données réels uniquement avec autorisation. Distinguer
   résultats réels, synthétiques et simulés.
4. Vérifier accessibilité, confidentialité, permissions, absence de transfert
   inattendu, build standard, notices, export et purge.
5. Pour le facial, vérifier l'isolation du build standard et le périmètre du build
   de test. N'inclure un parcours de production qu'après fermeture indépendante des
   gates applicables ; cette campagne globale ne remplace ni E.4, ni E.5, ni E.6
   et ne vaut pas qualification.
6. Consigner les commandes, versions, appareils, résultats, échecs et limites ;
   corriger les défauts bloquants puis rejouer les parcours concernés avant le
   Go/No-Go.

**Critère de lancement :** toutes les fonctions annoncées sont présentes et
validées sur les plateformes annoncées ; toute fonction incomplète est retirée du
périmètre de lancement ou clairement signalée comme indisponible. Les risques et
limites restants sont documentés.

## Suivi des lots

Un lot n'est terminé que lorsque le parcours utilisateur est complet, ses tests
ciblés passent, les erreurs et limites sont visibles, la documentation est à jour
et l'état Git initial a été préservé. Ne pas cocher une phase sur la seule base
d'une maquette, d'un test simulé ou d'un compte rendu non vérifié.

Cocher « Phase atteinte » uniquement lorsque la sortie de la phase est satisfaite
et que les preuves correspondantes sont consignées. La phase 0 est cochée car ses
décisions ont été confirmées et inscrites dans le plan ; les phases 1 à 8 restent
à accomplir.

Pour chaque lot, noter : périmètre, fichiers modifiés, décisions, tests ciblés et
résultats, validations reportées, limites connues et dépendances. La campagne
globale reste réservée à la phase 8.
