# C-03 — Questions RevenueCat et grille de décision

**Statut :** questions préparées, non envoyées ; aucune réponse fournisseur
n'est consignée. L'approbation produit du lancement est depuis enregistrée dans
le [registre de gouvernance C-03](./c03-revenuecat-governance-decision.md) ;
ces questions ne constituent plus un préalable à l'intégration déjà autorisée.
Elles restent utiles pour le suivi des risques. Ce document complète le
[dossier de revue](./c03-revenuecat-revue-confidentialite.md) sans remplacer une
éventuelle revue juridique ciblée.

## 1. Message prêt à envoyer

**Destinataire :** support RevenueCat, avec intervention de l'équipe
confidentialité si nécessaire.  
**Objet :** Android/Google Play subscriptions — data flows, subprocessors,
retention and deletion

> Bonjour,
>
> Nous évaluons RevenueCat pour gérer uniquement des abonnements Google Play
> dans une application Capacitor/Android. Nous envisageons le SDK Capacitor
> 15.2.0, sous réserve de validation de la version effectivement retenue.
> L'application ne disposerait pas de compte utilisateur : elle utiliserait un
> identifiant RevenueCat généré automatiquement. Nous ne prévoyons ni attribut
> client personnalisé, ni intégration d'attribution ou de publicité, ni partage
> de droits entre plateformes.
>
> Nous ne souhaitons transmettre aucun contenu de l'application : documents,
> photos, vidéos, profils, annotations, conversations ou données biométriques.
> Nous n'avons aucun exemple de donnée réelle à communiquer dans cette demande.
>
> Merci de répondre aux questions numérotées pour cette configuration précise,
> en distinguant ce qui est **obligatoire**, **facultatif et désactivable** ou
> **inconnu/non garanti**. Lorsque pertinent, merci d'indiquer les paramètres
> exacts, leur valeur par défaut, les versions concernées, les exceptions et un
> lien vers la documentation ou les termes applicables.
>
> ### A. OpenAI, Anthropic et Cursor
>
> **A1.** Votre liste de sous-traitants cite OpenAI, Anthropic et Anysphere
> (Cursor), notamment pour l'assistance et les opérations internes. Pour les
> abonnements Android décrits ci-dessus, quelles opérations peuvent leur
> transmettre ou rendre accessibles des données, **même sans activation de
> fonctionnalité IA produit** : support, diagnostic, analyse de logs,
> investigation d'incident ou autres ?
>
> **A2.** Pour chacun des trois fournisseurs et chaque opération applicable,
> quelles catégories de données ou de métadonnées peuvent être transmises ou
> consultées (identifiant RevenueCat ou alias, jeton ou identifiant d'achat,
> historique et état d'abonnement, IP/pays, données d'appareil, logs, contenu
> d'une demande de support) ? Indiquez les finalités, la fréquence ou les
> déclencheurs, les destinataires, lieux et durées de conservation.
>
> **A3.** Peut-on exclure entièrement ces trois fournisseurs du traitement des
> données de notre projet, y compris pour le support et les opérations internes ?
> Si oui, par quels réglages ou engagements vérifiables et avec quelles
> conséquences ? Si non, quels flux restent obligatoires et pourquoi ?
>
> **A4.** Pour ces flux, quelles garanties contractuelles et techniques
> s'appliquent à l'utilisation pour entraînement, ajustement ou amélioration
> des modèles, à la conservation, à l'effacement et aux accès humains ? Les
> garanties couvrent-elles aussi le support interne, et non seulement les
> fonctions IA activées par un client ?
>
> ### B. Données et flux de facturation
>
> **B1.** Pouvez-vous fournir la liste des champs transmis ou collectés par le
> SDK Android, RevenueCat et Google Play pour : initialisation, lecture des
> offres, achat, interrogation du droit, renouvellement et restauration ? Pour
> chaque champ : origine, destinataire, finalité, caractère obligatoire ou
> facultatif et possibilité de désactivation.
>
> **B2.** Sans appel d'API d'attribution et sans intégration publicitaire, un
> identifiant publicitaire Android ou autre identifiant stable de l'appareil
> est-il lu, transmis ou déduit par défaut, directement ou via une dépendance ?
> Si oui, lequel et comment l'empêcher ? Quelle information technique est
> collectée au sujet de l'appareil, du système et de l'application ?
>
> **B3.** À quels endroits l'adresse IP est-elle reçue, conservée ou journalisée,
> y compris chez les sous-traitants réseau et d'observabilité ? Le pays ou une
> localisation approximative est-il déduit et conservé ? Quelles données
> analytiques restent obligatoires même sans intégration externe ?
>
> **B4.** Confirmez-vous que cette configuration ne nécessite pas l'envoi de
> contenu utilisateur ni d'attribut client ? Quels contrôles recommandez-vous
> pour vérifier les requêtes, journaux et dépendances de la version retenue ?
> Merci de préciser ce qui ne peut pas être vérifié uniquement côté application.
>
> ### C. Régions et transferts
>
> **C1.** Pour les flux ci-dessus, dans quels pays et régions se trouvent les
> traitements et stockages effectifs : production, entrepôts, journaux,
> sauvegardes, sécurité et support, y compris accès distants de votre personnel
> et des sous-traitants ? Merci de distinguer ces lieux de la localisation
> juridique des entités.
>
> **C2.** Une option de résidence ou de traitement dans l'EEE est-elle
> disponible pour ces flux, y compris sauvegardes et support ? Quelles
> exceptions, conditions et limites subsistent ? Sinon, quels transferts hors
> EEE sont nécessaires ?
>
> **C3.** Quels mécanismes et documents à jour encadrent ces transferts,
> notamment clauses contractuelles applicables et mesures supplémentaires ?
> Pouvez-vous fournir les informations nécessaires à leur évaluation, ainsi
> que la liste et la procédure de notification des sous-traitants applicables ?
>
> ### D. Conservation
>
> **D1.** Pendant le contrat, quelles sont les durées de conservation, ou les
> critères et plafonds applicables, pour chaque catégorie : identifiants et
> alias, jetons et historique d'achat, états d'abonnement, IP/pays, journaux,
> données d'analyse, tickets de support et sauvegardes ? Quand commence chaque
> délai, notamment après expiration de l'abonnement ou inactivité ?
>
> **D2.** Quelles durées et exceptions s'appliquent chez chacun des
> sous-traitants intervenant effectivement ? Quelles données sont conservées
> pour des obligations légales, de sécurité ou de facturation et sur quelle
> base documentaire ?
>
> **D3.** Confirmez-vous les délais prévus après résiliation du contrat dans le
> DPA applicable, notamment les étapes distinctes d'export, d'effacement de
> production et de rotation des sauvegardes ? Quelles garanties ou exceptions
> s'appliquent aux copies des sous-traitants et à la confirmation écrite ?
>
> ### E. Suppression individuelle
>
> **E1.** Quelle procédure recommandée permet de recevoir et d'exécuter une
> demande d'effacement d'un utilisateur sans compte Famili-IA ? Comment
> identifier le bon dossier et vérifier la demande de manière proportionnée
> si l'identifiant anonyme a été perdu après réinstallation ?
>
> **E2.** Une suppression via le tableau de bord ou l'API supprime-t-elle
> aussi les alias, jetons, historique d'achat, données analytiques, logs,
> copies chez les sous-traitants et sauvegardes ? Pour chaque catégorie,
> précisez le délai, les exceptions et ce qui reste sous le contrôle de Google.
>
> **E3.** Quelle preuve de suppression peut être fournie et que prouve
> exactement une réponse `404` après une demande API acceptée ? Comment
> vérifier la fin effective de la suppression asynchrone et des éventuelles
> copies restantes ? La suppression du dossier annule-t-elle ou non
> l'abonnement Google Play ?
>
> ### F. Restauration après suppression
>
> **F1.** Si un utilisateur a demandé la suppression de son dossier RevenueCat
> alors que son abonnement Google Play reste actif, que se passe-t-il lors
> d'une réinstallation puis d'une restauration explicite avec le même compte
> Play ? Quels identifiants, alias, jetons, historiques et droits sont recréés
> ou reliés, et quelles données précédemment supprimées peuvent réapparaître ?
>
> **F2.** La collecte ou la recréation de ces données peut-elle aussi se
> produire sans action explicite de restauration, par synchronisation du SDK ou
> notification serveur ? Quels réglages permettent de contrôler chaque
> déclencheur et quelles conséquences pour le droit et l'expérience client ?
>
> **F3.** Quelles limites et étapes de vérification recommandez-vous pour tester
> ces cas avec des données et comptes de test uniquement, sans mettre en danger
> un achat réel ni les données locales de l'utilisateur ?
>
> Merci de signaler explicitement toute question à laquelle vous ne pouvez pas
> répondre ou tout engagement qui dépend d'un accord particulier.

Ne pas joindre de jetons, clés, captures contenant des données personnelles,
documents, photos ou identifiants réels. L'envoi du message et toute création
de compte nécessitent une action ou autorisation distincte ; ils n'ont pas eu
lieu.

## 2. Grille de décision finale

**Lecture :** les recommandations ci-dessous sont conditionnelles, pas des
constats sur les pratiques effectives de RevenueCat. Une réponse manquante,
ambiguë ou non vérifiable reste **inconnue** et ne vaut pas une garantie. Les
questions A–F identifient les preuves attendues ci-dessus.

| Risque | Impact potentiel | Mesures compensatoires et preuves attendues | Recommandation |
|---|---|---|---|
| Transmission de données à OpenAI, Anthropic ou Cursor, y compris via support interne (A1–A4) | Exposition de données de transaction à des prestataires IA non souhaités ; perte de maîtrise du périmètre. | Identifier séparément chaque flux, contenu, déclencheur et destinataire ; obtenir une exclusion vérifiable si exigée par le responsable produit, ou des garanties écrites jugées suffisantes ; aucun contenu Famili-IA dans le support. | **En attente.** Si un flux obligatoire n'est pas compatible avec la décision de confidentialité, ne pas intégrer ; sinon accepter seulement les flux explicitement arbitrés. |
| Collecte excessive, identifiant publicitaire ou fuite de contenu (B1–B4) | Collecte non souhaitée, atteinte à la confiance et exposition de données familiales. | Inventaire par champ et destinataire ; aucun attribut, identifiant familial ou publicitaire ; fonctions publicitaires et attribution désactivées ; après approbation préalable, inspection des flux, logs et manifeste sur données fictives. | **Bloquant si contenu ou identifiant publicitaire transmis sans moyen fiable de l'éviter.** Sinon sous conditions et validation technique avant essai réel ou activation. |
| Localisation et transferts internationaux mal connus (C1–C3) | Transfert hors EEE ou accès distant non anticipé ; garanties et information insuffisantes. | Cartographier régions et destinataires, confirmer mécanismes et exceptions ; obtenir une validation adaptée des garanties et informer les personnes ; suivre les changements. | **En attente** de réponses et d'une décision explicite sur les transferts. Absence de garantie jugée suffisante : ne pas intégrer. |
| Conservation excessive ou indéterminée (D1–D3) | Données d'achat, IP ou logs conservés plus longtemps que prévu, y compris par des sous-traitants. | Obtenir durées, points de départ, exceptions et copies par catégorie ; faire approuver la durée ou le critère retenu ; définir le suivi de fin de contrat. | **En attente.** Si les durées ne sont pas documentées ou acceptables, maintenir le blocage. |
| Effacement individuel impossible ou incomplet (E1–E3) | Demande non honorée ou fausse promesse d'effacement, notamment après perte de l'ID anonyme. | Procédure proportionnée de recherche et vérification ; délais et preuves pour alias, données et copies ; distinguer ce qui reste chez Google ; confirmer les exceptions et les expliquer. | **En attente** d'une procédure réalisable et approuvée ; une suppression non vérifiable ou contraire aux engagements produit bloque l'intégration. |
| Recréation des données après suppression (F1–F3) | Réapparition inattendue de l'historique et confusion entre droit effacé et abonnement Play toujours actif. | Identifier les déclencheurs et données recréées ; documenter le choix de l'utilisateur ; tester restauration et synchronisation avec comptes fictifs après autorisation ; expliquer que supprimer le dossier n'annule pas Play. | **En attente.** Si la recréation ne peut être rendue explicite et maîtrisée, ne pas présenter la suppression comme définitive et ne pas activer sans nouvel arbitrage. |
| Droit Premium et données locales perturbés (E3, F1–F3) | Perte de droit après restauration, ou confusion avec l'accès aux données locales. | Tester achat, expiration, restauration et erreurs ; maintenir consultation, export et suppression ; ne jamais confondre suppression du dossier, résiliation Play et suppression locale. | **Condition d'activation** après approbation préalable ; échec d'un test bloque la diffusion. |
| Changements futurs des sous-traitants ou du DPA (A3, C3, D3) | Garanties initiales devenues obsolètes et nouveau transfert non évalué. | Désigner un responsable de veille ; surveiller DPA et liste, traiter les notifications et objections dans les délais ; revalider en cas de changement pertinent. | **Acceptable sous conditions** si cette veille et la procédure d'escalade sont définies. |

### Règle de décision

1. Renseigner les réponses écrites du fournisseur, leur date, version et
   référence pour chaque question ; noter les inconnues et les mesures
   compensatoires réellement disponibles. Conserver les réponses sans données
   personnelles ni secrets dans la documentation appropriée.
2. **Acceptable :** toutes les incertitudes bloquantes sont levées, les
   exigences de confidentialité et mesures sont approuvées, et le responsable
   produit autorise explicitement le démarrage.
3. **Acceptable sous conditions :** les risques résiduels et conditions
   vérifiables sont identifiés, avec responsable et échéance ; toute condition
   préalable à l'intégration est remplie **avant** l'autorisation de démarrer.
   Les vérifications nécessitant un SDK sont réalisées ensuite, avant essai
   réel ou activation, sans anticiper leur résultat.
4. **Non acceptable :** un traitement interdit ne peut être évité, une
   garantie indispensable reste insuffisante ou le responsable refuse le risque.
   Ne pas intégrer ; revenir à un arbitrage d'architecture.

### Décision enregistrée

Le responsable produit a approuvé RevenueCat pour le lancement et accepté les
risques résiduels documentés, dont le traitement transactionnel, la chaîne de
sous-traitance et les transferts potentiels hors EEE. L'autorisation est
consignée dans le [registre de gouvernance C-03](./c03-revenuecat-governance-decision.md).

Les questions ci-dessus n'ont pas été envoyées et aucune réponse fournisseur
n'est consignée. Cette décision n'est pas une validation juridique complète et
n'affirme pas que ces incertitudes ont été levées. Les réponses peuvent être
ajoutées ultérieurement pour le suivi des risques ; toute évolution majeure du
SDK, du DPA ou des sous-traitants reste soumise à réévaluation.

## 3. Références

- [Revue de confidentialité Famili-IA](./c03-revenuecat-revue-confidentialite.md)
- [DPA RevenueCat actuel](https://www.revenuecat.com/dpa)
- [Liste RevenueCat des sous-traitants](https://www.revenuecat.com/subprocessors)
- [Suppression d'un client — API RevenueCat](https://www.revenuecat.com/docs/api-v1/customers)
- [Restauration des achats RevenueCat](https://www.revenuecat.com/docs/getting-started/restoring-purchases)

Sources publiques consultées le 13 décembre 2026 ; à revalider avant décision.
