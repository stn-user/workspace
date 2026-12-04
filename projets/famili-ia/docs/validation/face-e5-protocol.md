# Protocole E.5 — intégration et ressources locales

**Statut : protocole de validation du produit, non équivalent aux bancs isolés.**
Exécuter les tests avec des fixtures synthétiques jusqu'à ce que le traitement
réel ait obtenu ses autorisations. Références : [registre des décisions](../architecture/face-decision-register.md)
et plan concret dans [DEVELOPPEMENT_PLAN.md](../../DEVELOPPEMENT_PLAN.md).

## Parcours intégré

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
- E2E applicatif à ajouter au lot 9 : `tests/e2e/face-indexing-app.spec.js`.
  Le test doit contrôler les requêtes réseau, le refus, l'arrêt, l'état final et
  l'absence de gabarits dans l'interface applicative.
- Un E2E réussi ne vaut pas mesure de mémoire matérielle ; une mesure sur appareil
  ne vaut pas qualification E.4 ni validation E.6.
- Toute divergence, absence d'appareil, échec réseau, fuite d'état ou dépassement
  des budgets est rapporté comme écart ; ne pas cocher E.5 sur la base d'un banc
  isolé.
