# Build dynamique llama.cpp et banc natif — lots A à C (Phase 7bis)

**Mis à jour le 13 décembre 2026. La Phase 7bis reste ouverte ; aucun seuil, palier ni profil matériel n'est modifié ou figé.**

## Cadre

- La **Galaxy Tab A8** est classée Non compatible. Elle sert ici aux **tests techniques du moteur** uniquement
  (sélection de variante, repli, chargement JNI, validation du build dynamique). Ses débits **ne sont pas** une
  référence de performance et ne servent ni à calibrer les profils ni à conclure sur les temps de réponse.
- Le protocole A/B de référence a été préparé pour un appareil 6–8 Go. Un run exploratoire Qwen3-1.7B Q8_0 a
  maintenant été exécuté sur Google Pixel 10a ; il ne remplace pas le protocole complet et ne qualifie aucun profil.
- Le drapeau `-PfamiliaCpuVariants=true` reste **désactivé par défaut** : le build standard est inchangé
  (un seul `libfamiliia_local_llm.so`, `c++_static`, aucun point d'entrée de mesure).

## Réponse aux attendus

| # | Attendu | Résultat |
|---|---|---|
| 1 | Gains observés ou absence | **Pas de gain A/B établi** : Pixel n'a exécuté que la build dynamique, sans référence statique. Le gain dotprod + FP16 sur Tab A8 reste non exploitable pour calibrer. |
| 2 | Temps observés | Pixel exploratoire : chargement Q8_0 80,8 s ; génération froide de 48 jetons 34,5 s ; premier jeton recalculé ≈ 20,0 s. Ce run isolé ne démontre pas une expérience acceptable. |
| 3 | Variante utilisée par appareil | **Pixel 10a** : `android_armv9.0_1` (`armv9.0-sve2`, score 55) sélectionnée automatiquement ; i8mm est détecté mais non forcé. **Tab A8** : `android_armv8.2_2` (`armv8.2-dotprod-fp16`, score 7). Émulateur x86_64 : build statique. |
| 4 | Taille réelle de l'APK | Voir ci-dessous : **+6,6 Mio** de natif (+9,4 % du contenu), estimation initiale de +20 à 25 Mio **surévaluée d'un facteur 3 à 4**. |
| 5 | Coût mémoire réel | Pixel : PSS 2,90 Gio après chargement, pic échantillonné de 2,53 Gio pendant génération et minimum disponible de 0,88 Gio pendant génération. Un seul run, non qualifiant. |
| 6 | Conclusion A ou B | **Ni A ni B n'est établi pour les appareils cibles.** Voir la conclusion. |
| 7 | Recommandation | Voir la fin de ce document. |

## Lot A — spike de build

| Point | Résultat |
|---|---|
| Variantes compilables (NDK 27.3, CMake 3.31.6) | **7 sur 7**, y compris SVE2 et SME (`9.0_1`, `9.2_1`, `9.2_2`). Aucune ne doit être retirée à ce stade. |
| Empaquetage | Fonctionne après relocalisation des sorties vers le dossier d'AGP (llama.cpp force `bin/`) : 7 variantes + `libggml`, `libggml-base`, `libllama`, `libc++_shared` présentes, **non compressées**, alignement 16 Ko vérifié (`zipalign -P 16`). |
| `extractNativeLibs` | Reste à `false` : le chargement par nom nu depuis l'APK fonctionne (validé sur appareil). |
| Défaut trouvé | Les cibles internes `-feats` (bibliothèques objet) apparaissaient comme des variantes ; filtrées. |
| STL | `c++_shared` sur les deux ABI quand le drapeau est actif. |

**Taille** (somme des entrées de l'archive, hors espace mort ; le fichier APK debug est trompeur : 92,6 Mio statique
contre 85,3 Mio dynamique, à cause de l'espace mort du packaging incrémental d'AGP).

| | Statique | Dynamique | Écart |
|---|---:|---:|---:|
| Contenu hors natif | 34,72 Mio | 34,72 Mio | 0 |
| Natif, toutes ABI | 35,70 Mio | 42,34 Mio | **+6,64 Mio** |
| Moteur natif arm64 seul | 6,70 Mio | 13,09 Mio | **+6,39 Mio** |
| Total des entrées | 70,42 Mio | 77,06 Mio | **+9,4 %** |

Chaque variante pèse 0,91 à 0,97 Mio ; `libllama` 4,30 Mio ; `libc++_shared` 1,23 Mio (arm64). Un appareil ARM reçoit
environ +6,4 Mio si les ABI sont séparées à la livraison. Build complet : ≈ 4,5 min dans les deux modes.

## Lot B — chargeur JNI et repli (Tab A8, 7 scénarios sur 7)

Le chargeur filtre d'abord par capacités matérielles (aucune variante inadaptée n'est même chargée), puis confirme
par le score de ggml, charge la meilleure et retombe sur la suivante en cas d'échec. Il journalise la variante
(logcat `FamiliIALlm`) et l'expose via `getNativeInfo`.

| Scénario | Résultat |
|---|---|
| Sélection automatique | `armv8.2_2` sélectionnée, conforme à la variante prédite |
| Forcer le repli `armv8.0` | Honoré |
| Forcer `armv8.6` (i8mm absent) | Refusé sans crash (`skipped-hwcap`), repli sur `armv8.2_2` |
| **Sonder toutes les variantes** (`probe-all`) | **Aucun crash** : `dlopen` de variantes SVE2/SME sur un CPU qui ne les gère pas ; ggml les note 0 |
| Exclure la meilleure | Descente vers `armv8.2_1` |
| Exclure toutes les variantes | Échec propre `backend-unavailable`, pas de crash |
| Génération sur le repli forcé | Réponse JSON valide (statut `answered`, 622 jetons de prompt, 121 générés) |

Le chemin produit (WebView → plugin → JNI) a aussi été validé sur la build dynamique : `getNativeInfo` renvoie la
variante et la génération réelle aboutit.

**Limites.** Le banc de sélection/repli a été exercé sur la Tab A8 (armv8.2 avec dotprod + FP16) ; le run Pixel
ajoute une génération dynamique avec SVE2 et détection i8mm, mais ne force pas la variante `armv8.6_1`. Aucun
appareil sans dotprod n'est disponible : le repli est vérifié par forçage, pas sur un CPU réellement dépourvu
d'extension. La sélection i8mm sur matériel compatible reste à tester explicitement.

## Lot C — banc natif (voie A)

Livré : `scripts/bench-local-llm.mjs` (sous-commandes `backend-tests`, `prepare-models`, `ab`), utilitaires
`scripts/lib/` (adb, statistiques, instrumentation, entrées fixes), tests d'instrumentation
`LocalLlmBackendDeviceTest` et `LocalLlmBenchDeviceTest`, plans `scripts/plans/`.

- **Portail d'entrée** : écran déverrouillé, appareil branché, batterie ≥ 50 %, refroidissement avant chaque
  configuration. Il a refusé de mesurer deux fois quand la tablette s'est verrouillée.
- **Par run** : prefill et génération (jetons/s), PSS (avant chargement, après chargement, pic, après libération),
  mémoire disponible minimale, état thermique, fréquences CPU, défauts de page majeurs, variante active.
- **Validité** : run invalidé en cas de départ chaud, throttling thermique, écran verrouillé, trop peu de jetons ou
  variante forcée non honorée. Statistiques : médiane, min/max, écart-type, CV, plancher de bruit, comparaison A/B
  (plages disjointes **et** écart au-dessus du bruit).
- **Validation du banc** (technique) : les deux builds s'exécutent, la variante est bien journalisée, le chargement
  dynamique n'ajoute pas de délai mesurable au chargement du modèle (19,9 s statique, 20,3 s dynamique ; sélection
  de variante : 8 ms).
- **Non exécuté** : comparaison Q4_K_M contre Q8_0, plan à 5 passes à chaud et 2 blocs. Le Pixel n'a fait qu'un
  run Q8_0 à froid, sans comparaison statique/dynamique ni évaluation de qualité. Les chemins statistiques à
  plusieurs passes sont testés en unitaire, pas encore sur appareil.

**Run exploratoire Pixel 10a (13 décembre).** Mémoire disponible avant chargement : 1,29 Gio, sous le seuil
inchangé de préqualification de 3,2 Gio ; le banc natif a néanmoins chargé Q8_0 et répondu sans crash. Minimum
disponible mesuré pendant la génération : 0,88 Gio ; PSS après chargement 2,90 Gio ; maximum échantillonné pendant
la génération 2,53 Gio. Statut thermique maximal 0, température batterie 26,3 → 27,5 °C. Ce résultat montre que le
seuil n'est pas une frontière absolue d'exécution ; il ne prouve pas qu'une exécution sous ce seuil est sûre ou
reproductible. La préqualification produit reste inchangée. Les détails et limites figurent dans la
[matrice de mesures](./local-ai-device-matrix.md).

**Limite de chronométrage identifiée.** `LocalLlmBenchDeviceTest` calcule `firstTokenMs` en additionnant le prefill
à une métrique JNI qui mesure déjà le temps depuis le début de génération. Le résultat brut du run (39,952 s)
double-compte donc le prefill ; le délai recalculé est ≈ 20,0 s. Corriger et retester cette métrique avant les
comparaisons de performance suivantes.

**Observations mémoire (tablette, un run par build, indicatives).** Les deux builds se comportent de façon voisine :
PSS avant chargement 61 contre 66 Mio, après chargement 1 123 contre 1 181 Mio (+58 Mio pour les bibliothèques
dynamiques), pic de 1,9 à 2,2 Gio, mémoire disponible minimale proche de 0, **460 000 à 570 000 défauts de page
majeurs par run**. Le PSS **après libération** reste ≈ 1,8 Gio dans les deux cas : l'allocateur ne rend pas la
mémoire au système dans les 3 s suivantes. Ces valeurs documentent la saturation mémoire de la tablette ; elles ne
disent rien des appareils de 6 à 8 Go.

## Conclusion

**Les mesures disponibles ne permettent toujours pas de conclure ni A (limites du matériel) ni B (limites du build)
pour les appareils cibles.**

- Établi : le build dynamique fonctionne, sélectionne la variante attendue, se replie proprement, n'ajoute pas de
  délai de chargement mesurable et coûte environ +6,4 Mio sur arm64. Le moteur de production peut donc exploiter
  dotprod, FP16 et i8mm sans risque d'instruction illégale sur les CPU testés.
- Indiqué, non exploitable : sur la Tab A8, la lenteur coïncide avec une saturation mémoire massive (swap actif,
  ~0,5 million de défauts de page par run) ; c'est cohérent avec une limite matérielle sur cet appareil, mais
  l'appareil est explicitement exclu comme référence.
- Pixel : Q8_0 s'est exécuté sous le seuil de préqualification, mais un run froid sans répétition ni comparaison
  n'établit ni reproductibilité, ni qualité, ni acceptabilité utilisateur. Le rapport build/matériel sur 6–8 Go reste
  inconnu.

## Recommandation

1. **Poursuivre la Phase 7bis sans clôture** : priorité aux comparaisons contrôlées performance/qualité des modèles
   et quantifications candidats sur le Pixel (plan A/B, runs froids et chauds, scénarios documentaire/citations).
   Le run exploratoire n'est pas la validation du lot D.
2. **Garder le drapeau désactivé** tant que le Redmi n'a pas confirmé, sans plantage, la sélection d'une variante
   i8mm. Le lot B est validé techniquement sur un CPU, pas encore sur la classe d'appareils visée.
3. **Conserver les critères et le seuil 3,2 Gio.** Le test Pixel montre une exécution possible sous ce seuil, sans
   remettre en cause la préqualification ; ne pas conclure de cet essai à une nouvelle limite. Les débits requis
   dérivés des limites produit (≥ 124 jetons/s de prefill et ≥ 24 jetons/s de génération pour Compatible, avec le
   prompt actuel de 622 jetons) restent la grille de comparaison.
4. Décisions à prévoir ensuite : promotion du drapeau, taille acceptable (+6,4 Mio observés), et licence du
   Q4_K_M avant toute utilisation autre que le banc.
