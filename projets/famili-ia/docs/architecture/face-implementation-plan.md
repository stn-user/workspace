# Plan d'implémentation — reconnaissance faciale Famili-IA

**Version 1.0 — 4 décembre 2026**  
Plan d'exécution à partir de l'architecture cible. Les lots 1–9 sont des travaux
ou preuves à réaliser ; le lot 10 contient des validations externes. Rien dans ce
document n'autorise l'emploi de photos réelles. Le [registre des décisions](./face-decision-register.md)
fixe le statut de chaque choix ; les [protocoles E.4](../validation/face-e4-protocol.md),
[E.5](../validation/face-e5-protocol.md) et [E.6](../compliance/E6/Rgpd/face-data-lifecycle.md)
définissent les preuves attendues.

## Plan par lots

### Lot 1 — Gestion des consentements

1. **Objectif :** imposer l'accord utilisateur avant chaque tâche et distinguer l'autorisation individuelle.
2. **Fonctionnalités :** présentation du périmètre, refus par défaut, accord explicite, reçu minimal selon décision.
3. **À créer :** `face-consent.js`, `tests/face-consent.test.js`, `tests/e2e/face-consent.spec.js`.
4. **À modifier :** `app.js`, `index.html`, `styles.css`.
5. **Composants :** service de consentement, dialogue accessible et garde de démarrage de tâche ; aucun vecteur dans l'état général.
6. **Dépendances :** aucune pour tests synthétiques ; préalable aux lots 2, 5 et 7.
7. **Risques :** confondre l'accord de tâche et l'autorisation d'une personne ; conserver trop de données de preuve.
8. **Validation :** nouvel accord à chaque indexation ; refus/absence = aucun accès aux fichiers ; aucune valeur sensible en log.
9. **Complexité :** Moyenne.

### Lot 2 — Profils et photos de référence

1. **Objectif :** créer et retirer des références pour des profils autorisés.
2. **Fonctionnalités :** sélection volontaire, aperçu, calcul local et statut d'autorisation séparé.
3. **À créer :** `face-profile-references.js`, `face-enrollment.js`, `tests/face-enrollment.test.js`.
4. **À modifier :** `app.js`, `state.js` (métadonnées non biométriques uniquement), vue profil/famille.
5. **Composants :** liaison profil/référence, décodage éphémère, remise du gabarit au coffre.
6. **Dépendances :** lot 1 ; écriture persistante dépend des lots 3 et 4.
7. **Risques :** référence utilisée après retrait ; photo source conservée par inadvertance ; vecteur vers état commun.
8. **Validation :** aucun profil non autorisé candidat ; annulation avant coffre sans écriture ; pas d'original ni de gabarit dans `state.js`.
9. **Complexité :** Forte.

### Lot 3 — Coffre biométrique local

1. **Objectif :** isoler les gabarits de référence dans un stockage local protégé.
2. **Fonctionnalités :** schéma versionné, séparation par profil, clés, migration, révocation et erreurs explicites.
3. **À créer :** `face-vault.js`, `face-vault-schema.js`, tests du coffre ; fournisseur natif Android uniquement après décision.
4. **À modifier :** pont Capacitor/Android si nécessaire ; aucune préférence ou clé en clair dans le stockage Web.
5. **Composants :** interface de coffre, fournisseur de clé par plateforme et faux adaptateur de tests.
6. **Dépendances :** décisions de plateforme/récupération et revue sécurité ; l'interface fictive peut précéder les lots 2 et 4.
7. **Risques :** perte/compromission de clé, migration partielle, fausse promesse d'effacement physique.
8. **Validation :** tests synthétiques de séparation, intégrité, erreurs, migration et purge ; fournisseur réel approuvé par plateforme avant données réelles.
9. **Complexité :** Forte.

### Lot 4 — Intégration du worker YuNet/SFace

1. **Objectif :** rendre le worker existant utilisable par un contrôleur de tâche sans exposer de vecteurs d'analyse.
2. **Fonctionnalités :** protocole de messages versionné, chargement, séquençage, erreurs, annulation et libération des buffers.
3. **À créer :** manifeste/chargeur de modèles et tests de contrat.
4. **À modifier :** `face-onnx-analysis.js`, `face-onnx-analysis.worker.js`, `face-onnx-engine.js`, éventuellement `face-analysis-task.js`.
5. **Composants :** client worker et liaison d'inférence/rapprochement ; vecteurs de la photo restent dans le worker ; résultats = statut/proposition.
6. **Dépendances :** tests synthétiques autonomes ; intégration profils dépend des lots 2 et 3.
7. **Risques :** inclure les modèles au build avant revue de distribution ; résultats tardifs après annulation.
8. **Validation :** E2E synthétiques sur résultats, absence d'embedding en sortie, erreurs, annulation, zéro appel réseau.
9. **Complexité :** Moyenne.

### Lot 5 — Pipeline d'indexation locale

1. **Objectif :** orchestrer source locale, consentement, décodage, worker et fin de tâche.
2. **Fonctionnalités :** sélections successives, progression, limites de tâche, annulation, erreur par élément, nettoyage.
3. **À créer :** `face-indexing-controller.js`, `face-photo-source.js`, tests du contrôleur.
4. **À modifier :** `app.js`, `native-photo-picker.js`, `index.html`, `styles.css`.
5. **Composants :** machine d'états, décodeur borné, source asynchrone, file séquentielle et adaptation du worker.
6. **Dépendances :** interface des lots 1–4 ; lot 3 requis pour profils persistants.
7. **Risques :** mémoire au décodage, navigation/fermeture, activation implicite de sources distantes.
8. **Validation :** flux synthétique séquentiel, arrêt sans élément suivant, ressources libérées, aucun accès réseau ni Qwen.
9. **Complexité :** Forte.

### Lot 6 — Confirmation utilisateur et ambiguïtés

1. **Objectif :** garantir qu'aucune proposition faciale ne devient une association sans action explicite.
2. **Fonctionnalités :** confirmer, rejeter, « inconnu », départager les cas ambigus, annuler.
3. **À créer :** `face-match-review.js`, tests unitaires et E2E.
4. **À modifier :** `app.js`, `photo-annotations.js`, `photo-facts.js`.
5. **Composants :** présentation accessible du statut/proposition et écriture par le mécanisme d'annotation existant.
6. **Dépendances :** sortie du lot 5 ; interface simulable avant E.4.
7. **Risques :** score présenté comme certitude, association automatique ou action destructive involontaire.
8. **Validation :** aucune écriture avant confirmation ; ambiguïté = inconnu ; rejet/annulation ne modifie aucune annotation.
9. **Complexité :** Moyenne.

### Lot 7 — Révocation et suppression

1. **Objectif :** propager retrait et suppression à la sélection des profils, tâches, coffre et dérivés.
2. **Fonctionnalités :** invalidation immédiate, annulation, purge idempotente et résultat vérifiable.
3. **À créer :** `face-revocation.js`, `face-purge.js`, tests de purge.
4. **À modifier :** lots 1–3 et 5–6 ; modèle d'annotation pour tracer l'origine faciale.
5. **Composants :** coordinateur de retrait, purge du coffre, invalidation des tâches actives.
6. **Dépendances :** schémas de coffre et de provenance ; décisions sur les associations confirmées.
7. **Risques :** dérivés oubliés, course avec worker actif, suppression d'un original.
8. **Validation :** purge répétable ; retrait bloque immédiatement les rapprochements ; tests prouvent la préservation des originaux.
9. **Complexité :** Forte.

### Lot 8 — Validation E.4

1. **Objectif :** produire une mesure indépendante et reproductible du candidat, pas une qualification à partir de fixtures synthétiques.
2. **Fonctionnalités :** adjudication, calibration séparée, test indépendant, métriques 1:N, FAR/FRR, inconnus, incertitude.
3. **À créer :** protocole E.4 et harnais/rapport agrégé ; corpus autorisé hors dépôt Git.
4. **À modifier :** `face-matching.js` uniquement si nécessaire au contrat d'évaluation ; seuils test/production distincts.
5. **Composants :** partitionnement sans fuite, contrôle de doublons/rafales, métriques et rapport.
6. **Dépendances :** décisions produit sur critères et feu vert E.6 avant tout corpus réel ; le harnais synthétique est immédiat.
7. **Risques :** fuite entre calibrage et test, dépendance des paires, corpus insuffisant ou biaisé.
8. **Validation :** critères figés avant le test tenu à l'écart ; intervalles et limites publiés ; aucune proposition nominative si critères non atteints.
9. **Complexité :** Forte.

### Lot 9 — Validation E.5

1. **Objectif :** mesurer le parcours intégré dans le WebView/APK et sur les cibles matérielles.
2. **Fonctionnalités :** fonctionnement local, mémoire, fluidité, annulation, erreurs, coexistence Qwen/OCR.
3. **À créer :** E2E applicatif synthétique, script de validation et rapport reproductible.
4. **À modifier :** `package.json` pour une commande ciblée ; config Playwright seulement si nécessaire.
5. **Composants :** instrumentation d'une tâche synthétique, mesure d'appareil et capture des requêtes réseau.
6. **Dépendances :** lots 4–7 pour E2E intégré ; essais synthétiques peuvent commencer plus tôt.
7. **Risques :** confondre banc Chromium/AVD avec l'app réelle ; mesures ponctuelles interprétées comme garanties.
8. **Validation :** utiliser les budgets candidats déjà écrits dans le plan ; mesurer APK/WebView et Android physique, rapporter chaque écart.
9. **Complexité :** Forte.

### Lot 10 — Validation E.6

1. **Objectif :** obtenir séparément le feu vert juridique, sécurité et distribution pour le traitement effectivement construit.
2. **Fonctionnalités :** examen du flux, consentements, coffre, purge, permissions, licences/notices, responsabilités et dossier AIPD.
3. **À créer :** fiche de décision de mise en service et preuves associées.
4. **À modifier :** cycle de vie, préparation AIPD, dossier conseil/DPO et README E.6.
5. **Composants :** registre de preuves, décisions signées/attribuées, contrôle de version des modèles et artefacts.
6. **Dépendances :** gate juridique initial avant données réelles ; clôture finale après lots 7–9.
7. **Risques :** prendre une préparation interne pour avis légal ; confondre conformité, sécurité et performance.
8. **Validation :** avis et décisions documentés pour le flux/version livré ; aucun déploiement si une validation bloquante reste absente.
9. **Complexité :** Forte.

## Chemin critique et parallélisme

Chemin d'activation : **décisions produit → lot 1 → lot 3 → lot 2 → lots 4–5
→ lots 6–7 → résultats E.4/E.5 (lots 8–9) → gate final E.6 (lot 10)**.

Les interfaces et tests synthétiques des lots 1, 3, 4 et 8 sont parallélisables.
L'interface du lot 2 peut être simulée avant le coffre. Le lot 10 peut préparer sa
revue pendant le développement, mais son avis final doit porter sur le flux réel.
E.4/E.5 peuvent avancer sur des fixtures synthétiques ; aucune mesure synthétique
ne remplace leur validation réelle.

## Ordre conseillé pour un développeur seul

1. Établir le registre et les interfaces des lots 1, 3, 4 et 8, sans données réelles.
2. Développer consentement et worker sur fixtures synthétiques ; écrire les tests ciblés.
3. Obtenir les décisions nécessaires au coffre, puis développer les lots 3 et 2.
4. Raccorder le lot 5 ; terminer confirmation et révocation (lots 6–7).
5. Après gate juridique préalable, exécuter la campagne E.4 ; puis les mesures E.5 intégrées.
6. Clore E.6 sur les preuves de la version et des artefacts exacts.

## Décisions produit et validations juridiques

**À arbitrer par le produit :** plateformes réellement supportées par la première
version ; conservation ou non de la photo de référence ; contenu/durée du reçu ;
seuils d'acceptation et couverture ; sort des associations déjà confirmées après
retrait ; stratégie de récupération de clé. Le registre consigne les orientations
déjà décidées pour éviter de les rouvrir implicitement.

**Réservé au conseil juridique/DPO :** fondement et conditions du traitement ;
validité/portée des autorisations, mineurs et représentants ; traitement des tiers
et non-inscrits ; information et exercice des droits ; nécessité/contenu final de
l'AIPD ; rôles et durées juridiquement justifiées ; interprétation juridique des
licences et obligations de distribution. L'équipe technique prépare les preuves,
elle ne tranche pas ces questions.

## Développement immédiat sans attendre la validation E.6

Possible avec des données synthétiques : dialogue/garde de consentement au moyen
d'un texte provisoire, contrats de coffre et faux adaptateur, intégration de test
du worker, pipeline séquentiel, écran de revue avec candidats fictifs, purge d'un
coffre simulé, protocole/harnais E.4 synthétique et instrumentation E.5. Ne pas
activer le traitement de vraies photos, la persistance réelle, l'accès photo cloud
ou la distribution du runtime/modèles avant leurs gates.

## Répertoires cibles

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
├── tests/face-*.test.js
├── tests/fixtures/                                     # synthétique uniquement
├── tests/e2e/face-*.spec.js
├── scripts/face-e4-evaluation.js, scripts/validate-face-e5.ps1
└── docs/validation/face-e4-protocol.md
    docs/validation/face-e5-protocol.md
```

## Tickets à créer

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
