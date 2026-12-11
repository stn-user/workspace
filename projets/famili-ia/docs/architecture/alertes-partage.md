# Alertes familiales : état actuel, scénarios de partage et architecture

Document du chantier 5 du [plan](../../DEVELOPPEMENT_PLAN.md), actualisé d'après le code ([alert-engine.js](../../alert-engine.js), [state.js](../../state.js), [db.js](../../db.js), [app.js](../../app.js)). L'attribution locale et l'export manuel ponctuel sont implémentés ; la validation réelle est partielle (section 9). Les scénarios et architectures des sections 2 à 6 sont historiques : aucune synchronisation ni aucun partage collaboratif n'est engagé.

## 1. Cartographie de l'existant (étape 5.1)

| Sujet | Comportement constaté |
| --- | --- |
| **Source d'une alerte** | Une alerte naît d'un document local avec une échéance (`expiryDate`) **et** une preuve : extrait littéral (`expiryDateEvidence`) ou date confirmée par l'utilisateur (`expiryDateSource: "user"`). Sans preuve ni confirmation, aucune alerte. Une alerte par document (`id = alert-<id du document>`). Catégories : garantie, assurance, facture, entretien. |
| **Échéance** | Dates ISO, `JJ/MM/AAAA` ou « 3 mars 2027 », validées (calendrier réel). Une date ambiguë ou invalide ne produit rien. |
| **Niveaux** | Rouge, ambre, bleu selon la catégorie : garantie 60 j / 15 j, assurance 30 j, facture et entretien 30 j / 7 j ; échéance dépassée = rouge. Seuls rouge et ambre génèrent une alerte automatique ; la correction de la date d'une alerte existante peut la ramener au niveau bleu (« à surveiller »). La proposition de rappel issue de l'Assistant n'est acceptée que pour une date rouge ou ambre. |
| **Preuve et provenance** | `sourceExcerpt`, `sourceContentHash`, `sourceId`, empreinte/référence de compte. Si la copie change, disparaît ou devient ambiguë, l'alerte garde sa date et passe en `sourceReview` (source à vérifier) ; ses notifications sont suspendues jusqu'à confirmation. |
| **Statut** | `active`, `resolved` (Terminée), `ignored`. « Réactiver » repasse à `active`. « Ignorer » conserve le rappel dans l'historique ; « Supprimer le rappel » le retire après confirmation. |
| **Report** | `snoozedUntil` : reporter de 1 ou 7 jours, ou réactiver maintenant. |
| **Lecture** | « Marquer comme lue » est **visuel et temporaire** (classe CSS), non enregistré. |
| **Correction** | Correction de la date de la copie locale et du rappel en une transaction ; la preuve originale `expiryDateEvidence` reste inchangée et est affichée séparément de la mention de correction manuelle. L'original du fichier n'est pas modifié. |
| **Notifications** | API `Notification` du navigateur, **seulement si l'application est ouverte** : vérification au démarrage puis toutes les 15 min, échéance dans 0 à 3 jours, hors alertes ignorées/terminées/reportées/à vérifier. Réglages locaux : catégories exclues, maximum 1/3/5 par jour, plages silencieuses. Contenu générique, sans détail de document. Un seul envoi par échéance (`notificationSentFor`). **Aucune notification push, aucun envoi appli fermée, aucun serveur.** « Envoyée » signifie « l'API a été appelée », pas « vue ». La disponibilité dans la WebView Android n'est pas vérifiée ; aucun plugin de notifications locales n'est installé. |
| **Association à un membre** | Un responsable local unique par alerte, le profil courant par défaut ; filtre par membre. Ces fiches ne créent ni compte ni contrôle d'accès. |
| **Membres** | Fiches dans IndexedDB (`family`), avec `role` (`Member`) et `access` (`limited`) conservés mais **jamais appliqués** : aucune vérification de permission dans le code. Aucun compte, invitation ni partage. L'utilisateur courant a `role: "Admin"` sans effet. |
| **Persistance** | IndexedDB local (`alerts`). Une suppression ajoute dans `source_sync` une empreinte SHA-256 du document, de la date et de la preuve, atomiquement avec le retrait de l'alerte ; la même échéance n'est pas régénérée automatiquement, mais une date ou preuve différente peut l'être. Ces marqueurs restent locaux, ne figurent pas dans l'export JSON et sont supprimés par la purge de l'application. Supprimer un document supprime son alerte ; le marqueur éventuel reste jusqu'à la purge. Aucune synchronisation. |
| **Tests existants** | Tests unitaires de génération, attribution, suppression et export, dont lecture par un parseur iCalendar indépendant ; tests navigateur des parcours et du téléchargement. Ils ne valident pas les agendas ni le partage sur appareils réels. |

**Conséquences pour le partage ponctuel.** Sur un même appareil, `role`/`access` ne protègent rien. L'export ne contient ni preuve ni document source et ne crée aucune synchronisation ; l'accès à une copie envoyée ne peut être révoqué par Famili-IA.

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
- **Contenu :** pour chaque alerte de document active et datée : catégorie, date (journée entière), niveau dans le résumé, statut provisoire dans l'agenda si la source est à vérifier, alarme demandée 3 jours avant. **Jamais** le titre, l'extrait, le nom de fichier, l'identifiant du document ni le responsable. L'identifiant d'événement est un condensat stable, mais le réimport peut mettre à jour ou dupliquer selon l'agenda : ce comportement doit être vérifié. Code : [alert-export.js](../../alert-export.js).
- **Envoi :** navigateur de bureau : partage de fichier si le navigateur le permet, sinon téléchargement. **Android :** la WebView n'a ni `navigator.share` ni téléchargement de blob (vérifié sur émulateur) ; le fichier est donc écrit dans le cache privé de l'application (`Filesystem`) puis passé au menu de partage système (`@capacitor/share`). Aucune permission ajoutée. Le résumé texte est copié dans le presse-papiers.
- **Limites :** aucun suivi ni révocation ; pas de mise à jour automatique d'un agenda déjà importé. La validation sur appareil et dans les agendas est partielle (section 9) ; iOS n'est pas testé. Le fichier reste dans le cache privé Android jusqu'à l'export suivant (même nom) ou son nettoyage par le système.

## 9. Validation terrain partielle — tablette Android et Web

Essais sur Galaxy Tab A8 sous Android 14, avec un document et un profil fictifs. L'application Android a indexé le document ; affectation et filtre par profil, reports de 1 et 7 jours et reprise ont été vérifiés. Après correction de l'échéance, la preuve d'origine et la copie source restent accessibles ; la correction et la preuve persistent au rechargement. La suppression confirmée du rappel reste effective après rechargement et la copie source reste accessible. La création du fichier fictif a utilisé une injection dans le contrôle WebView, pas le sélecteur natif.

L'export individuel Android a ouvert le partage système. Le fichier produit contient une échéance fictive en journée entière au 25 décembre 2026 et une alarme demandée trois jours avant. Une copie de ce fichier a été déposée dans Téléchargements par ADB pour les imports ci-dessous ; ce n'est pas une validation d'import direct depuis le partage système.

| Cible | Observation |
| --- | --- |
| **Google Agenda Web sur la tablette** | Selon l'utilisateur, import réussi, journée entière au 25 décembre 2026, alarme J-3 présente et second import mettant à jour l'événement. |
| **Outlook Web sur la tablette** | Selon l'utilisateur, premier et second imports réussis ; date, alarme et éventuelle duplication au second import ne sont pas confirmées. |
| **Google Agenda Android** | Non installé et non testé ; l'utilisateur ne souhaite pas ou ne peut pas l'installer pour cet essai. |
| **Outlook Android** | Non proposé à l'ouverture du fichier `.ics` ; aucun import dans son agenda n'a été vérifié. Le partage Android propose une activité de rédaction Outlook, ce qui ne démontre pas un import calendrier. |
| **Chrome Android, Famili-IA Web** | Rappel fictif et preuve affichés. L'utilisateur confirme le téléchargement individuel et la copie du résumé. Lors d'un essai automatisé par connexion de débogage, un téléchargement a été annulé ; ce résultat ne remplace pas l'observation manuelle. |

Ces observations ne prouvent pas le comportement d'autres agendas, appareils ou fuseaux horaires. Le test prévu sur téléphone réel n'est pas réalisé. La Phase 5 reste ouverte : Google Agenda Android et les détails de l'import Outlook Web restent à vérifier, ainsi que les autres critères encore non démontrés.
