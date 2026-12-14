# U-03 — Proposition de nouvelle démonstration produit

**État : proposition du 14 décembre 2026 ; mise en œuvre par UX-L4A (voir [rapport UX-L4](./ux-l4-rapport.md)) : la démo de l'application et la visite guidée suivent désormais le scénario Famille → Mémoire familiale → Recherche → Identification → Confidentialité → Assistant → Premium.** Phase 7ter du
[plan de développement](../../DEVELOPPEMENT_PLAN.md).

## 1. Existant

### Deux « démos » distinctes

| Élément | Contenu | Source |
|---|---|---|
| **Découverte guidée** (Paramètres › Aide › « Revoir la démo », et choix « Découvrir avec un exemple » au premier lancement) | Trois écrans scriptés : question sur un contrat fictif, réponse avec preuve, rappel simulé. Aucune écriture dans l'espace de l'utilisateur. | [onboarding.js](../../onboarding.js) |
| **Exemples intégrés** (indicateur `isDemoMode`, rubrique « Exemples intégrés » de Vos données) | Cinq éléments fictifs observés dans Vos données (par exemple « Fictif - facture piscine.pdf »), badge « Mode Démo », séparés de l'index personnel. Aucun membre, groupe ou photo fictif. | [state.js](../../state.js), [index.html](../../index.html) |

Points forts à conserver : mention « Exemple fictif », aucun fichier personnel, simulation sans trace, mouvement réduit respecté, repères de confidentialité.

### Écart entre produit disponible et produit montré

Les capacités viennent du catalogue [premium-products.js](../../premium-products.js) (toutes « disponibles » aujourd'hui, droits Premium non appliqués).

| Capacité | Disponible | Montrée par la démo | Remarque |
|---|---|---|---|
| Documents, preuve, rappels | Oui | **Oui** | Seule vraie démonstration. |
| Fonctionnement local, confidentialité | Oui | En partie (une phrase) | Pas de visualisation du « local » ni des données conservées. |
| Foyer et équipements | Oui | Non | Absent de la démo. |
| Profils familiaux, annotations manuelles | Oui | **Non** | Cœur de la mémoire familiale. |
| Souvenirs dans le temps, recherche par personne, lieu, événement, date | Oui | **Non** | Sans entrée de navigation propre (voir U-02). |
| Groupes familiaux | Oui | **Non** | Fonction cachée dans la vue Famille orpheline. |
| Exploration avancée (plusieurs personnes, groupe, période) | Oui | **Non** | Fonction Premium prévue. |
| Assistant : réponses sourcées et abstention | Oui | Non | La démo ne montre ni abstention ni comparaison. |
| Assistant enrichi, comparaison de documents | Oui | **Non** | Fonction Premium prévue. |
| Recherche visuelle de souvenirs | Sous réserve de l'appareil | Non | Avantage complémentaire. |
| Réponses rédigées sur l'appareil | Sous réserve de l'appareil | Non | Avantage complémentaire ; dépend de la qualification locale (Phase 7bis). |
| Consultation, export, suppression | Oui | Non | Promesse de confiance non démontrée. |
| Essentielle / Premium | Catalogue défini ; aucun achat | **Non** | Aucun prix, aucune boutique avant C-03B/C-05. |
| Suggestions de personnes sur photos | `not-announced` | Non | **Ne pas montrer.** Hors périmètre des gates E.4–E.6. |

### Contenus obsolètes ou trompeurs

- [RELEASE_NOTES.md](../../RELEASE_NOTES.md) (v0.5.0, octobre) : « espace partagé » et « définissez qui peut voir quoi », contraire au périmètre local sans compte.
- [MAQUETTE_UI_MOBILE.md](../MAQUETTE_UI_MOBILE.md) : dock et menu « Plus » dépassés.
- Aide de l'Assistant : référence à Qwen3 sur PC et Ollama.
- Le panneau d'abonnement de Paramètres affiche « Droits non appliqués » : libellé interne, ni message produit, ni promesse.

## 2. Principes de la nouvelle démonstration

1. **Données entièrement fictives et embarquées** : famille imaginaire, illustrations vectorielles et non photographies de personnes,
   aucune requête réseau, aucune écriture dans l'espace réel.
2. **Pas de visage ni d'identification** : les personnes sont associées par annotation manuelle. Aucune scène n'évoque la reconnaissance faciale.
3. **Honnêteté** : toute fonction conditionnelle porte la mention « selon votre appareil » ; aucune fonction Premium n'est vendue tant qu'aucun achat n'existe.
4. **Court par défaut** : un parcours de ≈ 60 s, puis une visite optionnelle.
5. **Réutiliser les composants Prisme et le gabarit existant** (`createOnboarding`) ; aucune dépendance ni permission nouvelles.
6. **Accessibilité** : clavier, focus, mouvement réduit, textes alternatifs, cibles de 48 px.

## 3. Scénario proposé : « Une semaine chez les Exemple »

Famille fictive : **Camille** (parent), **Noa** (enfant), **Léa** (enfant) et **Papi Marc**, sans lien avec de vraies personnes.

### Parcours découverte (≈ 60 s, au premier lancement)

| # | Scène | Message | Capacité illustrée | Statut |
|---|---|---|---|---|
| 1 | Promesse | « Vos documents et vos souvenirs de famille, retrouvés avec leur preuve. Tout reste sur cet appareil. » | Local, confidentialité | Disponible |
| 2 | Question | « Quand se termine le contrat habitation ? » → réponse avec extrait cité. | Assistant sourcé | Disponible |
| 3 | Rappel | Rappel proposé, accepté ou refusé par l'utilisateur. | Rappels | Disponible |

Ces trois scènes existent déjà ; l'amélioration consiste à les raccourcir, à reformuler les titres et à ajouter une quatrième carte « Et pour les souvenirs ? » qui renvoie à la visite.

### Visite complète (optionnelle, accessible depuis Aide et l'Accueil)

| # | Scène | Contenu fictif | Capacité | Statut |
|---|---|---|---|---|
| 4 | Souvenirs de la famille | Quatre vignettes illustrées « Pique-nique », « Rentrée », « Anniversaire de Papi », « Vacances ». Une recherche « Noa et Léa, été 2025 » en montre le « pourquoi » (personnes, période, événement saisis par vous). | Souvenirs dans le temps, recherche par critère | Disponible |
| 5 | Mon cercle et mes groupes | Quatre fiches avec portrait illustré et un groupe « Les cousins ». | Profils, groupes | Disponible (portrait : après décision D-UX-2) |
| 6 | Poser une question libre | Comparaison de deux contrats d'assurance ; puis une question sans preuve → l'Assistant s'abstient. | Assistant enrichi, abstention | Disponible (Premium prévu) |
| 7 | Sur mon appareil | Schéma « votre question reste ici » ; carte d'état « Fonctions disponibles sur cet appareil » avec exemples de niveaux (disponible, avec limites, indisponible). | Local, appareils compatibles, avantages complémentaires | Sous réserve de l'appareil |
| 8 | Mes données | Voir, exporter, supprimer ; « vos originaux restent à leur place ». | Contrôle des données | Disponible |
| 9 | Essentielle et Premium | Tableau de deux colonnes sans prix ; encadré « Ce que vous gardez toujours, même sans abonnement ». | Catalogue C-01 | Offre non commercialisée avant C-03B |

### Texte-cadre des mentions

- Chaque scène porte le badge « Exemple fictif ».
- Scène 9 : « Les offres et tarifs seront présentés par la boutique de votre plateforme. » (texte du catalogue actuel). Aucun bouton d'achat.
- Les fonctions Premium sont libellées « prévu » tant que `VITE_PREMIUM_GATING` n'est pas activé en production.

## 4. Fonctions à ne pas présenter

- Reconnaissance ou suggestions de personnes sur photos (capacité `not-announced`, hors build standard).
- Recherche visuelle et réponses rédigées comme garanties : uniquement conditionnelles à l'appareil.
- Partage, compte, synchronisation, publicité, essai gratuit, promotion : aucun n'existe au lancement.

## 5. Critères d'acceptation pour une future mise en œuvre

- Aucune requête réseau ni écriture IndexedDB pendant la démo ; test Playwright associé.
- Chaque scène cite la capacité du catalogue qu'elle illustre ; aucune scène ne dépasse son statut (disponible, conditionnel, prévu).
- Le parcours découverte tient en ≤ 60 s sans interaction longue et reste interrompable à tout moment (« Passer »).
- Textes validés par le responsable produit ; relecture accessibilité (clavier, mouvement réduit, 320–1 366 px).
- Mise à jour de [RELEASE_NOTES.md](../../RELEASE_NOTES.md) et de [MAQUETTE_UI_MOBILE.md](../MAQUETTE_UI_MOBILE.md) avec le même lot.

## 6. Effort estimé (relatif)

| Lot | Effort |
|---|---|
| Reformulation du parcours découverte existant (scènes 1–3) | Faible |
| Visite complète (scènes 4–9) : données et illustrations embarquées, états de composants | Moyen |
| Scène Premium | Faible, mais à placer après la décision sur la présentation des offres (C-05) |

## 7. Décisions requises

- **D-UX-5.** La visite complète est-elle exposée au premier lancement ou seulement depuis Aide ?
- **D-UX-5b.** La scène Essentielle / Premium est-elle montrée avant l'ouverture de l'achat ?
