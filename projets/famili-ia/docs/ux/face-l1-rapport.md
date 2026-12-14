# Rapport Face-L1 — Positionnement, démonstration, automatisation, correction et diffusion

**Date : 15 décembre 2026.** Phase 7ter. Lots Face-L1A à Face-L1E. Complète [UX-L5](./ux-l5-rapport.md). Hors périmètre respecté : aucun modèle modifié, aucun seuil recalibré, aucune campagne de faisabilité, rien sur RevenueCat, Google Play ou C-03B.

**Principe produit retenu (décision de pilotage du 15 décembre 2026) :** Famili-IA identifie automatiquement les membres lorsque le niveau de confiance est jugé suffisant et conserve des mécanismes de contrôle, de correction, de révocation et de transparence. L'utilisateur n'est pas un opérateur de contrôle qualité.

**Garde-fous qui restent en vigueur :** traitement local (FACE-001/002), accord avant chaque analyse (FACE-003), aucun mineur ni donnée de mineur (FACE-009/018), pas de persistance Web (FACE-012), écriture automatique bloquée par `FACE_AUTOMATIC_ASSOCIATIONS_QUALIFIED = false` tant qu'une décision documentée et une preuve ne le lèvent pas (FACE-015/026).

## État factuel sur lequel s'appuie la stratégie

| Fait | Source |
| --- | --- |
| Le moteur décide déjà d'un statut par visage : « candidat » (similarité ≥ 0,75 et marge ≥ 0,10 sur le deuxième), « ambigu » ou « inconnu » ; seuils **provisoires, non calibrés** | `face-matching.js`, `face-experimental-config.js` |
| L'écriture automatique est prévue (`face-match-review.js`) mais **non branchée** au coffre et protégée par une constante à `false` | `face-match-review.js`, FACE-026 |
| La version d'évaluation affiche les 1 à 3 meilleurs candidats même lorsque le statut est « inconnu » ou « ambigu » ; l'association n'est écrite qu'après clic | `face-experimental-integration.js` |
| Mesures sur 26 photos réelles (Tab A8 et Pixel 10a, identiques) : 33 visages ; premier candidat correct pour les 26 couples photo-personne annotés ; 4 photos dont le premier candidat est hors annotation (visages de personnes non enrôlées ou erreurs) | [rapport d'activation](../validation/face-activation-controlee-rapport.md), [Face-L0](../validation/face-l0-rapport.md) |
| Vitesse sur Pixel 10a : ≈ 0,71 s par photo, ≈ 5 s par référence, stabilité satisfaisante sur 3 minutes | [Face-L0](../validation/face-l0-rapport.md) |
| **Lacune** : les scores par visage n'ont pas été conservés ; la part de visages qui franchirait les seuils (et le taux d'erreur à ces seuils) n'est pas connue | cette campagne |

Conséquence : les **niveaux et conditions** ci-dessous sont des règles de décision ; les **valeurs numériques des seuils** relèvent d'une décision du responsable (FACE-011) et ne sont pas fixées ici.

## Face-L1A — Positionnement produit

### Inventaire des messages

| Message | Où | Verdict | Action |
| --- | --- | --- | --- |
| « Pas encore disponible dans cette version : aucune photo n'est analysée » | Paramètres › Identification, Expérimental, scène de la visite guidée, prototype | **Partiellement exact → devenu trompeur** pour une capacité validée sur appareil | **Remplacé** par « Identification locale disponible dans la version d'évaluation ; cette version ne l'inclut pas… » |
| Pastille « À venir » | Paramètres | Trop prudent | **Remplacée** par « Version d'évaluation » |
| Pastille « Bêta » (prototype) | Prototype Prisme Aurore | Inexact (la fonction n'est pas diffusée) | **Remplacée** |
| « Contenus rapprochés, que vous pouvez corriger ou supprimer » | Démo (scène 4), prototype | Contradictoire (aucun rapprochement automatique) | **Remplacé** par « Famili-IA propose, vous confirmez ou corrigez » |
| « Le portrait sert à reconnaître vos proches… » | Mémoire familiale | Contradictoire avec « portrait ≠ référence » | **Corrigé** |
| « Version d'essai » | Panneau, accord, état | Vocabulaire à aligner | **Remplacé** par « Version d'évaluation » |
| « Références faciales », « Association faciale seule » | Messages de fusion/suppression, badge Recherche | Jargon | **Remplacés** |
| « Indexation / Associations de visages » | Boîtes de dialogue | Jargon | À reprendre au lot d'implémentation |
| « Aujourd'hui, indiquez vous-même les personnes… » | État dans le build standard | Exact et utile | Conservé |

### Vocabulaire retenu

| Expression | Sens |
| --- | --- |
| **Identification assistée** | Famili-IA propose, l'utilisateur confirme, corrige ou retire (comportement du build d'évaluation) |
| **Identification locale** | Précision systématique : analyse exécutée sur l'appareil, rien n'est transmis |
| **Disponible dans la version d'évaluation** | Statut officiel tant que la diffusion n'est pas décidée |
| **Analyse exécutée sur l'appareil** | Formulation de la confidentialité ; remplace « traitement biométrique » |
| **Identifiée par Famili-IA** / **Corrigée** / **Saisie par vous** | Provenances |

Règles : ne jamais dire « reconnaissance faciale », « infaillible », « précis à X % » ; ne jamais annoncer « automatique » tant que l'écriture automatique n'est pas activée ; toujours accompagner d'un message sur la correction et le retrait quand la fonction est présentée comme un bénéfice.

## Face-L1B — Démonstration et visite guidée

### Message cible

« Famili-IA retrouve vos proches dans vos souvenirs, directement sur votre téléphone. Vous gardez la main : vous corrigez ou retirez quand vous voulez. »

### Plan de révision (conception ; seule la scène 4 a été corrigée dans ce lot)

| Surface | Contenu cible |
| --- | --- |
| Visite guidée, scène « Identification » | Portrait d'un membre, « Famili-IA propose, vous confirmez ou corrigez », chronomètre illustratif « ≈ 0,7 s par photo sur un Pixel 10a (mesure d'évaluation) », garanties : local, accord avant chaque analyse, correction, retrait. État : « Disponible dans la version d'évaluation ». |
| Visite guidée, scène Famille | Ajouter « Identification : référence prête » sous une carte de membre |
| Visite guidée, scène Recherche | Exemple « photos de Lou » avec pastilles « Saisie par vous » et « Identifiée » |
| Démonstration (build d'évaluation) | Parcours réel : référence, analyse d'un petit lot, résumé « identifiées / à relire », une correction, un retrait |
| Écran Famille | Voir UX-L5A (état par membre, section Identification, « Dernière analyse ») |
| Écran Recherche | Voir UX-L5C (pastilles de provenance, filtre, couverture) |

Contraintes d'honnêteté : toute vitesse est donnée comme mesure d'évaluation avec appareil et échantillon ; aucun taux de réussite n'est annoncé ; chaque scène rappelle correction, retrait, conservation locale et contrôle utilisateur ; aucune présentation ne suggère que tous les appareils vont aussi vite (la Tab A8 est ≈ 3 fois plus lente).

## Face-L1C — Stratégie d'automatisation

### Pourquoi la validation photo par photo ne tient pas

Pour 1 000 photos et 4 personnes, la confirmation une à une représente des centaines d'actions. À 0,7 s de calcul par photo, le temps humain domine largement le temps machine : l'expérience cible exige que l'effort utilisateur soit proportionnel au **nombre de personnes** et au **nombre d'incertitudes**, pas au nombre de photos.

### Modèles comparés

| | A. Tout validé manuellement | B. Automatique au-dessus d'un seuil élevé, le reste ignoré | C. Automatique avec correction ultérieure | D. Automatique par paliers + relecture groupée + frein |
| --- | --- | --- | --- | --- |
| **Principe** | Chaque proposition exige un clic | Seules les identifications très sûres sont écrites | Toute proposition « candidat » est écrite ; l'utilisateur corrige | Palier 1 (très sûr) écrit automatiquement ; palier 2 (plausible) proposé **par personne** ; palier 3 (ambigu) laissé inconnu ; annulation par analyse |
| **Avantages** | Aucune erreur écrite sans accord ; déjà implémenté | Peu d'erreurs visibles ; simple à expliquer | Couverture maximale, zéro effort | Peu d'actions (par personne, pas par photo) ; erreurs bornées ; réversible |
| **Inconvénients** | Inexploitable au-delà de quelques dizaines de photos | Beaucoup de photos non identifiées ; seuil à fixer finement | Les erreurs polluent la recherche tant que non corrigées ; confiance fragile | Plus complexe (3 paliers, annulation, frein) |
| **Complexité** | Faible (existante) | Moyenne (brancher l'écriture, 1 seuil) | Moyenne (écriture + correction en série) | Élevée (écriture, lot d'analyse, relecture groupée, suivi des corrections) |
| **Risques** | Abandon de la fonction | Faux sentiment de sécurité si seuil mal fixé | Fausses attributions à grande échelle, atteinte à la confiance, données personnelles erronées | Seuils mal choisis ; mitigés par le frein et l'annulation par analyse |
| **Expérience** | Corvée | Bonne si couverture suffisante | Rapide mais inquiétante | Fluide : « Famili-IA a fait le gros ; je relis par personne » |
| **Cohérence Famili-IA** | Excellente (prudence) mais ne tient pas la promesse | Bonne | Faible (preuve et vérifiabilité fragilisées) | Bonne : travail pour l'utilisateur, contrôle, réversibilité, transparence |

### Recommandation unique : modèle D

**Automatique par paliers, relecture groupée par personne, frein automatique et annulation par analyse.**

| Palier | Condition (règle ; valeurs à fixer par décision FACE-011) | Effet |
| --- | --- | --- |
| **1. Identifiée** | Statut « candidat » avec similarité ≥ seuil élevé **et** marge ≥ marge élevée **et** personne autorisée **et** référence de qualité suffisante **et** un seul visage de cette personne sur la photo | Association écrite automatiquement, marquée « Identifiée par Famili-IA », avec identifiant d'analyse |
| **2. À relire** | Statut « candidat » aux seuils de base mais sous le palier 1 | Pas d'écriture ; regroupé **par personne** : « Lou · 41 photos proposées » → « Tout confirmer », « Revoir », « Aucune » |
| **3. Inconnu** | « Ambigu », « sous le seuil », deux profils proches, visage multiple de la même personne, photo hors session | Rien n'est écrit ni affiché comme proposition |

Cas toujours réservés à l'humain : profils non autorisés ou retirés ; ambiguïté entre deux personnes ; plusieurs visages candidats au même profil sur une photo ; première analyse d'une personne dont la référence est unique (palier 1 désactivé tant qu'un contrôle d'échantillon n'a pas été fait) ; toute photo pouvant montrer un mineur (déclaration de l'utilisateur obligatoire).

**Mécanismes de confiance associés :**

1. **Contrôle d'échantillon à la première analyse d'une personne** : « Vérifiez 8 photos prises au hasard » (une seule fois, optionnel mais recommandé). Une erreur sur l'échantillon désactive le palier 1 pour cette personne jusqu'à une nouvelle référence.
2. **Frein automatique local** : si le taux de corrections d'une personne dépasse un plafond (à décider), le palier 1 est suspendu pour elle et l'utilisateur en est informé ; compteurs locaux uniquement, jamais transmis.
3. **Transparence** : résumé après chaque analyse (« 340 analysées · 212 identifiées · 41 à relire · 87 sans correspondance ») et historique des analyses.
4. **Réversibilité** : « Annuler cette analyse » supprime toutes les identifications automatiques de cette analyse ; les annotations manuelles ne sont jamais touchées.

**Activation par étapes, sans modifier les seuils maintenant :**

1. Tant que les seuils élevés ne sont pas décidés, le palier 1 reste **désactivé** et le produit fonctionne en paliers 2-3 : l'utilisateur relit par personne (au lieu de photo par photo). Cela réduit déjà fortement les actions sans écrire automatiquement.
2. Le palier 1 s'active après : décision du responsable fixant les valeurs ; levée documentée de `FACE_AUTOMATIC_ASSOCIATIONS_QUALIFIED` ; au moins une mesure sur le terrain conservant les scores par visage et les corrections (sans photo ni nom) pour vérifier le taux d'erreur aux seuils choisis.

**Pourquoi pas B ou C :** B laisse une grande part de photos non identifiées sans mécanisme pour les traiter ; C écrit à grande échelle des identifications dont le taux d'erreur n'est pas connu, ce qui est contraire à la préservation de la confiance. D est le seul qui combine peu d'actions, erreurs bornées et réversibilité.

### Mesures à prévoir (sans recalibrer)

Conserver pour chaque visage, localement et sans contenu : score, marge, statut, palier, résultat de relecture (confirmée, refusée, corrigée). Ces données servent au frein et à la décision FACE-011 ; elles ne quittent pas l'appareil.

## Face-L1D — Politique de correction

| Besoin | Comportement produit |
| --- | --- |
| **Corriger une personne mal identifiée** (une photo) | Depuis la photo ou « Photos de cette personne » : « Ce n'est pas [nom] » → choix de la bonne personne, ou « Personne de la famille » pour retirer sans remplacer. L'identification erronée est rejetée définitivement pour ce visage. |
| **Corriger une série** | Dans « Photos de cette personne › Identifiées » : sélection multiple (ou « Tout sélectionner ») → « Ce n'est pas [nom] » ; message de confirmation chiffré ; possibilité « Annuler » pendant 10 s. |
| **Annuler une série d'associations** | « Annuler cette analyse » (par identifiant d'analyse) ; ou « Retirer toutes les identifications de [nom] » depuis la fiche. Les annotations manuelles ne sont jamais supprimées. |
| **Relancer une analyse** | « Relancer pour [nom] » après ajout d'une référence ou correction ; les identifications corrigées et rejetées ne sont pas écrasées ; seules les photos non traitées ou « à relire » sont réévaluées, sauf choix « Tout recommencer ». |
| **Informer l'utilisateur** | Résumé après chaque analyse ; bandeau « 12 corrections cette semaine pour Lou : Famili-IA est plus prudente avec Lou » quand le frein agit ; historique des analyses dans Famille ; confirmation de chaque suppression (nombre d'éléments, rappel que photos et annotations restent). |

Règles : une correction prime toujours sur l'automatique ; une identification rejetée n'est jamais reproposée pour le même visage ; une personne retirée voit ses références, associations et rejets purgés (FACE-028) ; aucune correction n'est envoyée hors de l'appareil.

**Limites actuelles (à lever à l'implémentation) :** le coffre ne garde qu'un enregistrement par visage (un seul candidat refusé mémorisé) ; il n'existe pas d'identifiant d'analyse pour annuler un lot ; « corrigée » et « identifiée » ne sont pas distinguées dans l'enregistrement. Le schéma versionné du coffre devra évoluer pour les trois.

## Face-L1E — Stratégie de diffusion

| | A. Version d'évaluation uniquement | B. Activable dans les paramètres avancés | C. Visible par tous, signalée « en évaluation » | D. Intégration standard |
| --- | --- | --- | --- | --- |
| **Avantages** | Risque minimal ; essais ciblés ; retours rapides | Volontariat explicite ; exposition limitée ; retours à plus grande échelle | Découvrabilité, effet démonstration | Proposition de valeur complète ; une seule version |
| **Risques** | Aucun apprentissage large ; fonction invisible | Peu d'utilisateurs l'activent ; poids des modèles à fournir à l'activation | Attentes élevées, erreurs vues par des non-volontaires | Engagement sur la fiabilité, la conformité et le support à l'échelle |
| **Impact support** | Négligeable | Modéré (guide d'activation, retrait, erreurs) | Élevé | Très élevé |
| **Impact UX** | Aucun sur le standard | Entrée dans Paramètres ; parcours d'activation | Famille et Recherche montrent la fonction à tous | Famille, Recherche, visite guidée centrés dessus |
| **Impact produit** | Calibrage et mesures sur terrain restreint | Corpus d'usages réel pour FACE-011 | Demande de décision sur la distribution des modèles | Exige toutes les décisions ci-dessous |

**Prérequis communs avant B, C ou D :**

1. **Distribution des modèles** (≈ 38,9 Mo de poids plus environ 73 Mo de fichiers WASM dans le build, dont des variantes inutilisées) : décision explicite (inclus dans l'APK ou fournis à l'activation ; tout téléchargement est un transfert externe qui exige une décision propre, FACE-007).
2. **Décision des seuils** (FACE-011) et conservation locale des mesures pour le frein.
3. **Source de photos persistante** (FACE-032) : sans elle, il faut réimporter après chaque redémarrage, ce qui ruine l'automatisation à grande échelle.
4. **Garde par capacité d'appareil** : la Tab A8 est ≈ 3 fois plus lente, avec peu de marge mémoire ; limiter l'analyse aux appareils qualifiés ou l'exécuter en tâche annulable avec message clair.
5. **Validations restantes** : gates E.4/E.5/E.6, consentement et mineurs (validation juridique), qualification du coffre.
6. **Plateformes** : Android uniquement (le Web n'a pas de coffre persistant, iOS n'a pas de fournisseur).

### Recommandation de diffusion

**Option A maintenant, puis option B comme prochaine décision**, dans cet ordre :

1. **Maintenant (A)** : version d'évaluation Android pour les essais ; implémenter UX-L5 (fiche de membre, provenance, correction en série) et la relecture groupée (paliers 2-3).
2. **Prochaine décision (B)** : fonction activable dans Paramètres avancés, désactivée par défaut, dès que les prérequis 1 à 5 sont levés ; elle sert aussi de terrain pour la décision des seuils et l'activation du palier 1.
3. **C puis D** seulement après plusieurs semaines de retours sur B montrant un taux de correction acceptable ; C n'est pas recommandée avant : elle expose des non-volontaires à des erreurs d'un système non qualifié.

## Expérience utilisateur cible (synthèse)

1. J'ajoute mes proches dans Famille (portrait facultatif).
2. J'active l'identification pour chacun en autorisant sa référence, avec une photo où il est seul.
3. Je lance une analyse sur mes photos ; je donne mon accord pour cette analyse.
4. Famili-IA identifie ce dont elle est très sûre, me propose le reste par personne (« Lou · 41 photos : tout confirmer / revoir »), et laisse le doute de côté.
5. Je retrouve « les photos de Lou » dans Recherche ; je vois ce que j'ai saisi, ce qui est identifié et ce que j'ai corrigé.
6. Je corrige en un geste, y compris en série ; j'annule une analyse ; je retire une personne à tout moment.
7. Tout reste sur mon appareil, et Famili-IA me dit ce qu'elle a fait.

## Critères de sortie

| Critère | État |
| --- | --- |
| Place de l'identification définie | Oui : pilier de la proposition de valeur, d'abord en évaluation |
| Parcours Famille cohérent | Oui (UX-L5A) ; implémentation au lot suivant |
| Messages alignés sur l'état réel | Oui pour les messages en place (corrigés dans ce lot) ; démo détaillée à compléter à l'implémentation |
| Stratégie d'automatisation | Modèle D, activation par étapes, seuils à décider |
| Stratégie de correction | Définie ; évolutions de schéma identifiées |
| Stratégie de diffusion | A maintenant, B ensuite, prérequis listés |
| Expérience utilisateur cible documentée | Oui |

## Décisions demandées au responsable produit

> **Tranchées le 15 décembre 2026 (FACE-036)** : modèle D adopté ; écritures automatiques après qualification des seuils, qui ne sont pas définis ; campagne de mesure dédiée avant toute activation ; diffusion A puis B ; modèles hors du build standard tant que ces conditions ne sont pas satisfaites. La liste ci-dessous est conservée pour l'historique.

1. Valider le modèle D et son activation par étapes (palier 1 désactivé jusqu'à décision des seuils).
2. Fixer les valeurs des seuils élevés et le plafond de corrections du frein (FACE-011), ou demander la mesure terrain qui les éclaire.
3. Valider la stratégie de diffusion (A maintenant, B ensuite) et la décision de distribution des modèles.
