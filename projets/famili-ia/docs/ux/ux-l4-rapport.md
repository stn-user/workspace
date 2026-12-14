# Rapport UX-L4 — Démonstration produit, Prisme Aurore et documentation UX

**Phase 7ter** du [plan de développement](../../DEVELOPPEMENT_PLAN.md), après [UX-L1](./ux-l1-rapport.md), [UX-L2](./ux-l2-parametres-proposition.md) et [UX-L3](./ux-l3-parametres-rapport.md). Lot limité à la démonstration, à la présentation, aux maquettes et à la documentation : aucune modification de C-03B, RevenueCat, Google Play, des modèles IA, des mécanismes Premium ni des fonctions de reconnaissance. La phase 7ter reste ouverte.

## UX-L4A — Démonstration produit

### État constaté avant le lot

La démo (`onboarding.js`) montrait uniquement : question « Quand se termine le contrat habitation ? » → réponse avec preuve → rappel simulé. Aucune scène Famille, Mémoire familiale, Identification, Confidentialité ni Premium ; les portraits, les groupes et l'architecture Essentielle / Premium étaient absents.

| Élément | Décision |
| --- | --- |
| Rappel simulé (« Simuler le rappel », bouton « Pas maintenant ») | Supprimé ; le rappel proposé « seulement si vous confirmez » reste mentionné dans la scène Assistant |
| Scène question → preuve | Conservée, devenue la scène Recherche |
| Famille, portraits, groupes, fusion | Ajoutés |
| Mémoire familiale, événements | Ajoutés |
| Identification des membres | Ajoutée, par son bénéfice et avec son état réel |
| Confidentialité, Assistant (Expérimental), Premium | Ajoutés |

### Scénario de démonstration (7 scènes, environ 60 s)

Histoire : « Je peux retrouver facilement les documents, souvenirs et personnes de ma famille tout en gardant mes données sur mon appareil. »

| # | Scène | Message | Garde-fous |
| --- | --- | --- | --- |
| 1 | Famille | Quatre membres avec portrait illustré ; groupe « Parents » ; fusion de doublons | Exemple fictif ; portrait facultatif, local |
| 2 | Mémoire familiale | Photos par événement, contrat habitation, échéance | Exemple fictif |
| 3 | Recherche | Phrase naturelle saisie, résultat avec extrait littéral | « Sans preuve, Famili-IA le signale » |
| 4 | Identification des membres | Retrouver une personne ; contenus rapprochés consultables, corrigeables, supprimables | « Pas encore disponible dans cette version : aucune photo n'est analysée » ; traitement local ; accord avant chaque analyse ; portrait ≠ référence d'identification ; aucun terme technique |
| 5 | Confidentialité | Traitement local, aucun contenu transmis, tout effaçable | — |
| 6 | Assistant | Réponse avec preuve ; rappel créé seulement après confirmation | Pastille « Expérimental » (D-UX-7) |
| 7 | Premium | Essentielle / Premium ; « L'essentiel reste à vous » | Aucun prix, aucun achat ; offre non ouverte |

### Visite guidée (compatible D-UX-5)

- **Version courte** (premier lancement, choix « Découvrir avec un exemple ») : Famille → Recherche → Confidentialité, puis « Terminer la démo », « Voir la visite complète » ou « Créer mon espace ».
- **Version complète** (Paramètres › Aide › « Visite guidée », entrée unique) : les sept scènes ci-dessus, puis « Terminer la visite » ou « Créer mon espace ».
- Conservés : « Passer » / « Quitter », retour, indicateur d'étape (`aria-label` « Étape n sur N »), saisie animée désactivée sous `prefers-reduced-motion`, aucune écriture de données, aucune requête externe.

### Implémentation

- `onboarding.js` : scènes `family`, `memory`, `search`, `identification`, `privacy`, `assistant`, `premium` ; API `createOnboarding` inchangée ; action `full-tour`.
- Styles des scènes (`dm-*`, portraits illustrés) ajoutés au prototype, puis exportés dans `assets/prisme/aurore-kit.css` par `node scripts/export-aurore-kit.js` (jamais à la main).
- Tests : `tests/e2e/application.spec.js` adapté (parcours complet en sept scènes, absence de jargon) et nouveau test de la visite courte (aucune requête externe, quatre portraits, passage à la visite complète).

## UX-L4B — Prisme Aurore (`docs/guide/prisme-aurore.html`)

| Zone | Avant (obsolète) | Après |
| --- | --- | --- |
| Dock | Accueil · Recherche · Foyer · Rappels · Données | Accueil · Recherche · **Famille** · Foyer · Rappels |
| Accueil | Tuiles Ajouter / Mon foyer | Tuiles « Ma famille » et « Vos données » ; « Ajouter des fichiers » en ligne d'action |
| Famille | Absente (ligne « Profil et famille » dans Foyer, « Mon cercle » dans Paramètres) | Écran dédié : cartes de membres avec portrait ou initiale, Groupes, Fusionner, lien vers Identification ; fiche avec portrait facultatif ajoutable, changeable, supprimable |
| Foyer | Ligne « Profil et famille » et texte « fiches de votre famille » | Doublon retiré ; carnet de maison uniquement |
| Paramètres | Accordéons (« Gestion des données et des accès », « Revoir la démo », « Offres et abonnement ») | Menu de rubriques en quatre groupes ; écrans Profil et famille, Mémoire familiale, Apparence, Identification, Abonnement, Données et confidentialité, Expérimental |
| Assistant | « Qwen : indisponible sur mobile » | « Réponses rédigées » + pastille Expérimental |
| Démo | « Revoir la démo », trois étapes | « Visite guidée », version courte et complète |
| Notes de panneau, repères d'écran | Anciennes destinations (« Vos données dans le dock ») | Mises à jour ; note Famille ajoutée ; compteur « n sur 9 » |
| Sprite | `i-link`, `i-trash` absents du prototype (dérive préexistante) | Ajoutés ; `--check` du kit réussit |

Terminologie : « Mémoire familiale » en terme principal ; « Moments de vie » et « Souvenirs » ne sont pas en premier niveau. Captures : [captures-ux-l4/](./captures-ux-l4/) (accueil, Famille, fiche avec portrait, Paramètres, Identification, Abonnement et sept scènes de visite).

## UX-L4C — Documentation UX

| Document | Constat | Action |
| --- | --- | --- |
| `docs/MAQUETTE_UI_MOBILE.md` | Barre « Importer au centre + menu Plus » et graphe de navigation obsolètes | Encadré de référence actuelle en tête ; sections 9.16 marquées historiques |
| `RELEASE_NOTES.md` | « Espace partagé », « qui peut voir quoi » : faux (aucun compte ni partage) | Texte corrigé ; section Phase 7ter ajoutée |
| `docs/guide/chantier-2-inventaire.md` | Décrit Vos données dans le dock, « Revoir la démo », « Mon cercle » | Marqué document historique |
| `docs/ux/u03…`, `u04…` | « Rien n'est implémenté » | Statut mis à jour (option A appliquée) |
| `docs/guide/kit-aurore.md`, `CLAUDE.md` | Déjà alignés par UX-L1/L3 | Aucun changement |
| `docs/ux/u01`, `u02`, `ux-l1`, `ux-l2`, `ux-l3` | Décrivent des états antérieurs, datés | Conservés tels quels (audits et rapports historiques) |

Décisions non répercutées restantes : `TEST_UTILISATEUR.md` n'a pas été audité ; `docs/guide/prisme.md|html` et `kit-aurore.html` n'ont pas été relus ligne à ligne (aucune occurrence des anciens libellés trouvée par recherche).

## Mesure du succès

| Critère | Résultat |
| --- | --- |
| La démo reflète le produit réel | Oui, avec l'identification signalée comme non disponible |
| Prisme Aurore reflète le produit réel | Oui pour les écrans listés ci-dessus |
| Portraits visibles dans les maquettes | Oui (Famille, fiche, visite) |
| Famille centrale | Oui (dock, Accueil, démo) |
| Identification mise en avant comme bénéfice | Oui, sans terme technique |
| Confidentialité et traitement local expliqués | Oui (scènes 4 et 5) |
| Anciens parcours absents de la documentation principale | Oui pour la maquette mobile et les notes de version ; historiques signalés ailleurs |

## Validation

- `node --test tests/*.test.js *.test.js` : 785 réussis.
- Playwright : `application.spec.js` et `settings-structure.spec.js` (34 réussis, dont les deux tests de visite) ; `npm run build` réussi ; `node scripts/export-aurore-kit.js --check` réussi.
- Prototype chargé en mobile (390 px) sans erreur console ; captures produites.
- Non exécutés : suites des builds dédiés, Premium (non touché), appareil réel, 320/820 px, mode sombre, lecteur d'écran.

## Limites et impacts

- Les portraits de la démo sont des illustrations génériques ; le prototype alterne quatre variantes plutôt que d'importer une image.
- L'identification n'est présentée que comme bénéfice visé ; sa disponibilité dépend du build et des validations propres à la reconnaissance.
- Le prototype remplace la gestion des membres de Paramètres par un lien vers Famille ; le cercle dupliqué de l'application reste à retirer (UX-L5).
- Impacts : UX-L5 (Famille, fiche membre, entrée Identification), lots suivants (budgets de contenu des rubriques, mode sombre et largeurs 320/820 px à vérifier sur les nouvelles scènes).
