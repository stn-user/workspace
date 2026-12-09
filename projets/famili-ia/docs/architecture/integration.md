# Intégration et accès aux fichiers locaux

Cette page distingue les capacités réellement présentes des choix à mettre en œuvre. Les accès doivent rester limités à ce qui est nécessaire, être expliqués avant la connexion et ne jamais permettre l'écriture ou la suppression des originaux.

## Contrat de la Phase 1

La Phase 1 couvre Web et Android. iOS reste dans la cible du produit, mais est
reporté à la Phase 6 et ne conditionne pas la sortie de cette phase. L'import local
est déclenché uniquement par une sélection explicite ; aucun dossier n'est mémorisé
et aucun scan automatique ne démarre. Les anciennes préférences `enableAutoScan`
et `scanDirectories` sont retirées au chargement. OneDrive repart de la racine
après un arrêt ou un échec, sans checkpoint. Le risque XLS/XLSX est suivi hors des
critères de clôture de la Phase 1.

## Capacités actuelles

### Web

- Les contrôles HTML `input type="file"` permettent une sélection explicite d'un ou plusieurs fichiers. `accept` est une indication pour le sélecteur, pas une validation ; l'application doit toujours contrôler type et taille après sélection.
- L'import local manuel et les sélecteurs de dossier partagent la même liste validée : TXT, Markdown, PDF, DOCX, XLSX, XLS, JPEG/JPG et PNG. Les limites sont 1 Mio pour TXT/Markdown/Word/Excel, 10 Mio par PDF et 20 Mio par photo. Les sélecteurs filtrent ces extensions, mais l'application revalide le type et la taille après sélection. `.doc`, HEIC/HEIF et WebP ne sont pas des formats de l'import produit, même si des fonctions de lecture isolées peuvent les reconnaître.
- Les fichiers sont traités par lots de cinq pendant que l'application reste ouverte ; le bouton « Arrêter l’import » interrompt les lots suivants, tandis que les fichiers déjà en traitement peuvent se terminer. Ce traitement n'est pas un service poursuivant l'indexation lorsque l'application est fermée ou en arrière-plan système. Les originaux ne sont ni déplacés ni modifiés. Le niveau d'extraction dépend du format et doit rester visible.
- Le lecteur PDF extrait le texte incorporé avec PDF.js et applique, sur les pages sans texte, Tesseract.js avec le modèle français embarqué. Worker, cœur WebAssembly et modèle sont servis par l'application ; aucun CDN ni service d'OCR ne reçoit le contenu. Cette OCR Web concerne les PDF, pas les images importées. L'application Web complète n'est pas pour autant garantie hors ligne (aucun service worker).
- Un contrôle `capture="environment"` propose une capture caméra au navigateur compatible ; il ne garantit ni l'ouverture d'une caméra ni un sélecteur de photothèque uniforme.
- La sélection de dossier Web dépend de `showDirectoryPicker` ou de `webkitdirectory`, selon le navigateur ; elle est ponctuelle et explicite, sans mémorisation du dossier ni scan ultérieur.
- Le bilan d'un import affiche, par fichier, les copies indexées, les fichiers ignorés (format/taille non pris en charge ou doublon exact), les échecs avec motif et les éléments non traités après un arrêt. Une empreinte SHA-256 locale empêche de réindexer les copies identiques connues ; elle n'est pas transmise à un fournisseur.
- Le traitement du contenu importé est exécuté côté client. Aucun service worker n'a été trouvé : l'accès hors ligne complet de la version Web n'est donc pas garanti. Après chargement de l'application, une sélection locale peut être lue sans envoyer le fichier à un service Famili-IA, mais cela ne garantit pas que l'application puisse être ouverte hors ligne.

### Android / Capacitor

- Le projet comprend une cible Android et les plugins `@capacitor/filesystem` et `@capacitor/camera`. Le sélecteur photo système est raccordé au parcours d'import : jusqu'à cinq photos JPEG/PNG choisies explicitement sont lues localement puis soumises aux contrôles de taille et au traitement existants. Le bouton n'est visible que sur Android ; aucune permission générale de photothèque n'est demandée par ce parcours.
- Google Drive conserve le sélecteur officiel et la portée `drive.file` sur le Web. Sur Android, le sélecteur Google ne renvoyant pas correctement le choix à l'application, le parcours utilise l'autorisation Android Google et un navigateur de fichiers construit dans Famili-IA à partir de l'API Drive. Il demande `drive.readonly` (lecture de l'ensemble du Drive), mais Famili-IA n'importe que les fichiers cochés par l'utilisateur ; aucune écriture ni suppression n'est demandée. Cette portée est sensible/restreinte selon les règles Google : compte de test uniquement pour la bêta, statut et exigences de vérification à confirmer avant toute diffusion plus large.
- L'import de fichiers passe par une action de sélection explicite dans la WebView ; le sélecteur photo Capacitor reste un parcours distinct. L'ancienne utilité de parcours `Filesystem.Directory.Documents` n'est pas raccordée à l'import de la Phase 1. Sur Android 11 et ultérieur, ce répertoire ne donne de toute façon pas un accès général aux fichiers personnels ; aucune permission de lecture générale des médias ou du stockage n'est déclarée.
- Le lecteur importe les plugins Capacitor Filesystem et OCR natifs ; l'OCR de PDF scannés et d'images peut fournir des segments locaux indexables. L'OCR Web partagée concerne les PDF seulement ; le parcours natif reste celui des images. Ces essais de Phase 1 ne constituent pas une validation complète de l'OCR native et ne changent ni les limites d'accès aux fichiers ni la sélection explicite.
- La sélection photo est couverte par des tests unitaires pour l'annulation, la limite, les formats et les erreurs de lecture. La synchronisation Capacitor et une compilation Gradle Debug ont réussi sous Windows avec la chaîne locale Java/SDK ; la signature et l'identifiant de l'APK ont été vérifiés. La Phase 1 a été validée sur Galaxy Tab A8 (`SM_X200`, Android 14/API 34), avec l'APK dont le SHA-256 est consigné dans le [plan](../../DEVELOPPEMENT_PLAN.md) : import local/photo, Google Drive, OneDrive et Dropbox sur comptes de test. La suppression d'une copie dans Famili-IA a laissé l'original chez le fournisseur.
- Les fichiers locaux de l'application peuvent être traités sans serveur, mais l'absence de test hors ligne sur appareil et le cas de fournisseurs médias cloud empêchent de promettre une disponibilité hors ligne universelle.
- Les fichiers locaux de l'application peuvent être traités sans serveur, mais l'absence de test hors ligne sur appareil et le cas de fournisseurs médias cloud empêchent de promettre une disponibilité hors ligne universelle.

#### Construire un APK Debug sous Windows

Prérequis : dépendances du projet installées avec `npm ci`, Node.js 22.12 ou ultérieur,
JDK 21, Android SDK Platform 36 et Build Tools 35.0.0. Les Platform Tools
fournissent `adb` pour les futurs essais sur appareil ; aucun émulateur n'est requis.
Les outils et leurs licences doivent être installés séparément ; le script ne les
installe pas et ne modifie pas le PATH global.

Depuis la racine du dépôt :

```powershell
npm run android:check
npm run android:debug
```

Le script [build-android-debug.ps1](../../scripts/build-android-debug.ps1)
utilise `JAVA_HOME` et `ANDROID_HOME` (ou `ANDROID_SDK_ROOT`) s'ils sont définis.
Sinon, il cherche respectivement `%LOCALAPPDATA%\FamiliIA\toolchains\jdk-21` et
`%LOCALAPPDATA%\FamiliIA\toolchains\android-sdk`. Un chemin explicite invalide ou
deux chemins SDK contradictoires provoquent une erreur, sans remplacement silencieux.
`android:check` contrôle les prérequis sans compiler.

`android:debug` construit le Web, synchronise **Android uniquement**, puis exécute
`gradlew.bat --no-daemon --max-workers=2 :app:assembleDebug`. Le wrapper utilise
Gradle 8.14.3, avec vérification SHA-256 de sa distribution ; AGP est en version
8.13.0. Le premier lancement nécessite Internet pour Gradle et ses dépendances.
Les ressources Web sont embarquées : un `server.url` de développement est refusé.
La commande contrôle la signature, l'identifiant du paquet, le caractère Debug et
la présence de la page Web dans l'APK ; elle affiche son chemin, sa taille et son SHA-256.
Elle n'exécute aucune suite de tests et n'installe rien sur un appareil.

Artefact attendu :
[`android/app/build/outputs/apk/debug/app-debug.apk`](../../android/app/build/outputs/apk/debug/app-debug.apk).
La signature Debug locale n'est pas une signature de distribution. Conserver la
même clé Debug hors dépôt pour mettre à jour une installation d'essai sans devoir
la désinstaller ; une désinstallation peut effacer ses données locales.
« Reproductible » désigne ici une procédure réexécutable, pas une identité binaire
garantie entre machines ou clés de signature différentes.

Deux constructions successives ont réussi avec le même SHA-256 sur cette machine
(APK de 56 386 030 octets). Le préflight a également refusé un JDK absent, un SDK
absent et des variables SDK contradictoires. Aucune campagne exhaustive n'a été lancée.

Ce build ne valide ni le démarrage ni les parcours natifs sur appareil.
Le manifeste **fusionné de l'APK** contient `INTERNET` et `ACCESS_NETWORK_STATE`,
ajoutées par la dépendance transitive Google DataTransport, même si le manifeste
source de l'application ne les déclare pas directement. Aucune permission de
lecture des médias ou du stockage n'y figure. Les dépendances natives, leurs
échanges réseau et les connecteurs cloud restent à qualifier pour la bêta ;
ne pas déduire une absence de réseau du seul manifeste source.
La synchronisation chiffrée multi-appareils n'est pas implémentée. Ces points, les
essais hors ligne, l'OCR, les permissions et la conservation des données restent
distincts de la compilation ; iOS nécessite toujours macOS/Xcode.

### iOS — reporté à la Phase 6

- Aucune cible iOS générée ou configurée n'est présente dans le dépôt. La création, la configuration, les descriptions d'usage requises dans `Info.plist` et la validation sur appareil relèvent de la Phase 6 ; aucun de ces points ne bloque la Phase 1.
- Le plugin Filesystem seul ne constitue pas un sélecteur de photothèque ; ne pas présenter un scan de dossiers iOS comme une fonctionnalité existante.

## Décision de périmètre pour les photos

1. **Web** : conserver la sélection manuelle explicite comme parcours de base, avec validation réelle du type et de la taille. Prévoir le choix de fichiers, pas l'accès permanent à la photothèque ni un scan automatique en arrière-plan.
2. **Android** : utiliser le sélecteur système photo raccordé, limité aux éléments choisis. Ne pas demander de permission générale de lecture des médias pour ce parcours ; valider sur appareils avant annonce de disponibilité.
3. **iOS** : le sélecteur du plugin est disponible à intégrer, mais ne pas annoncer de prise en charge native avant ajout d'une cible, configuration d'`Info.plist` et validation sur appareil.
4. **Formats initiaux retenus à l'évaluation 15.3.b** : JPEG et PNG, cohérents avec l'import manuel actuel et la couverture déclarée du parseur candidat. HEIC/HEIF et WebP restent hors engagement jusqu'à validation ultérieure sur les cibles visées.
5. **Hors ligne** : viser un traitement local des images sélectionnées ; qualifier séparément l'ouverture hors ligne de l'application et l'accès aux médias fournis par des services distants.

Le parseur `exifr` extrait désormais en local les seules balises nécessaires (date, offset, orientation, dimensions, appareil). Il n'ouvre le bloc GPS qu'après consentement distinct enregistré dans le profil, désactivé par défaut. Retirer le consentement efface les coordonnées GPS déjà persistées ; le rétablir ne restaure pas les anciennes coordonnées et ne s'applique qu'aux nouvelles importations. Aucun EXIF ni fichier photo n'est transmis à un service distant par ce parcours.

L'étape 15.3.c a défini le sous-objet versionné `photoMetadata` et ses validateurs/migrations dans `photo-metadata.js`. `state.js` valide ce sous-objet à l'ajout d'un document et migre les enregistrements photo v0 valides lors de leur chargement. L'aperçu d'un document image affiche uniquement son texte extrait, pas l'image binaire ni ses EXIF. Les exports JSON et PDF masquent les coordonnées GPS par défaut ; l'état local reste inchangé. Les fixtures et mesures de 15.3.e sont documentées dans [l'audit de la phase 15](./phase-15-intelligence-audit.md) ; elles couvrent un corpus limité de trois groupes d'appareils, et le profilage mobile reste à réaliser.

## Confirmation locale d'échéance — A4

Recherche et Assistant partagent le parcours de [propositions confirmées](assistant-enrichi.md#a4-local-livré--propositions-et-confirmations-communes).
Il ne demande aucun accès supplémentaire aux fichiers ou aux sources cloud,
ne modifie pas les originaux et ne déclenche pas de notification immédiate.

La préparation réutilise les fiches et segments de l'index commun.
`confirmDocumentDeadline()` dans [state.js](../../state.js) revalide l'identité
complète, la provenance, la preuve et l'admissibilité, puis sérialise la mutation.
`putConfirmedDocumentAlert()` dans [db.js](../../db.js) prépare le stockage avant
une transaction IndexedDB unique couvrant `documents` et `alerts`.
Les comparaisons d'état persistant avant et dans la transaction empêchent
d'écraser une modification concurrente ou de recréer une copie supprimée.
Seul `transaction.oncomplete` autorise la publication en mémoire ; un abandon
annule toutes les écritures. Les confirmations répétées contrôlent aussi les
enregistrements persistés avant de renvoyer le rappel existant sans écrire.

Le parcours reste limité aux propositions déterministes actuellement admissibles.
La correction manuelle historique et la réconciliation automatique des alertes
gardent leurs entrées distinctes ; A4 ne les transforme pas en transaction globale.

## Sources et vérification

Capacités du dépôt vérifiées le 2 novembre 2026 (`index.html`, `app.js`, `local-files.js`, `capacitor.config.json`, `android/app/src/main/AndroidManifest.xml`, `package.json`) :

- [Capacitor Filesystem](https://capacitorjs.com/docs/apis/filesystem) — limites de `Directory.Documents` sur Android 11+, accès `content://` et exigences de confidentialité iOS.
- [Capacitor Camera](https://capacitorjs.com/docs/apis/camera) — `chooseFromGallery`, formats et sélection multiple ; intégration Android synchronisée, cible iOS absente.
- [Android Photo Picker](https://developer.android.com/training/data-storage/shared/photopicker) — sélection d'images par l'utilisateur sans accès général à la photothèque ; le sélecteur peut utiliser un fournisseur cloud disponible.
- [MDN : attribut `accept`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/accept) — filtre indicatif, ne remplaçant pas la validation.
- [MDN : `showOpenFilePicker`](https://developer.mozilla.org/en-US/docs/Web/API/Window/showOpenFilePicker) — activation utilisateur requise et disponibilité à détecter ; API non retenue comme seule voie Web.
