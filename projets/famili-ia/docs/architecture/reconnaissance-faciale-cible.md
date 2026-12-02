# Reconnaissance faciale — architecture cible proposée

## Statut et périmètre

Ce document décrit une cible d'architecture demandée pour une éventuelle fonction
familiale locale. **Il ne décrit pas une fonction déjà livrée et n'autorise pas à
lui seul son implémentation avec des données réelles ou sa mise en marché.**
L'application ne contient actuellement ni détecteur facial, ni calcul
d'embeddings, ni rapprochement facial. Les essais E.4/E.5 sont des bancs
exploratoires temporaires, pas le pipeline de l'application.

Contraintes produit données par l'utilisateur :

- calcul facial exclusivement sur l'appareil ; aucune photo, aucun visage, vecteur
 ou résultat d'identité envoyé à un service d'IA, stocké dans le cloud ou synchronisé ;
- OneDrive et Dropbox peuvent être des sources de photos : la lecture de leurs octets
 pour l'analyse serait une opération nouvelle, avec opt-in facial par session ; les
 octets seraient transférés au terminal puis traités localement, jamais téléversés ;
- analyse déclenchée et annulable par l'utilisateur, sans caméra active ni analyse
 faciale silencieuse en arrière-plan ;
- seuls les profils inscrits avec photo de référence peuvent recevoir une proposition
 nominative ; tout visage non rapproché ou ambigu reste « inconnu » et n'est pas
 associé automatiquement ;
- les photos de profil ne valent pas consentement au traitement biométrique ; les
 personnes concernées, les mineurs, les visiteurs et les visages inconnus restent
 soumis au cadrage E.6 avant tout essai réel ;
- photos familiales autorisées, pas d'images de lieux publics ni de vidéos ;
- sur Android, ne pas imposer de plafond applicatif de cinq photos par sélection ou
  par tâche. Accepter les sélections successives dans une même tâche si le sélecteur
  ou la plateforme limite un appel ; traiter la file progressivement avec un worker
  non bloquant et une mémoire bornée, sans élargir les permissions.

Ces contraintes sont reprises ici comme exigences de conception. « Usage familial
privé » ne constitue pas à lui seul une conclusion sur les licences, la protection
des données ou les rôles juridiques d'une application commerciale en France/UE.
Ces sujets restent à valider séparément, comme indiqué dans le [plan E.4–E.6](../../DEVELOPPEMENT_PLAN.md).

**Décision utilisateur du 2 décembre 2026 :** YuNet 2023mar + SFace 2021dec est
retenu comme candidat pour une implémentation ultérieure ; EdgeFace est écarté de
ce candidat. Cette décision ne clôt pas E.4, E.5 ou E.6 et n'autorise pas à elle
seule le début de l'intégration.

## Légende

- **Existant** : capacité constatée dans le dépôt.
- **Étudié** : mesuré dans un banc local temporaire seulement.
- **À construire** : composant absent de l'application.
- **À décider** : choix de conception ou de conformité non arrêté.

## Schéma global

```mermaid
flowchart TB
    U["Utilisateur<br/>action volontaire"]
    WEB["Sélecteur local Web<br/>fichiers choisis"]
    AND["Sélecteur photo Android<br/>JPEG/PNG, pas de plafond produit de 5<br/>limites natives respectées"]
    CLOUD["OneDrive/Dropbox<br/>« Tout indexer » autorisé par l'utilisateur"]
    PROFILE["À construire<br/>profil familial + photo(s) de référence<br/>autorisation séparée de l'inscription"]
    GATE["À construire<br/>information, opt-in facial par session,<br/>portée, consentement et limites"]
    FILE["Photo locale ou octets cloud lus<br/>sur l'appareil pour cette opération"]
    DECODE["À construire<br/>décodage local, orientation et taille bornée<br/>ne pas analyser la vignette"]
    WORKER["À construire<br/>worker local borné, annulation et erreurs visibles"]
    DETECT["Candidat étudié<br/>YuNet — détection et points faciaux"]
    ALIGN["Candidat étudié<br/>alignement SFace"]
    MODEL["Candidat actuel<br/>YuNet 2023mar + SFace 2021dec<br/>ou moteur alternatif à licence vérifiée"]
    PROVIDER["À construire<br/>contrat interne de moteur interchangeable<br/>provenance et version explicites"]
    REF["Photo(s) de référence<br/>stockage local du profil à définir"]
    REFEMBED["Embedding(s) de profil<br/>persistants, uniquement pour l'inscription"]
    VAULT["Cible à construire<br/>coffre biométrique local chiffré<br/>clés, accès, rétention et purge à concevoir<br/>hors exports et synchronisation"]
    EMBED["Vecteurs des visages analysés<br/>temporaires en mémoire"]
    MATCH["À construire<br/>comparaison 1:N avec profils inscrits<br/>non-match/ambigu = « inconnu »"]
    REVIEW["À construire<br/>revue humaine : confirmer, rejeter,<br/>inconnu, corriger, séparer, annuler"]
    EPHEMERAL["Résultats temporaires<br/>mémoire de l'opération"]
    ANNOT["Après confirmation explicite<br/>association photo-personne saisie par l'utilisateur"]
    FACTS["Existant<br/>photoAnnotations / photoFacts"]
    INDEX["Existant<br/>document-index et recherche photo"]
    UI["Existant<br/>recherche Moments de vie / vues photo"]
    DELETE["À construire<br/>purge des références/gabarits et associations<br/>sans supprimer les originaux"]
    QWEN["Qwen texte<br/>reste hors du pipeline image et biométrique"]
    MODELDIST["À décider<br/>modèles présents localement<br/>ou acquisition distincte et informée"]

    U --> WEB
    U --> AND
    WEB --> GATE
    AND --> GATE
    CLOUD --> GATE
    GATE --> FILE
    FILE --> DECODE --> WORKER --> DETECT --> ALIGN --> EMBED
    PROFILE --> REF --> PROVIDER --> REFEMBED --> VAULT
    MODEL --> DETECT
    MODEL --> ALIGN
    MODEL --> EMBED
    MODEL --> PROVIDER
    MODELDIST -. "modèle local avant analyse" .-> MODEL
    EMBED --> MATCH
    VAULT --> MATCH
    MATCH --> EPHEMERAL --> REVIEW
    REVIEW -->|"accepté par la personne"| ANNOT --> FACTS --> INDEX --> UI
    REVIEW -->|"rejeté / inconnu"| EPHEMERAL
    DELETE -. "nettoyage requis" .-> REF
    DELETE -. "nettoyage requis" .-> VAULT
    DELETE -. "nettoyage existant à étendre" .-> FACTS
```

Le téléchargement éventuel des poids reste distinct de l'inférence. Pour OneDrive et
Dropbox, le périmètre demandé est celui des photos découvertes par « Tout indexer »,
mais leur lecture faciale devra demander un opt-in distinct, afficher sa portée,
être bornée et annulable. Les requêtes réseau sont limitées à la source choisie ; les
modèles ne transmettent aucun contenu. Google Drive et ses portées restent un parcours
distinct, sans élargissement implicite. Les poids et dépendances doivent être présents
localement avant une session sans réseau.

Le coffre est une cible, pas une capacité existante. Il ne contient que les embeddings
des photos de référence des profils ; les embeddings des visages trouvés dans les
photos analysées restent temporaires. Le mécanisme de chiffrement, la protection des
clés, l'accès local, les migrations et la purge doivent être conçus et vérifiés avant
toute donnée réelle. Une photo ajoutée à un profil ne constitue pas à elle seule une
autorisation biométrique. La recherche d'une personne à un âge donné dépend de dates
de naissance et de prise de vue suffisamment fiables ; le moteur facial n'est pas un
estimateur d'âge.

## Capacités réelles et raccordements envisagés

| Étape | État observé | Cible fonctionnelle |
|---|---|---|
| Profils | Profil courant et proches : nom, initiales/avatar texte et données de fiche ; aucune photo faciale de référence n'est prévue dans le formulaire actuel. | Ajouter une ou plusieurs références par profil, un état d'autorisation séparé et un retrait explicite. La photo ne vaut pas consentement. |
| Sélection et sources | Web : choix explicite de fichiers. Android : Photo Picker, actuellement limité à cinq JPEG/PNG par appel. OneDrive/Dropbox peuvent parcourir un compte autorisé, mais leurs photos sont actuellement en métadonnées seules ; Google Drive conserve son sélecteur explicite. | Aucun plafond applicatif de cinq photos par tâche Android : accepter un ensemble plus large, en ajoutant des sélections successives à la même tâche si le sélecteur ou la plateforme limite un appel. Traiter progressivement avec mémoire bornée, progression, annulation et erreurs explicites ; mesurer sur Android physique 4 Go. Pour OneDrive/Dropbox, lire les octets des photos trouvées par « Tout indexer » seulement après opt-in facial distinct ; ne pas élargir les portées sans décision dédiée. |
| Accès aux pixels | L'import conserve des métadonnées et une vignette, pas le fichier original ; les vignettes ne conviennent pas au calcul d'identité. | Charger les octets originaux sélectionnés/téléchargés dans un traitement borné et temporaire ; jamais analyser une vignette ni conserver une copie cloud par défaut. |
| Analyse | YuNet, alignement SFace et embeddings ont été évalués dans des scripts temporaires ; rien n'est intégré au runtime. | Contrat interne interchangeable de moteur ; YuNet+SFace en premier candidat, alternative commerciale seulement après critères d'échec prédéfinis et vérification de la licence exacte. Worker local, annulable, erreurs explicites. |
| Rapprochement | `photoAnnotations.personIds` représente des associations manuelles ; aucun détecteur ou vecteur facial n'est stocké. | Comparer les vecteurs temporaires aux seuls profils enrôlés ; non-match et ambiguïté restent « inconnu ». Une association photo-personne n'est enregistrée qu'après confirmation humaine. |
| Persistance et suppression | Aucun coffre biométrique n'existe. `deleteDocument` supprime la fiche ; l'original utilisateur n'est pas supprimé par l'application. | Coffre biométrique local chiffré pour les seuls embeddings de référence, hors exports/synchronisation ; design de clés, accès, rétention, migration et purge requis. Supprimer gabarits au retrait/changement de référence et associations à la demande, sans supprimer les originaux. |
| Recherche par âge | Recherche photo actuelle fondée sur métadonnées et annotations ; [Qwen](./assistant-evaluation.md) n'analyse pas les pixels. | Une requête comme « à deux ans » doit reposer sur dates de naissance et de prise de vue/annotations fiables, pas sur une estimation d'âge faciale. Qwen ne reçoit ni photo, ni recadrage, ni vecteur. |

Les raccordements existants se trouvent notamment dans
[`native-photo-picker.js`](../../native-photo-picker.js),
[`photo-thumbnails.js`](../../photo-thumbnails.js),
[`photo-annotations.js`](../../photo-annotations.js),
[`photo-facts.js`](../../photo-facts.js),
[`document-index.js`](../../document-index.js) et
[`state.js`](../../state.js). Leur présence ne signifie pas que le pipeline facial,
le consentement facial ou le nettoyage d'un index biométrique existent déjà.
Pour les limites d'accès aux photos et l'absence d'originaux conservés, voir aussi
[Intégration et accès aux fichiers locaux](./integration.md) et
[Conception Galerie et Journal de bord](./phase-15-photo-gallery-design.md).

## Lots d'intégration proposés

1. **Cadrer les personnes et le traitement avant des données réelles :** définir
   l'autorisation distincte par personne, le cas des mineurs et visiteurs, les
   visages inconnus, l'activation par session, le retrait et l'AIPD. Une photo de
   profil ou l'import d'une source ne vaut pas accord biométrique.
2. **Concevoir le coffre :** définir menace, chiffrement et protection des clés par
   plateforme, contrôle d'accès, données exportées ou exclues, versions, migration,
   durée et tests de purge. N'écrire aucun embedding dans le stockage applicatif
   ordinaire avant cette décision.
3. **Définir un contrat moteur remplaçable :** isoler détection, alignement,
   embeddings et similarité. Tester l'interface, le traitement local, les erreurs
   et l'annulation avec données synthétiques ; YuNet+SFace est le premier adaptateur.
4. **Créer l'enrôlement de profil :** photo(s) de référence conservées localement,
   autorisation distincte, embeddings de référence dans le coffre ; changement ou
   retrait d'une référence invalide et purge ses gabarits.
5. **Construire le parcours de rapprochement :** octets originaux, worker local
   borné, embeddings temporaires des visages détectés, comparaison aux profils
   enrôlés, réponse « inconnu » en cas d'absence/ambiguïté, puis confirmation
   manuelle avant l'association persistée.
6. **Raccorder les sources :** pour OneDrive/Dropbox, opt-in facial séparé à chaque
   session « Tout indexer », lecture limitée aux photos de l'opération, calcul local,
   taille/volume bornés, progression, arrêt et erreurs ; pas d'upload, de
   synchronisation biométrique ou de scan appli fermée. Google Drive reste un
   parcours séparé tant que son accès photo exact n'est pas validé.
7. **Évaluer E.4 :** séparer images de référence, calibration et test tenu à l'écart ;
   supprimer doublons/rafales entre ensembles. Mesurer détection, FAR/FRR, précision
   d'identification 1:N, faux profils, abstention sur inconnus, conditions et
   intervalles d'incertitude. Calibrer puis figer le seuil avant le test final ;
   les paires d'une même photo/personne ne sont pas des observations indépendantes.
8. **Valider E.5/E.6 avant activation réelle :** mesures intégrées sur Windows et
   Android physique 4 Go, dont une tâche d'au moins 50 photos synthétiques traitée
   progressivement sans plafond applicatif fixe de cinq ; revue de licence du moteur
   exact, consentement/AIPD et vérification de la purge. Aucun résultat synthétique ne
   qualifie la qualité biométrique sur des personnes réelles.

## Portes de validation avant une version commerciale

- Les licences exactes des poids YuNet/SFace distribués, leurs notices et la
  provenance des poids sources sont suffisamment documentées ; l'incertitude
  EdgeFace ne concerne le produit que si ce modèle est réintroduit.
- Les risques et obligations France/UE, dont l'AIPD mentionnée par la CNIL pour un
  projet de reconnaissance faciale, sont évalués pour le produit réel. Le présent
  schéma n'est pas un avis juridique.
- L'expérience n'attribue pas automatiquement une identité et permet de corriger
  les erreurs sans supprimer les originaux.
- Le coffre biométrique est protégé, séparé du stockage ordinaire, exclu des exports
  et synchronisations, et sa purge a été vérifiée sur chaque plateforme.
- Les résultats E.4 sont revus sur un jeu indépendant ; les ressources E.5 sont
  mesurées sur les appareils réellement ciblés.

**État des cases :** E.4, E.5 et E.6 restent ouvertes dans le plan. Ce document est
une proposition d'architecture ; il ne valide ni le modèle, ni le stockage
biométrique, ni la conformité du produit.
