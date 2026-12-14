# Portrait d'un membre — gouvernance

**Décision du 14 décembre 2026 (Phase 7ter, UX-L1) : D-UX-1 à D-UX-3 validées.** Ce document fixe la portée du portrait
facultatif d'un membre de Famille. Il ne qualifie aucune fonction faciale et ne modifie ni E.4, ni E.5, ni E.6, ni FACE-031.

## Règles

1. **Un portrait n'est pas une référence faciale.** Il sert uniquement à reconnaître visuellement une personne dans l'interface
   (cartes, cercle, aperçu de Foyer). Aucun gabarit ni vecteur n'en est calculé.
2. **Un portrait n'est pas un consentement à une analyse faciale.** Ajouter une photo ne crée, ne renouvelle ni n'active aucune
   autorisation : `faceAuthorization` reste un champ distinct, modifiable seulement par le parcours d'autorisation du build de test.
3. **Aucune lecture croisée.** Aucun module `face-*.js` ne lit `portrait` (test automatique `member-portrait.test.js`). Un profil muni d'un portrait
   mais sans autorisation active n'est jamais candidat à un rapprochement.
4. **Aucun mécanisme facial n'est activé** par ce lot : pas de détection, de gabarit, de suggestion, de nouvelle permission ni de nouveau consentement.
5. **Une future référence faciale sera un objet séparé** (coffre, autorisation individuelle, vérification de majorité, consentement
   d'indexation avant chaque indexation). Un éventuel raccourci « utiliser une photo comme référence » exigera une nouvelle sélection ou une
   confirmation explicite et une mission dédiée ; il ne réutilisera jamais silencieusement le portrait.
6. **Retrait d'autorisation et portrait sont indépendants.** Retirer une autorisation faciale supprime le coffre, pas le portrait ;
   supprimer le membre supprime l'ensemble.

## Données et cycle de vie

| Sujet | Règle |
|---|---|
| Stockage | Champ facultatif `portrait` de l'enregistrement du magasin IndexedDB `family`, sur l'appareil seulement. |
| Contenu | JPEG carré recadré au centre, **≤ 320 px et ≤ 48 Kio**, schéma versionné (`schemaVersion: 1`), réencodé par canvas : les métadonnées de l'original (EXIF, GPS, nom de fichier) ne sont pas conservées. |
| Source | Fichier choisi par l'utilisateur (JPEG, PNG, WebP, 10 Mio maximum, 40 mégapixels maximum). L'original n'est ni copié ni supprimé. |
| Transmission | Aucune. Aucune requête réseau, aucun service externe, aucune donnée transmise aux fournisseurs de facturation. |
| Validation | Stricte à l'écriture (`validateMemberPortrait`) ; un portrait stocké mais illisible n'est pas affiché et l'initiale prend le relais. |
| Modification et suppression | Depuis la fiche du membre : ajouter, remplacer, retirer ; brouillon conservé jusqu'à « Enregistrer ». |
| Fusion | Le portrait de la cible est conservé ; celui de la source n'est repris que si la cible n'en a pas. |
| Export JSON | Inclus avec la fiche du membre (donnée de l'utilisateur), comme les photos d'équipements. Texte de Paramètres mis à jour. |
| Purge | Supprimé avec la fiche et par « Supprimer toutes mes données ». |
| Après expiration d'un abonnement | Inchangé : le portrait fait partie de l'expérience Essentielle et des données toujours accessibles. |

## Points à surveiller

- Une photo représente un tiers, parfois un mineur : elle reste locale et facultative. Une politique spécifique aux mineurs n'est pas décidée.
- Le portrait ne doit jamais devenir un critère de recherche ni un indice d'identification de visages dans d'autres photos.
- Toute évolution qui lierait portrait et reconnaissance faciale exige une décision explicite du responsable produit et la revue du
  [registre des décisions faciales](./face-decision-register.md).
