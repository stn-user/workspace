# C-03 — Rapport de décision et contrôle préalable RevenueCat Android

**Date du rapport initial :** 13 décembre 2026  
**Statut actuel :** le blocage de gouvernance est levé par décision du
responsable produit. Voir le
[registre de décision approuvée](./c03-revenuecat-governance-decision.md) et le
[rapport d'implémentation actuel](./c03-revenuecat-implementation.md).

Ce document conserve l'état du contrôle préalable à la décision. Les mentions
ci-dessous selon lesquelles aucun SDK ou code n'était intégré décrivent
uniquement cette revue initiale et ne décrivent plus l'état courant.

## Décisions produit reçues

RevenueCat est retenu pour les abonnements, avec Google Play Billing sur
Android. La frontière Essentielle/Premium est inchangée ; la consultation,
l'export et la suppression restent accessibles après expiration. Deux périodes
mensuelle et annuelle sont prévues, sans essai, promotion ni publicité au
lancement. Aucun contenu Famili-IA ne doit être transmis aux prestataires.

Au lancement, les droits Android et Web restent indépendants, sans compte,
partage interplateforme ni synchronisation. Cette décision ne préjuge pas d'une
future architecture avec compte et droits partagés. C-04, Stripe et le Web sont
hors du présent lot.

## Historique du blocage — levé

La [comparaison d'architecture](./monetisation-architecture-comparison.md#4-confidentialité-et-publicité)
exigeait **avant intégration** l'examen et l'approbation du DPA, des
sous-traitants, des lieux et transferts de traitement, de la conservation et
des modalités de suppression des données de transaction. Le choix explicite de
RevenueCat ne prouve pas que cette revue contractuelle et ces validations ont
été effectuées.

Le responsable produit a ensuite accepté les risques résiduels documentés et
autorisé l'intégration dans le périmètre de lancement. Cette décision n'affirme
pas que les questions préparées ont reçu une réponse, ni qu'un audit juridique
ou une mesure réseau de production a eu lieu. Le dossier de revue reste une
référence de suivi ; il ne bloque plus l'implémentation approuvée.

## État du spike à la date du rapport initial

| Point | Constat | Limite |
|---|---|---|
| Capacitor | Le registre npm annonce `@revenuecat/purchases-capacitor` 15.2.0 avec `@capacitor/core >=8.0.0` en peer dependency ; le projet utilise Capacitor 8. | Cohérence déclarative seulement : paquet non installé, résolution et build non testés. Ne pas déduire la compatibilité effective du seul numéro. |
| Android | Le projet déclare minSdk 24, compileSdk/targetSdk 36 et Android Gradle Plugin 8.13.0. La documentation RevenueCat fournit un SDK Capacitor Android. | Compatibilité native, graphe Gradle, manifeste fusionné et version effective de Billing non vérifiés par compilation. |
| Retour d'achat | Le manifeste du projet utilise `singleTask` ; RevenueCat indique qu'un mode autre que `standard` ou `singleTop` peut annuler le flux lors d'un passage par une application bancaire. | Risque documenté, pas échec observé. Ne pas modifier le mode de lancement sans analyse des retours OAuth/deep links et validation Android ciblée. |
| Restauration | Sans `appUserID`, RevenueCat génère un identifiant anonyme local ; une réinstallation en génère un autre. `restorePurchases` se déclenche sur action utilisateur et peut lier des identités anonymes pour retrouver l'achat du même compte Play. | Vérifier le réglage de restauration et tester le comportement réel après réinstallation. Il s'agit de restauration Android, distincte d'un partage Android/Web ; ne pas activer ce dernier. |
| Contrat C-02 | `entitlement-service.js` accepte un adaptateur Android avec `queryEntitlement` et `restore` ; le catalogue contient deux IDs internes. | L'adaptateur réel, les IDs produit/base plan et leur mapping ne sont pas configurés. `app.js` utilise encore un adaptateur fictif ou sans achat. |

Ces constats étaient documentaires au moment du rapport initial. Depuis, le
paquet 15.2.0 a été installé, son module Android compilé avec la configuration
du projet et l'APK debug produit. Les limites concernant appareil réel et
achat Play demeurent ; voir le
[rapport d'implémentation C-03](./c03-revenuecat-implementation.md).

## Données et limites de vérification

Selon la documentation RevenueCat, le service traite l'historique d'achat,
peut recevoir un jeton d'achat Google, des informations techniques et une
localisation approximative déduite de l'IP. L'identifiant RevenueCat généré
sans `appUserID` est pseudonyme et non une garantie d'anonymat juridique.
L'historique d'achat est à déclarer dans Data Safety ; les autres déclarations
dépendent de la configuration réelle.

Aucun attribut utilisateur, e-mail, nom, identifiant familial ou publicitaire,
ni contenu local ne doit être renseigné. La configuration actuelle désactive
les identifiants d'appareil automatiques et diagnostics, n'ajoute pas
`appUserID` ou d'attributs et n'appelle aucune API d'attribution. Aucune
configuration de production ni requête réseau réelle n'a encore été mesurée ;
le détail des données prévues et les validations restantes figurent dans le
[rapport d'implémentation C-03](./c03-revenuecat-implementation.md).

## Validation et reste à faire

- **Passé à la date du rapport :** lecture des contrats et configurations du dépôt ;
  contrôle documentaire des métadonnées npm et de la documentation fournisseur.
- **Non exécuté à cette date :** installation et build du SDK, tests unitaires de
  l'adaptateur, mesures réseau, produits et prix, achat, refus, annulation,
  attente, restauration, renouvellement, expiration, panne réseau et retour
  bancaire.
- **Prérequis restants :** projet RevenueCat et Play configurés, essais réels,
  examen des flux effectifs et validation du parcours retour sur appareil.
- **Prérequis d'essais Play réels :** projet RevenueCat et configuration Android,
  accès Play Console et API, produit/base plans et prix validés, clé publique
  SDK, license testers et piste de test ; vérifier les données réellement
  transmises et les déclarations applicables. Aucun de ces éléments n'a été
  vérifié dans un compte réel.

Le blocage documentaire est levé ; C-03 reste ouvert jusqu'à la preuve des
essais réels et de la configuration de lancement.

## Sources

- [Paquet npm 15.2.0](https://registry.npmjs.org/@revenuecat%2fpurchases-capacitor/latest)
- [Installation RevenueCat Capacitor et mode de lancement Android](https://www.revenuecat.com/docs/getting-started/installation/capacitor)
- [Identifiants clients RevenueCat](https://www.revenuecat.com/docs/customers/identifying-customers)
- [Restauration RevenueCat](https://www.revenuecat.com/docs/getting-started/restoring-purchases)
- [Comportement des restaurations](https://www.revenuecat.com/docs/projects/restore-behavior)
- [RevenueCat et Data Safety](https://www.revenuecat.com/docs/platform-resources/google-platform-resources/google-plays-data-safety)
- [Politique de confidentialité RevenueCat](https://www.revenuecat.com/privacy-policy)
- [DPA RevenueCat actuel](https://www.revenuecat.com/dpa)
