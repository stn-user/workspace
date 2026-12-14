# U-02 — Audit UX des écrans actuels

**État : audit du 14 décembre 2026, aucune modification de l'interface.** Phase 7ter du
[plan de développement](../../DEVELOPPEMENT_PLAN.md).

## Méthode et limites

- Chromium, **390 × 844 px**, profil vierge puis trois membres fictifs ; réseau local, aucun fichier personnel, aucune clé fournisseur.
  Mesures sur le texte et les contrôles **visibles** de la vue active (les panneaux repliés ne sont pas comptés). Captures conservées hors dépôt,
  comme au [chantier 2](../guide/chantier-2-inventaire.md).
- Les chiffres ne sont **pas comparables** à ceux du chantier 2 (27 novembre) : l'état n'est plus le même (état vide ici, données fictives là-bas).
- Lecture du code et de [index.html](../../index.html) pour les écrans qui exigent des données (résultats de souvenirs, détail photo,
  détail équipement). Ces écrans n'ont **pas** été mesurés ; leur classement s'appuie sur la structure du DOM.
- Pas d'essai sur appareil physique, pas de lecteur d'écran, pas de test d'utilisateurs : le jugement de lisibilité est celui d'un audit expert.

## 1. Mesures (390 px, état vide)

| Écran | Mots | Contrôles | Titres | Hauteur (px) | Débordement horizontal |
|---|---:|---:|---:|---:|---|
| Accueil | 53 | 9 | 2 | 742 | non |
| Recherche (avant requête) | 46 | 7 | 1 | 402 | non |
| Assistant | 67 | 8 | 1 | 695 | non |
| Importer | 158 | 15 | 4 | 1 204 | non |
| Rappels (Alertes) | 63 | 11 | 3 | 803 | non |
| Foyer (Maison) | 64 | 10 | 4 | 741 | non |
| Famille (route `#/famille`, vide) | 109 | 9 | 6 | 1 563 | non |
| Famille, trois membres | 89 | 8 | 8 | 1 499 | non |
| Vos données | 151 | 22 | 9 | 1 380 | non |
| Paramètres (replié) | 59 | 21 | 10 | 729 | non |
| **Paramètres (tous les panneaux dépliés)** | **656** | 24 | 10 | **4 827** | non |

Aucune erreur JavaScript n'a été observée pendant le parcours.

## 2. Constats transversaux

1. **Navigation incohérente entre formats.** Le dock mobile propose Accueil, Recherche, **Foyer**, **Rappels**, **Données** ; la barre latérale web
   propose Accueil, Recherche, **Maison**, **Alertes**, **Assistant**, **Importer**, **Vos données** ; les titres de page disent « Mon foyer » et « Mes rappels ».
   Sur mobile, l'Assistant n'a pas d'entrée dans le dock (bouton « Assistant documentaire » de Recherche) et Importer passe par le « + » ou une tuile. [MAQUETTE_UI_MOBILE.md](../MAQUETTE_UI_MOBILE.md)
   décrit encore un dock avec Importer central et un menu « Plus » : elle est obsolète.
2. **La vue Famille est orpheline.** Ni le dock ni la barre latérale n'y mènent ; fusion et groupes n'existent que là (voir [U-01](./u01-audit-membres-famille.md)).
3. **La mémoire familiale n'a pas de domicile.** Souvenirs, groupes, recherche par personne ou période vivent dans les résultats de Recherche,
   après une requête. Vocabulaire concurrent : « Moments de vie » (dialogues), « Mémoire familiale » (catalogue Premium), « souvenir » (Famille).
4. **Paramètres cumule sept domaines** (profil et cercle, apparence, données et accès, aide, capacités de l'appareil, abonnement, consentements GPS) ;
   déplié, il atteint 4 827 px (≈ 5,7 écrans) et 656 mots.
5. **Jargon technique exposé.** « Ollama non démarré · règles locales » (Assistant), « Réponse Qwen locale », « Recherche visuelle locale (SigLIP 2) »,
   « Pistes sémantiques », « Échéances proposées — expérimental » (Rappels, visible en production). L'aide de l'Assistant parle encore de
   « Qwen3 sur ce PC dès qu'Ollama est démarré », ce qui ne décrit pas l'usage Android.
6. **Contenu de développement dans le DOM de production** : panneaux « POC de recherche visuelle locale », « APERÇU NON OPÉRATIONNEL », panneaux SigLIP 2
   et sémantique. Ils sont masqués hors builds de test, mais restent dans le HTML livré.
7. **États vides ambigus.** Rappels vide affiche en grand la date du jour (« 14 DÉCEMBRE ») sous « Aucune alerte disponible » ; le [guide Prisme](../guide/prisme.md)
   demande d'afficher l'absence plutôt qu'une date. Vos données annonce « 5 dans l'inventaire » alors que ce sont des exemples fictifs, précisé seulement en dessous.
8. **Défaut visuel du champ de recherche** : au focus, le contour entoure le champ interne et non la pastille de recherche entière (capture Recherche).
9. **Texte promotionnel obsolète.** [RELEASE_NOTES.md](../../RELEASE_NOTES.md) promet « un espace partagé » et « définissez qui peut voir quoi », contraire aux décisions
   actuelles (aucun compte, aucun partage).

## 3. Classement des écrans

| Écran | Classement | Motif principal |
|---|---|---|
| Accueil | **Satisfaisant** | 53 mots, une action dominante, hiérarchie claire. À compléter plus tard (mémoire, famille). |
| Foyer | **Satisfaisant** | Carte d'entrée, catégories, état vide explicite. La ligne « Profil et famille » mène aux Paramètres, pas à la famille. |
| Dialogue membre, dialogue de groupe | **Satisfaisant** | Courts, libellés clairs, retour de focus. Fonctionnellement pauvres (voir U-01). |
| Rappels | **À améliorer** | Date du jour en état vide ; panneau « Échéances proposées — expérimental » présenté en production. |
| Assistant | **À améliorer** | Jargon (Ollama), texte d'aide PC, accessible seulement depuis Recherche sur mobile. |
| Importer | **À améliorer** | 15 contrôles, 1 204 px : étapes, autres sources, « D'autres façons d'ajouter », formats et limites. Nettement mieux qu'en novembre. |
| Vos données | **À améliorer** | 22 contrôles et 9 titres : bilan, sources, filtres, liste et galerie dans une page. Confusion entre exemples et fichiers. |
| Détail équipement | **À améliorer** (non mesuré) | Non audité sur données réelles. |
| Dialogues photo (association, détail) | **Non audité** | Nécessitent des photos indexées ; à relever en U-04 sur un jeu fictif. |
| **Paramètres** | **Prioritaire pour refonte** | 7 domaines, 656 mots, 4 827 px déplié, abonnement affiché comme liste technique. |
| **Famille (cercle et groupes)** | **Prioritaire pour refonte** | Écran sans entrée, cartes inertes, fusion et groupes cachés, peu d'informations, 1 499 px pour trois personnes. |
| **Recherche — état résultats et mémoire** | **Prioritaire pour refonte** | Seul accès aux souvenirs ; une huitaine de panneaux conditionnels (réponse Qwen, souvenirs, résumé de couverture, regroupement, sélection, pagination, visuel, sémantique) ; vocabulaire technique. |

## 4. Écrans prioritaires : problèmes et simplifications

### Paramètres

| Problème | Simplification proposée |
|---|---|
| Un seul écran mélange identité, cercle, GPS, thème, export, sessions, effacement, aide, appareil et abonnement. | Un menu de rubriques à une colonne (Profil, Mon cercle, Mes données et accès, Cet appareil, Abonnement, Aide) ; chaque rubrique ouvre son écran. |
| Le cercle familial est géré dans une rubrique « Profil » repliée. | Déplacer la gestion des membres vers l'espace Famille ; ne laisser qu'un lien. |
| Le panneau d'abonnement liste 13 capacités et « Droits non appliqués », libellé interne. | Une carte « Votre offre » (Essentielle / Premium, état, ce qui est conservé), détail replié ; vocabulaire produit. Aucun achat avant C-05/C-06. |
| La purge et l'export sont dans un accordéon avec les sessions cloud. | Rubrique « Mes données » : exporter, révoquer les accès, effacer, chacune sur sa carte, zone dangereuse séparée. |

### Famille (cercle et groupes)

| Problème | Simplification proposée |
|---|---|
| Aucune entrée de navigation. | Entrée de premier niveau (voir [U-04](./u04-plan-evolution-prisme-aurore.md)). |
| Cartes sans action, informations pauvres. | Carte cliquable → fiche (photo, âge, groupes, nombre de photos, rappels). |
| Groupes en bas de page, état vide muet. | Groupes en en-tête de section avec jetons de membres ; création depuis la fiche. |
| Bloc « Retrouver les documents » qui duplique Vos données. | Le retirer ; le lien reste dans Vos données. |
| Fusion accessible seulement par « Personnaliser ». | Action dans la fiche, avec confirmation existante. |

### Recherche — résultats et mémoire

| Problème | Simplification proposée |
|---|---|
| Panneaux empilés qui n'apparaissent qu'au gré des résultats. | Un seul bloc de résultats par type, avec onglets ou segments (Documents, Souvenirs). |
| Noms de modèles dans les titres. | Titres fonctionnels : « Réponse rédigée sur l'appareil », « Photos proches de votre description ». Les noms restent dans le détail technique. |
| Chips de personne, groupe, période invisibles avant la requête. | Suggestions initiales : personnes, groupes, périodes. |
| Actions de sélection et de suppression au même niveau que la lecture. | Mode sélection explicite. |

## 5. Mesures d'objectif proposées pour la refonte

Ces cibles servent à vérifier la simplification ; elles ne changent aucun critère de produit.

- Chaque écran de rubrique de Paramètres ≤ 150 mots visibles et ≤ 2 hauteurs d'écran à 390 px.
- Une action principale par écran ; ≤ 12 contrôles visibles hors listes.
- Toute fonction annoncée accessible en ≤ 2 appuis depuis le dock ou l'Accueil (matrice d'accessibilité à produire en U-04).
- Aucun nom de modèle ni de moteur dans un titre ou un statut visible par défaut.
- Aucun débordement horizontal à 320, 390, 820 et 1 366 px ; contrôle clavier, focus et mouvement réduit conservés.

## 6. Écarts non résolus par cet audit

- États avec données (photos indexées, résultats de souvenirs, détail équipement, dialogues photo) à relever sur un jeu fictif.
- Mode sombre, 320 px, 820 px et 1 366 px non relevés dans ce lot.
- Compréhension réelle par des utilisateurs : aucune.
