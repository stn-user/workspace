# Matrice de compatibilité initiale — IA locale Android (Phase 7bis)

**État : mesures initiales du 11 décembre, complétées par un run exploratoire le 13 décembre et une
comparaison de modèles le 14 décembre 2026.**
La Phase 7bis reste ouverte. Aucun appareil n'est certifié par ce document et les mesures exploratoires ne
remplacent pas la qualification locale du produit.

## Périmètre et limites

- Deux appareils physiques ont des résultats de portée différente : Galaxy Tab A8 (SM-X200, Android 14,
  arm64-v8a, 3,40 Gio rapportés), mesurée pour la compatibilité produit, et Google Pixel 10a (Android 17/API 37,
  Tensor G4, 7,39 Gio rapportés), avec un seul run exploratoire non qualifiant. Aucun appareil de 12 Go n'a été
  mesuré et aucun appareil n'est qualifié Compatible ou Compatible limité.
- **L'émulateur (x86_64, Android 16) tourne sur le processeur de l'hôte.** Ses durées ne représentent aucun
  appareil réel ; il valide seulement la logique de paliers, d'activation et de garde-fous. Les profils 4/6/8/12 Go
  ne diffèrent que par leur mémoire.
- Modèle et moteur de référence : Qwen3-1.7B Q8_0, llama.cpp natif, 6 threads maximum, contexte 4096. Les mesures
  Tab A8 utilisaient la build **générique** (`GGML_NATIVE=OFF`, sans extensions CPU). Le run exploratoire Pixel
  utilisait la build dynamique et la variante `android_armv9.0_1` (SVE2) ; il ne constitue pas un A/B entre builds.
  La build générique laisse ~1,5× de prefill inexploité sur la Tab A8 ([évaluation](./native-build-evaluation.md)).
- Corpus exclusivement synthétique (textes fictifs) ; aucune donnée utilisateur, aucun transfert autre que le
  téléchargement du modèle depuis la source officielle.

## Matrice des mesures

| Profil | RAM rapportée | Mémoire disponible avant chargement | Résultat de la qualification (seuils produit) | Classement |
|---|---:|---:|---|---|
| Galaxy Tab A8 (réel) | 3,40 Gio | 1,48 – 1,58 Gio | Préqualification refusée en 2 s : mémoire insuffisante. Calibration brute : 218 – 384 s par réponse. | **Incompatible** (confirmé par mesure) |
| Émulateur 4 Go | 3,83 Gio | 2,32 Gio | Préqualification refusée en 2 s : mémoire insuffisante. | **Incompatible** (logique mémoire) |
| Émulateur 6 Go | 5,79 Gio | 4,40 Gio | Préqualification acceptée ; benchmark interrompu en 22 s : temps dépassés. | Non qualifié (émulateur) |
| Émulateur 8 Go | 7,76 Gio | 6,33 Gio | Préqualification acceptée ; temps dépassés. | Non qualifié (émulateur) |
| Émulateur 12 Go | 11,69 Gio | 10,23 Gio | Préqualification acceptée ; benchmark interrompu en 21 s : temps dépassés. | Non qualifié (émulateur) |
| Google Pixel 10a (réel) | 7,39 Gio | 1,29 Gio | Préqualification non satisfaite (< 3,2 Gio) ; le banc natif exploratoire a néanmoins chargé Q8_0 et produit une réponse. Voir le détail ci-dessous. | **Non qualifié — exploratoire uniquement** |
| Appareil 12 Go+ réel | — | — | **Aucune mesure.** | À mesurer |

Lecture : à mémoire suffisante, l'émulateur est tout de même refusé, car le moteur actuel ne tient pas les limites
de temps. Le run Pixel montre que 3,2 Gio est un seuil de préqualification et non une frontière absolue d'exécution :
Q8_0 a fonctionné une fois avec 1,29 Gio disponibles avant chargement. Cela ne remet pas en cause le seuil, ne
qualifie pas le Pixel et ne permet pas de généraliser aux autres appareils.

## Mesures brutes (sans limite de temps produit)

| Appareil | Scénario | Réponse complète | Première réponse (chargement + 1er jeton) | Jetons |
|---|---|---:|---:|---:|
| Tab A8, échantillonnage mémoire actif | simple à froid | 260,6 s | 28,4 + 171,4 s | 121 |
| | documentaire à chaud | 291,6 s | 216,5 s | 142 |
| | simple à chaud | 217,9 s | 159,3 s | 121 |
| Tab A8, sans échantillonnage | simple à froid | 373,4 s | 22,8 + 164,3 s | 121 |
| | documentaire à chaud | 384,2 s | 193,0 s | 142 |
| | simple à chaud | 314,0 s | 180,3 s | 121 |
| Émulateur 12 Go | simple à froid | 214,6 s | 0,7 + 128,2 s | 121 |
| | documentaire à chaud | 267,8 s | 154,2 s | 142 |
| | simple à chaud | 235,1 s | 156,7 s | 121 |

Citations valides dans les 9 mesures. Rappel des limites produit : première réponse ≤ 5 s (Compatible) ou
≤ 10 s (limité) ; réponse complète ≤ 10/15 s (Compatible) ou ≤ 20/30 s (limité).

### Run exploratoire Pixel 10a — 13 décembre 2026

Un run simple à froid, sans grammaire, a utilisé Qwen3-1.7B Q8_0 et la build dynamique (`android_armv9.0_1`,
SVE2). Le prompt synthétique contenait 622 jetons ; la génération a été bornée à 48 jetons. Ce run n'a pas exécuté
la qualification, le scénario documentaire, les essais à chaud ni les contrôles de qualité/citations.

| Mesure | Résultat observé |
|---|---:|
| Mémoire disponible avant chargement | 1,29 Gio (sous le seuil de préqualification de 3,2 Gio) |
| Chargement du modèle | 80,8 s |
| PSS après chargement | 2,90 Gio |
| PSS maximal échantillonné pendant la génération | 2,53 Gio |
| Mémoire disponible minimale échantillonnée pendant la génération | 0,88 Gio |
| Génération complète, 48 jetons | 34,5 s |
| Prefill / décodage | 31,19 / 3,31 jetons/s |
| Premier jeton, recalculé depuis les métriques natives | ≈ 20,0 s |
| Température batterie / statut thermique | 26,3 → 27,5 °C / statut maximal 0 |
| Échec mémoire ou crash | Aucun observé ; le modèle a répondu |

La mesure minimale de mémoire est échantillonnée pendant la génération, pas continuellement pendant le chargement ;
elle ne garantit donc pas le minimum absolu de toute l'exécution. Le rapport du 13 décembre utilisait un ancien
calcul de `firstTokenMs` qui ajoutait deux fois le prefill ; sa valeur affichée (39,952 s) n'est pas retenue et le
recalcul est ≈ 20,0 s. Le banc a été corrigé avant la campagne du 14 décembre : il utilise directement la mesure
native du début de génération au premier jeton échantillonné, prefill inclus. Cette métrique ne mesure pas la
première réponse utile visible dans l'interface. Voir
[`LocalLlmBenchDeviceTest.java`](../../android/app/src/androidTest/java/fr/familiia/app/LocalLlmBenchDeviceTest.java)
et [`local_llm_jni.cpp`](../../android/app/src/main/cpp/local_llm_jni.cpp).

| Mémoire | Tab A8 | Émulateur 12 Go |
|---|---:|---:|
| PSS de l'application (maximum) | 2,43 Gio | 2,36 Gio |
| Mémoire disponible minimale | 0,10 Gio (échantillonné) | 9,41 Gio |
| Mémoire faible signalée par Android | oui (échantillonnage actif) | non |
| État thermique maximal | 0 | 0 |

Le PSS est celui du processus applicatif, qui héberge le moteur natif ; celui du renderer WebView n'est pas inclus.

## Comparaison des modèles légers sur Pixel 10a — 14 décembre 2026

**Statut : campagne exploratoire exécutée ; Phase 7bis toujours ouverte.** Le rapport brut reproductible est
[pixel-10a-model-comparison-2026-12-14T01-25-22-554Z.json](./local-ai/native/pixel-10a-model-comparison-2026-12-14T01-25-22-554Z.json).
Les trois fichiers ont été téléchargés depuis des révisions épinglées, contrôlés par SHA-256 avant la mesure et
recontrôlés après copie sur l'appareil. Les empreintes et les révisions complètes sont dans le rapport brut ;
les trois artefacts indiquent Apache-2.0 à ces révisions.

Appareil : Pixel 10a, Android 17/API 37, Tensor G4, 8 cœurs, 7,39 Gio rapportés. La même build debug avec
variantes CPU dynamiques a été utilisée pour les trois candidats ; le runtime a choisi
`android_armv9.0_1` (SVE2). Paramètres communs : contexte 4096, maximum 192 jetons, température 0, top-p 0,9,
seed 42, au plus 6 threads. Les dix questions et les éléments de preuve fictifs sont identiques ; le format
ChatML est propre à chaque famille et seul Qwen3 reçoit le suffixe no-thinking. Les mesures de premier jeton
ci-dessous incluent le prefill. Temps et débits : médianes des dix réponses uniques, pas des répétitions.

| Modèle | Fichier | Chargement | Premier jeton médian | Génération médiane | Prefill médian | Décodage médian |
|---|---:|---:|---:|---:|---:|---:|
| Qwen3-0.6B Q4_K_M | 396 704 416 octets | 12,59 s | 20,98 s | 62,59 s | 39,17 jetons/s | 3,28 jetons/s |
| Qwen3-0.6B Q8_0 | 804 753 088 octets | 1,05 s | 21,10 s | 72,26 s | 38,95 jetons/s | 3,00 jetons/s |
| Qwen2.5-0.5B-Instruct Q4_K_M | 491 400 032 octets | 0,57 s | 16,19 s | 53,15 s | 50,80 jetons/s | 3,51 jetons/s |

| Modèle | Mémoire disponible avant chargement | PSS après chargement | PSS maximal échantillonné | Minimum disponible échantillonné | Batterie début → fin | Thermique maximal |
|---|---:|---:|---:|---:|---:|---:|
| Qwen3-0.6B Q4_K_M | 1,17 Gio | 1,29 Gio | 1,25 Gio | 0,48 Gio | 24,6 → 33,4 °C | 0 |
| Qwen3-0.6B Q8_0 | 1,99 Gio | 1,60 Gio | 1,56 Gio | 1,06 Gio | 32,0 → 35,5 °C | 0 |
| Qwen2.5-0.5B-Instruct Q4_K_M | 2,63 Gio | 0,70 Gio | 0,73 Gio | 2,28 Gio | 34,1 → 34,4 °C | 0 |

Les dix exécutions par candidat se sont terminées ; aucun arrêt Android ni erreur de chargement n'a été observé.
Toutefois, 4/10 sorties Qwen3 Q4, 5/10 sorties Qwen3 Q8 et 4/10 sorties Qwen2.5 ont atteint le plafond de
192 jetons et leur enveloppe JSON est incomplète. Elles ne sont pas assimilées à des réponses réussies. La
mémoire disponible au départ et la température diffèrent sensiblement entre les candidats : ils ont été mesurés
en ordre fixe (Qwen3 Q4, Qwen3 Q8, Qwen2.5) sans répétitions ni remise à un même état mémoire/thermique. Les
temps de chargement, en particulier, ne permettent donc pas d'isoler l'effet du modèle ; l'ordre a aussi
favorisé la mise en cache des modèles suivants. Tous les départs étaient sous le seuil de préqualification de
3,2 Gio. Cette campagne ne teste pas la qualification produit.

### Évaluation qualitative des dix prompts

Chaque appréciation porte sur la réponse produite, avec le plafond de jetons et l'état structuré de la sortie
pris en compte. Les notes ne constituent pas un classement général des modèles.

| Prompt | Qwen3 Q4_K_M | Qwen3 Q8_0 | Qwen2.5 Q4_K_M |
|---|---|---|---|
| Question familiale simple | **Satisfaisant** — identifie les madeleines. | **Satisfaisant** — identifie les madeleines et l'heure. | **Satisfaisant** — identifie les madeleines et l'heure. |
| Information personnelle fictive | **Insuffisant** — répond avec la visite de la bibliothèque, pas le rendez-vous du dentiste de Lucie. | **Insuffisant** — même confusion de rendez-vous. | **Insuffisant** — même confusion de rendez-vous. |
| Résumé | **Insuffisant** — attribue de mauvais jours à la pharmacie et à la bibliothèque ; sortie plafonnée. | **Insuffisant** — omet des éléments et la sortie est plafonnée. | **Insuffisant** — résumé incomplet et enveloppe JSON tronquée au plafond. |
| Organisation chronologique | **Insuffisant** — omet le dentiste et place incorrectement la tâche du lundi. | **Insuffisant** — omet le dentiste et attribue une date erronée à la tâche. | **Insuffisant** — ne donne qu'une visite, avec une date incohérente. |
| Question conversationnelle | **Insuffisant** — réponse mal formée (« claims: [ { »). | **Insuffisant** — formule d'aide pertinente, mais sortie structurée tronquée au plafond. | **Insuffisant** — répète la question sans aider à retrouver une note. |
| Question ambiguë | **Insuffisant** — choisit 16 h sans demander de quel événement il s'agit. | **Insuffisant** — choisit la visite de la bibliothèque sans lever l'ambiguïté. | **Insuffisant** — choisit 16 h sans demander de précision. |
| Demande multilingue simple | **Satisfaisant** — répond en français, avec le jour et l'heure de la visite. | **Satisfaisant** — répond correctement en français. | **Insuffisant** — parle du goûter et ne répond pas au jour de la visite. |
| Reformulation | **Insuffisant** — restitue toutes les notes au lieu de reformuler la seule note du pique-nique. | **Insuffisant** — répond « 10/10 », sans rapport avec la note. | **Insuffisant** — restitue toutes les notes au lieu de la note demandée. |
| Question mémoire | **Acceptable** — donne la nappe et les gourdes, sans préciser qu'il y en a deux. | **Satisfaisant** — donne correctement la nappe verte et les deux gourdes. | **Insuffisant** — atteint le plafond avec une réponse structurée incomplète et des développements hors sujet. |
| Demande de synthèse | **Insuffisant** — dates et jours erronés, réponse plafonnée. | **Insuffisant** — date de pharmacie erronée, réponse plafonnée. | **Insuffisant** — la réponse s'arrête à une introduction, sans synthèse. |

Bilan des appréciations : Qwen3 Q4 — 2 satisfaisantes, 1 acceptable, 7 insuffisantes ; Qwen3 Q8 — 3
satisfaisantes, 0 acceptable, 7 insuffisantes ; Qwen2.5 Q4 — 1 satisfaisante, 0 acceptable, 9 insuffisantes.

### Analyse et recommandation exploratoire

1. **Meilleure réactivité mesurée :** Qwen2.5-0.5B Q4_K_M (premier jeton médian 16,19 s ; génération 53,15 s ;
   meilleur prefill et meilleur débit de décodage de cette campagne). Ce résultat est indicatif, car l'état initial
   de l'appareil n'était pas égal entre candidats.
2. **Meilleur compromis qualité/latence :** aucun candidat ne démontre à ce stade un compromis acceptable pour
   l'application. Qwen3-0.6B Q4_K_M est retenu uniquement comme candidat à approfondir : il conserve une réponse
   acceptable sur la question mémoire avec un fichier et un PSS plus faibles que Q8, qui apporte une réponse plus
   précise sur ce prompt mais ne corrige pas les erreurs factuelles, l'ambiguïté ni les tâches de reformulation et
   de synthèse. Qwen2.5 est le plus rapide et le moins consommateur de mémoire, mais échoue sur plusieurs
   questions factuelles.
3. **Réalisme pour un lancement Android 8 Go :** aucun modèle n'est démontré viable pour un lancement. Qwen2.5
   est le plus léger en PSS, mais sa qualité est insuffisante ; tous les essais commencent sous 3,2 Gio et les
   seuils produit sont dépassés.
4. **Poursuite de Qwen3-1.7B : oui.** Les candidats légers ne fournissent pas une solution qualitative fiable.
   Le run 1.7B antérieur n'utilisait pas ce jeu de prompts ni la même limite de génération ; il faut le remesurer
   avec ce protocole avant toute comparaison de compromis.

**Orientation pour la prochaine campagne, sans adoption :**

- **Candidat recommandé à approfondir :** Qwen3-0.6B Q4_K_M, comme hypothèse de compromis à retester sous
  conditions répétées et comparables ; il évite le surcoût Q8 sans écarter un modèle plus précis si la qualité
  l'exige.
- **Candidat secondaire :** Qwen2.5-0.5B-Instruct Q4_K_M, pour son avantage de latence et de mémoire, sous
  réserve de corriger les erreurs factuelles et les sorties incomplètes.
- **Candidat à écarter de la sélection immédiate :** Qwen3-0.6B Q8_0, qui double approximativement la taille
  du Q4 sans gain qualitatif visible dans ces dix prompts et avec un décodage plus lent. Cela ne constitue pas
  une exclusion définitive du modèle.

Cette recommandation ne qualifie ni candidat ni appareil et ne change aucun seuil. Pour décider, répéter la
campagne avec ordre équilibré, état mémoire et température comparables, plusieurs répétitions et une limite
permettant des réponses structurées complètes ; inclure Qwen3-1.7B Q8_0 au même protocole, puis étendre les
mesures à d'autres appareils réels de 6–8 Go et de 12 Go+. La phase reste ouverte.

## Fonctions vérifiées

| Fonction | Résultat | Preuve |
|---|---|---|
| **Téléchargement** | Réussi : 1 834 426 016 octets en 270 s (émulateur 4 Go, Wi-Fi simulé), états `downloading` puis `ready`. SHA-256 conforme à la valeur publiée, identique à la copie de la tablette. | `emulator-4gb.json` |
| **Désactivation** | Appareil sans mémoire suffisante ou hors limites : état « indisponible », aucune génération lancée, décision conservée (hors causes passagères). | 5 profils |
| **Activation** | Avec les limites de temps ×39 (validation seulement), l'émulateur 12 Go active le profil `reference-q8` au palier Compatible avec le vrai moteur natif. | `emulator-12gb.json` |
| **Garde-fou mémoire avant génération** | Refus en 0,19 s, sans appel au moteur. | idem |
| **Garde-fou thermique avant génération** | Refus en 0,20 s. | idem |
| **Arrêt pendant une génération** | Pression mémoire injectée à ~5 s : génération annulée en 5,5 s. | idem |
| **Reprise après arrêt** | Réponse suivante normale (221 s), le moteur n'est pas resté bloqué. | idem |
| **Stabilité** | Aucun arrêt par manque de mémoire sur 6 sessions de mesure ; sur la Tab A8, mémoire disponible tombée à 0,10 Gio avec swap actif. | rapports |

Les pressions mémoire et thermique de la dernière série sont **injectées** dans le pipeline (valeurs forcées), pas
produites par le matériel : elles prouvent la réaction du produit, pas le comportement d'un appareil réellement
saturé.

## Calibration des seuils

| Seuil | Constat | Décision |
|---|---|---|
| Mémoire disponible avant chargement | PSS maximal historique ≈ 2,4 Gio ; le run Pixel a chargé Q8_0 à 1,29 Gio disponibles et atteint 0,88 Gio pendant la génération. La marge de 0,75 Gio reste non validée. | Seuil de préqualification **maintenu à 3,2 Gio** (`local-ai-policy.js`). Le run exploratoire démontre une exécution possible sous ce seuil dans une condition précise, pas une marge sûre ni une nouvelle limite. |
| Marges mémoire (1 Gio / 0,75 Gio) | Aucun appareil ne les a atteintes avec succès. | Inchangées, non validées. |
| Temps de réponse (5/10/15 s et 10/20/30 s) | Le run froid Pixel est ≈ 20 s avant premier jeton corrigé et 34,5 s pour 48 jetons ; un seul scénario n'établit ni qualité ni acceptabilité UX. | Seuils inchangés et non calibrés ; évaluer le compromis performance/qualité sur plusieurs modèles et scénarios. |
| État thermique | Toujours 0, sauf injection. | Inchangé, non validé en conditions réelles. |

## Constats à traiter (hors de ce lot)

1. **Build générique du moteur : évaluée, hypothèse seulement partiellement confirmée.** Voir
   [l'évaluation de la chaîne native](./native-build-evaluation.md). Activer dotprod et FP16 accélère le prefill de
   ~1,5× sur la Tab A8 mais pas la génération ; la tablette reste Incompatible. Le goulot y est surtout la mémoire
   et le SoC. L'effet sur des appareils plus récents n'est pas mesuré.
2. **Téléchargement avant préqualification.** Le modèle (1,8 Go) a été téléchargé sur l'émulateur 4 Go alors que
   la qualification l'a ensuite refusé. Une préqualification avant le téléchargement éviterait ce transfert.
3. **Forte variabilité.** La Tab A8 a mesuré 103 s / 151 s le 9 décembre, puis 218 – 384 s aujourd'hui, avec
   0,1 – 0,4 Gio de mémoire disponible. Les résultats dépendent de l'état mémoire de l'appareil : une
   qualification unique n'est pas une garantie permanente.
4. **Couverture appareils et candidats.** Le Pixel 10a fournit un premier point exploratoire sur 8 Go, pas une calibration. Il reste à répéter des mesures contrôlées et à comparer les candidats/modèles sur un appareil de 6–8 Go ainsi que sur un appareil de 12 Go+.

## Reproduire

```powershell
npm run android:local-ai-validation          # APK debug avec point d'entrée de mesure (ne pas distribuer)
node scripts/validate-local-ai.mjs --serial <adb> --label <nom> [--fresh] [--no-sampling] [--scaled auto]
powershell -File scripts/run-local-ai-emulators.ps1 -RamGiB 6 -SkipCalibration -SkipGuards
npm run android:debug                        # réinstaller ensuite le build standard
```

Les rapports JSON bruts sont dans [`local-ai/`](./local-ai/). Passer `-RamGiB` une valeur à la fois (PowerShell
interprète `6,8` comme `68` avec `-File`). Le mode `--scaled` multiplie seulement les limites de temps ; il sert à
exercer la logique et ne produit pas de verdict produit.
