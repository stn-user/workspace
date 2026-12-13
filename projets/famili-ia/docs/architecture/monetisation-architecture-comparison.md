# C-03 — Comparaison et recommandation d'architecture de monétisation

> **Décision ultérieure du 13 décembre 2026 :** RevenueCat et Google Play
> Billing sont retenus pour Android. Les droits Web et Android restent
> indépendants au lancement ; le choix de Stripe ou d'une implémentation Web
> n'est pas approuvé par cette décision. Voir le
> [rapport de blocage C-03](./c03-revenuecat-decision-blockage.md) pour les
> prérequis de confidentialité toujours à confirmer avant intégration. Le
> [dossier de revue](./c03-revenuecat-revue-confidentialite.md) utilise le DPA
> de novembre 2026, plus récent que celui cité dans les sources historiques
> ci-dessous ; il n'est pas encore approuvé.

**Date :** 13 décembre 2026  
**Statut :** recommandation argumentée, à approuver explicitement avant tout
développement. Aucune intégration, dépendance, configuration de fournisseur ou
transmission de données n'est réalisée par ce cadrage.

## Décision proposée en une phrase

**Retenir RevenueCat comme service unique de gestion des abonnements et des
entitlements sur Android et le Web : Google Play Billing reste le moyen de
paiement Android, et RevenueCat Billing avec Stripe le moyen de paiement Web.**
Conserver le contrat applicatif C-02 et l'offre C-01, sans compte Famili-IA,
sans transfert de droits entre plateformes et sans publicité au lancement.

Cette recommandation est conditionnée à l'approbation du traitement des données
de transaction par RevenueCat, à la revue de son DPA/sous-traitants et à la
confirmation des tarifs et compatibilités au moment du contrat. Ce document
recommande un choix ; il ne prétend pas que le responsable produit l'a déjà
approuvé.

## 1. Contexte produit et contraintes maintenues

- L'Essentielle reste gratuite : gestion et consultation des documents et
  souvenirs locaux, groupes, recherche simple, Assistant sourcé, export et
  suppression.
- Premium reste un seul droit, mensuel ou annuel, pour l'exploration avancée,
  l'Assistant enrichi et les enrichissements complémentaires disponibles sur
  l'appareil. Les données existantes restent consultables après expiration.
- Les prix viennent du canal de vente actif, jamais d'un prix codé en dur.
- Les achats Android et Web restent séparés. Il n'y a pas de compte Famili-IA,
  de transfert entre plateformes ni de récupération distante des données.
- Le contenu Famili-IA reste local. Ni le fournisseur de paiement, ni
  RevenueCat, ni le serveur Famili-IA ne reçoivent photos, documents, extraits,
  requêtes, annotations, profils, souvenirs ou données biométriques.
- Le droit reste appliqué par `premium-access.js` et le contrat C-02 ; aucune
  architecture de facturation ne change la frontière Essentielle/Premium.

Le contrat C-02 (`queryEntitlement`, `restore`) est compatible avec un adaptateur
RevenueCat qui normalise le droit Premium vers les états existants. Il n'est pas
nécessaire de remplacer le catalogue C-01 ni de conserver une seconde logique
métier de droits côté serveur Famili-IA.

## 2. Comparaison objective

| Critère | Play Billing + backend Famili-IA | RevenueCat + Play Billing, et RevenueCat Billing + Stripe sur le Web |
|---|---|---|
| Freemium actuel | Adaptation directe au catalogue C-01 ; le backend doit vérifier Android et gérer les événements Web séparément. | Même offre C-01 et un entitlement Premium unique configuré dans RevenueCat ; les deux canaux gardent leurs produits et prix propres. |
| Publicité éventuelle | Aucune publicité requise. L'ajout d'un SDK publicitaire serait un chantier séparé et étendrait la collecte à des fins publicitaires. | Identique : RevenueCat ne fournit pas la publicité. Ne pas ajouter de SDK publicitaire dans cette décision. |
| Coût fournisseur | Pas de frais RevenueCat ; restent les frais Play et ceux du prestataire Web. Ajouter hébergement, stockage, surveillance et exploitation du backend Famili-IA. | Frais Play et Stripe inchangés, auxquels s'ajoute RevenueCat selon son MTR. La page officielle indique 0 $ sous 2 500 $ MTR mensuels et 1 % à partir du seuil ; coût variable à vérifier contractuellement. |
| Dépendances | Google Play, prestataire de paiement Web, hébergeur et services cloud du backend Famili-IA. | Google Play, RevenueCat, Stripe pour le Web et les infrastructures/fournisseurs utilisés par ces services. Plus de sous-traitants, moins de logique de facturation propriétaire. |
| Confidentialité | Famili-IA reçoit et traite les jetons et métadonnées de transaction ; maîtrise accrue des champs, de la conservation et de l'effacement, mais responsabilité opérationnelle complète. | RevenueCat traite des informations de transaction et données techniques nécessaires au service ; moins de données à gérer dans un backend Famili-IA. Le contenu personnel Famili-IA reste hors flux, mais la transaction sort du périmètre contrôlé par Famili-IA. |
| Maintenance | Famili-IA maintient les cycles d'achat, vérification, acquittement, renouvellement, restauration, révocation, webhooks, incidents et mises à jour d'API Play/Web. La logique peut être commune, mais l'implémentation est à sa charge. | RevenueCat prend en charge la validation et le cycle de vie des abonnements ; Famili-IA maintient les adaptateurs, les mappings, les SDK et les parcours d'erreur. Dépendance à la disponibilité, aux changements et aux conditions du fournisseur. |
| Effort de développement | Estimations déjà au plan : C-03 6–10 j.p. et C-04 6–10 j.p. ; le backend de facturation est un composant produit à concevoir, sécuriser et opérer. | Estimation initiale à confirmer par un spike : C-03 4–7 j.p. et C-04 5–8 j.p. pour configurer et intégrer les SDK, les produits, Stripe et les adaptateurs ; C-05 reste 3–5 j.p., C-06 environ 2–4 j.p. Fourchettes hors délais fournisseur, contrat, revue juridique et validation des stores. |
| Évolution C-03 à C-06 | C-03 vérifie Play côté Famili-IA ; C-04 crée/maintient le paiement Web et ses entitlements ; C-05/C-06 orchestrent plusieurs sources métier et erreurs de fournisseurs. | C-03/C-04 configurent deux moyens de paiement dans un même service d'entitlement ; C-05 consomme les offres et prix du canal actif ; C-06 restaure et ouvre la gestion dans le canal d'achat. |

Les estimations RevenueCat sont des ordres de grandeur, non des engagements :
elles doivent être confirmées sur un prototype minimal de compatibilité
Capacitor 8 et de flux d'achat/restauration avant d'autoriser l'intégration
complète. Les estimations n'incluent pas les travaux juridiques, contractuels,
commerciaux, ni les délais de configuration et d'approbation Play.

## 3. Coût réel et seuil de rentabilité

RevenueCat n'est pas le processeur de paiement. Sa page tarifaire consultée le
13 décembre 2026 indique un plan sans frais sous 2 500 $ de revenu mensuel suivi
(MTR), puis 1 % lorsque le seuil est atteint. À titre d'ordre de grandeur,
10 000 $ MTR correspondent à 100 $ de frais RevenueCat pour le mois, avant les
frais de paiement. Le MTR est mesuré avant la commission de la plateforme.

Pour les deux architectures :

- Google Play prélève ses frais applicables en sus. La documentation Google
  indique généralement 15 % pour les abonnements à renouvellement automatique ;
  les conditions exactes dépendent du programme, du territoire et des règles
  applicables au compte.
- Les paiements Web ajoutent les frais du prestataire/traitement retenu. Avec
  RevenueCat Billing, Stripe est le gateway de paiement ; ses frais ne sont pas
  inclus dans le 1 % RevenueCat.
- L'architecture Famili-IA évite le pourcentage RevenueCat, mais pas les coûts
  d'hébergement, de stockage, de surveillance, de sécurité, de sauvegarde et
  d'astreinte ni le coût du développement et de la maintenance.

Sans prévision de ventes, territoires, prix et devis du prestataire Web, un
coût annuel absolu ou un seuil de rentabilité financier ne peut pas être
calculé honnêtement. À faible MTR, le plan RevenueCat annoncé est économiquement
favorable ; au-delà, comparer le pourcentage aux coûts complets (y compris
temps d'exploitation et risque d'incident) du service Famili-IA. Reconfirmer
les tarifs et la définition contractuelle du MTR avant signature.

## 4. Confidentialité et publicité

RevenueCat documente le traitement possible d'informations de transaction
(notamment historique d'achat et jeton Google Play), d'informations techniques
de l'appareil et d'une localisation approximative déduite de l'IP. Ses
identifiants applicatifs anonymes sont générés par SDK ; les identifiants
utilisateur personnalisés et attributs additionnels sont facultatifs selon la
configuration. Sa documentation Data Safety recommande de déclarer l'historique
d'achat ; les déclarations exactes devront être vérifiées pour le SDK/version
retenus.

Garde-fous obligatoires avant intégration :

1. Examiner et approuver le DPA, la liste des sous-traitants, les lieux de
   traitement, les transferts, la durée de conservation et les modalités de
   suppression des données de transaction.
2. N'utiliser que des identifiants anonymes RevenueCat distincts par
   installation Android et navigateur Web ; ne pas créer un identifiant commun
   dérivé d'un profil, d'un appareil, d'un e-mail ou d'une donnée familiale.
3. Ne transmettre aucun attribut, e-mail, nom, contenu utilisateur ou
   identifiant publicitaire ; désactiver les intégrations analytiques,
   d'attribution et publicitaires non indispensables.
4. Désactiver les liens de transfert/récupération entre achats Web et Android.
   Cela respecte la décision actuelle « sans compte ni entitlement partagé ».
   Expliquer que la récupération Web après effacement du navigateur ou
   changement d'appareil peut être limitée sans compte.
5. Vérifier les payloads, journaux, déclarations de confidentialité et Data
   Safety ; traiter explicitement les erreurs du service sans faux succès.

**Publicité : ne pas en ajouter au lancement.** Elle n'est ni nécessaire au
freemium retenu ni couverte par C-03. Un SDK publicitaire créerait une finalité,
des dépendances, des déclarations et des obligations de consentement distinctes,
avec un risque de confiance disproportionné pour une application familiale
contenant des documents et souvenirs privés. Toute proposition ultérieure
nécessite un arbitrage séparé, une analyse de données/SDK et une validation
juridique ; aucun signal de publicité ne doit être déduit des données de
facturation.

## 5. Impacts et adaptation des lots

### C-03 — Android

- Remplacer le pont natif maintenu par Famili-IA et le vérificateur de jeton
  Famili-IA par l'intégration RevenueCat pour Capacitor, avec Google Play
  Billing comme canal Android.
- Garder `entitlement-service.js` comme cache et normaliseur C-02 ; créer un
  adaptateur RevenueCat Android qui expose les produits/prix, achat,
  interrogation/restauration et gestion d'abonnement.
- Ne pas accorder de Premium sur un événement client incomplet ou une erreur ;
  tester attente, succès, annulation, refus, renouvellement, expiration,
  restauration et perte réseau.
- La vérification/acquittement et le suivi du cycle Play relèvent du service
  RevenueCat ; ne pas réimplémenter en parallèle une autorité de vérification
  Android Famili-IA.

### C-04 — Web

- Remplacer le paiement Web hébergé et son backend d'entitlements Famili-IA par
  RevenueCat Web SDK et RevenueCat Billing connecté à Stripe.
- Maintenir une identité anonyme propre au navigateur et un entitlement Web
  distinct de l'entitlement Android ; ne pas activer les liens de redemption ou
  tout mécanisme de transfert.
- C-04 garde ses tests de paiement réussi, refusé, annulé, renouvelé et expiré,
  ainsi que ses états d'erreur, mais valide les données renvoyées par le SDK
  RevenueCat et le retour de Stripe.

### C-05 — Offres et achat

- Le catalogue Essentielle/Premium et les textes restent ceux de C-01.
- Lire les produits et les prix localisés depuis l'offre du canal actif
  (Google Play via RevenueCat sur Android, RevenueCat Billing/Stripe sur le
  Web) ; ne jamais afficher un achat confirmé avant la confirmation du
  fournisseur.
- Indiquer clairement que l'abonnement est propre à la plateforme d'achat.

### C-06 — Abonnement, restauration et expiration

- Afficher l'état normalisé C-02, la plateforme, la période connue et le lien
  vers la gestion de l'abonnement correspondant.
- Restaurer par le mécanisme RevenueCat du canal concerné ; tester la
  réinstallation Android avec le même compte Play et les limites de
  récupération Web sans compte.
- À l'expiration, suspendre uniquement les nouvelles fonctions Premium.
  Consultation, export, suppression et données locales restent accessibles.

## 6. Motifs de la recommandation et limites

La recommandation privilégie RevenueCat parce que le produit vend le même droit
Premium sur deux canaux, mais n'a ni compte Famili-IA ni équipe/backend de
facturation déjà livré. RevenueCat réduit la responsabilité de Famili-IA sur
les vérifications, états et renouvellements Play, et peut prendre en charge le
Web dans le même référentiel d'entitlements. Cela évite de construire une
autorité maison pour C-03 puis une seconde intégration de cycle de vie pour
C-04. Le coût variable est transparent et nul sous le seuil tarifaire annoncé ;
la commission Play et le traitement Stripe demeurent dans les deux cas.

Le compromis est assumé : une donnée sensible de transaction est confiée à un
nouveau prestataire et l'application dépend de ses SDK, disponibilité et
conditions. En revanche, aucun contenu Famili-IA n'a de raison d'être transmis
à RevenueCat. Si l'examen du DPA, des transferts ou de la minimisation des
données n'est pas satisfaisant, **ne pas démarrer l'intégration RevenueCat** :
revenir devant le responsable produit pour arbitrer explicitement l'option
backend Famili-IA plutôt que basculer silencieusement.

## 7. Conditions de décision et de démarrage

La recommandation devient un choix produit uniquement après approbation
explicite des éléments suivants :

- RevenueCat comme sous-traitant de facturation, DPA, sous-traitants, région,
  conservation et effacement ;
- modèle d'identifiants anonymes séparés, absence de compte et absence de
  transfert entre Web et Android ;
- RevenueCat Billing/Stripe comme voie Web et acceptation de leurs coûts ;
- prix mensuels/annuels, territoires, conditions de vente et déclarations de
  confidentialité ;
- spike de compatibilité Capacitor 8, retour d'achat avec `singleTask`, SDK
  RevenueCat actuel et tests de restauration avant tout ajout définitif de
  dépendance.

**Aucun achat réel ni développement ne doit commencer avant ces approbations.**
Les produits, périodes, prix, consentements commerciaux et obligations légales
restent à valider séparément. Cette comparaison ne vaut ni avis juridique ni
configuration des boutiques.

## Sources consultées le 13 décembre 2026

- Projet : [Offre Essentielle / Premium](./offre-premium.md), [Cadrage C-03](./google-play-billing-cadrage.md), [Décisions proposées C-03](./google-play-billing-decisions.md), [`entitlement-service.js`](../../entitlement-service.js), [Plan actif C-03 à C-06](../../DEVELOPPEMENT_PLAN.md).
- RevenueCat : [tarifs](https://www.revenuecat.com/pricing), [politique de confidentialité](https://www.revenuecat.com/privacy-policy), [DPA août 2026](https://www.revenuecat.com/dpa-2026-08), [intégration Web SDK et moteurs de paiement](https://www.revenuecat.com/docs/web/web-billing/web-sdk), [identifiants clients anonymes](https://www.revenuecat.com/docs/customers/identifying-customers), [Data Safety Google Play](https://www.revenuecat.com/docs/platform-resources/google-platform-resources/google-plays-data-safety).
- Google : [cycle de vie Play Billing et RTDN](https://developer.android.com/google/play/billing/lifecycle), [frais de service Play](https://support.google.com/googleplay/android-developer/answer/112622), [politique de données utilisateur](https://support.google.com/googleplay/android-developer/answer/10144311), [politique publicitaire](https://support.google.com/googleplay/android-developer/answer/9857753).

Les tarifs, versions SDK, politiques et conditions commerciales peuvent changer ;
les revalider au démarrage effectif de C-03/C-04.
