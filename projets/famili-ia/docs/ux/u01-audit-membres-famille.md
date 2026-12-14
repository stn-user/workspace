# U-01 — Audit de la gestion des membres de la famille

**État : audit en lecture seule du 14 décembre 2026. Aucune modification de code ou d'interface.**
Phase 7ter du [plan de développement](../../DEVELOPPEMENT_PLAN.md). Ce rapport décrit l'existant, ses manques et des
recommandations ; il ne décide ni ne développe rien.

## Méthode et limites

- Lecture du code : [state.js](../../state.js), [app.js](../../app.js), [family-member-merge.js](../../family-member-merge.js),
  [family-members.js](../../family-members.js), [cover-photo.js](../../cover-photo.js),
  [face-profile-references.js](../../face-profile-references.js), [face-enrollment.js](../../face-enrollment.js),
  [premium-products.js](../../premium-products.js) et [index.html](../../index.html).
- Observation dans Chromium à 390 × 844 px, profil vierge, trois membres fictifs créés par l'interface (Nora, Lucie, Papi Jean).
  Aucun appareil physique, aucune donnée réelle, aucun build `face-test`.
- Les affirmations sur la reconnaissance faciale décrivent le code et les documents existants ; elles ne valent
  ni qualification ni validation juridique (voir [le registre des décisions](../architecture/face-decision-register.md)).

## 1. Existant

### Ce qui est stocké pour un membre

Un membre est un enregistrement du magasin IndexedDB `family`, écrit tel quel par `addFamilyMember` / `updateFamilyMember`
([state.js](../../state.js)). Seule la date de naissance est normalisée.

| Champ | Origine | Usage réel |
|---|---|---|
| `id` | `u-<horodatage>` à la création | Référencé par les annotations de photos, les groupes, l'affectation des rappels et le coffre facial. |
| `name` | Formulaire (obligatoire) | Affiché partout ; sert à la recherche de souvenirs par personne. |
| `avatar` | Initiale du nom, texte d'un caractère | Pastille textuelle ; recalculée au renommage tant qu'elle n'a pas été personnalisée. |
| `birthDate` | Formulaire (facultatif, `AAAA-MM-JJ`) | Recherche par âge ou date de naissance ([moments-life-query.js](../../moments-life-query.js), [family-memory-service.js](../../family-memory-service.js)) ; exclusion des mineurs du parcours facial ([face-experimental-integration.js](../../face-experimental-integration.js)). |
| `role` (`'Member'`) | Valeur fixe à la création | **Aucun effet** ; conservé à l'édition et à la fusion. |
| `access` (`'limited'`) | Valeur fixe à la création | **Aucun effet** ; ne constitue pas un contrôle d'accès. |
| `faceAuthorization` | Build `face-test` uniquement | Statut, version de notice et horodatage ; toute autre clé est refusée (aucune donnée biométrique dans la fiche). |

Les gabarits faciaux ne sont pas dans la fiche : ils vivent dans le coffre ([face-vault.js](../../face-vault.js)), indexés par `profileId`.

### Ce que l'interface affiche

| Lieu | Contenu affiché pour un membre |
|---|---|
| Paramètres › Profil et famille › Mon cercle | Pastille d'initiale, nom, chevron ; un appui ouvre le formulaire. |
| Vue Famille (route `#/famille`) | Carte avec pastille, nom, mention « Vous » si l'id est celui du profil courant ; **la carte n'est pas interactive**. |
| Foyer | Trois premières initiales et le compteur « N fiches sur cet appareil ». |
| Formulaire membre | Nom, date de naissance facultative, Supprimer. |
| Gestion du cercle (bouton « Personnaliser » de la vue Famille) | Pastille, nom, boutons Modifier, Fusionner, Supprimer. |
| Aperçu de fusion | Noms, conflits de champs et nombre de photos concernées ; pas de pastille. |
| Dialogue d'association d'une photo | Cases à cocher par nom. |
| Dialogue de groupe | Cases à cocher par nom. |

### Ce qui est absent de l'interface

- Photo ou illustration d'un membre (seulement une initiale).
- Date de naissance et âge : saisis, jamais relus sur les cartes ; seule la recherche s'en sert.
- Appartenance aux groupes, nombre de photos associées, rappels affectés : le nombre de photos n'apparaît que dans l'aperçu de fusion
  (`app.js`, `openMergeMemberDialog`).
- Relation familiale (parent, enfant…) : `role` existe mais n'a aucune sémantique.
- État facial : visible uniquement dans le panneau expérimental du build `face-test`.
- Le profil courant n'est pas représenté dans le cercle (id `u1` distinct) ; la mention « Vous » ne s'affiche que si un membre porte cet id.

### Constats d'accessibilité fonctionnelle (vérifiés)

1. **La fusion et les groupes ne sont accessibles que depuis la vue Famille.** `showView('famille')` n'est appelé que par le bouton
   « Famille » d'un résultat de recherche de personne ou de groupe ; aucune navigation, tuile ou ligne de réglage ne mène à `#/famille`
   (le dock, la barre latérale et la ligne « Profil et famille » de Foyer pointent vers Paramètres). Les tests Playwright ouvrent
   directement l'URL, ce qui masque le défaut de découverte.
2. Les doublons d'affichage existent : cercle dans Paramètres, cercle dans Famille, aperçu dans Foyer.
3. Modifier un membre depuis la vue Famille demande trois étapes (Personnaliser › Modifier › formulaire) ; depuis Paramètres, deux.

## 2. Photo de profil

| Question | Réponse |
|---|---|
| Un membre peut-il déjà posséder une photo ? | **Non.** |
| La donnée existe-t-elle dans le modèle ? | **Non.** `avatar` est un texte d'un caractère. Techniquement l'enregistrement accepterait une propriété supplémentaire, mais aucune validation, fusion, exportation ou purge ne la prend en charge. |
| L'interface permet-elle l'ajout ? | **Non.** Le formulaire ne propose ni sélecteur ni cadrage. |
| L'interface permet-elle l'affichage ? | **Non.** Quatre emplacements affichent l'initiale d'un membre (cercle des Paramètres, aperçu de Foyer, cartes de Famille, gestion du cercle) et deux celle du profil courant (en-tête du profil, barre latérale). |

### Précédent réutilisable

Les équipements possèdent une photo de couverture : [cover-photo.js](../../cover-photo.js) produit une copie JPEG locale
(1 280 px, 256 Kio, métadonnées supprimées par réencodage canvas), validée strictement, avec cadrage, remplacement, retrait et
invalidation des traitements tardifs (`initCoverPhotoDialog`, `updateEquipmentPhoto`). Ce parcours est le bon point de départ,
avec une différence de taille ci-dessous.

### Adaptations nécessaires (si la décision est positive)

| Domaine | Travail | Risque ou remarque |
|---|---|---|
| Modèle | Champ facultatif `portrait` (même schéma validé que la couverture, version 1). | `state.family` est chargé en mémoire au démarrage et exporté en JSON complet : **réduire la copie à ≈ 320 px et quelques dizaines de Kio**, pas 256 Kio par membre. |
| Interface | Sélecteur et cadrage dans le formulaire (réutiliser le dialogue de couverture) ; composant avatar unique (image sinon initiale) à la place des pastilles actuelles. | Texte alternatif vide : le nom est toujours affiché à côté. |
| Fusion | Traiter la photo comme un champ en conflit (`MERGE_CONFLICT_FIELDS`) ou conserver explicitement celle de la cible. | Aujourd'hui la cible conserve son avatar : sans règle, la photo de la source serait perdue silencieusement. |
| Suppression | La photo disparaît avec la fiche ; aucun effet sur les originaux. | |
| Export et purge | Reprendre la règle des photos d'équipement (choix explicite à l'export ; incluse dans la purge). | Les images de personnes ne doivent pas entrer silencieusement dans l'export. |
| Tests | Tests unitaires du schéma, de la fusion et de l'export ; scénario Playwright d'ajout, remplacement et retrait. | |
| Gouvernance | Photo d'un tiers (parfois mineur), conservée localement. Aucune transmission. | À valider par le responsable produit (décision D-UX-2). |

Effort estimé : **moyen** (un lot dédié), sans nouvelle dépendance ni permission.

## 3. Reconnaissance familiale

### Représentation actuelle

- Un membre est une fiche locale (nom, date de naissance facultative). Il n'est candidat à un rapprochement que si
  `faceAuthorization.status === "active"` (`selectFaceCandidateProfileIds`).
- Le parcours d'enrôlement n'existe que dans le build `face-test`, dans un panneau séparé du formulaire
  (`#face-experimental-root`, [face-experimental-view.js](../../face-experimental-view.js)). L'enrôlement exige un titulaire adulte
  déclaré, une autorisation individuelle et une photo à une seule personne.
- **L'original n'est jamais conservé** (`face-enrollment.js`) : le produit ne sait pas aujourd'hui quelle photo a servi de référence et
  n'a donc aucune « photo de référence » affichable.
- Une suppression ou une fusion retire l'autorisation et déclenche la purge des dérivés ; la photo d'affichage n'y est pas liée,
  puisqu'elle n'existe pas.

### Intégration future

| Option | Description | Avis |
|---|---|---|
| A. Photo d'affichage seule | Portrait d'identification dans l'interface, sans lien avec la biométrie. | **Recommandé en premier lot.** |
| B. Photo d'affichage et référence unifiées | Une seule photo sert aux deux usages. | **Déconseillé.** La photo ne vaut pas consentement ([cible](../architecture/reconnaissance-faciale-cible.md)) ; les contraintes diffèrent (plein cadre, visage unique, adulte, retrait indépendant). |
| C. Deux objets, un raccourci | Photo d'affichage distincte. Si l'autorisation faciale est active, proposer « Utiliser une photo comme référence » avec une nouvelle sélection ou confirmation explicite. | **Recommandé pour la suite**, uniquement après fermeture des gates E.4–E.6 et accord produit. |

### Réponse à la question « la photo devient-elle un élément de référence dans l'expérience ? »

- **Dans l'expérience : oui.** Le portrait doit devenir le repère visuel de la personne (cercle, groupes, résultats de souvenirs,
  affectation des rappels), car il rend la mémoire familiale plus lisible.
- **Pour la reconnaissance : non par défaut.** Aucune photo d'affichage n'est promue en gabarit sans étape explicite, autorisation
  individuelle active, vérification de majorité et nouveau consentement d'indexation. Retirer l'autorisation supprime le coffre, jamais
  le portrait ; supprimer le membre supprime les deux.
- Dans le build standard, ces fonctions restent invisibles : la capacité « Suggestions de personnes sur les photos » est
  `not-announced` dans le catalogue Premium. L'identification ne concernerait que des profils inscrits avec photo et laisserait les autres
  visages non identifiés.

## 4. Recommandations priorisées

| Priorité | Recommandation | Lot cible |
|---|---|---|
| P1 | Rendre le cercle et ses actions (modifier, fusionner, groupes) accessibles par la navigation, avec une fiche membre unique ; supprimer les doublons d'affichage. | UX-L2 |
| P1 | Rendre les cartes membres interactives et afficher des informations utiles : groupes, nombre de photos, prochaine échéance affectée. | UX-L2 |
| P2 | Ajouter la photo d'affichage facultative (option A) avec composant avatar unique et règles de fusion, d'export et de purge. | UX-L2 |
| P2 | Décider du sort de `role` et `access` : les retirer de l'interface produit ou leur donner une sémantique ; ne pas les présenter comme des droits. | Décision |
| P3 | Préparer l'emplacement de la section « Reconnaissance » de la fiche, masquée tant que les gates ne sont pas closes. | Après E.4–E.6 |
| P3 | Afficher la date de naissance ou l'âge sur la fiche si cela sert la recherche par âge. | UX-L2 |

## 5. Décisions requises

- **D-UX-2.** Autorise-t-on une photo d'affichage de membre, avec quelles limites (taille, mineurs, export) ?
- **D-UX-3.** Confirme-t-on la séparation entre portrait d'affichage et référence faciale (option C) ?

Aucune de ces décisions n'élargit une permission, une synchronisation ou un chiffrement ; elles ne modifient ni E.4 ni FACE-031.
