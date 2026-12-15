# Rapport UX-L5 — Intégration de l'identification dans Famille, concepts et Recherche

**Date : 15 décembre 2026.** Phase 7ter. Lots UX-L5A (Famille), UX-L5B (portraits et références), UX-L5C (Recherche). Complète [Face-L1](./face-l1-rapport.md) (positionnement, démonstration, automatisation, correction, diffusion). S'appuie sur [U-05](./u05-audit-verite-identification.md), [U-06](./u06-activation-controlee-identification.md), le [rapport d'activation contrôlée](../validation/face-activation-controlee-rapport.md) et [Face-L0](../validation/face-l0-rapport.md).

**Périmètre de ce lot :** conception du parcours, vocabulaire définitif et correction des textes inexacts déjà en place. La refonte de l'écran Famille décrite ici a été implémentée au lot suivant : voir le [rapport d'implémentation](./ux-l5-implementation-rapport.md). Aucun modèle, seuil, RevenueCat, Google Play ni C-03B n'a été touché.

## UX-L5A — Famille, point d'entrée de l'identification

### État actuel (code et appareil)

| Élément | Où | Constat |
| --- | --- | --- |
| Fiche membre (nom, portrait facultatif, date de naissance facultative) | Famille › Votre cercle, formulaire « Ajouter un membre » | Complète ; aucune information d'identification sur la carte |
| Groupes, fusion | Famille › Groupes ; bouton « Fusionner » sur les cartes | Fonctionnels ; la fusion ne reprend pas les références ni les autorisations (le profil conservé doit être réautorisé) |
| Références d'identification | Panneau « Retrouver vos proches dans vos souvenirs », visible seulement dans le build d'évaluation | Sélection d'une personne par liste déroulante, cases de déclaration, photo de référence ; aucune vue des références existantes |
| Analyse et propositions | Même panneau, étape « 2. Photos à analyser » | Case par photo, résultats photo par photo |
| Associations confirmées | Même panneau, liste « Associations confirmées » | Corriger, Rejeter, Supprimer par association |
| Révocation | Même panneau, bouton unique « Retirer l'autorisation de cette personne… » | Agit sur la personne sélectionnée dans la liste, sans lien visuel avec sa carte |
| Annotation manuelle d'une personne | Détail d'une photo › « Associer cette photo » | Source de vérité (FACE-027), indépendante de l'identification |
| État de la fonction | Paramètres › Identification (texte d'état) | Informatif ; renvoie vers Famille |

Problèmes de parcours : tout est dans un seul panneau long et générique (la personne est choisie dans une liste, pas depuis sa carte) ; l'état d'identification d'une personne n'est visible nulle part ; les résultats sont par photo, pas par personne ; la correction n'existe que dans le panneau ; la révocation est loin de la personne ; rien ne distingue ce qui est manuel de ce qui est identifié.

### Où afficher quoi (décisions de conception)

| Besoin | Emplacement cible |
| --- | --- |
| **État de l'identification d'une personne** | Carte du membre dans Famille : une ligne d'état sous le nom (« Pas de référence » · « Référence prête » · « Autorisation retirée ») et, si des identifications existent, « 212 photos identifiées ». Pastille « Version d'évaluation » tant que la fonction l'est. |
| **Consulter ses références** | Fiche du membre (ouverte en touchant la carte) › section « Identification » : date de création, nombre de références, état de l'autorisation. Jamais d'aperçu du gabarit ; la photo de référence n'est pas affichée. |
| **Consulter les résultats** | Fiche du membre › « Photos de cette personne » : trois onglets « Saisies par vous », « Identifiées », « Corrigées » ; point d'entrée global « Dernière analyse » (résumé et historique) dans l'en-tête de la section Identification de Famille. |
| **Corriger une erreur** | Depuis la photo (détail) et depuis « Photos de cette personne » : « Ce n'est pas [nom] » (puis choix de la bonne personne ou « Personne de la famille »). Sélection multiple pour corriger une série (voir Face-L1D). |
| **Révoquer une référence** | Fiche du membre › « Retirer l'autorisation et supprimer la référence » ; accès global à « Tout supprimer » dans Paramètres › Données et confidentialité. |
| **Lancer ou relancer une analyse** | Section « Identification » de Famille : « Analyser mes photos » (accord demandé avant chaque analyse), avec progression et annulation. |

### Parcours cible Famille

1. **Création du membre** : « Ajouter un membre » (nom ; date de naissance facultative).
2. **Portrait (facultatif)** : « Ajouter un portrait ». Message : le portrait illustre la fiche ; il n'est pas utilisé pour identifier la personne.
3. **Création de la référence** : fiche › « Activer l'identification pour [nom] » : déclaration de majorité (si la date n'est pas renseignée) et autorisation de la personne, puis choix d'une photo où elle est seule. Résultat : « Référence prête ».
4. **Analyse** : « Analyser mes photos » (choix : toutes les photos importées, ou une sélection), accord pour cette analyse, progression, résumé.
5. **Identifications** : selon la stratégie Face-L1C ; chaque photo identifiée porte la mention « Identifiée par Famili-IA » ; résumé « 340 photos analysées · 212 identifiées · 41 à relire · 87 sans correspondance ».
6. **Corrections** : « Ce n'est pas [nom] » sur une photo ou une série ; « Annuler cette analyse » ; relance possible.
7. **Révocation** : « Retirer l'autorisation et supprimer la référence » ; confirmation chiffrée (« 212 identifications supprimées ; vos photos et annotations ne sont pas modifiées »).

Fusion : la fusion de deux membres ne conserve pas les références (déjà le cas) ; le message de fusion doit l'indiquer dès la première étape de la fusion, pas seulement à la fin (à implémenter).

## UX-L5B — Portraits et références

Quatre notions distinctes ; aucun texte ne doit les confondre.

| Notion | Définition produit | Visible | Supprimable | Stockage |
| --- | --- | --- | --- | --- |
| **Portrait** | Image facultative qui représente la personne dans Famili-IA | Oui, dans l'application | Oui, indépendamment du reste | Local, réduit (≤ 320 px) |
| **Référence d'identification** | Photo où la personne est seule, transformée en gabarit utilisé pour l'identification | Non (jamais affichée) | Oui : suppression ou retrait de l'autorisation | Coffre local chiffré Android |
| **Autorisation** | Déclaration de l'utilisateur que la personne (adulte) accepte l'usage de sa référence | Oui (état) | Oui : retrait | État familial (métadonnées seulement) |
| **Accord d'analyse** | Accord demandé avant chaque analyse de photos | Dialogue | Reçu minimal supprimé après 90 jours | Reçu local |

### Vocabulaire définitif (utilisateur)

| Utiliser | Éviter |
| --- | --- |
| « Portrait » | « Photo de profil » pour la référence ; « reconnaître avec le portrait » |
| « Référence d'identification » (ou « photo de référence » dans l'étape de création) | « Gabarit », « profil facial », « référence faciale », « biométrique » |
| « Identifier », « identifiée par Famili-IA » | « Reconnaissance faciale », « rapprocher » comme verbe produit |
| « Proposer », « confirmer », « corriger », « retirer » | « Valider » ; « Rejeter » (préférer « Ce n'est pas [nom] ») |
| « Analyse exécutée sur l'appareil » | « Indexation des visages », « traitement biométrique » |
| « Disponible dans la version d'évaluation » | « Bêta », « Pas encore disponible dans cette version » pour une capacité validée sur appareil |

### Textes vérifiés et corrigés dans ce lot

Corrigés : texte d'état de Paramètres › Identification ; pastille « Version d'évaluation » (remplace « À venir ») ; note du formulaire Mémoire familiale (« Un portrait sert à reconnaître vos proches » → le portrait illustre la fiche) ; mentions « références faciales » des messages de fusion et de suppression → « références d'identification » ; badge des résultats de Recherche (« Association faciale seule… » → « Identifiée par Famili-IA et confirmée par vous… ») ; scène Identification de la visite guidée (« Contenus rapprochés » retiré) ; texte de l'accord par tâche. Tests mis à jour.

Restent à reprendre lors de l'implémentation du parcours Famille : titres des boîtes de dialogue « Associations de visages » et « Indexation des visages » (jargon), libellés des cases du panneau (« Titulaire majeur »), et la phrase « sans EXIF ni reconnaissance » de l'aide d'import, à vérifier.

## UX-L5C — Recherche : convergence des mécanismes

| Mécanisme | Source | Ce que Recherche affiche aujourd'hui |
| --- | --- | --- |
| Annotation manuelle (« Associer cette photo ») | Utilisateur | Personne retrouvée ; mention « saisi manuellement » pour le lieu ; source de vérité |
| Membre / fiche | Famille | Résolution du nom (« photos de Lou ») vers la fiche |
| Identification assistée confirmée | Famili-IA + utilisateur | Badge « Identifiée par Famili-IA et confirmée par vous » quand seule cette source relie la personne |
| Identification automatique | Famili-IA | Pas encore écrit (écriture automatique désactivée, FACE-026) |
| Association corrigée | Utilisateur | Rejet persistant ; remplacement par la bonne personne : même enregistrement que l'identification |

### Comportement cible

Trois provenances visibles, dans cet ordre de priorité :

1. **Saisie par vous** (annotation manuelle) : toujours prioritaire ; jamais modifiée ni supprimée par l'identification.
2. **Corrigée** : l'utilisateur a désigné la personne ou refusé une identification ; prime sur toute identification automatique et n'est jamais reproposée.
3. **Identifiée par Famili-IA** : confirmée ou automatique ; indiquée comme telle, avec « Corriger » à portée de main.

Règles de présentation :

- Chaque résultat par personne porte une pastille de provenance (« Saisie par vous », « Identifiée », « Corrigée »).
- Un filtre « Provenance » permet de ne voir que « Saisies par vous » ou d'inclure les « Identifiées ».
- La couverture est dite honnêtement : « 340 photos analysées sur 1 200 » (comme pour la couverture existante de la recherche).
- Les résultats identifiés sont des indices de classement : ni preuve ni annotation ; la phrase actuelle « Les résultats… restent distincts et prioritaires » s'applique à l'identification.
- « Pourquoi ce résultat ? » : provenance, date de l'analyse, possibilité de corriger.

Évolution de données nécessaire (à planifier, pas faite) : distinguer dans l'enregistrement du coffre une association identifiée automatiquement, confirmée par l'utilisateur et corrigée, et conserver un identifiant d'analyse pour pouvoir annuler une analyse (voir Face-L1D). Le coffre est versionné ; l'évolution passe par une nouvelle version de schéma.

## Critères de sortie UX-L5

| Critère | État |
| --- | --- |
| Place de l'identification définie | Oui : Famille (fiche du membre), Mémoire familiale (provenance), Recherche (pastilles et filtre) |
| Parcours Famille cohérent | Défini ; implémentation au lot suivant |
| Concepts portrait/référence | Définis ; textes erronés corrigés |
| Recherche convergente | Comportement cible décrit ; évolution de données identifiée |
