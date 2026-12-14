# FACE-L2-03 — Recommandation de seuils (non appliquée)

**Date : 15 décembre 2026.** Issue de [FACE-L2](./face-l2-rapport.md). **Ces valeurs ne sont ni appliquées ni activées** : `FACE_AUTOMATIC_ASSOCIATIONS_QUALIFIED` reste `false` et la configuration de l'application n'est pas modifiée. L'activation exige une décision explicite du responsable (FACE-011, FACE-036).

## Valeurs recommandées pour la prochaine étape d'évaluation

| Palier | Condition recommandée (premier candidat) | Effet | Sur le corpus mesuré (références exclues) |
| --- | --- | --- | --- |
| **1. Association automatique** | similarité ≥ **0,60** et marge ≥ **0,10** | Identification écrite, réversible, annulable par analyse | 15 visages sur 30 (50 %), 0 erreur observée (erreur plausible jusqu'à 20,4 %) |
| **2. Relecture groupée par personne** | similarité ≥ **0,35** et marge ≥ **0,05**, sous le palier 1 | Proposition regroupée par personne | 7 visages (23 %), 0 à corriger |
| **3. Aucune association** | en dessous du palier 2, ou statut ambigu, ou personne non autorisée | Rien n'est écrit ni proposé | 8 visages (27 %), dont les 6 visages d'une personne non enrôlée |

## Pourquoi ces valeurs

- **0,60 pour le palier 1** : au-dessus de ce seuil la couverture chute vite (42 % à 0,65, 21 % à 0,70, 15 % à 0,75) ; en dessous elle progresse peu (60 % à 0,50, 70 % à 0,45). 0,60 est à 0,50 au-dessus du plus haut score observé pour un visage non enrôlé (0,104), une marge de sécurité large **sur ce corpus**.
- **0,10 de marge** : garde-fou contre la confusion entre deux personnes enrôlées ; redondant ici, utile quand plusieurs proches se ressemblent.
- **0,35 pour le palier 2** : se situe entre les deux groupes observés (aucun visage annoté entre 0,11 et 0,27 ; le visage non annoté à 0,15 reste sous ce plancher) et reste proche de la valeur indiquée dans la documentation publique du modèle SFace (cosinus ≈ 0,36, à vérifier sur la source avant toute décision).
- **Le seuil provisoire actuel (0,75 / 0,10) est à écarter pour le palier 1** : il ne retient que 7 à 15 % des visages et renvoie 61 à 67 % des visages en relecture alors qu'aucune de ces propositions n'est fausse dans la mesure.

## Conditions avant toute activation du palier 1

1. Seconde campagne sur un corpus plus large (≥ 5 personnes enrôlées, ≥ 200 visages, apparentés et visages non enrôlés proches, plusieurs périodes et lumières). Si des visages non enrôlés atteignent ou dépassent 0,50, relever le seuil du palier 1.
2. Décision explicite du responsable sur les valeurs finales et sur le plafond de corrections du frein (Face-L1C).
3. Mécanismes de confiance de Face-L1C en place : contrôle d'échantillon à la première analyse d'une personne, frein automatique, annulation par analyse, conservation locale de score, marge, palier et résultat de relecture.
4. Évolution du schéma du coffre (identifiant d'analyse, provenance, refus multiples) et levée documentée de `FACE_AUTOMATIC_ASSOCIATIONS_QUALIFIED`.
5. Qualité de la référence : proposer à l'utilisateur de remplacer une référence dont les propositions correctes sont proches du plancher (cas de la référence R2 : minimum 0,27 contre 0,45–0,49 pour les autres).

## Confiance dans ces valeurs

**Faible à moyenne.** Elles reposent sur 30 à 33 visages, une seule personne non enrôlée et aucun cas d'apparentés. Elles servent de point de départ pour la prochaine campagne, pas de seuils de production.
