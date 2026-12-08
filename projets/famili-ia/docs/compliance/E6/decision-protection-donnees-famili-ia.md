# Position relative à la protection des données

**Statut :** position du propriétaire du projet concernant la protection des données. Ce document ne constitue ni un avis juridique, ni une AIPD achevée, ni une déclaration de conformité réglementaire.

**Date :** 05/12/2026  
**Auteur / responsable projet :** Propriétaire du projet Famili‑IA  
**Fonction protection des données / DPO interne :** assumée par le propriétaire du projet  
**Revue indépendante :** aucune revue indépendante n'est consignée

Le propriétaire indique cumuler ces fonctions avec la responsabilité du projet,
de la sécurité et de la conformité. Cette position décrit une organisation
interne ; elle ne conclut pas à la validité juridique d'une désignation DPO, ni
à l'absence de besoin d'une revue spécialisée.

---

## Objet

Décrire la position retenue à ce jour concernant la protection des données dans le cadre des développements de reconnaissance faciale expérimentale de Famili‑IA.

Cette position vise à documenter les choix du projet et les limites actuellement retenues.

Elle ne constitue pas une analyse juridique ou réglementaire définitive.

---

## Principes retenus

À la date de cette décision :

- les campagnes E.5 documentées utilisent exclusivement des données synthétiques ;
- les fixtures E.5 sont générées artificiellement et ne représentent pas des personnes réelles ;
- la campagne E.5 s'est déroulée sur des données synthétiques uniquement ;
- aucun traitement facial des campagnes E.5 n'a nécessité l'envoi de données biométriques vers un service externe ;
- pendant les cinq passages Windows retenus, le navigateur a demandé deux scripts Google (Identity et API) et le contrôle local `127.0.0.1:11434/api/tags` ; le harnais les a interceptés et annulés avant l'accès réseau. Cette preuve navigateur ne vaut pas capture paquet/système et n'établit pas l'absence de ces tentatives dans un lancement normal ;
- la règle produit FACE‑001 interdit explicitement l'envoi de données faciales vers Qwen ou un service externe ;
- aucun gabarit facial n'est persistant dans le parcours produit actuellement actif ;
- aucun coffre biométrique opérationnel n'est déployé ;
- aucun parcours produit standard n'utilise actuellement la reconnaissance faciale.
- pendant les travaux de qualification, les sorties sont limitées aux candidats
  non nominatifs et aux mesures agrégées ; aucune association faciale n'est
  persistée (FACE-029).

---

## Situation du corpus E.4

Le corpus historique E.4 constitue un sujet distinct des campagnes E.5.

À ce jour :

- les 27 JPG utilisés pour la revue ont été retrouvés ;
- les copies anonymisées de la revue ont été retrouvées ;
- la correspondance SHA‑256 entre originaux et copies est établie ;
- les deux fichiers MOV initialement présents étaient volontairement hors du périmètre de l'évaluation ;
- les annotations initiales complètes n'ont pas été retrouvées ;
- les justificatifs d'autorisation du corpus n'ont pas été retrouvés ;
- l'adjudication finale n'est pas documentée ;
- les résultats historiques restent considérés comme exploratoires.

La présente position ne régularise pas l'utilisation historique de ce corpus et ne constitue pas une preuve d'autorisation de traitement.

---

## Principes de précaution retenus

Tant que les validations prévues par les lots E.4, E.5 et E.6 ne sont pas obtenues :

- aucune fonctionnalité produit ne doit traiter automatiquement des photos réelles à des fins de reconnaissance faciale ;
- aucune fonctionnalité produit ne doit persister de gabarits faciaux ;
- aucune association automatique ne doit être activée ;
- aucune fonction de reconnaissance faciale ne doit être considérée comme qualifiée pour un usage utilisateur final.

---

## Questions restant à instruire

Avant toute utilisation de données réelles dans une fonctionnalité produit, il reste notamment à examiner :

- la provenance des données ;
- les autorisations applicables ;
- les personnes concernées ;
- les modalités d'information ;
- les droits d'accès, de rectification et de suppression ;
- les données conservées ;
- les durées de conservation ;
- les mécanismes de retrait ;
- les responsabilités respectives des intervenants ;
- les éventuelles exigences réglementaires applicables.

Ces points devront être examinés avant toute ouverture d'un traitement réel.

---

## Position retenue

Le projet poursuit exclusivement :

- des essais techniques ;
- des développements expérimentaux ;
- des campagnes E.5 sur données synthétiques ;
- des travaux documentaires de qualification.

Toute utilisation future de photos réelles ou de gabarits persistants devra faire l'objet :

- d'une décision distincte ;
- d'un périmètre clairement défini ;
- des validations humaines nécessaires ;
- d'une documentation adaptée.

Le dossier historique E.4 ne constitue pas une autorisation de réutilisation des données qu'il mentionne.

---

## Réserves

Les éléments suivants restent ouverts :

- justificatifs d'autorisation du corpus historique ;
- annotations initiales E.4 ;
- adjudication finale E.4 ;
- revue et vérifications du prototype Android du coffre ;
- gestion de la rotation et de la révocation des clés ;
- éventuelle persistance de gabarits ;
- éventuel traitement de données réelles dans une fonctionnalité produit.

---

## Revue et validation

- Fonction protection des données/DPO assumée en interne par le propriétaire :
  auto-revue consignée, non indépendante
- DPO ou conseil externe : ☒ aucun avis externe consulté
- Conseil juridique : ☒ non consulté
- Responsable produit : Propriétaire du projet Famili‑IA
- Fonction protection des données/DPO exercée par la même personne que les rôles
  projet, sécurité et conformité ; auto-revue interne, non indépendante.
- Aucun avis juridique externe n'est consigné.

### Réserves / actions

- maintenir les campagnes de qualification sur données synthétiques ;
- maintenir l'association automatique désactivée ;
- maintenir la persistance de gabarits désactivée ;
- poursuivre la documentation des éléments E.4, E.5 et E.6 ;
- réexaminer cette position avant toute ouverture d'un traitement réel.

### Décision

☒ position validée pour le projet à titre interne

### Date d'effet

05/12/2026

### Responsable du projet

Nom : PELLETIER 
Signature : Pelletier

### Date de réexamen

À la clôture d'E.4, E.5 et E.6 ou avant toute décision impliquant des photos réelles, des gabarits persistants ou une mise en production de la reconnaissance faciale.