# C-03 — Cadrage de Google Play Billing

> **Mise à jour :** ce cadrage du 13 décembre 2026 est une analyse antérieure à
> la comparaison finale. Sa recommandation d'un pont natif et d'un backend
> Famili-IA est remplacée par la
> [recommandation d'architecture de monétisation](./monetisation-architecture-comparison.md),
> qui propose RevenueCat pour Play et le Web. RevenueCat pour Android a depuis
> été approuvé sous conditions ; le blocage de gouvernance est levé et
> l'implémentation Android est en cours. Voir le
> [registre de décision](./c03-revenuecat-governance-decision.md) et le
> [rapport d'implémentation](./c03-revenuecat-implementation.md). Le Web reste
> hors de la mission actuelle.

**État du cadrage initial au 13 décembre 2026 :** aucun achat intégré ni produit
Play n'était configuré. Les constats historiques ci-dessous précèdent
l'intégration partielle décrite dans le rapport courant.

## 1. Synthèse

Famili-IA a déjà un catalogue Essentielle/Premium (C-01), un service local
d'entitlements (C-02) et un raccordement UI (D-02). Il n'y a toutefois aucun
adaptateur réel, aucun produit Android configuré, aucun endpoint de vérification
de jeton et aucun bouton d'achat/restore de production.

Architecture recommandée :

1. conserver `premium-products.js` et `entitlement-service.js` comme contrats
   applicatifs communs Android/Web ;
2. isoler Google Play dans un adaptateur Android ;
3. ajouter un petit pont Capacitor natif vers Google Play Billing Library 9.2.1,
   sans y mettre les règles d'accès Premium ;
4. faire vérifier et acquitter les achats par un backend contrôlé par Famili-IA
   via Google Play Developer API ; le client ne transmet que les données de
   transaction nécessaires ;
5. normaliser le résultat en produit interne, état, fin de période et
   renouvellement, puis le transmettre au service C-02.

Le backend est un prérequis technique important : Google recommande la
vérification serveur des achats avant d'accorder le droit et l'acquittement
serveur. Le dépôt ne contient actuellement pas de backend de facturation.

## 2. Cartographie de l'existant

| Élément | État observé | Conséquence pour C-03 |
|---|---|---|
| Offre et produits internes | `premium-products.js` décrit les plans et les IDs internes `premium-monthly` et `premium-yearly`. Les deux IDs Play de `STORE_PRODUCT_IDS.android` sont `null`. | Garder les IDs internes ; ajouter une correspondance Play produit/base plan après arbitrage des IDs Console. |
| Service de droits | `entitlement-service.js` accepte `platform`, `queryEntitlement({ signal })` et, facultativement, `restore({ signal })`. Réponse normalisée : `none`, `active`, `grace`, `expired` ou `pending`, produit interne, fin de période ISO et renouvellement. | Préserver ce contrat pour C-03 et C-04. Ajouter séparément les opérations de catalogue/achat/gestion ; elles n'existent pas dans C-02. |
| Cache | Un enregistrement local de droit vérifié, limité à une plateforme ; il ne contient ni jeton d'achat ni contenu utilisateur. Tolérance hors ligne par défaut : zéro. | Ne pas traiter le cache comme preuve d'achat. Le service reste la couche d'application des droits, pas le vérificateur de jeton. |
| Adaptateur branché | Dans `app.js`, l'adaptateur de production renvoie `none`; `VITE_PREMIUM_TEST_ADAPTER=1` active uniquement le faux adaptateur des tests. | Aucun appel Play ni achat réel n'est actuellement possible. |
| Application des droits | `VITE_PREMIUM_GATING=1` est désactivé par défaut. `premium-access.js` est l'unique point de contrôle ; données, export, suppression et Essentielle restent toujours accessibles. | La politique d'activation du verrouillage en bêta reste un arbitrage séparé ; ne pas l'activer par C-03. |
| Écrans | Paramètres rend l'état et les capacités, mais l'UI annonce qu'aucun achat n'est proposé. L'écran d'offres est prévu en C-05 et l'écran de cycle de vie en C-06. | C-03 fournit l'adaptateur et les opérations ; ne pas inclure les nouveaux écrans C-05/C-06 par anticipation. |
| Android | Capacitor `^8.5.3`, `minSdk 24`, `compileSdk 36`, `targetSdk 36`, package `fr.familiia.app`. `MainActivity` enregistre explicitement les plugins natifs. La `launchMode` est `singleTask`. Aucun BillingClient ou permission BILLING n'est déclaré dans les fichiers applicatifs consultés. | Vérifier le manifeste fusionné, l'enregistrement du pont et le retour d'achat après passage dans Play ou une app bancaire. Ne pas changer `launchMode` sans essai ciblé. |
| Backend | Aucun dossier `api/` ni service de facturation actuel. C-04 décrit des endpoints Web futurs, mais ils ne sont pas livrés. | Choisir l'hébergement et la responsabilité de vérification avant d'accorder un droit Premium réel. |

### Contrat commun Android/Web

Le contrat de C-02 reste :

```text
adapter.platform
adapter.queryEntitlement({ signal })
adapter.restore?({ signal })
    -> { status, productId interne, periodEnd, autoRenew }
```

Le retour de Google doit être normalisé avant d'atteindre C-02. Le
`productId` Google seul ne suffit pas si les deux durées sont des base plans
d'un même produit : l'adaptateur doit mapper le couple
`productId + basePlanId` vers `premium-monthly` ou `premium-yearly`.

Contrat complémentaire à définir pour C-03, sans le confondre avec les droits :

- lecture des produits et prix localisés disponibles ;
- lancement d'achat après action explicite ;
- vérification serveur du jeton avant d'accorder le droit ;
- interrogation des achats possédés et restauration explicite ;
- ouverture de la page de gestion Google Play.

C-04 devra retourner les mêmes IDs internes et états C-02. La politique actuelle
prévoit des droits par plateforme, sans compte Famili-IA ni transfert Android/Web ;
il faut confirmer cette frontière avant de figer les identifiants et le stockage.

## 3. Pont Capacitor — options

État vérifié le 13 décembre 2026. Les compatibilités ci-dessous sont celles
déclarées par les projets ; aucune option n'a été installée ou compilée dans
Famili-IA.

| Option | Avantages | Inconvénients, activité et impact |
|---|---|---|
| **Pont natif minimal maintenu par Famili-IA — recommandé** | Utilise directement l'API Google officielle ; peut viser Billing 9.2.1 et Capacitor 8 actuel ; aucune dépendance commerciale ni SDK de paiement tiers ; surface limitée aux détails produits, achat, requête des achats, acquittement/retour de résultat et gestion. | Responsabilité de Famili-IA pour le cycle de vie BillingClient, reconnexion, callbacks tardifs, activité Android, erreurs et tests natifs. Complexité moyenne à élevée ; exige un backend distinct pour vérification sûre. |
| [`capacitor-billing`](https://github.com/carsten-klaffke/billing) 8.2.0 | Licence MIT ; package déclaré compatible Capacitor 8 ; build consulté utilise Billing 9.1.0, `minSdk 24` et `compileSdk 36`, proches de ce projet. Expose lancement, requête et acquittement ; renvoie le jeton pour vérification backend. Peut accélérer un spike. | Projet communautaire de petite taille ; dernier commit public vérifié le 14 septembre 2026, 69 commits visibles. API et suivi des états Play à auditer avant adoption. Billing 9.1.0 est derrière la version officielle courante 9.2.1. Kotlin stdlib exclusions signalées par le plugin : vérifier le graphe Gradle fusionné. |
| [`@capawesome-team/capacitor-purchases`](https://capawesome.io/docs/sdks/capacitor/purchases/) 0.4.x | Support annoncé actif pour Capacitor 8+ ; pas de backend de paiement tiers imposé ; achat, restauration et gestion documentés. Le dépôt a reçu une mise à jour documentaire le 5 décembre 2026. | Distribution via registre privé et licence/plan Capawesome Cloud requis ; coût/contrat non arbitrés. Version Billing par défaut documentée : 8.2.0, supportée par Google jusqu'au 31 août 2027, mais pas la version courante. Vérifier l'override et la compatibilité effective avant choix. |
| [`@capgo/native-purchases`](https://github.com/Cap-go/capacitor-native-purchases) 9.0.1 | Projet actif (release du 11 décembre 2026), API Android/iOS, Billing 9.x et fonctionnalités d'achat/restauration. | La version actuelle exige Capacitor 9, `minSdk 26`, `compileSdk 37` et une chaîne Android plus récente ; Famili-IA est en Capacitor 8, minSdk 24 et compileSdk 36. La retenir impliquerait une migration de plateforme non autorisée par C-03. |
| [`@revenuecat/purchases-capacitor`](https://www.revenuecat.com/docs/getting-started/installation/capacitor) | SDK actif, wrapper Play Billing et backend hébergé de validation/gestion, réduisant la quantité de backend à opérer par Famili-IA. | Ajoute un fournisseur, un contrat et un transfert de jetons/métadonnées d'achat à RevenueCat ; identité et politique de partage multi-plateforme à régler. Le choix n'est pas autorisé par les arbitrages actuels. Non recommandé sans décision explicite et information de confidentialité. |

**Recommandation :** conserver Capacitor 8 et un pont natif de faible surface
vers Billing Library 9.2.1, en maintenant toutes les règles d'entitlement dans
les contrats JS/backend. `capacitor-billing` 8.2.0 peut servir de référence pour
un spike comparatif isolé, mais ne pas le rendre dépendance définitive sans
audit de ses callbacks, de la restauration et de la compatibilité Gradle.
Le choix du pont n'autorise pas à démarrer le flux commercial tant que le
backend de vérification et les décisions C-01 ne sont pas arrêtés.

### Version Google Play Billing

Au 13 décembre 2026, la documentation officielle présente **9.2.1** comme
version courante. La politique de dépréciation permet les versions 8 jusqu'au
31 août 2027 et 9 jusqu'au 31 août 2028 ; les nouvelles soumissions/mises à
jour utilisant Billing 7 ne sont plus acceptées depuis le 31 août 2026 (sauf
extension applicable). Ne pas choisir un plugin qui embarque Billing 7.

## 4. Produits Play et Google Play Console

### Modèle recommandé

Créer **un produit d'abonnement Google Play** avec deux base plans à
renouvellement automatique :

| ID produit proposé | Base plan | Période | ID interne Famili-IA |
|---|---|---|---|
| `familiia_premium` | `monthly` | Mensuelle | `premium-monthly` |
| `familiia_premium` | `annual` | Annuelle | `premium-yearly` |

Un produit d'abonnement peut porter plusieurs base plans. Ce modèle regroupe
l'accès Premium sous un seul droit et évite deux produits commerciaux distincts
pour la même offre. Il faut ajuster la future configuration du catalogue pour
représenter le couple ID produit/base plan ; ne pas remplacer les IDs internes.
Les IDs ci-dessus sont une **proposition**, pas une configuration effectuée.

Les IDs de produit/base plan ne doivent pas être créés à la légère : les IDs Play
sont uniques et ne peuvent pas être renommés/réutilisés après activation. Aucun
produit, base plan, prix, essai ou offre n'a été créé dans cette campagne.

### Configuration à préparer

1. Confirmer l'accès au compte développeur Play pour `fr.familiia.app` et
   l'existence du profil Google Payments lié. Leur état n'a pas été vérifié.
2. Ajouter et publier une version de l'application contenant Billing sur une
   piste Play (interne suffit pour préparer les fonctionnalités Billing de la
   Console), puis configurer le produit, ses deux base plans, pays/régions,
   prix, titre/description localisés et politique de renouvellement.
3. Décider avant activation des base plans : prix, devise/régions, remise
   annuelle, essai ou offre introductive, disponibilité et éventuelle politique
   de grâce/compte suspendu.
4. Configurer Google Play Developer API, le projet Cloud et un compte de service
   à privilèges minimaux, avec l'accès Play requis (dont « View financial data »
   pour les fonctions Billing indiquées par Google). Les clés restent côté
   serveur, jamais dans l'APK ni dans `VITE_*`.
5. Créer les comptes license testers et utiliser Play Billing Lab pour les
   paiements simulés, refusés/en attente et transitions de renouvellement,
   période de grâce et account hold. Un compte test peut utiliser un build
   sideloadé si son package correspond à l'application Console. La piste interne
   reste nécessaire pour la validation de distribution pré-lancement.
6. Vérifier le manifeste fusionné : permission et métadonnées de version
   Billing fournies par la bibliothèque, sans ajouter manuellement une
   permission redondante.
7. Choisir si les notifications RTDN/Pub/Sub sont nécessaires dès C-03. À défaut,
   les droits sont revérifiés à l'ouverture/retour au premier plan ; les
   changements survenus quand l'application est fermée ne sont pas reflétés
   avant cette vérification.

## 5. Flux attendus

| Scénario | Flux proposé | Résultat dans C-02 |
|---|---|---|
| Afficher l'offre | Interroger Play pour les détails produits/base plans et afficher uniquement prix et période localisés retournés par Play. Pas de prix codé en dur. | Aucun droit changé. |
| Achat confirmé | À la suite d'un clic explicite, lancer `launchBillingFlow`; recevoir le résultat et le jeton ; envoyer un payload minimal au backend ; vérifier le jeton via `purchases.subscriptionsv2.get`; attribuer l'ID interne et acquitter immédiatement après validation. | `active` ou `grace`, date de fin et renouvellement normalisés ; C-02 enregistre son cache. |
| Achat annulé par l'utilisateur | Traiter `USER_CANCELED` comme une annulation normale, sans message de succès ni mutation du droit. | État antérieur conservé. |
| Achat en attente | Ne pas accorder Premium tant que Play n'a pas confirmé un achat `PURCHASED`; signaler explicitement l'attente. | `pending`, Premium verrouillé ; données existantes accessibles. |
| Erreur Play/backend | Afficher un échec explicite ; ne jamais transformer absence de réponse ou réponse invalide en achat réussi. Conserver le dernier droit vérifié suivant les règles de C-02. | `error` ou dernier état vérifié marqué stale ; aucune suppression. |
| Restauration | À l'action explicite, relire les achats possédés par le compte Play (`queryPurchasesAsync`), puis vérifier les jetons côté serveur. Si aucun droit actif n'est vérifié, retourner `none`. La lecture au démarrage/retour au premier plan sert aussi à réconcilier l'état. | `active`/`grace`/`expired` ou `free` selon la réponse validée. |
| Renouvellement | Google renouvelle l'abonnement. L'application relit l'état au premier plan ; le backend revalide les jetons. RTDN peut notifier le backend pour une actualisation sans attendre la prochaine ouverture. | `active` avec nouvelle échéance ; pas de modification des contenus. |
| Résiliation | Une résiliation de renouvellement ne supprime pas l'accès déjà payé : rester actif jusqu'à l'échéance, avec `autoRenew=false`. Fournir un lien vers la gestion de l'abonnement Play. | `active` jusqu'à l'expiration, puis `expired`. |
| Expiration / retrait | À l'expiration vérifiée, suspendre uniquement les nouveaux usages Premium. Les états de paiement suspendu/hold ou pause doivent être mappés et formulés sans les confondre avec une expiration ordinaire. | Premium suspendu ; documents, photos, profils, annotations, consultation, export et suppression restent accessibles. |

### Point de contrat sur les états Play

C-02 connaît `free`, `pending`, `active`, `grace`, `expired`, `error`. Google
expose aussi des états distincts (annulé mais encore payé, période de grâce,
compte en hold, pause, expiration). Une résiliation avant échéance reste un droit
actif avec renouvellement coupé ; `pending` ne donne aucun droit. C-03/C-06
doivent décider comment présenter `ON_HOLD` et `PAUSED` sans afficher à tort
« abonnement terminé ». Ne pas élargir le catalogue des états sans arbitrage.

## 6. Données de facturation et confidentialité

Les listes ci-dessous sont le contrat minimal proposé ; elles ne décrivent pas
un flux actuellement actif.

| Sens | Données nécessaires | Exclusions / garde-fous |
|---|---|---|
| Famili-IA → Play Billing | ID produit/base plan/offer token consulté ; détails de la sélection demandée ; résultat d'achat déclenché après action utilisateur. | Aucune photo, vidéo, annotation, mémoire familiale, document, extrait ou requête de recherche. Aucun `obfuscatedAccountId` tant qu'il n'existe pas de compte Famili-IA décidé. |
| Play Billing → application | Détails commerciaux localisés (ID, titre, description, prix, devise, base plan/offre) ; statut de la transaction ; jeton d'achat ; horodatage et identifiants de transaction fournis par Play. | Ne pas journaliser le jeton ou le JSON de transaction complet. Les identifiants de compte/paiement Google ne sont pas à recopier dans le profil Famili-IA. |
| Application → vérificateur Famili-IA | `packageName`, `purchaseToken` et IDs produit/base plan nécessaires à la vérification. | Payload allowlisté, sans contenu utilisateur ; jeton transmis uniquement en HTTPS et exclu des logs, analytics et outils de crash. |
| Backend Famili-IA → Google Play Developer API | `packageName` et `purchaseToken` à l'endpoint de vérification, avec OAuth/service account côté serveur. | Aucun secret Google dans le client. |
| Google Play Developer API → backend | État d'abonnement, produit/base plan, échéance, renouvellement, acquittement et token lié si nécessaire à la révocation. | Filtrer et ne persister que les champs indispensables. La réponse API peut comporter des champs optionnels d'identifiant externe ou d'informations « Subscribe with Google » (nom/e-mail) : ne pas les demander ou les conserver pour l'entitlement Famili-IA. |
| Backend → application | Réponse normalisée C-02 : état, ID produit interne, échéance ISO, renouvellement ; erreur explicite le cas échéant. | Ne jamais renvoyer les secrets, les informations de paiement ni la réponse brute Google. |

**Engagement de périmètre :** les photos, vidéos, annotations, souvenirs,
profils et contenu utilisateur ne quittent pas l'appareil dans les flux de
facturation proposés. Les données de transaction (dont le `purchaseToken`) sont
distinctes du contenu et restent des données sensibles à protéger et à limiter.
Cette garantie devra être testée par inspection des payloads/logs avant livraison.

## 7. Risques, arbitrages et disponibilité

### Bloquants avant l'intégration complète

1. **Prix et conditions de vente** : mensualité, annuel, devise/régions, remise
   et essai éventuel (arbitrage C-01 #5). Bloque les produits Play et l'essai
   réel de l'offre.
2. **Droits de plateforme** : confirmer que l'achat Android ne crée aucun droit
   Web et qu'il n'y a ni compte Famili-IA ni transfert, conformément à la
   proposition C-01 #10.
3. **Vérification serveur** : choisir qui opère le backend, son hébergement,
   l'accès Play Developer API, le stockage/durée de conservation des jetons et
   la stratégie de révocation/RTDN. Aucun backend n'existe actuellement ; un
   droit accordé sur le seul callback client serait falsifiable.
4. **Pont natif** : approuver le pont maison recommandé ou une dépendance
   auditée, et accepter sa maintenance. Capawesome et RevenueCat impliquent
   respectivement licence fournisseur et service tiers.
5. **Identifiants Play** : approuver puis créer le produit/base plans (C-01 #15).
   Leurs IDs ne sont pas modifiables/réutilisables après activation.
6. **États de reprise** : préciser la copie UI pour compte suspendu/pause,
   restauration sans réseau et droit expiré non vérifiable, sans perte de
   données ni faux succès.

### À régler avant affichage et lancement commercial

- Arbitrage sur l'accès Premium actuellement ouvert aux utilisateurs bêta
  avant d'activer `VITE_PREMIUM_GATING`.
- Nom commercial, limites, présentation des enrichissements et disponibilité
  Premium sur appareil sans enrichissement (C-01 #4, #6 à #8).
- Mentions, résiliation, prix/renouvellement et informations consommateur avec
  validation compétente (C-01 #14, C-05/C-06).
- Accès effectif à la Play Console, au profil de paiement et aux testeurs ; non
  vérifié pendant ce cadrage.

### Risques d'intégration Android

- `MainActivity` est en `launchMode="singleTask"`. La documentation RevenueCat
  signale qu'un retour d'application bancaire de vérification peut annuler le
  flux avec des modes autres que `standard`/`singleTop`. Traiter ceci comme un
  risque à tester avec license tester, pas comme une modification automatique.
- Vérifier le manifeste fusionné et les dépendances Gradle, notamment les
  conflits Kotlin éventuels des plugins.
- Pour tout futur build de ce dépôt, préserver le wrapper Gradle 8.14.3 :
  `scripts/build-android-debug.ps1` utilise `npx --no-install cap copy android`
  et Gradle Wrapper. Ne pas lancer `npx cap sync android` sans procédure
  approuvée : le script documente qu'il réécrit le wrapper en Gradle 9.7.1 avec
  une empreinte incorrecte.

## 8. Conclusion

### Le projet est-il prêt à démarrer l'implémentation de C-03 ?

**NON — pas pour l'intégration complète ni pour accorder des droits réels.**

L'architecture C-01/C-02 constitue une bonne base, et un spike isolé du pont
reste techniquement possible. Mais les prix et droits par plateforme ne sont
pas décidés, les identifiants ne sont pas configurés, aucun backend ne vérifie
les jetons, les états Play `ON_HOLD`/`PAUSED` ne sont pas représentés par une
copie UI adaptée et le choix final du pont n'est pas approuvé. Le prérequis le
plus important est le service serveur sécurisé de vérification et
d'acquittement ; il ne figure pas encore dans les fichiers C-03 livrés.

**Prochaine décision recommandée :** approuver (ou refuser) le modèle d'un produit
d'abonnement et deux base plans, confirmer la séparation des droits Android/Web,
puis choisir l'hébergement et la rétention minimale du vérificateur Play. Après
ces décisions, un spike ciblé peut comparer le pont natif maison à
`capacitor-billing` sans achat réel ni dépendance définitive.

## Références

### Projet

- [Plan actif — Lots C-01 à C-06](../../DEVELOPPEMENT_PLAN.md)
- [`entitlement-service.js`](../../entitlement-service.js)
- [`premium-products.js`](../../premium-products.js)
- [`premium-access.js`](../../premium-access.js)
- [`app.js`](../../app.js) et [`index.html`](../../index.html)
- [`offre-premium.md`](./offre-premium.md)
- [`MainActivity.java`](../../android/app/src/main/java/fr/familiia/app/MainActivity.java)
- [`AndroidManifest.xml`](../../android/app/src/main/AndroidManifest.xml)
- [`variables.gradle`](../../android/variables.gradle)

### Google et Capacitor (consultés le 13 décembre 2026)

- [Versions et notes de Google Play Billing Library](https://developer.android.com/google/play/billing/release-notes)
- [Calendrier de dépréciation Billing Library](https://developer.android.com/google/play/billing/deprecation-faq)
- [Guide d'intégration Play Billing](https://developer.android.com/google/play/billing/integrate)
- [Sécurité et vérification des achats](https://developer.android.com/google/play/billing/security)
- [Préparation du compte, API et produits](https://developer.android.com/google/play/billing/getting-ready)
- [Créer et gérer les abonnements Play Console](https://support.google.com/googleplay/android-developer/answer/140504)
- [Test Billing, license testers et Billing Lab](https://developer.android.com/google/play/billing/test)
- [API `purchases.subscriptionsv2.get`](https://developers.google.com/android-publisher/api-ref/rest/v3/purchases.subscriptionsv2/get)
- [Pont communautaire `capacitor-billing`](https://github.com/carsten-klaffke/billing)
- [Capgo Native Purchases](https://github.com/Cap-go/capacitor-native-purchases)
- [Capawesome Capacitor Purchases](https://capawesome.io/docs/sdks/capacitor/purchases/)
- [RevenueCat Capacitor](https://www.revenuecat.com/docs/getting-started/installation/capacitor)
