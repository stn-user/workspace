# Cycle de vie des données faciales — brouillon préparatoire E.6

**Statut :** document de travail pour décision produit, revue sécurité et avis
juridique France/UE. Ce n'est ni une politique publiée, ni une AIPD achevée, ni
une preuve de conformité ou d'implémentation. Aucune donnée faciale réelle ne doit
être utilisée sur la base de ce brouillon.

## État vérifié et décisions connues

- Le build standard et la production restent sans parcours facial. Le profil de
  build dédié `face-test` raccorde le fournisseur Android AES-256-GCM/Android
  Keystore et son adaptateur Capacitor pour persister les gabarits et associations
  confirmées, avec purge du coffre. Ce raccordement n'est pas vérifié sur appareil
  ni revu ; les tests JavaScript utilisent un fournisseur fictif. Les identifiants
  de profil/référence et l'empreinte photo sont des métadonnées en clair. Le module isolé
  `face-consent.js` stocke des reçus minimaux locaux, mais n'est pas encore
  raccordé à un parcours applicatif.
- Décision produit du 4 décembre 2026 : l'utilisateur doit donner un accord
  explicite avant **chaque indexation faciale**. Cet accord de tâche ne remplace pas
  l'autorisation faciale distincte déjà retenue pour chaque personne inscrite.
- Décision produit du 4 décembre 2026 (FACE-015) : les profils inscrits et
  autorisés peuvent être associés automatiquement après qualification ; aucune
  validation par photo n'est requise. L'utilisateur pourra consulter, corriger ou
  supprimer les associations après coup. Non-correspondance et ambiguïté restent
  sans attribution. Cette règle automatique reste non qualifiée. FACE-029 maintient
  les sorties E.4/E.5 aux candidats et mesures agrégées. Décision distincte du
  responsable, 8 décembre 2026 (FACE-031) : le build `face-test` peut afficher les
  1 à 3 meilleurs scores bruts et enregistrer une association uniquement après
  confirmation humaine ; cette exception ne vaut ni qualification E.4 ni activation
  en production.
- Le 7 décembre 2026, le propriétaire a autorisé la préparation d'une recette
  locale sur les 27 JPG retrouvés si les preuves historiques manquent. Cette
  autorisation interne ne prouve pas l'autorisation des personnes représentées.
  Aucune nouvelle lecture ou analyse n'est réputée effectuée par cette décision ;
  les prérequis applicables doivent être vérifiés avant l'exécution.
- Le traitement envisagé reste local. Aucun octet photo, recadrage, embedding ou
  résultat facial ne doit être transmis à un service d'IA ni synchronisé.
- Le stockage du build de test utilise le coffre Android local pour les gabarits
  et associations confirmées ; les vecteurs des photos analysées restent
  temporaires. Aucune persistance biométrique Web n'est activée. La validation du
  fournisseur, les durées, la rotation des clés et la purge sur appareil restent
  à vérifier.

Une permission système (caméra, photos ou accès à une source) et un consentement
dans l'application sont des notions distinctes. La sélection d'une photo, la
connexion d'un fournisseur, l'indexation documentaire et l'accord de l'utilisateur
avant une tâche ne prouvent pas à eux seuls l'autorisation de chaque personne
concernée ni le fondement juridique applicable.

La vérification `aapt dump permissions` de l'APK Debug consignée dans le
[dossier E.6](../README.md) ne relève pas de permission générale photos/caméra.
Cela décrit l'APK inspecté, pas les accès d'un futur parcours. Les portées OAuth
des connecteurs sont également des autorisations techniques de source, pas un
accord biométrique.

## Règles de consentement produit décidées, validation juridique distincte

### Avant chaque indexation

Avant le premier traitement facial de chaque nouvelle tâche d'indexation, l'application devra
présenter la finalité, les sources et éléments couverts, les données traitées, le
traitement local, les limites, la durée de la tâche et la commande d'arrêt. Aucun
contrôle ne devra être précoché ; l'absence de réponse ou le refus empêchera le
démarrage. Un nouvel accord sera demandé à chaque indexation, même si la source ou
le compte avait déjà été autorisé.

**Reçu produit décidé (FACE-016) :** version de l'information présentée,
date/heure, portée « indexation faciale locale » et décision acceptée/refusée ;
conservation locale pendant 90 jours maximum, puis suppression automatique.
N'enregistrer ni identifiant de tâche, photo, nom de fichier, profil, visage,
embedding, jeton OAuth ni contenu documentaire. Le reçu n'autorise jamais une
tâche ultérieure. Le module isolé implémente ce schéma ; il ne rend pas le parcours
applicatif disponible et ne constitue pas une validation juridique. La suppression
est programmée pendant que l'application est ouverte et les reçus déjà échus sont
nettoyés au prochain démarrage ; un navigateur fermé n'exécute pas de minuterie
locale, donc l'effacement matériel à l'instant exact de l'échéance n'est pas
garanti hors exécution de l'application. Un reçu expiré n'est jamais utilisable
pour autoriser une tâche.

### Autorisation individuelle

Avant l'enrôlement d'une personne, recueillir et documenter une autorisation
distincte couvrant la création et l'utilisation de sa référence faciale. La photo
de profil ou son ajout par un autre membre du foyer ne vaut pas accord. La personne
ne devient pas candidate à un rapprochement nominatif sans autorisation active.
Pour les mineurs, l'autorité du représentant, l'information et la prise en compte
de l'enfant selon son âge restent à définir avec un conseil compétent.

**Preuve envisagée, non implémentée :** conserver au minimum le statut, la version
de l'information, la date, la portée et l'identifiant local du profil concerné ;
ne pas conserver de copie de pièce d'identité ou de signature sans nécessité
établie. Le responsable de l'enregistrement, les moyens de vérifier l'autorité
pour un mineur, la durée de validité et la nécessité de renouveler cet accord à
chaque indexation restent ouverts.

### Retrait pendant une tâche

L'interface cible devra permettre à l'utilisateur d'annuler la tâche sans
justification et sans obstacle. Selon FACE-017, aucune nouvelle photo ne démarre
après la demande ; une analyse déjà en cours peut finir, mais aucun résultat
supplémentaire n'est émis. Ses buffers temporaires sont libérés à la fin et la
tâche passe à l'état annulé. Le module isolé couvre le signal coopératif et l'état
annulé sur données synthétiques ; le parcours utilisateur et le nettoyage du
moteur réel restent à intégrer et vérifier. Le retrait de l'autorisation
individuelle d'un profil et ses effets sur les associations persistées restent
des décisions distinctes à cadrer.

## Cycle de vie cible et preuves à produire

| Étape | Règle de travail proposée | Décisions ou preuves encore requises |
|---|---|---|
| Création | Référence fournie volontairement pour un profil ; accord individuel documenté avant calcul du gabarit. Calcul local, au moment d'une action explicite. | Identité/autorité du donneur d'accord, choix et provenance de la photo, nécessité de conserver la photo de référence, test de refus et absence d'écriture. |
| Indexation | Accord utilisateur distinct avant chaque indexation faciale. Limiter le travail aux sources et éléments indiqués, l'arrêter sur refus ou annulation. | Définir la liste des données accessibles à chaque source, les portées fournisseur, la preuve minimale et le comportement si la source change. |
| Visages non inscrits | Ne jamais leur attribuer de nom ni créer de profil. | **Question bloquante pour tout traitement réel :** un détecteur peut-il temporairement détecter, recadrer, extraire un vecteur ou comparer un visage non inscrit sans son accord préalable ? L'accord de l'utilisateur ne doit pas être réputé couvrir ces tiers. Avis juridique requis avant d'arrêter la règle. |
| Stockage | Le build de test scelle les gabarits et associations dans le coffre Android ; les vecteurs analysés restent temporaires. Depuis R2 (D-R6), le coffre conserve aussi, dans un bloc scellé distinct, les empreintes SHA-256 des photos déjà analysées (aucun nom, aucune photo, aucun score) pour définir les « nouvelles photos » ; elles sont purgées par « Tout supprimer », par la réanalyse globale et lorsque la dernière référence disparaît. Pas d'export ni de synchronisation biométrique. | Tests synthétiques du schéma, lecture, migration et purge ; fournisseur non vérifié sur appareil. Identifiant de profil et empreinte de photo restent des métadonnées ; accès, rotation, durées et sauvegardes restent à valider. |
| Utilisation | Les profils avec autorisation active sont candidats ; le build de test affiche au plus trois scores bruts et n'écrit qu'après confirmation humaine. Non-match et ambiguïté restent sans attribution. L'association automatique FACE-015 reste post-qualification et inactive. | Définir l'accès au coffre, les cas de profil partagé et l'effet du retrait d'autorisation sur les associations existantes ; aucune qualification ni FAR n'est établi. |
| Retrait | Invalider l'autorisation, bloquer les utilisations futures et annuler les tâches concernées avant la purge. | Vérifier le retrait, le traitement des associations confirmées, les sauvegardes et la preuve minimale conservable. |
| Suppression | Supprimer le gabarit, les recadrages/vecteurs temporaires, caches et dérivés de l'application concernés ; préserver les originaux de l'utilisateur et ne rien supprimer chez un fournisseur source. | Définir une purge idempotente et testable, les copies/sauvegardes couvertes, le délai et la réponse en cas d'échec. Ne pas promettre l'effacement physique garanti sur mémoire flash. |
| Audit | Produire une preuve locale minimale de l'action, de son résultat et de la portée de la purge, sans contenu biométrique. | Définir les événements, accès, rétention et contrôles ; prouver par inventaire/test qu'aucun gabarit, cache ou export ne subsiste. Aucun journal d'audit facial n'existe. |

Les originaux sélectionnés localement ou lus chez un fournisseur ne doivent jamais
être supprimés par la purge de l'application. Les traces de consentement et de
suppression peuvent elles-mêmes être des données personnelles ; leur base, contenu,
accès et conservation nécessitent une décision distincte.

## Coffre local : registre de décisions cryptographiques

L'architecture Android a été choisie par le propriétaire le 7 décembre 2026.
Depuis FACE-031, le fournisseur est raccordé au seul build de test dédié ; il
n'est ni validé sur appareil ni activé dans le build standard/production. La cible iOS n'existe pas dans le dépôt et
nécessitera une décision distincte.

| Sujet | État actuel | Travail préalable |
|---|---|---|
| Algorithme et format | Android AES-256-GCM, nonce aléatoire et AAD par entrée ; enveloppe versionnée et snapshot versionné dans le prototype. Non vérifiés sur appareil. | Vérifier les propriétés cryptographiques et le format sur la plateforme cible ; documenter que les identifiants de profil/référence restent en métadonnées en clair. |
| Clés | Une clé AES-256 non exportable est créée à la première opération de scellement dans Android Keystore. Une clé unique sert au coffre de l'application ; la protection matérielle n'est pas garantie. | Vérifier comportement d'invalidation/perte, rotation/révocation et suppression ; aucune clé en clair dans `localStorage`, préférences ou logs. |
| Récupération | Aucune récupération/export décidée ; perte définitive de la clé = nouvel enrôlement à partir des originaux disponibles. | Vérifier et documenter les conséquences d'une invalidation, désinstallation et réinstallation ; toute autre politique exige une décision distincte. |
| Rotation | Non implémentée ; versionnement du snapshot et de l'enveloppe ne constitue pas une rotation de clé. | Définir les déclencheurs, le ré-encryptage atomique, la reprise après interruption et la suppression de l'ancienne clé après migration vérifiée. |
| Suppression cryptographique | Retrait logique d'une entrée par remplacement atomique du snapshot ; aucune suppression de clé ni garantie d'effacement physique. | Tester la purge par profil, les pannes et les copies/sauvegardes ; ne pas revendiquer d'effacement physique ou de crypto-effacement sans preuve plateforme. |

### Architecture Android décidée — vérifications encore requises

La clé Android est dédiée au coffre de l'application, non à chaque profil. Le
fournisseur lie chaque ciphertext au contexte de son entrée avec GCM-AAD ; le
snapshot est enregistré dans `noBackupFilesDir` par remplacement atomique. Le
prototype n'est pas raccordé à l'application, et la décision d'architecture ne
vaut ni revue indépendante ni validation juridique. Aucune clé matériellement
protégée n'est promise.

## Préparation de l'AIPD et critères d'ouverture

La [préparation AIPD](./aipd-preparation.md) et le [dossier de saisine du conseil
juridique/DPO](./dossier-revue-conseil.md) fournissent déjà le cadrage de la
finalité, des personnes et données, des risques, des mesures et des questions à
trancher. Le présent document complète le cycle de vie ; il ne remplace pas une
AIPD conduite par le responsable compétent et examinée par un conseil/DPO.

Avant toute donnée réelle, obtenir au minimum :

1. une décision juridique sur l'accord par tâche, l'autorisation individuelle, les
   visiteurs/non-inscrits et les mineurs ;
2. une décision produit sur l'enrôlement, les retraits, les associations déjà
   confirmées et les durées ;
3. une conception de coffre et de clés revue pour chaque plateforme, avec menace,
   sauvegarde/récupération, rotation et suppression documentées ;
4. un parcours et des tests synthétiques prouvant le refus par défaut, le contrôle
   à chaque indexation, le retrait effectif, l'absence d'envoi externe, l'isolation
   des profils et la purge des dérivés ;
5. la revue des permissions et des portées de sources, sans élargissement implicite.

**Accès produit aux données réelles : bloqué.** L'accord du propriétaire porte
uniquement sur la préparation d'une recette locale limitée au corpus identifié ;
il ne vaut pas autorisation des personnes représentées ni validation juridique.
Ce brouillon n'autorise ni l'enrôlement, ni l'intégration produit. E.4, E.5 et E.6
restent ouvertes.

## Protocole de tests E.6 à appliquer avec les lots

Le [registre des décisions](../../../architecture/face-decision-register.md)
porte les statuts ; le
[plan concret de développement](../../../../DEVELOPPEMENT_PLAN.md)
associe les tests aux lots. Aucun test de conformité ne remplace l'avis
juridique/DPO.

À ajouter au moment où les composants existent, avec données synthétiques :

- **Consentement (lot 1) :** nouvel accord pour chaque tâche, refus par défaut,
  tâche refusée sans lecture de source, autorisation individuelle distincte et
  aucune donnée faciale dans le reçu/log.
- **Coffre (lots 2–3) :** séparation par profil, autorisation inactive refusée,
  erreur d'intégrité/clé propagée, migration interrompue sans perte silencieuse,
  aucun gabarit dans `state.js`, exports ou synchronisation.
- **Retrait et purge (lot 7) :** retrait bloquant immédiatement, tâche active
  annulée, purge idempotente et vérifiable ; originaux et annotations sans
  provenance faciale préservés.
- **Isolation (lots 4–5) :** aucun envoi à Qwen/service externe, aucun embedding
  de requête renvoyé au thread applicatif, aucun profil non autorisé candidat.

Les tests JavaScript du nouveau adaptateur utilisent un fournisseur natif simulé ;
ils ne vérifient pas le chiffrement Android. Les E2E du worker valident uniquement
des mécanismes sur fixtures synthétiques ; ils ne prouvent ni chiffrement réel,
ni purge sur plateforme, ni validité du consentement. Les vérifications natives
du coffre restent à exécuter sur données synthétiques ; aucun traitement réel
n'est autorisé par cette étape.
