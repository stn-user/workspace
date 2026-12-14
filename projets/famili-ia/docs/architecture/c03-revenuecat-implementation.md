# C-03 — Rapport d'implémentation Android RevenueCat

**Statut :** intégration technique partielle ; C-03 reste ouvert.

## Résumé

L'adaptateur Android RevenueCat 15.2.0 est raccordé à C-02. Le plugin natif est
enregistré par Capacitor et l'APK Android debug compile. Les tests utilisent un
SDK fictif ; aucun compte RevenueCat, produit Google Play ou clé réelle n'a été
configuré. Aucun achat, restauration réelle ou flux réseau RevenueCat n'a été
exécuté.

La décision de gouvernance ayant levé le blocage préalable est consignée dans
le [registre de décision C-03](./c03-revenuecat-governance-decision.md).
La validation Android réelle fait désormais l'objet du protocole et registre
des preuves [C-03B](../validation/revenuecat-c03b-validation.md) ; aucune
preuve réelle n'y est encore enregistrée.

## Fichiers modifiés ou créés

- `revenuecat-android-adapter.js` — adaptateur Android isolant le SDK.
- `entitlement-service.js` — façade C-02 pour catalogue, achat, restauration
  et interrogation des droits, avec normalisation des réponses.
- `app.js` — sélection de l'adaptateur Android ; le Web conserve son adaptateur
  hors C-03.
- `vite.config.js` et `scripts/build-android-debug.ps1` — n'inclure le SDK
  RevenueCat dans les assets que pour les builds Android.
- `android/capacitor.settings.gradle`,
  `android/app/capacitor.build.gradle` — enregistrement généré du plugin.
- `playwright.config.js` et `playwright.premium.config.js` — variable de clé
  SDK vide dans les serveurs de test.
- `tests/revenuecat-android-adapter.test.js` — tests unitaires avec SDK fictif.
- `package.json` et `package-lock.json` — dépendance épinglée à
  `@revenuecat/purchases-capacitor` 15.2.0.
- `DEVELOPPEMENT_PLAN.md` et les documents C-03 concernés — gouvernance,
  avancement, limites et prérequis actualisés.

## Spike de compatibilité

- Capacitor 8 et RevenueCat Capacitor 15.2.0 se résolvent ensemble ; le paquet
  déclare `@capacitor/core >=8.0.0`.
- Le module natif RevenueCat compile avec AGP 8.13.0 et le wrapper Gradle
  8.14.3 du projet.
- `npm run android:debug` a compilé l'APK debug avec le plugin enregistré.
- Le wrapper Gradle a été vérifié inchangé après `cap sync android`.
- Aucune validation sur appareil Android réel, test de retour d'achat bancaire
  ni achat Play n'a été effectué. `MainActivity` conserve `singleTask` ; le
  parcours de retour depuis Play et une application bancaire reste à valider.

## Intégration et contrat

- `entitlement-service.js` reste le seul point d'accès applicatif au catalogue,
  à l'achat, à `queryEntitlement`, à la restauration et à l'état Premium.
- Les IDs C-01 `premium-monthly` et `premium-yearly` sont liés aux packages
  RevenueCat de type `MONTHLY` et `ANNUAL`. Les identifiants boutique/base plan
  ne sont pas inventés dans le code : ils doivent être créés et rattachés dans
  les consoles. La correspondance d'un entitlement existant se fait à partir
  du produit/base plan figurant dans l'offre.
- L'identifiant d'entitlement RevenueCat attendu est `premium`.
- L'adaptateur prend en charge catalogue et prix localisés, achat, annulation,
  échec, achat en attente, restauration, droit actif, expiration et erreur de
  vérification.
- Un droit n'est accepté que si l'entitlement est vérifié, vient de
  `PLAY_STORE`, correspond à une offre connue et fournit les champs d'expiration
  et de renouvellement requis pour un abonnement actif. Une réponse absente,
  inconnue, non vérifiée ou incomplète ne crée pas de droit Premium.
- L'adaptateur refuse les produits avec un prix d'introduction. Les paramètres
  Play/RevenueCat doivent aussi être contrôlés pour s'assurer qu'aucune
  promotion, offre d'essai ou autre offre de lancement n'est activée.
- La restauration se produit sur demande explicite ; l'interrogation au
  démarrage n'appelle pas `restorePurchases`.
- Selon le comportement RevenueCat de restauration, un achat Google Play peut
  être réassocié à l'identifiant anonyme du SDK utilisé lors de la restauration.
  Cela ne partage pas un entitlement avec le Web ; le comportement après
  réinstallation/suppression reste à confirmer sur compte test et avec le
  réglage RevenueCat effectif.

## Données et confidentialité

La configuration SDK :

- ne fournit pas `appUserID` ; RevenueCat crée et conserve son identifiant
  pseudonyme anonyme côté SDK ;
- choisit `deviceIdentifierCollectionMode: MANUAL_ONLY` et n'appelle aucune
  API d'attribution ou de collecte manuelle d'identifiants ;
- choisit `entitlementVerificationMode: INFORMATIONAL`, puis rejette côté
  adaptateur toute réponse qui n'est pas vérifiée ;
- désactive les diagnostics (`diagnosticsEnabled: false`) ;
- ne configure aucun attribut, e-mail, nom ou identifiant Famili-IA ;
- ne transmet aucun document, média, annotation, profil, souvenir, contenu de
  conversation ou donnée biométrique.

La clé `VITE_REVENUECAT_ANDROID_API_KEY` est une clé publique de SDK ; elle
n'est pas encore configurée. Le SDK communique nécessairement des données
d'abonnement et de transaction à RevenueCat/Google Play. La revue de
confidentialité décrit aussi les données techniques et les transferts potentiels
du fournisseur. Aucun appel réseau réel n'ayant été effectué, ce rapport ne
prétend pas mesurer ni certifier les champs exacts d'une requête en production.

Le build Web normal externalise le module RevenueCat ; le build Android
l'inclut via `VITE_ANDROID_BILLING=1` défini par le script de build Android.
Aucune intégration d'achat Web n'est livrée.

## Rapport de validation

**Passé :**

- `node --test tests/revenuecat-android-adapter.test.js` — tests d'adaptateur
  couvrant configuration sans attributs/identifiants d'appareil, catalogue et
  prix, entitlement actif/absent/non vérifié/incomplet, achat confirmé, attente,
  annulation, produit absent, essai configuré et restauration.
- `node --test tests` — 747 tests réussis, aucun échec.
- `npm run build` — build Web réussi ; avertissement existant de chunks
  volumineux.
- `npm run android:check` — JDK 21 et SDK Android détectés.
- `:revenuecat-purchases-capacitor:assembleDebug` — compilation du module
  RevenueCat réussie sous Gradle 8.14.3 ; Gradle avertit que le plugin Kotlin
  est chargé dans plusieurs sous-projets.
- `npm run android:debug` — APK debug construit avec le plugin natif enregistré.
- L'installation npm a signalé 5 vulnérabilités dans l'arbre de dépendances
  (2 modérées, 2 élevées, 1 critique) ; leur provenance n'a pas encore été
  isolée. Elles doivent être qualifiées avant publication.

**Échec global isolé :**

- `npm test` exécute `node --test` sur tout le dépôt et découvre également un
  test upstream dans `android/app/build/llama.cpp/ui/apps/chat/tests/`. Celui-ci
  échoue. Le répertoire `tests` du projet, qui contient les tests Famili-IA, a
  réussi les 747 tests ci-dessus ; le test upstream doit être exclu de la
  découverte globale ou investigué séparément, sans le confondre avec une
  régression de C-03.

**Non couvert :**

- compte RevenueCat, clé publique effective, entitlement et offering configurés ;
- produits/base plans et prix réellement présents dans Play Console ;
- achat, refus de paiement, annulation dans la feuille Google Play, attente
  différée et perte réseau sur appareil ;
- restauration après réinstallation/suppression, renouvellement et expiration
  observés sur un compte test ;
- contrôle du manifeste fusionné, capture réseau et validation du parcours de
  retour après ouverture d'une application bancaire ;
- essais Play internes et revue finale des déclarations Google Play Data Safety.

## Prérequis avant clôture de C-03

1. Créer/configurer l'application et l'entitlement `premium` dans RevenueCat,
   les packages mensuel/annuel, les produits/base plans Play et leurs prix.
2. Vérifier la clé publique Android dans un `.env.local` ignoré par Git, puis
   exécuter des essais avec des comptes license testers.
3. Vérifier sur l'appareil les états actif, absent, annulé, en attente, expiré,
   restauré et hors réseau. Confirmer les transferts réels et l'absence de
   contenu/attributs.
4. Valider le retour vers l'application avec le `launchMode` `singleTask`
   existant avant de décider s'il doit changer.
5. Documenter les résultats et les limites avant de clôturer le lot. Ne pas
   démarrer C-04, ni implémenter Stripe, Web, publicité ou partage
   interplateforme dans le cadre de C-03.
