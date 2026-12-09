# Connexion aux sources en ligne (Google Drive, OneDrive, Dropbox)

Les connecteurs sont présents dans l'application mais restent **désactivés tant que leurs identifiants publics manquent au moment du build**. Ces identifiants ne sont pas des secrets (jamais de client secret ni de jeton dans le dépôt) ; ils vont dans `.env.local`, ignoré par Git. Le modèle est `.env.example`.

| Variable | Rôle |
| --- | --- |
| `VITE_GOOGLE_CLIENT_ID`, `VITE_GOOGLE_API_KEY`, `VITE_GOOGLE_APP_ID` | Google Drive sur le Web (Picker, portée `drive.file`) |
| `VITE_GOOGLE_ANDROID_CLIENT_ID` | Google Drive dans l'application Android |
| `VITE_MICROSOFT_CLIENT_ID` | OneDrive personnel (Microsoft Graph `Files.Read`) |
| `VITE_DROPBOX_APP_KEY` | Dropbox (code + PKCE, `files.metadata.read` et `files.content.read`) |

Après modification de `.env.local` : redémarrer Vite avec `npm run dev:oauth`, puis ouvrir exactement `http://localhost:5179`. Le port est fixe pour que les URI OAuth correspondent aux consoles des fournisseurs ; si ce port est occupé, arrêter l'autre serveur au lieu d'utiliser le port de remplacement. Pour Android, reconstruire l'APK (`npm run android:debug`). Les variables sont lues au build, jamais à l'exécution.

## URI de retour à enregistrer chez chaque fournisseur

Le domaine, le protocole, le port et le chemin doivent correspondre exactement ; `localhost` et `127.0.0.1` ne sont pas interchangeables.

| Source | Web (exemple local) | Android |
| --- | --- | --- |
| Google | Origine JavaScript autorisée : `http://localhost:5179` | Client Android : paquet `fr.familiia.app` et empreinte SHA-1 de la clé de signature |
| OneDrive | Plateforme « Application monopage » : `http://localhost:5179/microsoft-redirect.html` | Plateforme Android : `msauth://fr.familiia.app/<hash de la clé de signature>` (valeur actuellement codée dans `app.js`) |
| Dropbox | `http://localhost:5179/dropbox-redirect.html` | `fr.familiia.app://oauth/dropbox` |

Le hash Microsoft est la valeur base64 du SHA-1 du certificat qui signe l'APK. Une clé de debug différente donne un autre hash : l'enregistrer ou signer avec la clé enregistrée, sinon la connexion OneDrive native échoue.

## Ce que fait chaque source

- **Google Drive** : uniquement les fichiers que vous choisissez dans le sélecteur (`drive.file`). Parcourir tout le Drive exigerait une portée restreinte soumise à vérification Google ; ce n'est pas demandé.
- **OneDrive et Dropbox** : la connexion ne lance aucune indexation. « Tout indexer » parcourt le compte autorisé. OneDrive indexe le texte TXT/Markdown/PDF (PDF scannés traités localement en OCR français), conserve les métadonnées des photos et ignore les autres formats, qui ne sont pas enregistrés dans Famili-IA. Les copies OneDrive déjà présentes avant cette règle ne sont pas supprimées automatiquement ; elles peuvent être retirées individuellement dans « Vos données ». Dropbox garde les autres formats en métadonnées seules. L'OCR est exécuté par les ressources fournies avec Famili-IA, sans envoyer le document à un service d'OCR.
- Depuis l'Importer, **un clic sur la ligne** Google Drive, OneDrive ou Dropbox lance directement la connexion (plus de dialogue de choix). Pour OneDrive et Dropbox, la connexion ouvre ensuite le détail d'indexation avec « Tout indexer » ; un nouveau clic sur la ligne d'une source connectée rouvre ce détail, et un clic pendant une connexion Dropbox l'annule. Les erreurs de connexion s'affichent sur la ligne.
- Le parcours **continue en arrière-plan** quand vous fermez la fenêtre ou changez d'écran, tant que Famili-IA reste ouvert au premier plan. Une barre fine, collée en bas du contenu et visible dans toutes les vues, indique que l'indexation est en cours ; un clic dessus ouvre le détail (statut, arrêt, revue des changements). Elle n'affiche aucun pourcentage : le total n'est pas connu. Fermer ou mettre l'application en arrière-plan l'interrompt ; les copies déjà ajoutées sont conservées, et Dropbox propose de reprendre depuis son point de reprise local.
- Aucun jeton n'est conservé par l'application au-delà de la session en mémoire : après fermeture, la connexion est à refaire. Lors d'une purge, Google est révoqué à distance et le jeton Android est aussi retiré du cache Google Play Services ; si l'une des deux opérations échoue, l'application le signale. Si l'API Google répond 401 sur Android, le jeton est retiré du cache et l'utilisateur peut relancer Google Drive pour obtenir une nouvelle autorisation. Une indexation automatique appli fermée (service Android et jeton conservé) n'est pas livrée ; elle exigerait une décision et une revue dédiées.
- Dans « Vos données », supprimer une copie retire uniquement son enregistrement local Famili-IA et les alertes qui lui sont liées ; aucune commande de suppression n'est envoyée au fournisseur, l'original reste inchangé.
