# C-03B — Validation réelle RevenueCat Android

**Statut au 14 décembre 2026 : bloqué avant exécution.** Aucun appareil
Android n'est visible via ADB et `VITE_REVENUECAT_ANDROID_API_KEY` est absent
de `.env.local`. Aucun achat Play, capture réseau ou journal réel n'a été
produit. Ne pas interpréter ce protocole comme une preuve de fonctionnement.

## Objectif et périmètre

Prouver l'intégration Android RevenueCat 15.2.0 / Google Play Billing avec un
appareil et des comptes de test dédiés. C-03B n'active pas la facturation
production, ne modifie pas les critères d'entitlement et ne démarre pas C-04,
C-05 ou C-06.

Toutes les opérations doivent utiliser une piste de test Google Play et un
compte license tester confirmé. Si l'écran ou le compte n'indique pas
explicitement un achat de test, arrêter avant de confirmer l'achat. Ne jamais
utiliser un compte bancaire ou un abonnement de production.

## Préconditions bloquantes

- Appareil Android de test connecté par ADB ; consigner modèle, version Android,
  numéro de build et package (`fr.familiia.app`).
- Configuration `.env.local` ignorée par Git contenant la clé publique SDK
  Android correspondante au projet RevenueCat de test. Ne pas copier la clé
  dans le rapport, les captures, journaux ou la conversation.
- Projet RevenueCat configuré avec l'entitlement `premium`, une offering active
  et les packages `MONTHLY` / `ANNUAL` reliés aux produits et base plans Play
  de test. Confirmer qu'aucun essai, prix d'introduction ou promotion n'est
  actif.
- Application présente sur une piste Play de test et comptes license testers
  vérifiés. Utiliser un profil Famili-IA de test vide ; ne pas importer de
  documents, photos, conversations, profils ni données familiales réelles.
- Captures et journaux enregistrés localement, filtrés et expurgés avant partage.
  Ne jamais publier un jeton d'achat, un identifiant App User RevenueCat, une
  adresse e-mail, une clé, un en-tête d'autorisation ou un identifiant appareil.
- Outil de capture réseau local validé pour le SDK natif. Ne pas désactiver TLS,
  affaiblir la validation des certificats ou modifier une configuration de
  production. Si le contenu des requêtes n'est pas observable sans contourner
  ces protections, consigner cette limite et ne pas prétendre avoir vérifié
  l'inventaire exact.

## Scénarios et preuves attendues

| ID | Scénario | Résultat requis | Preuve à conserver |
|---|---|---|---|
| C03B-01 | Lire le catalogue réel | Prix, devise et périodes mensuelle/annuelle correspondent à l'offre Play/RevenueCat du compte de test ; aucune offre de lancement affichée. | Capture de l'écran d'offre/catalogue, identifiants produit/base plan expurgés si nécessaires, heure et région de test. |
| C03B-02 | Annuler la feuille d'achat Play | L'annulation est explicite et ne crée ni entitlement Premium ni succès d'achat. | Capture de l'annulation, état C-02 avant/après, extrait Logcat expurgé. |
| C03B-03 | Achat de test confirmé | L'achat sandbox aboutit et C-02 retourne uniquement le plan acheté après réponse vérifiée. Tester mensuel et annuel avec comptes dédiés ou séquence sans remplacement ambigu. | Capture Play clairement en mode test, état C-02, période/expiration, journaux expurgés et horodatés. |
| C03B-04 | Restauration | Après un achat de test, `restorePurchases` restaure le même entitlement Play sans compte Famili-IA. Si la réinstallation est nécessaire, utiliser un appareil/profil dédié vide ; ne jamais effacer les données d'un profil réel. | État avant/après restauration, capture de confirmation et compte de test anonymisé. |
| C03B-05 | Expiration simulée | L'entitlement finit par passer à `expired` après le cycle accéléré prévu par le test Play retenu ; aucune donnée locale n'est supprimée. Consigner le mécanisme et le délai effectivement observés. | Capture du droit actif, chronologie des cycles de test puis capture/journal d'expiration. |
| C03B-06 | Annulation du renouvellement | Si le compte de test le permet, annuler le renouvellement dans Google Play ; le droit reste actif jusqu'à l'expiration réellement rapportée, puis expire. | Capture de l'état Play, `willRenew`/date expurgés et état C-02 dans le temps. |
| C03B-07 | Réseau et données | Inspecter les requêtes vers Google Play et RevenueCat pendant catalogue, achat, restauration et refresh. Établir la liste des champs réellement observés et confirmer l'absence des contenus et attributs interdits. | Capture réseau locale expurgée, journaux, inventaire de données ci-dessous et méthode de capture/version de l'outil. |

Si un état dépend d'une configuration de compte ou d'une durée accélérée que
l'environnement ne fournit pas, le marquer **non couvert** avec la raison ;
ne pas substituer une simulation locale à une preuve Play réelle.

## Inventaire des données à compléter à partir des captures

Ne pas remplir cette table à partir d'une supposition ou uniquement de la
documentation SDK. Reporter les champs et destinations réellement observés ;
remplacer les valeurs sensibles par `[expurgé]` tout en conservant le nom et le
type du champ.

| Destinataire | Champ exact observé | Source / catégorie | Finalité | Valeur expurgée | Capture / scénario |
|---|---|---|---|---|---|
| Google Play | À relever | À relever | Catalogue ou transaction | `[expurgé]` | À relever |
| RevenueCat | À relever | À relever | Catalogue, validation ou entitlement | `[expurgé]` | À relever |
| Autre destinataire éventuel | À relever ou « aucun » après vérification | À relever | À relever | `[expurgé]` | À relever |

Contrôler explicitement la présence ou l'absence de : identifiant App User
RevenueCat généré, identifiants publicitaires/appareil, attributs client,
e-mail/nom, données de transaction/jeton d'achat, identifiants de produit et
base plan, données réseau/diagnostic et tout contenu Famili-IA. Les jetons et
identifiants peuvent être nécessaires au traitement de l'abonnement ; ne pas
les reproduire en clair dans le rapport.

La configuration applicative attendue est documentée dans le
[rapport d'implémentation C-03](../architecture/c03-revenuecat-implementation.md) :
pas d'`appUserID` fourni par Famili-IA, `MANUAL_ONLY`, diagnostics désactivés,
aucun attribut ajouté, aucun appel d'attribution et aucun contenu dans les
paramètres d'achat. C03B doit vérifier le comportement effectif ; cette liste
de configuration ne constitue pas l'inventaire réseau constaté.

## Registre des preuves

| Preuve | Chemin local expurgé | Scénario | Vérifiée |
|---|---|---|---|
| Captures UI/Play | À compléter | C03B-01 à 06 | Non |
| Journaux Logcat | À compléter | C03B-01 à 06 | Non |
| Capture réseau | À compléter | C03B-07 | Non |
| Hash de l'APK / version SDK / build | À compléter | Tous | Non |
| Inventaire final des données | À compléter | C03B-07 | Non |

Les éléments bruts susceptibles de contenir des jetons ou identifiants doivent
rester dans un emplacement local sécurisé et ignoré par Git. Ne joindre au
rapport que des extraits nécessaires, expurgés et relisibles.

## Critères de sortie

C-03B ne peut être déclaré terminé que si :

1. catalogue, achat de test, restauration, expiration simulée et annulation
   sont prouvés par des éléments Android/Play datés ;
2. l'inventaire consigne chaque champ et destinataire réellement observés, ou
   identifie précisément les limites de visibilité ;
3. aucun contenu Famili-IA, identifiant familial/publicitaire ou attribut
   interdit n'apparaît dans les requêtes ;
4. l'état Premium reste fermé sur annulation, erreur, réponse non vérifiée ou
   incomplète ; l'expiration ne supprime aucune donnée locale ;
5. les preuves sont expurgées, liées au build testé et conservées sans secret.

