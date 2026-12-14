# Activation contrôlée de l'identification des membres — rapport d'avancement W1–W4

**Date : 14 décembre 2026.** Phase 7ter. Décision de pilotage : FACE-034 (photos réelles autorisées dans une campagne contrôlée, appareil et corpus personnels de test, traitement local, aucune synchronisation, aucune activation dans le standard). Suite de [U-06](../ux/u06-activation-controlee-identification.md).

## Statut

| Lot | Statut | Preuve |
| --- | --- | --- |
| W1 — Profil de build dédié | **Terminé** | APK `fr.familiia.app.facetest` construit, signature et paquet vérifiés ; poids YuNet/SFace contrôlés dans l'archive ; `npm run check:face-isolation` : standard sans poids ni worker |
| W2 — Coffre Android | **Terminé** sur Samsung Tab A8 (SM-X200, Android 14) ; non rejoué sur Pixel 10a | `FaceVaultCryptoTest` réussi sur appareil ; 14/14 vérifications natives ([preuve](./face-activation-controlee-w2.json)) |
| W3 — Parcours complet sur appareil | **Terminé sur Tab A8** (2 exécutions identiques, 26 photos réelles) ; non rejoué sur Pixel 10a | [preuve agrégée](./face-activation-controlee-w3.json), voir ci-dessous |
| W4 — Intégration produit | **Terminé** (code et tests) ; non vu sur appareil au-delà du panneau | Libellés, portrait ≠ référence, position dans Famille, refus d'une proposition |

**Critère de sortie atteint sur la Tab A8** : une référence a été créée, des suggestions obtenues, une proposition confirmée et une refusée, puis une autorisation révoquée, sur appareil réel avec 26 photos réelles du corpus personnel. Réserves : appareil de test (pas le Pixel 10a), parcours piloté par script (débogage WebView) et non à la main, fiabilité non qualifiée.

## W1 — Profil de build

- `npm run android:face-test` (option `-FaceTest` de `scripts/build-android-debug.ps1`) : build Vite `face-test`, type de build Gradle `faceTest` (identifiant `fr.familiia.app.facetest`, `versionNameSuffix -face-test`), donc stockage et coffre isolés du standard.
- Le script refuse tout APK non-visage qui contiendrait un `.onnx` (FACE-007) et exige les deux poids dans l'APK visage.
- `npm run check:face-isolation` construit le standard dans un dossier temporaire et échoue s'il contient un `.onnx` ou un fichier `face-onnx*`. Résultat : aucun.
- Taille de l'APK d'essai : 122,9 Mo (SHA-256 du dernier build : `C7CE46F2…114466`).
- `-PfamiliaTestBuildType=faceTest` exécute les tests instrumentés sur l'application `.facetest` : la valeur par défaut (`debug`) aurait désinstallé l'application standard de l'appareil.

## W2 — Coffre Android (Tab A8)

- `FaceVaultCryptoTest` (AES-256-GCM, nonce neuf, contexte authentifié) : 1 test, 0 échec.
- Contrôles natifs par le plugin `FaceVault` de l'application installée, données synthétiques : enveloppe chiffrée v1 ; nonce différent à chaque scellement ; relecture identique ; contexte différent refusé (`INTEGRITY_FAILURE`) ; contenu altéré refusé ; instantané dans `no_backup/face-vault.snapshot` (droits `-rw-------`, propriétaire de l'application) ; aucun texte clair du gabarit sur disque ; instantané relu et clé Keystore stable après arrêt forcé du processus ; purge de l'instantané suivie d'une relecture vide.
- Réserves : appareil de test, pas le Pixel 10a ; clé non qualifiée « matérielle » (FACE-012) ; la purge est vérifiée au niveau du fichier, pas de l'effacement physique de la mémoire flash.

## W3 — Ce qui a été trouvé et ce qui reste

Le script de campagne (`scripts/face-device-w3.mjs`, avec `scripts/face-device-lib.mjs`) pilote l'application par le débogage WebView : création des membres, import des photos du corpus dans la session, autorisation, références, analyse avec accord, suggestions, confirmation, refus, coffre, révocation, échantillons de mémoire (PSS, mémoire disponible), température et durées. Noms, photos et résultats nominatifs ne sont jamais écrits : seuls des compteurs et des durées le sont ; la comparaison avec l'annotation locale n'émet que des totaux.

Résultats sur Samsung Tab A8 (SM-X200, Android 14, 3,5 Go de RAM, batterie 100 %), application `.facetest`, deux exécutions complètes identiques, 26 photos JPG réelles du corpus personnel, trois références (la quatrième personne n'a pas de photo où elle est seule : FACE-021). Application remise à zéro avant chaque exécution ; données de l'application effacées à la fin.

| Étape | Résultat |
| --- | --- |
| Création de 4 membres, import de 26 photos dans la session | Réussi ; import 121–148 s (surtout la préparation des photos par l'application) |
| Autorisation + référence (accord par tâche) | 3/3 créées ; autorisation ≈ 0,6 s, référence 10,3–11,1 s chacune (chargement du moteur inclus) |
| Analyse de 26 photos | Réussie en 54–55 s, soit ≈ 2,1 s/photo ; ≈ 8–11 s de chargement du moteur avant la première photo |
| Suggestions | 33 visages détectés sur 19 photos, 7 photos sans visage ; chaque visage reçoit des propositions (jusqu'à 3), aucun visage sans proposition |
| Confirmation | 1 association confirmée, enregistrée dans le coffre |
| Refus | 1 proposition refusée : aucune association écrite, enregistrement « rejeté » conservé |
| Révocation d'une personne | 1,6 s ; ses associations affichées 1 → 0 ; coffre : références 3 → 2, associations 2 → 1 ; l'envoi d'une nouvelle référence est de nouveau bloqué tant que l'autorisation n'est pas redonnée |
| Mémoire (PSS de l'application) | pic 911 Mo à l'import, 673 Mo pendant la création d'une référence, 524 Mo pendant l'analyse ; mémoire disponible minimale 329 Mo (import), 349 Mo (référence), 468 Mo (analyse) |
| Thermique | température batterie 22,1 → 23,0 °C ; statut thermique Android non relevé |
| Aucun arrêt de l'application pendant le parcours | Constaté |

Comparaison avec l'annotation locale (totaux agrégés, aucun nom) : sur les 26 photos, les trois personnes enrôlées apparaissent dans 26 couples photo-personne de l'annotation ; le premier candidat est correct pour les 26 (rappel 26/26, 0 manquant) et le premier candidat d'une photo est une personne absente de l'annotation dans 4 cas (visages de personnes non enrôlées ou erreurs). **Cette comparaison n'est pas une qualification** : le corpus contient les trois photos de référence elles-mêmes (qui se retrouvent trivialement), les seuils sont provisoires, la comparaison est au niveau photo-personne, aucun taux de fausses acceptations n'est établi, et « Moi » n'est pas enrôlé.

Déroulement et défaut corrigé :

- **Défaut trouvé et corrigé** : la liste des personnes du panneau ne se mettait pas à jour quand une fiche était ajoutée dans Famille (aucun profil proposé tant que l'application n'était pas rechargée). Elle suit maintenant la liste des membres ; la liste des photos se rafraîchit à l'ouverture de Famille.
- La première série de tentatives (le 14 décembre en après-midi) a été interrompue parce que la tablette était utilisée par quelqu'un d'autre ; la reprise s'est déroulée sans interruption.

Commande de reprise (valeurs personnelles passées par variables d'environnement, jamais écrites dans le dépôt) :

```
npm run android:face-test
adb install -r android\app\build\outputs\apk\faceTest\app-faceTest.apk
$env:FACE_CORPUS="<dossier des photos>"; $env:FACE_ANNOTATION="<annotation locale>"
$env:FACE_PEOPLE='[{"name":"<prénom>","reference":"<fichier>"}, …]'
$env:FACE_EVIDENCE_DIR="<dossier hors dépôt>"
node scripts/face-device-w3.mjs
```

## W4 — Intégration produit

- Panneau de Famille : titre « Retrouver vos proches dans vos souvenirs » et mention « Version d'essai », sans avertissement de test inutile ; étapes « 1. Une personne et sa photo de référence » et « 2. Photos à analyser » ; boutons « Enregistrer l'autorisation de cette personne », « Créer la référence sur cet appareil », « Proposer des personnes », « Retirer l'autorisation de cette personne et supprimer sa référence ».
- Texte de l'accord par tâche : traitement local, au plus trois propositions par visage, rien d'associé sans action, fiabilité non qualifiée.
- **Refuser une proposition** (critère de sortie) : bouton « Aucune de ces personnes » ; aucune association écrite ; le meilleur candidat refusé n'est pas reproposé à la réindexation (le coffre garde un enregistrement par visage : les autres candidats peuvent réapparaître). Confirmer une proposition déjà refusée est impossible.
- Le nom de la photo s'affiche dans chaque résultat.
- Portrait ≠ référence : le texte du formulaire de membre et celui de Paramètres › Identification disent désormais que le portrait illustre la fiche et n'identifie pas la personne ; la pastille d'identification vaut « Version d'essai » si la fonction est montée, « À venir » sinon.
- Position : le panneau est placé juste après les groupes dans Famille, avant les documents.

## Tests exécutés

| Vérification | Résultat |
| --- | --- |
| `node --test` face, mémoire familiale, membres | 179 réussis (dont le test du refus d'une proposition) |
| Playwright `settings-structure`, `family-portrait`, `family`, `device-degraded` | 19 réussis après mise à jour du libellé d'identification |
| `npm run check:face-isolation` | Réussi |
| `FaceVaultCryptoTest` sur Tab A8 | Réussi |
| Contrôles natifs du coffre (W2) | 14/14 |
| Parcours W3 sur Tab A8 (2 exécutions, 26 photos réelles) | Réussi deux fois, résultats identiques |
| Suite Playwright complète, build Web standard rejoué après les derniers changements | Non rejoués |

## Réponses aux questions du lot

1. **Le parcours fonctionne-t-il de bout en bout ?** Oui sur la Tab A8 : membre, autorisation, référence, analyse, suggestions, confirmation, refus et révocation (avec purge vérifiée dans le coffre et dans l'interface), sans arrêt de l'application. Pas de test manuel par une personne tierce ; piloté par script.
2. **Performances acceptables sur Pixel 10a ?** Non mesurées sur le Pixel 10a. Sur la Tab A8 (appareil de test de 3,5 Go, pas une référence de performance) : ≈ 11 s par référence, ≈ 2,1 s par photo après ≈ 8–11 s de chargement du moteur, pic de 524 Mo d'application pendant l'analyse, mémoire disponible minimale de 329 Mo (à l'import de photos lourdes, pas pendant l'analyse). Une mesure sur le Pixel 10a reste à faire avant toute conclusion de performance.
3. **Expérience compréhensible ?** Libellés clarifiés et parcours en deux étapes ; non évalué par un utilisateur de test. Points d'attention : le panneau reste long (cases de déclaration, listes), les scores sont affichés comme indicatifs, le refus ne mémorise que le meilleur candidat.
4. **Freins restants :** mesure sur Pixel 10a ; évaluation par un utilisateur de test ; photos analysables seulement si importées pendant la session ; une personne sans photo où elle est seule ne peut pas être enrôlée ; un enregistrement de refus par visage ; fiabilité non qualifiée (seuils provisoires, pas de taux de fausses acceptations, corpus d'essai petit et incluant les photos de référence) ; coffre non qualifié « matériel » ; l'import de photos lourdes consomme jusqu'à 911 Mo.
5. **Place centrale dans la démonstration ?** Elle mérite une place visible dans une démonstration sur le build d'essai, présentée comme « suggère, vous confirmez, tout reste sur l'appareil » et en version d'essai. Elle n'est pas prête pour une présentation comme capacité du produit standard : les gates de qualification et de diffusion restent ouverts. La démo et la visite guidée du build standard gardent « Pas encore disponible ».
