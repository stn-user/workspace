# Rapport UX-L3 — Nouvelle architecture de Paramètres

**Date : 14 décembre 2026.** Phase 7ter du [plan de développement](../../DEVELOPPEMENT_PLAN.md). Met en œuvre la proposition du
[rapport UX-L2](./ux-l2-parametres-proposition.md). Lot limité à la structure et à la présentation : aucune fonction supprimée, aucun modèle,
aucun mécanisme Premium, aucune reconnaissance faciale ni fournisseur de facturation modifiés.

## 1. Décisions appliquées

| Réf. | Décision | Application |
|---|---|---|
| D-UX-4 | « Mémoire familiale » est le vocabulaire principal. | Rubrique dédiée ; surtitres « MOMENTS DE VIE » des dialogues photo remplacés ; phrase de l'écran Appareil alignée. « Souvenirs » ne sert plus que de sous-fonction. |
| D-UX-5, D-UX-11 | Visite guidée au premier lancement et dans Aide ; une seule entrée. | « Revoir la démo » et « Revoir l'onboarding » fusionnés en **Visite guidée** (`data-replay-demo`). |
| D-UX-6, D-UX-7 | Marquage explicite des fonctions non stabilisées. | Pastille **Expérimental** : réponses rédigées, échéances proposées ; **Bêta** : recherche visuelle, identification des membres. |
| D-UX-8 | Réglages d'alertes dans Rappels. | Ligne « Rappels et notifications » : ouvre Rappels puis son dialogue existant. |
| D-UX-9 révisé | Ne pas retirer l'identification ; parler du bénéfice, pas de la technique. | Rubrique **Identification des membres de la famille** ; plus aucun terme interne hors Diagnostic avancé. |
| D-UX-10 | Diagnostic avancé visible, replié, local. | `<details id="settings-diagnostic">` en bas d'Aide, replié, sans export ni envoi. |

## 2. Écrans modifiés

| Écran | Changement |
|---|---|
| **Paramètres (racine)** | Menu de rubriques en quatre groupes ; apparence en contrôle direct ; plus aucun accordéon de contenu. |
| Profil et famille | Nom, adresse facultative, résumé du cercle avec **Ouvrir Famille** ; liste des membres repliée (« Voir les membres »). |
| Mémoire familiale (nouveau) | Liens Personnes et groupes / Recherche ; **localisation des photos** déplacée ici (enregistrement par son propre bouton). |
| Assistant et IA locale | Ex-« Cet appareil » : réponses rédigées (**Expérimental**) et recherche visuelle (**Bêta**), « Toujours accessible » replié, accès Assistant et Recherche. |
| Identification des membres de la famille (nouveau) | Bénéfices, état honnête, garanties de confidentialité, accès Famille et Recherche. |
| Abonnement | Carte « Votre offre » ; liste des 13 fonctions repliée (« Voir toutes les fonctions ») ; libellé produit. |
| Données et confidentialité | Ex-« Gestion des données et des accès » ; ligne d'accès à Vos données ; zone d'effacement séparée. |
| Expérimental (nouveau) | Quatre fonctions, leur pastille, leur état en une phrase, un lien d'accès. |
| Diagnostic avancé (nouveau) | Détails techniques locaux (build, moteur, état, qualification, capacités et causes, droits Premium). |
| Assistant | Pastille Expérimental à côté de l'état ; badge sans nom de moteur ; aide réécrite. |
| Recherche | Panneau « Réponse rédigée sur votre appareil » (**Expérimental**) ; « Recherche visuelle » (**Bêta**) sans nom de modèle. |
| Dialogues Associer / Détail de la photo | Surtitre « MÉMOIRE FAMILIALE ». |

Captures (390 × 844, Chromium, profil vierge) dans [captures-ux-l3/](./captures-ux-l3) :
[racine](./captures-ux-l3/01-racine.png) · [profil](./captures-ux-l3/02-profile.png) · [mémoire](./captures-ux-l3/03-memory.png) ·
[assistant](./captures-ux-l3/04-assistant.png) · [identification](./captures-ux-l3/05-identification.png) ·
[abonnement](./captures-ux-l3/06-subscription.png) · [données](./captures-ux-l3/07-data.png) ·
[expérimental](./captures-ux-l3/08-experimental.png) · [diagnostic ouvert](./captures-ux-l3/09-diagnostic-ouvert.png) ·
[Assistant](./captures-ux-l3/10-assistant-pastille.png).

## 3. Mesures avant et après

Méthode d'[U-02](./u02-audit-ecrans.md) (texte visible de `#view-plus`, profil vierge). Mesures brutes : [mesures.json](./captures-ux-l3/mesures.json).

| Écran | Mots | Hauteur 390 px | Hauteur 1 366 px |
|---|---:|---:|---:|
| **Avant : tout déplié** | **656** | **4 593 px** | 3 681 px |
| Racine | **80** | **1 040 px** | 1 035 px |
| Profil et famille | 52 | 827 px | 818 px |
| Mémoire familiale | 103 | 859 px | 705 px |
| Assistant et IA locale | 127 | 831 px | 655 px |
| Identification | 130 | 828 px | 698 px |
| Abonnement | 93 | 750 px | 628 px |
| Données et confidentialité | 166 | 1 090 px | 834 px |
| Expérimental | 81 | 837 px | 709 px |
| Diagnostic avancé ouvert (racine incluse) | 174 | 1 683 px | 1 564 px |

Aucun débordement horizontal. La lecture la plus longue passe de 656 mots / 4 593 px à **166 mots / 1 090 px** (−75 % et −76 %).

**Écarts par rapport aux budgets d'UX-L2 :** la racine dépasse un écran à 390 px (1 040 px ≈ 1,2 écran pour une cible ≤ 1 écran) et 80 mots pour 60 visés ; Données et
confidentialité compte 166 mots pour 150 visés. Les autres rubriques respectent ≤ 150 mots et ≤ 2 écrans.

## 4. Liste des chaînes modifiées

### Paramètres et navigation

| Avant | Après |
|---|---|
| Profil et famille — « Identité, cercle familial et photos » | Profil et famille — « Identité et cercle familial » |
| Gestion des données et des accès | Données et confidentialité |
| Emporter mes données | Exporter mes données |
| Mes sessions et autorisations | Sessions et accès |
| Cet appareil › Fonctions disponibles sur cet appareil | Assistant et IA locale |
| Offres et abonnement › Abonnement et fonctionnalités | Abonnement |
| Revoir la démo ; Revoir l'onboarding | Visite guidée |
| Droits non appliqués | Toutes les fonctions incluses |
| « Les droits Premium ne sont pas encore appliqués dans cette version : toutes les fonctions restent disponibles. Aucun achat n'est proposé. » | « Dans cette version, toutes les fonctions sont disponibles. L'offre Premium n'est pas encore ouverte : aucun achat n'est proposé. » |
| Pied de page « Votre profil et vos préférences restent sur cet appareil » | Même phrase, en tête de Données et confidentialité |
| Surtitre « MOMENTS DE VIE » (×2) | « MÉMOIRE FAMILIALE » |
| Questions sur vos souvenirs dans l'Assistant (sans modèle) | Questions sur la Mémoire familiale dans l'Assistant (sans modèle) |

### Moteur de réponses (Qwen, Ollama)

| Avant | Après |
|---|---|
| Qwen3 local · vérification… / prêt | Réponses rédigées · vérification… / prêtes |
| Qwen3 introuvable · règles locales ; Ollama non démarré · règles locales | Réponses rédigées non disponibles · règles locales |
| Qwen3 : non disponible sur mobile | Réponses rédigées : non disponibles sur mobile |
| Qwen3 mobile · prêt / prêt (limité) / vérification en cours / indisponible… / vérification requise | Réponses rédigées · prêtes / prêtes (mode limité) / vérification en cours / indisponibles sur cet appareil / vérification requise |
| Qwen3 mobile · téléchargement n % ; vérification du modèle ; en attente du Wi-Fi ; modèle à télécharger ; modèle indisponible | Réponses rédigées · téléchargement du modèle n % ; vérification du modèle ; en attente du Wi-Fi ; modèle à télécharger ; modèle indisponible |
| Réponse Qwen locale (titre) ; Annuler la génération Qwen (×2) | Réponse rédigée sur votre appareil + pastille Expérimental ; Annuler la rédaction |
| Génération Qwen annulée ; Recherche Qwen annulée | Rédaction annulée |
| RÉPONSE QWEN3 LOCALE · CITATIONS CONTRÔLÉES (et trois variantes d'abstention, précision, conflit) | RÉPONSE RÉDIGÉE SUR VOTRE APPAREIL · CITATIONS CONTRÔLÉES (et variantes) |
| Réponse Qwen3 locale · citations contrôlées… ; Réponse Qwen3 locale affichée… | Réponse rédigée sur votre appareil… |
| Qwen3 local n'a pas été sollicité : … (×5) | La réponse rédigée n'a pas été demandée : … |
| Qwen3 local prépare une réponse / la réponse… | La réponse rédigée se prépare… |
| Qwen3 local n'a pas répondu : *message brut* | La réponse rédigée n'a pas pu être préparée : *message sans nom de moteur ni de modèle* |
| la réponse Qwen périmée n'a pas été affichée | la réponse rédigée périmée n'a pas été affichée |
| Qwen3 local, citations contrôlées | Réponse rédigée, citations contrôlées |
| Citation de Qwen ; Passage fourni à Qwen | Citation du modèle ; Passage transmis au modèle local |
| Aide de l'Assistant : « répond avec Qwen3 sur ce PC dès qu'Ollama est démarré… » | « Les réponses rédigées se préparent sur votre appareil lorsqu'il le permet ; elles sont expérimentales… » |
| Réponses rédigées par un modèle local (liste appareil) | Réponses rédigées sur l'appareil |
| Le moteur Qwen3 mobile est indisponible. | Les réponses rédigées sont indisponibles sur cet appareil. |

Le texte des erreurs est désormais produit par `describeLocalQwenFailure()` ([assistant-local-qwen.js](../../assistant-local-qwen.js)) : les messages qui citent Ollama, Qwen, llama ou GGUF deviennent
« Le moteur de réponses rédigées est indisponible. » ; le détail reste dans les journaux de la console et dans Diagnostic avancé.

### Recherche visuelle et sources

| Avant | Après |
|---|---|
| Recherche visuelle locale (SigLIP 2) | Recherche visuelle + pastille Bêta |
| Charger / télécharger SigLIP 2 (environ 532 Mo) | Télécharger le modèle (environ 532 Mo) |
| Supprimer les poids SigLIP 2 ; Supprimer les poids (confirmation) | Supprimer le modèle téléchargé ; Supprimer le modèle (« Supprimer le modèle de recherche visuelle ? ») |
| Qualification locale de SigLIP 2 ; Chargement local de SigLIP 2 ; Téléchargement local du checkpoint SigLIP 2 ; poids/SigLIP incomplets, absents, délai | Formulations « modèle de recherche visuelle » équivalentes |
| Google Drive : « demander l'accès drive.file » | « donner un accès limité aux fichiers que vous sélectionnez » |
| Enrichissement par associations faciales (ligne technique) | **Identification des membres de la famille**, rubrique dédiée sans « coffre », « gabarit » ni nom de modèle |

### Nouvelles chaînes

Menu de rubriques et leurs sous-titres ; « Voir les membres », « Ouvrir Famille » ; pastilles **Expérimental** et **Bêta** ; textes de l'identification (bénéfices, garanties, état :
« Pas encore disponible dans cette version : aucune photo n'est analysée. ») ; textes de l'écran Expérimental ; en-tête et libellés de Diagnostic avancé.

## 5. Identification des membres de la famille : présentation utilisateur

- **Bénéfices affichés :** rechercher une personne dans la Mémoire familiale, rapprocher les photos liées à un proche, organiser les souvenirs par personne.
- **Garanties rappelées :** traitement uniquement sur l'appareil, aucune photo envoyée, **portrait distinct de la référence d'identification** autorisée séparément, accord avant chaque analyse,
  autorisation de chaque personne, rapprochements consultables, corrigeables et supprimables.
- **État affiché sans détour technique :** disponible, temporairement indisponible sur l'appareil, non disponible, ou « pas encore disponible dans cette version » (cas du build standard,
  où aucune photo n'est analysée). Le texte ne présente jamais la fonction comme opérationnelle lorsqu'elle ne l'est pas.
- **Vocabulaire interne confiné :** les causes (clé, stockage des références, plateforme) n'apparaissent que dans Diagnostic avancé.
- **Aucune nouvelle capacité :** pas de détection, de référence, de consentement ni de permission ajoutés ; aucun module `face-*.js` modifié.
- À intégrer ensuite dans la visite guidée, la démonstration et les parcours Famille (voir §8).

## 6. Tests

| Test | Résultat |
|---|---|
| Unitaires du projet (`node --test tests/*.test.js *.test.js`) | **785 réussis, 0 échec** (dont un test ajouté sur `describeLocalQwenFailure`) |
| Playwright : `settings-structure.spec.js` (nouveau, 10 tests : racine courte et sans jargon, chaque rubrique à un appui avec focus et retour, alias de routes, accès aux alertes, identification, pastilles, Diagnostic local, Abonnement, GPS, Données) | 10 réussis |
| Playwright : `application`, `device-degraded`, `assistant-phase7` | 36 réussis |
| Playwright Premium (`npm run test:premium`) | 4 réussis |
| Playwright : `family`, `family-portrait`, `moments-life`, `assistant-memory`, `family-memory-groups-storage`, `visual-search`, `face-profile-state`, `face-revocation` | 16 réussis |
| `npm run build` | Réussi |

**Tests adaptés** (identifiants et sélecteurs conservés autant que possible) : navigation vers une rubrique par `data-settings-open` ou `?section=` au lieu de l'ouverture d'un accordéon
(`#settings-data`, `#settings-device`, `#settings-subscription`) ; focus sur `#plus-title` ; remplacement des libellés Qwen, Ollama et « Droits non appliqués » ; le
test de l'onboarding vérifie qu'une seule entrée « Visite guidée » subsiste ; la ligne technique `faces` est contrôlée dans la rubrique Identification.

Un défaut de séquence a été corrigé en cours de lot : le rendu tardif de l'initialisation écrasait la rubrique demandée par l'adresse (`renderPlusView()` sans paramètres).

## 7. Limites restantes

- **Non exécuté :** suites Playwright des builds dédiés (face-e5, SigLIP pilote et POC, semantic-test, vision, PDF/OCR), appareil Android réel, lecteur d'écran, 320 px, 820 px, mode sombre
  pour les nouveaux écrans. L'état « disponible » de l'identification (build `face-test`) n'est couvert que par les tests unitaires de la capacité.
- La racine mesure 1 040 px (≈ 1,2 écran) et Données et confidentialité 166 mots : légèrement au-dessus des budgets d'UX-L2.
- La **gestion du modèle de recherche visuelle** (télécharger, supprimer) reste dans le panneau de Recherche ; Paramètres n'affiche que l'état et un accès.
- Le **cercle familial** existe encore en deux endroits (liste repliée de Profil et famille ; vue Famille) : suppression prévue après UX-L5.
- L'expression « règles locales » reste dans plusieurs messages (badge d'indisponibilité, « Réponse issue des règles locales ») : reformulation non validée.
- Disposition maître-détail du web (≥ 1 024 px) non implémentée : une colonne, comme sur mobile.
- Les erreurs techniques complètes restent dans les journaux de la console du navigateur.
- Le prototype Prisme Aurore et [MAQUETTE_UI_MOBILE.md](../MAQUETTE_UI_MOBILE.md) montrent encore l'ancien Paramètres et l'ancien dock ; les exports générés n'ont pas été touchés
  (`node scripts/export-aurore-kit.js --check` échouait déjà sur `aurore-icones.svg`).
- Les builds de test (`face-test`, panneaux POC) conservent leurs textes techniques propres.

## 8. Impacts sur les lots suivants

| Lot | Impact |
|---|---|
| UX-L4 — Recherche et Mémoire familiale | Reprendre le vocabulaire (« souvenirs » en sous-fonction), les pastilles d'état, l'état « selon l'appareil » ; déplacer la gestion du modèle visuel si souhaité ; afficher les portraits dans les jetons de personne. |
| UX-L5 — Famille et Vos données | Retirer le cercle dupliqué de Paramètres ; fiche membre ; point d'entrée « Identification » depuis la fiche (statut sans jargon) ; Vos données doit tenir hors dock. |
| UX-L6 — Visite guidée | La visite est désormais l'unique entrée d'Aide ; elle doit présenter l'identification (bénéfice, garanties, séparation portrait / référence) et la mention Expérimental / Bêta. |
| UX-L7 — Offres et Abonnement | La rubrique Abonnement (`#settings-subscription`, `#subscription-state`) est l'ancre ; la carte « Votre offre » accueillera Restaurer, Gérer, Voir les offres ; `openSubscriptionPanel()` ouvre déjà `?section=subscription`. |
| UX-L8 — Prototype et documentation | Ajouter au prototype la racine de rubriques, les écrans Identification et Expérimental, les pastilles et le dock à Famille ; régénérer les exports du kit. |
| Phase 7bis | Retirer la pastille Expérimental des réponses rédigées seulement après qualification d'un modèle et d'une stratégie de déploiement (D-UX-7). |
| Phase 8 | Les nouveaux sélecteurs (`data-settings-open`, `?section=`) remplacent l'ouverture d'accordéons dans la campagne de bout en bout. |
