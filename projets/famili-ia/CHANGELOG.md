# [Non publié] - Recherche multi-sources : socle expérimental

### Phase 7ter — UX-L5R-FIX, finalisation avant essais élargis (build d'évaluation)
- Relecture groupée avec vignettes ; confirmation chiffrée avant révocation et « Tout supprimer » ; provenance et résumé d'analyse sans redondance ni compteur trompeur.
- Import : une photo déjà indexée, rechoisie après un redémarrage, retrouve sa copie de session (sans réindexation), ce qui rend la réanalyse possible. Persistance après fermeture complète vérifiée sur Pixel 10a.

### Phase 7ter — UX-L5, intégration de l'identification des membres (build d'évaluation)
- Paliers provisoires FACE-011 (FACE-037) : association automatique (similarité ≥ 0,60, marge ≥ 0,10), validation groupée par personne (≥ 0,35, ≥ 0,05), inconnu sinon. Identification automatique désactivable ; build standard inchangé.
- Famille : état par personne, résultats par personne avec provenance, correction individuelle ou groupée, résumé, annulation et relance d'analyse ; Recherche et Assistant affichent « Saisie par vous », « Corrigée », « Identifiée par Famili-IA ». Seuils non qualifiés ; essai sur appareil et seconde campagne restent à faire.

### Lot C — coordonnées photo des fournisseurs
- Google Drive et OneDrive récupèrent les coordonnées fournisseur valides uniquement avec consentement GPS, sans télécharger les images ; le consentement est recontrôlé à la réponse. L'altitude n'est pas conservée. La révocation retire coordonnées, faits dépendants et champs d'index dans l'onglet actif.
- Tests unitaires et navigateur avec réponses synthétiques ; disponibilité réelle des champs et comportement multi-onglets restent à vérifier. Les photos déjà indexées ne sont pas automatiquement relues ; voir les études des connecteurs avant de retirer une copie pour la réimporter.

### Lot C — métadonnées des photos Google Drive choisies
- Sélection Web explicite de JPEG/PNG avec `drive.file` inchangé : nom, date de prise de vue fournisseur au format EXIF, dimensions et appareil lorsqu'ils sont disponibles. Aucun octet image demandé ; aucune date de modification n'est substituée à une date de prise de vue.
- Métadonnées persistées et date recherchable après rechargement ; compte non attribué, pas d'actualisation ni de réouverture directe. Tests unitaires et navigateur avec Picker/API simulés ; disponibilité réelle et parcours mobiles restent à valider.

### Lot C — mesure locale des indices de mariage
- Outil local de mesure de la baseline textuelle à partir d'un corpus JSON annoté : précision, rappel et abstentions par photo, indices explicites et lexicaux séparés, références incertaines exclues. Aucune photo n'est lue ni transmise ; seules des statistiques agrégées sont affichées.
- Six cas fictifs illustrent la mesure, y compris faux positifs, faux négatifs et incertitude ; neuf tests ciblés passent. Le corpus réel indépendant, le seuil de précision et les suggestions dans la recherche restent à valider.

### Lot C — fuseau des dates EXIF
- Une date EXIF utilise seulement son propre fuseau : `OffsetTimeOriginal` pour `DateTimeOriginal`, ou `OffsetTimeDigitized` pour le repli `CreateDate`. Sinon, le fuseau reste inconnu ; les photos déjà importées ne sont pas réextraites.
- Validation : 49 tests ciblés sur l'extraction, les faits et la recherche photo réussis avec données synthétiques.

### Lot B — identité durable des fiches
- Les fiches d'index passent au schéma `1.2.0` et portent explicitement `(sourceId, accountRef, itemId)`. Les empreintes OneDrive/Dropbox déjà présentes sur une copie sont reprises ; l'historique sans empreinte reste non attribué.
- Recherche, rapprochement, suppression et propositions d'échéance distinguent maintenant deux comptes ayant le même identifiant d'élément. Cela ne met pas en place la synchronisation ni ne valide l'isolation sur appareils réels.
- Les nouvelles copies OneDrive conservent leur identifiant d'élément ; depuis un résultat Recherche, l'ouverture explicite relit le `webUrl` via Graph, contrôle le compte et l'identité, puis ouvre seulement un lien HTTPS OneDrive/SharePoint courant. La copie et la session sont recontrôlées après la requête ; aucun lien ni jeton n'est persisté. Les copies historiques sans identifiant fournisseur restent en recherche manuelle.
- Un scan OneDrive/Dropbox incomplet ne présente plus un total provisoire comme un inventaire exhaustif : le nombre traité et un motif d'erreur borné sont enregistrés, tandis que les copies déjà enregistrées restent accessibles.
- Validation sur données synthétiques : suite Node complète (359 tests), build Vite et sept scénarios Playwright réussis : six couvrent la pagination OneDrive et l'ouverture (page suivante en erreur, ouverture, fenêtre bloquée, compte modifié, copie supprimée avant/pendant la requête, fenêtre fermée), un couvre l'échec Dropbox après une page. L'ouverture réelle sur compte Microsoft et les validations Android/iOS restent à faire.

### Lot F — reprise explicite de l'indexation Dropbox
- Le curseur Dropbox est conservé dans IndexedDB, associé à l'empreinte du compte, et sauvegardé après chaque page entièrement traitée. Le jeton OAuth reste en mémoire uniquement ; après rechargement, l'utilisateur doit se reconnecter au même compte et choisir explicitement de reprendre.
- Une reprise refusée par HTTP 409 efface le curseur et propose de recommencer depuis la racine. Purge et suppression de copies Dropbox invalident les curseurs. La migration vers IndexedDB v4 préserve les données existantes ; aucune reprise en arrière-plan ni synchronisation automatique n'est ajoutée.
- Validation sur données fictives : neuf tests unitaires Dropbox, 12 tests Playwright Dropbox, suite Node complète (319 tests) et build réussis. Un scénario vérifie la suppression individuelle d'une copie et l'invalidation du curseur. Aucun compte Dropbox réel utilisé ; validation fournisseur, appareils physiques et approbation de production restent ouverts.

### Lot F — revue des changements Dropbox avant remplacement
- Les différences de nom, d'emplacement ou de révision vérifiable sont proposées dans une revue dédiée. Rien n'est présélectionné ; l'utilisateur peut conserver les copies actuelles ou confirmer explicitement les éléments à actualiser.
- Le contenu n'est relu qu'après confirmation. L'identité du compte et la révision du fichier sont contrôlées avant persistance ; les erreurs conservent l'ancienne copie. Les annotations utilisateur restent attachées à la copie, et un résultat limité aux métadonnées est annoncé avant remplacement.
- Les versions absentes ou comptes non vérifiables ne sont pas actualisés. Aucune écriture ni suppression sur Dropbox, synchronisation en arrière-plan ou déduction de suppression n'est ajoutée.
- Validation sur données fictives : 8 tests unitaires Dropbox, 9 scénarios Playwright Dropbox, suite Node complète (314 tests) et build réussis. Aucun compte Dropbox réel utilisé ; validation fournisseur et appareils physiques restent ouverts.

### Lot F — Première tranche Dropbox Web en lecture seule
- Accès Full Dropbox explicitement choisi, avec seulement `files.metadata.read` et `files.content.read`. OAuth code + PKCE, retour contrôlé et clé d'application publique ; aucun secret client ni jeton durable, session courte en mémoire. Connexion distincte de l'indexation volontaire.
- Importer et dialogue partagé raccordés, parcours récursif paginé et interruptible, erreurs/quota explicites. TXT/Markdown ≤ 1 Mo, PDF texte ≤ 10 Mo/20 pages avec lecture bornée et vérification de version ; autres formats et images en métadonnées seules, sans EXIF/GPS ni reconnaissance.
- Copies séparées par compte, provenance de contenu vérifiée, recherche/filtre Dropbox, inventaire et rechargement raccordés à l'index existant. Versions différentes signalées sans remplacer les copies ou déduire une suppression. Déconnexion locale sans révocation chez Dropbox ; purge applicative sans toucher aux originaux.
- Validation : 43 tests Node ciblés et 54 scénarios navigateur liés passent, dont neuf Dropbox ; compilation et contrôle du diff réussis. Parcours aux quatre largeurs, clavier/focus, annulation, état/scopes refusés, configuration absente, comptes distincts, versions, quota, arrêt, recherche persistante et purge couverts sur données fictives ; extraction d'un PDF synthétique vérifiée.
- Plan, matrice des sources, modèle d'index et protocole de configuration/validation mis à jour. Aucun compte réel connecté : application Dropbox à configurer par le responsable du projet, consentement et cycle de vie à tester sur compte synthétique/appareils physiques, approbation de production non acquise. La validation réelle et OAuth natif restent ouverts ; lot F toujours ouvert. Le plan photo 15.5ter reste différé selon la priorité choisie, sans activation biométrique.

### Lot E — Démo scénarisée de l'onboarding
- Le guide devient une découverte en six étapes avec cinq aperçus fictifs : Recherche, Alertes, Maison, Photos et Vos données. Un même foyer relie facture de piscine, garantie de pompe, assurance et souvenirs explicitement annotés.
- Questions préremplies, lancement explicite, extraits surlignés, dates et provenances fictives ; explications centrées sur les bénéfices et confirmation d'un rappel uniquement simulée. Les illustrations locales sont distinguées des photos personnelles ; aucune reconnaissance faciale ni connexion aux sources n'est prétendue.
- Scénarios alternatifs repliables, guide compact sur smartphone, une seule action de lancement pendant le guidage, exploration libre, précédent/suivant, ignorer/revoir et retour au point d'entrée avec focus, sans allonger l'historique du rejeu. La visite facultative des vues réelles reste séparée et annonce qu'elle peut afficher les données locales.
- Aucun exemple injecté dans les données personnelles, aucune permission, notification ou connexion déclenchée par la démo ; seul l'indicateur habituel de complétion est conservé au premier onboarding.
- Validation : 46 scénarios navigateur liés, compilation et contrôle du diff réussis ; quatre largeurs de 390 à 1920 px, écran court, clavier, focus, cibles de 48 px, images, mouvement réduit et isolation des données contrôlés. Documentation et plan actualisés. Cette nouvelle démo reste à revalider manuellement sur Web/Android et au lecteur d'écran ; contrastes complets et iOS non validés, lot E toujours ouvert.

### Lot E — Recherche photo : formulations et dates complètes
- Les quantificateurs « tout/toute/tous/toutes » ne bloquent plus une demande comme « montre moi toutes les photos de mon mariage » lorsque l'événement est explicitement annoté. Les autres termes de contenu restent recherchés.
- Les demandes photo comprennent désormais les dates `JJ/MM/AAAA`, `JJ-MM-AAAA`, `JJ.MM.AAAA` et `AAAA-MM-JJ`, en complément des dates françaises écrites. Le jour exact est filtré, pas seulement l'année ; les dates calendaires invalides sont signalées.
- Date de prise de vue et date d'import restent distinctes. Les critères affichent la date complète reconnue ; aucune annotation, permission ou donnée source n'est modifiée, aucun appel externe n'est ajouté.
- Validation : 30 tests Node ciblés, 15 scénarios navigateur de recherche unifiée et compilation réussis. Les deux nouveaux parcours à 390 et 1280 px utilisent des photos fictives du même événement à des jours différents, un autre événement et une photo sans date ; ils contrôlent les formats, l'import distinct et une date invalide. Essais manuels E4 toujours ouverts.

### Lot D — Mesure étendue des requêtes fictives
- Corpus d'évaluation enrichi de 20 à 35 requêtes/filtres annotés, en gardant les 18 mêmes copies fictives. Les nouveaux cas couvrent pluriels, formulations avec élisions, fautes simples, mots-outils seuls, termes courts/chiffres, transposition, combinaisons et filtres stricts.
- Sur 31 occurrences positives attendues : 31 vrais positifs, aucun faux positif/faux négatif ; 10/10 cas annotés sans résultat attendu restent vides. 53 raisons extraites gardent une preuve littérale valide et les cinq propositions d'échéance restent exactes.
- Deux tests de corpus passent, incluant la restauration simulée, l'absence d'appels réseau, l'intégrité des preuves et le retrait. Il s'agit d'une plus grande variété de requêtes, pas de documents ou de diversité représentative ; la mesure française et production restent ouvertes.

### Lot D — Formulations courantes et fautes simples
- Recherche des noms/champs et des segments vérifiés : liste de mots-outils existante réutilisée, élisions `l'`/`d'` traitées et tolérance à une édition entre mots alphabétiques de 6 à 32 lettres. « facture de la piscine » et « chaudierre » retrouvent désormais leurs documents sans modifier la question saisie.
- Les résultats approchés portent une explication explicite ; les preuves restent littérales et une correspondance littérale est privilégiée dans le contenu. Aucun traitement distant, changement de permission, de connexion ou d'écriture documentaire. Les filtres restent exacts ; aucune approximation des chiffres, références alphanumériques ou mots courts. Les négations restent recherchées littéralement, pas interprétées comme des exclusions.
- Sur le même corpus de 18 copies et 20 cas, précision et rappel passent à 100 % (20/20), sans faux positif ; quatre abstentions justifiées et cinq propositions d'échéances correctes conservées. Les 22 raisons extraites ont une preuve littérale valide. Seuil de rappel des tests porté à 100 % ; les deux manques ne sont plus acceptés comme limites connues.
- Validation : 53 tests Node ciblés, 25 scénarios navigateur et compilation réussis. Les trois nouveaux parcours à 390, 768 et 1280 px couvrent import fictif, preuve, indication d'approximation, filtres, rechargement et absence de résultats incorrects. Les tests de classement de l'Assistant restent verts après partage du calcul de distance, sans changement de ses règles.
- Limites : corpus réduit, pas de compréhension générale du français ni de nouvelles règles de synonymes ; une transposition de lettres compte comme deux éditions et n'est pas corrigée. Les codes purement alphabétiques voisins peuvent correspondre et doivent être vérifiés. Appareils physiques, lecteur d'écran, comptes réels et volumes représentatifs non validés ; C/D/E restent ouverts.

### Lot D — Première mesure de qualité multi-sources
- Ajout d'un corpus de 18 copies fictives locales/Drive/OneDrive réutilisant les sept cas d'extraction existants, avec 20 requêtes/filtres annotés et cinq propositions d'échéances attendues couvrant les trois sources. Évaluation du véritable `IndexSession` et de la restauration de ses fiches/provenances, sans accès fournisseur ni données personnelles.
- Résultats : précision 100 % (18/18), rappel 90 % (18/20), quatre abstentions justifiées, 18 raisons de résultat avec preuve littérale valide ; cinq propositions d'échéances correctes, dont une estimation marquée, sans faux positif ni faux négatif sur ce corpus. Les requêtes « chaudierre » et « facture de la piscine » sont deux manques connus explicitement comptés et suivis, pas des abstentions réussies.
- Les tests contrôlent la séparation d'un même identifiant sur deux sources, les filtres document/photo, les annotations explicites, le contenu non vérifié ou altéré, les dates ambiguës/invalides/niées, les corrections utilisateur, le redémarrage de session simulé (sans IndexedDB) et le retrait d'instantané. Mesures par source, temps et variation indicative du tas Node publiés dans le modèle d'index.
- Validation : 22 tests Node ciblés passent, dont deux nouveaux tests de corpus. Aucun code applicatif, dépendance, permission ou mécanisme de données modifié. Compilation et tests navigateur non relancés pour cette tranche exclusivement tests/documentation ; les changements applicatifs antérieurs sont conservés.
- Les lots C/D/E ne sont pas déclarés terminés : cette petite baseline ne démontre ni qualité générale en français, ni performances sur appareils/volumes réels, ni accès aux originaux. Les propositions ne sont pas des alertes créées ou notifiées ; ces parcours restent couverts par leurs tests dédiés.

### Lots E/D — Contrastes et réévaluation locale des alertes
- Deux tests mesurent les contrastes des textes visibles des dix vues à 390 et 1280 px : 4,5:1 pour le texte normal et 3:1 pour le grand texte. Aucun changement de palette nécessaire dans ces états ; icônes, bordures, placeholders, images de fond, opacité et tous les états dynamiques ne sont pas couverts.
- Lors de la réévaluation locale, une copie absente, ambiguë, modifiée ou dont la provenance est invalide ne supprime plus l'alerte et ne remplace plus silencieusement sa date. Extrait précédent, statut, report et marqueurs de notification restent conservés. Les empreintes de contenu et de compte disponibles sont comparées sans nouvelle collecte ni accès externe.
- Les cartes signalent « Source à vérifier », suspendent les nouvelles notifications concernées et proposent de réexaminer les copies dans Recherche. L'accès actuel aux originaux reste inconnu. Une correction ou confirmation explicite peut actualiser l'alerte sans perdre le statut ni le report ; une correction éloignée reste persistante et le marqueur de notification est réinitialisé seulement si sa date change.
- La suppression volontaire d'un document et de son alerte liée, ainsi que la purge de toutes les données applicatives, restent inchangées. Aucun mécanisme d'authentification, de permissions, de migration ou de synchronisation modifié.
- Validation : 65 scénarios navigateur (44 d'accessibilité, 11 Alertes, dix recherche/preuves), 58 tests unitaires ciblés et compilation réussis avec données fictives. Deux parcours complets utilisent un véritable import TXT fictif jusqu'à l'alerte après confirmation, rechargement et purge. Les tests attendent aussi la fin de l'enregistrement d'une estimation avant de contrôler la base.
- E et D restent ouverts : appareils physiques, clavier virtuel réel, lecteur d'écran, contrastes complets, révocations distantes et corpus multi-sources. Les copies historiques sans empreinte ne bénéficient pas d'une vérification rétrospective ; les échéances déjà confirmées ne sont pas réextraites automatiquement, la consultation de copie et la correction manuelle restent disponibles.

### Lot E — E5.a–d : cohérence des parcours après refonte
- Accueil redevient un tableau de bord : formulaire de recherche retiré, raccourci vers Recherche conservé, compteurs, rappels, foyer et démo inchangés. Aucun raccourci Assistant concurrent ajouté.
- Le bouton d'ajout flottant est retiré. Un seul ajout reste dans l'en-tête de Recherche ; les ajouts d'Accueil, Recherche et Vos données convergent vers Importer. Le retour explicite restaure la route et le focus ; question courante et filtres sont conservés, y compris si l'URL contenait une ancienne question.
- Importer présente appareil, Google Drive et OneDrive avec les icônes existantes et leurs états de disponibilité. Les options cloud réutilisent le dialogue partagé, limité au fournisseur choisi, sans connexion ni indexation à l'ouverture. Les permissions, l'authentification, les mécanismes d'indexation et de suppression restent inchangés.
- Le doublon « Plusieurs fichiers » et le second choix général des sources dans Importer sont retirés. Sélection multiple, dépôt, dossier, capture et saisie manuelle restent disponibles.
- La maison retrouve son illustration sur mobile, avec texte mieux empilé. Les équipements réutilisent les images locales de catégorie disponibles et une icône sinon. Visuels explicitement illustratifs, pas de nouvelle personnalisation photo ni de stockage personnel ; images incluses dans la compilation Vite.
- Validation : 111 scénarios UX/accessibilité validés (42 audits inclus), deux scénarios OneDrive simulés, cinq tests unitaires du moteur et compilation réussis. Reprise ciblée des cinq tests des sources après les trois attentes clavier devenues inadaptées au dialogue à un seul fournisseur. Les tests de parcours ont été adaptés à Importer ; le test multi-comptes utilise un document à métadonnées seules plutôt que d'attendre des photos dans la liste documentaire.
- Contrôle navigateur de la version compilée : images maison/pompe/piscine chargées et décodées. Appareils physiques, lecteur d'écran, audit complet des contrastes et comptes externes réels non validés ; limite historique de l'export PDF inchangée. E5 reste ouvert.

### Lot E — E5 : Assistant et dernier dialogue applicatif
- L'Assistant adopte le logo officiel dans la navigation, la palette bleu/marine et les cartes, champs et boutons partagés. Conversation défilable au clavier, champ de question visible aux quatre formats de référence et suggestions repliables, sans délai artificiel de réponse.
- Les réponses conservent le moteur documentaire local et exposent le statut de vérification, les preuves et jusqu'à deux sources. Une copie disponible peut être consultée dans le dialogue partagé ; une copie devenue indisponible produit un message explicite.
- Le mode exemples fictifs est distingué des fichiers chargés, y compris après initialisation persistante. Le parcours n'utilise pas d'IA distante ni l'index photo unifié ; le lien vers Recherche reste disponible. La conversation n'est pas persistée après rechargement.
- Choisir une suggestion prépare la question sans l'envoyer. L'ancien gestionnaire qui déclenchait aussi une recherche documentaire cachée a été retiré. Questions blanches et erreurs locales sont annoncées ; la saisie est conservée pour réessayer.
- Le dernier dialogue HTML non harmonisé, ancien aperçu de scan sans point d'entrée ni traitement relié, utilise `ui-dialog` et des réglages désactivés non précochés. Fermeture accessible, aucune autorisation ni nouveau scan. Les confirmations natives du navigateur sont conservées.
- Validation : neuf nouveaux scénarios Assistant/aperçu, 80 scénarios de non-régression et 42 audits (131 tests navigateur au total) passent ; cinq tests unitaires du moteur documentaire et compilation réussis. Largeurs 390, 768, 1280 et 1920 px, petite hauteur 390 × 480, clavier, focus, noms longs, abstention, erreurs/reprise, préservation des données et absence de requêtes externes après interaction vérifiés sur données fictives.
- Toutes les vues principales et les dialogues applicatifs déclarés utilisent maintenant le socle partagé. E5 reste ouvert pour les appareils physiques, le lecteur d'écran, les contrastes complets et les validations réelles des sources. Les limites historiques d'export PDF et des tests du choix des sources ne sont pas corrigées ni revalidées ici.

### Lot E — E5 : Accueil et Recherche
- Accueil et Recherche adoptent le logo officiel, la palette bleu/marine et les contrôles partagés. La recherche est prioritaire sur l'accueil, avec ajout de fichiers et accès direct à la démo fictive sans permission ni écriture applicative.
- Les compteurs de fichiers, garanties et contrats sont calculés sur le même inventaire que leurs destinations ; les valeurs approximatives et la promesse de garanties « actives » disparaissent. Les exemples sont identifiés et distingués de l'index personnel. Le nom restauré est affiché littéralement ; l'ancien panneau vide et sa référence accessible inexistante sont retirés.
- L'accueil présente jusqu'à trois rappels actifs, signale les sources fictives ou inconnues et conserve l'accès à toutes les alertes, à Maison et à Famille. L'absence de rappel ne prétend pas couvrir toutes les échéances.
- Recherche sépare résultats, filtres repliables avec compteur, état des sources et propositions d'échéances expérimentales. Les états initial et sans résultat permettent de repartir avec le focus dans le champ ; les contrôles photo utilisent les composants communs et des cibles d'au moins 48 px.
- Moteur, provenance, annotations, pagination et confirmations de suppression/création d'alerte conservés ; aucune nouvelle connexion ni permission.
- Validation : 36 tests Accueil/Recherche/inventaire/onboarding et 44 tests de non-régression passent, ainsi que dix audits ciblés (quatre largeurs, clavier et mouvement réduit), compilation et contrôle du diff. Noms longs, compteurs/destinations, soumission unique, démo sans écriture, filtres, preuves, confirmations et bibliothèque de 1 000 photos vérifiés avec des données fictives.
- E5 reste ouvert : Assistant, modales restantes, appareils physiques, lecteur d'écran et contrastes complets. Les limites historiques d'export PDF et des tests du choix des sources ne sont pas corrigées ni revalidées dans cette tranche.

### Lot E — E5 : Importer, Profil et Plus
- Les trois vues reprennent le thème bleu/marine, le logo officiel dans la navigation et les composants partagés. Importer met le choix de fichiers au premier plan ; formats et limites se déplient. Le profil sépare le formulaire des raccourcis ; Plus propose des cartes lisibles sans sous-titres tronqués.
- La saisie manuelle utilise un dialogue nommé, des champs associés et le focus clavier ; Annuler/Échap nettoie le dialogue sans écriture. L'enregistrement attend le stockage, conserve la saisie en cas d'erreur et permet de réessayer sans faux succès.
- Le profil est rempli depuis l'état sur toutes les routes et après initialisation persistante ; nom et adresse affichés se resynchronisent après sauvegarde. Entrée valide le formulaire ; un nom constitué d'espaces est refusé avec un message. Rôles, consentements et mécanismes de stockage restent inchangés.
- Les contrôles de scan et de connexion auparavant non reliés au traitement sont présentés dans un aperçu désactivé et explicitement non opérationnel. Aucun nouveau scan, connexion, partage ni accès n'est activé.
- Validation : onze tests de gestion, 49 tests de non-régression et douze audits ciblés aux quatre largeurs de référence ; compilation vérifiée. Le repli de dossier mobile est simulé, pas testé sur appareil physique.
- Limite distincte : quatre anciens tests du choix des sources échouent sur trois attentes de texte OneDrive obsolète et une comparaison avant/après migration automatique d'index ; cette suite n'est pas déclarée validée. Accueil hors onboarding, Recherche, Assistant et les modales restantes, appareils réels, lecteur d'écran et contrastes complets restent ouverts.

### Lot E — E5 : Famille, Maison et leurs modales
- Famille, Maison et les fiches équipement adoptent l'identité bleu/marine commune : en-têtes épurés, action principale compacte sur mobile, cartes et contrôles partagés. Les formulaires équipement/membre et le gestionnaire familial utilisent `ui-dialog`.
- Compteurs annoncés, filtres accessibles conservés dans l'historique, sortie d'état vide, noms longs et restauration du focus vérifiés. Les vues directes sont réactualisées après lecture de la base locale.
- Le lien vers une fiche transmet désormais son identifiant ; modifier un équipement conserve ses documents associés. Une erreur explicite laisse le formulaire ouvert si l'équipement n'existe plus.
- Les niveaux d'accès restent déclaratifs et locaux, sans changement de rôle ni d'autorisation. Les raccourcis documentaires décrivent leur destination réelle ; le mode urgence, la liaison documentaire et l'historique équipement restent explicitement des fonctions non opérationnelles ou de démonstration. La date d'installation inconnue n'est plus inventée.
- Validation : huit nouveaux tests foyer et huit audits ciblés aux largeurs 390, 768, 1280 et 1920 px, 41 tests de non-régression (Alertes, inventaire, onboarding, extraits et visite), un test unitaire familial et compilation réussis. Parcours CRUD, confirmations, persistance, conservation des rôles et documents, clavier et cibles de 48 px couverts avec des données fictives.
- E5 reste ouvert : autres écrans/modales, appareils physiques, lecteur d'écran et audit complet des contrastes restent à vérifier.

### Lot E — E5 : Vos données et ses modales
- L'inventaire reprend l'identité de l'onboarding et des Alertes : logo officiel, bleu/marine, surfaces partagées, synthèse compacte et action d'ajout visible dans l'en-tête. Le thème partagé `body.ui-theme` reste limité aux deux vues migrées.
- Les fichiers occupent toute la largeur de lecture ; exports, accès et suppression sont regroupés sous l'inventaire. Provenance, exemples fictifs, couverture d'indexation et avertissements sur les originaux restent distincts.
- Aperçu documentaire, détail photo, associations et confirmations de suppression utilisent le dialogue et les contrôles partagés. La confirmation privilégie « Annuler » ; les mécanismes de suppression, d'autorisation et d'indexation ne changent pas.
- Ajout d'un compteur de fichiers affichés et d'un retour à tous les fichiers depuis l'état vide. Le focus est restauré après cette action et l'enregistrement d'associations depuis l'inventaire.
- Validation : 16 tests navigateur inventaire/recherche/photo passent, dont sept nouveaux scénarios UX ; 25 tests liés aux Alertes, onboarding, extraits et visite guidée ainsi que huit audits des deux vues passent également. Compilation et 13 tests unitaires inventaire/annotations réussis. Vérification des quatre largeurs de référence, de l'import local, de l'export JSON, des confirmations et d'une bibliothèque de 1 000 photos.
- Limite préexistante constatée : l'export PDF échoue dans le navigateur, son générateur faisant référence à `Buffer` ; il n'est pas corrigé par cette refonte et n'est pas déclaré validé. Appareils physiques, lecteurs d'écran, contrastes complets et connexions réelles restent à vérifier.

### Lot E — E5 : refonte des alertes dans l'identité de l'onboarding
- Logo officiel recadré, palette bleu/marine, fond clair et cartes compactes teintées selon l'urgence ; boutons, champs et dialogue réutilisent le socle UI. Ce thème reste limité aux Alertes pendant la migration progressive.
- Les filtres et compteurs sont immédiatement accessibles ; les réglages de notifications passent dans une modale dédiée et les actions secondaires dans « Gérer cette alerte ». La lecture/non-lecture devient une action explicite accessible au clavier, toujours temporaire comme auparavant.
- Report, réactivation, historique, preuves et correction de date sont conservés. Le focus revient au filtre après une mise à jour ; filtres d'URL et préférences sont désormais réaffichés après le chargement des données locales. Aucune permission n'est demandée sans activation explicite.
- Huit tests Playwright Alertes, huit onboarding, six visite guidée et quatre audits Alertes passent à 390, 768, 1280 et 1920 px. Ils couvrent notamment la persistance, le clavier, les libellés longs, les cibles de 48 px, la modale et le mouvement réduit ; les contrastes de texte sont mesurés sur une carte critique et ses actions.
- Le lot E5 reste ouvert : autres vues et modales, audit complet des contrastes, lecteur d'écran et appareils physiques restent à vérifier.

### Lot E — visite guidée des vues
- Ajout d'une visite facultative en six étapes (Recherche, Maison, Famille, Alertes, Vos données, Importer), accessible depuis le profil et proposée à la fin de la démo.
- La visite navigue dans les vues existantes, met leur titre en évidence, permet précédent/suivant/quitter et revient au point de départ. Elle est non modale et n'active ni import, ni connexion, ni demande de permission.
- Les messages précisent que les vues peuvent afficher des données locales et décrivent les limites réelles de la recherche et de l'inventaire.
- Ajout de tests Playwright couvrant les quatre largeurs de référence, le clavier, la reprise, la sortie, le lancement depuis la démo, la navigation manuelle, l'absence d'écriture IndexedDB et l'absence de requêtes externes supplémentaires. Validation manuelle sur tablette et mesures de contraste restent à faire.

### Lot E — E4 : point d’entrée unifié des recherches
- Un seul formulaire multi-sources recherche désormais les documents et les photos ; retrait des sélecteurs de mode et du raccourci photo dans Vos données.
- Les requêtes photo utilisent les annotations explicites de l'index commun pour filtrer personne, lieu, événement, période de prise de vue ou date d'import. Les critères seuls peuvent retourner des photos, et les ambiguïtés ou conflits sont signalés.
- Les résultats photo gardent leurs vignettes, pagination, détails, correction d'annotations et suppression confirmée, mais proviennent des correspondances du même index que les documents.
- Aucune reconnaissance visuelle ni couverture complète des sources n'est annoncée ; les requêtes et annotations restent locales.
- Aucun historique persistant des requêtes n’est ajouté : il n’existe pas actuellement dans l’application et reste hors du périmètre initial.
- La validation automatisée et manuelle de cette nouvelle tranche reste à effectuer.
- Validation automatisée après regroupement : 289 tests Node, build Vite, 38 tests d’accessibilité, les six tests d’entrée unifiée et les tests photo ciblés réussis. La suite complète d’inventaire conserve une assertion distincte à vérifier sur le nombre de cartes statistiques. Essais manuels restant à faire.

### Lot E — E2/E3 : progression de l'accueil et guide de démo
- Accueil : progression « Étape N sur 3 » avec intitulé dans l'en-tête des trois étapes du wizard ; Entrée dans le champ du prénom facultatif valide l'étape.
- Démo : le guide facultatif passe de deux à trois étapes. La troisième rappelle qu'aucune alerte n'est créée sans confirmation, qu'aucun compte n'est connecté ni donnée enregistrée, et met le bouton « Terminer » en évidence. Textes des exemples photos corrigés.
- Tests Playwright mis à jour (guide en 3 étapes, retour, progression, touche Entrée) : 56 tests onboarding, démo et accessibilité passent. La visite des autres vues est implémentée ; sa validation manuelle sur appareils reste ouverte.

### Lot E — accessibilité transversale (première tranche)
- Cibles tactiles interactives portées à 48 × 48 px sur l'ensemble des écrans (navigation, puces, onglets, boutons texte, avatar, fil d'Ariane, liens et résumés) ; cases à cocher redessinées avec une zone de 48 px et un carré visible de 24 px à bordure contrastée.
- Focus clavier visible de 3 px sur tous les contrôles ; `prefers-reduced-motion` neutralise transitions et animations globalement.
- Noms accessibles ajoutés aux champs de fichiers masqués, aux préférences de profil et au bouton de recherche de l'assistant.
- Audit automatisé `tests/accessibility-audit.spec.js` : 9 écrans × 4 largeurs (390, 768, 1280, 1920 px) pour cibles, noms accessibles et absence de débordement, plus mouvement réduit et parcours clavier. Les contrastes de couleur, les lecteurs d'écran et les appareils réels restent à vérifier ; l'audit ne couvre ni les modales ni les états dynamiques.

### Lot D — première tranche : filtres de recherche locale
- La recherche expérimentale permet de filtrer par source, type document/photo, couverture, nature et période inclusive de date, personne explicitement annotée et lieu explicitement annoté. Les mêmes filtres s'appliquent aux noms, champs d'index et segments à provenance vérifiée.
- Les choix de personne et lieu proviennent des annotations disponibles ; aucune identité, date ou localisation manquante n'est inférée. Le périmètre demeure les copies présentes dans Famili-IA, sans vérification de l'accès actuel aux originaux.
- Résultats à nom normalisé ou empreinte identique regroupés visuellement sans fusion ; chaque copie garde sa source et ses actions distinctes. Chaque résultat affiche la dernière vérification enregistrée, ou indique explicitement qu'elle est inconnue.
- Tests unitaires et navigateur avec données synthétiques : 289 tests Node, build Vite et 8 tests Playwright ciblés réussis. Le parcours d'alerte sourcée (date explicite et estimation achat+durée, confirmation, consultation dans l'écran des alertes) est confirmé manuellement par l'utilisateur le 10 novembre 2026. La fraîcheur effective et la mesure sur corpus multi-sources restent à valider.

### Échéances et alertes — confirmation utilisateur obligatoire
- Une échéance explicite et prouvée reste une proposition jusqu'à ce que l'utilisateur confirme. La création exige une copie Famili-IA persistée et unique, un extrait toujours présent, une date valide et une catégorie reconnue par le moteur ; les dates ambiguës, catégories inconnues et dates hors seuil ne créent pas d'alerte.
- L'extraction accepte maintenant une fin de garantie explicite formulée « date de fin de garantie au JJ/MM/AAAA », même sur une ligne qui contient aussi une date d'achat. Sans échéance explicite, une proposition estimée peut aussi être calculée depuis une date d'achat et une durée de garantie uniques et prouvées (1 à 50 ans/années/mois) ; elle reste distincte et doit être confirmée.
- Correction d'un décalage : pour une ligne contenant date d'achat puis fin de garantie, l'index retenait auparavant la première date. Il utilise maintenant la date qui suit le libellé d'échéance ; le scénario est couvert par un test navigateur.
- Après confirmation, la date et son extrait sont enregistrés avec la copie, la date d'index porte la provenance « saisie ou correction », et l'alerte conserve la source d'origine, la preuve et la confiance confirmée. L'original fournisseur n'est pas modifié ; une annulation n'enregistre ni date confirmée ni alerte.
- Validation automatisée : 289 tests Node, build Vite et 8 tests Playwright ciblés ; le navigateur couvre date explicite, estimation achat+durée, confirmation, annulation et conservation des preuves/sources. Formulations reconnues étendues (« fin de la garantie », « durée de la garantie », achat suivi d'un mot avant la date). Parcours confirmé manuellement le 10 novembre 2026 ; changement ou perte d'accès des sources, et cycle de vie multi-connecteurs restent hors de cette tranche.

### Raccordement OCR natif local — validation confirmée sur tablette Android
- Le lecteur local utilise désormais les imports réels Capacitor Filesystem et OCR ; le texte reconnu sur les pages PDF scannées et les images est transmis comme segment indexable. Le chemin Web continue de signaler l'indisponibilité de l'OCR natif et ne transforme pas le texte de remplacement en preuve.
- Le 10 novembre 2026, l'utilisateur confirme la réussite sur tablette Android des essais avec une image et un PDF scanné fictifs. Le parcours de sélection d'images et les permissions générales ne sont pas élargis.

### Validation manuelle — tablette Android et rapprochements multi-sources
- L'utilisateur confirme le 10 novembre 2026 la réussite des essais OCR natif demandés sur tablette Android, ainsi que des vérifications de recherche/rapprochement avec données fictives provenant de plusieurs sources.
- Le lot D garde ouverts les alertes sourcées, la fraîcheur effective et l'évaluation sur corpus multi-sources annoté.

### Lot C — index durable et analyse locale explicable (expérimental, périmètre partiel)
- Schéma d'index `1.1.0` : emplacement sourcé facultatif, compatibilité `1.0.0` et conservation des fiches dans les documents IndexedDB v3.
- Migration v2→v3 idempotente et reprenable ; retour arrière applicatif qui retire seulement `indexRecord`, sans rétrograder IndexedDB ni toucher au contenu, aux annotations ou aux vignettes du document.
- Règle de conservation documentée : preuves et autres données associées sont conservées avec la copie Famili-IA jusqu'à sa suppression/purge explicite, sans expiration automatique ; l'original fournisseur n'est pas touché.
- La recherche recharge les faits persistés après redémarrage uniquement si la provenance du contenu reste vérifiée ; sans preuve valide, les champs extraits/estimés sont écartés. Les corrections utilisateur sont conservées à la réindexation.
- Extraction à partir des segments vérifiés : classification/catégorie explicitement estimées, émetteur, montant, dates, échéance et équipement explicitement étiqueté avec preuves. Le texte XLS/XLSX local devient indexable. Le parcours DOCX a été testé de bout en bout avec un fichier OOXML synthétique sous Node et Chromium ; les formats `.doc` et les erreurs DOCX restent sans segments indexables. Les fichiers Word réels variés restent non validés ; l'OCR natif sur tablette a depuis été validé sur une image et un PDF scanné fictifs (voir la validation du 10 novembre).
- Détection exacte si les empreintes existent et suggestions incertaines par nom normalisé, sans fusion ; aucune empreinte systématique ni interface de revue.
- Corpus fictif de 7 cas (5 avec contenu vérifié, 2 métadonnées seules), 17 faits attendus/prédits, aucune erreur sur ce jeu ; une exécution a mesuré environ 71 ms et 1,08 Mo de delta mémoire. Ces mesures synthétiques ne prédisent pas la qualité en production.
- Validation : 279 tests Node réussis, build Vite réussi et 4 tests navigateur ciblés réussis : extraction DOCX, migration+retour arrière, confirmation de suppression et purge. La suite `data-inventory.spec.js` passe 8 tests sur 9 ; son unique échec est une attente de 4 cartes statistiques alors que l'interface en affiche 5. La navigation de faits persistés après redémarrage est couverte par un test Node ; la suite navigateur complète du projet n'a pas été exécutée.
- Le lot reste ouvert pour les critères non validés : essais sur un corpus représentatif de vrais fichiers, OCR natif sur appareils, classification/extraction générale, politique complète de conservation, et extension de la couverture et de l'évaluation avant toute revendication de qualité.

### Architecture et prototypes
- Correction du bloc de variables CSS pour rétablir la compilation de l'application.
- Cadrage de la cible multi-sources, scénarios fictifs, états et limites des sources, et proposition de contrat de connecteurs.
- Ajout de modules autonomes en mémoire : niveaux de couverture, découverte paginée fictive, modèle d'index avec provenance et preuves, rapprochement préservant les corrections, et recherche traçable avec contexte des sources.
- Adaptateur expérimental de métadonnées des fichiers déjà sélectionnés par Google Drive, sans extension des permissions ni raccordement au parcours de production.
- Session Drive expérimentale en mémoire reliant sélection explicite, rapprochement et recherche ; aucune persistance ni intégration à l'interface.
- Recherche expérimentale par nom dans les métadonnées locales et Drive déjà présentes dans l'application, avec source et limites explicites ; aucun nouvel accès Drive ni nouvelle persistance de l'index.
- Recherche expérimentale dans les segments de texte dont l'extraction est connue, avec extraits littéraux et couverture partielle ; provenance minimale enregistrée avec les nouveaux documents et vérifiée après redémarrage. Les anciens textes de provenance inconnue restent exclus.
- PDF Drive sélectionnés : recherche des seuls segments à texte incorporé avec provenance restaurable, sans nouvelle lecture Drive ; refus Web des PDF nécessitant l'OCR conservé. Tests avec client simulé et PDF synthétique sur une ancienne version avec compte réel ; format non précisé pour l'essai réel du parcours actuel. Cette entrée est historique ; l'OCR natif sur tablette a depuis été validé sur un PDF scanné fictif (voir la validation du 10 novembre).
- Affichage expérimental des fichiers présents par source, de leur couverture et des observations de session, sans prétendre vérifier l'accès aux originaux ni l'exhaustivité.
- Fiches de résultats multi-sources avec raisons, informations disponibles et accès à la copie textuelle ou au détail photo ; l'accès à l'original reste non vérifié et sa recherche est manuelle.
- Propositions expérimentales d'échéances sourcées à partir des segments fiables, du jour à 90 jours : preuve littérale et cas à vérifier, sans création d'alerte ni notification par ce parcours.
- Connecteur Drive Web expérimental pour la sélection explicite et la révocation, avec description des capacités et erreurs ; sélection, recherche après rechargement et un cas de révocation confirmés par l'utilisateur avec Google. Pas de découverte durable ni d'identité multi-comptes.
- Distinction de l'annulation et d'une sélection vide ; messages Drive visibles et révocation accessible même sans fichier, indépendamment de la suppression des copies. Recherche locale + Drive et persistance vérifiées avec réponses synthétiques.
- Parcours OneDrive personnel Web expérimental : connexion Microsoft, indexation volontaire et interruptible, progression et recherche des copies ; contenu TXT/Markdown et PDF borné, autres formats en métadonnées. L'utilisateur confirme l'indexation sur smartphone ; les formats et étapes exacts restent à préciser. Pas de synchronisation automatique ; la déconnexion locale ne révoque pas l'autorisation Microsoft.
- Prototypes de propositions d'échéances et d'extraction restrictive à partir de texte déjà extrait, sans création d'alerte.
- Tests fictifs ciblés. L'index expérimental est reconstruit en mémoire depuis les documents applicatifs ; aucune migration ni synchronisation des sources n'est annoncée.
- Validation du 9 novembre 2026 : 257 tests Node et build réussis ; indexation OneDrive et recherche après rechargement vérifiées dans un navigateur avec authentification et Graph simulés. L'utilisateur confirme l'indexation Google Drive et OneDrive sur smartphone ; les scénarios réels autres que le cas Google ci-dessous et la suite Playwright complète restent à confirmer.
- Cas passant Google Drive confirmé sur smartphone : révocation, copie conservée, purge complète Famili-IA et original préservé. Début du lot B : état des sources complété avec leur périmètre et leurs limites d'identité et d'actualisation.
- Initialisation OneDrive indépendante de Google Drive ; accès aux commandes OneDrive rétabli pendant la purge. Tests navigateur avec configurations fictives et bibliothèques Google indisponibles.
- Actualisation OneDrive contrôlée : revue par fichier des changements de nom ou de version, sélection décochée par défaut et confirmation avant remplacement. Les annotations photo utilisateur sont conservées ; les erreurs de lecture ou d'écriture gardent la copie précédente et signalent l'échec.
- Identité OneDrive : empreinte locale SHA-256 pseudonymisée du compte sur les nouvelles copies ; les comptes restent distincts après reconnexion, sans enregistrer l'identifiant MSAL en clair. Les copies historiques sans empreinte restent non attribuées et non actualisées.
- Les scans partiels conservent les copies déjà indexées et peuvent être relancés depuis la racine ; les erreurs et refus d'accès ne suppriment ni ne déclassent les copies. La purge attend l'arrêt du parcours et ne touche jamais aux originaux.
- Limites documentées : actualisation disponible uniquement pour OneDrive personnel ; pas de mise à jour automatique pour les imports locaux ou Google Drive, pas de suivi des suppressions/déplacements ni de reprise durable, et aucun contrôle de l'accès actuel aux originaux.
- Audit npm : risque élevé sur `xlsx` utilisé pour les imports de classeurs, et trois risques modérés dans l'outillage ; aucun correctif automatique appliqué.
- Dernière validation du lot B : 262 tests Node, build Vite et huit tests Playwright ciblés réussis avec comptes et réponses Graph synthétiques ; aucune connexion réelle pour ces tests. La suite Playwright complète n'a pas été exécutée.
- Début du lot E : premières étapes d'onboarding repensées, illustration recadrée, champs et choix du parcours clarifiés, premiers styles partagés et navigation au clavier améliorée. Démo guidée et recherche unifiée restent à réaliser.
- Logo officiel `assets/Logo.svg` utilisé sur la page de bienvenue de l'onboarding.
- Socle CSS partagé pour boutons et champs texte, utilisé dans l'onboarding et pour le rejeu depuis le profil ; première modale partagée pour les extraits documentaires. Les autres modales et vues restent à harmoniser.
- Modale de choix des sources harmonisée avec le socle et les icônes fournies ; l'entrée de démo auparavant inactive ouvre désormais directement la démo fictive isolée, sans importer de fichiers. Tests ciblés de la modale, des sélecteurs locaux et des états OneDrive simulés.
- Modale d'extrait : tests ciblés à 390, 768 et 1280 px, fermeture et focus. Deux tests de recherche étaient lancés avant l'initialisation de la base ou la fin de l'indexation en arrière-plan ; les attentes ont été corrigées. Les cinq tests de recherche et les trois tests de modale passent, ainsi que trois répétitions des deux scénarios corrigés.
- Démo de l'onboarding remplacée par trois exemples fictifs isolés, sans purge ni connexion ; rejeu depuis le profil sans effacement de la progression et tests de conservation des données. La visite guidée complète reste à construire.
- Démo fictive : premier guide facultatif en deux étapes, avec mise en évidence de la question et du résultat, progression après sélection, retour, passage et rejeu ; aucun accès ou écriture supplémentaire.
- Ajout d'un scénario fictif de contrat d'habitation à la démo, distinct de la garantie existante, avec provenance, échéance et absence de création d'alerte explicites.

# [15.4.e] - 2026-11-02 - Résultats expliqués et corrections locales Moments de vie

### 🖼️ Phase 15.4
- Les résultats exposent les filtres exacts, les dates de prise de vue/import, leur provenance, le contexte d'associations saisies et les données manquantes ou incertaines.
- Ajout d'un niveau de confiance explicable, fondé sur la provenance des champs (EXIF, saisie utilisateur, anciennes données) ; il décrit la qualité des sources, pas une probabilité statistique de pertinence.
- Possibilité de corriger les associations et la date locale de prise de vue ; une correction datée est marquée comme saisie utilisateur, conserve les métadonnées EXIF originales et peut être effacée.
- Les recherches sans résultat proposent d'accéder aux annotations des photos ; après une correction, la recherche en cours est rejouée localement.
- Tests de non-régression sur provenance incertaine, correction utilisateur, bornes de date, résultats absents et absence d'appel réseau. Aucune photo, coordonnée GPS ou requête n'est envoyée à un service externe.

# [15.4.d] - 2026-11-02 - Fiabilisation et indexation des imports locaux

### 📱 Import local
- Le bouton de scan de l'onboarding termine désormais l'onboarding et rend l'accueil accessible ; sur mobile, il ouvre le sélecteur natif multi-fichiers au lieu de scanner les dossiers privés de l'application.
- Le bouton « Dossier complet » ouvre le sélecteur de dossier sur ordinateur et propose une sélection multiple de fichiers sur mobile.
- Correction du gestionnaire manquant du bouton dossier, du double déclenchement du sélecteur dans la zone de dépôt et de la remise à zéro des sélections pour permettre de choisir à nouveau le même fichier.
- Suppression du plafond arbitraire de fichiers locaux ; les sélections sont indexées par lots en arrière-plan avec une progression et un bilan des erreurs.
- Les limites de taille par fichier restent inchangées ; la limite de 50 fichiers ne concerne désormais que les sélections Google Drive.

# [15.2.0] - 2026-11-02 - Recherche documentaire sourcée

### 🔎 Phase 15.2
- Constitution d'un corpus local fictif de sept documents et neuf requêtes avec synonymes, fautes de frappe, faits, ambiguïtés et absences de preuve.
- Remplacement du classement trop permissif par un classement local qui exige une correspondance des termes de sujet, pondère les métadonnées et utilise un dictionnaire de synonymes explicite.
- Réponses factuelles produites à partir du texte source, jamais du seul résumé ; chaque résultat expose son extrait, sa provenance et son niveau de correspondance.
- Abstention explicite quand le fait demandé ou une source vérifiable manque ; détection des réponses contradictoires pour demander une vérification plutôt que choisir arbitrairement.
- Affichage sécurisé des messages de recherche et de l'assistant avec `textContent`, sans interpréter le contenu des documents ou la question comme du HTML.
- Comparaison automatisée du lexical, du score par métadonnées et de l'approche hybride ; aucun modèle distant, embedding ni nouvelle dépendance n'a été ajouté. La recherche ne reçoit aucun quota ou verrouillage payant.
- Sur le corpus synthétique, l'approche hybride obtient précision@3 88,9 %, rappel@3 100 %, MRR 0,778, exactitude factuelle 100 %, abstention correcte 100 % et couverture des sources 100 %. Mesure indicative sur données fictives uniquement.

# [15.3.d] - 2026-11-02 - Confidentialité des métadonnées photo

### 📷 Phase 15.3
- Intégration du parseur EXIF `exifr` pour une extraction locale et limitée des métadonnées JPEG/PNG.
- Ajout du consentement distinct GPS, désactivé par défaut ; son retrait supprime les coordonnées déjà enregistrées, sans modifier les photos originales.
- Exclusion des coordonnées GPS des exports JSON/PDF par défaut ; les aperçus restent textuels et ne réembarquent pas les EXIF.
- Ajout de diagnostics pour les métadonnées absentes, invalides et les erreurs d'extraction, avec conservation du fichier importé.
- Tests du mapping EXIF, du consentement GPS et de l'expurgation des exports ; fixtures et mesures de corpus complétées en 15.3.e.

# [15.3.e] - 2026-11-02 - Fixtures et mesures EXIF

### 📷 Phase 15.3
- Ajout de fixtures JPEG EXIF et de tests d'extraction réelle couvrant dates avec/sans fuseau, orientation, dimensions, GPS avec consentement, métadonnées absentes, valeurs malformées, JPEG/PNG invalides et limites de 10 Mio.
- Correction de l'import `exifr` pour Node et lecture unique des octets en mémoire, utilisés aussi pour le hash, afin d'éviter `FileReader` et une copie de fichier supplémentaire ; extraction GPS uniquement avec consentement.
- Ajout de `npm run benchmark:photo-exif` et d'une page de benchmark navigateur (`/tests/photo-exif-browser-benchmark.html`) pour mesurer temps, couverture attendue et mémoire sur les fixtures synthétiques, les images de démonstration et le corpus local.
- Analyse de 15 photos réelles issues de trois groupes d'appareils : dates 15/15, orientations 15/15, offsets explicites 5/15, dimensions et modèle/appareil 10/15, zéro diagnostic. Aucun GPS n'a été lu.
- Limite d'import et d'extraction photo portée de 1 à 10 Mio pour inclure ces exemples ; le chargement des fichiers sélectionnés est séquentiel afin de borner les buffers temporaires. Le corpus personnel est ignoré par Git.
- Mesures indicatives consignées dans l'audit ; le profilage sur mobiles reste hors périmètre de cette validation.

# [15.4.d] - 2026-11-02 - Recherche déterministe Moments de vie

### 🖼️ Phase 15.4
- Ajout d'une recherche locale sur les seules métadonnées de prise de vue/import et les associations explicitement saisies : membres, événements et lieux manuels.
- Classement déterministe des résultats par date de prise de vue la plus récente, puis date d'import et identifiant stable ; les dates absentes restent à la fin.
- Ajout de l'interface de recherche dans « Vos données », avec état de clarification, absence de résultat, critères retenus, dates affichées sans conversion de fuseau et accès à l'aperçu du fichier.
- Évaluation sur les 12 requêtes synthétiques : précision@5 100 %, rappel@5 98,15 %, MRR 100 %, clarification 100 % et abstention 100 %. Le rappel est une moyenne par requête ; un cas comporte six résultats pertinents, dont cinq visibles à la limite @5.
- Aucun embedding, modèle sémantique, index vectoriel ou dépendance supplémentaire n'est ajouté. Aucun média, GPS, contenu de photo ou requête n'est envoyé à un service externe.
- Les performances sur appareils Android/iOS cibles et le coût mémoire d'une photothèque réelle restent à mesurer avant toute décision d'ajouter un modèle.

# [15.4.c] - 2026-11-02 - Associations photo volontaires

### 🖼️ Phase 15.4
- Ajout d'une date de naissance facultative au formulaire des membres de famille, avec validation stricte des dates calendaires et stockage local dans les fiches existantes.
- Ajout d'une action « Associer » à l'inventaire des photos pour sélectionner explicitement des membres et saisir des événements et lieux ; les annotations versionnées conservent une provenance utilisateur.
- Les membres associés à une photo sont vérifiés contre les membres existants ; les doublons d'événements sont normalisés et les entrées invalides signalées.
- La suppression d'un membre retire ses associations photo tout en conservant les autres annotations.
- Aucune détection de visage, identification automatique ou inférence d'identité n'est exécutée ; les données et images ne sont pas envoyées à un service externe.

# [15.4.b] - 2026-11-02 - Interprétation locale des requêtes Moments de vie

### 🖼️ Phase 15.4
- Ajout d'un interpréteur local déterministe qui convertit les requêtes en filtres structurés et expose, pour chaque filtre, sa provenance textuelle et sa règle d'interprétation.
- Distinction explicite entre dates de prise de vue (date locale, sans conversion d'un fuseau inconnu), dates d'import et dates de naissance ; les âges sont calculés depuis la date de naissance du membre avec borne anniversaire de fin exclusive.
- Résolution des membres, lieux saisis par l'utilisateur et événements à partir de catalogues fournis localement ; les noms ambigus, saisons sans année, âges sans date de naissance et requêtes non interprétables demandent une précision.
- Tests des 12 requêtes annotées, des filtres exacts, des années de naissance distinctes des années de prise de vue, des anniversaires bissextiles et des dates invalides.
- Aucun média, GPS ni requête n'est envoyé à un service externe ; la recherche déterministe est décrite en 15.4.d.

# [15.4.a] - 2026-11-02 - Jeu d'évaluation Moments de vie

### 🖼️ Phase 15.4
- Définition d'un corpus d'évaluation entièrement synthétique de 12 photos annotées et 3 profils fictifs, avec métadonnées de prise/import, personnes volontairement associées, événements et lieux saisis manuellement.
- Ajout de 12 requêtes annotées couvrant personne, période, âge et borne anniversaire, lieu, événement, fuseau inconnu, date d'import distincte, ambiguïté et absence de résultat.
- Fixation des cibles de qualité pour les prochaines étapes : précision@5 ≥ 90 %, rappel@5 ≥ 90 %, MRR ≥ 0,85, exactitude des filtres calendaires/âge à 100 %, clarification et abstention correctes à 100 %.
- Aucun média réel, GPS ou donnée personnelle n'est inclus ; le jeu ne suppose aucune reconnaissance faciale.

# [15.1.0] - 2026-11-02 - Fiabilisation des alertes

### 🔔 Phase 15.1
- Extraction d'échéances à partir de libellés explicites, dates françaises validées et conservation de l'extrait justificatif ; les dates ambiguës ou invalides ne déclenchent pas d'alerte automatique.
- Centralisation des seuils par type de document, gestion des échéances dépassées et suppression des doublons lors des synchronisations IndexedDB.
- Ajout des statuts d'alerte actifs, ignorés et terminés, avec réactivation ; affichage de la preuve textuelle issue du document.
- Correction manuelle d'une échéance depuis son alerte, avec confirmation explicite, preuve éditoriale et nouvelle synchronisation.
- Préférences locales des notifications : désactivation par catégorie, plafond quotidien, plages silencieuses, report d'une journée ou d'une semaine et réactivation anticipée.
- Les notifications navigateur ne sont demandées qu'après action utilisateur, sont dédupliquées par échéance et n'affichent pas le titre ou le contenu du document. Elles sont vérifiées tant que l'application est ouverte.
- Vérification de la qualité sur huit cas fictifs annotés : précision 100 %, rappel 100 %, preuves 100 %, zéro doublon et zéro répétition au second passage. Ce résultat synthétique ne prédit pas la qualité en production.
- Étude des contraintes Web/PWA, iOS et Android ; les notifications locales planifiées et les notifications push distantes restent des évolutions distinctes, non activées par cette étape.
- Ajout de tests sur les dates, seuils, sources, types de documents, préférences, reports, transitions de statut et métriques du corpus fictif.

## [14.0.7] - 2026-11-02 - Suppression sûre et filtres unifiés

### 🔒 Phase 14
- **14.3.a** : Ajout d'une confirmation explicite avant purge d'IndexedDB et des données familiales locales ; les scans en cours sont arrêtés avant la suppression et les fichiers sources restent intacts.
- Les erreurs de purge et de révocation Google sont signalées à l'utilisateur ; la suppression entraîne un rechargement propre de l'application.
- **14.3.b** : Rétablissement des chips visibles de type/provenance dans la recherche et centralisation de leurs règles avec l'inventaire ; maintien des anciens liens de filtres partageables par URL.
- Ajout de tests sur la confirmation, la purge IndexedDB, la préservation des exemples et le filtrage combiné.

---

## [14.0.6] - 2026-11-02 - Indicateurs de l'inventaire de données

### ✨ Phase 14
- **14.2.b** : Ajout de badges distincts pour le type de document, sa provenance et sa couverture d'indexation.
- L'état différencie le texte indexé des documents disponibles uniquement par leurs métadonnées, sans présenter les métadonnées seules comme une indexation complète.
- Ajout de tests unitaires et navigateur pour les indicateurs et leur affichage responsive.

---

## [14.0.5] - 2026-11-02 - Identité monochrome noir et blanc

### 🎨 Interface
- Adoption d'une palette de marque noire et blanche, avec des dégradés discrets sur les surfaces et les éléments principaux.
- Harmonisation du panneau « Gestion des données » avec les surfaces monochromes, tout en conservant le bouton de suppression en rouge.
- Conservation des couleurs sémantiques pour les alertes, erreurs et états fonctionnels.
- Mise à jour des fallbacks de couleur, de la charte UI et de la maquette mobile.

---

## [14.0.4] - 2026-11-02 - Refonte visuelle de « Vos données »

### 🎨 Phase 14
- **14.2.a** : Recomposition de la page avec en-tête éditorial, repère de confidentialité, synthèse en cartes, filtres hiérarchisés, inventaire et panneau d'actions distinct.
- Mise en cohérence des tokens CSS partagés avec la palette de marque teal et ajout de tokens de surfaces réutilisables.
- Adaptation responsive : grille de compteurs mobile, filtres défilants, lignes de fichiers réorganisées et panneaux empilés.
- Validation visuelle desktop/mobile, cibles tactiles de 44px et absence de débordement horizontal sur petit écran.
- Mise à jour de la charte UI et de la maquette mobile.

---

## [14.0.3] - 2026-11-02 - Filtres URL de l’inventaire

### ✨ Phase 14
- **14.1.c** : Les filtres de type et catégorie de « Vos données » sont appliqués à l’inventaire et reflétés dans le hash `#/vos-donnees`.
- Prise en charge des anciens liens `type=document&category=Facture`, des ouvertures directes/rafraîchissements et du retour navigateur.
- Ajout de tests unitaires de filtrage et d’un test navigateur couvrant les filtres et l’historique.

---

## [14.0.2] - 2026-11-02 - Inventaire unifié des documents

### ✨ Phase 14
- **14.1.b** : La vue « Vos données » réunit les fichiers ajoutés localement, les fichiers Google Drive sélectionnés et les documents fictifs utilisés en l'absence de fichiers ajoutés.
- Les documents sont dédoublonnés par identifiant, les compteurs par provenance reflètent l'inventaire et chaque ligne permet d'ouvrir l'aperçu du document.
- Ajout de tests ciblés sur la fusion et la classification des sources.

---

## [14.0.1] - 2026-11-02 - Consolidation des interfaces de gestion des données

### ✨ Phase 14
- **14.1.a** : Remplacement de la liste de fichiers redondante dans l'écran Importer par un accès à l'inventaire central « Vos données ».
- Mise à jour de la maquette mobile pour refléter le parcours unifié de consultation et de gestion des fichiers.
- Confirmation de la suppression antérieure de la vue `documents-list` dans le cadre de la phase 11.3.g.

---

## [13.2.1] - 2026-11-01 - Correctif Critique Onboarding Mobile

### 🐛 Corrections Critiques
- **Correctif Mobile HTTP (13.2.b.9)** : Résolution complète du blocage de l'onboarding sur smartphone en environnement HTTP (développement local).
  - **Race Condition `activeView`** : Initialisation immédiate en parsant `window.location.hash` dès le chargement (ligne ~1310) au lieu d'un hardcode à `"accueil"`, éliminant les différences de timing entre desktop et mobile.
  - **Blocage `initState()`** : Ajout d'un timeout de 5 secondes avec `Promise.race()` pour éviter le freeze infini causé par `crypto.subtle` undefined en HTTP mobile (ligne ~340).
  - **Fallback `crypto.subtle`** : Détection de disponibilité de `crypto.subtle` dans `crypto.js` avec stockage en clair automatique si indisponible (HTTP mobile), évitant le crash au démarrage.
  - **Amélioration CSS Mobile** : Z-index augmenté à 2000, ajout de `touch-action: manipulation`, `min-height: 44px` sur boutons, media query `@media (max-width: 600px)` complète pour optimiser l'affichage et la réactivité tactile.

### 📚 Documentation & Anti-Régression
- **Architecture Technique** : Création de `docs/ONBOARDING_ARCHITECTURE.md` (400+ lignes) avec diagrammes Mermaid, historique des régressions, checklist de validation.
- **Skill de Protection** : Nouveau skill `.claude/skills/onboarding-guard.md` avec déclenchement automatique, règles de protection absolues, templates de commit safe.
- **Rapport de Résolution** : Mise à jour complète de `PROMPT_CORRECTIF_ONBOARDING_MOBILE.md` avec causes racines, corrections détaillées, tests de validation.

### ✅ Tests Validés
- ✅ Premier lancement mobile HTTP (192.168.x.x:5179) - Wizard s'affiche en < 2s
- ✅ Navigation entre étapes (0→1→2) - Validation bloquante prénom/ville fonctionnelle
- ✅ Mode Démo - Injection documents + visite guidée + retour étape 3
- ✅ Persistance localStorage - Pas de ré-affichage après completion
- ✅ Console mobile - Aucune erreur JavaScript

### 🔧 Fichiers Modifiés
- `app.js` : Initialisation activeView, timeout initState, logs debug enrichis
- `crypto.js` : Détection crypto.subtle, fallback stockage en clair
- `styles.css` : Z-index 2000, touch-action, media query mobile complète
- `docs/ONBOARDING_ARCHITECTURE.md` : Nouveau (documentation complète)
- `.claude/skills/onboarding-guard.md` : Nouveau (skill de protection)

### 📊 Impact
- **Avant** : Onboarding bloqué sur 100% des smartphones en HTTP (freeze infini)
- **Après** : Onboarding fonctionnel sur desktop ET mobile (HTTP/HTTPS)
- **Métrique** : Temps d'affichage mobile < 2s (vs ∞ freeze avant)

---

## [13.2.0] - 2026-11-01 - Phase 13 : Refonte Complète du Onboarding (Expérience "Magique")
### 🚀 Nouvelles Fonctionnalités & Refonte
- **Refonte du flux d'accueil (13.1)** : Remplacement de l'accueil statique par un parcours "Wizard" (3 étapes) structuré pour expliquer la souveraineté numérique (0 serveur) et collecter les informations minimales (prénom, ville) pour la personnalisation du foyer.
- **Mode Démo Interactif (13.2)** : Implémentation d'un mode de démonstration instantané ("Explorer la démo") avec injection automatique de documents fictifs.
- **Visite Guidée Automatisée (13.2.c)** : Parcours interactif automatisé (6 étapes : Recherche, Maison, Alertes, Import, Famille, Vos données) pour présenter les fonctionnalités clés sans clic utilisateur initial.
- **Enrichissement Pédagogique (13.2.c.5)** : Ajout d'explications contextuelles détaillées lors de la visite guidée (toasts pédagogiques).

### 🛠 Corrections et Améliorations
- **Validation Onboarding** : Ajout d'une validation bloquante (avec toast) sur l'étape 2 (nom/ville).
- **Personnalisation** : Personnalisation dynamique du titre de l'étape 3 avec le prénom de l'utilisateur.
- **Flux de retour** : Redirection automatique vers l'étape 3 du wizard à la fin du tour de démonstration.
- **Correction UX** : Correction de fautes d'orthographe (13.2.b.5), bannissement des émojis au profit des icônes SVG.

---


### 🚀 Nouvelles Fonctionnalités & Polish (Phase 11.3)
- **Gestion du retour arrière (11.3.f)** : Implémentation d'une gestion robuste de l'événement `popstate` dans `app.js` pour permettre un retour arrière propre dans l'historique de navigation après la consultation de documents par filtres.
- **Nettoyage définitif (11.3.g)** : Suppression définitive de l'ancienne vue de liste redondante (`documents-list`) de `index.html`, désormais entièrement remplacée par la vue unifiée "Vos données".

### 🛠 Corrections et Améliorations
- Consolidation du routage par hachage (`parseHash` / `showView`) pour éviter les états orphelins lors de la navigation arrière.
- Validation du build complet du projet (Vite).

---

## [10.0.0] - 2026-10-28 - Phase 10 : Optimisation Mobile & Revue Documentaire
### 🚀 Nouvelles Fonctionnalités
- **Revue Documentaire (Phase 10.4)** : Refonte structurelle complète, migration vers `/docs/`, création de `document-parser.js`, suppression des redondances, mise en place du processus de maintenance (CI, lint, revues PR).
- **Intelligence Contextuelle (Phase 10.5)** : Moteur `document-parser.js` pour extraction structurée métadonnées (Type/Fournisseur/Date/Montant/Catégorie) sur fichiers locaux (PDF, DOCX, XLSX, TXT). Prise en charge Facture, Garantie, Assurance.
- **Recherche Sémantique (Phase 10.6)** : Similarité pondérée (Provider 40%, Type 20%, Catégorie 20%, Tags 10%, Date 10%) + règles de rebond (Facture ↔ Garantie). Intégration `search-utils.js`.
- **Assistant Proactif (Phase 10.7)** : Alertes automatiques à l'import/démarrage (Seuils: Garantie 60j/15j, Assurance 30j, Facture 30j/7j). Moteur `alert-engine.js`. Intégration UI transparente.

### 🛠 Corrections et Améliorations
- **Architecture Documentaire** : Migration schémas Mermaid `/docs/architecture/mermaid/`, centralisation `AUTH_LOCALE_DOC.md` → `docs/architecture/integration.md`.
- **Nettoyage** : Suppression fichiers temporaires `projets/famili-ia/plans/`.
- **Checklist Anti-Régression** : Mise à jour `CLAUDE.md` et `DEVELOPPEMENT_PLAN.md`.

### 📦 dépendances
- Aucune dépendance externe ajoutée (traitement "No-AI" / local).

---

## [0.9.0] - Phase 9 : Homogénéisation UI, Polish & Gestion des Membres
### 🚀 Nouvelles Fonctionnalités
- **Optimisation Import & Navigation (Phase 9.17 / 9.18)** :
  - Unification du bouton de capture (fusion "Prendre une photo" et "Scanner") (9.17.c).
  - Rétablissement du support des formats `.docx`, `.xlsx`, `.xls` dans le filtre d'importation (9.18.c).
  - Implémentation d'une navigation contextuelle fonctionnelle avec transmission de `docId` permettant d'ouvrir directement les documents depuis le Dashboard, les Alertes et la vue Famille (9.18.d).
- **Gestion des Membres (Phase 9.6)** :
  - Refonte de la gestion des membres de la famille avec une modale dédiée et centralisée ("Gérer les membres et accès").
  - Intégration complète du CRUD (Création, Lecture, Modification, Suppression) pour les proches et invités.
  - Épuration visuelle de la liste des membres dans la vue Famille principale.
- **Logo Officiel (Phase 9.5)** :
  - Intégration du logo officiel SVG Famili-IA dans le header et la vue de recherche.

### 🛠️ Correctifs et Améliorations UI
- **Conformité Charte Graphique & Modales** :
  - Mise à jour des boutons de modales (Maison, Membres) pour utiliser les classes CSS uniformes du design system (`primary-button`, `secondary-button`, `danger-button`).
  - Correction de la fermeture par la croix (`×`) de la modale de gestion des équipements domestiques (`#close-equipment-dialog`).
  - Correction d'une erreur de taille de clé AES (`DataError: AES key data must be 128 or 256 bits`) dans `crypto.js` en utilisant une clé 256 bits de 32 octets.
  - Correction d'un import manquant (`deleteFamilyMember`) dans `app.js`.

## [0.6.0] - Phase 8 : Sécurisation & Vie privée
### 🚀 Nouvelles Fonctionnalités
- **Consentements (Phase 8.3)** : Ajout d'une structure de préférences de confidentialité (`privacy`) dans l'état utilisateur pour gérer les consentements (télémétrie, partage de données).
- **Journalisation (Phase 8.3)** : Implémentation d'un système de logs d'accès (`access_logs`) dans IndexedDB pour assurer une traçabilité sécurisée des actions.
- **Purge Sécurisée (Phase 8.2)** : Ajout d'une fonctionnalité de réinitialisation complète des données (`resetState` et `purgeDatabase`) permettant de vider l'ensemble des bases IndexedDB proprement.

### 🛠️ Correctifs et Améliorations
- **Nettoyage Codebase** : Résolution de l'erreur syntaxique `Identifier 'purgeDatabase' has already been declared` causée par une duplication de fonction dans `db.js`.
- **Tests** : Ajout d'une suite de tests (Phase 8) validant la logique de chiffrement, la gestion des consentements et la purge de la base de données.

### Sécurité & Corrections (Session actuelle)
- **Chiffrement dynamique (8.1)** : Remplacement de la clé AES-GCM codée en dur par une clé générée dynamiquement et stockée dans IndexedDB, éliminant la vulnérabilité de clé statique.
- **Export PDF (8.2)** : Implémentation d'un générateur de rapport PDF léger sans bibliothèque externe, permettant l'export des données vers `famili-ia-data.pdf`.
- **Gestion des consentements (8.3)** : Ajout d'options de télémétrie anonyme et de partage de données dans la vue Profil, persistant via `state.updatePrivacyConsent`.
- **Correction layout Données** : Remise en place correcte de la section `view-vos-donnees` dans `<main class="main-content">`, résolvant l'affichage en décalé par rapport à la sidebar.
- **Correction Vite** : Débogage et correction de l'erreur de syntaxe JavaScript bloquant le démarrage de l'application (`app.js` ligne 2161).

### 🛠️ Correctifs et Améliorations
- **Alignement Design (Étape 5.30)** :
  - Centrage du titre et de l'intro sur l'écran "Recherche IA" conformément aux maquettes.
  - Nettoyage de l'interface principale de recherche (suppression des filtres redondants déplacés dans l'écran dédié).
  - Élimination des doublons de la notice de sécurité.
  - Mise en conformité de la charte graphique (`CLAUDE.md`) pour la fenêtre modale de choix des sources.
- **Régression Navigation & Layout** :
  - Restructuration du DOM (`index.html`) et du CSS Grid (`styles.css`) pour rétablir la disposition côte à côte de la sidebar et du contenu principal, résolvant les problèmes de navigation.
  - Correction d'une erreur JavaScript (`TypeError`) empêchant l'initialisation des écouteurs d'événements après le nettoyage de la vue de recherche.

## [0.4.0] - Phase 4 : MVP Privé & Accès Local
### 🚀 Nouvelles Fonctionnalités
- **Accès Système Natif** : Intégration du plugin `@capacitor/filesystem` pour accéder aux dossiers de l'appareil sur Android et iOS.
- **Indexation Locale** : Capacité d'extraire et d'indexer le texte des fichiers stockés localement (PDF, TXT).
- **Recherche Unifiée** : Fusion des résultats provenant de Google Drive et du stockage local dans un seul moteur de recherche.

### 🛠️ Améliorations Techniques
- **Gestion des Permissions** : Implémentation des demandes de permissions système pour le stockage externe.

## [0.1.0 - 0.3.0] - Phases Initiales : MVP Cloud
### 🚀 Nouvelles Fonctionnalités
- **Intégration Google Drive** : Implémentation de l'OAuth et du Picker Drive (scope `drive.file`).
- **Moteur de Recherche de Base** : Recherche textuelle immédiate en mémoire pour les fichiers cloud.
- **Extraction PDF** : Intégration de `pdfjs-dist` pour la lecture des documents PDF.

---

## 🛡️ Principes de Privacy (Maintenus)
- **Zéro Serveur** : Aucune donnée n'est envoyée vers un serveur externe.
- **Stockage Éphémère** : L'indexation est réalisée en mémoire pour la session utilisateur.
- **Contrôle Total** : L'utilisateur peut purger ses données à tout moment.