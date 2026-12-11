# Matrice de compatibilité initiale — IA locale Android (Phase 7bis)

**État : mesures initiales du 11 décembre 2026. Ce document ne clôture pas la Phase 7bis.**
Il établit les premiers profils de référence à partir de mesures réelles ; il ne certifie aucun appareil et ne
remplace pas la qualification locale, qui reste dans le produit.

## Périmètre et limites

- **Un seul appareil physique** était disponible : Galaxy Tab A8 (SM-X200, Android 14, arm64-v8a, 3,40 Gio de RAM
  rapportée). Aucune mesure n'existe donc pour un appareil de 6, 8 ou 12 Go ni pour les paliers
  Compatible ou Compatible limité.
- **L'émulateur (x86_64, Android 16) tourne sur le processeur de l'hôte.** Ses durées ne représentent aucun
  appareil réel ; il valide seulement la logique de paliers, d'activation et de garde-fous. Les profils 4/6/8/12 Go
  ne diffèrent que par leur mémoire.
- Modèle et moteur : Qwen3-1.7B Q8_0, llama.cpp natif, 6 threads maximum, contexte 4096, build **générique**
  (`GGML_NATIVE=OFF`, sans extensions CPU). Cette build laisse ~1,5× de prefill inexploité sur la Tab A8
  ([évaluation](./native-build-evaluation.md)) ; les durées restent celles de cette build.
- Corpus exclusivement synthétique (textes fictifs) ; aucune donnée utilisateur, aucun transfert autre que le
  téléchargement du modèle depuis la source officielle.

## Matrice initiale

| Profil | RAM rapportée | Mémoire disponible avant chargement | Résultat de la qualification (seuils produit) | Classement |
|---|---:|---:|---|---|
| Galaxy Tab A8 (réel) | 3,40 Gio | 1,48 – 1,58 Gio | Préqualification refusée en 2 s : mémoire insuffisante. Calibration brute : 218 – 384 s par réponse. | **Incompatible** (confirmé par mesure) |
| Émulateur 4 Go | 3,83 Gio | 2,32 Gio | Préqualification refusée en 2 s : mémoire insuffisante. | **Incompatible** (logique mémoire) |
| Émulateur 6 Go | 5,79 Gio | 4,40 Gio | Préqualification acceptée ; benchmark interrompu en 22 s : temps dépassés. | Non qualifié (émulateur) |
| Émulateur 8 Go | 7,76 Gio | 6,33 Gio | Préqualification acceptée ; temps dépassés. | Non qualifié (émulateur) |
| Émulateur 12 Go | 11,69 Gio | 10,23 Gio | Préqualification acceptée ; benchmark interrompu en 21 s : temps dépassés. | Non qualifié (émulateur) |
| Appareil 6–8 Go réel | — | — | **Aucune mesure.** | À mesurer |
| Appareil 12 Go+ réel | — | — | **Aucune mesure.** | À mesurer |

Lecture : à mémoire suffisante, l'émulateur est tout de même refusé, car le moteur actuel ne tient pas les limites
de temps. C'est le comportement voulu (« assez de RAM » ne suffit pas), mais il ne dit rien du matériel réel.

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

| Mémoire | Tab A8 | Émulateur 12 Go |
|---|---:|---:|
| PSS de l'application (maximum) | 2,43 Gio | 2,36 Gio |
| Mémoire disponible minimale | 0,10 Gio (échantillonné) | 9,41 Gio |
| Mémoire faible signalée par Android | oui (échantillonnage actif) | non |
| État thermique maximal | 0 | 0 |

Le PSS est celui du processus applicatif, qui héberge le moteur natif ; celui du renderer WebView n'est pas inclus.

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
| Mémoire disponible avant chargement | PSS maximal mesuré ≈ 2,4 Gio ; marge minimale du palier limité 0,75 Gio. | **Relevé de 2,5 à 3,2 Gio** (`local-ai-policy.js`). Compatible exigerait ≈ 3,4 Gio (marge 1 Gio), vérifié par le benchmark. |
| Marges mémoire (1 Gio / 0,75 Gio) | Aucun appareil ne les a atteintes avec succès. | Inchangées, non validées. |
| Temps de réponse (5/10/15 s et 10/20/30 s) | Toutes les mesures sont 13 à 38 fois au-dessus des limites. | **Non calibrables** : aucune mesure dans la plage de 5 à 30 s. |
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
4. **Appareils manquants.** Calibrer les temps exige au moins un appareil réel de 6 à 8 Go et un de 12 Go.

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
