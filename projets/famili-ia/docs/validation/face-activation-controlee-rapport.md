# Activation contrôlée de l'identification des membres — rapport d'avancement W1–W4

**Date : 14 décembre 2026.** Phase 7ter. Décision de pilotage : FACE-034 (photos réelles autorisées dans une campagne contrôlée, appareil et corpus personnels de test, traitement local, aucune synchronisation, aucune activation dans le standard). Suite de [U-06](../ux/u06-activation-controlee-identification.md).

## Statut

| Lot | Statut | Preuve |
| --- | --- | --- |
| W1 — Profil de build dédié | **Terminé** | APK `fr.familiia.app.facetest` construit, signature et paquet vérifiés ; poids YuNet/SFace contrôlés dans l'archive ; `npm run check:face-isolation` : standard sans poids ni worker |
| W2 — Coffre Android | **Terminé** sur Samsung Tab A8 (SM-X200, Android 14) ; non rejoué sur Pixel 10a | `FaceVaultCryptoTest` réussi sur appareil ; 14/14 vérifications natives ([preuve](./face-activation-controlee-w2.json)) |
| W3 — Parcours complet sur appareil | **Non terminé** | Voir « Ce qui reste » : tablette utilisée par une autre personne, l'application a été fermée à chaque tentative |
| W4 — Intégration produit | **Terminé** (code et tests) ; non vu sur appareil au-delà du panneau | Libellés, portrait ≠ référence, position dans Famille, refus d'une proposition |

**Critère de sortie non atteint** : aucune référence, suggestion, confirmation ni révocation n'a encore été exécutée sur appareil avec des photos réelles. Le lot n'est donc pas clos.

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

Premières exécutions sur appareil :

- Le panneau d'identification s'affiche dans Famille avec les nouveaux libellés.
- **Défaut trouvé et corrigé** : la liste des personnes du panneau ne se mettait pas à jour quand une fiche était ajoutée dans Famille (aucun profil proposé tant que l'application n'était pas rechargée). Elle suit maintenant la liste des membres ; la liste des photos se rafraîchit à l'ouverture de Famille.
- **Blocage** : les tentatives suivantes ont été interrompues parce que la tablette est utilisée par quelqu'un (Netflix au premier plan) et que l'application d'essai est fermée depuis les applications récentes (`REMOVE TASK`). Aucune mesure fiable de durée ou de mémoire n'a été obtenue. Je n'ai pas relancé l'application après avoir constaté ce comportement.

Pour terminer W3 : laisser la tablette libre et branchée (batterie à 1 % pendant l'essai, charge lente) ou utiliser le Pixel 10a ; la Tab A8 ne sert pas de référence de performance. Le corpus (26 JPG) et les références (une par personne ayant une photo où elle est seule ; l'une des quatre personnes n'en a pas) sont prêts.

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
| Suite Playwright complète, build Web standard rejoué après les derniers changements | Non rejoués |

## Réponses aux questions du lot (état actuel)

1. **Le parcours fonctionne-t-il de bout en bout ?** Pas démontré : le coffre natif est validé, le panneau est affiché sur appareil, mais la chaîne référence → suggestion → confirmation → révocation n'a pas été exécutée sur appareil.
2. **Performances sur Pixel 10a ?** Non mesurées (aucun essai sur le Pixel 10a ; essais Tab A8 interrompus).
3. **Expérience compréhensible ?** Libellés clarifiés ; aucun retour d'utilisateur de test.
4. **Freins restants :** exécuter W3 ; photos importées seulement pendant la session ; un enregistrement de refus par visage ; une personne sans photo où elle est seule ne peut pas être enrôlée (un seul visage exigé) ; qualification de la fiabilité inexistante.
5. **Place dans la démonstration :** à décider après W3. En attendant, la démo et la visite guidée gardent le libellé « Pas encore disponible » du build standard.
