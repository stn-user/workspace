# Offre Essentielle / Premium — proposition de catalogue (C-01)

**Statut :** frontière Essentielle / Premium décidée (12 décembre 2026, voir « Décisions
retenues ») ; contrat et tests livrés (`premium-products.js`, `tests/premium-products.test.js`).
Prix, essai, quotas et autres arbitrages ci-dessous restent à décider ; aucune valeur
commerciale n'est fixée et aucun achat n'est proposé dans l'application.

## Principe

L'offre se raconte par la **valeur pour l'utilisateur**, jamais par un composant technique.
Aucun modèle ni moteur (reconnaissance de visages, génération de texte, recherche visuelle,
etc.) n'est une fonctionnalité commerciale. Les aptitudes de l'appareil sont une condition
de disponibilité de certains enrichissements, pas un argument de vente.

Règles fixes de la Phase 7 :
- le traitement reste local ; rien n'est envoyé à un fournisseur IA ;
- l'abonnement ne conditionne jamais l'accès aux données déjà locales ;
- export et suppression restent accessibles quel que soit l'état de l'abonnement ;
- le prix est celui de la boutique active ; le catalogue n'en contient aucun.

## Catalogue proposé

| Pilier | Essentielle (gratuite) | Premium |
|---|---|---|
| Documents et rappels | Importer, retrouver, rappels d'échéances | — |
| Mémoire familiale | Profils (création, correction, fusion), annotations manuelles des photos, souvenirs dans le temps (jour, mois, événement) | — |
| Recherche de souvenirs | Par un critère : une personne, un lieu, un événement ou une date | — |
| Exploration et organisation familiale | Groupes familiaux (création, gestion) | Exploration avancée : plusieurs personnes ensemble, un groupe, une période, critères croisés |
| Assistant | Réponses sourcées par vos documents, avec la source à vérifier ou une abstention | **Assistant enrichi** : questions libres sur documents et souvenirs, comparaisons de documents |
| Enrichissements automatiques *(selon l'appareil)* | — | Réponses mieux rédigées ; recherche visuelle de souvenirs |
| Vos données | Consultation, export, suppression | — |

**Non annoncé :** les suggestions de personnes sur les photos n'apparaissent dans aucune
présentation commerciale tant que la fonction n'est pas activée (`rollout: not-announced`).
Rien n'est vendu qui ne soit pas réellement disponible.

## Après expiration

- **Conservé :** toutes les données locales (documents, photos, profils, groupes,
  annotations, associations déjà enregistrées), la consultation, l'export, la
  suppression et toute l'Essentielle.
- **Suspendu :** l'usage de nouvelles fonctions Premium, jusqu'au renouvellement.

## Dépendances à l'appareil

Une fonction Premium « d'enrichissement » peut être **indisponible sur un appareil** sans
que le Premium le soit : l'application l'indique (« non disponible sur cet appareil »), le
reste fonctionne, et rien ne bascule vers un service distant. Le cœur du Premium
(exploration avancée, Assistant enrichi) ne dépend d'aucune aptitude spéciale.

## États de droit et accès

| État du droit | Essentielle | Premium | Données existantes |
|---|---|---|---|
| `free` | accordée | verrouillée (offre proposée) | accessibles |
| `pending` | accordée | verrouillée tant que la boutique ne confirme pas | accessibles |
| `active`, `grace` | accordée | accordée (enrichissement : si l'appareil le permet) | accessibles |
| `expired` | accordée | suspendue | accessibles |
| `error` (boutique) | accordée | verrouillée, message explicite | accessibles |

`resolveAccess()` renvoie toujours `existingDataAccessible: true`.

## Décisions retenues (12 décembre 2026)

Validées par le responsable produit pour C‑01 :

- ✅ Les recherches avancées (plusieurs personnes, groupes dans les requêtes, périodes et
  critères croisés) relèvent du **Premium**.
- ✅ Les **groupes familiaux** (gestion) restent dans l'**Essentielle**.
- ✅ L'**Assistant à réponses sourcées** reste dans l'**Essentielle**.

Séparation retenue : l'Essentielle couvre la gestion familiale, les groupes, les annotations,
la recherche simple, l'Assistant sourcé, l'export et la suppression ; le Premium couvre
l'Assistant enrichi, les questions libres avancées, les comparaisons, l'exploration avancée
des souvenirs (multi-personnes, groupes dans les requêtes, périodes, critères croisés) et les
enrichissements automatiques lorsque l'appareil les permet.

**Les enrichissements automatiques ne sont pas la promesse principale du Premium** : ils sont
présentés à part, comme un avantage complémentaire qui ne conditionne pas l'abonnement
(`promise: complementary`, `describeOffer().complementary`).

## Arbitrages à décider avant l'implémentation des achats

| # | Décision | Recommandation | Bloque |
|---|---|---|---|
| 1 | ✅ **Décidé** — Frontière : exploration avancée Premium, recherche à un critère gratuite | — | — |
| 2 | ✅ **Décidé** — Groupes familiaux (gestion) gratuits | — | — |
| 3 | ✅ **Décidé** — Assistant à réponses sourcées gratuit | — | — |
| 4 | Nom du palier gratuit : « Essentielle » (proposé) ou « Gratuit » (intitulé du plan) | « Essentielle » dans l'interface | C-05 |
| 5 | **Prix** mensuel et annuel, devise, remise annuelle, essai gratuit | Proposition C-03 : mensuel + annuel, sans essai ni offre introductive au lancement ; montants, territoires et remise restent à approuver et saisir dans les boutiques, jamais dans le code | C-03, C-04, C-05 |
| 6 | **Limites Premium** (quotas d'usage) | Aucun quota : pas de limite artificielle | C-05 |
| 7 | Vente sur un **appareil sans enrichissement** : l'achat est-il permis ? | Oui, avec mention « selon l'appareil » ; le cœur du Premium n'en dépend pas | C-05 |
| 8 | **Annonce des enrichissements** : formulation et moment de leur communication | « Lorsqu'ils sont disponibles » ; suggestions de personnes non annoncées | C-05, FACE-007 |
| 9 | **Hors ligne / erreur boutique** : durée pendant laquelle un droit mis en cache reste honoré | À fixer avec C-02 (recommandé : suivre la réponse de la boutique, sans prolongation propre) | C-02 |
| 10 | **Droits par plateforme** : Web et Android séparés, sans compte ni transfert | Proposition C-03 : droit Android rattaché au compte Google Play ; aucun compte Famili-IA ni transfert Web/Android au lancement ; approbation requise | C-03, C-04 |
| 11 | **Avantages famille** (cités en C-05) : un abonnement couvre-t-il plusieurs appareils du foyer ? | Non au lancement (pas de compte) ; partage de la boutique à étudier séparément | C-05 |
| 12 | **Utilisateurs de la bêta** : les fonctions Premium accessibles aujourd'hui sont-elles maintenues ? | Décision explicite avant publication ; sinon l'activation du verrou les retire | D-02 |
| 13 | **Fournisseur de paiement Web**, hébergement de l'API, pont Capacitor Play | Proposition C-03 : pont natif Play maintenu par Famili-IA ; opérateur/hébergement du vérificateur à choisir ; fournisseur Web reste séparé et à décider | C-03, C-04 |
| 14 | **Mentions légales et consommateur** : résiliation, rétractation, information avant achat | Validation par le conseil juridique | C-05, C-06 |
| 15 | Produits boutique : identifiants et périodes à créer (`STORE_PRODUCT_IDS`, `null` aujourd'hui) | Proposition C-03 : `familiia_premium` avec base plans `monthly` et `annual` ; IDs définitifs à approuver avant création | C-03, C-04 |

Les décisions 1 à 3 sont prises. Les lignes 5, 10, 13 et 15 ci-dessus restent
des propositions C-03, non des arbitrages approuvés. Elles bloquent l'achat réel
jusqu'à approbation ; voir le [document de décisions C-03](./google-play-billing-decisions.md).
Le catalogue reste configurable en attendant.

## Raccordement aux fonctionnalités (D-02)

`premium-access.js` est l'unique point d'interrogation des droits : il combine le catalogue,
l'état du service d'entitlements et les aptitudes locales de l'appareil, sans définir de
frontière. Il est consulté par la Recherche (`classifyMemoryQuery`), l'Assistant
(mémoire, réponses rédigées, comparaison), la recherche visuelle et les nouvelles suggestions
faciales. Consultation, annotations, export et suppression restent accordés dans les six
états ; une réponse verrouillée explique le motif et renvoie vers « Abonnement et
fonctionnalités ».

L'application des droits est un indicateur de build (`VITE_PREMIUM_GATING=1`), **inactif par
défaut** tant qu'aucun achat n'existe et que l'arbitrage n° 12 (bêta) n'est pas tranché : l'écran
indique alors « Droits non appliqués ». Les tests injectent un état de boutique fictif via
`VITE_PREMIUM_TEST_ADAPTER=1` et `npm run test:premium`.

