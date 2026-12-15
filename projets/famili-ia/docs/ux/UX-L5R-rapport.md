# UX-L5R — Validation réelle de l'intégration « Identification des membres » sur Pixel 10a

**Date : 15 décembre 2026.** Phase 7ter. Suite de [UX-L5](./ux-l5-implementation-rapport.md) et de [FACE-038](../architecture/face-decision-register.md). Preuves : [ux-l5r-pixel-10a.json](../validation/ux-l5r-pixel-10a.json) (compteurs et durées anonymisés), [captures](./captures-ux-l5r/) (noms de fichiers masqués, pseudonymes « Membre A… D »), pilote [face-device-l5r.mjs](../../scripts/face-device-l5r.mjs).

> **Portée.** Cette validation concerne le **build d'évaluation `faceTest`** défini par FACE-037 et FACE-038 (appareil et corpus personnels de test, FACE-034). Elle **ne vaut ni approbation du mécanisme pour le produit standard**, ni qualification des seuils (FACE-011 reste non qualifiée), ni décision de diffusion générale. Aucun seuil, modèle, RevenueCat ni C-03B n'a été modifié. Le build standard est inchangé (`npm run check:face-isolation` : aucun poids ONNX ni worker).

## Ce qui a réellement été exécuté

| Élément | Valeur |
| --- | --- |
| Appareil | Google Pixel 10a, Android 17 (API 37), branché en USB (batterie 65 %) |
| Build | APK `fr.familiia.app.facetest` v1.0-face-test, reconstruit depuis le commit `47d4adf` (UX-L5), SHA-256 `5E2A9274B7E854C9FFC22BCB227CBF1099DF2A61A67C6C85C05B6836758DBFF0`, installé par `adb install -r` ; l'application standard n'a pas été touchée |
| Moteur | Réel (YuNet 2023mar + SFace 2021dec, ONNX Runtime Web), coffre Android réel |
| Données | 26 photos réelles du corpus de test personnel (même corpus que Face-L0 et Face-L2), annotation locale ; 3 personnes enrôlées (références = photos où la personne est seule), 1 personne annotée non enrôlée ; 4 membres pseudonymisés. **Aucune photo, aucun nom, aucune empreinte versés au dépôt** ; données de l'application de test effacées de l'appareil après l'essai |
| Pilotage | Script CDP (`face-device-l5r.mjs`) qui actionne l'écran réel de l'application dans la WebView ; il n'écrit que des compteurs, des durées et des pseudonymes |
| Exécutions | Trois exécutions complètes (application remise à zéro avant chacune). Run 1 : 30/31 contrôles ; run 2 : 31/32 ; **run 3 : 32/32 (référence du présent rapport)**. Les deux échecs des runs 1 et 2 étaient des défauts du script (texte de l'accord tronqué ; formulaire envoyé avant la fin de la préparation du portrait, alors que l'application désactive correctement le bouton), corrigés ensuite. Les résultats fonctionnels (33 visages, 16/9/8, 12/2/8, 17/5/8) sont identiques d'une exécution à l'autre |

Non exécuté : toute démonstration au-delà de ces 26 photos, redémarrage de l'application, accessibilité (TalkBack), mode sombre, annulation en cours d'analyse, source de photos persistante.

## Constat par étape

| Étape | Résultat observé |
| --- | --- |
| 1. Membres, portraits, état | 4 membres créés ; un portrait synthétique s'affiche sur la fiche **sans créer de référence** (état « Pas de référence » conservé). Préparation du portrait ≈ 4 s sur l'appareil, bouton d'envoi désactivé pendant ce temps |
| 2. Références | Création des 3 références : 4,6–4,7 s chacune. Remplacement : nouvelle référence créée, ancienne retirée (références du coffre : 3 → 3). Suppression : 3 → 2, état « Autorisée, sans référence ». Recréation : 3 |
| 3. Analyse complète | 26 photos, **33 visages**, 22,1 s ; résumé affiché : **16 identifications automatiques, 9 à relire, 8 inconnus**, 0 correction conservée |
| 4. Palier 1 | 16 associations affichées dans Famille = 16 entrées écrites dans le coffre ; provenance « Identifiée par Famili-IA », date et « confiance élevée » affichées sur chacune |
| 4. Palier 2 | 9 propositions regroupées en 3 groupes par personne ; **2 boutons par groupe, aucun bouton par photo** ; « Confirmer le groupe » : 5 photos confirmées en un geste (coffre 16 → 21) ; « Aucune de ces photos n'est… » retire un groupe |
| 4. Palier 3 | 8 visages inconnus listés, aucune association écrite pour eux ; aucun visage de la personne non enrôlée n'a été associé |
| 5. Corrections | « Ce n'est pas cette personne » individuel (retirée, message explicite) ; correction vers une autre personne (l'association change de personne, provenance « Corrigée ») ; correction groupée de 2 photos en une action |
| 6. Réanalyse | Analyse 2 : **6/6 décisions utilisateur conservées à l'identique** (confirmées et corrigées), **3/3 visages rejetés non reproposés**, le résumé annonce 11 corrections conservées (6 + 3 rejets + 2 rejets de groupe), aucune décision écrasée en « automatique » |
| 7. Révocation | « Retirer l'autorisation et supprimer la référence » : 2,7 s ; les 7 associations de la personne disparaissent, celles des autres (11) sont conservées ; coffre : références 3 → 2, associations 23 → 13 ; carte « Autorisation retirée » ; nouvelle référence bloquée jusqu'à réautorisation |
| 8. Nouvelle référence + relance | Réautorisation puis nouvelle référence : 4,7 s. Analyse 3 : 17 automatiques, 5 à relire, 8 inconnus ; la personne révoquée est de nouveau identifiée (7 photos) ; les décisions des autres personnes sont conservées |
| Annulation d'analyse | Les 17 identifications automatiques de l'analyse sont retirées, la décision utilisateur restante est conservée (coffre : 3 entrées) |
| Famille ↔ Recherche | Pour chaque personne, Recherche renvoie **le même nombre de photos** que Famille (5/5, 6/6, 7/7) avec les mêmes provenances (« Corrigée » 1/1, « Identifiée par Famili-IA » 5/5, 5/5, 7/7). Compteurs et libellés seulement : cette vue affiche des vignettes et n'a pas été capturée |

Répartition des paliers sur l'analyse 1 : 16 / 9 / 8 sur 33 visages (48 % / 27 % / 24 %), cohérente avec la simulation Face-L2 (50–55 % / 21–23 % / 24–27 %).

**Exactitude constatée (niveau photo, par comparaison avec l'annotation locale).** Palier 1 : 16/16 conformes (12/12 hors photos de référence, dont le visage retrouve trivialement sa propre personne) ; palier 2 : 9/9 des propositions étaient conformes. Les 18 associations de l'analyse 2 contiennent 1 association non conforme : c'est **la correction volontairement erronée** du test 5.2 (une association exacte déplacée vers une autre personne pour vérifier le mécanisme), pas une erreur du moteur. La comparaison porte sur la présence de la personne dans la photo, pas sur le visage exact. **Zéro erreur observée sur 26 photos et une seule personne non enrôlée ne mesure pas un taux d'erreur** : la borne plausible de Face-L2 (jusqu'à ≈ 20 %) reste la référence.

## Mesures techniques (constatées, sans optimisation)

| Mesure | Valeur |
| --- | --- |
| Analyse de 26 photos (3 exécutions) | 22,1 s · 22,4 s · 22,6 s (≈ 0,85 s par photo, interface comprise ; Face-L0 : ≈ 0,71 s) |
| Création d'une référence | 4,6 · 4,7 · 4,7 s |
| Révocation | 2,7 s (Face-L0 : 1,8 s ; ici avec davantage d'associations à purger) |
| Mémoire (PSS de l'application) | import 819 Mo · références 780 Mo · analyse 635 Mo (Face-L0 : 964–979 · 765–785 · 639–675) |
| Mémoire disponible minimale | 885 Mo (import), 933 Mo (références), 934 Mo (analyse) |
| Température batterie / statut thermique | 32,7 → 34,7 °C (l'appareil était déjà tiède après deux exécutions) ; statut thermique Android 0 sur toute l'exécution |
| Batterie | 65 % → 64 % (branché) |
| Stabilité | Processus inchangé, aucun plantage (`logcat -b crash`), **aucune erreur JavaScript**, aucun message d'erreur affiché |

Limites de ces mesures : 3 analyses de ≈ 22 s, appareil branché ; la tenue thermique et mémoire sur plusieurs milliers de photos n'est pas démontrée.

## Constat UX

- **Compréhension.** Le résumé d'analyse est clair (visages, automatiques, à relire, inconnus, corrections conservées). Les trois paliers sont visibles et nommés dans des sections distinctes. L'état d'identification figure sur chaque carte de Famille et se met à jour (Pas de référence → Référence prête → Autorisation retirée).
- **Portrait / référence.** Distinction tenue : le portrait n'apparaît jamais comme référence ; l'écran décrit la référence comme « autre photo où la personne est seule », jamais affichée.
- **Cohérence Famille / Recherche.** Mêmes photos, mêmes provenances, mêmes mots (« Saisie par vous », « Corrigée », « Identifiée par Famili-IA »).
- **Textes.** L'accord par analyse annonce l'identification automatique, la possibilité de corriger et le caractère provisoire des seuils.

## Anomalies et écarts (aucune anomalie bloquante)

| # | Gravité | Constat | Recommandation |
| --- | --- | --- | --- |
| A1 | Moyenne (UX) | **Relecture groupée sans image** : l'écran « À relire » liste « Ce n'est pas [personne] — [nom de fichier], visage n » ; l'utilisateur ne voit pas la photo et doit juger sur un nom de fichier (type IMG_1234). La case à cocher est en outre formulée à l'envers (« cocher ce qui n'est pas cette personne ») | Afficher une vignette locale du visage ou de la photo dans la relecture ; reformuler la case. Sans cela, « Confirmer le groupe » pousse à valider à l'aveugle |
| A2 | Moyenne (sécurité d'usage) | **Révocation sans confirmation** : un seul appui supprime la référence, les identifications et **les corrections** de la personne (conforme à FACE-028, mais irréversible). Les corrections rejetées d'une personne peuvent donc être reproposées après nouvelle référence | Demander une confirmation chiffrée avant la révocation (« N photos identifiées et M corrections supprimées ») |
| A3 | Mineure | Texte de provenance redondant : « Identifiée par Famili-IA · Identifiée automatiquement par Famili-IA le… » | N'afficher que la précision après le libellé |
| A4 | Mineure | Le résumé annonce « N anciennes identifications automatiques mises à jour » même quand elles sont **identiques** (10 « mises à jour » pour 0 changement observé) | Ne compter que les identifications modifiées ou retirées |
| A5 | Mineure | Quatre des seize associations du palier 1 sont les visages des **photos de référence** eux-mêmes (score 1,0) : elles gonflent le compte | Exclure ou signaler la photo de référence dans le résumé |
| A6 | À surveiller | Listes par personne sans tri, ni pagination, ni regroupement par date ; lisibles à 5–7 photos par personne, non évalué à plusieurs centaines | Prévoir tri, filtre et pagination avant des lots volumineux |

## Limites observées

- **Corpus restreint et identique** à Face-L0 et Face-L2 : 26 photos, 33 visages, 4 personnes, une seule non enrôlée, aucun apparenté ni sosie. Ces essais **ne qualifient pas** les seuils.
- **Un seul appareil**, branché, trois analyses courtes. Aucune mesure au-delà de 26 photos.
- **Photos importées en session** (FACE-032) : après redémarrage il faut réimporter pour analyser ; les propositions à relire ne sont pas persistées. Le redémarrage de l'application n'a **pas** été testé : la persistance des identifications après fermeture reste à vérifier sur appareil.
- **Vérification au niveau de la photo** (personne annotée présente), pas du visage exact.
- Recherche vérifiée par compteurs et libellés, pas par capture ; Assistant non rejoué.

## Réponses aux vérifications fonctionnelles

1. **Paliers 1, 2, 3 conformes ?** Oui : 16 / 9 / 8 visages, avec écriture automatique, relecture groupée et inconnus laissés sans association.
2. **Associations automatiques cohérentes ?** Oui sur ce corpus : 16/16 conformes à l'annotation au niveau photo (12/12 hors références), aucun visage non enrôlé associé. Non généralisable.
3. **Corrections fonctionnelles ?** Oui : individuelle, vers une autre personne, groupée, annulation d'analyse.
4. **Corrections conservées à la réanalyse ?** Oui : 6/6 décisions conservées, 3/3 rejets non reproposés, aucune décision écrasée.
5. **Révocations fonctionnelles ?** Oui : associations de la personne retirées, celles des autres conservées, coffre purgé (références 3 → 2, associations 23 → 13), interface à jour, nouvelle référence bloquée jusqu'à réautorisation, puis fonctionnelle.
6. **Informations compréhensibles ?** Globalement oui ; deux points à corriger avant des lots volumineux (A1, A2).

## Critères de sortie

| Critère | État |
| --- | --- |
| Parcours complet sur Pixel 10a | Oui (run 3 : 32/32 contrôles ; 3 exécutions concordantes) |
| Paliers visibles et cohérents | Oui |
| Associations automatiques | Oui (écriture, affichage, provenance, confiance) |
| Corrections | Oui |
| Réanalyses respectent les corrections | Oui |
| Révocations | Oui |
| Aucune anomalie bloquante | Oui (A1 et A2 à traiter, non bloquantes) |

## Décision

> **Mise à jour UX-L5R-FIX :** les anomalies A1 (vignettes en relecture), A2 (confirmation de révocation), A3 et A4 (textes) sont corrigées ; la persistance après redémarrage, non testée ici, est vérifiée conforme. Voir [UX-L5R-FIX](./UX-L5R-FIX-rapport.md).

**La fonctionnalité est-elle suffisamment mature pour permettre des essais personnels élargis sur la photothèque réelle du responsable produit ?**

**Oui — dans le build d'évaluation `faceTest`, avec les conditions suivantes.**

*Justification factuelle (observée pendant UX-L5R).* Le parcours complet s'exécute de bout en bout avec le moteur réel et le coffre Android sur Pixel 10a, de façon reproductible sur trois exécutions ; les paliers, les écritures automatiques, les corrections, leur persistance à la réanalyse et la révocation se comportent comme décidé en FACE-037/FACE-038 ; aucune erreur, aucun plantage, aucun échauffement notable (statut thermique 0) ; les corrections et la révocation donnent à l'utilisateur le contrôle attendu.

*Conditions et réserves.*
1. **Lots progressifs** (quelques dizaines puis quelques centaines de photos) : le comportement mémoire, thermique et durée au-delà de 26 photos n'a pas été observé.
2. **Aucune lecture des résultats comme qualification** : zéro erreur sur 26 photos n'établit pas un taux d'erreur ; la finalité des essais est précisément de l'observer. Les corrections de l'utilisateur doivent rester la référence.
3. **Mineurs exclus** (FACE-009/018, case de confirmation avant chaque analyse) et traitement local conservés ; les photos et empreintes réelles restent hors du dépôt.
4. **Traiter A1 et A2 en priorité** : sans vignette en relecture groupée et sans confirmation de révocation, les essais sur une vraie photothèque exposent à des validations à l'aveugle et à des pertes de corrections.
5. Vérifier sur appareil la **persistance après redémarrage** (non testée ici) avant de s'appuyer sur les corrections dans la durée.

Cette décision porte sur le périmètre des essais personnels du responsable produit. Elle n'autorise ni la diffusion générale, ni l'activation dans le build standard (FACE-036 (5), (6), (7) restent applicables).

## Reproduction

```powershell
# Build et installation (build d'évaluation seulement)
npm run android:face-test
adb install -r android\app\build\outputs\apk\faceTest\app-faceTest.apk
adb shell pm clear fr.familiia.app.facetest
# Pilote (variables hors dépôt ; FACE_PORTRAIT : image synthétique facultative)
$env:FACE_CORPUS = "<dossier des JPG>"; $env:FACE_ANNOTATION = "<Annotation.csv>"
$env:FACE_EVIDENCE_DIR = "<sortie>"; $env:FACE_SHOTS_DIR = "<captures masquées>"
node scripts\face-device-l5r.mjs
```
