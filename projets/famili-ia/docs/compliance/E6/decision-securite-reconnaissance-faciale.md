# Décision sécurité — reconnaissance faciale

**Statut :** décision sécurité interne du projet. Ce document ne constitue ni un audit de sécurité indépendant, ni une certification, ni une validation réglementaire.

**Date :** 07/12/2026  
**Responsable sécurité :** Propriétaire et responsable du projet Famili‑IA  
**Versions et plateformes examinées :**

- Application Web Famili‑IA
- Application Android (Capacitor)
- Build standard
- Build QA E.5
- Documentation E.4, E.5 et E.6

Le responsable sécurité est la même personne que le propriétaire du projet et
le référent interne de protection des données/conformité. Cette décision est une
auto-revue interne et n'est pas indépendante.

---

## Objet

Documenter les décisions de sécurité retenues concernant les fonctionnalités de reconnaissance faciale expérimentales de Famili‑IA.

Cette décision porte sur l'état actuel du projet et les orientations retenues pour les développements futurs.

Elle ne constitue pas un feu vert de mise en production.

---

## État technique observé

À la date de cette décision :

- aucun coffre biométrique opérationnel n'est intégré au parcours produit ;
- aucun gabarit facial n'est persisté ;
- aucune base de gabarits biométriques n'est maintenue ;
- aucun mécanisme de synchronisation de gabarits n'est implémenté ;
- un fournisseur Android prototype (plugin natif et adaptateur JS) est implémenté, mais il n'est pas raccordé au parcours produit, n'a pas été vérifié sur appareil et n'est pas validé pour un traitement réel ;
- les cibles envisagées pour le coffre sont Android, iOS et Web ; cette portée ne vaut pas validation d'un fournisseur pour ces plateformes ;
- l'architecture Android retenue est une clé AES-256 non exportable dans Android Keystore, AES-256-GCM avec nonce aléatoire et contexte authentifié par entrée, et un instantané chiffré dans `noBackupFilesDir` ; le navigateur Web ne persiste pas de gabarits et aucune cible iOS n'existe dans le dépôt ;
- les identifiants de profil/référence restent des métadonnées en clair dans l'instantané ; ils ne sont pas inclus dans le ciphertext de chaque gabarit ;
- le propriétaire a retenu l'absence de récupération/export des gabarits ; les conséquences en cas de perte de clé ou de réinstallation doivent être documentées ;
- l'association automatique est désactivée ;
- le traitement facial demeure limité au périmètre expérimental documenté ;
- les campagnes E.5 ont été réalisées sur des données synthétiques ;
- la règle FACE‑001 interdit l'envoi de données faciales vers Qwen ou un service externe.

L'APK QA E.5 demeure un artefact de qualification interne et ne constitue pas une version produit.

---

## Analyse du risque actuel

Le principal risque identifié n'est pas une fuite de données biométriques persistées puisque :

- aucun coffre n'est actif ;
- aucun gabarit n'est stocké ;
- aucun référentiel biométrique n'est maintenu.

Les principaux sujets restant à traiter concernent :

- le futur stockage sécurisé éventuel ;
- la gestion des clés ;
- la révocation ;
- la purge ;
- la rétention ;
- la perte irréversible d'une clé, conséquence attendue de l'absence de récupération ;
- l'association automatique.

Ces mécanismes ne doivent pas être activés avant leur conception, leur implémentation et leur validation.

---

## Décisions de sécurité retenues

### S‑01 — Absence de persistance

Aucun stockage persistant de gabarits faciaux n'est activé dans le parcours produit.
Le fournisseur Android peut être vérifié uniquement avec des données synthétiques ;
son implémentation ne lève pas les gates de revue, de qualification ou de décision
de mise en service.

Toute activation produit reste interdite jusqu'à la revue du fournisseur et aux
validations prévues par les décisions et protocoles applicables.

---

### S‑02 — Absence de synchronisation

Aucune synchronisation, exportation ou transmission de gabarits biométriques n'est autorisée.

Les traitements expérimentaux restent limités au contexte local prévu par le projet.

---

### S‑03 — Principe de coffre local

Le propriétaire retient le 7 décembre 2026, pour Android, la conception suivante :

- clé AES-256 générée et non exportable dans Android Keystore ;
- scellement AES-256-GCM avec nonce aléatoire fourni par le système et contexte
  authentifié lié à chaque entrée ;
- instantané chiffré local dans `noBackupFilesDir`, remplacé atomiquement ;
- aucune synchronisation, sauvegarde, récupération ou export du gabarit ;
- aucune persistance biométrique dans le navigateur ; une cible iOS nécessitera
  une décision et une implémentation séparées.

Le code du fournisseur Android est présent, mais n'est ni vérifié sur appareil,
ni intégré au parcours produit, ni validé pour des données réelles. Android
Keystore ne garantit pas à lui seul une protection matérielle uniforme. Une
revue sécurité et les gates applicables restent nécessaires avant activation.

---

### S‑04 — Gestion des clés

La clé Android est créée à la première opération de scellement et n'est jamais
exportée. Une clé absente ou indisponible fait échouer la lecture ; le fournisseur
ne crée pas silencieusement une nouvelle clé pour déchiffrer d'anciennes entrées.
La rotation et la révocation technique de la clé ne sont pas implémentées.

Les points suivants restent à valider avant une persistance produit :

- une stratégie de rotation ;
- une stratégie de révocation.

**Politique de récupération décidée le 7 décembre 2026 :** aucun mécanisme de
récupération ou d'export des gabarits. La perte ou l'indisponibilité définitive
de la clé rend les références inutilisables et impose un nouvel enrôlement à
partir des originaux encore disponibles. Le répertoire choisi est exclu des
sauvegardes Android ; les effets de suppression, désinstallation et réinitialisation
de clé doivent encore être vérifiés. Cette décision n'autorise pas une persistance
produit.

---

### S‑05 — Association automatique

L'association automatique demeure désactivée.

Pendant la qualification E.4/E.5, les sorties sont limitées aux candidats et
mesures agrégées : aucun nom ni association `face-match` persistée (FACE-029).
Une décision ultérieure est nécessaire avant tout comportement produit nominatif.

Son activation éventuelle dépend :

- de la clôture d'E.4 ;
- de la clôture d'E.5 ;
- de la clôture d'E.6 ;
- d'une décision produit distincte ;
- d'une réévaluation sécurité.

---

### S‑06 — Traitement de données réelles

Aucun traitement facial sur données réelles dans une fonctionnalité produit n'est autorisé par la présente décision.

Tout projet impliquant des données réelles devra faire l'objet d'une réévaluation sécurité spécifique.

---

## Réserves

Les éléments suivants demeurent ouverts :

- validation détaillée de l'architecture Android du coffre ;
- vérification sur appareil et revue du fournisseur Android prototype ;
- fournisseur natif iOS, si une cible iOS est ajoutée ;
- stratégie de rotation et de révocation de la clé ;
- comportement vérifié lors de suppression, désinstallation et invalidation de clé ;
- opérationnalisation de l'absence de récupération et ses conséquences ;
- stratégie de purge ;
- politique de rétention ;
- qualification E.4 ;
- qualification E.5 ;
- validation E.6.

---

## Revue et validation

### Menace et périmètre examinés

- reconnaissance faciale expérimentale locale ;
- traitements YuNet / SFace ;
- parcours QA E.5 ;
- architecture cible documentée ;
- fournisseur Android prototype et stockage biométrique produit futur éventuel.

### Versions / artefacts examinés

- Build standard documenté dans E.6 ;
- APK QA E.5 SHA‑256 :
  `6BFA63A9F6AF83BD5130B7FB3FD97C3520E320CF0049FE85B44ACF69DA95371C`
- Artefacts E.4, E.5 et E.6 référencés dans le dossier de conformité.

La présente mise à jour formalise le choix d'architecture Android ; le code du
fournisseur n'a pas fait l'objet d'une revue indépendante ni d'une vérification
sur appareil.

### Réserves et actions bloquantes

- aucun coffre biométrique validé ;
- gestion de clé Android non vérifiée ; rotation/révocation non implémentées ;
- aucune persistance de gabarits validée ;
- E.4 ouverte ;
- E.5 ouverte ;
- E.6 ouverte ;
- aucune version de production intégrant la reconnaissance faciale n'est autorisée.

### Décision

☒ GO sous conditions — poursuite du développement et vérifications synthétiques uniquement

Conditions :

- maintien de la reconnaissance faciale dans le périmètre expérimental ;
- absence de persistance de gabarits ;
- absence de raccordement du fournisseur au parcours produit ;
- absence d'association automatique active ;
- absence de traitement facial produit sur données réelles ;
- réexamen obligatoire avant toute activation d'une fonctionnalité faciale en production.

### Responsable sécurité

Nom : PELLETIER STEVE

Fonction : Propriétaire du projet Famili‑IA

Date : 07/12/2026

Signature : PELLETIER

### Date de réexamen

À la clôture d'E.4, E.5 et E.6 ou avant toute décision d'activation d'un stockage biométrique ou d'une fonctionnalité faciale produit.