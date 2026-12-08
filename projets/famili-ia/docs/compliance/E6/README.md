# Dossier de conformité E.6

Ce dossier rassemble les preuves, licences, analyses juridiques et autres éléments
de conformité nécessaires à la validation de l'étape E.6. Il sert au suivi
documentaire et ne constitue pas, à lui seul, une validation juridique ou une
autorisation de distribution commerciale.

## État actuel

| Élément | Statut |
|---|---|
| Dossier E.6 | Version candidate ; plusieurs décisions internes sont signées par le propriétaire, qui cumule les rôles projet, sécurité, protection des données et distribution. Aucune décision globale de mise en service n'est consignée ; ces revues internes ne sont pas indépendantes. |
| EdgeFace | Écarté du candidat ; droits exacts non tranchés, blocage conditionnel uniquement s'il est réintroduit |
| YuNet + SFace | Licences identifiées MIT/Apache-2.0 pour les fichiers épinglés ; aucun manquement démontré ; provenance d'entraînement incomplète = risque résiduel documenté |
| Qwen Android ciblé par le code (Q8_0 officiel) | Apache-2.0 établie pour le fichier et la révision épinglés ; téléchargement, SHA-256 local et un smoke test synthétique réussis ; notice et copie Apache-2.0 incluses dans l'APK Debug ; qualité non évaluée |
| Ancien Qwen Android Q4_K_M communautaire | Licence et droits inconnus pour l'artefact exact ; blocage limité aux anciennes versions qui le téléchargent/distribuent. Les caches préexistants ne sont ni chargés par le nouveau code ni supprimés automatiquement |
| ONNX Runtime Web 1.31.1 | Paquet MIT et licences des dépendances directes inventoriés ; quatre variantes WASM locales fingerprintées. Aucune incompatibilité identifiée dans les dépendances directes ; provenance détaillée des binaires WASM et notices de distribution restent un risque résiduel documenté |
| Préparation de l'AIPD | Dossier de saisine préparé localement, non transmis ; le propriétaire assume la fonction interne de protection des données. Aucune revue indépendante ni analyse juridique externe n'est consignée. |
| Consentement et cycle de vie facial | Brouillon préparatoire dans [`face-data-lifecycle.md`](./Rgpd/face-data-lifecycle.md) ; fournisseur Android AES-256-GCM/Keystore prototype présent mais non raccordé, non vérifié sur appareil et non validé ; portée des accords, rotation/révocation, conservation et purge restent ouverts |
| Recueil individuel pour nouvelle E.4 | Le propriétaire rapporte des formulaires signés V1.0 distincts des modèles v0.3 et P01–P05 du dépôt, ainsi qu'une archive chiffrée ; contenu et portée non examinés. Aucun mineur n'est déclaré dans ce corpus ; le processus pour de futurs participants mineurs reste ouvert. |
| Parcours et sources photo | Aucun parcours facial dans le produit standard ; un parcours QA E.5 distinct est intégré et limité aux fixtures synthétiques documentées. Les permissions et sources d'un futur parcours produit restent à examiner. |

## Niveaux de preuve

- **Établi** : constat direct dans une pièce ou un artefact identifié.
- **Partiellement établi** : une partie de la chaîne est vérifiée, mais le lien
  complet ou une preuve requise manque.
- **Rapporté** : valeur ou événement décrit dans un document, sans pièces brutes
  suffisantes pour le reproduire indépendamment.
- **Non retrouvé** : absent des emplacements examinés ; cela ne prouve pas qu'il
  n'existe pas ailleurs.

## État des preuves E.4/E.5 — 8 décembre 2026

| Élément | Niveau | État vérifié / réserve |
|---|---|---|
| Corpus E.4 | Partiellement établi | 27 JPG actuels et 27 copies de revue retrouvés ; correspondances SHA-256 une-à-une établies. Cela prouve l'identité des copies de revue avec les fichiers actuels, pas l'identité avec chaque entrée d'exécution historique. Les 2 MOV étaient volontairement exclus du périmètre JPG : leur absence n'est pas un écart. |
| Nouveau corpus E.4 | Rapporté, cohérent arithmétiquement | Le propriétaire explique l'écart avec l'ancien jeu actif de 24 photos (18 Face, 6 NoFace) par 3 ajouts : 2 Face et 1 NoFace. Jeu courant déclaré : 27 photos (20 Face, 34 occurrences de visages, 7 NoFace). L'ancien décompte de 25 bruts incluait une photo exclue. Le dossier local doit être aligné sur les 27 photos ou toute exclusion documentée. Les formulaires V1.0 sont rapportés comme couvrant la détection sur la photo inconnue, mais n'ont pas été examinés. |
| Revue indépendante | Établi pour les pièces retrouvées | Feuille de revue remplie et synthèse de 27 lignes présentes. La synthèse rapporte 17/27 accords de comptage, 21/27 accords de présence, 25 paires de boîtes et 2 paires à IoU ≥ 0,5. |
| Annotations nouvelles / adjudication | Rapportées, non vérifiées | Le propriétaire indique que la nouvelle annotation contient `person_id` pour chacune des 34 boîtes Face, sans valeur manquante, ce qui résout au niveau du schéma l'ambiguïté multi-visages décrite auparavant. Le fichier n'a pas été inspecté ; l'alignement des codes et rôles avec le registre d'autorisations reste à vérifier localement. Un annotateur a fait un contrôle de cohérence avec ce registre, sans revue indépendante. Les groupes de prises de vue sont estimés. Les copies d'annotations et d'autorisations ont été sorties du dépôt selon le propriétaire, et leur absence à leurs anciens chemins est vérifiée. |
| Provenance / autorisations historiques | Non retrouvées dans le dossier examiné | Aucun justificatif historique ni manifeste contemporain trouvé pour les anciennes exécutions. Le propriétaire a donné le 7 décembre son accord interne pour préparer une recette locale sur les 27 JPG si nécessaire ; cet accord ne prouve pas l'autorisation des personnes représentées. Le fichier `E4-review-owner-key-20261202.csv` existe mais son contenu n'a pas été inspecté et n'est pas compté comme preuve d'autorisation. |
| Autorisations du nouveau corpus | Rapportées, non vérifiées | Le propriétaire rapporte des formulaires signés et des tables complétées dans une archive chiffrée ; aucun document ni contenu de l'archive n'a été examiné. Le processus relatif aux personnes mineures reste à établir. |
| Résultats historiques E.4 | Rapportés | Métriques agrégées reprises dans le plan et la fiche YuNet/SFace; script, journaux et exports détaillés des exécutions historiques non retrouvés. Le script actuellement versionné ne traite que des données synthétiques. |
| Résultats E.5 | Campagnes de reprise rapportées; critères mesurés dans les budgets révisés; E.5 reste ouverte | La campagne initiale conserve son verdict historique aux seuils d'origine. Cinq passages de reprise sur Tab A8 et cinq sous Windows Chrome 158.0.8127.108, sur QA et fixtures synthétiques, respectent les budgets applicables aux mesures réalisées. Les requêtes Windows interceptées, l'absence de capture paquet/système et la coactivité OCR/Qwen restent à examiner. Résumés et manifestes SHA-256 : `%LOCALAPPDATA%\FamiliIA\face-e5-campaign\2026-12-07\`. |

### Artefacts Android examinés en lecture seule

Le build standard vérifié le 4 décembre est distinct du mode QA E.5. Le script
[`build-android-e5-qa.ps1`](../../../scripts/build-android-e5-qa.ps1) génère
intentionnellement un APK Debug QA avec le worker, les modèles YuNet/SFace et
ONNX Runtime Web. L'APK QA courant observé le 6 décembre mesure 113 585 254 octets,
SHA-256 `6BFA63A9F6AF83BD5130B7FB3FD97C3520E320CF0049FE85B44ACF69DA95371C`.
Il contient notamment YuNet, SFace, leurs fichiers de licence, le module QA et
`ort-wasm-simd-threaded.jsep.wasm`. **Il ne s'agit pas d'un artefact release.**

Le rapport E.5 identifie l'APK pré-vol par `D1B570…DBFEE6` et l'APK de campagne
installé par `21F224…FB0BD7`; les deux copies archivées ont été retrouvées. Ces
empreintes désignent des builds distincts et ne doivent pas être confondues avec
l'APK QA courant `6BFA…`. Aucun APK release n'a été retrouvé dans les sorties
examinées. Les vérifications antérieures d'absence des modèles/WASM décrivent le
build standard alors inspecté et ne décrivent pas ce paquet QA.

Le [protocole E.5](../../validation/face-e5-protocol.md) consigne les résultats et
les limites de la campagne. Les identités d'artefacts n'établissent ni une
distribution commerciale ni une validation de sécurité.

## Classement des points ouverts

- **Blocage de livraison d'un artefact** uniquement si sa licence ou ses droits de
  redistribution sont inconnus, si ses obligations sont incompatibles avec l'usage
  prévu, ou si une violation potentielle est identifiée. Ce statut ne signifie pas
  qu'une violation est déjà démontrée.
- **Risque résiduel documenté** si une licence est identifiée et qu'aucune violation
  n'est démontrée, mais qu'une preuve complémentaire manque (par exemple provenance
  des données d'entraînement ou inventaire détaillé des notices). Ce manque, seul,
  ne bloque pas la livraison.
- Les décisions AIPD, consentement, sécurité et permissions sont des **préalables
  distincts au traitement biométrique réel** ; elles ne sont pas requalifiées en
  blocages de licence et restent à valider avant toute donnée réelle.

## Checklist E.6

- [ ] Documenter la version exacte, la provenance et l'empreinte des modèles et outils évalués.
- [ ] Établir la licence applicable à chaque fichier exact et les droits de redistribution commerciale.
- [x] Pour la cible Android `Qwen3-1.7B-Q8_0.gguf` à la révision `90862c4b9d2787eaed51d12237eafdfe7c5f6077`, vérifier le README, le LICENSE Apache-2.0 du même dépôt/révision, le nom du fichier, la taille et le SHA-256 publié ; voir le [suivi Qwen](./qwen/qwen-android-license.md). Cette case ne clôt pas l'inventaire des autres artefacts ni les risques liés aux copies héritées du Q4_K_M.
- [ ] Recenser les composants distribués, leurs licences et les notices nécessaires.
- [x] Décrire le traitement envisagé et les personnes concernées, notamment les mineurs et les visiteurs (préparation dans [`aipd-preparation.md`](./Rgpd/aipd-preparation.md), non validée juridiquement).
- [ ] Faire examiner les obligations applicables et préparer l'AIPD avec un conseil compétent.
- [ ] Documenter les décisions relatives au consentement, au stockage, à la protection, à la conservation et à la suppression.
- [ ] Consigner une décision pour chaque modèle et chaque point de conformité avant de clore E.6.

La [fiche candidate de décision de mise en service E.6](./fiche-decision-mise-en-service.md)
sépare les champs de décision globale. Les décisions internes produit, sécurité,
protection des données et distribution déjà signées sont prises par le même
propriétaire ; elles ne constituent pas des revues indépendantes ni une décision
globale de mise en service.

## Décisions internes consignées et portée

Les documents suivants portent des décisions ou positions internes signées par le
propriétaire du projet. Il assume plusieurs fonctions dans ce projet ; aucune
revue indépendante n'est attestée et la qualification juridique des rôles n'est
pas évaluée ici.

- [Décision du propriétaire du projet](./decision-proprietaire-famili-ia-2026-12.md) — conditions produit et maintien des verrous.
- [Position interne de protection des données](./decision-protection-donnees-famili-ia.md) — le propriétaire assume cette fonction ; pas d'avis externe.
- [Décision sécurité interne](./decision-securite-reconnaissance-faciale.md) — même signataire que le propriétaire ; non indépendante.
- [Décision de distribution](./decision-distribution-faciale.md) — GO conditionnel pour poursuivre la préparation, pas pour distribuer une release faciale.

## Vérifications documentaires — 3 décembre 2026

- Les deux fichiers ONNX présents dans `tests/fixtures/face-models/` ont été hachés localement : YuNet (`8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4`, 232 589 octets) et SFace (`0ba9fbfa01b5270c96627c4ef784da859931e02f04419c829e83484087c34e79`, 38 696 353 octets) correspondent aux empreintes consignées dans leurs fiches et le README des fixtures. Cela vérifie ces copies de test, pas les droits sur les données d'entraînement ni une distribution produit.
- `ModelDownloader.java` épingle le GGUF Qwen Android à une révision, une taille et un SHA-256 ; le téléchargement vérifie l'empreinte avant publication dans le stockage privé de l'application. La fiche de licence confirme qu'aucune licence explicite n'a été retrouvée pour ce fichier communautaire exact ; l'Apache-2.0 du modèle source ne suffit pas à conclure pour cette quantification.
- La cible Qwen Android Q8_0 officielle a été vérifiée sur les pages Hugging Face épinglées à la révision `90862c4b9d2787eaed51d12237eafdfe7c5f6077` : le README déclare Apache-2.0, le LICENSE correspondant contient le texte Apache-2.0, et la page du GGUF publie la taille 1 834 426 016 octets et le SHA-256 `061b54daade076b5d3362dac252678d17da8c68f07560be70818cace6590cb1a`. Le fichier a été téléchargé sur Galaxy Tab A8, son empreinte locale correspond et un smoke test synthétique après optimisation a produit une réponse Qwen avec citation littérale. La latence exacte et le pic mémoire ne sont pas mesurés ; la pression mémoire reste élevée et la qualité du modèle n'est pas évaluée. Les anciens caches Q4_K_M sont conservés sans être chargés par le code actuel. Les attributions de distribution restent à fournir.
- Le lockfile déclare MIT pour `onnxruntime-web@1.31.1`. Les composants tiers/notices du WASM restent à établir ; en l'absence de licence incompatible ou de violation identifiée, c'est un risque résiduel documentaire, pas un blocage de livraison. Aucun runtime ni poids facial n'est déclaré comme intégré au parcours produit dans cette vérification.
- Les portées actuellement déclarées sont Google Web `drive.file`, Google Android `drive.readonly`, Microsoft `Files.Read`, et Dropbox `files.metadata.read` + `files.content.read`. L'accès Google Android est plus large que la portée Web et mérite une revue avant tout usage photo facial. Ces portées de connecteur ne valent pas opt-in biométrique. Aucun octet photo n'est actuellement routé vers le prototype facial.
- Le manifeste source de l'application ne déclare pas de `uses-permission` direct. Vérification complémentaire du 4 décembre 2026 : `aapt dump permissions` sur l'APK Debug présent indique `INTERNET`, `ACCESS_NETWORK_STATE` et la permission interne `DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION` ; aucune permission générale d'accès aux photos ou à la caméra n'y apparaît. Cela décrit cet APK seulement et ne valide pas les permissions requises par un futur parcours facial.

## Inventaire local ONNX Runtime Web — 4 décembre 2026

L'installation locale contient `onnxruntime-web@1.31.1` (MIT). Les versions et licences des dépendances directes ci-dessous correspondent au `package-lock.json` :

| Dépendance directe | Version | Licence déclarée |
|---|---:|---|
| `onnxruntime-common` | 1.31.1 | MIT |
| `flatbuffers` | 25.9.23 | Apache-2.0 |
| `guid-typescript` | 1.0.9 | ISC |
| `long` | 5.3.2 | Apache-2.0 |
| `platform` | 1.3.6 | MIT |
| `protobufjs` | 7.6.6 | BSD-3-Clause |

Les quatre artefacts WASM présents sous `onnxruntime-web/dist/` ont été identifiés et hachés localement :

| Artefact | Octets | SHA-256 |
|---|---:|---|
| `ort-wasm-simd-threaded.wasm` | 14 848 852 | `4b884c203b0fa48d057be3332c65513ff85aa3c5bddd6946acc0fab7ecda001d` |
| `ort-wasm-simd-threaded.asyncify.wasm` | 28 747 738 | `ca319e9539cd0f1e291cf56074760121eaf39650f5dbf84b6e52c07f4b2944ec` |
| `ort-wasm-simd-threaded.jsep.wasm` | 29 520 971 | `5ab8361783822d02a57d1e97cf2514bceb451a628f2b29ae0d7b6e618201ff8f` |
| `ort-wasm-simd-threaded.jspi.wasm` | 17 920 659 | `b89a3efceeb6df2ba29a66fef59f48fd7b7c22a62af54c3cfe05e63863a07fd5` |

Aucune incompatibilité n'a été identifiée parmi le paquet et ses dépendances directes inventoriées. L'inspection des noms d'entrées de l'APK Debug n'a trouvé aucun de ces artefacts WASM ; leur présence dans l'installation npm locale ne prouve donc pas leur distribution dans l'APK examiné. La provenance détaillée du contenu éventuellement incorporé aux binaires WASM et l'inventaire complet des composants/notices distribués restent à confirmer. En l'absence de preuve d'incompatibilité ou de violation, ce manque complémentaire reste un risque résiduel documenté, pas un blocage établi. La checklist globale des composants distribués demeure ouverte.

## Dossiers de suivi

- [Registre versionné des décisions faciales](../../architecture/face-decision-register.md)
- [Plan d'implémentation facial](../../../DEVELOPPEMENT_PLAN.md)
- [Protocole E.4](../../validation/face-e4-protocol.md)
- [Protocole E.5](../../validation/face-e5-protocol.md)
- [Suivi de licence EdgeFace](./edgeface/edgeface-license-tracking.md)
- [Suivi de licence YuNet + SFace](./yunet-sface-license-tracking.md)
- [Licence du modèle Qwen Android](./qwen/qwen-android-license.md)
- [Brouillon de demande de confirmation de licence GGUF](./qwen/demande-confirmation-licence-gguf.md)
- [Préparation AIPD](./Rgpd/aipd-preparation.md)
- [Fiche d'information et de recueil du consentement E.4 — brouillon](./Rgpd/fiche-information-consentement-e4.md)
- [Cycle de vie facial — brouillon](./Rgpd/face-data-lifecycle.md)
- [Dossier de saisine conseil juridique / DPO](./Rgpd/dossier-revue-conseil.md)
