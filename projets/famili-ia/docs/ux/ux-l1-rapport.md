# Rapport UX-L1 — Portraits des membres et accès Famille

**Date : 14 décembre 2026.** Phase 7ter du [plan de développement](../../DEVELOPPEMENT_PLAN.md). Décisions appliquées : D-UX-1 (Famille dans le dock,
Vos données dans l'Accueil), D-UX-2 (portrait facultatif) et D-UX-3 (portrait distinct de toute référence faciale). Aucun mécanisme de
reconnaissance faciale n'est activé.

## 1. Écrans modifiés

| Écran | Changement |
|---|---|
| Dock mobile | Accueil · Recherche · **Famille** · Foyer · Rappels. « Données » retiré du dock. |
| Barre latérale web | Entrée **Famille** ajoutée après Recherche ; Vos données y reste. |
| Accueil | Deux tuiles ajoutées : **Ma famille** et **Vos données** (grille 2 × 2). |
| Famille | Cartes membres interactives : **Modifier** et **Fusionner** visibles sur chaque carte ; gestion du cercle et groupes inchangés ; portrait affiché. |
| Fiche membre (dialogue) | Section « Portrait (facultatif) » : aperçu, ajout ou changement, retrait, état vide (initiale), mention « pas une référence faciale ». |
| Fusion de membres | Note sur le sort du portrait. |
| Paramètres › Profil et famille, Foyer | Le portrait remplace l'initiale lorsqu'il existe. |
| Texte d'export (Paramètres) | Mentionne les portraits. |

Captures (390 × 844, Chromium, données fictives et illustrations générées sans visage) :
[Accueil et dock](./captures-ux-l1/01-accueil-dock-famille.png) ·
[Formulaire avec portrait](./captures-ux-l1/02-formulaire-portrait.png) ·
[Formulaire, état vide](./captures-ux-l1/03-formulaire-etat-vide.png) ·
[Famille](./captures-ux-l1/04-famille-cartes-portraits.png) ·
[Cercle dans Paramètres](./captures-ux-l1/05-parametres-cercle.png).
Les captures 02 et 03 précèdent un ajustement CSS de taille de texte (état du portrait) ; la mise en page est par ailleurs identique.

## 2. Modèle de données

| Élément | Changement |
|---|---|
| Magasin `family` | Champ facultatif `portrait` : `{ schemaVersion: 1, mimeType: "image/jpeg", width, height, byteLength, dataUrl }`, carré ≤ 320 px et ≤ 48 Kio. Aucune migration IndexedDB : l'absence du champ est valide. |
| [member-portrait.js](../../member-portrait.js) (nouveau) | Validation stricte, préparation locale (recadrage carré au centre, réencodage JPEG, plusieurs tailles et qualités jusqu'à 48 Kio), lecture sûre avec repli sur l'initiale. Réutilise `decodeImage`, `encodeCanvas` et `toDataUrl` du parcours de photo de couverture. |
| [state.js](../../state.js) | `addFamilyMember` et `updateFamilyMember` valident et normalisent le portrait ; `null` le supprime. |
| [family-member-merge.js](../../family-member-merge.js) | Le portrait de la cible est conservé ; celui de la source ne comble qu'une absence. |
| Export JSON | Portrait inclus avec la fiche (même règle que les photos d'équipements). |
| Purge, suppression d'un membre | Portrait supprimé avec l'enregistrement. |

Réutilisation du parcours de couverture : mêmes helpers d'image, mêmes formats (JPEG, PNG, WebP, 10 Mio, 40 Mpx), même principe de brouillon
invalidé par génération. Différences voulues : copie carrée de 320 px et 48 Kio au lieu de 1 280 px et 256 Kio, car `state.family` est chargé en
mémoire au démarrage et exporté en entier ; pas de curseur de cadrage.

## 3. Gouvernance

Voir [portrait-membre-gouvernance.md](../architecture/portrait-membre-gouvernance.md). Principes : **portrait ≠ référence faciale**,
**portrait ≠ consentement à une analyse faciale**, aucun module `face-*.js` ne lit le champ, aucun profil ne devient candidat grâce à un portrait,
aucune transmission réseau. [CLAUDE.md](../../CLAUDE.md) et le [guide du kit](../guide/kit-aurore.md) sont mis à jour.

## 4. Tests

| Test | Résultat |
|---|---|
| Unitaires ciblés (`tests/member-portrait.test.js`, `tests/mobile-view-swipe.test.js`, `tests/family-member-merge.test.js`) : validation, repli, fusion, gouvernance faciale, ordre du swipe | 16 réussis |
| Suite unitaire du projet (`node --test tests/*.test.js *.test.js`) | **784 réussis, 0 échec** |
| Playwright : `family-portrait.spec.js` (4 tests : dock, Accueil, ajout, rechargement, remplacement, retrait, fichier illisible, absence de requête externe, fusion visible) avec `application.spec.js` ; `family.spec.js` séparément | 27 réussis (portrait + application) ; 2 réussis (famille) |
| Playwright ciblés : assistant-memory, assistant-phase7, device-degraded, face-profile-state, face-revocation, family-memory-groups-storage, moments-life | 21 réussis |
| `npm run build` | Réussi (avertissement de taille de bundle préexistant) |

Test adapté : le test de navigation de `application.spec.js` vérifiait Vos données dans le dock ; il vérifie maintenant Famille dans le dock et
l'accès à Vos données par l'Accueil. Test de swipe unitaire mis à jour pour le nouvel ordre.

## 5. Limites restantes

- **Non exécuté :** suites Playwright Premium, face-e5, SigLIP et PDF/OCR (configurations dédiées) ; aucun test sur appareil Android réel ; mode sombre,
  320 px, 820 px et 1 366 px non recapturés pour ce lot ; aucune lecture d'écran.
- Les captures utilisent des illustrations générées ; aucun portrait photographique réel n'a été testé.
- Pas de curseur de cadrage ni de recadrage manuel : le recadrage carré est centré.
- Le dialogue de groupe, l'association photo et les résultats de souvenirs affichent encore seulement des noms.
- Foyer conserve la ligne « Profil et famille » vers Paramètres ; le cercle existe aussi dans Paramètres. Les doublons d'affichage ne sont pas supprimés.
- Paramètres, Vos données et Recherche ne sont pas retouchés.
- Le prototype [prisme-aurore.html](../guide/prisme-aurore.html) et [MAQUETTE_UI_MOBILE.md](../MAQUETTE_UI_MOBILE.md) montrent encore l'ancien dock.
  Le kit généré est volontairement intact ; `node scripts/export-aurore-kit.js --check` échoue déjà sur `aurore-icones.svg` avant ce lot.
- Le libellé « Vos données » n'a plus d'entrée dans le dock mobile : à deux appuis depuis l'Accueil, une aide à la découverte reste à évaluer.
- Mineurs : aucune règle spécifique sur le portrait.

## 6. Impacts sur les futurs lots UX

| Lot | Impact |
|---|---|
| UX-L2 (Famille) | Le composant `renderMemberAvatarContent()` et les cartes interactives deviennent la base de la fiche membre ; ajouter groupes, nombre de photos, âge, rappels ; retirer les doublons de cercle. |
| UX-L3 (Paramètres, Vos données) | Sortir le cercle de Paramètres (lien vers Famille) ; Vos données doit tenir seule hors dock : ajouter un accès depuis Paramètres › Mes données. |
| UX-L4 (Recherche et souvenirs) | Afficher le portrait dans les jetons de personne et de groupe ; ne jamais en faire un critère de recherche. |
| UX-L5 (démo) | Scène « Mon cercle » avec portraits illustrés ; la visite conserve la mention « pas de reconnaissance faciale ». |
| UX-L6 (offres) | Aucun impact ; le portrait relève de l'offre Essentielle. |
| UX-L7 (maquette) | Mettre à jour le dock du prototype, ajouter l'avatar photo au kit, régénérer les exports. |
| Futur lot facial | Aucun raccord prévu ; toute référence faciale à partir d'un portrait exige une décision explicite et un nouvel objet de données. |
