# U-04 — Plan d'évolution de la maquette Prisme Aurore

**État : plan du 14 décembre 2026 ; l'option A (Famille dans le dock, Vos données dans l'Accueil) est appliquée et le prototype a été mis à jour par UX-L4B (voir [rapport UX-L4](./ux-l4-rapport.md)).** Phase 7ter du
[plan de développement](../../DEVELOPPEMENT_PLAN.md). Ce document s'appuie sur [U-01](./u01-audit-membres-famille.md),
[U-02](./u02-audit-ecrans.md) et [U-03](./u03-proposition-demo-produit.md).

## 1. Référence actuelle

Le prototype [prisme-aurore.html](../guide/prisme-aurore.html) contient huit écrans et l'onboarding :
Accueil, Recherche, Foyer, Rappels, Assistant, Importer, Vos données, Paramètres. Le [kit](../guide/kit-aurore.md) et la
[galerie Prisme](../guide/prisme.md) fournissent les composants ; l'application les adopte vue par vue depuis le chantier 2.

### Écarts avec le produit actuel

| Zone | Prototype | Produit | Verdict |
|---|---|---|---|
| Navigation | Dock de cinq destinations, Paramètres par la roue dentée | Idem sur mobile ; barre latérale web à sept entrées | Cohérent sur mobile, à unifier avec le web |
| Foyer | « Retrouvez vos équipements et les fiches de votre famille » | La famille est gérée dans Paramètres | **Obsolète** |
| Famille, groupes, fiche membre | Absents | Vue orpheline | **Écran manquant** |
| Souvenirs et recherche de mémoire | Absents | Présents dans les résultats de Recherche | **Écran manquant** |
| Détail photo, association de personnes | Absents | Dialogues existants | **Manquant** |
| Offres, abonnement, restauration | Absents | Panneau d'information dans Paramètres ; C-05/C-06 planifiés | **Manquant** |
| États dégradés (appareil incompatible, hors ligne) | Absents | Messages dispersés | **Manquant** |
| Démo guidée | Trois écrans | Trois écrans | À étendre (U-03) |
| Consentements faciaux et revue des associations | Absents | Build `face-test` uniquement | Hors maquette tant que les gates ne sont pas closes |

## 2. Nouvelle structure proposée

### Décision d'architecture de navigation

Deux options. **L'option A est recommandée** ; elle remplace une décision du 28 novembre (Vos données dans le dock) et exige donc l'accord du responsable produit.

| | Option A (recommandée) | Option B (conservatrice) |
|---|---|---|
| Dock mobile | Accueil · Recherche · **Famille** · Foyer · Rappels | Accueil · Recherche · Foyer · Rappels · Données |
| Famille | Entrée de premier niveau (personnes, groupes, souvenirs) | Tuile sur l'Accueil et entrée dans Foyer |
| Vos données | Tuile de l'Accueil + rubrique de Paramètres | Reste dans le dock |
| Avantage | La mémoire familiale, promesse principale du Premium, devient visible. | Aucun changement d'habitude. |
| Risque | Données moins visibles : doit rester à ≤ 2 appuis (Accueil › tuile). | Famille reste secondaire. |

Dans les deux options : roue dentée = Paramètres ; « + » = Importer ; Assistant accessible depuis Recherche, depuis l'Accueil
(tuile) et depuis la fiche d'un document ; **mêmes libellés sur mobile et web** (« Foyer », « Rappels »).

### Plan d'écrans (option A)

```text
Accueil
Recherche ─ Documents · Souvenirs ─ Assistant
Famille ─ Personnes ─ Fiche membre
        ├ Groupes ─ Détail du groupe
        └ Souvenirs (frise et regroupements)
Foyer ─ Équipements ─ Détail équipement
Rappels
Paramètres ─ Profil · Mes données et accès · Cet appareil · Abonnement · Aide
Importer (action globale)
Vos données (inventaire, sources, couverture)
```

## 3. Écrans à modifier

| Écran | Changement | Justification |
|---|---|---|
| Accueil | Ajouter une bande « Souvenirs récents » et une tuile Famille ; conserver la recherche et la prochaine échéance ; bandeau de démonstration. | Valoriser la mémoire familiale dès l'ouverture. |
| Recherche | Segments « Documents / Souvenirs » ; suggestions initiales (personnes, groupes, périodes) ; titres fonctionnels sans nom de modèle ; mode sélection explicite ; correction du contour de focus. | U-02 §4. |
| Assistant | Statut sans Ollama ; texte d'aide aligné sur Android ; abstention et comparaison mises en avant ; état « fonction conditionnelle » avec la carte d'appareil. | Vocabulaire et exactitude. |
| Foyer | Retirer « Profil et famille » (renvoi vers Famille) ; texte de carte à jour. | Supprime un doublon. |
| Rappels | État vide sans date du jour ; libellé « Échéances proposées » sans « expérimental » ou décision explicite. | U-02 §2. |
| Importer | Réduire le nombre de contrôles (regrouper « D'autres façons » et « Formats »). | 15 contrôles, 1 204 px. |
| Vos données | Séparer bilan, sources et inventaire ; distinguer visuellement exemples et fichiers. | 22 contrôles, confusion exemples/fichiers. |
| Paramètres | Menu de rubriques ; cartes « Votre offre » et « Mes données » ; consentement GPS dans « Profil ». | 656 mots déplié. |
| Onboarding / démo | Remplacer par le parcours de [U-03](./u03-proposition-demo-produit.md). | Valorisation produit. |
| Dialogue membre | Photo facultative, groupes et état d'autorisation (masqué tant que les gates ne sont pas closes). | U-01. |

## 4. Écrans à ajouter

| Écran | Contenu | Dépendance |
|---|---|---|
| **Famille — Personnes** | Liste avec portraits, âge facultatif, compteur de photos. | D-UX-2 pour le portrait |
| **Fiche membre** | Portrait, nom, naissance, groupes, photos, rappels affectés ; actions modifier, fusionner, supprimer. | B-02, B-03 |
| **Groupes** | Liste et détail d'un groupe ; création rapide. | B-03 |
| **Souvenirs** | Frise et regroupements (jour, mois, événement) ; ouverture du détail photo et de la copie. | B-09 |
| **Détail photo** | Personnes, événement, lieu et date ; correction des annotations ; provenance. | Dialogue existant |
| **Offres (C-05)** | Essentielle / Premium, mensuel et annuel, ce qui est conservé après expiration. | C-03B, décision de prix |
| **Abonnement (C-06)** | État, renouvellement, restauration, lien de gestion boutique. | C-03B |
| **Fonction Premium requise** | Feuille contextuelle (« Disponible avec Famili-IA Premium ») sans bloquer l'accès aux données. | D-02 |
| **Cet appareil** | Niveaux de compatibilité de l'IA locale et avantages conditionnels. | Phase 7bis, D-03 |
| **États dégradés** | Appareil incompatible, boutique indisponible, hors ligne : modèle unique d'état. | D-03 |

## 5. Écrans à supprimer, fusionner ou retirer

| Élément | Action |
|---|---|
| Vue `#/famille` actuelle (cartes inertes, bloc « Retrouver les documents ») | Remplacée par Famille › Personnes ; conserver `#/famille` comme alias. |
| Cercle dans Paramètres › Profil et famille | Remplacé par un lien vers Famille. |
| Ligne « Profil et famille » de Foyer | Supprimée. |
| Panneaux de test dans le DOM de production (POC visuel, aperçu non opérationnel) | Déplacer vers les seuls builds de test. |
| [MAQUETTE_UI_MOBILE.md](../MAQUETTE_UI_MOBILE.md) | Remplacer par la structure validée de ce plan ; ne pas conserver le dock « Importer central ». |
| [RELEASE_NOTES.md](../../RELEASE_NOTES.md) v0.5.0 | Réécrire ; retirer les promesses de partage. |

## 6. Composants à ajouter au kit

Sans modifier les jetons de couleur ni recolorer globalement les vues non migrées.

- Avatar photo ou initiale (taille S, M, L).
- Jeton de personne et de groupe (sélection, suppression, état désactivé).
- Carte de résultat de souvenir avec liste « pourquoi cette photo ».
- Pastilles d'état : Disponible · Selon l'appareil · Premium · Indisponible.
- Feuille de confirmation et de consentement réutilisable.
- Carte d'offre et rangée d'abonnement.

## 7. Contraintes à conserver

- Local par défaut ; aucun transfert de contenu familial ; aucune donnée de contenu vers les fournisseurs de facturation.
- Données consultables, exportables, supprimables après expiration ; l'interface Premium ne bloque jamais cet accès.
- Aucune fonction faciale visible dans le build standard ; `not-announced` reste non annoncé.
- Aucun nom de modèle dans les titres ; vocabulaire canonique à trancher (D-UX-4).
- Accessibilité : clavier, focus, mouvement réduit, 48 px, 320 à 1 366 px, mode sombre.

## 8. Séquencement proposé

| Lot | Contenu | Dépend de |
|---|---|---|
| UX-L0 | Décisions D-UX-1 à D-UX-6 ; relevé des écrans avec données (photos, détail, mode sombre) | — |
| UX-L1 | Gains rapides sans changement de structure : jargon, texte Assistant, état vide Rappels, libellés, documents obsolètes | UX-L0 |
| UX-L2 | Famille : personnes, fiche, groupes, portrait ; accès par la navigation | UX-L0, D-UX-1/2/3 |
| UX-L3 | Paramètres en rubriques ; Vos données | UX-L1 |
| UX-L4 | Recherche et Souvenirs | UX-L2 |
| UX-L5 | Nouvelle démo | UX-L2, UX-L4 |
| UX-L6 | Offres et Abonnement | C-03B, C-05, C-06 |
| UX-L7 | Prototype Prisme Aurore et documentation mis à jour | UX-L2 à L6 |

Les lots L1 à L5 ne dépendent pas de C-03B. La phase doit être **close avant le gel de la Phase 8**.

## 9. Validation attendue de chaque lot

- Matrice d'accessibilité : chaque fonction annoncée atteignable en ≤ 2 appuis.
- Comparaison avant/après des mesures de U-02 (mots, contrôles, hauteur) à 390 px.
- Tests unitaires et Playwright ciblés mis à jour (`family.spec.js` passe aujourd'hui par l'URL directe).
- Captures à 320, 390, 820 et 1 366 px, clair et sombre ; validation du responsable produit avant le lot suivant.
- Aucune requête réseau ajoutée ; aucune permission modifiée.

## 10. Décisions à prendre

| Réf. | Décision | Recommandation |
|---|---|---|
| D-UX-1 | Composition du dock (option A ou B). | **Validée : option A** (UX-L1). |
| D-UX-2 | Portrait de membre : oui ou non, limites de taille, mineurs, export. | **Validée : facultatif** (UX-L1). |
| D-UX-3 | Portrait et référence faciale séparés. | **Validée** (UX-L1). |
| D-UX-4 | Vocabulaire canonique. | **Validée le 14 décembre : « Mémoire familiale »** (remplace la recommandation « Souvenirs »). |
| D-UX-5 | Visite complète au premier lancement ou depuis Aide. | **Validée : proposée au premier lancement et accessible depuis Aide.** |
| D-UX-6 | « Échéances proposées » : sortir de l'état expérimental ou le garder libellé tel. | **Validée : les fonctions expérimentales restent explicitement identifiées.** |
