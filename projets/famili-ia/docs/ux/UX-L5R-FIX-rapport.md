# UX-L5R-FIX — Finalisation avant essais personnels élargis

**Date : 15 décembre 2026.** Phase 7ter. Suite de [UX-L5R](./UX-L5R-rapport.md) ; périmètre FACE-037/FACE-038 : **build d'évaluation `faceTest` seulement**, ni approbation pour le produit standard, ni qualification, ni diffusion. Aucun modèle, seuil, palier, moteur, RevenueCat ni C-03B n'a été modifié. Preuves : [ux-l5r-fix-pixel-10a.json](../validation/ux-l5r-fix-pixel-10a.json) (compteurs et durées anonymisés), pilote [face-device-l5r.mjs](../../scripts/face-device-l5r.mjs).

## Exécution

| Élément | Valeur |
| --- | --- |
| Appareil | Google Pixel 10a, Android 17, branché en USB |
| Build | APK `fr.familiia.app.facetest`, SHA-256 `76F9CF1369173794CC3890DE21C12BCF4697002F5E07B12F50772FC91D6EE713` (reconstruit avec les correctifs) |
| Données | 26 photos réelles du corpus de test personnel, 3 références, 4 membres pseudonymisés ; rien n'est versé au dépôt ; données de l'application de test effacées de l'appareil après l'essai |
| Résultat | **45/45 contrôles** (le pilote couvre désormais confirmation de révocation, vignettes, fermeture complète et réanalyse après redémarrage) |
| Non-régression | 800 tests Node, 51 specs Playwright ciblées (Paramètres, Famille, mémoire familiale, Assistant, accord, import), `check:face-isolation` : build standard inchangé |

Une première exécution a échoué sur la réanalyse après redémarrage (voir correctif 3) ; le défaut a été corrigé puis le parcours complet rejoué.

## Correctif 1 — Relecture groupée

**Fait.** Chaque proposition de l'écran « À relire » affiche une **vignette de 72 px** (la vignette locale de la photo déjà conservée par l'application, ≤ 320 px), la mention « Ce n'est pas [personne] », le nom du fichier et le numéro de visage ; sans vignette, « Aperçu indisponible ». Le texte d'aide invite à parcourir les aperçus et à ne cocher que les photos qui ne montrent pas la personne. Regroupement par personne et absence de validation photo par photo conservés (2 boutons par groupe).

**Constaté sur appareil.** 9 propositions sur 9 avec vignette chargée, largeur 72 px, aucun débordement horizontal de la page.

**Limites.** La vignette montre la **photo entière**, pas le visage : le moteur ne fournit ni recadrage ni pixel (FACE-022), donc sur une photo de groupe le numéro de visage reste nécessaire. L'aspect visuel n'a pas été relu sur capture : les vignettes sont de vraies photos, aucune capture n'a été conservée ni affichée ; la mise en page est vérifiée par mesures.

## Correctif 2 — Révocation sécurisée

**Fait.** « Retirer l'autorisation et supprimer la référence » et « Tout supprimer » ouvrent d'abord une boîte de confirmation qui annonce que la suppression est définitive et liste ce qui sera supprimé avec les chiffres : *N références d'identification*, *N identifications (automatiques ou confirmées)*, *N corrections faites par vous (« Ce n'est pas… », changements de personne), qui pourront être reproposées par une analyse future*, ainsi que les propositions et analyses en cours ; et ce qui est conservé : *vos photos, vos annotations manuelles et l'image de la fiche*. « Annuler » est le choix par défaut ; Échap vaut refus. Session : nouvelle méthode `describeWithdrawal`.

**Constaté sur appareil.** La boîte annonce 1 référence, 7 identifications et 3 corrections pour une personne dont l'écran en montrait 7 identifications ; « Annuler » est actif par défaut et ne modifie ni l'écran ni le coffre ; la confirmation exécute ensuite la révocation (états, coffre et réanalyse vérifiés comme en UX-L5R).

## Correctif 3 — Persistance après fermeture complète

Procédure : arrêt forcé du processus, relance, réouverture de Famille ; comparaison avec l'état d'avant fermeture. **Constat : conforme.**

| Contrôle | Résultat |
| --- | --- |
| Processus réellement arrêté puis relancé | Oui |
| Identifications, confirmations, corrections (clé, personne, provenance, confiance) | **Identiques** (12 → 12, dont 2 décisions utilisateur) |
| Correction vers une autre personne, rejet | Conservés |
| Révocation | Conservée : « Autorisation retirée », aucune association pour cette personne |
| Coffre (références / associations) | Identique (2 / 15 avant et après) |
| Cartes de Famille | États identiques |
| Réanalyse après redémarrage | Décisions utilisateur conservées 2/2 ; visage rejeté non reproposé ; personne révoquée non réidentifiée ; le résumé annonce 5 corrections conservées |

**Anomalie trouvée et corrigée.** Après redémarrage, les photos affichaient « La copie n'est plus disponible dans cette session : réimportez la photo », mais la réimporter était **ignoré** (« contenu identique à une copie déjà indexée ») sans rattacher la copie : aucune réanalyse n'était possible (0 photo analysable). Correctif minimal dans l'import : une photo déjà indexée, rechoisie, **retrouve sa copie de session** (en mémoire, comme à l'import ; aucune réindexation ni écriture) et le message le dit. Constaté : 0 → 26 photos analysables après réimport. Test unitaire ajouté.

Reste vrai : après chaque redémarrage, il faut **re-sélectionner les photos** avant de les analyser (FACE-032) ; les propositions à relire ne sont pas conservées et sont reproduites par une nouvelle analyse (7 au lieu de 9 ici, car des décisions avaient été prises).

## Correctif 4 — Ergonomie mineure

- **Provenance redondante supprimée** dans « Photos identifiées » : une seule phrase par photo (« Identifiée automatiquement par Famili-IA le … (confiance élevée), non revue par vous ; vous pouvez la corriger » / « … confirmée par vous » / « Corrigée par vous le … »). Contrôlé sur 16 lignes. Recherche et Assistant gardent leur pastille de provenance, inchangés.
- **Résumé d'analyse non trompeur** : « N anciennes identifications automatiques modifiées ou retirées » ne compte plus les identifications retrouvées à l'identique (0 sur la réanalyse après redémarrage, contre 10 « mises à jour » sans changement en UX-L5R). Test ajouté.
- Texte de relecture reformulé (voir correctif 1).

**Non traité** (hors lot, pas de chantier UX supplémentaire) : visages des photos de référence comptés dans le palier 1 (A5) ; listes par personne sans tri ni pagination (A6).

## Mesures (constatées, sans optimisation)

5 analyses de 26 photos : 22,1 à 22,7 s ; références 4,7 s ; PSS 701 Mo (import), 735 Mo (références), 539 Mo (analyse) ; mémoire disponible minimale 594 Mo (import) ; température batterie 31,7 → 31,6 °C, statut thermique 0 ; batterie 66 % → 66 % (branché) ; aucun plantage, aucune erreur JavaScript. Le temps de révocation du pilote (7,5 s) inclut les interactions avec la boîte de confirmation : il n'est pas comparable aux 2,7 s d'UX-L5R.

## Limites

Même corpus restreint que Face-L0/L2/UX-L5R (26 photos, 33 visages, une seule personne non enrôlée) : **les seuils restent non qualifiés** ; un seul appareil, branché ; volumes au-delà de 26 photos non observés ; les 2 associations non conformes comptées par le pilote sur la dernière analyse sont cohérentes avec les deux déplacements volontaires du scénario (non vérifiées ligne à ligne) ; accessibilité (TalkBack) et mode sombre non vérifiés.

## Décision

**Le build d'évaluation est-il prêt pour des essais personnels élargis sur la photothèque réelle du responsable produit ?**

**Oui.** Justification factuelle : les trois défauts d'UX-L5R sont corrigés et vérifiés sur Pixel 10a (relecture avec vignettes, révocation confirmée avec décompte et refus sans effet, persistance conforme après fermeture complète) ; une anomalie bloquante pour l'usage réel, découverte pendant ce lot (réanalyse impossible après redémarrage), est corrigée et revérifiée ; 45/45 contrôles, aucune erreur ni plantage, aucune anomalie bloquante restante.

Conditions inchangées : build d'évaluation seulement (FACE-038), **lots progressifs** (quelques dizaines puis quelques centaines de photos : mémoire, température et durée au-delà de 26 photos non observées), aucun mineur, traitement local, photos et empreintes hors dépôt, corrections de l'utilisateur comme référence ; la suite (ajustement des seuils, qualification, diffusion) relève des retours d'usage.
