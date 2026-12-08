# Décision du propriétaire du projet Famili‑IA

**Statut :** décision du propriétaire du projet.

**Date :** 05/12/2026  
**Décideur :** Propriétaire et responsable du projet Famili‑IA  
**Version examinée :** Dossier E.4, E.5 et E.6 au 05/12/2026

---

## Objet

Formaliser la position produit concernant les fonctionnalités de reconnaissance faciale de Famili‑IA.

Cette décision :

- ne constitue pas un avis juridique ;
- ne constitue pas une validation de sécurité ;
- ne constitue pas une validation DPO ;
- ne constitue pas une déclaration de conformité réglementaire.

Elle exprime uniquement la décision produit du propriétaire du projet à la date indiquée.

---

## État du projet

À la date de cette décision :

- la détection faciale locale est implémentée ;
- la reconnaissance faciale locale basée sur YuNet et SFace est implémentée ;
- l'exécution Android et WebView a été démontrée ;
- les campagnes de qualification E.4, E.5 et E.6 ne sont pas clôturées ;
- l'association automatique est désactivée ;
- la persistance de gabarits faciaux est désactivée ;
- aucun parcours produit standard n'active actuellement la reconnaissance faciale ;
- les traitements réalisés dans E.5 ont été limités à des données synthétiques.

Le corpus historique E.4 est partiellement requalifié :

- les 27 JPG utilisés dans la revue ont été retrouvés ;
- les copies de revue ont été retrouvées ;
- les correspondances SHA‑256 sont établies ;
- les MOV initialement présents étaient volontairement hors périmètre ;
- les annotations initiales complètes ne sont pas retrouvées ;
- les justificatifs d'autorisation du corpus ne sont pas retrouvés ;
- l'adjudication finale n'est pas établie.

Aucune de ces constatations ne vaut validation ou régularisation de l'usage passé du corpus.

---

## Décisions

### D‑01 — Utilisation de photos réelles

Aucune photo réelle ne sera utilisée dans une fonctionnalité produit de reconnaissance faciale tant que :

- E.4 n'est pas clôturée ;
- E.5 n'est pas clôturée ;
- E.6 n'est pas clôturée ;
- les validations humaines prévues dans E.6 ne sont pas obtenues.

Toute campagne future utilisant des données réelles constitue un projet distinct devant faire l'objet de prérequis, d'autorisations et de validations documentées avant son exécution.

---

### D‑02 — Association automatique

La décision FACE‑015 demeure l'orientation produit retenue.

Toutefois :

- l'association automatique reste désactivée ;
- aucune fonctionnalité produit ne doit aujourd'hui reposer sur cette capacité ;
- aucune association ne doit être considérée comme qualifiée ou autorisée.

Son activation éventuelle dépend :

- de la clôture d'E.4 ;
- de la clôture d'E.5 ;
- de la clôture d'E.6 ;
- d'une décision explicite ultérieure du propriétaire du projet.

Les associations `face-match` restent distinctes des annotations manuelles.

Leur persistance définitive, leur impact sur la recherche et leur comportement utilisateur restent à décider.

---

### D‑03 — Stockage de gabarits faciaux

Aucun stockage persistant de gabarit facial n'est autorisé à ce jour.

Toute fonctionnalité nécessitant :

- une persistance ;
- un historique ;
- un coffre ;
- une récupération ;
- une synchronisation ;

reste hors du périmètre actuellement approuvé.

Une décision distincte devra être prise après :

- définition de l'architecture du coffre ;
- définition de la gestion des clés ;
- définition des mécanismes de rétention ;
- définition des mécanismes de révocation ;
- définition des mécanismes de purge ;
- validation des mesures de sécurité associées.

---

### D‑04 — Mise en production

Aucune fonctionnalité de reconnaissance faciale n'est autorisée à la mise en production.

Les artefacts actuellement disponibles ont pour objectif :

- la recherche ;
- l'expérimentation ;
- la qualification ;
- les campagnes de test.

Une éventuelle mise en production devra faire l'objet :

- d'une décision produit explicite ;
- d'une revue sécurité ;
- d'une revue de protection des données ;
- d'une revue de distribution ;
- d'un examen des artefacts exacts concernés.

---

### D‑05 — Distinction entre qualification et produit

Les résultats historiques E.4 sont exploratoires et non reproductibles avec les
pièces actuellement retrouvées. La campagne E.5 démontre un parcours QA intégré
sur données synthétiques dans son périmètre documenté, mais dépasse certains
budgets initiaux. E.6 est un dossier de décision, pas une démonstration technique.

Ces éléments :

- ne constituent pas une autorisation d'usage produit ;
- ne constituent pas une validation réglementaire ;
- ne constituent pas une validation de sécurité.

La qualification technique demeure distincte de toute décision de mise en service.

---

## Réserves

Les points suivants restent ouverts :

- récupération éventuelle des annotations initiales du corpus E.4 ;
- récupération éventuelle des justificatifs d'autorisation du corpus E.4 ;
- adjudication finale des désaccords E.4 ;
- décision finale sur le budget E.5 ;
- identification d'un artefact Release officiel ;
- définition du coffre et de la gestion des clés ;
- validations humaines prévues dans le dossier E.6.

---

## Validation

- Décision : ☒ approuvée sous conditions

### Conditions

- reconnaissance faciale maintenue hors du parcours produit standard ;
- absence de persistance de gabarits ;
- absence d'association automatique active ;
- absence de traitement de photos réelles dans une fonctionnalité produit ;
- maintien des barrières E.4, E.5 et E.6 jusqu'à leur clôture.

### Date d'effet

05/12/2026

### Signature du propriétaire du projet

Nom : PELLETIER 

Signature : Pelletier

### Date de réexamen

À la clôture d'E.4, E.5 et E.6 ou avant toute décision de mise en production de la reconnaissance faciale.

---

## Complément de décision proposé — 7 décembre 2026

Les éléments ci-dessous consignent les orientations communiquées par le
propriétaire le 7 décembre 2026. **Statut documentaire :** addendum à confirmer et
à signer avant de le considérer comme une décision formelle.

### D‑06 — Recette locale E.4

Le propriétaire autorise la préparation d'une nouvelle recette locale sur le
périmètre des 27 JPG retrouvés si les preuves historiques manquent. Cette
autorisation interne ne prouve pas les droits ou autorisations des personnes
représentées et ne vaut pas avis juridique. Avant toute lecture ou analyse,
confirmer les prérequis applicables, l'adéquation du corpus au protocole et les
autorisations pertinentes. Conserver intactes toutes les pièces historiques ;
ne placer aucune photo ni table nominative dans le dépôt.

### D‑07 — Nouvelle campagne E.5

Les résultats mesurés sur la Galaxy Tab A8 4 Go conduisent le propriétaire à
considérer les objectifs initiaux de latence comme inatteignables avec la
configuration testée. Ce constat porte sur la configuration et le protocole
initiaux ; les résultats correspondants sont conservés sans modification. Les
budgets de reprise sont ensuite approuvés dans la mise à jour ci-dessous.

**Mise à jour du 7 décembre 2026 :** le propriétaire approuve pour les campagnes
de reprise les budgets consignés dans le protocole E.5 : médiane du lot de 50
≤60 s, aucun passage valide >75 s, préparation froide ≤8 s et fluidité
p95 ≤50 ms, maximum ≤500 ms, aucun intervalle >1 000 ms. Les seuils initiaux et
leur verdict historique ne sont pas recalculés. Cinq passages Android et cinq
passages Windows Chrome 158.0.8127.108 ont été mesurés sur QA synthétique et
respectent les budgets applicables aux critères mesurés. E.5 reste ouverte pour
la revue réseau, la preuve système et les critères de coactivité restants ; ce
résultat n'autorise ni données réelles ni mise en production.

### D‑08 — Fonctions cumulées et sorties de qualification

Le propriétaire indique assumer les fonctions internes de responsable de projet,
sécurité, protection des données et conformité. Cette revue par une seule
personne n'est pas indépendante et ne constitue pas une qualification juridique
de ces rôles.

Pendant les travaux de qualification E.4/E.5, seules des propositions non
nominatives et des mesures agrégées sont produites. Aucun nom ni association
`face-match` n'est persisté. Toute décision sur le comportement produit après
qualification fera l'objet d'un arbitrage ultérieur (FACE-029).
