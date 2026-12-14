# FACE-L2 — Campagne de mesure des scores d'identification et instruction de FACE-011

**Date : 15 décembre 2026.** Phase 7ter. Livrable FACE-L2-01 (rapport), avec FACE-L2-02 (jeu de données anonymisé : [CSV](./face-l2-dataset.csv), [JSON](./face-l2-dataset.json), [synthèse complète](./face-l2-summary.json)) et FACE-L2-03 (recommandation de seuils : [fiche](./face-l2-recommandation-seuils.md)). Suite de FACE-036.

**Cette campagne mesure ; elle ne décide pas.** Aucune écriture automatique n'a été activée, aucun seuil de l'application n'a été modifié, aucun modèle changé. Les seuils proposés ne sont pas appliqués.

## Protocole

- **Moteur** : celui de l'application (YuNet 2023mar + SFace 2021dec, ONNX Runtime Web 1.31.1), mêmes poids vérifiés par empreinte, même décodage borné (2 048 px, orientation EXIF), mêmes réglages du détecteur (seuil 0,35, NMS 0,35). Exécuté dans Chromium sur le PC par `scripts/face-l2-campaign.mjs`, **en blocage de tout accès réseau externe** (seules les tentatives d'amorçage de l'application vers `accounts.google.com` et `apis.google.com` ont été bloquées ; aucune donnée de la mesure ne sort).
- **Pourquoi sur PC** : l'application n'expose ni boîtes ni scores complets, nécessaires pour la relecture au niveau du visage. Recoupement avec les appareils : 33 visages détectés sur le PC comme sur Tab A8 et Pixel 10a, et les 26 couples photo-personne annotés trouvés en premier candidat, comme dans les campagnes précédentes.
- **Références** : trois références (une photo où la personne est seule), comme en Face-L0. L'identité n'est jamais utilisée : les références sont anonymisées en R1 à R3 (ordre aléatoire).
- **Relecture** : la vérité terrain est l'annotation locale du corpus (boîtes et codes de personnes), appariée aux visages détectés par recouvrement (IoU ≥ 0,3). Pour chaque premier candidat : **correcte** (la personne annotée est le candidat), **incorrecte** (autre personne enrôlée, ou personne non enrôlée), **indéterminée** (visage détecté sans annotation). Ce n'est pas une relecture humaine proposition par proposition.
- **Confidentialité** : photos, noms, fichiers, boîtes et gabarits restent en mémoire du processus et ne sont pas écrits. Le jeu publié ne contient que des identifiants anonymes (visage F001…, photo P01…, référence R1…), les trois meilleurs scores, la marge, le statut sous les seuils provisoires, la nature de la vérité (enrôlée, autre, non annotée), la relecture et l'indicateur « photo de référence ».
- **Résultats calculés avec et sans** les photos de référence (leur visage s'y retrouve avec un score de 1,0).

## Corpus

| Mesure | Valeur |
| --- | --- |
| Photos | 26 (7 sans visage, 8 avec un visage, 10 avec deux, 1 avec quatre) |
| Personnes annotées | 4 (10, 9, 7 et 6 visages) ; 3 enrôlées, 1 non enrôlée |
| Visages annotés / détectés | 32 / 33 ; tous les visages annotés sont détectés (rappel de détection 100 %), 1 détection sans annotation |
| Visages par nature | 26 d'une personne enrôlée · 6 d'une personne non enrôlée · 1 non annoté |
| Références | 3 ; le visage des photos de référence est inclus ou exclu selon l'analyse |

**Limite principale** : ce corpus est celui de Face-L0 (26 photos, 33 visages). Il n'est **pas plus représentatif** : il n'existe pas d'autre corpus annoté dans le dépôt ni dans le dossier fourni. Une seule personne non enrôlée y figure ; aucun visage d'apparenté, de sosie ou d'enfant à des âges différents ; l'éventail de périodes et de luminosité n'est pas mesuré.

## Distribution des scores (similarité cosinus du premier candidat)

| | n | min | p5 | p10 | p25 | médiane | moyenne | p75 | p90 | p95 | max |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Tous visages, références incluses | 33 | −0,028 | 0,030 | 0,060 | 0,431 | 0,630 | 0,533 | 0,681 | 0,813 | 1,000 | 1,000 |
| Tous visages, références exclues | 30 | −0,028 | 0,028 | 0,052 | 0,310 | 0,595 | 0,486 | 0,668 | 0,728 | 0,779 | 0,814 |
| Propositions **correctes** (références exclues) | 23 | 0,270 | 0,433 | 0,458 | 0,556 | 0,649 | 0,615 | 0,678 | 0,739 | 0,802 | 0,814 |
| Propositions **incorrectes** (6 visages d'une personne non enrôlée) | 6 | −0,028 | −0,015 | −0,002 | 0,026 | 0,044 | 0,046 | 0,079 | 0,096 | 0,100 | 0,104 |

Les scores s'organisent en deux groupes séparés : les visages d'une personne enrôlée entre 0,27 et 0,81, le visage non enrôlé entre −0,03 et 0,10. Aucun visage annoté n'est entre 0,10 et 0,27 (le seul visage détecté sans annotation a un score de 0,15 et une marge de 0,10, ce qui illustre le cas difficile : un visage inconnu qui se place entre les deux groupes). Le score de 0,75 des seuils provisoires est **très au-dessus de la zone utile** : seuls 5 visages sur 33 (2 sur 30 sans les références) l'atteignent.

Score minimum de la proposition correcte par référence : R1 0,450 ; **R2 0,270** (référence la plus faible) ; R3 0,491. La qualité de la photo de référence influe donc directement sur la couverture.

## Distribution des marges (premier moins deuxième candidat)

| | n | min | p5 | p10 | p25 | médiane | moyenne | p75 | p90 | p95 | max |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Tous, références incluses | 33 | 0,0005 | 0,008 | 0,065 | 0,098 | 0,259 | 0,242 | 0,318 | 0,434 | 0,496 | 0,661 |
| Tous, références exclues | 30 | 0,0005 | 0,006 | 0,059 | 0,085 | 0,248 | 0,211 | 0,310 | 0,329 | 0,414 | 0,437 |
| Correctes (références exclues) | 23 | 0,073 | 0,084 | 0,118 | 0,205 | 0,271 | 0,262 | 0,315 | 0,387 | 0,421 | 0,437 |
| Incorrectes | 6 | 0,0005 | 0,0006 | 0,0006 | 0,004 | 0,038 | 0,036 | 0,066 | 0,069 | 0,069 | 0,070 |

Ici la marge est **redondante avec le score** : les visages non enrôlés ont des scores proches de zéro pour tous les candidats, donc une marge faible. Elle protégerait surtout contre la confusion entre deux personnes enrôlées proches, **cas non observé dans ce corpus** (aucune confusion entre personnes enrôlées).

## Analyse des erreurs

| Résultat | Visages (références incluses) | Références exclues |
| --- | --- | --- |
| Propositions correctes | 26 | 23 |
| Propositions incorrectes | 6 (tous d'une personne non enrôlée) | 6 |
| Confusions entre deux personnes enrôlées | 0 | 0 |
| Indéterminées (visage non annoté) | 1 | 1 |
| Statut sous les seuils provisoires (0,75 / marge 0,10) | 5 candidats · 0 ambigu · 28 inconnus | 2 · 0 · 28 |

Les 6 « erreurs » sont des visages d'une personne qui n'est pas enrôlée : toute proposition à leur sujet serait fausse. Elles se distinguent nettement par leur score.

## Simulation du palier 1 (association automatique)

Taux d'erreur = incorrectes / (correctes + incorrectes) parmi les propositions ; intervalle de Wilson à 95 %. Couverture = visages proposés / visages du corpus.

| Seuil (similarité / marge) | Propositions (incl. réf.) | Erreurs | Couverture | Erreur max. plausible (95 %) | Propositions (excl. réf.) | Erreurs | Couverture | Erreur max. plausible (95 %) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0,75 / 0,10 (*très élevé*) | 5 | 0 | 15,2 % | 43,4 % | 2 | 0 | 6,7 % | 65,8 % |
| 0,70 / 0,10 | 7 | 0 | 21,2 % | 35,4 % | 4 | 0 | 13,3 % | 49,0 % |
| 0,65 / 0,10 | 14 | 0 | 42,4 % | 21,5 % | 11 | 0 | 36,7 % | 25,9 % |
| **0,60 / 0,10** (*élevé*) | 18 | 0 | 54,5 % | 17,6 % | 15 | 0 | 50,0 % | 20,4 % |
| 0,55 / 0,10 | 19 | 0 | 57,6 % | 16,8 % | 16 | 0 | 53,3 % | 19,4 % |
| 0,50 / 0,10 | 21 | 0 | 63,6 % | 15,5 % | 18 | 0 | 60,0 % | 17,6 % |
| 0,45 / 0,05 (*moyen*) | 24 | 0 | 72,7 % | 13,8 % | 21 | 0 | 70,0 % | 15,5 % |
| 0,40 / 0,10 | 24 | 0 | 72,7 % | 13,8 % | 21 | 0 | 70,0 % | 15,5 % |
| 0,30 / 0 | 25 | 0 | 75,8 % | 13,3 % | 22 | 0 | 73,3 % | 14,9 % |

Aucune erreur observée à aucun seuil de 0,30 à 0,80. Cette absence **ne démontre pas** un taux d'erreur faible : avec 18 propositions sans erreur, un taux réel jusqu'à 17,6 % reste compatible avec l'observation. La grille complète (scores de 0,30 à 0,90, marges de 0 à 0,30) est dans la [synthèse](./face-l2-summary.json).

## Simulation des paliers 2 et 3 (modèle D)

Le palier 2 est le visage qui dépasse un plancher mais pas le palier 1 ; le palier 3 le reste. Planchers testés (0,30 / 0 ; 0,35 / 0,05 ; 0,40 / 0,05) : résultats identiques, car aucun visage n'a un score entre 0,30 et 0,40.

| Palier 1 | Palier 1 (visages, part) | Palier 2 (visages, part) | Palier 2 : visages à corriger | Palier 3 (visages, part) |
| --- | --- | --- | --- | --- |
| 0,75 / 0,10, refs incluses | 5 (15,2 %) | 20 (60,6 %) | 0 | 8 (24,2 %) |
| 0,75 / 0,10, refs exclues | 2 (6,7 %) | 20 (66,7 %) | 0 | 8 (26,7 %) |
| 0,60 / 0,10, refs incluses | 18 (54,5 %) | 7 (21,2 %) | 0 | 8 (24,2 %) |
| **0,60 / 0,10, refs exclues** | **15 (50,0 %)** | **7 (23,3 %)** | **0** | **8 (26,7 %)** |
| 0,45 / 0,05, refs incluses | 24 (72,7 %) | 1 (3,0 %) | 0 | 8 (24,2 %) |
| 0,45 / 0,05, refs exclues | 21 (70,0 %) | 1 (3,3 %) | 0 | 8 (26,7 %) |

Le palier 3 contient les mêmes 8 visages dans toutes les lignes : les 6 visages de la personne non enrôlée (correctement laissés inconnus), un visage enrôlé au score de 0,27 (non identifié) et un visage détecté sans annotation.

## Réponses explicites

**1. Quelle proportion des visages pourrait être placée en palier 1 ?** Selon le seuil : 7 % (0,75) à 50 % (0,60 / 0,10) et 70 % (0,45 / 0,05) en excluant les références ; 15 %, 55 % et 73 % en les incluant. Sans erreur observée.

**2. Quelle proportion devrait rester en palier 2 ?** Avec le palier 1 à 0,60 / 0,10 : 21 à 23 % (7 visages, répartis sur les personnes enrôlées) ; 3 % avec 0,45 / 0,05 ; 61 à 67 % avec 0,75 / 0,10.

**3. Quelle proportion resterait inconnue ?** 24 à 27 %, quelle que soit la configuration testée : c'est un plancher propre au corpus (personne non enrôlée, un visage à score faible, un visage non annoté), non une conséquence du seuil.

**4. Existe-t-il un seuil permettant peu d'erreurs, une couverture significative et une expérience acceptable ?** Sur ce corpus, oui : **0,60 / 0,10** donne 0 erreur sur 15 à 18 propositions, 50 à 55 % d'association automatique, 21 à 23 % de visages en relecture groupée (de l'ordre de 3 actions de groupe, une par personne, au lieu de 30 validations photo par photo), et 24 à 27 % laissés inconnus. **Cette réponse n'est pas une qualification** : l'incertitude statistique est large (erreur plausible jusqu'à 17,6–20 %), le corpus ne contient pas de cas difficiles et une seule personne non enrôlée.

## Impacts du modèle D (corpus sans références, seuils recommandés)

| Indicateur | Valeur |
| --- | --- |
| Visages identifiés automatiquement | 15 sur 30 (50 %) |
| Visages proposés en relecture groupée | 7 sur 30 (23 %) |
| Visages laissés inconnus | 8 sur 30 (27 %) |
| Erreurs écrites automatiquement (observé) | 0 |
| Actions utilisateur nécessaires | une relecture groupée par personne concernée (≤ 3) au lieu d'une validation par visage |

## Critère de sortie

| Critère FACE-011 | État |
| --- | --- |
| Distributions de scores connues | Oui (scores, marges, par nature de visage) |
| Taux d'erreur connus | Observés (0 erreur à 0,30–0,80) avec intervalles de confiance larges ; **non établis** pour des cas difficiles |
| Seuils recommandés documentés | Oui ([fiche](./face-l2-recommandation-seuils.md)) ; non appliqués |
| Impacts du modèle D quantifiés | Oui, sur ce corpus |

**FACE-011 est instruite sur ce corpus ; elle n'est pas qualifiée.** Aucune écriture automatique n'est activée ; l'activation demande une décision explicite et la levée de `FACE_AUTOMATIC_ASSOCIATIONS_QUALIFIED`.

## Réserves

- Corpus identique à Face-L0 : 26 photos, 33 visages, 4 personnes (3 enrôlées), une seule personne non enrôlée ; pas de visages d'apparentés ni de sosies, risque principal pour une famille ; pas de variation d'âge mesurée ; luminosité et angles non mesurés.
- Une seule référence par personne ; la référence R2 est nettement plus faible.
- Vérité terrain issue de l'annotation locale (non vérifiée de façon indépendante), appariement par recouvrement ; un visage non annoté reste « indéterminé ».
- Mesure sur PC (moteur identique, recoupée avec les appareils par le nombre de visages et les couples annotés) ; les scores par visage n'ont pas été rejoués sur appareil.
- Le premier candidat est toujours l'une des trois personnes enrôlées : la mesure ne contient pas de scénario avec beaucoup de personnes enrôlées (plus de personnes ⇒ plus de risque de confusion).

## Suite recommandée

Avant toute décision d'activation : une seconde campagne, avec le même script, sur un corpus plus large et annoté, incluant des apparentés et des visages non enrôlés proches, plusieurs périodes et conditions de lumière, au moins 5 personnes enrôlées et 200 visages ou davantage. Le script accepte un autre corpus et une autre annotation ; il n'écrit que des données anonymisées.
