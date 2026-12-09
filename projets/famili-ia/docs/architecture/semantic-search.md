# Recherche sémantique (Phase 3)

## Architecture retenue

- Runtime : Transformers.js 4.3.2 et ONNX Runtime Web/WASM CPU `1.31.1`,
  partagé avec le reste du projet.
- Le runtime doit charger explicitement les fichiers WASM SIMD-threaded non
  `asyncify` ; le binaire `asyncify` par défaut ne fournit pas le noyau CPU
  `GatherBlockQuantized` requis par le graphe Q4. Vite les émet directement
  depuis la dépendance épinglée comme assets locaux.
- Modèle : `onnx-community/embeddinggemma-300m-ONNX`, variante Q4, sortie 768D.
- Entrées : uniquement les segments transmis à `IndexSession.trustExtractedContent`.
- Modèle et textes restent locaux. Le runtime refuse les modèles distants et désactive les caches disque/navigateur.
- Les embeddings de segments résident dans une `Map` en mémoire et sont vidés au changement de révision de l'index. Ils ne sont jamais persistés.
- Les vecteurs de requête sont temporaires. Chaque segment est encodé séparément pour limiter le pic mémoire ; l'entrée modèle est plafonnée à 2 048 tokens.

`IndexSession.searchWithSemanticCandidates()` expose les résultats lexicaux existants et les candidats sémantiques dans deux listes distinctes. Les filtres existants s'appliquent aux deux listes ; les photos sont exclues de ce chantier. Un candidat conserve l'identité du document, le segment exact et sa provenance lorsqu'elle existe ; le score cosinus brut ne crée jamais une preuve. La méthode ne modifie pas `search()`.

La vue Recherche affiche immédiatement les résultats lexicaux et, ensuite, au
plus trois pistes sémantiques distinctes dont le score cosinus brut atteint le
seuil exploratoire provisoire de 0,30. Chaque piste expose le score brut, le
segment exact, la copie et les détails de provenance ; l'interface indique
explicitement qu'il ne s'agit pas d'une preuve et que ce seuil, observé sur le
seul corpus synthétique, n'est pas une qualification générale. Les recherches
photo ne déclenchent pas ce pipeline.
Les états de chargement, d'indisponibilité et de build standard sont visibles,
sans masquer les résultats lexicaux. Le test d'interface utilise uniquement le
corpus synthétique sous `tests/fixtures/semantic-search-corpus/`.

## Intégration à l'Assistant

En développement et dans le build Android `semantic-test`, l'Assistant lance la
recherche lexicale existante puis enrichit son contexte avec au plus trois
candidats sémantiques distincts au seuil exploratoire de 0,30. Chaque source
ajoutée est marquée comme piste à vérifier et affiche son score brut avec
l'avertissement qu'il ne constitue pas une preuve. Le build standard ne lance
pas ce chemin.

Un candidat n'ajoute pas lui-même de preuve : l'extraction d'un fait se fait
uniquement sur les segments vérifiés du document et le fait doit contenir au
moins un terme sujet de la question (ou un synonyme déjà défini localement).
Seuls ces faits déterministes peuvent alimenter la réponse ou les extraits
transmis à Qwen. Des faits contradictoires provoquent une abstention/ambiguïté.
Si le runtime sémantique est indisponible, les résultats lexicaux restent
utilisables et l'état d'indisponibilité est affiché.

Les poids ne sont pas suivis dans Git. `npm run dev` les sert depuis
`local-models/embeddinggemma/` lorsqu'ils sont présents. Le build standard
désactive les suggestions sémantiques et n'inclut pas les poids. Le build Web de
test dédié s'obtient avec `npm run build:semantic-test`. L'APK isolé s'obtient
avec `npm run android:semantic-test` : il utilise le type Gradle
`semanticTest`, un identifiant d'application distinct (`fr.familiia.app.semantictest`)
et donc un stockage Android séparé de l'application habituelle. Le Qwen de
Recherche n'est pas lancé dans ce profil afin de ne pas fausser les mesures
EmbeddingGemma. Le script de téléchargement épingle une révision et vérifie les
empreintes.

## Résultats synthétiques Tab A8

Sur trois documents fictifs, les requêtes pertinentes ont obtenu 0,430
(garantie chauffage) et 0,425 (entretien adoucisseur) lors du premier essai.
Après installation du build de test intégrant le seuil, les mêmes requêtes ont
affiché uniquement la piste attendue, avec des scores de 0,430 et 0,428. La
recherche lexicale de la facture a conservé son résultat sans piste sémantique
supplémentaire ; la requête sans rapport n'a affiché aucune piste. Lors du
premier essai, les pistes non pertinentes avaient obtenu 0,234 et 0,206 pour la
facture et au maximum 0,264 pour la question sans rapport.

Le délai observé est estimé à 10–15 s à froid et 2–3 s à chaud. La mesure
mémoire a été relevée après le parcours Assistant et est détaillée ci-dessous.
Le seuil exploratoire de 0,30 est confirmé pour le classement et l'abstention
sur ces quatre requêtes synthétiques, mais ni ces résultats ni le seuil ne
qualifient le modèle ou des corpus plus larges.

La validation tablette de l'Assistant a ensuite confirmé trois parcours sur ce
même corpus : « Quel acteur assume les problèmes de chauffage ? » affiche la
garantie comme piste à vérifier ; la question sur le montant de la facture
d'isolation répond avec un extrait et la source correcte ; une question sans
rapport retourne « Aucune source correspondante ».

Après ces essais, `dumpsys meminfo` a relevé pour le processus Android
`fr.familiia.app.semantictest` un PSS total de 2 468 413 Ko, un SwapPss de
2 368 760 Ko et un RSS de 114 184 Ko. C'est un instantané de l'application
complète après plusieurs requêtes ; il n'isole pas la contribution du modèle et
ne distingue pas un relevé à froid d'un relevé à chaud.

## Condition avant diffusion du modèle

Avant toute diffusion d'un build contenant les poids, valider les conditions de
distribution Gemma et l'accord utilisateur requis. Cette vérification de
distribution ne modifie pas les résultats de la Phase 3 sur le build de test.

## Recherche unifiée multi-sources

La vue « Recherche » expose un seul formulaire relié à `IndexSession` et `searchIndex`. Les documents et les photos passent par les mêmes filtres de source, type, couverture et date. Il n'y a pas de mode question ni de formulaire Moments de vie séparé, et « Vos données » ne propose plus de raccourci vers une autre recherche.

`unified-index-query.js` réutilise `interpretMomentsLifeQuery` pour traduire des requêtes photo en critères exacts de l'index : personne associée, lieu et événement annotés, période de prise de vue et type photo. Une requête photo peut donc être satisfaite par des filtres seuls, sans mot-clé résiduel. Les requêtes sur la date d'import utilisent `importedAt`, disponible sur les copies présentes dans Famili-IA, sans ajouter de date au schéma durable de l'index. Les critères interprétés sont combinés aux filtres manuels ; un conflit ou une ambiguïté est signalé, pas silencieusement ignoré.

Les résultats photo gardent leur présentation avec vignettes, regroupement, pagination, détails, correction d'annotations et suppression confirmée. Cette présentation n'effectue pas une seconde recherche : elle affiche les mêmes correspondances retournées par l'index commun. Seules les métadonnées et annotations explicites sont utilisées ; aucune reconnaissance visuelle ni couverture intégrale de l'appareil ou des fournisseurs n'est promise. Les recherches restent locales et ne transmettent pas les requêtes ou les annotations à un service externe.

Aucun historique persistant de requêtes n'est actuellement implémenté ; il reste hors du périmètre initial.
