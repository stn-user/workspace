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

## Reste à intégrer et valider

- Réaliser le smoke test du build dédié dans une WebView Android réelle, puis valider pertinence, absence de résultats pertinents et temps/mémoire sur le corpus synthétique.
- Définir et valider les règles d'abstention avant toute utilisation par l'Assistant ; les pistes ne sont pas encore raccordées à son contexte.
- Valider les conditions de distribution Gemma et l'accord utilisateur requis avant toute diffusion de build contenant les poids.

## Résultats synthétiques Tab A8

Sur trois documents fictifs, les requêtes pertinentes ont obtenu 0,430
(garantie chauffage) et 0,425 (entretien adoucisseur). La recherche lexicale de
la facture a retourné son résultat lexical ; les autres pistes sémantiques ont
obtenu 0,234 et 0,206. Une requête sans rapport a obtenu au maximum 0,264.
Le seuil provisoire de 0,30 conserve donc les deux résultats sémantiques
attendus, élimine les pistes observées sous le seuil et abstient sur la requête
sans rapport. Cet échantillon ne qualifie pas le seuil au-delà de ces quatre
requêtes ; les temps et la mémoire restent à mesurer.

## Recherche unifiée multi-sources

La vue « Recherche » expose un seul formulaire relié à `IndexSession` et `searchIndex`. Les documents et les photos passent par les mêmes filtres de source, type, couverture et date. Il n'y a pas de mode question ni de formulaire Moments de vie séparé, et « Vos données » ne propose plus de raccourci vers une autre recherche.

`unified-index-query.js` réutilise `interpretMomentsLifeQuery` pour traduire des requêtes photo en critères exacts de l'index : personne associée, lieu et événement annotés, période de prise de vue et type photo. Une requête photo peut donc être satisfaite par des filtres seuls, sans mot-clé résiduel. Les requêtes sur la date d'import utilisent `importedAt`, disponible sur les copies présentes dans Famili-IA, sans ajouter de date au schéma durable de l'index. Les critères interprétés sont combinés aux filtres manuels ; un conflit ou une ambiguïté est signalé, pas silencieusement ignoré.

Les résultats photo gardent leur présentation avec vignettes, regroupement, pagination, détails, correction d'annotations et suppression confirmée. Cette présentation n'effectue pas une seconde recherche : elle affiche les mêmes correspondances retournées par l'index commun. Seules les métadonnées et annotations explicites sont utilisées ; aucune reconnaissance visuelle ni couverture intégrale de l'appareil ou des fournisseurs n'est promise. Les recherches restent locales et ne transmettent pas les requêtes ou les annotations à un service externe.

Aucun historique persistant de requêtes n'est actuellement implémenté ; il reste hors du périmètre initial.
