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
