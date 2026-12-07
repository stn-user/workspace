# Dossier de saisine — conseil juridique / DPO (brouillon)

**Statut :** préparation interne, non transmise. Ce document n'est ni une AIPD
achevée, ni un avis juridique, ni une autorisation de traiter des données réelles.
Il ne contient aucune photo, donnée familiale ou donnée personnelle.

Le propriétaire indique assumer en interne les fonctions de responsable du projet,
sécurité, protection des données et conformité. Ces fonctions sont cumulées par
une seule personne : les revues internes ne sont donc pas indépendantes. Le
propriétaire a autorisé la préparation d'une recette locale sur les 27 JPG
retrouvés si les preuves historiques manquent ; cette autorisation ne prouve pas
les autorisations des personnes représentées et aucune nouvelle analyse n'est
documentée ici.

## Objet de la revue

Obtenir une analyse France/UE du projet envisagé de recherche et de rapprochement
facial local dans Famili-IA, avant toute intégration au parcours produit ou tout
traitement de photos identifiables. La revue doit porter sur le traitement réellement
proposé, et non déduire sa licéité de son caractère familial ou local.

## État actuel vérifié et cible distincte

| Sujet | État actuel constaté | Cible proposée, non implémentée |
|---|---|---|
| Pipeline facial | Le client/worker ONNX et le rapprochement restent isolés des parcours de l'application. Les tests emploient des fixtures synthétiques. Aucun coffre, enrôlement facial ou consentement facial par personne n'est présent. | Analyse locale déclenchée et annulable par l'utilisateur, après consentements distincts et validations préalables. |
| Photos | Le Photo Picker Android actuel limite chaque appel à cinq images. OneDrive et Dropbox ne fournissent actuellement que des métadonnées photo au parcours d'indexation. Google Drive Web et Android utilisent des portées OAuth différentes ; Drive Android demande `drive.readonly`. Aucun de ces parcours n'est actuellement relié au worker facial. | Photos explicitement sélectionnées ou lues depuis une source autorisée, avec opt-in facial distinct par tâche/source ; plafond de 500 Mo par tâche, sans plafond produit fixe du nombre de photos. Toute évolution des scopes reste à décider et valider. |
| Traitement | Aucun octet photo, visage, vecteur ou résultat facial n'est routé vers un service d'IA. Aucun gabarit facial n'est enregistré par l'application. | Octets traités sur l'appareil ; embeddings des visages analysés éphémères ; seules les références de profil pourraient avoir un gabarit persistant dans un coffre local chiffré. Le stockage éventuel des photos de référence et sa durée restent à décider. |
| Résultat | Les associations photo-personne existantes sont manuelles ; elles ne résultent pas d'une reconnaissance faciale. | Décision produit FACE-015 : après qualification E.4, association automatique des profils autorisés, sans confirmation photo par photo ; non-rapprochement et ambiguïté restent sans attribution. Consultation, correction et suppression a posteriori. Pas d'estimation d'âge à partir du visage. |
| Cycle de vie | Aucun consentement biométrique, coffre, rétention ou purge biométrique n'est implémenté. | Retrait du consentement, remplacement/suppression d'une référence et purge des dérivés à définir et tester, sans supprimer les originaux. |

La vérification `aapt dump permissions` de l'APK Debug consignée dans le
[dossier E.6](../README.md) relève `INTERNET`, `ACCESS_NETWORK_STATE` et une
permission interne de récepteur, sans permission générale photos/caméra. Cela
décrit cet APK seulement ; les portées OAuth ci-dessus décrivent les connecteurs
existants, pas une autorisation de traitement biométrique ni les accès d'un futur
parcours photo.

## Personnes et catégories de données à examiner

Personnes potentiellement concernées : utilisateur, membres du foyer inscrits,
mineurs, visiteurs et autres tiers reconnaissables présents dans les photos, y
compris les personnes qui ne seraient pas inscrites.

Catégories prévues ou possibles, sous réserve de finalité et nécessité à confirmer :

- photos source et, si retenues, photos de référence ;
- détections, recadrages et embeddings temporaires issus des photos analysées ;
- embeddings de référence envisagés pour le coffre ;
- identifiant/profil associé à une référence, propositions de rapprochement et
  associations photo-personne confirmées ;
- métadonnées de date de prise de vue et, seulement si nécessaire à une fonction
  distincte, date de naissance ;
- métadonnées d'accès à la source et éléments minimaux permettant de prouver les
  autorisations, dont la portée et la durée restent à décider.

Ne pas joindre de photo, d'extrait de profil, d'embedding, de jeton OAuth ni de
document familial à une demande de revue ou à un test de conformité.

## Flux cible à valider

1. L'utilisateur choisit une tâche et une source ; l'information et l'opt-in de
   tâche/source sont distincts de l'autorisation de chaque personne inscrite.
2. Après vérification des droits d'accès, les octets nécessaires sont lus sur
   l'appareil ; aucune source ni portée fournisseur n'est élargie implicitement.
3. Le calcul facial et la comparaison aux seules références autorisées ont lieu
   localement. Les vecteurs des photos analysées restent temporaires.
4. Les résultats ambigus ou sans correspondance restent inconnus. Après
   qualification E.4, une association peut être enregistrée automatiquement pour
   un profil autorisé ; l'utilisateur peut la consulter, la corriger ou la
   supprimer ensuite. Cette orientation produit ne vaut pas validation juridique.
5. Retrait, changement de référence ou fin de tâche déclenchent un nettoyage à
   définir et vérifier. Les originaux de l'utilisateur ne sont jamais supprimés
   par la purge applicative.

Ce schéma est une cible à faire examiner ; il ne décrit pas une fonction livrée.
La fermeture de l'application arrête la tâche dans le périmètre actuellement
envisagé. La poursuite après changement de vue ou fermeture du sélecteur est une
décision produit confirmée pour la cible, mais sa mise en œuvre, l'information
utilisateur et les risques associés restent à valider.

## Décisions et avis demandés

Demander une réponse écrite, avec les hypothèses examinées et les réserves :

1. **Qualification et finalité :** quelle qualification juridique correspond au
   rapprochement envisagé et à la création de gabarits ? La finalité proposée est-
   elle suffisamment précise et proportionnée pour une application commerciale
   grand public en France/UE ?
2. **Bases et rôles :** quelles bases et conditions doivent être établies au regard
   des règles applicables aux données biométriques ? Qui est responsable de
   traitement, sous-traitant ou éventuellement conjointement responsable selon le
   déploiement, les comptes et les fournisseurs ?
3. **AIPD et gouvernance :** une AIPD est-elle requise pour le traitement final ?
   Quel responsable doit la conduire, qui doit la relire et quelles étapes doivent
   précéder tout pilote ? Quels risques résiduels ou consultations supplémentaires
   doivent être traités ?
4. **Consentement et personnes :** quelles conditions s'appliquent à l'autorisation
   distincte par personne, à son retrait et à sa preuve ? Pour les mineurs, que
   faut-il établir pour le représentant légal et l'enfant selon son âge ? Comment
   articuler cela avec l'accord utilisateur demandé avant chaque indexation faciale ?
   Comment traiter les visiteurs, tiers et personnes non inscrites dont le visage
   peut être analysé temporairement ?
5. **Information et droits :** quelles informations, mécanismes d'accès,
   rectification, opposition/retrait et effacement sont requis ? Comment informer
   les personnes qui ne sont pas utilisatrices de l'application ?
6. **Sources cloud :** quelles obligations et informations s'appliquent à la lecture
   ponctuelle des photos depuis Google Drive, OneDrive ou Dropbox, au regard des
   portées actuelles et d'éventuelles portées futures ? Le parcours Google Android
   utilisant `drive.readonly` doit-il être remplacé ou autrement limité avant tout
   usage photo ?
7. **Conservation et sécurité :** examiner le registre préparatoire du
   [cycle de vie facial](./face-data-lifecycle.md). Quelles durées et preuves de purge sont
   appropriées pour les photos de référence, gabarits, associations, caches,
   journaux et sauvegardes ? Quelles attentes s'appliquent au coffre, à la gestion
   des clés, à la perte d'appareil et au retrait d'autorisation ?
8. **Textes applicables :** examiner l'applicabilité des règles France/UE pertinentes,
   notamment la protection des données et, si applicable, le règlement européen sur
   l'intelligence artificielle. Ne pas présumer qu'un traitement local ou familial
   constitue une exemption.

Le conseil peut demander des précisions sur le modèle de distribution, les rôles
contractuels, les sources disponibles et les plateformes avant de conclure.

## Conditions de non-passage

- Pas de photos réelles, de données de mineurs, d'enrôlement ni d'intégration
  applicative avant revue juridique et décisions de sécurité documentées.
- Pas de permission nouvelle, de coffre, de synchronisation ou de purge modifiée
  dans le cadre de ce dossier préparatoire.
- Les tests synthétiques et les mesures de banc ne valent ni qualification
  biométrique ni validation légale.
- L'avis du conseil ne remplace pas E.4 (qualité/erreurs) ni E.5 (parcours intégré,
  permissions et ressources).

## Pièces de référence

- [Préparation AIPD E.6](./aipd-preparation.md)
- [Cycle de vie facial — brouillon préparatoire](./face-data-lifecycle.md)
- [Architecture faciale cible](../../../architecture/reconnaissance-faciale-cible.md)
- [Plan de développement, sections E.3 à E.6](../../../../DEVELOPPEMENT_PLAN.md)
- [Dossier de conformité E.6](../README.md)
