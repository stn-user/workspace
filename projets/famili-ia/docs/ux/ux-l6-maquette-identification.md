# UX-L6 — Maquette simplifiée de l'identification (Famille, Recherche)

**Date : 15 décembre 2026.** Phase 7ter. Conception seulement : **aucun code de l'application n'est modifié** ; seul le prototype [prisme-aurore.html](../guide/prisme-aurore.html) est mis à jour (données fictives, aucune photo réelle). Le kit exporté est inchangé (`export-aurore-kit.js --check` réussi). Décisions : simplifications validées par le responsable produit le 15 décembre 2026 ; mineurs : [FACE-039](../architecture/face-decision-register.md).

[Captures](./captures-ux-l6/) : Famille, fiche membre, Identification, « À confirmer », « Reconnaître » (enfant), confirmation d'arrêt, Recherche › Photos.

## Principe

Trois idées au lieu de six notions : **Reconnaître** une personne, **Analyser** mes photos, **Confirmer / corriger**. Les paliers disparaissent de l'interface : *Reconnues* (palier 1), *À confirmer* (palier 2, par personne), *Non reconnues* (palier 3). Chaque écran propose **une seule action principale**.

## Ce que la maquette montre

| Écran | Contenu |
|---|---|
| **Famille** | Cartes de membres avec portrait, pastille « Enfant » et état (« 9 photos reconnues », « À configurer »). Une carte ouvre la **fiche**. Lignes Identification (badge du nombre à confirmer), Groupes, Fusionner. |
| **Fiche membre** (écran plein) | Portrait, Adulte/Enfant, groupes ; carte d'état (« Famili-IA reconnaît Lou » / « ne reconnaît pas encore ») avec l'action *Reconnaître* ; photos en trois onglets (*Reconnues*, *Saisies par vous*, *Corrigées*) ; *Remplacer la photo de référence* ; *Arrêter de reconnaître* avec confirmation chiffrée. |
| **Identification** (sous-écran de Famille) | Une carte d'action selon l'état : *Reconnaître une personne* → *Analyser N nouvelles photos* → *N photos à confirmer* → *Tout est à jour* ; progression avec annulation ; trois chiffres (Reconnues / À confirmer / Non reconnues) ; *Relancer*, *Annuler cette analyse* ; liste des personnes (renvoi vers les fiches) ; réglages. Un sélecteur « Maquette · état » montre les quatre cas. |
| **À confirmer** | Grille de vignettes par personne ; toutes les photos sont bonnes par défaut, on touche celles qui ne montrent pas la personne, un bouton « Confirmer N photos · M écartées ». « Plus tard » reste possible. |
| **Feuille « Reconnaître »** | Qui, deux accords distincts, photo de référence, « Terminer ». Texte adapté pour un adulte ou pour un enfant. |
| **Feuille « Autoriser cette analyse »** | Périmètre (nouvelles / un import / ma sélection), quatre rappels, une case, « Analyser N photos ». |
| **Feuille « Fiche photo »** | Personnes avec provenance, **correction en un geste** (« Ce n'est pas Lou » puis « C'est qui ? »), événement et lieu. |
| **Recherche › Photos** | Segments Documents / Photos ; filtres personne et origine (Saisies par vous / Identifiées / Corrigées) ; **recherche visuelle (Bêta) dans Recherche**, présentée comme suggestion de classement ; couverture dite honnêtement. |
| **Accueil** | Bande « Souvenirs récents » ; carte « N photos à confirmer » (build d'évaluation). |
| **Paramètres › Identification** | Texte court, interrupteur « Identifier automatiquement », « Tout supprimer » (confirmation chiffrée), lien vers Famille. |
| **Groupes, Fusion** | Écran de liste et feuille de création/modification ; feuille de fusion qui annonce que référence et autorisation ne sont pas reprises. |

## Mineurs (FACE-039)

Famili-IA est une application familiale : retrouver les photos d'un enfant est un argument produit **non négociable**. La maquette inclut donc les enfants avec un accord préalable :

- statut **Adulte / Enfant** déclaré sur la fiche ; changer de statut annule l'autorisation (à renouveler) ;
- pour un enfant, l'accord de « Reconnaître » est celui du **titulaire de l'autorité parentale**, distinct de l'accord de chaque analyse ; la feuille d'analyse le rappelle ;
- retirer la reconnaissance d'un enfant supprime les mêmes données et invite à renouveler l'autorisation pour recommencer ;
- la case « aucune photo ne montre de mineur » **disparaît** de la cible.

**Ce que cela ne fait pas :** aucune modification du code, du moteur ni du build d'évaluation, où FACE-009/018 restent appliqués. Les enfants ne sont donc **pas** pris en charge aujourd'hui (la maquette le dit sur l'écran Paramètres). Avant toute levée : mécanisme d'accord conçu et implémenté, **validation juridique** (autorité parentale, information de l'enfant selon son âge, base légale, conservation), puis décision distincte du responsable ; les essais sur de vraies photos d'enfants exigent une autorisation séparée (FACE-034 ne couvre que des adultes). Point de vigilance de conception : un enfant se reconnaît difficilement d'une année sur l'autre ; prévoir le remplacement de la photo de référence (déjà présent).

## Écarts connus entre la maquette et le produit

| Sujet | Maquette | Produit actuel |
|---|---|---|
| Choix des photos à analyser | « Les nouvelles », un import, ma sélection | Cases à cocher, une par photo ; pas de notion de « nouvelles photos » : traité en R2 (D-R6, photos jamais analysées, empreinte dans le coffre) |
| Persistance des photos | Supposée acquise | Photos de la session seulement (FACE-032) : il faut les re-sélectionner après un redémarrage |
| Chiffre « 340 analysées sur 412 » | Fictif | À calculer (couverture de l'analyse) |
| Corrections de la fiche photo | Une action | Existe dans le panneau actuel, à rattacher |
| Fusion | Prévient que référence et autorisation ne sont pas reprises | Comportement identique, message tardif |
| Adulte / Enfant | Statut sur la fiche | Pas de champ ; majorité déclarée par cases, date de naissance facultative |

La **source de photos persistante** (dossier choisi une fois) reste la vraie simplification manquante ; elle élargit une permission et exige une décision du responsable produit et une revue de sécurité.

**Affectation des écarts (R0) :** photos à analyser → R2 (D-R6) ; persistance des photos → reportée (source persistante, décision et revue distinctes ; limite des vignettes après redémarrage notée ci-dessus) ; couverture « N analysées sur M » → R8 ; corrections de la fiche photo → R7 ; message de fusion → R3 ; Adulte/Enfant → design en R3/R4 (D-R8), activation à la levée FACE-009/018.

## Parcours et nombre d'appuis (prototype)

| Parcours | Appuis |
|---|---|
| Reconnaître une personne (depuis sa fiche) | 5 : *Reconnaître*, deux accords, photo, *Terminer* |
| Analyser | 3 : *Analyser*, accord, *Analyser N photos* |
| Confirmer un groupe | 2 (+ un appui par photo écartée) |
| Corriger une photo | 3 : photo, *Ce n'est pas…*, personne, *Corriger* |
| Arrêter de reconnaître | 2 + confirmation |

Estimation sur la maquette, non mesurée avec des utilisateurs.

## Vérification du prototype

Test navigateur automatisé (33 contrôles, aucune erreur JavaScript) : navigation Famille › fiche › Identification › À confirmer, quatre états du hub, parcours « Reconnaître » avec accord enfant et boutons désactivés tant que les accords manquent, analyse simulée, confirmation de groupe avec photo écartée, correction en un geste, confirmations chiffrées, Recherche › Photos (filtres, recherche visuelle), groupes, fusion, mode sombre, kit exporté inchangé. **Non vérifié :** accessibilité au clavier et lecteur d'écran, 320 et 820 px, utilisateurs réels.

## Décisions de R0 (15 décembre 2026)

Consignées par le responsable produit au titre du lot R0 de la phase 7quater ([plan](../../DEVELOPPEMENT_PLAN.md)) :

- **D-R1** fiche membre en écran plein ; **D-R2** Identification en sous-écran de Famille, avec fiche par personne ; **D-R3** vocabulaire de la maquette (Reconnues / À confirmer / Non reconnues, « Reconnaître », « Arrêter de reconnaître », « photo de référence », « image de la fiche ») ; **D-R4** recherche visuelle conservée dans Recherche ; **D-R5** accord avant chaque analyse, pas d'accord par lot (FACE-003).
- **D-R6** « Nouvelles photos » = photos **jamais analysées** par le moteur d'identification. Une photo déjà analysée ne redevient pas nouvelle lorsqu'elle est réimportée. Une réanalyse globale reste possible par action explicite de l'utilisateur.
- **D-R7** Les propositions « Plus tard » sont **persistantes** : elles restent disponibles après changement d'écran, fermeture et redémarrage de l'application ; leurs groupes restent visibles dans Identification jusqu'à validation, correction ou rejet.
- **D-R8** Enfants inclus dans le design de la refonte (FACE-039) ; les garde-fous FACE-009/018 sont levés après la refonte, selon la section « Levée du blocage » du plan.

Limite à traiter en R2/R6 : les photos ne sont conservées que pour la session (FACE-032). Après un redémarrage, un groupe « Plus tard » reste listé mais ses vignettes exigent de réimporter les photos ; la source de photos persistante n'est pas décidée ici.

## Décisions encore ouvertes

1. Source de photos persistante : à instruire (permission, revue de sécurité) avant des essais sur toute la photothèque.
2. Levée de FACE-009/018 : après mécanisme d'accord, implémentation et revue juridique (D-R8 ne porte que sur le design).

## Suite proposée

Après validation de la maquette : (1) fiche membre et sous-écran Identification dans l'application, en remplaçant le panneau actuel tout en gardant les repères `data-face-*` et le pilote de test sur appareil ; (2) Recherche › Photos et fiche photo ; (3) nettoyages (Foyer, Importer, Vos données, barre latérale web) ; (4) enfants, seulement après FACE-039 levée.
