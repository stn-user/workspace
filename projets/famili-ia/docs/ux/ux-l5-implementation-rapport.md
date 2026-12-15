# Rapport UX-L5 — Implémentation : intégration produit de l'identification des membres

**Date : 15 décembre 2026.** Phase 7ter, lots UX-L5A à UX-L5G. Complète la [conception UX-L5](./ux-l5-rapport.md) et [Face-L1](./face-l1-rapport.md). Décision de pilotage : [FACE-037](../architecture/face-decision-register.md) (seuils provisoires FACE-011 pour l'intégration produit et les essais élargis). Aucun modèle ni seuil de moteur modifié, aucune campagne de qualification, rien sur RevenueCat ni C-03B.

**Périmètre de diffusion :** build d'évaluation seulement (`face-test` ou `VITE_FACE_MEMORY=1`). Le build standard reste sans poids ni worker (`npm run check:face-isolation`). Les seuils sont **provisoires, non qualifiés**.

## Les trois paliers (FACE-011, provisoire)

Le palier est calculé sur les candidats bruts du moteur (`face-tiers.js`), avant tout filtre.

| Palier | Conditions | Comportement |
| --- | --- | --- |
| 1 — Association automatique | similarité ≥ 0,60 **et** marge ≥ 0,10 | Écrite dans le coffre (provenance `auto`, confiance « élevée », identifiant d'analyse) ; visible dans « Photos identifiées », réversible, traçable, corrigeable. Désactivable par l'utilisateur ; désactivée, le visage passe en relecture. |
| 2 — Validation simplifiée | similarité ≥ 0,35 **et** marge ≥ 0,05 | Regroupement par personne dans « À relire » ; « Confirmer le groupe » (les photos cochées « Ce n'est pas… » sont écartées) ou « Aucune de ces photos n'est… ». Jamais photo par photo. |
| 3 — Inconnu | tous les autres cas | Aucune association ; visage laissé non identifié, listé dans « Visages non identifiés » ; une nouvelle analyse peut le retraiter. |

Aucun score n'est conservé ni affiché : seul un niveau de confiance (`high`, `medium`) est stocké.

## UX-L5A — Famille, point d'entrée

| Besoin | Où | Réalisation |
| --- | --- | --- |
| État d'identification d'une personne | Carte du membre | Ligne « Identification : Pas de référence / Référence prête · N photos identifiées / Autorisation retirée » |
| Références | Panneau Famille › « Personnes et références » | Une ligne par personne : créer ou remplacer la référence, supprimer la référence, retirer l'autorisation |
| Résultats | « Photos identifiées, par personne » | Dépliant par personne avec provenance, date et confiance de chaque photo |
| Corriger | Même dépliant | « Ce n'est pas [personne] », « Corriger : c'est une autre personne », « Supprimer l'identification » — individuel ou groupé (cases à cocher) |
| Révoquer | Ligne de la personne | « Retirer l'autorisation et supprimer la référence » ; « Tout supprimer » en bas du panneau |

Parcours : création du membre → image de fiche facultative → référence → analyse → identifications automatiques → relecture groupée → corrections → révocation.

## UX-L5B — Portraits et références (vocabulaire définitif)

| Notion | Texte utilisateur |
| --- | --- |
| Portrait | « L'image qui illustre la fiche » (jamais utilisée pour identifier) |
| Référence | « Référence d'identification » : photo où la personne est seule, empreinte chiffrée sur l'appareil, jamais affichée ; peut être créée, remplacée, supprimée ou révoquée |
| Provenance | « Saisie par vous », « Corrigée », « Identifiée par Famili-IA » |
| Verbes | « Identifier », « Corriger », « Ce n'est pas [nom] », « Retirer » ; plus de « Rejeter », « Associations », « score » |

Corrigés : texte du panneau, boîte d'accord (« ANALYSE DES PHOTOS », case « j'autorise l'analyse des visages »), Paramètres › Identification, scène de la visite guidée et prototype. Le test existant interdit le mot « portrait » dans les modules `face-*` : les textes du panneau disent « l'image qui illustre la fiche ». **Non modifié :** le titre accessible de la boîte d'accord (« Autoriser cette indexation ? »), utilisé par une quinzaine de tests de bout en bout.

## UX-L5C — Recherche

`family-memory-service.js` transmet pour chaque personne trouvée la provenance (`auto`, `confirmed`, `corrected`), le niveau de confiance et la date de l'identification. Priorité : « Saisie par vous » > « Corrigée » > « Identifiée par Famili-IA ». Chaque ligne de résultat porte une pastille de provenance et un texte d'historique (« Identifiée automatiquement par Famili-IA le 15/12/2026 (confiance élevée), non revue par vous ; vous pouvez la corriger »). La couverture indique les identifications lues. Les mêmes textes sont repris par l'Assistant. **Non réalisé :** filtre « Provenance » dans Recherche.

## UX-L5D — Résumé d'analyse

Après chaque analyse : visages analysés, identifications automatiques, propositions à relire, visages inconnus, corrections conservées, identifications remplacées, photos ignorées, mention d'une analyse interrompue.

## UX-L5E — Correction

« Ce n'est pas [nom] » (photo ou groupe), correction vers une autre personne, annulation d'une analyse (retire seulement ses identifications automatiques encore intactes), relance de l'analyse. Une correction ou un rejet est écrit dans le coffre avec la provenance `corrected` : **il prime sur toute analyse ultérieure**.

## UX-L5F — Cycle de vie

| Événement | Effet |
| --- | --- |
| Réanalyse d'une photo | Visage rejeté ou corrigé/confirmé : conservé tel quel (compté « corrections conservées »). Ancienne identification automatique : remplacée si le palier 1 la confirme, **retirée** sinon, retirée aussi si le visage a disparu. |
| Annulation d'une analyse | Retire ses identifications automatiques ; confirmations et corrections conservées ; les visages pourront être reproposés. |
| Suppression d'une identification | Supprime l'enregistrement (une analyse peut le reproposer). Pour ne plus le revoir, utiliser « Ce n'est pas [nom] ». |
| Suppression de la référence (autorisation conservée) | Les identifications existantes restent visibles et corrigeables ; les analyses suivantes n'identifient plus la personne. |
| Remplacement de la référence | La nouvelle est créée d'abord ; les anciennes ne sont retirées qu'en cas de succès. |
| Retrait de l'autorisation, suppression du membre | Références, identifications et corrections de cette personne supprimées (FACE-028) ; annotations manuelles et photos intactes. Une écriture automatique en cours pour une personne retirée est abandonnée. |
| Fusion de deux membres | Inchangé : les références et autorisations ne sont pas reprises. |

## Données et sécurité

Le coffre accepte trois champs facultatifs par association (`source`, `analysisId`, `confidence`) sans changement de version de schéma, comme `state` auparavant ; un enregistrement ancien vaut « confirmée ». Ajouts : écriture et retrait groupés (un seul enregistrement atomique pour toute une analyse). Correction d'un défaut existant : `removeReference` supprimait les associations du coffre. Aucune permission, synchronisation, chiffrement ni authentification modifié.

## Vérification

- Tests Node ciblés : paliers aux bornes (`tests/face-tiers.test.js`), session (palier 1 avec et sans accord, palier 2 groupé avec exclusion, palier 3, marge insuffisante, corrections prioritaires, réanalyse, annulation d'analyse, état par membre, remplacement et retrait de référence), coffre (champs facultatifs, écriture et retrait groupés), mémoire familiale (provenances).
- Interface : parcours Famille vérifié dans un navigateur avec un coffre en mémoire de test (état sur la carte, autorisation, résultats par personne, « Ce n'est pas… » groupé, persistance dans le coffre). Spécifications de bout en bout concernées : Paramètres, onboarding, Famille, mémoire familiale, Assistant.
- Compilation `vite build --mode face-test` réussie.

## Limites

- **Analyse réelle non rejouée** dans cette session : les poids ne sont pas servis dans le navigateur de test ; le parcours d'analyse (résumé, relecture groupée) est couvert par les tests de session, pas par un essai sur Pixel 10a. **Un essai sur appareil reste à faire.** *(Réalisé depuis : voir [UX-L5R](./UX-L5R-rapport.md), Pixel 10a, moteur réel.)*
- Les propositions à relire ne sont pas persistées : après redémarrage, relancer l'analyse les reproduit (les corrections, elles, sont persistantes).
- Avec une seule personne enrôlée, la marge ne peut pas être mesurée et est réputée satisfaite : risque d'erreur plus élevé à observer.
- Pas de filtre « Provenance » dans Recherche ; titre de la boîte d'accord inchangé ; captures d'écran non produites.
- Seuils non qualifiés : une seconde campagne plus large est requise avant toute diffusion au-delà du build d'évaluation.

## Critères de sortie

| Critère | État |
| --- | --- |
| Identification dans les parcours principaux | Oui (Famille, Recherche, Assistant, démonstration, Paramètres) — build d'évaluation |
| Trois paliers visibles et compréhensibles | Oui (résumé, « À relire », « Visages non identifiés ») |
| Palier 1 fonctionnel | Oui (tests de session) |
| Validation groupée du palier 2 | Oui (tests de session et parcours navigateur de la correction groupée) |
| Inconnus gérés | Oui |
| Corrections persistantes | Oui (coffre ; priment sur les réanalyses) |
| Famille, Recherche et démonstration cohérents | Oui, sous réserve de l'essai sur appareil |
