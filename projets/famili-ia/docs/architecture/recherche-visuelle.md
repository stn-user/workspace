# Recherche visuelle locale par embeddings

## Décision produit

SigLIP 2 est retenu pour une recherche photo locale facultative, activée uniquement
après une qualification matérielle et runtime réussie sur l'appareil courant.
Florence-2 et SmolVLM restent rejetés ; aucun autre modèle ni benchmark comparatif
n'est prévu dans cette Phase 4.

La recherche visuelle complète la recherche par métadonnées et annotations
humaines. Elle ne modifie pas leurs résultats, leur ordre ni leurs annotations.
Les suggestions visuelles sont affichées séparément comme indices de classement,
jamais comme certitudes ou preuves. Aucun texte, mot-clé ou annotation n'est
généré.
Les filtres structurés actifs (source, date, personne, lieu, événement et
couverture) continuent de restreindre le corpus visuel ; les suggestions ne
peuvent pas contourner le périmètre choisi par l'utilisateur.

## Données et traitement

- L'indexation utilise uniquement les vignettes déjà présentes dans le cache
  local Famili-IA. Elle ne lit pas les originaux cloud, ne télécharge pas de photo
  et ne demande aucune permission supplémentaire.
- Le vecteur image, le hash SHA-256 de la vignette, la référence source/compte/photo
  et la révision du modèle sont conservés dans le store IndexedDB
  `visual_embeddings`, via la couche de persistance existante.
- Un hash inchangé et une révision de modèle inchangée réutilisent le vecteur.
  Une suppression de photo supprime aussi son vecteur local. Les résultats
  exacts et les annotations humaines ne sont pas modifiés.
- L'embedding de requête est calculé localement à la recherche. Les vecteurs de
  requête ne sont pas persistés.
- Aucun poids n'est demandé au démarrage général. Le premier usage lance une
  préqualification sans modèle ; l'utilisateur doit ensuite demander
  explicitement le téléchargement des poids (environ 532 Mo). Le benchmark et
  les inférences restent locaux. Le worker interdit les modèles distants en
  dehors de cette commande explicite.
- L'utilisateur peut annuler le téléchargement/la qualification, désactiver la
  fonction et supprimer les poids. Une mesure requise absente, une erreur ou un
  dépassement de seuil laisse la fonction désactivée.

## Paliers initiaux configurables

Les seuils sont des valeurs de départ, conservées dans
`visual-search-policy.js`. Ils ne constituent pas une certification par marque
ou modèle d'appareil.
Le runtime retenu est Transformers.js / ONNX Runtime Web sur WASM CPU ; aucune
accélération GPU/NPU n'est requise ni évaluée dans cette intégration. La décision
est fondée sur les ressources mesurées et les durées réelles de ce runtime.

| Mesure | Préqualification | Compatible | Compatible limité |
| --- | ---: | ---: | ---: |
| RAM physique rapportée | ≥ 6 Gio | ≥ 8 Gio | ≥ 6 Gio |
| Mémoire disponible avant chargement | ≥ 1,5 Gio | ≥ 2 Gio | ≥ 1,5 Gio |
| Mémoire disponible minimale pendant le benchmark | — | ≥ 1,5 Gio | ≥ 1 Gio |
| Croissance mémoire observée | — | ≤ 768 Mio | ≤ 1 Gio |
| Chargement local du modèle | — | ≤ 10 s | ≤ 20 s |
| Encodage image | — | ≤ 2,5 s | ≤ 8 s |
| Encodage texte | — | ≤ 2 s | ≤ 5 s |
| Variation max entre répétitions image/texte | — | ≤ 50 % | ≤ 50 % |
| Stockage disponible avant téléchargement | ≥ max(1 Gio, 1,2 × poids) | — | — |

Le benchmark local a une limite de 60 secondes et réalise deux encodages d'une
image synthétique et d'une requête synthétique. Le temps de transfert des poids
est distinct du temps de chargement/qualification ; le transfert n'est proposé
qu'après la préqualification et reste annulable.
Pendant les encodages réels, la durée de chaque image et requête est aussi
comparée au seuil de son palier ; le contrôle mémoire est répété après chaque
encodage image et après chaque requête.

Le palier Compatible limité est activé avec les mêmes garanties fail-closed,
mais avec les seuils plus permissifs du tableau. Toute mesure mémoire absente,
toute erreur, pression mémoire système ou instabilité classe l'appareil
Non compatible. Les seuils restent configurables pour permettre un ajustement
futur fondé sur des mesures, sans liste d'appareils codée en dur.

## Mesures selon la plateforme

- Android : le plugin `VisualDevice` rapporte la RAM totale, la mémoire système
  disponible, le drapeau de faible mémoire, le stockage disponible et le PSS du
  processus applicatif. Le PSS du renderer WebView n'est pas isolé par ce plugin ;
  la mémoire système disponible pendant le benchmark sert aussi de garde-fou.
  Si le plugin natif ou une mesure requise manque, Android échoue fermé au lieu
  de se rabattre sur des mesures navigateur moins complètes.
- Web et iOS : la qualification dépend de `navigator.deviceMemory` et de
  `performance.measureUserAgentSpecificMemory()`. Si une API ou mesure est
  indisponible, la fonctionnalité reste Non compatible. La présence d'un système
  d'exploitation ou une RAM annoncée seule ne suffit pas.
- Aucun parcours iOS natif n'est présent dans le dépôt ; la qualification et le
  traitement fail-closed doivent être validés sur un projet iOS avant d'y annoncer
  la disponibilité de la fonction.

## États utilisateur

- **Désactivée** : l'utilisateur n'a pas démarré la qualification ou l'a
  désactivée ; la recherche existante reste disponible.
- **Vérification / téléchargement / préparation** : progression visible et
  annulation disponible pendant le téléchargement et le benchmark.
- **Compatible / Compatible limité** : recherche disponible après qualification ;
  l'utilisateur peut la désactiver.
- **Non compatible** : aucune inférence visuelle ; la recherche par date, lieu,
  événement, personne et annotations reste disponible.
- La suppression des poids ne supprime pas les photos ni leurs originaux.

## Critères de clôture de la Phase 4

1. Indexer et rechercher uniquement les vignettes présentes localement ; vérifier
   le hash, le modèle et la référence photo, l'indexation incrémentale et la
   suppression des vecteurs liés à une photo supprimée.
2. Garder les résultats visuels dans leur panneau distinct ; vérifier que les
   résultats déterministes, les métadonnées et les annotations humaines ne sont
   jamais remplacés ni réordonnés.
3. Vérifier les paliers, mesures manquantes, dépassements, erreurs runtime,
   annulation, désactivation, requalification et suppression des poids par tests
   ciblés.
4. Construire Web et Android sans inclure les poids SigLIP. Confirmer qu'aucune
   requête réseau ni téléchargement n'a lieu avant l'action explicite ; après
   téléchargement, vérifier que le worker du benchmark et les inférences
   n'utilisent que le cache local.
5. Valider le parcours complet sur navigateur Web et sur Android WebView réel.
   iOS reste désactivé si les mesures requises sont indisponibles et ne peut pas
   être déclaré validé sans projet et essai natifs.
6. La Phase 4 reste ouverte tant que ces validations réelles ne sont pas
   documentées ; les seuils ne valent pas preuve de compatibilité sur tous les
   appareils.
