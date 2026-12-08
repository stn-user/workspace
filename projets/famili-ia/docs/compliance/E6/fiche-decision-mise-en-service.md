# Fiche de décision E.6 — mise en service

**Version :** candidate 0.1 — 7 décembre 2026  
**Statut :** fiche globale candidate, non remplie. Des décisions internes
distinctes du propriétaire sont déjà consignées dans le dossier, mais aucune
décision globale de mise en service n'est rendue. Cette fiche n'est ni un avis
juridique, ni une conclusion de conformité, ni une autorisation de traitement.

Les décisions internes et positions à examiner sont répertoriées dans le [dossier E.6](./README.md) :
[propriétaire du projet](./decision-proprietaire-famili-ia-2026-12.md),
[protection des données](./decision-protection-donnees-famili-ia.md),
[sécurité](./decision-securite-reconnaissance-faciale.md) et
[distribution](./decision-distribution-faciale.md). Elles ont le même décideur ;
elles ne sont pas des revues indépendantes et ne remplacent pas cette décision
globale.

## 1. Identification et périmètre

| Champ | À renseigner / état connu |
|---|---|
| Identifiant de décision | À renseigner |
| Finalité et flux examinés | Traitement facial local Famili-IA; préciser le flux/version effectivement soumis |
| Pays et population visés | Cadrage produit rapporté : application commerciale grand public France/UE; à confirmer pour la version examinée |
| Plateformes | Windows et Android d'entrée de gamme (4 Go) dans le cadrage produit; indiquer les plateformes réellement incluses dans cette décision |
| Sources photo couvertes | À renseigner; ne pas présumer que les connecteurs cloud sont autorisés pour un flux facial |
| Version applicative / commit | À renseigner; ne pas déduire le commit de l'APK seul |
| Date de décision / date de réexamen | À renseigner |

## 2. Versions et artefacts concernés

Référencer les empreintes exactes examinées et distinguer build standard, QA et
release. Ne pas assimiler un APK Debug QA à une distribution commerciale.

| Artefact | Version / SHA-256 connu | Statut et réserve |
|---|---|---|
| APK QA E.5 de pré-vol | `D1B570…DBFEE6` | Artefact Debug QA, conservé localement; distinct de l'APK de campagne |
| APK QA E.5 de campagne | `21F224…FB0BD7` | Le compte rendu indique qu'il était installé; copie locale retrouvée et empreinte vérifiée, sans inspection directe de l'appareil dans cette revue |
| APK QA courant | 113 585 254 octets; `6BFA63A9F6AF83BD5130B7FB3FD97C3520E320CF0049FE85B44ACF69DA95371C` | Présent à la sortie Debug; contient les actifs QA YuNet/SFace et ONNX WASM; ce n'est pas une release |
| YuNet | `face_detection_yunet_2023mar.onnx`; SHA-256 `8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4` | Licence MIT identifiée dans le suivi; distribution à valider pour l'artefact exact |
| SFace | `face_recognition_sface_2021dec.onnx`; SHA-256 `0ba9fbfa01b5270c96627c4ef784da859931e02f04419c829e83484087c34e79` | Licence Apache-2.0 identifiée dans le suivi; provenance d'entraînement incomplète |
| ONNX Runtime Web | Version `1.31.1`; artefact WASM exact à inventorier selon le paquet | Licence du paquet et dépendances directes documentées; notices/provenance des composants WASM restent à compléter pour toute distribution concernée |
| Qwen Android | Q8_0 officiel, révision `90862c4b9d2787eaed51d12237eafdfe7c5f6077` | Apache-2.0 identifiée pour l'artefact exact; Q4_K_M communautaire ancien reste distinct et non qualifié |
| Release produit | Aucun artefact release identifié dans les sorties examinées | Nom, version, empreinte et manifestes de distribution à renseigner avant décision de distribution |

Les hashes d'APK abrégés ci-dessus renvoient aux valeurs complètes consignées dans
le protocole E.5 et dans les noms des archives QA locales. Cette fiche ne contient
aucune photo, annotation nominative, identité, jeton ou gabarit facial.

## 3. État des preuves et réserves

| Domaine | Niveau de preuve | Référence / réserve |
|---|---|---|
| Corpus historique E.4 | Partiellement établi | Les 27 JPG actuels et leurs copies de revue correspondent par SHA-256; le manifeste historique des exécutions n'est pas retrouvé. Les 2 MOV étaient volontairement hors périmètre. |
| Annotations et adjudication | Partiellement établi / non retrouvé | Revue indépendante retrouvée; annotations initiales absentes et modèle de ground truth finale vierge. |
| Autorisations du corpus | Non retrouvé dans les pièces examinées | Le plan rapporte un corpus autorisé; aucun justificatif d'autorisation retrouvé. |
| Résultats E.4 | Rapportés | Mesures historiques agrégées, sans scripts ni exports bruts permettant leur reproduction indépendante. |
| Résultats E.5 | Rapportés, E.5 ouverte | Les cinq passages historiques restent évalués aux seuils initiaux. Cinq passages de reprise Android et cinq sous Windows Chrome 158.0.8127.108 respectent les budgets applicables mesurés sur QA synthétique. Les requêtes Windows interceptées, la capture réseau système et la coactivité OCR/Qwen restent à examiner; voir le protocole E.5 et les manifestes de campagne locaux. |
| Parcours applicatif facial | Non livré en mode produit standard | Le mode QA E.5 est distinct; association automatique désactivée par défaut et magasin actuellement volatil. |
| Coffre et purge | Non validés pour le produit | Un prototype Android AES-256-GCM/Keystore existe mais n'est pas raccordé ni vérifié sur appareil ; aucune purge biométrique n'est intégrée au parcours produit. |
| Licences et distribution | Partiellement établies | Licences exactes YuNet/SFace et Qwen Q8_0 documentées; inventaire/notices de composants WASM et artefact release à compléter. |
| AIPD et revue | Non achevées / non transmises | Des positions internes sont signées par le propriétaire, qui cumule plusieurs fonctions ; aucune décision globale ni revue indépendante n'est consignée. La saisine juridique reste un brouillon. |

## 4. Volets de décision globale

Chaque responsable renseigne son périmètre, les preuves examinées, ses réserves
et sa décision. Le propriétaire cumule actuellement les fonctions internes
produit, sécurité, protection des données et distribution. Ses volets ne sont
donc pas indépendants. Les champs ci-dessous concernent cette décision globale et
restent à compléter; ils ne doivent pas être présentés comme une validation
externe.

### Responsable produit

- Nom / fonction / organisation :
- Périmètre produit examiné :
- Réserves et conditions :
- Décision : ☐ non rendue ☐ go ☐ go sous conditions ☐ no-go
- Date / signature :

### Responsable sécurité

- Nom / fonction / organisation :
- Menaces, protections, clés, accès, conservation et purge examinés :
- Réserves et actions bloquantes :
- Décision : ☐ non rendue ☐ go ☐ go sous conditions ☐ no-go
- Date / signature :

### Protection des données / fonction DPO assumée en interne

- Nom / fonction / organisation :
- Fonction assumée par le propriétaire du projet; revue indépendante : ☐ oui ☒ non
- Documents et flux examinés :
- Questions ou réserves à instruire :
- Position / statut : ☐ non rendue ☐ observations jointes
- Date / signature :

### Conseil juridique

- Nom / fonction / organisation :
- Questions, hypothèses et versions examinées :
- Avis écrit joint / référence :
- Réserves et conditions :
- Avis / statut : ☐ non rendu ☐ avis joint
- Date / signature :

### Responsable distribution

- Nom / fonction / organisation :
- Plateformes, artefacts, licences, notices et versions examinés :
- Réserves et actions bloquantes :
- Décision : ☐ non rendue ☐ go ☐ go sous conditions ☐ no-go
- Date / signature :

## 5. Décision de mise en service

- Résultat global : ☐ non rendu ☐ go ☐ go sous conditions ☐ no-go
- Artefacts et versions couverts :
- Conditions préalables :
- Réserves acceptées et responsable de leur suivi :
- Date d'effet / date de réexamen :
- Événements imposant une nouvelle revue (changement de flux, modèle, permissions,
  stockage, plateforme, artefact ou finalité) :

Les décisions séparées du propriétaire ne préremplissent pas les cases de cette
fiche. Tant que le périmètre, les preuves, les réserves et le résultat global ne
sont pas consignés ici, la décision de mise en service reste non rendue.
