# Décision de distribution — reconnaissance faciale Famili‑IA

**Statut :** décision du responsable distribution concernant la trajectoire de distribution des fonctionnalités de reconnaissance faciale de Famili‑IA. Cette décision ne constitue ni une autorisation de mise en service immédiate, ni une validation juridique, ni une conclusion de conformité.

**Date :** 07/12/2026

**Responsable distribution :**
PELLETIER Steve
Propriétaire et responsable du projet Famili‑IA

Le responsable distribution est la même personne que le propriétaire du projet
et les référents internes sécurité/protection des données. La revue de distribution
consignée ici est interne et non indépendante.

**Plateformes examinées :**

- Application Web Famili‑IA
- Application Android (Capacitor)
- Qualification E.4
- Qualification E.5
- Dossier E.6

---

# 1. Objet

Le présent document formalise la stratégie de distribution retenue pour les fonctionnalités de reconnaissance faciale de Famili‑IA.

La reconnaissance faciale constitue un objectif produit du projet.

L'objectif visé est de permettre à terme :

- l'analyse locale de photos réelles ;
- l'identification locale de personnes autorisées ;
- l'association automatique de photos selon les règles définies par le produit ;
- le stockage sécurisé de gabarits faciaux ;
- l'utilisation de ces fonctionnalités dans une version distribuée du produit.

La présente décision porte sur les conditions à réunir avant qu'une telle distribution puisse être envisagée.

---

# 2. État actuel du projet

À la date de cette décision :

- YuNet est intégré dans le projet ;
- SFace est intégré dans le projet ;
- une évaluation historique E.4 et une campagne E.5 sur données synthétiques ont
  été rapportées ; E.4 n'est pas qualifiée et E.5 dépasse certains budgets initiaux ;
- cinq passages de reprise Android et cinq passages Windows Chrome 158.0.8127.108
  ont été mesurés sur le parcours QA synthétique ; les budgets applicables aux
  mesures réalisées sont respectés, sans clôturer E.5 ni qualifier une release ;
- la reconnaissance faciale demeure dans un périmètre de qualification et d'expérimentation ;
- aucune fonctionnalité faciale n'est actuellement distribuée dans une version de référence destinée aux utilisateurs finaux ;
- aucun artefact release contenant la reconnaissance faciale n'a été identifié dans les éléments examinés.

---

# 3. Distinction des artefacts

## 3.1 Build QA E.5

Le build QA E.5 est destiné :

- aux tests techniques ;
- aux essais internes ;
- aux campagnes de qualification ;
- aux analyses de performance.

Il contient notamment :

- YuNet ;
- SFace ;
- les composants QA associés ;
- ONNX Runtime Web ;
- les outils nécessaires à la campagne E.5.

APK observé :

SHA‑256 :

`6BFA63A9F6AF83BD5130B7FB3FD97C3520E320CF0049FE85B44ACF69DA95371C`

Taille :

113 585 254 octets.

Cet artefact est un artefact de qualification.

Il ne constitue pas une release produit.

---

## 3.2 Artefacts de campagne

Les éléments suivants ont été identifiés :

### APK de pré-vol

SHA :

`D1B570…DBFEE6`

### APK utilisé pendant la campagne

SHA :

`21F224…FB0BD7`

Ces artefacts doivent être conservés comme références documentaires des campagnes réalisées.

Ils ne constituent pas des releases commerciales ou produit.

---

## 3.3 Build standard

Le build standard observé dans les vérifications antérieures ne comportait pas les composants QA ni les modèles faciaux.

Cette conclusion ne s'applique qu'à l'artefact effectivement examiné.

L'identification systématique des empreintes et manifestes devra être renforcée dans les futures versions.

---

## 3.4 Release produit

Aucune release intégrant la reconnaissance faciale n'a encore été produite, qualifiée et approuvée.

Toute release future devra être associée à :

- une version ;
- un commit ;
- une empreinte SHA‑256 ;
- un manifeste de composants ;
- un inventaire des modèles ;
- un inventaire des runtimes ;
- les notices applicables ;
- les licences applicables ;
- les validations requises par E.4, E.5 et E.6.

---

# 4. Vision de distribution

La reconnaissance faciale fait partie de la cible produit de Famili‑IA.

La stratégie retenue n'est pas d'abandonner cette fonctionnalité mais de la distribuer uniquement lorsqu'elle sera :

- qualifiée ;
- documentée ;
- sécurisée ;
- gouvernée ;
- rattachée à un artefact de distribution identifié.

La distribution d'une version intégrant :

- les associations automatiques ;
- les gabarits persistants ;
- les mécanismes de reconnaissance faciale ;

reste un objectif du projet.

Cette distribution n'est simplement pas encore prête à être autorisée à la date de cette décision.

Pendant les travaux de qualification E.4/E.5, l'orientation écrite du propriétaire
limite les sorties aux candidats non nominatifs et aux mesures agrégées. Aucun nom
ni association `face-match` n'est persisté (FACE-029). Cette contrainte ne décide
pas à elle seule du comportement produit après qualification.

---

# 5. Conditions de distribution d'une version avec reconnaissance faciale

Avant toute distribution d'une version intégrant la reconnaissance faciale, les conditions suivantes devront être satisfaites :

## Qualification

- clôture E.4 ;
- clôture E.5 ;
- clôture E.6.

## Produit

- comportement documenté ;
- flux utilisateur documentés ;
- règles d'association documentées.

## Sécurité

- architecture du coffre définie ;
- stratégie de gestion des clés définie ;
- stratégie de purge définie ;
- stratégie de conservation définie ;
- validation sécurité réalisée.

## Protection des données

- décisions documentées ;
- responsabilités documentées ;
- conditions de traitement clairement établies.

## Distribution

- release identifiée ;
- manifeste complet disponible ;
- inventaire complet des composants ;
- notices réunies ;
- licences vérifiées.

---

# 6. Licences et composants

Les licences suivantes ont été identifiées dans le cadre du projet :

- YuNet ;
- SFace ;
- Qwen Q8_0 ;
- ONNX Runtime Web.

Les vérifications finales devront toutefois être réalisées sur les artefacts effectivement distribués.

La présence d'un composant dans un build QA ne signifie pas automatiquement sa présence dans une release.

La question du modèle communautaire Q4_K_M demeure indépendante du périmètre actuellement retenu.

---

# 7. Décision de distribution

Décision retenue :

☒ GO sous conditions pour la poursuite du développement, de la qualification et de la préparation à la distribution

Cette décision signifie que :

- le développement de la reconnaissance faciale peut se poursuivre ;
- les travaux de qualification peuvent se poursuivre ;
- les travaux de sécurisation peuvent se poursuivre ;
- la préparation d'une future release intégrant la reconnaissance faciale est approuvée.

Cette décision ne constitue pas encore :

- une mise en service ;
- une validation réglementaire ;
- une autorisation de distribution de la fonctionnalité faciale.

Une décision spécifique sera prise lorsque les prérequis E.4, E.5 et E.6 seront satisfaits.

---

# 8. Réserves et actions ouvertes

Les points suivants restent à traiter :

- clôture E.4 ;
- clôture E.5 ;
- clôture E.6 ;
- qualification des mécanismes de stockage persistant ;
- qualification du coffre biométrique ;
- qualification de la gestion des clés ;
- création d'un artefact release identifiable ;
- vérification finale des licences et notices de la release.

---

# 9. Validation

Responsable distribution :

PELLETIER Steve

Fonction :

Propriétaire du projet Famili‑IA

Décision :

☒ GO sous conditions

Date :

07/12/2026

Signature :

PELLETIER Steve

---

# 10. Date de réexamen

Une nouvelle revue de distribution devra être réalisée :

- avant toute mise en service de la reconnaissance faciale ;
- avant toute activation des associations automatiques ;
- avant toute activation d'un stockage persistant de gabarits ;
- avant toute release contenant les fonctionnalités faciales ;
- ou lors de la clôture des lots E.4, E.5 et E.6.