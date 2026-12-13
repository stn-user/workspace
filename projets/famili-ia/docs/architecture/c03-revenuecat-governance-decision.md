# C-03 — Décision de gouvernance RevenueCat

## Décision approuvée

Le responsable produit approuve RevenueCat pour la gestion des entitlements au
lancement, avec Google Play Billing comme moyen de paiement Android. La
solution est retenue pour les bénéfices de mise en œuvre et de maintenance,
compte tenu de l'absence de contenu Famili-IA transmis et des risques résiduels
documentés.

La revue préalable a identifié un traitement de données de transaction, une
chaîne de sous-traitance et des transferts potentiels hors EEE. Ces risques sont
acceptés pour le lancement dans le périmètre décrit ; cette décision n'est ni
un audit juridique complet ni une affirmation que chaque transfert, durée de
conservation ou demande de suppression a été vérifié indépendamment.

## Périmètre approuvé

- Android : RevenueCat et Google Play Billing.
- Web futur : RevenueCat Billing et Stripe, à traiter dans C-04 séparément.
- Abonnements Android et Web indépendants au lancement, sans compte Famili-IA,
  entitlement partagé ou synchronisation interplateforme.
- Offres mensuelle et annuelle ; aucun essai gratuit, promotion ou publicité au
  lancement.
- Les données restent consultables, exportables et supprimables après
  expiration.
- Aucun contenu Famili-IA n'est transmis à RevenueCat, Google Play, Stripe ou
  un prestataire de paiement : documents, photos, vidéos, annotations, mémoire
  familiale, conversations, profils et données biométriques sont exclus.

## Conditions permanentes

- Ne configurer aucun e-mail, nom, identifiant familial, identifiant
  publicitaire ou attribut utilisateur supplémentaire.
- Ne transmettre aucune donnée de contenu Famili-IA.
- Réévaluer toute évolution majeure du SDK, du DPA, des sous-traitants ou des
  flux de données.
- Continuer à surveiller les transferts et les garanties documentés, sans
  étendre cette décision à un audit juridique.
- Un identifiant RevenueCat pseudonyme généré par le SDK reste une donnée de
  transaction à traiter conformément au dossier de confidentialité.

## Conséquence pour C-03

Le blocage de gouvernance préalable à l'intégration est levé. Le lot Android
peut avancer conformément au périmètre ci-dessus. L'approbation n'équivalait
pas à une intégration achevée : la configuration du projet RevenueCat et de
Play, les produits/base plans, la clé SDK publique, les essais d'achat réels et
la vérification des flux effectifs restent à réaliser et à documenter.

L'état technique courant, ses tests et ses limites sont consignés dans le
[rapport d'implémentation C-03](./c03-revenuecat-implementation.md). C-04,
C-05 et C-06 ne sont pas démarrés par cette décision.
