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
- aucun fournisseur cryptographique n'est sélectionné ou validé pour un futur coffre biométrique ;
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
- la récupération ;
- l'association automatique.

Ces mécanismes ne doivent pas être activés avant leur conception, leur implémentation et leur validation.

---

## Décisions de sécurité retenues

### S‑01 — Absence de persistance

Aucun stockage persistant de gabarits faciaux n'est autorisé dans le produit.

Cette interdiction reste en vigueur tant qu'une architecture de sécurité complète n'est pas approuvée.

---

### S‑02 — Absence de synchronisation

Aucune synchronisation, exportation ou transmission de gabarits biométriques n'est autorisée.

Les traitements expérimentaux restent limités au contexte local prévu par le projet.

---

### S‑03 — Principe de coffre local

Si un stockage biométrique devait être envisagé dans une version future :

- le stockage devra être local ;
- les gabarits devront être protégés ;
- les clés devront être gérées par des mécanismes adaptés à chaque plateforme ;
- la conception devra être documentée ;
- une revue de sécurité devra être menée avant activation.

---

### S‑04 — Gestion des clés

Aucune gestion de clés n'est actuellement validée puisque aucun stockage biométrique n'est actif.

Toute persistance future nécessitera :

- une stratégie de génération ;
- une stratégie de stockage ;
- une stratégie de rotation ;
- une stratégie de récupération ;
- une stratégie de révocation.

La décision finale sera prise lors de la conception du coffre biométrique.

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

- architecture définitive du coffre ;
- sélection du fournisseur cryptographique ;
- stratégie de gestion des clés ;
- stratégie de sauvegarde ;
- stratégie de récupération ;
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
- stockage biométrique futur éventuel.

### Versions / artefacts examinés

- Build standard documenté dans E.6 ;
- APK QA E.5 SHA‑256 :
  `6BFA63A9F6AF83BD5130B7FB3FD97C3520E320CF0049FE85B44ACF69DA95371C`
- Artefacts E.4, E.5 et E.6 référencés dans le dossier de conformité.

### Réserves et actions bloquantes

- aucun coffre biométrique validé ;
- aucune gestion de clés validée ;
- aucune persistance de gabarits validée ;
- E.4 ouverte ;
- E.5 ouverte ;
- E.6 ouverte ;
- aucune version de production intégrant la reconnaissance faciale n'est autorisée.

### Décision

☒ GO sous conditions

Conditions :

- maintien de la reconnaissance faciale dans le périmètre expérimental ;
- absence de persistance de gabarits ;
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