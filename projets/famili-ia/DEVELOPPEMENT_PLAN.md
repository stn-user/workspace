# Famili-IA — plan de développement jusqu'au lancement

**Plan actif — révisé le 8 décembre 2026.**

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
recherche visuelle locale, finir les parcours mobiles et les décisions de lancement,
puis geler les fonctionnalités et mener la campagne globale.

## État de départ

| Domaine | Déjà construit | À finaliser ou intégrer |
|---|---|---|
| Documents et sources | Import local, index et filtres de recherche ; parcours pour Google Drive, OneDrive et Dropbox. | Matrice complète des formats, validation des accès réels aux fournisseurs, limites de couverture, erreurs et cycle de vie des copies. Les sélecteurs et parcours implémentés ne prouvent pas qu'un compte réel a été validé. |
| Lecture et OCR | Extraction PDF et OCR local des pages PDF scannées. | Cas réels représentatifs, écritures manuscrites, mises en page complexes, limites de performance et couverture mobile. |
| Recherche et Assistant | Recherche déterministe locale ; Qwen3:8b sur PC et Qwen 1,7B Q8_0 ciblé sur Android, avec citations et repli local. | Finaliser les comportements Android et documenter les limites. La qualité globale des modèles n'est pas qualifiée. EmbeddingGemma n'est pas intégré à la recherche. |
| Foyer, profils et rappels | Équipements et profils locaux ; rappels liés aux documents, affectation locale et export manuel en résumé ou `.ics`. | Valider le partage système sur téléphone et l'import dans un agenda réel. Aucun compte familial ni partage/synchronisation entre appareils n'est engagé. |
| Photos | Métadonnées et annotations manuelles recherchables. | La recherche par contenu visuel n'est pas intégrée. |
| Mobile | Application Web et cible Android Capacitor ; interface réorganisée pour mobile. | Vérifications sur appareils réels. Aucune cible iOS n'existe dans le dépôt. |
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

**Priorité : préalable court, sans bloquer les travaux locaux déjà autorisés.**

- Confirmer les plateformes annoncées au lancement. Android et Web existent ;
  décider si iOS doit être inclus. Tant qu'aucune cible iOS n'est créée et validée,
  ne pas annoncer iOS comme disponible.
- Distinguer les fonctions nécessaires au premier lancement des options reportables
  (vision photo, assistant enrichi, monétisation).
- Maintenir les limites actuelles pour les permissions, les connecteurs, le partage
  multi-appareils et les données faciales. Toute extension non couverte devient une
  décision et une mission distinctes.

**Sortie :** matrice de lancement approuvée par fonctionnalité et plateforme ; aucun
travail dépendant d'un choix sensible n'est présenté comme décidé.

### Phase 1 — Terminer l'import et l'indexation des sources autorisées

**Priorité : P1 — fonctionnalité centrale.**

1. Établir la matrice réelle des formats, parseurs et points d'entrée Web/Android.
   Distinguer sélection de fichiers, sélection de dossier et répertoire Documents
   de l'application.
2. Terminer les parcours des sources retenues : accès explicite, état de connexion,
   sélection/portée, progression, arrêt, reprise et erreurs. Vérifier séparément
   chaque connecteur avec un compte réel autorisé avant de le déclarer validé.
3. Rendre visibles les fichiers indexés, ignorés et en échec, ainsi que la source,
   la couverture et les limites. Les formats non lus ne doivent pas apparaître
   comme indexés.
4. Finaliser déduplication, actualisation et suppression des copies applicatives
   sans toucher aux originaux. Documenter les écarts entre sources locales et cloud.
5. Décider si un sélecteur de dossier persistant est requis sur chaque plateforme ;
   l'implémenter uniquement dans les limites de permissions approuvées.

**Sortie :** parcours complet et borné par source ; aucune fausse progression ou
promesse d'exhaustivité ; erreurs et révocation d'accès explicites.

### Phase 2 — Finaliser les parcours documentaires et l'Assistant existant

**Priorité : P1 — stabilisation fonctionnelle, sans campagne de qualification globale.**

- Compléter les états d'indisponibilité, téléchargement, erreur, annulation et repli
  de Qwen sur les plateformes déjà ciblées.
- Sur Android, traiter les points fonctionnels restants du moteur local : annulation,
  reprise, erreurs natives et comportement quand le modèle n'est pas prêt. Mesurer
  les ressources pendant les essais ciblés ; conserver une réponse locale explicite
  si le moteur ne peut pas répondre.
- Préserver les preuves, citations littérales, provenance et abstention ; aucune
  action ne doit être déclenchée par le modèle seul.
- Maintenir l'OCR PDF local et corriger les défauts de lecture rencontrés, avec
  couverture explicite des pages sans texte, des erreurs et des documents volumineux.

**Sortie :** les parcours documentaires principaux ont des états véridiques et
compréhensibles sur chaque plateforme retenue. Aucune qualification globale de Qwen
n'est revendiquée.

### Phase 3 — Intégrer la recherche sémantique de documents

**Priorité : P2 — fonctionnalité prévue, non encore intégrée à un écran.**

1. Définir le pipeline local EmbeddingGemma en complément de la recherche lexicale,
   sans supprimer les filtres ni les résultats déterministes existants.
2. Conserver pour chaque candidat la source, le passage et sa provenance. L'Assistant
   ne reçoit que des extraits vérifiés admissibles ; maintenir l'abstention en
   l'absence de preuve.
3. Décider avant toute persistance si les vecteurs sont calculés à la demande ou
   stockés ; définir leur recalcul, export et suppression avec les documents sources.
4. Intégrer l'expérience de recherche et ses états de chargement, erreur et moteur
   indisponible. Ne pas présenter les scores exploratoires synthétiques comme une
   preuve de qualité sur des documents réels.

**Sortie :** la recherche sémantique fonctionne localement sur des sources
autorisées, reste explicable et ne dégrade pas la recherche existante.

### Phase 4 — Ajouter la recherche visuelle des photos

**Priorité : P2 — fonctionnalité à cadrer puis développer localement.**

- Choisir et vérifier un modèle de vision local adapté aux plateformes retenues,
  après mesures de taille, mémoire, vitesse et qualité sur données synthétiques ou
  autorisées.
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

**Priorité : P3 — développement plateforme, avant la campagne finale.**

- Valider et corriger les parcours natifs Android des fonctionnalités retenues,
  notamment import, OCR, Assistant, partage, données et navigation.
- Si iOS est confirmé en phase 0, créer et configurer sa cible, implémenter ses
  adaptations nécessaires et produire un build installable. Sinon, limiter
  explicitement le lancement à Web/Android.
- Terminer l'intégration des gestes de navigation sur les appareils annoncés et
  conserver une navigation par commandes accessible.

**Sortie :** aucune capacité mobile n'est annoncée pour une plateforme sans build et
parcours correspondants.

### Phase 7 — Fonctions conditionnelles et décisions produit

**Priorité : après les fonctions cœur ; seulement si incluses au lancement.**

#### Assistant enrichi

Le socle local actuel est disponible, mais les comparaisons de modèles et les
éventuelles capacités hybrides décrites dans
[la conception de l'Assistant enrichi](./docs/architecture/assistant-enrichi.md)
ne sont pas automatiquement approuvées. Définir ce qui entre dans le premier
lancement avant d'ajouter un fournisseur distant ou une transmission de contenu.

#### Monétisation

Décider d'abord si le lancement comporte une offre payante. Si oui : établir offres,
prix, coûts, droits, annulation et règles des boutiques avant d'implémenter le
paiement. Si non, reporter cette fonctionnalité sans bloquer les fonctions cœur.

#### Reconnaissance faciale

Conserver le build Android `face-test` isolé et désactivé dans les builds standard.
Ne pas utiliser de données réelles ni annoncer une capacité de production. Toute
étape au-delà de FACE-031 exige la clôture indépendante des préalables E.4/E.5/E.6,
des décisions applicables et des validations de sécurité et de cycle de vie.
E.4 reste ouverte : aucune qualification biométrique et aucun FAR ne sont
revendiqués ; FACE-030 reste inchangée. Voir le
[registre des décisions](./docs/architecture/face-decision-register.md), les
[protocoles E.4](./docs/validation/face-e4-protocol.md) et
[E.5](./docs/validation/face-e5-protocol.md), et le
[cycle de vie E.6](./docs/compliance/E6/Rgpd/face-data-lifecycle.md).

### Phase 8 — Geler les fonctionnalités et réaliser la campagne globale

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
5. Pour le facial, vérifier seulement l'isolation du build standard et le périmètre
   du build de test ; cette campagne globale ne remplace ni E.4, ni E.5, ni E.6 et
   ne vaut pas qualification.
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

Pour chaque lot, noter : périmètre, fichiers modifiés, décisions, tests ciblés et
résultats, validations reportées, limites connues et dépendances. La campagne
globale reste réservée à la phase 8.
