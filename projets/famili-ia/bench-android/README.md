# Banc d'essai Android (isolé de Famili-IA)

Banc de mesure E.5 sur appareil réel : un APK distinct (`fr.familiia.facebench`) charge une page locale dans un WebView.
Données **synthétiques uniquement** ; aucun traitement de photo de personne tant qu'un corpus autorisé n'est pas approuvé
(phase C bloquée). Rien ici n'est importé par `app.js`, Capacitor ni le build de Famili-IA.

## Prérequis
- Appareil en débogage USB, ordinateur autorisé ; sur Xiaomi, « Installer via USB » et acceptation de chaque installation.
- Toolchain Android de Famili-IA (`npm run android:check`), Node, Vite.

## Lancer
```powershell
powershell -File bench-android\scripts\run-bench.ps1 -Scenarios S0,S1,S2 -KeepInstalled
```
Options : `-DeviceSerial` (plusieurs appareils ou débogage sans fil `adresse:port`), `-WarmRuns`, `-S2Runs`, `-ColdPasses`,
`-RequireUnpowered` (refuse un appareil alimenté : mesures batterie/température), `-MaxStartTempC`, `-CooldownSeconds`.

Débogage sans fil (Android 11+) pour mesurer sans charge USB : `adb pair <ip:port>` puis `adb connect <ip:port>`,
débrancher le câble, puis `-DeviceSerial <ip:port> -RequireUnpowered`.

## Scénarios
| Scénario | Contenu |
|---|---|
| S0 | Repos |
| S1 | Initialisation : 5 démarrages à froid (redémarrage de l'application) et une série continue |
| S2 | 50 images synthétiques, plusieurs passages, annulation après le premier résultat |
| S3 | Images de 0,8 à 52 millions de pixels : décodage borné, analyse, profil mémoire par taille (images PNG synthétiques générées par `make-s3-images.mjs`, ignorées par Git) |

## Résultats
- Bruts (durées, mémoire, températures ; aucune image ni vecteur) : `%LOCALAPPDATA%\FamiliIA\bench-results\<horodatage>`.
- Agrégés (`summary.md`, `summary.json`) : à copier dans `docs/validation/bench-android/` après relecture.
- Le renderer du WebView est identifié par différence avec les processus présents avant le lancement.

## Limites
`pm clear` et l'injection de touches sont refusés sur certains appareils ; l'écran est maintenu allumé par
`svc power stayon usb` (restauré en fin de campagne). Les critères d'acceptation E.5 sont fixés avant les campagnes
suivantes à partir des valeurs observées ; ils ne sont pas appliqués par ces scripts.
