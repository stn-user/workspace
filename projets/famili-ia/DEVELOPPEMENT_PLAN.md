# Famili-IA — plan de développement jusqu'au lancement

**Plan actif — révisé le 9 décembre 2026.**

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
fonctions documentaires et familiales, intégrer la recherche sémantique et la
recherche visuelle locale, finir les parcours mobiles et l'Assistant enrichi,
traiter le chantier transverse d'utilisabilité IA Android, puis geler les
fonctionnalités et mener la campagne globale.

## État de départ

| Domaine | Déjà construit | À finaliser ou intégrer |
|---|---|---|
| Documents et sources | Import local, index et filtres de recherche ; parcours pour Google Drive, OneDrive et Dropbox. | Matrice complète des formats, validation des accès réels aux fournisseurs, limites de couverture, erreurs et cycle de vie des copies. Les sélecteurs et parcours implémentés ne prouvent pas qu'un compte réel a été validé. |
| Lecture et OCR | Extraction PDF et OCR local des pages PDF scannées. | Cas réels représentatifs, écritures manuscrites, mises en page complexes, limites de performance et couverture mobile. |
| Recherche et Assistant | Recherche déterministe locale ; Qwen3:8b sur PC et Qwen 1,7B Q8_0 sur Android, avec citations et repli local. | Stabilisation documentaire Web/Android atteinte en Phase 2. Qwen Android fonctionne mais reste trop lent pour un usage quotidien sur Tab A8 ; aucun modèle alternatif n'est retenu. Optimisation positionnée en Phase 7bis, sans modifier la Phase 3 ; iOS à la Phase 6, recherche sémantique non intégrée. La qualité globale des modèles n'est pas qualifiée. |
| Foyer, profils et rappels | Équipements et profils locaux ; rappels liés aux documents, affectation locale et export manuel en résumé ou `.ics`. | Valider le partage système sur téléphone et l'import dans un agenda réel. Aucun compte familial ni partage/synchronisation entre appareils n'est engagé. |
| Photos | Métadonnées et annotations manuelles recherchables. | La recherche par contenu visuel n'est pas intégrée. |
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
- **Fonctions requises au lancement :** vision locale des photos, Assistant enrichi
  et monétisation. Elles ne sont plus des options reportables ; leurs choix de
  modèle, de traitement, d'offre et de paiement restent à définir dans les phases
  correspondantes.
- **Accès et connecteurs :** maintenir les portées et le mode de fonctionnement
  actuels ; pas de scan en arrière-plan ni de jeton conservé.
- **Partage :** rester sur les données locales et l'export manuel ; pas de
  synchronisation multi-appareils.
- **Vision photo :** couvrir toutes les photos dans les sources cloud actuellement
  autorisées, en plus des photos locales choisies ; traitement sur l'appareil,
  tâche explicitement lancée, sans accès ni analyse en arrière-plan.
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
| Vision des photos | Recherche par métadonnées et annotations manuelles ; pas de description automatique des pixels. Les photos cloud ne sont pas analysées visuellement. | **A — Cible locale limitée :** modèle de vision local, sur photos explicitement choisies, accord par tâche, descriptions séparées des annotations humaines, progression/arrêt et purge. **B — Inclure des photos cloud choisies :** mêmes contrôles, plus validation des portées fournisseur et des transferts de fichiers vers l'appareil. Aucun envoi à un service d'IA externe sans décision distincte. |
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
Phase 2. Qwen3-1.7B Q8_0 reste le modèle Android retenu, sans adoption de Qwen3
0.6B ni de Q4_K_M. L'optimisation est planifiée en Phase 7bis ; la Phase 3
conserve intégralement son objectif de recherche sémantique. Les mesures et leurs
limites sont conservées dans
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

### Phase 4 — Ajouter la recherche visuelle des photos

- [ ] Phase atteinte

**Priorité : P2 — fonctionnalité à cadrer puis développer localement.**

- **Périmètre décidé :** traiter toutes les photos accessibles dans les portées
  cloud déjà approuvées, en plus des photos locales choisies. Télécharger les
  octets nécessaires et exécuter le modèle localement, uniquement après lancement
  explicite de la tâche ; Google Drive reste limité aux fichiers choisis et
  OneDrive/Dropbox à l'indexation « Tout indexer » au premier plan. Ce périmètre
  n'autorise ni tâche en arrière-plan ni élargissement OAuth.
- Choisir et vérifier un modèle de vision local adapté à Web et Android, après
  mesures de taille, mémoire, vitesse et qualité sur données synthétiques ou
  autorisées. L'adaptation iOS relève de la Phase 6.
- Si un modèle local n'est pas viable sur une plateforme, rendre cette limite
  visible et obtenir une décision produit plutôt que basculer silencieusement vers
  un service distant.
- Produire des descriptions et mots-clés clairement marqués comme générés par un
  modèle, distincts des annotations humaines ; les rendre recherchables avec leur
  provenance.
- Ajouter un parcours explicite d'accord, progression, arrêt, erreur, couverture
  des photos analysées et purge des dérivés.
- Ne pas envoyer de photos à Qwen textuel ou à un service externe.
- Ne pas inclure l'identification faciale dans cette phase : elle relève des
  décisions FACE et des gates E.4/E.5/E.6.

**Sortie :** l'utilisateur distingue les métadonnées, annotations humaines et
descriptions de modèle ; aucune photo non analysée n'est présentée comme couverte.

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

### Phase 7 — Terminer l'Assistant enrichi et la monétisation ; cadrer le facial

- [ ] Phase atteinte

**Priorité : obligatoire avant la campagne globale, puisque ces fonctions sont
requises au lancement.**

#### Assistant enrichi

Compléter le parcours cible décrit dans
[la conception de l'Assistant enrichi](./docs/architecture/assistant-enrichi.md) :
réponses documentaires, comparaisons, inconnues et propositions d'action avec
preuves vérifiables. La décision de phase 0 retient un traitement local uniquement.
Choisir et évaluer le modèle d'inférence sur les plateformes retenues — Web et
Android d'abord, puis iOS après son intégration en Phase 6. Aucun fournisseur
distant ni transmission de contenu ne fait partie du lancement. Aucun modèle ne
déclenche seul une action.

#### Monétisation

La monétisation est requise au lancement. Définir offres, prix et coûts, droits,
annulation, remboursement, canaux et règles des boutiques, puis implémenter le
parcours d'achat/restauration correspondant. Ne pas ajouter de paiement avant ces
décisions, ne pas vendre de données et préserver export et suppression après
expiration ou résiliation.

#### Reconnaissance faciale

Conserver le build Android `face-test` isolé et désactivé dans les builds standard.
Le build de test reste synthétique et soumis à confirmation humaine. La cible
produit retenue est l'association automatique après qualification, conformément à
FACE-015 ; elle ne pourra être activée qu'après la clôture indépendante des
préalables E.4/E.5/E.6, des décisions applicables et des validations de sécurité
et de cycle de vie. E.4 reste ouverte : aucune qualification biométrique et aucun
FAR ne sont revendiqués ; FACE-030 reste inchangée. Le choix de cible n'autorise
pas l'usage de données réelles avant ces préalables. Voir le
[registre des décisions](./docs/architecture/face-decision-register.md), les
[protocoles E.4](./docs/validation/face-e4-protocol.md) et
[E.5](./docs/validation/face-e5-protocol.md), et le
[cycle de vie E.6](./docs/compliance/E6/Rgpd/face-data-lifecycle.md).

### Phase 7bis — Améliorer l'utilisabilité de l'IA locale sur Android

- [ ] Phase atteinte

**Positionnement :** chantier futur ciblé, après stabilisation de l'Assistant
enrichi et avant la campagne globale de Phase 8. Il ne modifie ni ne retarde la
Phase 3 « Intégrer la recherche sémantique de documents », et ne rouvre pas la
clôture de la Phase 2. Le modèle Qwen3-1.7B Q8_0 reste la référence de départ ;
les mesures actuelles ne justifient pas de le remplacer.

- Mesurer sur un petit nombre d'appareils Android réels les temps de première
  réponse visible et de réponse complète, à froid et à chaud, le PSS maximal,
  l'état de l'interface, l'annulation et la relance. Garder les scénarios ciblés :
  question simple, réponse documentaire avec citation, annulation puis nouvelle
  tentative ; ne pas lancer de benchmark général.
- Évaluer le streaming visible des tokens et la réactivité des commandes pendant
  la génération. Si le streaming n'est pas retenu ou réalisable proprement, garder
  un état d'attente explicite et une annulation utilisable.
- Évaluer la réduction du contexte transmis et des réponses générées sans perdre
  les citations, la cohérence, l'abstention ni l'intégrité du format de réponse.
  La validation documentaire finale dépend du contexte effectivement produit par
  la Phase 3 ; cela ne change aucun de ses objectifs.
- Évaluer le maintien du modèle en mémoire pendant l'usage au premier plan et sa
  libération, en tenant compte du PSS, de la stabilité, de la batterie et de la
  chauffe. Ne pas ajouter de service d'inférence en arrière-plan.
- Établir des niveaux matériel Android minimal et recommandé à partir des appareils
  réellement mesurés ; ne pas généraliser à partir de la seule Tab A8. Documenter
  les modèles, versions Android et mémoire observés.
- Produire une décision sur l'architecture locale/distante. Le choix courant
  reste local uniquement : cette étude n'autorise aucun transfert distant de
  question, document ou extrait. Une architecture hybride nécessiterait une
  décision produit distincte, une information et un accord explicites avant toute
  transmission.

**Critères de sortie :** sur chaque niveau matériel déclaré pris en charge,
classer les temps selon les seuils produit conservés (question simple : objectif
≤ 10 s, limite temporaire ≤ 20 s ; documentaire avec citation : objectif ≤ 15 s,
limite temporaire ≤ 30 s). Les essais doivent confirmer que citations et
abstention restent correctes, que l'annulation et la reprise fonctionnent, que
l'interface reste compréhensible et qu'aucun appareil n'est tué par manque de
mémoire. Pour tout niveau qui dépasse la limite temporaire, obtenir une décision
explicite de compatibilité et l'indiquer clairement à l'utilisateur ; ne pas
présenter l'expérience comme confortable. Consigner le niveau matériel recommandé
et la décision locale/distante avant de cocher la phase.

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
