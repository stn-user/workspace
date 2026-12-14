# Rapport UX-L2 — Proposition de refonte de l'écran Paramètres

**État : proposition du 14 décembre 2026. Aucune modification de code ni d'interface.** Phase 7ter du
[plan de développement](../../DEVELOPPEMENT_PLAN.md). Ce rapport prolonge [U-02](./u02-audit-ecrans.md) et [U-04](./u04-plan-evolution-prisme-aurore.md)
et s'appuie sur [UX-L1](./ux-l1-rapport.md).

## 0. Décisions prises en compte

| Réf. | Décision du 14 décembre 2026 | Conséquence dans ce rapport |
|---|---|---|
| D-UX-4 | Le vocabulaire principal est **« Mémoire familiale »**. | Remplace ma recommandation initiale (« Souvenirs ») : les libellés « Moments de vie » et « souvenirs » sont renommés (§3, §6). |
| D-UX-5 | La visite guidée est **proposée au premier lancement** et reste accessible depuis **Aide**. | Une seule entrée « Visite guidée » dans Aide ; le détail de la visite relève du lot démo (U-03). |
| D-UX-6 | Les fonctionnalités expérimentales **restent explicitement identifiées**. | Rubrique « Expérimental » et pastille uniforme (§4, §6). |

Contraintes conservées : aucune fonctionnalité supprimée ; traitement local ; données consultables, exportables et supprimables après expiration d'un
abonnement ; aucune fonction `not-announced` (suggestions de personnes) présentée ; aucun changement de permission, d'authentification ou de synchronisation.

## 1. Mesure de l'existant

Chromium, profil vierge, panneaux dépliés un à un, texte visible de `#view-plus` (méthode d'[U-02](./u02-audit-ecrans.md)).

| Configuration | Mots | Hauteur 390 px | Hauteur 1 366 px |
|---|---:|---:|---:|
| Tout replié | 59 | 729 px | 737 px |
| + Profil et famille | 155 | 1 683 px | 1 569 px |
| + Gestion des données et des accès | 201 | 1 532 px | 1 299 px |
| + Fonctions disponibles sur cet appareil | 218 | 1 568 px | 1 320 px |
| + Abonnement et fonctionnalités | 259 | 1 996 px | 1 704 px |
| **Tout déplié** | **656** | **4 593 px** (≈ 5,4 écrans) | 3 681 px |

Apport propre de chaque panneau : Profil et famille ≈ 96 mots, Données ≈ 142, Appareil ≈ 159, Abonnement ≈ 200. Aucun débordement horizontal. Les 4 827 px d'U-02
incluaient trois membres dans le cercle ; ici le cercle est vide. Les nombres de contrôles ne sont pas fiables sur des panneaux repliés et ne sont pas retenus.

## 2. Inventaire

### 2.1 Contenu actuel de Paramètres

Les fréquences sont **supposées** (aucune télémétrie n'existe : `telemetryEnabled` est faux par conception). Criticité : **C** critique (irréversible, sécurité,
droits), **É** élevée (confiance, conformité), **M** moyenne, **F** faible.

| # | Section actuelle | Action ou contenu | Fréquence | Crit. | Remarque |
|---|---|---|---|:-:|---|
| 1 | Profil et famille (accordéon) | Nom d'affichage, Enregistrer le profil | Rare | F | Identité locale. |
| 2 | | Adresse, code postal, ville (replié) | Très rare | F | Utilisé par Foyer seulement. |
| 3 | | Mon cercle : liste, appui pour modifier, Ajouter un membre | Moyenne | M | **Doublon** de Famille. |
| 4 | | Localisation des photos (GPS) | Très rare | **É** | Désactiver efface les coordonnées enregistrées ; enregistrement requis. Relève de la mémoire familiale. |
| 5 | Apparence | Clair, Sombre, Système | Rare | F | Doublon avec le bouton clair/sombre de l'en-tête. |
| 6 | Gestion des données et des accès | Exporter mes données (JSON) | Rare | **É** | Portabilité. |
| 7 | | Exporter le rapport (PDF) | Rare | M | |
| 8 | | Sessions : Google Drive (statut, Révoquer l'accès) | Rare | **É** | Sécurité des accès ; le statut cite `drive.file`. |
| 9 | | Sessions : OneDrive (déconnexion locale, lien Microsoft) | Rare | **É** | La déconnexion locale ne révoque rien : à bien expliquer. |
| 10 | | Effacer sur cet appareil : Supprimer toutes mes données | Très rare | **C** | Destructif ; confirmation dédiée existante. |
| 11 | Aide | Revoir la démo | Rare | F | |
| 12 | | Revoir l'onboarding | Rare | F | **Doublon** fonctionnel avec 11. |
| 13 | Cet appareil | Fonctions disponibles : synthèse, 3 lignes de capacités, liste « toujours accessible » | Rare | M | Diagnostic de compatibilité IA ; décrit aussi la fonction faciale non annoncée. |
| 14 | Offres et abonnement | État, résumé, détails de période, 13 capacités en 7 groupes, éléments conservés, suspension, note d'offre | Rare (aujourd'hui), **moyenne puis É** avec C-05/C-06 | **É** | Liste longue ; libellé « Droits non appliqués ». |
| 15 | Pied de page | « Votre profil et vos préférences restent sur cet appareil. » | — | F | Garder, déplacer en tête de « Données et confidentialité ». |

### 2.2 Réglages situés hors de Paramètres

| Réglage | Lieu actuel | Fréquence | Crit. | Décision proposée |
|---|---|---|:-:|---|
| Réglages des alertes : notifications, catégories, maximum par jour, plages silencieuses | Dialogue de Rappels | Moyenne | M | **Garder dans Rappels** ; ajouter une ligne d'accès depuis Paramètres. |
| Envoyer mes rappels (agenda `.ics`, résumé) | Rappels | Rare | M | Rester dans Rappels. |
| Options de réponse et limites (Assistant), vérification de l'IA locale | Assistant | Rare | M | Garder dans l'Assistant ; résumé et lien depuis Paramètres › Assistant. |
| Recherche visuelle : télécharger (≈ 532 Mo), supprimer le modèle | Panneau de Recherche | Rare | **É** | Centraliser l'**activation** et la gestion du modèle dans Paramètres › Assistant et enrichissements ; la recherche garde son usage. |
| Consentement et dictée vocale | Dialogue de Recherche | Moyenne | **É** | Rester sur l'action (consentement au moment de l'usage). |
| Connexion aux sources (Drive, OneDrive, Dropbox) | Importer | Moyenne | **É** | Rester dans Importer ; la révocation reste aussi dans Paramètres. |
| Consentement d'indexation des visages | Dialogue, builds de test | — | **C** | Hors périmètre standard ; non touché. |
| Couverture, sources et limites | Vos données | Rare | M | Hors lot. |

## 3. Jargon et termes techniques

Critère : un terme technique n'est conservé que s'il aide l'utilisateur à agir ou à vérifier un fait. Sinon il est reformulé, ou déplacé vers **Diagnostic avancé**.

| Terme ou chaîne | Où | Décision | Proposition |
|---|---|---|---|
| « Ollama non démarré · règles locales » | Badge de l'Assistant | **Reformuler** ; détail déplacé | « Réponses rédigées : non disponibles — les réponses sourcées restent actives ». Le nom Ollama passe en Diagnostic avancé. |
| « Ollama local est inaccessible… OLLAMA_ORIGINS » | Erreur du moteur | **Déplacer** | Message utilisateur court ; consigne technique dans Diagnostic avancé. |
| « L'Assistant répond avec Qwen3 sur ce PC dès qu'Ollama est démarré » | Aide de l'Assistant | **Reformuler** | Texte aligné sur le local : « Les réponses rédigées se préparent sur votre appareil lorsqu'il le permet. » |
| « Réponse Qwen locale », « Annuler la génération Qwen » | Recherche, Assistant | **Reformuler** | « Réponse rédigée sur votre appareil », « Annuler la rédaction ». |
| « Qwen3 mobile · prêt (limité) » etc. | Badge Assistant | **Reformuler** | « Réponses rédigées · prêtes (mode limité) ». Modèle et quantification en Diagnostic. |
| « Passage fourni à Qwen · non cité dans sa réponse » | Détail de réponse | **Reformuler** | « Passage transmis au modèle local · non cité ». |
| « Recherche visuelle locale (SigLIP 2) », « Charger / télécharger SigLIP 2 (environ 532 Mo) », « Supprimer les poids SigLIP 2 » | Panneau de Recherche | **Reformuler ; conserver la taille** | « Recherche visuelle », « Télécharger le modèle (≈ 532 Mo) », « Supprimer le modèle téléchargé ». Nom du modèle en Diagnostic. |
| « Pistes sémantiques à vérifier » | Recherche (builds de test) | **Conserver** (expérimental) | Pastille « Expérimental ». |
| « POC de recherche visuelle locale », « APERÇU NON OPÉRATIONNEL » | DOM de production | **Déplacer** | Retirer des builds standard. |
| `drive.file` dans « demander l'accès drive.file » | Sessions Google Drive | **Reformuler** | « accès limité aux fichiers que vous choisissez ». |
| « coffre », « gabarit biométrique », « associations faciales » | Appareil, consentements | **Masquer en standard** ; conserver en build de test | La ligne « Enrichissement par associations faciales » ne doit plus apparaître dans le build standard (capacité non annoncée). |
| « Droits non appliqués » | Abonnement | **Reformuler / retirer** | Texte produit (« Offre Essentielle · toutes les fonctions de cette version sont incluses ») tant que l'application des droits est désactivée ; libellé interne en Diagnostic. |
| « Réponses rédigées par un modèle local » | Appareil | **Renommer** | « Réponses rédigées sur l'appareil » (libellé déjà utilisé par le catalogue Premium). |
| « règles locales » | Assistant, Appareil | **Reformuler (à valider)** | « réponses sourcées sans rédaction ». |
| « Moments de vie » (surtitres de dialogues) | Associer une photo, Détail de la photo | **Renommer** | « Mémoire familiale » (D-UX-4). |
| « Souvenirs dans le temps », « Recherche de souvenirs » | Catalogue, Famille | **Aligner** | Garder « souvenirs » comme sous-fonction : « Mémoire familiale › Frise et recherche ». |
| « onboarding » | Aide | **Renommer** | « Visite guidée » (D-UX-5). |
| « Échéances proposées — expérimental » | Rappels | **Conserver** le marquage | Pastille « Expérimental » uniforme et ligne dans la rubrique dédiée. |
| « JSON », « PDF » | Export | **Conserver** | Formats utiles : « Exporter mes données (fichier JSON) ». |
| « Cet appareil », « Fonctions disponibles sur cet appareil » | Appareil | **Conserver** | Titre clair. |
| « Indexation », « index » | Divers | **Conserver (hors lot)** | Cohérence à traiter en UX Vos données. |

Toute chaîne technique déplacée en **Diagnostic avancé** reste affichée **localement** : aucune collecte ni export nouveau n'est introduit sans décision.

## 4. Structure cible proposée

### 4.1 Principe

Paramètres devient un **menu de rubriques** à une colonne. Chaque rubrique ouvre son propre écran. Aucun accordéon ne contient plus d'un domaine. La page racine ne porte
qu'un titre, des lignes et le choix d'apparence. L'identifiant `plus` (route) est conservé ; `profil` reste un alias.

```text
Paramètres
├─ MON ESPACE
│  ├─ Profil et famille ........ nom, adresse facultative, lien vers Famille
│  ├─ Mémoire familiale ........ localisation des photos, personnes et groupes (liens)
│  └─ Apparence ................ Clair · Sombre · Système  (contrôle direct, sans sous-écran)
├─ FONCTIONS
│  ├─ Assistant et IA locale ... réponses rédigées, recherche visuelle, vérification, limites
│  ├─ Rappels et notifications . ligne d'accès au réglage existant de Rappels
│  └─ Abonnement ............... carte « Votre offre », restauration, gestion boutique
├─ CONFIANCE
│  └─ Données et confidentialité exporter, sessions et accès, effacer
└─ AIDE
   ├─ Aide et visite guidée .... visite guidée, repères de confidentialité
   ├─ Expérimental ............. fonctions marquées « Expérimental » et leur état
   └─ Diagnostic avancé ........ détail technique local (repliable, en bas)
```

Huit lignes plus l'apparence. « Expérimental » n'apparaît que si le build expose au moins une fonction expérimentale ; « Diagnostic avancé » reste en dernier, sans icône d'alerte.

### 4.2 Contenu de chaque rubrique

| Rubrique | Contenu | Provenance actuelle |
|---|---|---|
| **Profil et famille** | Nom d'affichage ; adresse facultative (repliée) ; résumé du cercle (« 3 membres ») avec bouton **Ouvrir Famille** ; **Enregistrer** | Lignes 1 à 3 |
| **Mémoire familiale** | Localisation des photos (interrupteur + explication courte, effet à l'enregistrement) ; liens **Personnes et groupes**, **Mémoire familiale dans Recherche** ; portrait : rappel « un portrait n'est pas une reconnaissance faciale » | Ligne 4 |
| **Apparence** | Contrôle trois états sur la page racine | Ligne 5 |
| **Assistant et IA locale** | État des réponses rédigées (disponible, limité, indisponible, vérification) avec la raison en une phrase ; bouton **Vérifier l'IA locale** si pertinent ; **Recherche visuelle** (état, télécharger, supprimer le modèle) ; « Tout reste sur l'appareil » ; lien vers les limites de l'Assistant | Ligne 13 (réponses rédigées, visuelle) ; panneaux de Recherche et de l'Assistant |
| **Rappels et notifications** | Une ligne vers « Réglages des alertes » (le dialogue reste dans Rappels) | Dialogue de Rappels |
| **Abonnement** | Carte **Votre offre** (Essentielle ou Premium, état, fin de période) ; **Restaurer mes achats** et **Gérer l'abonnement** (C-06) ; « Ce que vous gardez toujours » ; **Voir toutes les fonctions** (liste groupée par rubrique, repliée) | Ligne 14 |
| **Données et confidentialité** | Phrase de confiance (« Vos données restent sur cet appareil ») ; **Exporter** (JSON, PDF) ; **Sessions et accès** (Drive, OneDrive, lien Microsoft) ; lien **Vos données** (inventaire) ; zone dangereuse séparée : **Supprimer toutes mes données** | Lignes 6 à 10, 15 |
| **Aide et visite guidée** | **Visite guidée** (remplace démo + onboarding) ; repères de confidentialité | Lignes 11, 12 |
| **Expérimental** | Liste des fonctions expérimentales présentes (ex. Échéances proposées) : état, ce qui est expérimental, lien vers la fonction | Rappels, Recherche (builds de test) |
| **Diagnostic avancé** | Détails techniques locaux : modèle et quantification, état de qualification, moteur (Ollama sur PC), vérification du coffre en build de test, rôle des droits Premium (libellé interne) | Lignes 13, 14 ; chaînes de §3 |

### 4.3 Pastilles d'état uniformes

À employer dans toute l'application (Paramètres, Assistant, Recherche, abonnement) : **Disponible** · **Selon l'appareil** · **Premium requis** · **Expérimental** · **Indisponible**.
Une fonction peut cumuler deux pastilles (ex. « Premium » et « Selon l'appareil »). « Expérimental » est une qualité de la fonction, jamais d'un réglage.

**Critère proposé d'« expérimental » :** fonction annoncée à l'utilisateur dont la qualité ou la qualification n'est pas validée (Phase 7bis, extraction d'échéances, recherche sémantique). Une fonction
expérimentale n'est jamais activée par défaut sans information et reste désactivable.

## 5. Éléments à déplacer et à renommer

### 5.1 À déplacer

| Élément | De | Vers |
|---|---|---|
| Cercle familial (liste, ajout) | Profil et famille | Famille ; lien depuis Profil et famille |
| Localisation des photos (GPS) | Profil et famille › Photos | Mémoire familiale |
| Statut et révocation Google Drive, OneDrive | Gestion des données et des accès | Données et confidentialité › Sessions et accès |
| Export JSON et PDF | Gestion des données et des accès | Données et confidentialité › Exporter |
| Effacer sur cet appareil | Gestion des données et des accès | Données et confidentialité, zone dangereuse en bas |
| Fonctions dépendant de l'appareil (réponses rédigées, recherche visuelle) | Cet appareil | Assistant et IA locale |
| Liste « Toujours accessible » (appareil) | Cet appareil | Assistant et IA locale (repliée) |
| Liste complète des 13 capacités | Abonnement et fonctionnalités | Abonnement › Voir toutes les fonctions (groupée par rubrique) |
| Gestion du modèle de recherche visuelle (télécharger, supprimer) | Panneau de Recherche | Assistant et IA locale (le panneau de Recherche garde l'état et l'usage) |
| Détails de modèle, moteur, qualification, libellés internes | Appareil, Assistant, Recherche | Diagnostic avancé |
| Note « Votre profil et vos préférences restent sur cet appareil » | Pied de page | Tête de Données et confidentialité |
| Démo et onboarding | Aide (deux lignes) | Aide et visite guidée (une ligne) |
| Panneaux POC et aperçus non opérationnels | DOM des builds standard | Builds de test uniquement |

### 5.2 À renommer

| Actuel | Proposé |
|---|---|
| Profil et famille | **Profil et famille** (conservé) |
| Gestion des données et des accès | **Données et confidentialité** |
| Cet appareil › Fonctions disponibles sur cet appareil | **Assistant et IA locale** |
| Offres et abonnement › Abonnement et fonctionnalités | **Abonnement** |
| Aide › Revoir la démo / Revoir l'onboarding | **Visite guidée** |
| Réponses rédigées par un modèle local | **Réponses rédigées sur l'appareil** |
| Réponse Qwen locale ; Annuler la génération Qwen | **Réponse rédigée sur votre appareil** ; **Annuler la rédaction** |
| Recherche visuelle locale (SigLIP 2) | **Recherche visuelle** |
| Supprimer les poids SigLIP 2 | **Supprimer le modèle téléchargé** |
| Droits non appliqués | Libellé produit selon l'offre (voir §3) |
| Moments de vie (surtitres de dialogues) | **Mémoire familiale** |
| Échéances proposées — expérimental | **Échéances proposées** + pastille **Expérimental** |
| Mes sessions et autorisations | **Sessions et accès** |
| Emporter mes données | **Exporter mes données** |

## 6. Impact Premium

### 6.1 Principes

1. **Une seule porte d'entrée de l'offre** : la rubrique Abonnement. Les autres rubriques n'affichent que la pastille « Premium requis » ou « Premium » de leur fonction.
2. **La liste des 13 capacités quitte l'écran principal** : elle devient une liste repliée « Voir toutes les fonctions », groupée selon les rubriques de Paramètres et du catalogue ([premium-products.js](../../premium-products.js)).
3. **L'état de droit gouverne une carte, pas une page.** Les six états (`free`, `active`, `grace`, `expired`, `pending`, `error`) correspondent à six variantes de la carte « Votre offre », avec une phrase et une action au plus.
4. **Les données ne sont jamais derrière une barrière** : « Ce que vous gardez toujours » reste visible dans Abonnement et rappelé dans Données et confidentialité.
5. **Les avantages dépendant de l'appareil** (réponses rédigées, recherche visuelle) restent des « avantages complémentaires » : ils apparaissent dans Assistant et IA locale avec la pastille « Selon l'appareil », jamais comme condition du Premium.

### 6.2 Intégration des futurs lots

| Lot | Placement | Surcharge évitée par |
|---|---|---|
| C-05 Offres et achat | Écran dédié (`#/offres`) ouvert par un bouton de la carte « Votre offre ». Il ne vit pas dans Paramètres. | Carte unique, aucun tableau de prix dans la liste. |
| C-06 Abonnement, restauration, expiration | Rubrique Abonnement : état, fin de période, **Restaurer**, **Gérer l'abonnement**, message d'expiration. | Détails de période repliés ; une action principale. |
| D-02 « Premium requis » | Feuille contextuelle sur la fonction concernée, avec bouton « Voir mon offre » qui ouvre Abonnement (remplace l'appel actuel à `openSubscriptionPanel()`). | Aucun texte de vente dans Paramètres. |
| D-03 États dégradés | Message de la fonction dans Assistant et IA locale, détail en Diagnostic. | Raison en une phrase. |

### 6.3 Budget de contenu visé

| Écran | Mots visibles hors repli | Hauteur à 390 px |
|---|---:|---|
| Racine Paramètres | ≤ 60 | ≤ 1 écran |
| Rubrique (hors Abonnement) | ≤ 150 | ≤ 2 écrans |
| Abonnement, état fermé | ≤ 120 | ≤ 1,5 écran |
| Abonnement, liste dépliée | ≤ 300 | libre (repliée par défaut) |

### 6.4 Risques

- Avant l'application des droits, tout est disponible : le texte doit refléter l'état réel sans promettre un achat qui n'existe pas (C-03B bloqué).
- `focus()` sur `#subscription-state` et la fonction `openSubscriptionPanel()` sont utilisés par la Recherche ; l'ancre doit survivre à la refonte.
- L'état `error` (boutique indisponible) ne doit jamais masquer les données.

## 7. Maquette fonctionnelle de navigation

### 7.1 Racine (mobile, 390 px)

```text
┌──────────────────────────────┐
│ ‹ Retour        Paramètres   │
│ APPLICATION                  │
│                              │
│ MON ESPACE                   │
│ ▸ Profil et famille          │
│     Nora · 3 membres      ›  │
│ ▸ Mémoire familiale       ›  │
│ Apparence  [Clair|Sombre|Sys]│
│                              │
│ FONCTIONS                    │
│ ▸ Assistant et IA locale  ›  │
│     Réponses rédigées : Selon l'appareil
│ ▸ Rappels et notifications › │
│ ▸ Abonnement              ›  │
│     Essentielle              │
│                              │
│ CONFIANCE                    │
│ ▸ Données et confidentialité ›│
│                              │
│ AIDE                         │
│ ▸ Aide et visite guidée   ›  │
│ ▸ Expérimental  [1]       ›  │
│ ▸ Diagnostic avancé       ›  │
└──────────────────────────────┘
```

### 7.2 Exemples d'écrans de rubrique

```text
Assistant et IA locale
─ Réponses rédigées sur l'appareil   [Selon l'appareil] [Expérimental*]
  « Disponible » / « Limité » / « Indisponible : le moteur local n'est pas démarré »
  [Vérifier l'IA locale]            (si pertinent)
─ Recherche visuelle                  [Selon l'appareil] [Premium*]
  « Le modèle (≈ 532 Mo) n'est pas téléchargé. »  [Télécharger]  [Supprimer]
─ Toujours disponible (replié)
  Recherche par personne, groupe, événement, lieu et période · Annotations · Réponses sourcées
─ Tout reste sur votre appareil.   [Limites de l'Assistant ›]
(* selon décision D-UX-7 et statut de l'offre)
```

```text
Données et confidentialité
Vos données restent sur cet appareil.
─ Exporter              [JSON]  [PDF]
─ Sessions et accès     Google Drive : accès limité aux fichiers choisis  [Révoquer]
                         OneDrive : la déconnexion locale ne révoque pas l'accès Microsoft [Gérer chez Microsoft]
─ Vos données (inventaire) ›
─ ZONE SENSIBLE
  Supprimer toutes mes données      [Supprimer…]
```

```text
Abonnement
┌ Votre offre ──────────────────┐
│ Essentielle                   │
│ Vos données restent toujours accessibles. │
│ [Voir les offres]  [Restaurer mes achats]│
└───────────────────────────────┘
Ce que vous gardez toujours ›
Voir toutes les fonctions ▾   (repliée, groupée par rubrique)
```

### 7.3 Navigation et comportements

| Sujet | Règle |
|---|---|
| Routes | `#/plus` (racine) ; `#/plus?section=profile`, `memory`, `assistant`, `notifications`, `subscription`, `data`, `help`, `experimental`, `diagnostic`. `#/profil` reste alias de `profile`. |
| Retour | Rubrique › racine (flèche de retour) › vue d'origine (comportement actuel de la roue dentée et de `settingsReturnContext`, conservé). |
| Focus | À l'ouverture d'une rubrique : focus sur son titre ; au retour : sur la ligne d'origine. Cible 48 px, `aria-current` sur la rubrique ouverte (web). |
| Web ≥ 1 024 px | Disposition maître-détail : liste à gauche, rubrique à droite ; la rubrique par défaut est Profil et famille. |
| Entrées contextuelles | Assistant › « Limites » → Assistant et IA locale ; Recherche › « Voir mon offre » → Abonnement ; Famille › « Paramètres » → Profil et famille ; Rappels › réglages inchangés. |
| Identifiants | Conserver les `id` existants (`settings-data`, `export-all-data`, `purge-all-data`, `device-items`, `subscription-state`, etc.) pour limiter la casse des tests. |
| Mouvement et thème | Transitions réduites avec `prefers-reduced-motion` ; clair et sombre via les jetons Prisme ; aucun nouvel accent de couleur global. |
| Build standard | Les lignes concernant les builds de test (visages, POC, pistes sémantiques) n'apparaissent pas. |

## 8. Impacts et séquencement

### 8.1 Numérotation des lots UX proposée

| Lot | Contenu | État |
|---|---|---|
| UX-L1 | Portraits et accès Famille | Livré |
| **UX-L2** | **Proposition Paramètres (ce rapport)** | **Livrée** |
| UX-L3 | Mise en œuvre de Paramètres : rubriques, renommages, jargon, pastilles | À décider |
| UX-L4 | Mémoire familiale dans Recherche : vocabulaire, résultats, portrait dans les jetons de personne | Après L3 |
| UX-L5 | Famille : fiche membre, groupes, doublons de cercle ; Vos données | Après L3 |
| UX-L6 | Visite guidée (premier lancement et Aide) | Après L4 |
| UX-L7 | Offres et Abonnement (écrans C-05, C-06) | Après C-03B, C-05, C-06 |
| UX-L8 | Prototype Prisme Aurore, maquettes et documentation | Fin de phase |

### 8.2 Estimation relative des impacts

| Domaine | Effort | Détail |
|---|---|---|
| UX-L3 : structure et menu de rubriques | Moyen | Nouveau gabarit ; déplacement des blocs existants sans réécrire leur logique ; ids conservés. |
| UX-L3 : jargon et renommages | Faible à moyen | ≈ 30 chaînes (`index.html`, `app.js`, `local-qwen-android.js`, `device-capabilities.js`, `visual-search.js`, `premium-access.js`). |
| Tests à adapter | Moyen | Trois spécifications touchent Paramètres : `application.spec.js` (≈ 25 assertions), `device-degraded.spec.js` (7), `premium-access.spec.js` (18). Les libellés « Droits non appliqués », « Cet appareil » et les ouvertures d'accordéons sont les points sensibles. |
| UX-L4 | Moyen | Renommages « Moments de vie » ; décision de pastille ; portrait dans les jetons. |
| UX-L5 | Moyen | Supprimer le cercle de Paramètres une fois la rubrique livrée. |
| UX-L6 | Moyen | Visite et son point d'entrée de premier lancement ; réutilise `createOnboarding`. |
| UX-L7 | Moyen à élevé | Dépend des fournisseurs et de C-03B. |
| Documentation | Faible | [CLAUDE.md](../../CLAUDE.md), [kit-aurore.md](../guide/kit-aurore.md), [MAQUETTE_UI_MOBILE.md](../MAQUETTE_UI_MOBILE.md). |

### 8.3 Vérifications attendues au lot de mise en œuvre

- Mesures avant et après à 390 et 1 366 px (budgets du §6.3) ; aucun débordement horizontal ; 320 px et mode sombre vérifiés.
- Matrice d'atteignabilité : chaque fonction actuelle de Paramètres reste atteignable en au plus deux appuis depuis la roue dentée.
- Tests ciblés mis à jour ; aucun nouveau transfert réseau ; aucune permission modifiée ; build standard sans fonction faciale visible.

## 9. Décisions et points ouverts

| Réf. | Question | Recommandation |
|---|---|---|
| D-UX-7 | « Réponses rédigées sur l'appareil » porte-t-elle la pastille « Expérimental » tant que la Phase 7bis n'a qualifié aucun profil ? | **Oui.** |
| D-UX-8 | Les réglages d'alertes restent-ils dans le dialogue de Rappels, avec une simple ligne d'accès depuis Paramètres ? | **Oui** (aucune duplication). |
| D-UX-9 | La ligne « Enrichissement par associations faciales » disparaît-elle du build standard ? | **Oui** : capacité non annoncée. |
| D-UX-10 | Diagnostic avancé est-il visible de tous, replié, en dernier, et strictement local ? | **Oui**, sans export ni collecte ajoutés. |
| D-UX-11 | Fusionner « Revoir la démo » et « Revoir l'onboarding » en « Visite guidée » ? | **Oui** (D-UX-5). |

## 10. Limites de ce rapport

- Mesures sur un profil vierge : le cercle vide réduit la hauteur du panneau Profil. Pas d'essai sur appareil physique, de lecteur d'écran ni d'utilisateurs.
- Fréquences et criticités sont des hypothèses d'audit, sans usage mesuré.
- Les chaînes d'état Android (qualification, téléchargement) n'ont été relues que dans le code, pas sur un appareil.
- Les wireframes sont fonctionnels et non graphiques ; ils ne remplacent ni la maquette Prisme ni une validation visuelle.
