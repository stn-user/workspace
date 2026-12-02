# Préparation AIPD E.6

## Finalité

Retrouver et organiser les photos familiales, avec des propositions de rapprochement
entre les visages présents dans les photos et les personnes ayant un profil inscrit.
L'identification n'est pas automatique : les propositions sont à confirmer par
l'utilisateur.

## Données

- Photo
- Visage détecté
- Photo(s) de référence associée(s) à un profil familial
- Embedding(s) facial(aux) de référence, cible de conservation dans un coffre local chiffré
- Embeddings temporaires des visages des photos analysées
- Nom/profil facultatif ; associations photo-personne confirmées
- Selon la recherche d'âge demandée : date de naissance du profil et date de prise de vue, si disponibles et nécessaires
- Octets originaux d'une photo cloud lus sur l'appareil pendant l'analyse, si l'utilisateur a activé cette source

## Personnes concernées

Utilisateur principal, proches inscrits avec photo(s) de référence, ainsi que toute
personne reconnaissable présente dans les photos analysées, même si elle n'a pas de
profil. Un visage non rapproché doit rester « inconnu » ; il peut néanmoins être
détecté et comparé temporairement pour déterminer l'absence de correspondance.
L'inclusion de mineurs, visiteurs et autres tiers nécessite un cadrage spécifique ;
aucune donnée réelle ne sera traitée avant la revue E.6.

## Stockage

Calcul facial sur l'appareil ; aucun envoi de photo, visage, embedding ou résultat
à un service d'IA ou stockage cloud ; aucune synchronisation biométrique.

OneDrive et Dropbox sont envisagés comme sources en lecture : les octets des photos
seraient transférés depuis la source vers l'appareil après un opt-in facial distinct
par session, puis analysés localement. Cela ne signifie ni traitement par le cloud ni
stockage/synchronisation du coffre chez le fournisseur. Les portées et la portée du
scan doivent rester visibles et être revues.

Les photos de référence restent dans les profils locaux selon une durée à décider.
Les embeddings persistants de référence doivent être isolés dans un coffre local
chiffré, non implémenté. Le chiffrement, les clés, l'accès, l'export, les sauvegardes
et la séparation par plateforme restent à définir. Les embeddings des photos
analysées sont temporaires ; seules les associations confirmées par l'utilisateur
peuvent rejoindre les annotations photo existantes.

## Conservation

À définir avant les données réelles : durée des photos de référence et de leurs
embeddings, effet du retrait d'autorisation ou du remplacement d'une photo, et
purge de fin de cycle. Le test doit prévoir une vérification de suppression des
copies, gabarits, résultats temporaires et journaux sans supprimer les originaux.
Une suppression logique ne permet pas, à elle seule, de promettre un effacement
physique sécurisé sur SSD ou dans les sauvegardes.

## Suppression

À définir et tester : retrait d'un profil ou d'une photo de référence, retrait
d'autorisation, suppression du gabarit associé, retrait d'une association
photo-personne et purge de fin de cycle. Les embeddings des photos non confirmées
sont supprimés à la fin de l'opération. Préserver les originaux locaux et cloud ;
ne jamais les supprimer depuis le connecteur dans le cadre de la purge applicative.

## Consentement

Une photo inscrite au profil ne vaut pas consentement au rapprochement facial.
Une autorisation distincte, informée, documentée, retirable et liée à une portée
précise est requise par personne ; le mécanisme et le fondement juridique restent
à examiner. L'opt-in de session pour analyser une source ne remplace pas
l'autorisation des personnes représentées.

## Mineurs

La cible fonctionnelle demandée inclut des profils de tout âge, mais l'inscription
d'une photo par l'utilisateur principal ne suffit pas à autoriser le traitement
biométrique d'un mineur. Représentation légale, prise en compte de l'enfant selon
son âge, information, retrait et intérêt du mineur sont à examiner avec un conseil
compétent. Pas de données réelles de mineurs avant cette revue.

## Analyse des risques

- Attribution erronée d'une photo familiale à un profil, particulièrement grave pour les mineurs.
- Faux rejet ou absence de résultat malgré une personne inscrite ; faux rapprochement avec un profil.
- Traitement transitoire de visiteurs ou de personnes non inscrites lors d'un scan complet.
- Accès non autorisé aux photos de référence ou aux embeddings persistants en cas de perte, partage ou compromission de l'appareil.
- Lecture d'un volume imprévu de photos depuis un compte OneDrive/Dropbox autorisé ; confusion entre l'opt-in du connecteur et l'opt-in biométrique.
- Changement d'âge, de pose, d'éclairage, d'accessoire ou de qualité d'image ; dates de prise de vue inexactes pour une recherche d'âge.
- Rétention involontaire de dérivés dans exports, caches, journaux, sauvegardes ou après suppression d'un profil.

## Mesures de réduction des risques

- Traitement et comparaison locaux ; aucune transmission aux services d'IA et aucun stockage/synchronisation cloud des gabarits.
- Opt-in facial séparé avant chaque session source, portée, volume, progression et arrêt visibles ; pas d'analyse silencieuse.
- Limiter les propositions aux profils inscrits ; « inconnu » en cas de non-match ou d'ambiguïté ; confirmation manuelle obligatoire.
- Coffre local chiffré séparé du stockage normal, après conception des clés, accès et tests de purge ; exclure les embeddings des exports/synchronisations ordinaires.
- Embeddings des photos analysées temporaires ; ne garder que les gabarits de profil et associations explicitement confirmées selon les durées à définir.
- Exclure les personnes non autorisées et ne pas traiter de données réelles de mineurs avant revue juridique ; vérifier que la politique couvre aussi les tiers dans les photos.
- Commencer par des fixtures synthétiques ; valider les limites de volume et les procédures de suppression avant l'ouverture de données réelles.

## Questions à soumettre au conseil juridique

- Quel fondement et quelles garanties autorisent cette finalité de rapprochement biométrique dans le produit envisagé ?
- Quelles conditions s'appliquent aux autorisations individuelles, aux mineurs, aux personnes non inscrites et aux visiteurs ?
- Une AIPD est-elle requise pour le traitement effectivement conçu, et qui porte les rôles et responsabilités ?
- Quelle information, durée de conservation, procédure de retrait et preuve de suppression sont nécessaires ?
- Quelles obligations s'appliquent à l'accès ponctuel aux photos stockées chez les fournisseurs cloud et à leur traitement local ?
- Quelles mesures de sécurité et d'exercice des droits sont requises pour les photos de référence et embeddings persistants ?

## Décision finale

À compléter
