# Protocole E.4 — qualification du rapprochement facial

**Statut : protocole de travail proposé, non figé et à faire approuver avant toute
campagne réelle.** Le harnais initial est strictement synthétique. Ses tests
valident le partitionnement et le calcul des métriques ; ils ne qualifient pas
YuNet/SFace sur des personnes. L'évaluation réelle attend les autorisations E.6 et
les décisions produit consignées dans le
[registre](../architecture/face-decision-register.md).

## Annotations et ouverture du test

- Avant tout accès au corpus réel, faire adjuger les annotations discordantes par
  une procédure approuvée ; tracer versions et provenance des corrections hors du
  dépôt.
- Définir les critères produit et faire approuver/fixer le protocole, les modèles,
  le prétraitement et la grille de calibration avant d'ouvrir le test indépendant.
- Le registre FACE-011 n'a pas encore fixé les seuils, tolérances FAR/FRR ni la
  couverture minimale. Le brouillon E.6 bloque l'accès aux données réelles : ces
  décisions et autorisations restent des prérequis, pas des valeurs à déduire du
  harnais synthétique.

### État du corpus historique — 7 décembre 2026

Les éléments ci-dessous décrivent une évaluation exploratoire historique déjà
rapportée. Ils ne constituent pas la campagne prospective décrite par ce protocole,
ne qualifient pas le modèle et n'autorisent aucune nouvelle analyse réelle.

| Élément | Niveau de preuve | État |
|---|---|---|
| Composition actuelle | Établi | 27 JPG retrouvés; les 27 copies de revue ont des SHA-256 identiques aux originaux actuels. |
| Périmètre MOV | Établi par déclaration utilisateur | Les 2 MOV étaient volontairement exclus avant les analyses; le protocole porte sur des JPG. Leur absence actuelle n'est pas un écart. |
| Lien avec les exécutions historiques | Partiellement établi | Les copies de revue correspondent aux originaux actuels; aucun manifeste contemporain des entrées des benchmarks n'a été retrouvé. |
| Revue indépendante | Établi pour le paquet retrouvé | Feuille de revue et synthèse retrouvées; 17/27 accords de comptage, 21/27 accords présence/absence et 2/25 paires à IoU ≥ 0,5 sont confirmés par la synthèse. |
| Autorisations | Non retrouvées dans les pièces examinées | Les rapports décrivent le corpus comme autorisé, mais aucun justificatif n'a été retrouvé. |
| Annotations initiales / adjudication finale | Non retrouvées / incomplètes | Les annotations initiales ne sont pas présentes; le modèle de ground truth adjudicée reste vierge. |
| Mesures historiques de modèle | Rapportées | Les métriques figurent dans les documents E.4/E.6, mais les scripts historiques, exports bruts et journaux permettant de les reproduire n'ont pas été retrouvés. |

Le script [`face-e4-evaluation.js`](../../scripts/face-e4-evaluation.js) reste
synthétique et n'est pas le script des mesures historiques. Ne pas traiter les
résultats rapportés comme une qualification indépendante ou un go/no-go E.4.

### Décision du propriétaire — préparation d'une nouvelle recette locale

Le 7 décembre 2026, le propriétaire du projet a autorisé la préparation d'une
nouvelle recette locale sur le même périmètre des 27 JPG retrouvés si les preuves
historiques nécessaires restent manquantes. Cet accord porte sur l'usage du
propriétaire pour la recette ; il ne prouve ni la provenance des images ni
l'autorisation des personnes représentées, et ne constitue pas un avis juridique.

Avant toute lecture ou analyse des JPG, il faut confirmer que les droits et
autorisations nécessaires couvrent cette activité, fixer le protocole et les
critères FACE-011, et établir les annotations/adjudications nécessaires. La
composition actuelle des 27 images n'établit pas qu'elles permettent une
séparation suffisante entre références, calibration et test indépendant. Si le
corpus ne satisfait pas ces critères, ne pas le forcer : documenter le manque et
demander une décision avant tout élargissement.

Conserver sans écrasement les copies, empreintes, rapports et pièces historiques
déjà retrouvés. Toute nouvelle recette doit avoir un manifeste horodaté, les
empreintes des entrées, la version du protocole/modèle, les paramètres, les
exclusions et les sorties agrégées. Garder les photos et toute table de
correspondance hors du dépôt, des journaux et des rapports partagés. Les sorties
restent candidates et mesures agrégées seulement, sans noms ni association
persistée (FACE-029). Cette mise à jour documentaire n'a traité aucune photo.

## Séparation des jeux et harnais initial

- `scripts/face-e4-evaluation.js` n'accepte pour l'instant que le mode
  `--synthetic` et fabrique ses propres données déterministes. Il ne lit aucun
  chemin de corpus ; les modes de corpus réel et d'adjudication réelle ne sont pas
  implémentés.
- Le partitionnement déterministe relie les personnes et leurs groupes
  d'acquisition, puis garde chaque composante entière dans calibration ou test.
  Les deux partitions doivent contenir des personnes enrôlées et inconnues.
- Dans chaque partition, les personnes enrôlées ont une galerie et des sondes
  provenant de groupes d'acquisition distincts ; les inconnus ne fournissent que
  des sondes. Une image dont l'empreinte synthétique est dupliquée est rejetée
  avant partitionnement. Un groupe d'acquisition représente les rafales, séances
  ou dérivations à garder ensemble.
- La calibration balaie uniquement les grilles de similarité et de marge et le
  plafond FAR explicitement fournis. Elle minimise le FRR observé sous ce plafond.
  Les mêmes seuils calibrés sont ensuite mesurés sur la partition test tenue à
  l'écart ; ils ne sont ni des seuils produit approuvés ni des seuils de production.
- Les mesures sont au niveau requête : identification correcte 1:N parmi les
  personnes enrôlées, FRR = requêtes enrôlées non identifiées correctement, FAR =
  requêtes de personnes inconnues acceptées, couverture acceptée et abstention
  inconnue. Une mauvaise identité attribuée à une personne enrôlée compte comme
  FRR et est aussi rapportée en méprise.
- Les intervalles à 95 % utilisent un bootstrap percentile par personne, séparé
  pour FAR et FRR ; les sondes d'une personne restent groupées. Le nombre de
  grappes est publié. Des grappes trop peu nombreuses, notamment une seule,
  rendent l'intervalle non informatif et interdisent toute conclusion qualité.
- Les empreintes exactes sont contrôlées par le harnais. La détection des
  quasi-doublons et l'adjudication des dérivations restent une étape humaine à
  définir et prouver avant tout corpus réel ; le harnais synthétique ne les
  automatise pas.

Lancer uniquement le scénario mécanique synthétique :

```powershell
node scripts\face-e4-evaluation.js --synthetic
node --test tests\face-e4-evaluation.test.js
```

Le rapport porte toujours `status: synthetic-mechanics-only` et
`qualification: false`, et ne contient que des compteurs, mesures agrégées,
seuils de calibration synthétique et limites.

## Mesures et rapport

- Détection : précision/rappel, faux positifs/négatifs et conditions d'image.
- Rapprochement : FAR/FRR, identification 1:N, taux d'abstention et couverture.
- Rapporter les intervalles d'incertitude en tenant compte du regroupement par
  personne/séance ; ne pas traiter toutes les paires comme observations
  indépendantes.
- Publier les critères décidés avant le test, le nombre de personnes/séances,
  les erreurs, les exclusions, les limites et le comportement de « inconnu ».
- Échec, échantillon insuffisant ou intervalles incompatibles avec les critères :
  aucune proposition nominative ; pas de seuil choisi après coup.

## Tests et traçabilité

- Tests de mécanique existants : `tests/face-matching.test.js`,
  `tests/face-onnx-engine.test.js`, `tests/face-analysis-task.test.js` et les E2E
  du worker. Ils valident des fonctions et fixtures synthétiques, pas la qualité
  biométrique.
- Tests du premier jalon : `tests/face-e4-evaluation.test.js` vérifie les
  partitions reproductibles sans fuite de personne/acquisition, le rejet des
  doublons et annotations non adjugées, l'isolation calibration/test et les
  métriques/intervalles sur données synthétiques.
- Un futur harnais réel devra lire exclusivement un corpus autorisé depuis un
  emplacement externe au dépôt et ne produire que des résultats agrégés ; jamais
  de photo, embedding, profil, identifiant de personne ou chemin source dans Git,
  les logs CI ou un rapport public.
- Le rapport final doit identifier l'évaluateur, la version du protocole et la
  décision produit, sans être présenté comme validation légale.
