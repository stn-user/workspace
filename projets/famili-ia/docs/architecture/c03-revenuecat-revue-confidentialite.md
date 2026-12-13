# C-03 — Dossier de revue de confidentialité RevenueCat Android

**Date de consultation :** 13 décembre 2026  
**Périmètre :** achat et droit Premium Android avec RevenueCat et Google Play,
sans compte Famili-IA, publicité ni partage Android/Web au lancement. Le Web et
Stripe ne sont pas examinés pour une mise en œuvre dans ce lot.

**Statut actuel : décision produit approuvée sous conditions.** Le responsable
produit a accepté les risques résiduels documentés pour le lancement et autorisé
l'intégration Android. Cette décision est enregistrée dans le
[registre de gouvernance C-03](./c03-revenuecat-governance-decision.md) ; l'état
technique est détaillé dans le
[rapport d'implémentation](./c03-revenuecat-implementation.md).

Ce dossier reste la revue documentaire préparatoire : ce n'est pas un avis
juridique ni une preuve de conformité, et les déclarations du fournisseur n'ont
pas été vérifiées par audit indépendant. L'approbation ne confirme pas que des
questions ont été envoyées à RevenueCat, que les termes d'un compte réel ont été
acceptés ou que les flux de production ont été mesurés. Les conditions
permanentes de gouvernance restent applicables.

## 1. Recommandation

**Acceptable sous conditions ; autorisation d'intégration accordée par la
décision produit ultérieure.**

RevenueCat peut apporter la gestion des abonnements sans que Famili-IA fournisse
ses documents, photos ou données familiales. Le fournisseur reçoit néanmoins
des données personnelles de transaction et techniques, utilise des
sous-traitants, et annonce un stockage aux États-Unis. Sa collecte minimale
exacte, la conservation en cours de contrat et l'effacement individuel restent
à confirmer. Une architecture « contenu local » ne signifie donc pas « aucune
donnée personnelle transmise ».

La décision produit a accepté le risque résiduel décrit et levé le blocage
préalable. Toute évolution majeure des flux effectifs, du SDK, du DPA ou des
sous-traitants qui contredirait les conditions approuvées nécessite un nouvel
arbitrage avant sa mise en service.

## 2. Synthèse du DPA

Le [DPA publié](https://www.revenuecat.com/dpa) est indiqué comme prenant effet
en **novembre 2026**. Il remplace la version d'août 2026 citée dans le cadrage
antérieur, sauf accord spécifique signé qui primerait. Les termes applicables
au futur compte doivent être revérifiés au moment de la décision.

- Il prévoit que le client est responsable de traitement, ou sous-traitant
  agissant pour ses propres responsables, et que RevenueCat est son
  sous-traitant pour les données couvertes ; les rôles effectifs de Famili-IA
  et de Google doivent être qualifiés pour les flux réels.
- Il prévoit des instructions documentées, confidentialité du personnel,
  mesures de sécurité, assistance aux demandes des personnes et notification
  d'incident après confirmation, sans retard indu et avec les exceptions
  mentionnées au contrat. Certaines assistances peuvent être facturées au
  client.
- Il autorise des sous-traitants listés séparément. Préavis annoncé de 30 jours
  par publication pour un ajout ou remplacement, avec exceptions urgentes ;
  délai d'objection de 15 jours et mécanismes de remédiation ou de résiliation.
  Une inscription aux alertes est proposée ; elle n'a pas été effectuée.
- Il incorpore les clauses contractuelles types européennes pour les transferts
  restreints auxquels elles s'appliquent, ainsi que des dispositions pour le
  Royaume-Uni et la Suisse. Leur présence ne remplace ni l'identification des
  flux ni l'analyse juridique des transferts applicable à Famili-IA.
- Il indique que le client ne doit pas transmettre de catégories particulières
  de données personnelles ou autres données sensibles couvertes par ses termes.
  Cela renforce l'exclusion des contenus et données biométriques Famili-IA.
- La version publiée prévoit l'application du DPA par acceptation du contrat,
  sans signature distincte ; cela ne vaut ni acceptation effective par
  Famili-IA ni approbation produit de cette revue.

## 3. Sous-traitants publiés

La [liste officielle active](https://www.revenuecat.com/subprocessors),
mise à jour en novembre 2026, indique les entités ci-dessous. La colonne du
fournisseur décrit la **localisation de l'entité**, pas nécessairement chaque
lieu où les données sont traitées. Elle ne démontre pas non plus que chaque
entité reçoit les données de tous les clients ou de toutes les fonctionnalités.

| Entité déclarée | Rôle indiqué | Localisation de l'entité |
|---|---|---|
| Amazon Web Services, Inc. | Infrastructure et stockage cloud | États-Unis |
| Anysphere, Inc. (Cursor) | IA, soutien opérationnel interne et demandes d'assistance | États-Unis |
| Anthropic, PBC | Fonctionnalités IA et soutien opérationnel interne | États-Unis |
| ClickHouse, Inc. | Entrepôt et analyse de données | États-Unis |
| Cloudflare, Inc. | Distribution et sécurité réseau | États-Unis |
| elasticsearch B.V. | Journaux, recherche et diagnostic | États-Unis selon la liste |
| Fastly, Inc. | Distribution et sécurité réseau | États-Unis |
| Functional Software, Inc. (Sentry) | Suivi des erreurs | États-Unis |
| Google LLC | Infrastructure cloud et tableaux internes | États-Unis |
| Hex Technologies, Inc. | Analyse et rapports internes | États-Unis |
| Hound Technology, Inc. (Honeycomb) | Observabilité et diagnostic | États-Unis |
| OpenAI OpCo, LLC | Fonctionnalités IA et soutien opérationnel interne | États-Unis |
| ScyllaDB, Inc. | Base de données gérée | États-Unis |
| Snowflake Inc. | Entrepôt et analyse de données | États-Unis |

AB180 Co., Ltd. est également cité pour les seuls clients basés en République
de Corée ; son emplacement déclaré est la République de Corée. Cette liste
évolue ; elle doit être revérifiée avant toute décision contractuelle.

**Point sensible :** la liste mentionne des prestataires IA aussi pour
l'assistance interne, pas uniquement pour des options produit. Désactiver les
fonctions IA facultatives ne démontre donc pas à lui seul qu'aucune donnée de
facturation n'atteindra ces prestataires. Demander quels flux, données et
réglages s'appliquent au support et aux fonctions utilisées. N'envoyer aucun
contenu Famili-IA dans une demande de support.

## 4. Localisation et transferts internationaux

La [politique de confidentialité](https://www.revenuecat.com/privacy-policy)
indique un stockage des données client sur AWS aux **États-Unis** et décrit des
traitements possibles dans les pays où RevenueCat ou ses prestataires opèrent.
Le DPA cite également Snowflake sans préciser dans le passage consulté la
région effective. Les régions exactes des services, journaux, accès support et
sauvegardes ne sont pas établies pour Famili-IA.

Un traitement d'utilisateurs situés dans l'EEE impliquant ces infrastructures
est susceptible d'entraîner des transferts internationaux. Déterminer les
trajets, entités et accès à distance réels, le mécanisme approprié et, si
nécessaire, l'évaluation des transferts et les mesures supplémentaires avec
un conseil compétent. Ne pas présumer d'une résidence UE ni d'une certification
ou d'une décision d'adéquation applicable sans vérification.

## 5. Données collectées et flux envisagés

La documentation distingue ce que le SDK ou les stores peuvent traiter de ce
que l'application choisit d'ajouter. Les champs exacts et destinataires pour la
version retenue n'ont pas été mesurés. Les catégories ci-dessous sont celles
décrites par la [politique RevenueCat](https://www.revenuecat.com/privacy-policy),
l'[annexe 1B du DPA](https://www.revenuecat.com/dpa) et son
[guide Data Safety](https://www.revenuecat.com/docs/platform-resources/google-platform-resources/google-plays-data-safety).

| Données / flux | Situation documentaire et règle Famili-IA |
|---|---|
| Identifiant utilisateur RevenueCat | Sans identifiant fourni, le SDK génère un ID aléatoire local ; il peut être relié à des achats et alias. C'est un **pseudonyme**, pas une preuve d'anonymisation. Une réinstallation génère un nouvel ID. Ne pas transmettre d'identifiant familial ou personnalisé. |
| Transaction et abonnement | Historique d'achat obligatoire selon RevenueCat ; jeton d'achat Google, produit, état, dates et autres métadonnées peuvent être traités pour vérifier et gérer le droit. La liste minimale exacte et la conservation par champ sont à confirmer. |
| Technique | Type d'appareil et système ; IP et pays/région ou langue peuvent être traités. Le [profil client](https://www.revenuecat.com/docs/dashboard-and-metrics/customer-profile) indique que l'IP est abandonnée après détermination du pays pour cette fonction ; cela ne prouve pas l'absence de logs ou d'autres traitements d'IP. |
| Attributs facultatifs | Le SDK permet noms, e-mails, téléphone, identifiants et attribution. Ne configurer aucun attribut client, aucune intégration marketing, publicitaire ou d'attribution ; ne pas appeler les API de collecte d'identifiants publicitaires. Vérifier également les valeurs par défaut de la version retenue. |
| Contenus Famili-IA | Aucun document, photo, vidéo, annotation, profil, souvenir, conversation, requête, extrait ni donnée biométrique ne doit être transmis à RevenueCat, Play ou un prestataire de paiement. La documentation RevenueCat indique que son SDK ne collecte pas de photos ou documents, mais une preuve exige la vérification de l'intégration et des flux réels. |
| Réponse vers Famili-IA | Utiliser uniquement le droit, le produit interne, l'échéance et le renouvellement nécessaires à C-02 ; aucune réponse ou journal brut contenant des jetons. Ne pas transformer une erreur ou une réponse incomplète en Premium actif. |
| Google Play | Le parcours d'achat communique avec Google Play et RevenueCat vérifie la transaction auprès de Play. Les traitements et la conservation propres à Google sont distincts et ne sont pas entièrement couverts par le DPA RevenueCat ; ils sont à documenter séparément. |

Le guide Data Safety indique que l'historique d'achat est obligatoire et
associe les finalités « fonctionnalité » et « analytics » ; une localisation
approximative liée à l'IP peut aussi s'appliquer. La déclaration exacte de
l'application doit être établie sur les flux et SDK effectivement utilisés,
et inclure les autres prestataires concernés. Ne pas présenter ces finalités
comme désactivées sans preuve.

## 6. Conservation et suppression

**Pendant le contrat :** l'annexe 1B du DPA indique une conservation jusqu'à
la fin ou l'expiration de l'accord, sans durée chiffrée par catégorie ni
politique précise pour un client final inactif. Demander les durées des
transactions, identifiants, logs et sauvegardes, ainsi que les éventuelles
durées légales applicables.

**À la fin du contrat :** le DPA de novembre 2026 prévoit une période de
30 jours pour exporter ou demander une copie, puis une suppression des systèmes
de production dans les 60 jours suivant cette période. Les sauvegardes sont
supprimées ou écrasées selon la rotation habituelle, généralement dans les
90 jours suivant la suppression en production. Une conservation légalement
requise reste possible et une confirmation écrite peut être demandée. Il ne
s'agit pas d'une garantie générale de suppression en 90 jours après résiliation :
les délais se succèdent et la durée des sauvegardes est qualifiée de
« généralement ».

**Demande individuelle pendant le contrat :** RevenueCat documente une
suppression client via tableau de bord ou
[API serveur](https://www.revenuecat.com/docs/api-v1/customers) ; l'API met la
demande en file de manière asynchrone et un `404` après `200` confirme que le
client n'existe plus dans l'API. Ce résultat ne prouve pas à lui seul
l'effacement immédiat des sauvegardes, logs, données chez Google ou données
légalement conservées.

Le responsable Famili-IA doit définir une procédure de demande et de
vérification d'identité proportionnée, y compris pour un ID anonyme perdu après
réinstallation, puis confirmer avec RevenueCat le traitement des alias,
transactions, sauvegardes et délais. Supprimer un client RevenueCat n'est pas
une résiliation Play et ne doit pas être présenté comme telle. Une restauration
ultérieure depuis le compte Play pourrait recréer des données : informer
l'utilisateur et valider ce comportement.

La politique générale de RevenueCat évoque six ans pour certaines données de
ses propres relations avec ses clients ; elle distingue les données de fin
d'utilisateur traitées pour le compte du client. Ne pas appliquer
automatiquement ce chiffre aux données de transaction Famili-IA.

## 7. Minimisation et risques

| Risque | Appréciation et atténuation requise |
|---|---|
| Fuite de contenu familial vers un SDK, attribut, log ou support | Élevé par nature : configuration sans attributs, pas de notes de support contenant des données familiales, tests synthétiques et inspection indépendante des requêtes, journaux et manifeste avant activation. |
| Pseudonymisation insuffisante ou corrélation des achats | Les ID aléatoires et alias restent rattachables à l'historique ; ne pas les lier aux profils familiaux ou à des identifiants publicitaires, limiter les accès au tableau de bord et définir la procédure d'effacement. |
| Transfert hors EEE et sous-traitance en chaîne | Traitement américain annoncé ; documenter les flux et garanties, obtenir une revue juridique adaptée et suivre les changements de sous-traitants. Les fonctions/support IA exigent une clarification spécifique. |
| Conservation et suppression insuffisamment précisées | Obtenir les durées par catégorie et les délais de suppression individuelle, y compris logs et sauvegardes ; tester la procédure avec des données fictives une fois les essais autorisés. |
| Analyse de l'historique d'achat non souhaitée | La collecte et l'usage analytique sont documentés par RevenueCat ; confirmer le périmètre réellement obligatoire. Ne pas promettre « aucune analytique » sur la seule désactivation des intégrations externes. |
| Fausse promesse de suppression ou d'accès Premium | Distinguer suppression locale, données RevenueCat et abonnement Google Play ; conserver les données locales accessibles, traiter les erreurs et expliquer les limites de restauration. |
| Évolution du fournisseur | Suivre les versions du SDK, DPA, liste et sous-traitants ; revalider avant diffusion et après changement pertinent. |

**Bilan de minimisation :** la séparation des contenus, l'absence d'attributs et
d'identifiant familial sont compatibles avec l'objectif du produit en
conception. La nécessité et la proportionnalité de l'ensemble de la collecte
native, des analyses fournisseur et de la conservation ne sont pas encore
démontrées ; la compatibilité effective demeure conditionnelle.

## 8. Questions à adresser à RevenueCat

Questions préparées uniquement : **aucun contact fournisseur n'a été effectué**.
Ne transmettre aucun exemple réel ni jeton.

Le [message détaillé prêt à envoyer et la grille de décision finale](./c03-revenuecat-questions-decision.md)
précisent les questions ci-dessous et les preuves attendues.

1. Quels champs, identifiants, journaux et finalités sont obligatoires pour le
   SDK Capacitor/Android et les seuls abonnements Play ? L'identifiant
   publicitaire est-il accessible ou transmis sans API d'attribution appelée ?
2. Quels sous-traitants, régions et accès support interviennent réellement
   pour ces fonctionnalités, y compris Cursor, Anthropic et OpenAI ? Quelles
   données sont communiquées au support ou à ces systèmes, et peut-on les
   exclure ?
3. Quelles durées par catégorie, y compris client inactif, jetons, logs,
   sauvegardes et sous-traitants ? Quel mécanisme et délai pour une demande
   individuelle, ses alias et une suppression vérifiable ?
4. Quelles garanties de transfert et quels documents de sécurité actuels
   s'appliquent aux flux EEE → États-Unis ? Existe-t-il une région UE pour le
   service concerné ?
5. Quelles données sont conservées ou recréées après suppression puis
   restauration d'un abonnement Play ? Quelle procédure pour un utilisateur
   dont l'ID anonyme a été perdu ?

## 9. Décision enregistrée et conditions de suivi

Le responsable produit a approuvé RevenueCat pour le lancement, accepté le
traitement transactionnel, la chaîne de sous-traitance et les transferts
potentiels hors EEE décrits, et jugé suffisants l'absence de contenu Famili-IA
et les mesures documentées. Cette approbation lève la condition de décision de
la section précédente ; elle ne prétend pas résoudre chaque question
contractuelle ou constituer un audit juridique complet.

Les contrôles suivants restent requis avant les essais réels ou la mise en
production, sans remettre en cause l'autorisation d'implémentation :

- [ ] Contrôler la version exacte du SDK, ses réglages et ses dépendances ;
  inspecter les flux, journaux et permissions avec données synthétiques et
  prouver l'absence des contenus et identifiants interdits.
- [ ] Vérifier les termes et la liste des sous-traitants applicables au compte
  réel, et mettre en place le suivi des évolutions majeures du SDK, du DPA et
  des sous-traitants.
- [ ] Préparer les mentions et déclarations Data Safety effectives, les accès
  administrateurs, les demandes de suppression et le traitement des incidents.
- [ ] Tester restauration Android, expiration, réseau et conservation de
  l'accès local ; ne pas activer de partage de droits Android/Web.

Le détail de ce qui a été implémenté et des contrôles techniques déjà exécutés
figure dans le [rapport C-03](./c03-revenuecat-implementation.md). Les cases
restantes ne signifient pas que l'approbation de gouvernance est en attente.

## 10. Sources et limites

Sources officielles consultées le 13 décembre 2026 :

- [DPA actuel, novembre 2026](https://www.revenuecat.com/dpa) ;
  [liste des sous-traitants](https://www.revenuecat.com/subprocessors) ;
  [politique de confidentialité](https://www.revenuecat.com/privacy-policy) ;
  [présentation du DPA](https://www.revenuecat.com/docs/welcome/set-up-revenuecat/data-and-compliance).
- [Data Safety Android](https://www.revenuecat.com/docs/platform-resources/google-platform-resources/google-plays-data-safety) ;
  [identifiants anonymes](https://www.revenuecat.com/docs/customers/identifying-customers) ;
  [attributs clients](https://www.revenuecat.com/docs/customers/customer-attributes) ;
  [profil client](https://www.revenuecat.com/docs/dashboard-and-metrics/customer-profile) ;
  [API de suppression](https://www.revenuecat.com/docs/api-v1/customers).
- Famili-IA : [rapport de blocage](./c03-revenuecat-decision-blockage.md),
  [comparaison d'architecture](./monetisation-architecture-comparison.md) et
  [plan actif](../../DEVELOPPEMENT_PLAN.md).

La documentation est évolutive, parfois générale et non spécifique à la future
configuration Famili-IA. Aucun compte, contrat particulier, réponse fournisseur,
trajectoire réseau ou test réel n'a été consulté pour ce dossier.
