# Protocole E.4 — qualification du rapprochement facial

**Statut : protocole de travail proposé, à faire approuver avant campagne.** Les
tests synthétiques valident le code et le calcul des métriques ; ils ne qualifient
pas YuNet/SFace sur des personnes. L'évaluation réelle attend les autorisations
E.6 et les décisions produit consignées dans le [registre](../architecture/face-decision-register.md).

## Séparation des jeux

1. Adjuger les annotations discordantes avec une procédure documentée ; conserver
   les versions et la provenance des corrections.
2. Dédupliquer les images et rafales avant toute partition.
3. Séparer par personne les cohortes de développement/calibration et la cohorte
   d'évaluation finale. Dans la cohorte finale, les références d'enrôlement et les
   photos-sondes d'une même personne sont nécessaires au test, mais doivent venir
   de prises distinctes ; aucune image, rafale ou dérivation ne traverse les jeux.
4. Tenir à part les personnes inconnues (non enrôlées) et n'utiliser aucun résultat
   final pour régler le prétraitement, le seuil ou l'agrégation.
5. Figer empreintes des modèles, prétraitement, dimensions, seuils et protocole
   avant d'ouvrir les résultats finaux.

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
- Tests à ajouter au lot 8 : `tests/face-e4-protocol.test.js` pour l'intégrité des
  partitions, la déduplication et le calcul des métriques sur données synthétiques.
- Le harnais réel doit lire un corpus autorisé depuis un emplacement externe au
  dépôt et ne produire que des résultats agrégés ; jamais de photo, embedding,
  profil ou fichier source dans Git, logs CI ou rapport public.
- Le rapport final doit identifier l'évaluateur, la version du protocole et la
  décision produit, sans être présenté comme validation légale.
