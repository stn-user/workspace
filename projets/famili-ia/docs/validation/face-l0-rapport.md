# Rapport Face-L0 — Qualification finale sur Pixel 10a

**Date : 14-15 décembre 2026.** Phase 7ter. Aucun changement d'UX, d'écran ni de fonctionnalité : seuls un champ de mesure (statut thermique) et le niveau de batterie ont été ajoutés aux scripts de campagne. Suite de [l'activation contrôlée](./face-activation-controlee-rapport.md) ; décision FACE-034 (appareil et corpus personnels de test, traitement local).

## Protocole

Identique à celui de la Tab A8 :

- **Build :** même APK `fr.familiia.app.facetest`, SHA-256 `C7CE46F24B673054DBEED958E23A27C10C1B9D7C2191ACD92873B2CF78114466`.
- **Corpus :** mêmes 26 photos JPG réelles, mêmes 3 références, mêmes membres, mêmes paramètres (seuils provisoires FACE-experimental).
- **Scripts :** `scripts/face-device-w3.mjs` (parcours) et `scripts/face-device-w2.mjs` (coffre). Application remise à zéro avant chaque exécution ; deux exécutions complètes.
- **Appareil :** Google Pixel 10a, Android 17 (API 37), 7,4 Go de RAM, branché en USB pendant l'essai (batterie 52 %), température initiale 31,2 °C. L'application standard installée sur le Pixel n'a pas été touchée.

Les deux exécutions ont produit les mêmes résultats fonctionnels que sur la Tab A8. Les noms et photos du corpus ne sont jamais écrits ; la preuve agrégée est dans [face-l0-pixel-10a.json](./face-l0-pixel-10a.json).

## Résultats Pixel 10a

| Mesure | Exécution 1 | Exécution 2 |
| --- | --- | --- |
| Références créées | 3/3 | 3/3 |
| Temps de création d'une référence | 4,6 · 4,7 · 4,6 s | 6,8 · 4,7 · 5,8 s |
| Analyse (26 photos) | 18,5 s | 18,6 s |
| Temps moyen par photo | 711 ms | 715 ms |
| Délai avant la première photo (chargement du moteur) | ≈ 4,9 s | ≈ 4,8 s |
| Visages détectés | 33 sur 19 photos ; 7 photos sans visage | idem |
| Suggestions | 33 visages avec propositions, 0 sans proposition | idem |
| Confirmation / refus | 1 confirmée (coffre), 1 refusée sans association | idem |
| Révocation | 1,8 s ; associations de la personne 1 → 0 ; coffre : références 3 → 2, associations 2 → 1 ; nouvelle référence bloquée jusqu'à réautorisation | 1,8 s, idem |
| PSS maximal de l'application | import 964 Mo · référence 765 Mo · analyse 639 Mo | import 979 Mo · référence 785 Mo · analyse 675 Mo |
| Mémoire disponible minimale | import 362 Mo · référence 521 Mo · analyse 321 Mo | import 289 Mo · référence 510 Mo · analyse 379 Mo |
| Température batterie | 31,2 → 32,8 °C | 32,8 → 34,3 °C |
| Statut thermique Android | 0 (aucun) sur toute l'exécution | 0 (aucun) |
| Batterie | 52 % → 52 % (branché) | 52 % → 51 % (branché) |
| Stabilité | Aucun arrêt, aucun plantage, aucune fermeture par manque de mémoire ; historique des sorties de processus : seulement arrêts forcés volontaires du script du coffre | idem |

Coffre natif sur Pixel 10a : `FaceVaultCryptoTest` réussi (1 test, 0 échec) ; 14/14 contrôles natifs (chiffrement, intégrité, instantané dans `no_backup`, clé stable après redémarrage, purge). L'application d'essai a été désinstallée par le test instrumenté : aucune référence ni association ne subsiste sur le Pixel.

## Comparaison Tab A8 vs Pixel 10a

| Mesure | Tab A8 (3,5 Go, Android 14) | Pixel 10a (7,4 Go, Android 17) | Écart |
| --- | --- | --- | --- |
| Création d'une référence | 10,3–11,1 s | 4,6–6,8 s | ≈ 2× plus rapide |
| Analyse de 26 photos | 54–55 s | 18,5 s | ≈ 3× plus rapide |
| Temps par photo | ≈ 2,1 s | ≈ 0,71 s | ≈ 3× |
| Chargement du moteur | ≈ 8–11 s | ≈ 4,8 s | ≈ 2× |
| Révocation | 0,7–1,6 s | 1,8 s | équivalent |
| PSS en analyse | 524 Mo | 639–675 Mo | plus élevé sur Pixel (budgets mémoire plus larges) |
| PSS en import de photos | 911 Mo | 964–979 Mo | comparable |
| Mémoire disponible minimale | 329 Mo | 289 Mo | comparable : les deux ont peu de marge à l'import de photos lourdes |
| Température batterie max | 23,0 °C | 34,3 °C | échauffement de ≈ 3,1 °C sur 3 min, statut thermique 0 |
| Résultats fonctionnels (visages, suggestions, comparaison agrégée avec l'annotation) | identiques | identiques | — |

Comparaison avec l'annotation locale (totaux agrégés, non qualificatifs) : mêmes totaux sur les deux appareils (26 couples photo-personne retrouvés en premier candidat, 4 premiers candidats hors annotation). Les résultats sont donc indépendants de l'appareil.

## Critère de sortie

**1. Les performances sont-elles compatibles avec un usage réel sur Pixel 10a ?** Oui pour un usage interactif et par lots modestes : une référence en ≈ 5 s, 0,7 s par photo (≈ 12 min pour 1 000 photos, ≈ 1 h pour 5 000, en premier plan et sans le temps d'import), révocation en moins de 2 s. Limites : mesure sur 26 photos et sur ≈ 3 minutes seulement, donc la tenue thermique sur plusieurs milliers de photos n'est pas démontrée ; l'appareil était branché ; l'import de photos lourdes (pas la fonction visage) consomme jusqu'à 979 Mo.

**2. La stabilité est-elle satisfaisante ?** Oui sur ce protocole : deux exécutions complètes identiques, aucun arrêt ni plantage, aucune fermeture par manque de mémoire, statut thermique Android 0.

**3. La fonctionnalité peut-elle devenir visible dans les parcours principaux ?** Techniquement oui sur la cible : rien dans les mesures ne la contre-indique. Elle peut être présentée dans Famille et la démonstration du build d'essai comme « suggère, vous confirmez, tout reste sur l'appareil ». Pour le produit standard, la visibilité dépend de décisions non techniques (point 4). UX-L5 peut se concevoir autour de l'hypothèse « l'analyse est rapide et locale sur Pixel 10a ».

**4. Existe-t-il encore un blocage majeur justifiant de la conserver hors du produit standard ?** Aucun blocage technique démontré sur le Pixel 10a. Restent des conditions d'activation dans le produit standard, toutes hors performance :

- **Distribution des poids** : YuNet et SFace (≈ 38,9 Mo) et le runtime ONNX (environ 73 Mo de fichiers WASM dans le build, dont des variantes inutilisées) ne sont pas dans le build standard (FACE-007) ; il faut une décision de distribution.
- **Fiabilité non qualifiée** : seuils provisoires, aucun taux de fausses acceptations, corpus de 26 photos incluant les photos de référence, un seul appareil de référence.
- **Photos importées dans la session seulement** (FACE-032) : l'usage réel demande de réimporter après chaque redémarrage tant qu'aucune source persistante n'existe.
- **Gates E.4/E.5/E.6** et validations de consentement/mineurs (FACE-009/018) restant des conditions de revendication ; coffre Android non qualifié « matériel » (FACE-012).
- **Appareils moins puissants** : sur la Tab A8, l'analyse est 3 fois plus lente et la mémoire disponible tombe à ≈ 330 Mo ; une garde par capacité d'appareil reste à prévoir (le paramétrage actuel n'en possède pas pour la fonction visage).

## Réserves de la mesure

Pixel 10a branché en USB (charge en cours) ; pas de mesure d'une session longue ; statut thermique non relevé sur la Tab A8 (mesure ajoutée seulement pour le Pixel) ; PSS et mémoire disponible échantillonnés toutes les 3–4 secondes, pas de pic instantané garanti ; parcours piloté par script via le débogage WebView ; comparaison de précision non qualificative.
