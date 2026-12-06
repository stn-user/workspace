# Fixtures synthétiques E.5

## Jeu canonique

Le générateur `scripts/generate-face-e5-fixtures.mjs` produit 50 PNG RGBA de
64 × 64 pixels. Chaque image est une mosaïque abstraite de cellules colorées,
créée depuis une graine fixe et une palette locale. Le générateur ne lit aucun
fichier d'entrée, n'encode aucun visage ou profil, n'ajoute pas de métadonnées
EXIF et n'effectue aucune requête réseau.

L'encodage PNG est construit avec des blocs DEFLATE non compressés, des chunks
fixes et sans horodatage. Le résultat est reproductible sans dépendre d'une
version de navigateur, d'encodeur PNG ou de bibliothèque de compression. Le
manifeste contient, pour chaque fichier, son nom, sa taille et son SHA-256.

Commandes depuis `projets/famili-ia/` :

```powershell
npm run fixtures:e5:generate
npm run fixtures:e5:verify
```

Le générateur refuse d'écraser un dossier non vide qui ne correspond pas
exactement au jeu attendu. `--out <dossier>` permet d'utiliser un autre
emplacement; `--verify --out <dossier>` vérifie uniquement les octets et le
manifeste, sans modification.

## Emplacements

- Copie canonique sur ce poste :
  `%LOCALAPPDATA%\FamiliIA\face-e5-fixtures-v1\`
- Jeu v2 de charge complète :
  `%LOCALAPPDATA%\FamiliIA\face-e5-fixtures-v2\`
- Copie destinée à la sélection dans Android :
  `Documents/Famili-IA-E5/`
- Copie v2 destinée à la sélection dans Android :
  `Documents/Famili-IA-E5-v2/`

Pour la campagne, transférer le contenu du dossier canonique vers le dossier
Android ci-dessus par un moyen local autorisé, puis sélectionner les PNG en
plusieurs fois si nécessaire. Aucun transfert vers l'appareil n'est effectué
par le générateur. Le manifeste accompagne les images et sert à vérifier
l'intégrité avant campagne.

## Jeu v2

Le jeu v1 reste inchangé. Le v2 est généré séparément avec :

```powershell
npm run fixtures:e5:v2:generate
npm run fixtures:e5:v2:verify
```

Il comprend 25 mosaïques abstraites sans visage et 25 copies bit-à-bit d'une
paire de visages dessinée procéduralement par
`tests/fixtures/synthetic-face-image.js`. La paire sert à exécuter YuNet et
SFace pendant le lot de 50 ; les copies répétées ne représentent ni 25
personnes ni une distribution photographique. Le jeu ne contient aucune photo,
identité, donnée de profil, métadonnée EXIF ou annotation d'identité. Le
manifeste décrit la catégorie, la taille et le SHA-256 de chaque PNG.

Les images v2 sont des fixtures de charge intégrée, pas un corpus d'évaluation
E.4 : elles ne qualifient ni détection, ni rapprochement, ni FAR/FRR. Elles
restent hors du dépôt, de `public/`, de `dist/` et de l'APK. Pour Android,
copier localement les 50 PNG et `manifest.json` vers
`Documents/Famili-IA-E5-v2/`, puis sélectionner les 25 premiers fichiers et
les 25 suivants dans la tâche QA. Comparer les noms et SHA-256 au manifeste
avant le transfert ; vérifier de nouveau la copie sur appareil avant la
campagne. La vérification sur appareil reste à effectuer.

## Séparation du build

Les jeux sont générés hors du dépôt et ne sont pas ajoutés à `public/`, à
`dist/` ou à l'APK. Le mode Vite `face-e5` ne copie que les modèles et notices
de test dans `dist/face-e5/models/`; le build standard ne les inclut pas. Les
images de campagne restent dans le dossier local ou dans le dossier
`Documents/Famili-IA-E5-v2/` sur l'appareil.
