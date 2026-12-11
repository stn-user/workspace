# Évaluation de la chaîne native — IA locale Android (Phase 7bis)

**Date : 11 décembre 2026. Évaluation ciblée, pas une campagne de benchmarks.**
Question : les durées mesurées reflètent-elles les capacités des appareils, ou surtout les limites de la build du
moteur ? Rapports bruts : [`local-ai/`](./local-ai/) (`ab-tab-a8-*`, `micro-emulator-*`, `probe-emulator-*`).

> **Suite (lots A à C) :** le build à variantes dynamiques est implémenté, validé techniquement et documenté dans le [rapport dédié](./native-dynamic-variants-report.md). La conclusion de ce document sur la Tab A8 reste indicative : la tablette n'est pas une référence de performance.

## Verdict

**L'hypothèse est confirmée en partie, mais elle n'explique pas l'écart observé.**

- La build actuelle est **sous-optimale** : elle n'exploite aucune extension CPU. Sur la Tab A8, activer le
  produit scalaire int8 (dotprod) et le FP16 accélère le **prefill de ~1,5×** (8 → 12 jetons/s).
- Elle n'améliore **pas la génération** (≈ 0,6 jeton/s dans les deux cas), qui représente ~66 % du temps total.
  Gain mesuré sur la durée totale : **−3 % à −8 %**, dans le bruit de mesure.
- Le goulot principal de la Tab A8 est donc **la mémoire et le SoC**, pas la compilation. Même optimisée, la réponse
  prend ~270 s pour une limite de 10 à 20 s : **la tablette reste Incompatible**.
- Pour les appareils plus récents (i8mm, plus de mémoire), le gain de build pourrait être sensiblement plus grand,
  mais **aucune mesure ne permet de le chiffrer** : les seuils de temps ne peuvent pas être fixés avant une
  mesure avec une build optimisée sur au moins un appareil réel de 6 à 8 Go.

Les seuils actuels reflètent donc, sur la seule tablette mesurée, **principalement l'appareil** ; pour les autres
appareils, ils reflètent un mélange inconnu d'appareil et de build.

## Options de compilation actuelles

| Élément | Valeur | Source |
|---|---|---|
| Type de build | `Release` forcé, `-O3 -DNDEBUG` | `CMakeLists.txt`, `compile_commands.json` |
| `GGML_NATIVE` | `OFF` | `CMakeLists.txt` |
| ARM : `-march` / `-mcpu` | **aucun** (ARMv8.0 de base : NEON seul) | drapeaux effectifs |
| ARM : `GGML_CPU_ARM_ARCH`, `GGML_CPU_ALL_VARIANTS`, `GGML_BACKEND_DL` | vides / `OFF` / `OFF` | `CMakeCache.txt` |
| x86_64 : AVX, AVX2, FMA, F16C, BMI2, SSE4.2 | tous `OFF` (SSE3 seul) | `CMakeCache.txt` |
| Noyaux de repli | `GGML_USE_CPU_REPACK`, `LLAMAFILE` activés | drapeaux effectifs |
| OpenMP | `OFF` | `CMakeLists.txt` |

Information système réelle du moteur : `NEON = 1 | ARM_FMA = 1` seulement (build actuelle).

## Impact de `GGML_NATIVE=OFF`

Avec `GGML_NATIVE=OFF` en compilation croisée, ggml n'active aucune extension ; c'est un choix sûr (aucune
instruction illégale) mais il laisse inutilisées :

- **ARM** : `dotprod` (SDOT), `fp16` (calcul demi-précision), `i8mm`, SVE/SVE2/SME selon le SoC. Dans le llama.cpp
  épinglé, le produit scalaire int8 retombe sur `vmull_s8` + addition par paires sans dotprod, et les noyaux
  Q8_0 GEMM/GEMV `4x4` et `4x8` de `repack` sont **exclus à la compilation** (conditionnés à
  `__ARM_FEATURE_DOTPROD` / `MATMUL_INT8`).
- **x86_64** : AVX2, FMA, F16C, BMI2 (et AVX-512/VNNI sur l'hôte de test).

La Tab A8 (Unisoc T618, 2× Cortex-A75 + 6× Cortex-A55) expose `asimddp` et `asimdhp/fphp` : dotprod et FP16
sont **disponibles mais inutilisés** ; i8mm et SVE sont absents.

## Mesures A/B (une seule demande par build, même prompt de 622 jetons, 121 jetons générés)

### Galaxy Tab A8 — dotprod + FP16 contre build actuelle

| Mesure | Actuelle | Optimisée | Rapport |
|---|---:|---:|---:|
| Prefill, à froid | 8,18 jetons/s | 12,00 jetons/s | **×1,47** |
| Prefill, à chaud (avec grammaire) | 7,61 | 11,65 | **×1,53** |
| Prefill, sans grammaire | 7,97 | 8,08 | ×1,01 |
| Génération, à froid | 0,64 jeton/s | 0,60 | ×0,94 |
| Génération, à chaud | 0,59 | 0,57 | ×0,97 |
| Génération, sans grammaire | 0,70 | 0,57 | ×0,81 |
| Durée totale, à froid | 285,9 s | 276,5 s | −3 % |
| Durée totale, à chaud | 287,5 s | 265,6 s | −8 % |

Répartition de la durée à froid (build actuelle) : chargement 21 s, prefill 76 s (27 %), génération 188 s (66 %).
Les deux builds confirment leurs extensions (`DOTPROD = 1 | FP16_VA = 1` pour l'optimisée).

**Bruit.** Le prefill « sans grammaire » n'a pas progressé alors que les deux autres mesures gagnent ~50 % : la
variabilité intra-build atteint ~40 %. Le gain de prefill de ×1,5 est cohérent sur deux mesures mais reste une
estimation, pas une valeur précise.

### Émulateur (Ryzen 7 260, profil 8 Go) — AVX2/FMA/F16C/BMI2 contre build actuelle

| Mesure | Actuelle | Optimisée | Rapport |
|---|---:|---:|---:|
| Prefill (à chaud) | 8,56 jetons/s | 10,42 | ×1,22 |
| Génération (à chaud) | 0,84 jeton/s | 1,09 | ×1,30 |

Ces chiffres ne sont **pas représentatifs d'un CPU**. Un Ryzen 7 avec AVX2 devrait être des ordres de grandeur plus
rapide : le plafond (~10 jetons/s en prefill, ~1 en génération) vient de la machine virtuelle (WHPX, 3 threads).
L'émulateur ne peut pas arbitrer entre matériel et build ; il confirme seulement que les extensions sont activées.

### Coût de la grammaire GBNF

Génération sans grammaire contre avec grammaire : émulateur 1,27 contre 1,11 jeton/s (+14 %) ; tablette actuelle
0,70 contre 0,59 (+19 %). L'échantillonnage contraint coûte peu : **ce n'est pas la cause**.

## Pourquoi la génération reste lente (inférence, non prouvée)

À ~0,6 jeton/s, chaque jeton demande ~1,7 s alors qu'il doit lire ~1,8 Go de poids : environ 1 Go/s effectif,
très en dessous de ce qu'un SoC de cette classe soutient. Éléments compatibles avec une saturation mémoire :
PSS de ~2,4 Gio pour 1,5 Gio disponibles, ~2,3 Go de swap utilisé, mémoire faible signalée par Android, et absence
totale de gain de génération avec des optimisations de calcul. Aucun essai à mémoire contrôlée n'a été fait pour
l'isoler d'une limite de bande passante du SoC.

## Possibilités de build optimisé

| Option | Gain attendu | Risque | État |
|---|---|---|---|
| **A. Variantes CPU à sélection dynamique** (`GGML_BACKEND_DL=ON`, `GGML_CPU_ALL_VARIANTS=ON`) : le llama.cpp épinglé fournit des variantes Android (`android_armv8.0_1`, `8.2_1` dotprod, `8.2_2` dotprod+fp16, `8.6_1` i8mm, `9.0/9.2` SVE2/SME), choisies à l'exécution | dotprod : ×1,5 en prefill (mesuré). i8mm et SVE : plus, **non mesurable ici** | Moyen : bibliothèques partagées à empaqueter, extraction des `.so` natives, chargement des backends depuis le JNI, taille de l'APK, validation sur anciens CPU | Non implémenté |
| B. `-march=armv8.2-a+dotprod+fp16` statique | ×1,5 en prefill (mesuré) | **Élevé** : instruction illégale sur les appareils sans dotprod (Cortex-A53/A73) | Utilisé uniquement pour cette mesure |
| C. `GGML_NATIVE=ON` | — | Inapplicable en compilation croisée | Écarté |
| D. Réduire les jetons du prompt (622 aujourd'hui) | Prefill proportionnel : −50 % de prompt ≈ −38 s sur la tablette | Qualité des citations à revalider | Non testé |
| E. Autre quantification ou modèle | Réduit la pression mémoire | Hors périmètre : aucun autre modèle ne doit être évalué | Écarté |

L'option A est la seule voie de production sûre. Gain global estimé hors prefill : faible tant que la génération
reste liée à la mémoire.

## Conséquence sur les comparaisons antérieures

Les mesures du 9 décembre (Q4_K_M plus lent que Q8_0, Qwen3-0.6B) ont été faites avec la build non optimisée. Les
noyaux Q4_K bénéficient fortement de dotprod ; ce résultat pourrait changer avec une build optimisée. **Non retesté**,
et aucun changement de modèle n'est proposé.

## Ce que cette évaluation n'établit pas

- Aucune mesure sur un appareil de 6 Go ou plus, ni avec i8mm/SVE : le gain pour les appareils récents est inconnu.
- Un seul SoC ARM testé (Cortex-A55/A75, mémoire saturée) ; les gains dépendent fortement du SoC et de la mémoire.
- Une seule demande par build : pas d'étude de variance, malgré un bruit d'environ 40 % observé.
- Les durées de la tablette varient déjà fortement d'un jour à l'autre (103 s le 9 décembre, 218 à 384 s ensuite).

## Reproduire

```powershell
# Build de référence, puis build optimisée (options CMake injectées sans toucher au build standard)
npm run android:local-ai-validation
$env:ORG_GRADLE_PROJECT_familiaNativeCmakeArgs = '-DGGML_CPU_ARM_ARCH=armv8.2-a+dotprod+fp16;-DGGML_AVX2=ON;-DGGML_FMA=ON;-DGGML_F16C=ON;-DGGML_BMI2=ON'
npm run android:local-ai-validation
node scripts/validate-local-ai.mjs --serial <adb> --label <nom> --micro --grammar-probe
npm run android:debug   # réinstaller ensuite le build standard
```

L'appareil doit être déverrouillé : un écran verrouillé fige la WebView (le script le détecte).
