# Guide de préparation opérationnelle C-03B

**Vérification des sources : 14 décembre 2026**  
**Statut : guide de préparation uniquement — aucune opération fournisseur n'a
été effectuée et aucun essai réel n'est prouvé.**

Ce guide prépare Google Play Console et RevenueCat pour les essais Android
C-03B. Il ne remplace pas le [protocole C-03B](./revenuecat-c03b-validation.md)
et ne vaut ni validation réseau, ni preuve d'achat ou de restauration.

## Décisions déjà approuvées

- RevenueCat gère les entitlements Android ; Google Play Billing reste le
  moyen de paiement.
- Les abonnements mensuel et annuel sont indépendants du Web au lancement.
  Aucun compte Famili-IA, partage d'entitlement ou synchronisation
  Android/Web n'est mis en place.
- Pas d'essai gratuit, promotion, publicité ou donnée de contenu Famili-IA
  transmise aux fournisseurs de facturation.
- Les données Famili-IA restent consultables, exportables et supprimables
  après expiration.

Le projet attend l'entitlement RevenueCat `premium`, des produits Play et une
offering contenant les packages RevenueCat `MONTHLY` / `ANNUAL`. Les IDs de
produit Play n'ont pas encore été inscrits dans le code : `STORE_PRODUCT_IDS`
vaut toujours `null` dans `premium-products.js`. Le présent guide propose des
IDs cohérents avec les décisions historiques, mais **le responsable produit
doit les confirmer avant leur création**.

## 1. Préparer le compte Google Play Console

### Choisir le type de compte

Le compte doit représenter le véritable éditeur responsable de Famili-IA :

| Situation réelle de l'éditeur | Type à examiner |
|---|---|
| Une société/organisation existante publie l'application | **Organisation**. Préparer les informations légales correspondantes et le numéro D‑U‑N‑S requis. Le nom et l'adresse doivent concorder avec les registres de l'organisation. |
| Une personne physique est réellement l'éditeur | **Personnel**. Ce choix n'est pas un raccourci pour éviter les vérifications d'une organisation. Google indique que le nom légal, le pays et l'adresse e-mail développeur sont affichés ; en cas de monétisation, l'adresse complète est aussi affichée. Certains territoires peuvent exiger d'autres coordonnées publiques. |

Ne pas créer de compte au nom d'une entité qui n'existe pas et ne pas choisir
« personnel » pour contourner une vérification. Si l'identité du futur éditeur
ou le statut commercial n'est pas établi, suspendre l'inscription jusqu'à
confirmation par le responsable produit.

Google demande, selon le compte et le profil déjà vérifié :

- un compte Google ;
- le nom légal, l'adresse et les coordonnées de contact ;
- un profil Google Payments de même nature (personnel ou organisation) ;
- une pièce d'identité officielle et, pour une organisation, les justificatifs
  de l'entité et le D‑U‑N‑S, sauf exceptions gouvernementales ;
- la vérification des adresses e-mail et téléphones ; la vérification du site
  est également requise pour les nouveaux comptes organisationnels ;
- les éléments de paiement et de versement requis pour monétiser.

L'inscription Google Play Console comporte des frais d'inscription uniques
(indiqués à 25 USD par Google, sous réserve de disponibilité locale). Un
numéro D‑U‑N‑S peut prendre jusqu'à 30 jours à obtenir. Vérifier les exigences
et frais affichés dans le pays du compte avant de commencer.

### Paiements et statut éditeur

1. Créer ou sélectionner le profil Google Payments correspondant au type de
   compte.
2. Vérifier le nom légal et l'adresse : ces informations peuvent apparaître
   sur les reçus ou dans les informations publiques du marchand. Pour un
   compte organisationnel, Google indique afficher le nom légal, le D‑U‑N‑S,
   l'adresse, l'e-mail et le téléphone développeur. Le pays du profil de
   paiement doit être celui des coordonnées bancaires acceptées par Google.
3. Renseigner les coordonnées de support, le site et le nom du marchand à
   afficher, ainsi que les renseignements fiscaux ou de versement demandés.
4. Pour une distribution dans l'EEE ou au Royaume-Uni, faire la déclaration
   **trader / non-trader** exacte dans Play Console. Au 14 décembre 2026,
   Google indique que les nouveaux comptes doivent la faire à leur création
   et fixe au 1er février 2027 l'échéance des comptes existants. Ne pas
   déduire ce statut de la seule forme du compte ; Google précise que cette
   déclaration relève de l'éditeur.

**Arrêt requis :** ne pas poursuivre si le titulaire réel, le profil de
paiement, les informations publiques ou le statut commercial ne sont pas
confirmés. Ce guide n'est pas un avis juridique.

## 2. Créer et préparer l'application

Dans Play Console, créer une application avec les valeurs suivantes :

- nom de présentation : Famili-IA (modifiable ultérieurement) ;
- identifiant de package : **`fr.familiia.app`**, à confirmer avant création ;
- application gratuite à télécharger, avec abonnements intégrés ;
- adresse e-mail de support destinée aux utilisateurs ;
- déclarations requises et acceptation des conditions Play App Signing.

Le nom du package est permanent dans Play. Il ne faut pas utiliser les variantes
de test du projet, qui ajoutent un suffixe à l'identifiant. La configuration
Android actuelle déclare `applicationId "fr.familiia.app"` et `versionCode 1`,
`versionName "1.0"` dans `android/app/build.gradle`. Chaque nouvel envoi devra
utiliser un `versionCode` supérieur au dernier envoyé.

Compléter les tâches initiales de la fiche et de l'application demandées par
Play Console. Pour un nouvel éditeur, l'accès à la production peut dépendre
d'exigences de test. L'exigence actuelle de Google visant certains comptes
personnels (12 testeurs inscrits continûment pendant 14 jours avant une
demande d'accès à la production) **n'est pas une condition générale à la
validation C-03B sur une piste de test**.

### Artefact Android à préparer

Pour la preuve C-03B recommandée par RevenueCat, préparer un **Android App
Bundle (AAB) signé** et le téléverser sur une piste fermée. Google Play App
Signing est recommandé : l'éditeur signe l'AAB avec sa clé d'envoi et Google
gère la clé qui signe les APK distribués.

- L'APK `app-debug.apk` produit par `npm run android:debug` convient à des
  vérifications locales/sideload de développement. Il ne prouve pas le parcours
  d'installation depuis une piste Play.
- Le script `android:debug` produit un APK debug, pas un AAB release. Le projet
  ne déclare actuellement pas de configuration de signature `release` dans
  `android/app/build.gradle`. Il faut donc établir un processus de signature
  release autorisé avant de pouvoir téléverser un AAB.
- Garder keystore, mot de passe et clé privée d'envoi hors de Git et hors des
  rapports. Sauvegarder la clé dans un emplacement sécurisé contrôlé par
  l'éditeur.
- Vérifier que le manifeste fusionné de l'AAB contient la permission
  `com.android.vending.BILLING`. RevenueCat indique qu'elle peut être
  nécessaire pour créer/configurer les produits.
- Pour la préparation C-03B, créer une **piste fermée**. La piste interne peut
  servir à une vérification initiale rapide, mais la procédure RevenueCat de
  test sandbox demande une release signée dans une piste fermée et l'activation
  du lien opt-in. Utiliser le package `fr.familiia.app` sans suffixe.

Le helper local Android utilise `npx --no-install cap copy android` avant
Gradle. Ne pas le remplacer par `cap sync android` : le dépôt documente que
cette commande réécrit le wrapper Gradle. Le wrapper actuellement retenu est
Gradle 8.14.3.

## 3. Créer les abonnements Google Play

### IDs proposés — approbation requise avant création

La proposition compatible avec les noms internes C-01/C-02 est :

| Élément | ID proposé | Correspondance interne |
|---|---|---|
| Abonnement Play | `familiia_premium` | Les deux durées Premium |
| Base plan auto-renouvelable | `monthly` — durée 1 mois | `premium-monthly` |
| Base plan auto-renouvelable | `annual` — durée 1 an | `premium-yearly` |

Ces IDs sont une **recommandation**, pas une valeur déjà configurée ou
approuvée définitivement dans le code. Google précise que l'ID d'abonnement
ne peut être ni modifié ni réutilisé après sa création ; un abonnement ayant
un base plan ne peut pas être supprimé, seulement archivé. Un ID de base plan
ne peut pas être changé ou réutilisé après activation. Faire confirmer la
table ci-dessus par le responsable produit avant tout clic de création ou
d'activation.

### Création et réglages

1. Dans **Monétiser avec Play > Produits > Abonnements**, créer
   `familiia_premium` après l'approbation des IDs.
2. Créer deux base plans **auto-renouvelables** : `monthly` (1 mois) et
   `annual` (1 an).
3. Pour chaque base plan, sélectionner les pays/régions autorisés et saisir
   les prix approuvés par le responsable produit. Aucun prix ni territoire
   commercial n'est décidé par ce guide. Contrôler les prix locaux générés.
4. Examiner les réglages de renouvellement, délai de grâce, suspension de
   compte et réabonnement. Ne pas activer d'essai, prix d'introduction, offre
   promotionnelle ou réduction au lancement.
5. Rédiger les noms et renseignements d'abonnement exacts, les conditions de
   renouvellement, les prix et les modalités d'annulation. Google exige que
   les conditions soient claires pour l'utilisateur et que l'application
   donne un moyen en ligne simple d'annuler.
6. Activer les base plans seulement après relecture des IDs, prix et régions.

Pour tester, les produits/base plans doivent être publiés/actifs et disponibles
sur le pays de test. Les utilisateurs doivent être avertis que les achats sur
une piste ne sont sans frais que si leur compte est aussi un **license tester**.

## 4. Configurer RevenueCat

### Projet et application Android

1. Créer un projet RevenueCat dédié à Famili-IA.
2. Ajouter une application de boutique **Google Play** avec le package exact
   `fr.familiia.app`. Ce n'est pas le site Web ni une application de test avec
   suffixe.
3. Connecter les credentials Google Play décrits ci-dessous. Attendre la
   validation RevenueCat ; la documentation indique que l'activation peut
   demander jusqu'à 36 heures.
4. Après connexion et publication des produits Play, importer les abonnements
   et les deux base plans dans le catalogue RevenueCat. Vérifier chaque
   association par ID de produit **et** ID de base plan.

### Compte de service Google Play

RevenueCat demande un compte de service dans Google Cloud et son fichier de
credentials JSON privé pour lire/valider les transactions Play.

1. Dans un projet Google Cloud contrôlé par l'éditeur, activer les API
   **Google Play Android Developer** (`androidpublisher.googleapis.com`) et
   **Google Play Developer Reporting**
   (`playdeveloperreporting.googleapis.com`), puis créer un compte de service.
2. Dans Play Console **Utilisateurs et autorisations**, inviter l'adresse
   `client_email` du compte de service et limiter l'accès à l'application
   `fr.familiia.app`.
3. La documentation RevenueCat actuelle liste les permissions Play suivantes :
   - consulter les informations de l'application et télécharger les rapports
     groupés ;
   - consulter les données financières, commandes et motifs d'annulation ;
   - gérer commandes et abonnements ;
   - gérer la présence dans la boutique.
4. Cette liste comprend des capacités de gestion, et pas seulement de lecture.
   Ne pas accorder le rôle global **Administrateur / toutes les permissions**.
   Avant invitation, le responsable produit doit accepter les permissions
   requises par RevenueCat ; si l'éditeur n'accepte pas la portée, interrompre
   la configuration et demander une clarification au fournisseur.
5. Créer une clé JSON du compte de service et la déposer directement dans la
   configuration de l'application Play Store dans RevenueCat.

Le JSON est un secret privé donnant accès au compte de service : ne pas le
committer, ne pas le mettre dans `.env.local`, ne pas le joindre aux captures
ou rapports, et ne jamais le coller dans la conversation. Une fois téléversé,
le déplacer vers un coffre sécurisé ou supprimer la copie locale selon la
procédure interne. Ne supprimer ni désactiver la clé distante utilisée par
RevenueCat.

La clé JSON de service est distincte de la clé SDK Android publique. Un délai
de propagation de plusieurs heures peut expliquer une validation en attente ;
consulter le statut et les détails de validation dans les réglages de
l'application RevenueCat plutôt que de multiplier les créations de clés.

RevenueCat demande aussi les rôles Cloud **Pub/Sub Editor** et **Monitoring
Viewer** pour configurer Google Real-Time Developer Notifications (RTDN) et
surveiller leur file. RTDN n'est pas nécessaire pour les scénarios sandbox de
catalogue/achat/restauration de C-03B tels que définis aujourd'hui ; ne pas
activer cette intégration ni ajouter ces rôles sans décision distincte sur les
notifications serveur. Le guide de service RevenueCat peut évoluer : vérifier
les permissions courantes et leur finalité au moment de la configuration.

### Entitlement, produits et offering

Configurer les éléments exactement comme l'adaptateur C-03 les attend :

1. Créer l'entitlement **`premium`**.
2. Attacher à cet entitlement les produits Play mensuel et annuel.
3. Créer une offering, recommandation d'ID **`default`**, puis la marquer
   comme offering par défaut/active. Vérifier que l'application peut récupérer
   l'offering courante.
4. Ajouter les packages RevenueCat de type **`MONTHLY`** et **`ANNUAL`**.
   Attacher au package mensuel `familiia_premium` / `monthly`, et au package
   annuel `familiia_premium` / `annual`.
5. Vérifier que les deux produits accordent `premium`, qu'aucun autre produit
   ou store n'est rattaché, et qu'il n'y a ni essai ni prix d'introduction.

L'ID d'offering `default` est une proposition de configuration, pas une
condition de contrat C-02. Le C-03 lit l'offering courante et attend les types
de package mensuel/annuel. Vérifier ces choix avant d'enregistrer : RevenueCat
indique que l'ID d'une offering ne se modifie pas après création.

### Clé SDK dans l'application

Dans RevenueCat, récupérer la clé **publique SDK Android spécifique à
l'application**, sous **Project Settings > API keys > App specific keys**.
Ce n'est pas la clé secrète RevenueCat (`sk_...`) ni le JSON du compte de
service.

Placer la clé publique dans le fichier local ignoré par Git :

```text
VITE_REVENUECAT_ANDROID_API_KEY=<clé SDK publique Android>
```

Le build Android doit être régénéré après ajout de la variable pour l'inclure.
Ne pas inclure la clé dans une capture, un journal ou un rapport. RevenueCat
conçoit cette clé comme une clé cliente publique, mais les clés secrètes et les
credentials de service ne doivent jamais être embarqués dans l'application.

## 5. Préparer les testeurs et l'appareil

1. Choisir un compte Google dédié aux tests, présent sur l'appareil Android
   physique avec le Play Store à jour. Pour les essais sandbox, RevenueCat
   recommande de n'avoir qu'un seul compte Google license tester connecté sur
   l'appareil.
2. Dans **Paramètres du compte > Paramètres Play apps > Monétisation >
   Tests de licence**, créer/sélectionner une liste et y ajouter le compte.
   Enregistrer la liste.
3. Ajouter le même compte à la liste de testeurs de la piste fermée.
4. Publier la release signée AAB sur la piste, attendre qu'elle soit
   disponible, puis ouvrir le lien **opt-in** sur l'appareil connecté à ce
   compte et accepter de participer au test.
5. Installer l'application depuis le Play Store via cette piste. Vérifier le
   package exact. RevenueCat signale qu'un code PIN de verrouillage peut être
   nécessaire pour acheter un abonnement sur certains appareils.
6. Confirmer dans l'interface d'achat Play la mention explicite de test et le
   moyen de paiement de test **avant de confirmer**. Si l'interface propose
   un vrai moyen de paiement ou si l'état sandbox est incertain, annuler.

Play Billing Lab est une application Google facultative pour accélérer des
transitions et simuler certains états (refus, grâce ou suspension), avec le
même compte license tester. Les cycles Google de test sont accélérés :
Google/RevenueCat documentent notamment environ 5 minutes pour un plan mensuel,
30 minutes pour un plan annuel, avec un maximum de six renouvellements. Les
renouvellements ne sont pas toujours tous visibles dans RevenueCat ; consigner
les délais réellement observés et ne pas les présenter comme des durées de
production.

## 6. Checklist ordonnée « prêt pour C-03B »

- [ ] Le responsable produit confirme l'éditeur réel, le type de compte et les
  informations publiques.
- [ ] Le profil Payments, les contrôles d'identité, les coordonnées de support
  et la déclaration trader/non-trader sont terminés.
- [ ] Le responsable produit confirme le package `fr.familiia.app`, les IDs
  Play proposés, les prix, les régions et l'absence d'offres au lancement.
- [ ] L'application Play est créée sous ce package et ses étapes initiales
  permettent une release de test.
- [ ] Un flux de signature release sécurisé est établi ; Play App Signing est
  configuré ; l'AAB signé utilise un `versionCode` disponible.
- [ ] Le manifeste fusionné contient `com.android.vending.BILLING`.
- [ ] La release AAB est publiée et disponible sur la piste fermée ; le
  testeur peut rejoindre la piste par le lien opt-in.
- [ ] Les deux base plans mensuel/annuel sont publiés et disponibles dans les
  régions de test, sans essai ni promotion.
- [ ] Le projet RevenueCat référence la bonne app Android et les credentials
  Google Play sont validés.
- [ ] Les produits/base plans sont importés ; l'entitlement `premium` et
  l'offering par défaut avec `MONTHLY` / `ANNUAL` sont correctement configurés.
- [ ] La clé SDK Android publique est configurée localement dans `.env.local`
  et un build intégrant cette clé est prêt.
- [ ] Le compte de test est à la fois license tester et testeur de la piste ;
  l'application de la piste est installée depuis Google Play.
- [ ] Le titulaire confirme avant chaque achat que l'interface Play est en
  mode test.
- [ ] La méthode d'inspection réseau et le stockage local sécurisé des preuves
  sont préparés conformément au protocole C-03B.

## 7. Blocages C-03B non résolus par cette préparation

### Pas encore de parcours d'achat dans l'interface

Le plan indique que C-05 (écran des offres et de l'achat) reste à faire. La
lecture de catalogue par l'interface n'est pas encore implémentée. C-03
fournit les méthodes à travers C-02, mais aucun contrôle utilisateur actuel
n'expose le catalogue, `purchase` ou `restore`. Ainsi, même avec les consoles et
les produits configurés, **la préparation administrative seule ne permet pas
de déclencher tous les scénarios C-03B dans l'application**.

Avant l'exécution, il faudra soit terminer le parcours C-05 nécessaire, soit
autoriser explicitement un harnais de validation temporaire et limité. Ce
guide n'autorise ni l'un ni l'autre et n'ajoute pas de code.

### Vérification de confidentialité

La configuration C-03 documentée ne fournit pas d'`appUserID`, utilise un
identifiant RevenueCat pseudonyme, `MANUAL_ONLY`, désactive les diagnostics,
ne configure aucun attribut et n'inclut aucun contenu Famili-IA. Le trafic
réel reste à contrôler pendant C-03B. Ne pas préremplir l'inventaire des champs
réseau à partir de la seule documentation : relever les champs et destinataires
observés dans le protocole, expurger jetons, identifiants, e-mails et clés.
Ne pas désactiver TLS ni contourner la validation des certificats ; si le
contenu des requêtes n'est pas observable avec les protections intactes,
documenter la limite au lieu de déclarer l'absence de données comme prouvée.

## Sources officielles

Sources vérifiées le 14 décembre 2026 ; les libellés de menus peuvent évoluer.

### Google Play et Android

- [Types de comptes développeur Play](https://support.google.com/googleplay/android-developer/answer/13634885?hl=en)
- [Informations et vérifications du compte Play Console](https://support.google.com/googleplay/android-developer/answer/13628312?hl=en)
- [Vérifier l'identité du développeur](https://support.google.com/googleplay/android-developer/answer/10841920?hl=en)
- [Inscription Play Console](https://support.google.com/googleplay/android-developer/answer/6112435?hl=en)
- [Profil de paiements](https://support.google.com/googleplay/android-developer/answer/7161426?hl=en)
- [Déclaration trader/non-trader](https://support.google.com/googleplay/android-developer/answer/17594752?hl=en)
- [Créer une application et gérer les AAB](https://support.google.com/googleplay/android-developer/answer/9859152?hl=en)
- [Créer et gérer les abonnements et base plans](https://support.google.com/googleplay/android-developer/answer/140504?hl=en)
- [Configurer les pistes de test](https://support.google.com/googleplay/android-developer/answer/9845334?hl=en)
- [Configurer les license testers](https://support.google.com/googleplay/android-developer/answer/6062777?hl=en)
- [Tests Google Play Billing et Play Billing Lab](https://developer.android.com/google/play/billing/test)
- [Signature des applications Android et Play App Signing](https://developer.android.com/studio/publish/app-signing)

### RevenueCat

- [Créer les credentials de service Google Play](https://www.revenuecat.com/docs/service-credentials/creating-play-service-credentials)
- [Tester Google Play avec les license testers](https://www.revenuecat.com/docs/test-and-launch/sandbox/google-play-store)
- [Configurer produits, entitlements et offerings](https://www.revenuecat.com/docs/projects/configuring-products)
- [Importer les produits Google Play](https://www.revenuecat.com/docs/offerings/products-overview)
- [Configurer une offering et ses packages](https://www.revenuecat.com/docs/offerings/overview)
- [Configurer le SDK et récupérer la clé publique](https://www.revenuecat.com/docs/getting-started/configuring-sdk)

### Références Famili-IA

- [Plan de développement](../../DEVELOPPEMENT_PLAN.md), sections C-03,
  C-03B et C-05
- [Décisions Google Play Billing](../architecture/google-play-billing-decisions.md)
- [Offre Premium C-01](../architecture/offre-premium.md)
- [Rapport d'implémentation C-03](../architecture/c03-revenuecat-implementation.md)
- [Protocole et registre des preuves C-03B](./revenuecat-c03b-validation.md)
