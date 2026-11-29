# Alertes familiales : état actuel, scénarios de partage et architecture

Document du chantier 5 du [plan](../../DEVELOPPEMENT_PLAN.md). Rédigé le 29 novembre 2026 à partir du code ([alert-engine.js](../../alert-engine.js), [state.js](../../state.js), [db.js](../../db.js), `app.js`). Il décrit l'existant (5.1), propose des scénarios (5.2, 5.3) et compare des architectures (5.4). **Aucun partage n'est implémenté** : les choix de la section « Décisions à prendre » conditionnent la suite (5.5).

## 1. Cartographie de l'existant (étape 5.1)

| Sujet | Comportement constaté |
| --- | --- |
| **Source d'une alerte** | Une alerte naît d'un document local avec une échéance (`expiryDate`) **et** une preuve : extrait littéral (`expiryDateEvidence`) ou date confirmée par l'utilisateur (`expiryDateSource: "user"`). Sans preuve ni confirmation, aucune alerte. Une alerte par document (`id = alert-<id du document>`). Catégories : garantie, assurance, facture, entretien. |
| **Échéance** | Dates ISO, `JJ/MM/AAAA` ou « 3 mars 2027 », validées (calendrier réel). Une date ambiguë ou invalide ne produit rien. |
| **Niveaux** | Rouge, ambre, bleu selon la catégorie : garantie 60 j / 15 j, assurance 30 j, facture et entretien 30 j / 7 j ; échéance dépassée = rouge. Seuls rouge et ambre génèrent une alerte automatique ; la correction de la date d'une alerte existante peut la ramener au niveau bleu (« à surveiller »). La proposition de rappel issue de l'Assistant n'est acceptée que pour une date rouge ou ambre. |
| **Preuve et provenance** | `sourceExcerpt`, `sourceContentHash`, `sourceId`, empreinte/référence de compte. Si la copie change, disparaît ou devient ambiguë, l'alerte garde sa date et passe en `sourceReview` (source à vérifier) ; ses notifications sont suspendues jusqu'à confirmation. |
| **Statut** | `active`, `resolved` (Terminée), `ignored`. « Réactiver » repasse à `active`. |
| **Report** | `snoozedUntil` : reporter de 1 ou 7 jours, ou réactiver maintenant. |
| **Lecture** | « Marquer comme lue » est **visuel et temporaire** (classe CSS), non enregistré. |
| **Correction** | Correction de la date par l'utilisateur : réécrit le document source (`expiryDateSource: "user"`) puis confirme l'alerte. |
| **Notifications** | API `Notification` du navigateur, **seulement si l'application est ouverte** : vérification au démarrage puis toutes les 15 min, échéance dans 0 à 3 jours, hors alertes ignorées/terminées/reportées/à vérifier. Réglages locaux : catégories exclues, maximum 1/3/5 par jour, plages silencieuses. Contenu générique, sans détail de document. Un seul envoi par échéance (`notificationSentFor`). **Aucune notification push, aucun envoi appli fermée, aucun serveur.** « Envoyée » signifie « l'API a été appelée », pas « vue ». La disponibilité dans la WebView Android n'est pas vérifiée ; aucun plugin de notifications locales n'est installé. |
| **Association à un membre** | **Aucune** : une alerte n'a ni responsable ni destinataire. |
| **Membres** | Fiches dans IndexedDB (`family`), avec `role` (`Member`) et `access` (`limited`) conservés mais **jamais appliqués** : aucune vérification de permission dans le code. Aucun compte, invitation ni partage. L'utilisateur courant a `role: "Admin"` sans effet. |
| **Persistance** | IndexedDB local (`alerts`). Les alertes figurent dans l'export JSON et disparaissent avec la purge. Supprimer un document supprime son alerte. Aucune synchronisation ni copie hors de l'appareil. |
| **Tests existants** | 18 tests unitaires (`alert-engine`, `alert-state`, `alert-quality`, `document-alert-action`, `family-members`) ; un test navigateur pour l'état vide de Rappels. Rien ne couvre le partage, qui n'existe pas. |

**Conséquences pour le partage.** (1) Sur un même appareil, `role`/`access` ne protègent rien : toute personne qui ouvre l'application voit et modifie tout. (2) L'identité d'une alerte dépend de l'identifiant **local** du document : deux appareils auraient deux identifiants pour la même échéance, donc un partage exige un enregistrement d'alerte autonome (titre, date, catégorie), pas une référence au document. (3) La preuve et le document source ne quittent pas l'appareil aujourd'hui.

## 2. Scénarios (étape 5.2, propositions à valider)

| Scénario | Description | Ce que l'application peut garantir |
| --- | --- | --- |
| **S1 — Plusieurs membres, un seul appareil** | Les proches partagent le téléphone ou l'ordinateur. | Attribution d'une alerte à un membre (« pour qui »), filtres par membre. **Pas de contrôle d'accès réel** : l'appareil est ouvert à tous ses utilisateurs. |
| **S2 — Plusieurs appareils, une famille** | Chaque proche voit les mêmes rappels sur son téléphone. | Exige identité, appartenance au foyer, transport et résolution de conflits. Aucun existant. |
| **S3 — Partage ponctuel** | Envoyer un rappel (fichier calendrier, message) sans synchronisation continue. | Données minimales ; pas de révocation une fois envoyé. |

Actions possibles par rôle (proposition pour S2 ; en S1 ce ne sont que des conventions, pas des protections) :

| Action | Propriétaire du foyer | Membre | Lecture seule |
| --- | --- | --- | --- |
| Consulter | oui | oui | oui |
| Créer / corriger la date | oui | oui, pour ses alertes | non |
| Reporter / acquitter (Terminée) | oui | oui, pour ses alertes | non |
| Supprimer / ignorer | oui | non | non |
| Gérer les membres et le partage | oui | non | non |

## 3. Données partagées (étape 5.3, à décider)

| Niveau | Contenu | Risque |
| --- | --- | --- |
| **Résumé** | Titre générique, catégorie, date, statut, report, membre concerné | Faible ; le titre actuel contient le nom du fournisseur ou du fichier, à neutraliser |
| **Résumé + extrait** | + extrait de preuve | Moyen : peut contenir des montants, références, noms |
| **Document** | + copie ou lien du fichier | Élevé : exclu tant qu'aucune décision de chiffrement et de rétention n'existe |

Il faut aussi définir : consentement explicite par membre, destinataires, révocation (arrêt immédiat des nouveaux envois, effacement des copies partagées), durée de conservation, historique des modifications et comportement hors ligne.

## 4. Architectures possibles (étape 5.4)

| Option | Principe | Avantages | Risques et coûts |
| --- | --- | --- | --- |
| **A — Local amélioré** | Champ « pour qui » sur chaque alerte, filtre par membre, mention explicite « stockée sur cet appareil » | Aucune permission, aucun serveur, livrable vite | Pas de partage ; pas de sécurité entre membres |
| **B — Export manuel** | Générer un fichier calendrier (ICS) ou un résumé que l'utilisateur envoie lui-même | Pas de backend ; données minimales ; compatible calendriers existants | Pas de synchronisation ni de révocation ; sur Android, partage système ou téléchargement |
| **C — Transport par un service déjà connecté** (dossier partagé OneDrive/Dropbox) | Fichier d'alertes partagé via un dossier que la famille partage déjà | Pas de backend à héberger | Dépend de comptes tiers, jetons aujourd'hui non conservés, conflits d'écriture, révocation = droits du dossier, portée Drive actuelle limitée ; chiffrement à concevoir |
| **D — Backend Famili-IA** | Comptes, foyer, synchronisation chiffrée, notifications push | Seule voie vers un vrai multi-appareils avec droits, révocation et notifications appli fermée | Identité, chiffrement de bout en bout, résolution de conflits (par alerte, horodatage ou CRDT), hébergement et RGPD, services push tiers (Google/Apple), coût récurrent à relier au chantier 6, revue sécurité ; **change authentification, chiffrement et synchronisation : mission dédiée obligatoire** |
| **E — Synchronisation locale entre appareils** | QR code / réseau local | Pas de serveur | Jumelage sécurisé, découverte réseau, mobile en veille, iOS restrictif ; peu fiable |

**Points communs à résoudre avant toute option de synchronisation :** identité d'alerte autonome (pas l'identifiant local du document) ; version par enregistrement et règle de conflit ; chiffrement avant tout transport ; suppression propagée ; état explicite dans l'interface (locale, partagée, en attente, non synchronisée) ; aucune notification déclenchée par le modèle ; erreurs réseau ne devant jamais effacer un choix local.

**Recommandation.** Procéder par étapes : **A** maintenant (clarifier l'existant et l'attribution), éventuellement **B** pour envoyer un rappel hors de l'application, puis ne lancer **D** qu'après décision sur le modèle économique (chantier 6) et sur la revue sécurité. **C** et **E** ne sont pas recommandées comme base d'un partage fiable.

## 5. Décisions prises le 29 novembre 2026 (étape 5.5)

| Sujet | Décision de l'utilisateur | Conséquence |
| --- | --- | --- |
| Scénario cible | D'abord S2 (multi-appareils), **puis révision : option B** (fichier agenda .ics ou résumé que l'utilisateur envoie lui-même) | Périmètre retenu : **S1 + S3**. **S2 n'est pas engagé** (section 6). |
| Données partagées | **Résumé seul** (catégorie, date, niveau) | Ni titre, ni extrait de preuve, ni document, ni responsable ne quittent l'appareil. |
| Attribution | **Un seul responsable par alerte**, le profil courant par défaut | **Livré** (section 7). |
| Android | **@capacitor/share autorisé** | **Livré** (section 8). |

## 6. Mission S2 — non engagée ; ce qu'il faudrait décider pour la lancer

Le multi-appareils changerait l'authentification, le chiffrement, la synchronisation et les permissions : le plan interdit de l'engager sans mission explicite. Questions à trancher (recommandation entre parenthèses) :

1. **Identité** : comment un proche rejoint le foyer (invitation par lien ou code à usage unique ; connexion par lien e-mail, clé d'accès, ou compte fournisseur).
2. **Hébergement** : service géré ou serveur autohébergé ; localisation des données ; coût récurrent à relier au [chantier 6](../../DEVELOPPEMENT_PLAN.md).
3. **Chiffrement** : de bout en bout par foyer (recommandé) ; clés conservées sur les appareils, récupération en cas de perte.
4. **Notifications appli fermée** : exigent un service push Google/Apple ; elles ne doivent contenir aucun détail (« une échéance approche »).
5. **Conflits** : règle par alerte (dernière modification, ou fusion par champ) et horloge fiable ; comportement hors ligne.
6. **Révocation** : retrait d'un membre, effacement des copies partagées, rotation des clés.
7. **Identité d'alerte autonome** : une alerte partagée ne référence pas l'identifiant local du document ; elle est un enregistrement indépendant (identifiant, libellé générique, catégorie, date, statut, report, responsable).
8. **Preuves de validation** : au moins deux appareils réels et un second compte, scénarios hors ligne, conflit, révocation et perte de réseau, revue sécurité/confidentialité.

Tant que cette mission n'est pas engagée, les alertes restent affichées comme locales (« Vos rappels et leurs réglages restent sur cet appareil »).

## 7. Livré : option A (responsable local)

- Chaque alerte a **un responsable unique**, par défaut le profil courant (rien n'est stocké dans ce cas ; `assigneeId` n'existe que pour un autre membre).
- Rappels affiche « Pour : <nom> » sur la carte, un choix « Responsable » dans « Gérer cette alerte » et un filtre « Tous les membres » ; tout cela n'apparaît que si au moins une fiche familiale existe.
- Supprimer un membre rend ses alertes au profil courant. La réconciliation et les confirmations d'échéance conservent l'attribution.
- **Limite importante :** ce n'est pas un contrôle d'accès. Sur un appareil partagé, chacun peut changer le responsable ; `role` et `access` des fiches restent sans effet. Aucune donnée n'est transmise et les notifications ne changent pas.

## 8. Livré : option B (envoi manuel d'un agenda ou d'un résumé)

- **Où :** Rappels, repli « Envoyer mes rappels » (tous les rappels en cours, limités au membre filtré le cas échéant) et « Exporter ce rappel (.ics) » dans « Gérer cette alerte ». Le repli indique combien de rappels seront inclus et prévient qu'un envoi ne peut être ni retiré ni mis à jour.
- **Contenu :** pour chaque alerte de document active et datée : catégorie, date (journée entière), niveau (« à traiter », « à anticiper », « à surveiller »), statut provisoire si la source est à vérifier, alarme 3 jours avant. **Jamais** le titre, l'extrait, le nom de fichier, l'identifiant du document ni le responsable. L'identifiant d'événement est un condensat stable : un nouvel import met à jour l'événement dans l'agenda au lieu de le dupliquer. Code : [alert-export.js](../../alert-export.js).
- **Envoi :** navigateur de bureau : partage de fichier si le navigateur le permet, sinon téléchargement. **Android :** la WebView n'a ni `navigator.share` ni téléchargement de blob (vérifié sur émulateur) ; le fichier est donc écrit dans le cache privé de l'application (`Filesystem`) puis passé au menu de partage système (`@capacitor/share`). Aucune permission ajoutée. Le résumé texte est copié dans le presse-papiers.
- **Limites :** aucun suivi ni révocation ; pas de mise à jour automatique d'un agenda déjà importé ; import dans Google Agenda, Outlook et Apple Agenda et partage depuis un téléphone physique non vérifiés ; iOS non testé ; le fichier reste dans le cache privé Android jusqu'à l'export suivant (même nom) ou son nettoyage par le système.
