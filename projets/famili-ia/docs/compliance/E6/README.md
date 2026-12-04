# Dossier de conformité E.6

Ce dossier rassemble les preuves, licences, analyses juridiques et autres éléments
de conformité nécessaires à la validation de l'étape E.6. Il sert au suivi
documentaire et ne constitue pas, à lui seul, une validation juridique ou une
autorisation de distribution commerciale.

## État actuel

| Élément | Statut |
|---|---|
| Dossier E.6 | À documenter |
| EdgeFace | Écarté du candidat ; droits exacts non tranchés, blocage conditionnel uniquement s'il est réintroduit |
| YuNet + SFace | Licences identifiées MIT/Apache-2.0 pour les fichiers épinglés ; aucun manquement démontré ; provenance d'entraînement incomplète = risque résiduel documenté |
| Qwen Android ciblé par le code (Q8_0 officiel) | Apache-2.0 établie pour le fichier et la révision épinglés ; téléchargement, SHA-256 local et un smoke test synthétique réussis ; notice et copie Apache-2.0 incluses dans l'APK Debug ; qualité non évaluée |
| Ancien Qwen Android Q4_K_M communautaire | Licence et droits inconnus pour l'artefact exact ; blocage limité aux anciennes versions qui le téléchargent/distribuent. Les caches préexistants ne sont ni chargés par le nouveau code ni supprimés automatiquement |
| ONNX Runtime Web 1.31.1 | Paquet MIT et licences des dépendances directes inventoriés ; quatre variantes WASM locales fingerprintées. Aucune incompatibilité identifiée dans les dépendances directes ; provenance détaillée des binaires WASM et notices de distribution restent un risque résiduel documenté |
| Préparation de l'AIPD | Dossier de saisine préparé localement, non transmis ; revue par un conseil compétent requise |
| Consentement et cycle de vie facial | Brouillon préparatoire dans [`face-data-lifecycle.md`](./Rgpd/face-data-lifecycle.md) ; portée des accords, chiffrement, clés, récupération, rotation, conservation et purge non validés et non implémentés |
| Permissions et sources photo | Pas de parcours d'analyse faciale livré ; adéquation des accès pour un futur parcours à examiner séparément |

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
- [Plan d'implémentation facial](../../architecture/face-implementation-plan.md)
- [Protocole E.4](../../validation/face-e4-protocol.md)
- [Protocole E.5](../../validation/face-e5-protocol.md)
- [Suivi de licence EdgeFace](./edgeface/edgeface-license-tracking.md)
- [Suivi de licence YuNet + SFace](./yunet-sface-license-tracking.md)
- [Licence du modèle Qwen Android](./qwen/qwen-android-license.md)
- [Brouillon de demande de confirmation de licence GGUF](./qwen/demande-confirmation-licence-gguf.md)
- [Préparation AIPD](./Rgpd/aipd-preparation.md)
- [Cycle de vie facial — brouillon](./Rgpd/face-data-lifecycle.md)
- [Dossier de saisine conseil juridique / DPO](./Rgpd/dossier-revue-conseil.md)
