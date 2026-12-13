# C-03 — Décisions proposées avant Google Play Billing

> **Mise à jour :** les recommandations de backend et de pont contenues dans ce
> document sont historiques. La comparaison ultérieure
> [RevenueCat ou backend Famili-IA](./monetisation-architecture-comparison.md)
> recommande RevenueCat pour Android et Web. RevenueCat pour Android a depuis
> été approuvé sous conditions et l'intégration Android est en cours. Voir le
> [registre de gouvernance](./c03-revenuecat-governance-decision.md) et le
> [rapport d'implémentation](./c03-revenuecat-implementation.md). Le Web relève
> d'un lot distinct.

**Date :** 13 décembre 2026  
**Statut historique au 13 décembre 2026 :** recommandations de conception
antérieures à l'approbation produit et à l'intégration partielle décrite dans le
rapport C-03 courant.

Ce document transforme le cadrage C-03 en une base de décisions directement
exploitable. Une recommandation documentée ne vaut pas approbation commerciale,
contractuelle ou juridique. Les points dont la validation est encore requise
sont explicitement indiqués.

## 1. Stratégie commerciale

| Option | Avantages | Inconvénients et support | Complexité |
|---|---|---|---|
| Mensuel seul | Prix d'entrée bas, engagement court, une seule offre à expliquer. | Pas d'option de paiement annuel ; demandes possibles de remise et d'alternative annuelle. | La plus faible : un plan et un cycle. |
| Annuel seul | Encaissement annuel, moins de renouvellements et d'incidents récurrents. | Engagement initial plus élevé, barrière à l'essai et davantage de questions sur remboursement/résiliation. | Faible techniquement, mais plus délicate commercialement. |
| Mensuel + annuel | Choix entre flexibilité et paiement annuel ; une offre adaptée à deux préférences. | Deux prix, échéances et parcours de support ; expliquer clairement le renouvellement et l'économie éventuelle. | Modérée ; deux base plans, même droit Premium. |

**Recommandation : mensuel + annuel**, sans essai gratuit ni remise introductive
au lancement. Les deux plans donnent exactement le même entitlement Premium ;
le client sélectionne la durée, et Google Play fournit le prix localisé affiché.
Cela préserve le choix sans introduire dès le lancement les règles et cas de
support d'une période d'essai ou d'une promotion.

Les montants, devises, territoires et toute remise annuelle restent une
décision commerciale réelle : ils ne peuvent pas être déduits du code et ne sont
pas fixés ici. Ils devront être approuvés puis saisis dans Play Console avant
d'activer les base plans. Aucun prix ne doit être codé en dur.

## 2. Droits proposés

La frontière fonctionnelle C-01 déjà implémentée reste la référence. L'état de
l'abonnement ne doit jamais masquer les données locales.

| Gratuit / Essentielle | Premium | Toujours accessible, y compris après expiration |
|---|---|---|
| Import et organisation locale ; profils, groupes et annotations manuelles ; recherche simple et consultation des souvenirs ; rappels ; Assistant sourcé selon les capacités disponibles. | Exploration avancée (requêtes multi-personnes, groupes, périodes et critères croisés), Assistant enrichi/questions libres avancées et comparaisons. Les enrichissements automatiques restent complémentaires et conditionnés à l'appareil, jamais la promesse centrale. | Consultation des documents, photos, profils, groupes, annotations et souvenirs déjà enregistrés ; fonctions Essentielles ; export des données utilisateur pris en charge par l'application ; suppression des copies/données Famili-IA ; restauration d'un achat via Play. L'expiration ne supprime et ne chiffre aucune donnée. |

**Récupération des données :** aucun compte Famili-IA, sauvegarde serveur ou
récupération à distance n'est proposé au lancement. Si l'utilisateur possède
un export pris en charge par l'application, les fonctions d'import/restauration
déjà disponibles ne doivent pas être réservées au Premium ; cela ne prétend pas
qu'une restauration complète après désinstallation ou perte de l'appareil existe
si le produit ne la fournit pas. Cette limite doit être expliquée plutôt que
promettre une récupération inexistante.

Une suppression reste possible sans abonnement et vise les données/copies
Famili-IA, pas les originaux conservés dans les sources de l'utilisateur. La
restauration de l'achat rétablit un droit, jamais des données supprimées. Les
éléments biométriques soumis à leur cycle de vie dédié ne sont pas ajoutés à un
export de facturation ni envoyés au backend Billing.

## 3. Backend minimal de vérification

### Responsabilité et confiance

Le backend de facturation, opéré pour Famili-IA, est l'autorité qui vérifie
auprès de Google Play Developer API qu'un jeton appartient au package et au
produit/base plan attendus. Il normalise l'état, l'échéance et le renouvellement
en réponse au contrat C-02, et acquitte côté serveur les achats confirmés non
encore acquittés. Le client ne peut pas obtenir Premium sur la seule foi d'un
callback local ou d'une réponse qu'il a fabriquée.

Au lancement, le droit Android est rattaché à l'achat du compte Google Play sur
l'appareil, sans compte Famili-IA et sans transfert vers le Web ou un autre
canal. L'application interroge Play au démarrage/retour au premier plan et lors
d'une restauration explicite, puis fait vérifier les jetons obtenus par le
backend. Une réponse d'erreur ou non vérifiable n'est jamais transformée en
achat réussi.

### API minimale proposée

1. `POST /v1/billing/google-play/verify` — reçoit un `purchaseToken` et les
   identifiants produit/base plan déclarés par le client ; le package attendu
   est fixé côté serveur. Vérifie le jeton via Google, contrôle produit et état,
   acquitte si nécessaire et renvoie seulement l'entitlement normalisé
   (`status`, ID interne, fin de période, renouvellement).
2. `POST /v1/billing/google-play/rtdn` — endpoint authentifié pour les
   notifications Pub/Sub Real-time Developer Notifications (RTDN), s'il est
   activé. Il re-vérifie l'état auprès de Google ; une notification seule ne
   confère jamais un droit.

La vérification synchrone et l'acquittement sont requis pour un achat réel.
RTDN peut être reporté au premier lot si l'application réconcilie l'achat à
chaque démarrage/retour au premier plan et que l'état n'est pas présenté comme
instantanément mis à jour lorsque l'application est fermée. Il devient
important pour une révocation ou un changement d'état plus rapide.

### Données

| Traitement | Données permises |
|---|---|
| Reçues du client | Jeton d'achat, IDs produit/base plan et version de protocole ; package vérifié par rapport à la constante serveur. |
| Reçues de Google | État, produit/base plan, dates d'achat/expiration nécessaires, renouvellement, acquittement et jeton lié utile à la déduplication/révocation. |
| Conservées au minimum | Empreinte cryptographique du jeton comme clé de déduplication, état normalisé, IDs de produit/base plan, expiration, renouvellement, dates de dernière vérification/acquittement et empreinte du jeton lié. Ne conserver les enregistrements que pour la durée opérationnelle et d'audit approuvée. |
| À ne pas conserver | Jeton d'achat en clair après vérification, réponse Google brute, identifiants Google de compte/paiement, nom/e-mail, moyen de paiement, secrets de service account, contenu des journaux de requête. Aucun contenu utilisateur. |
| À rejeter | Photos, vidéos, documents, extraits, annotations, souvenirs, profils, requêtes de recherche, coordonnées, données biométriques et tout champ libre non prévu au schéma. |

Le jeton brut ne doit apparaître ni dans les journaux, outils d'analytics ou
rapports de crash, ni dans les réponses au client. TLS, validation stricte du
schéma et des IDs autorisés, limitation de débit, idempotence, gestion des
erreurs et secrets côté serveur sont requis. Une politique de conservation avec
durée chiffrée, contrôle d'accès et procédure d'effacement doit être approuvée
avant tout déploiement ; cette durée n'est pas décidée dans le présent document.

### Hors du minimum C-03

Peuvent être reportés : compte Famili-IA, transfert des droits entre Android et
Web, partage familial, paiement Web, portail de support interne, tableau
d'administration, notifications utilisateur proactives et analytique commerciale.
Ne peuvent pas être reportés avant d'accorder des droits : vérification Play
côté serveur, validation du package/produit, acquittement, protection des
secrets et réponse normalisée fiable.

## 4. Pont Capacitor — recommandation unique

**Choix recommandé : un plugin Capacitor natif de faible surface, maintenu dans
le dépôt Famili-IA, utilisant la Google Play Billing Library officielle,
derrière l'adaptateur JavaScript C-03.** Conserver Capacitor 8 et les niveaux
Android actuels ; la version Billing exacte doit être revérifiée au début du
développement et respecter alors les exigences de soumission Google Play.

Le plugin se limite au cycle de vie `BillingClient`, catalogue/prix, lancement
d'achat, interrogation/restauration, résultat et ouverture de la gestion Play.
Il n'applique aucune règle Premium, ne vérifie pas lui-même un jeton auprès de
Google et ne stocke pas de contenu utilisateur. L'adaptateur JS mappe le couple
produit/base plan aux IDs internes C-01 et laisse le service C-02 appliquer les
droits. Ce choix évite une migration Capacitor ou un contrat de paiement tiers,
mais Famili-IA porte les tests natifs, reconnexions, erreurs et maintenance.

Options écartées pour le lancement :

- `capacitor-billing` : compatible et utile comme référence de spike, mais
  petit projet communautaire et version Billing observée en retrait ; ne pas
  ajouter une dépendance sans audit de maintenance, callbacks et Gradle.
- Capawesome Purchases : support Capacitor pertinent, mais registre/licence
  payants et version Billing configurée à revalider ; coût et contrat tiers
  inutiles pour le besoin réduit.
- Capgo Native Purchases : version examinée incompatible avec le Capacitor et
  les niveaux Android actuels ; sa sélection entraînerait une migration hors
  périmètre.
- RevenueCat : solution active avec backend hébergé, mais introduit un tiers
  recevant des données de transaction, une politique de confidentialité et un
  coût/contrat non approuvés.

Le pont maison est le choix de conception recommandé, non une autorisation de
commencer avant les validations finales ci-dessous.

## 5. Checklist exploitable Google Play Console

### Produit

- [ ] Confirmer l'accès au compte développeur Play et au package
  `fr.familiia.app`, ainsi que le profil de paiement.
- [ ] Créer un produit d'abonnement : `familiia_premium`.
- [ ] Créer deux base plans à renouvellement automatique : `monthly` (1 mois)
  et `annual` (1 an).
- [ ] Mapper `familiia_premium + monthly` vers `premium-monthly` et
  `familiia_premium + annual` vers `premium-yearly`.
- [ ] Saisir montants, devise/territoires et éventuelle remise annuelle après
  décision commerciale ; aucun essai ni offre introductive au lancement.
- [ ] Ajouter titre et description localisés, période, conditions de
  renouvellement, résiliation et informations de prix requises.
- [ ] Vérifier les territoires, taxes, prix régionaux et disponibilité de
  chaque base plan ; activer uniquement après validation.
- [ ] Ne pas renommer/réutiliser les IDs après activation : faire relire les
  identifiants avant leur création définitive.

### Accès API et tests

- [ ] Lier le projet Google Cloud et activer Google Play Developer API.
- [ ] Créer un compte de service dédié, accorder les permissions minimales
  requises dans Play Console et stocker ses secrets uniquement côté serveur.
- [ ] Configurer l'accès Developer Notifications/Pub/Sub si RTDN est retenu ;
  tester l'authentification de l'émetteur.
- [ ] Ajouter les license testers et un compte de test ; utiliser Play Billing
  Lab pour succès, annulation, paiement refusé/en attente, renouvellement,
  résiliation, période de grâce, pause et account hold.
- [ ] Publier un build compatible sur la piste interne pour les essais de bout
  en bout ; vérifier package, signature, manifeste fusionné et retours
  d'activité après toute validation externe.
- [ ] Vérifier le traitement des achats en attente (aucun Premium avant
  confirmation), l'acquittement, la restauration et l'expiration.
- [ ] Conserver les preuves de test avec jetons et données personnelles
  expurgés ; ne jamais copier une clé ou un jeton dans le dépôt.

## 6. Risques et conditions de démarrage

| Classe | Point | Échéance |
|---|---|---|
| **Bloquant pour l'implémentation intégrée et les achats réels** | Approbation du modèle mensuel + annuel et de la frontière Android/Web (aucun transfert sans compte) ; choix d'un responsable et d'un hébergement backend ; approbation de la rétention/effacement des traces de transaction ; approbation du pont natif maintenu par Famili-IA. | Avant de figer les contrats d'achat et d'accorder un droit. |
| **Bloquant pour les tests Play de bout en bout / lancement** | Prix et territoires ; compte Play, Developer API et compte de service ; création des IDs produits/base plans ; comptes de test et piste interne ; textes de vente et validation juridique/consommateur. | Avant d'activer les base plans et la distribution commerciale. |
| **Important** | Définir les messages `ON_HOLD`/`PAUSED`, panne backend et restauration sans réseau sans les confondre avec une expiration ; décider l'état de la bêta avant activation de `VITE_PREMIUM_GATING` ; tester le retour de flux avec `singleTask`. | Avant la validation UI et la mise en production. |
| **Amélioration future** | RTDN si le lancement commence par la réconciliation au premier plan ; transfert de droits Web, comptes, famille, promotions/essais, portail support et analytics. | Après le lancement, par décisions et lots dédiés. |

Les prix précis ne bloquent pas le développement d'un adaptateur testable avec
des produits fictifs, mais ils bloquent l'activation d'offres et la validation
commerciale réelle. Inversement, aucun test fictif ne remplace la vérification
serveur d'un achat Play réel.

## Conclusion

### Après ces décisions, le projet sera-t-il prêt à démarrer l'implémentation de C-03 ?

**NON, pas encore pour l'intégration complète ni pour accorder des droits réels.**
Ce document apporte une recommandation unique pour la stratégie, les droits, le
backend et le pont, ainsi qu'une checklist Play ; il ne constitue pas
l'approbation du responsable produit ni le choix contractuel de l'opérateur du
backend. Il faut encore approuver explicitement le modèle et la portée
plateforme, désigner l'hébergement/responsable et la conservation des données
de transaction, puis approuver le pont natif. Une fois ces décisions consignées,
le développement C-03 peut commencer sans nouvelle étude générale ; les prix et
la configuration Console seront requis avant les essais Play réels, pas avant
les tests unitaires ou le développement isolé.

## Références du projet

- [Cadrage Google Play Billing C-03](./google-play-billing-cadrage.md)
- [Offre Essentielle / Premium](./offre-premium.md)
- [`premium-products.js`](../../premium-products.js)
- [`entitlement-service.js`](../../entitlement-service.js)
- [`premium-access.js`](../../premium-access.js)
- [Plan d'implémentation actif](../../DEVELOPPEMENT_PLAN.md)
