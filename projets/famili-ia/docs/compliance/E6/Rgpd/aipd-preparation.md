# Préparation AIPD E.6

## Finalité

Retrouver et organiser les photos familiales, avec une éventuelle comparaison
entre les visages présents dans les photos et les profils inscrits. FACE-015 reste
une orientation produit future, non activée. Selon la décision FACE-029 du
7 décembre 2026, les travaux de qualification ne produisent que des candidats et
des mesures agrégées : aucun nom ni association `face-match` n'est persisté.
Tout comportement nominatif ultérieur exige une décision distincte. Cette
description rapporte des choix produit ; elle ne constitue ni une AIPD achevée,
ni une qualification juridique, ni une capacité produit livrée.

Le propriétaire indique assumer en interne les fonctions de projet, sécurité,
protection des données et conformité. Les revues réalisées par cette même personne
sont des auto-revues internes, non indépendantes ; cette note ne conclut pas à la
validité juridique de la désignation d'un DPO ni à l'absence de besoin d'un avis
spécialisé.

## Orientations produit confirmées — 3 décembre 2026

Ces choix cadrent la trajectoire ; ils ne constituent ni une AIPD achevée, ni un
avis juridique, ni une preuve que les protections sont déjà implémentées.

- Les sources peuvent être utilisées si leur API et leurs autorisations le
  permettent ; aucun plafond fixe du nombre de photos par tâche. Le volume total
  des photos source est limité à 500 Mo par tâche.
- Google Drive reste en sélection explicite des fichiers, sans parcours automatique
  de tout le compte ni élargissement implicite des permissions. La lecture des
  octets photo et les méthodes/scopes nécessaires restent à valider.
- La tâche peut continuer après fermeture du sélecteur ou changement de vue, tant
  que l'application reste ouverte. La poursuite après fermeture de l'application
  n'est pas retenue dans ce lot.
- Seuls les embeddings de références de profils peuvent persister, dans un coffre
  local chiffré. Les embeddings des photos analysées restent éphémères ; aucun
  embedding biométrique n'est exporté ou synchronisé, et aucune photo, aucun
  embedding ni résultat facial n'est envoyé à un service d'IA.
- L'opt-in de l'utilisateur pour une tâche/source ne remplace pas l'autorisation
  faciale distincte de chaque personne inscrite. L'absence de restriction d'âge
  produit est conditionnée à l'établissement du consentement approprié ; la
  procédure applicable aux mineurs et la revue juridique restent préalables aux
  données réelles.

### Complément produit — 4 décembre 2026

L'utilisateur doit donner un accord explicite avant chaque indexation faciale.
Cet accord de lancement ne remplace pas l'autorisation faciale distincte de chaque
personne inscrite ; le moment où cette autorisation individuelle doit être
recueillie ou renouvelée reste à valider. La règle n'établit pas à elle seule un
fondement juridique. Le traitement temporaire des visages non inscrits, visiteurs
ou tiers reste une question ouverte pour le conseil.

**État applicatif vérifié :** aucun accord préalable par indexation ni consentement
facial par personne n'est implémenté. La sélection d'une source ou d'un fichier et
le consentement photo GPS existant ne valent pas consentement biométrique. Le plafond
de 500 Mo, le coffre et la tâche Drive en arrière-plan restent des cibles, pas des
capacités livrées.

## Données

- Photo
- Visage détecté
- Photo(s) de référence associée(s) à un profil familial
- Embedding(s) facial(aux) de référence, cible de conservation dans un coffre local chiffré
- Embeddings temporaires des visages des photos analysées
- Nom/profil facultatif ; associations `face-match` visées, distinctes des annotations manuelles
- Selon la recherche d'âge demandée : date de naissance du profil et date de prise de vue, si disponibles et nécessaires
- Octets originaux d'une photo cloud lus sur l'appareil pendant l'analyse, si l'utilisateur a activé cette source

## Personnes concernées

Utilisateur principal, proches inscrits avec photo(s) de référence, ainsi que toute
personne reconnaissable présente dans les photos analysées, même si elle n'a pas de
profil. Un visage non rapproché doit rester « inconnu » ; il peut néanmoins être
détecté et comparé temporairement pour déterminer l'absence de correspondance.
L'orientation produit n'exclut pas les mineurs par principe si le consentement
approprié est établi. La représentation légale, la prise en compte de l'enfant,
l'information, le retrait et l'intérêt du mineur doivent toutefois être cadrés et
validés avec un conseil compétent ; aucune donnée réelle de mineur ne sera traitée
avant cette revue. Les visiteurs et tiers non autorisés ne sont pas inscrits et
restent inconnus ; leur présence dans les photos doit être couverte par la revue
E.6.

## Stockage

Calcul facial sur l'appareil ; aucun envoi de photo, visage, embedding ou résultat
à un service d'IA ou stockage cloud ; aucune synchronisation biométrique.

Google Drive, OneDrive et Dropbox sont envisagés comme sources en lecture si leurs
API et autorisations le permettent. Drive reste limité aux fichiers explicitement
choisis ; aucun accès à tout le compte ni élargissement de portée n'est présumé.
Après l'opt-in de tâche/source et les consentements individuels requis, les octets
seraient transférés vers l'appareil puis analysés localement. La tâche peut continuer
après fermeture du sélecteur ou changement de vue, mais pas après fermeture de
l'application dans ce lot. Le volume total est plafonné à 500 Mo par tâche, sans
plafond fixe du nombre de photos. Cela ne signifie ni traitement par le cloud ni
stockage/synchronisation du coffre chez le fournisseur. Les portées et la portée du
scan doivent rester visibles et être revues.

Les photos de référence restent dans les profils locaux selon une durée à décider.
Les embeddings persistants de référence doivent être isolés dans un coffre local
chiffré, non implémenté. Le chiffrement, les clés, l'accès, l'export, les sauvegardes
et la séparation par plateforme restent à définir. Les embeddings des photos
analysées sont temporaires. Après qualification E.4, la cible produit prévoit des
associations `face-match` automatiques, séparées des annotations manuelles.
Conformément à FACE-025, leur persistance et leur effet sur les annotations,
l'index et la recherche restent à décider ; aucune association faciale n'est
actuellement enregistrée dans le parcours produit.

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
Le registre préparatoire des étapes, décisions et preuves est dans
[`face-data-lifecycle.md`](./face-data-lifecycle.md) ; il n'arrête pas le chiffrement
ou la purge et ne constitue pas une preuve d'implémentation.

## Consentement

Une photo inscrite au profil ne vaut pas consentement au rapprochement facial.
L'orientation produit exige deux niveaux distincts : l'opt-in informé de la tâche
et de sa source avant chaque indexation faciale par l'utilisateur, et une
autorisation faciale par personne inscrite, informée, documentée, retirable et liée
à une portée précise. Le mécanisme et le fondement juridique restent à examiner
avec un conseil compétent.
Le consentement à l'indexation documentaire, la sélection dans un Picker et le
consentement GPS photo ne sont pas des autorisations biométriques.

## Mineurs

La cible fonctionnelle n'exclut pas les profils mineurs dès lors que le consentement
approprié peut être établi. L'inscription d'une photo par l'utilisateur principal
ne suffit pas à autoriser le traitement biométrique d'un mineur. Représentation
légale, prise en compte de l'enfant selon son âge, information, retrait et intérêt
du mineur sont à examiner et valider avec un conseil compétent. Pas de données
réelles de mineurs avant cette revue.

## Analyse des risques

- Attribution erronée d'une photo familiale à un profil, particulièrement grave pour les mineurs.
- Faux rejet ou absence de résultat malgré une personne inscrite ; faux rapprochement avec un profil.
- Traitement transitoire de visiteurs ou de personnes non inscrites lors d'un scan complet.
- Accès non autorisé aux photos de référence ou aux embeddings persistants en cas de perte, partage ou compromission de l'appareil.
- Lecture d'un volume imprévu de photos depuis un compte OneDrive/Dropbox autorisé ; confusion entre l'opt-in du connecteur et l'opt-in biométrique.
- Changement d'âge, de pose, d'éclairage, d'accessoire ou de qualité d'image ; dates de prise de vue inexactes pour une recherche d'âge.
- Rétention involontaire de dérivés dans exports, caches, journaux, sauvegardes ou après suppression d'un profil.

## État des preuves et réserves — 7 décembre 2026

| Point | Niveau de preuve | Réserve |
|---|---|---|
| Corpus historique E.4 | Partiellement établi | Les 27 JPG actuels et les 27 copies de revue ont des correspondances SHA-256 exactes. Aucun manifeste contemporain des exécutions historiques n'a été retrouvé. Les 2 MOV étaient volontairement hors périmètre. |
| Revue indépendante | Établi pour le paquet retrouvé | La feuille de revue et sa synthèse sont présentes. Les annotations initiales et la ground truth finale adjudicée ne sont pas retrouvées. |
| Autorisations du corpus | Non retrouvées dans les pièces examinées | Le plan indique que le corpus était autorisé, mais aucune pièce justificative n'a été retrouvée. |
| Résultats E.4 historiques | Rapportés | Les documents publient des métriques exploratoires ; scripts et exports bruts permettant de les reproduire ne sont pas retrouvés. Cela ne qualifie pas le moteur. |
| Résultats E.5 | Rapportés dans le protocole; E.5 reste ouverte | La campagne initiale demeure conservée aux seuils d'origine. Cinq passages de reprise sur Tab A8 et cinq sous Windows Chrome 158.0.8127.108, sur QA synthétique, respectent les budgets applicables aux mesures réalisées. Les tentatives réseau Windows interceptées, l'absence de capture paquet/système et la coactivité OCR/Qwen restent à examiner. |
| Coffre et purge | Prototype Android présent, non validé pour le produit | Le fournisseur AES-256-GCM/Android Keystore et son adaptateur Capacitor existent mais ne sont pas raccordés au parcours, vérifiés sur appareil ou revus. Les identifiants profil/référence restent en métadonnées en clair ; rotation/révocation et câblage de purge restent ouverts. |

Cette synthèse ne constitue ni une AIPD achevée, ni un avis juridique, ni une
autorisation d'utiliser des photos réelles. Elle distingue les documents retrouvés
des éléments rapportés ou non retrouvés.

## Mesures de réduction des risques

- Traitement et comparaison locaux ; aucune transmission aux services d'IA et aucun stockage/synchronisation cloud des gabarits.
- Opt-in facial séparé avant chaque session source, portée, volume, progression et arrêt visibles ; pas d'analyse silencieuse.
- Limiter les associations automatiques, après qualification E.4, aux profils inscrits autorisés ; « inconnu » en cas de non-match ou d'ambiguïté ; consultation, correction et suppression a posteriori, sans confirmation photo par photo (FACE-015).
- Coffre local chiffré séparé du stockage normal, après conception des clés, accès et tests de purge ; exclure les embeddings des exports/synchronisations ordinaires.
- Embeddings des photos analysées temporaires ; les associations `face-match` restent séparées des annotations manuelles et leur persistance demeure à décider (FACE-025).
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
