# Registre des décisions — reconnaissance faciale Famili-IA

**Version : 2.6 — 12 décembre 2026**
**Périmètre :** reconnaissance faciale Famili-IA uniquement. Ce registre est la
référence des statuts et décisions ; les protocoles et explications détaillés
restent dans les documents liés. Il ne vaut ni validation juridique, ni
qualification E.4, ni validation d'intégration E.5.

## Statuts

- **Décidée** : orientation produit confirmée ; son implémentation peut encore
  nécessiter validation et tests.
- **Proposée** : recommandation de conception, pas encore arbitrée.
- **À décider** : arbitrage produit ou technique requis avant l'étape indiquée.
- **Écartée** : ne pas implémenter dans le périmètre actuel ; réouverture seulement
  après nouvelle décision.
- **Validation requise** : vérification externe ou preuve technique nécessaire ;
  ne pas la présenter comme acquise.

## Registre

| ID | Décision ou contrainte | Statut | Conséquence et preuve attendue |
|---|---|---|---|
| FACE-001 | Aucun octet photo, recadrage, vecteur facial, donnée de profil ou résultat de rapprochement n'est transmis à Qwen ou à un service externe ; Qwen ne prend aucune décision d'identité. | Décidée | Maintenir l'isolation testée dans les chemins Qwen ; ajouter des tests de non-régression aux intégrations faciales. |
| FACE-002 | Le traitement facial est local par défaut ; aucune synchronisation ni export biométrique n'est prévu. | Décidée | Toute source cloud ou export facial nécessite une décision explicite distincte ; tester l'absence de requêtes externes pour le parcours local. |
| FACE-003 | L'utilisateur donne un accord explicite avant chaque indexation faciale ; cet accord est distinct de l'autorisation individuelle de chaque personne inscrite. | Décidée — produit | Implémenter deux contrôles distincts ; faire valider la portée et la valeur juridique avant données réelles. |
| FACE-004 | Pas d'identification automatique : absence ou ambiguïté reste « inconnu » ; une association persistante exige une confirmation humaine. | Remplacée par FACE-015 | Cette décision produit antérieure est conservée pour l'historique ; ne plus l'appliquer à la cible. |
| FACE-005 | YuNet 2023mar + SFace 2021dec est le candidat de travail E.4. | Candidat, non qualifié | Ne pas annoncer une qualité de production ; critères et test indépendant précèdent les propositions nominatives. |
| FACE-006 | EdgeFace n'est pas le candidat d'implémentation actuel, compte tenu de l'incertitude sur les droits de l'artefact exact. | Écartée pour le périmètre actuel | Réouverture uniquement après comparaison documentée et clarification des droits de l'artefact. |
| FACE-007 | ONNX Runtime Web/WASM est la base du prototype technique, pas une approbation de distribution. | Candidat, validation de distribution requise | Garder les artefacts hors du build produit jusqu'à décision de distribution et notices exactes. |
| FACE-008 | Seuls les gabarits de référence peuvent persister, dans un coffre local chiffré ; les vecteurs des photos analysées sont temporaires. | Décidée — produit ; conception technique ouverte | Aucun embedding dans `state.js`, les logs, exports ou synchronisations. FACE-031 autorise une persistance Android limitée au build de test dédié ; aucune activation standard ou production. |
| FACE-009 | Aucun produit-wide exclusion des mineurs n'est décidé si une procédure de consentement adaptée peut être établie. | Décidée — produit ; validation juridique requise | Aucun mineur dans le build de test : un profil majeur requiert un statut majeur ou une confirmation explicite du titulaire ; une date de naissance absente ne suffit pas à le bloquer. Aucune donnée réelle de mineur. |
| FACE-010 | Le plafond de photos source par tâche est de 500 Mo ; pas de plafond produit fixe de cinq photos Android. | Décidée — produit | Traiter progressivement, accepter les sélections successives et mesurer les budgets E.5. |
| FACE-011 | Les seuils de rapprochement, la tolérance FAR/FRR et la couverture minimale ne sont pas arrêtés. | À décider | Le propriétaire produit fixe les critères avant le test final E.4 ; aucun seuil ne doit être ajusté sur ce test. |
| FACE-012 | Android : clé AES-256 non exportable dans Android Keystore ; AES-256-GCM avec nonce aléatoire et contexte authentifié par entrée ; instantané chiffré dans `noBackupFilesDir`, sans récupération ni export. Persistance biométrique désactivée sur Web. iOS reste une cible future séparée. Décision du propriétaire, 7 décembre 2026. | Architecture Android décidée ; fournisseur prototype intégré uniquement au build de test FACE-031, non validé sur appareil ni en revue | Le fournisseur natif ne promet pas une clé matériellement protégée. La perte ou l'invalidation de la clé impose un nouvel enrôlement. Le raccordement n'autorise aucun traitement réel ni activation production ; les validations natives, sécurité et gates restent ouvertes. Une persistance Web exigerait une décision distincte. |
| FACE-013 | Première tranche locale seulement est recommandée ; la lecture faciale depuis des sources cloud n'est pas incluse par défaut. | Proposée | Toute extension doit examiner droits d'accès, scopes, information et tests réseau sans élargissement implicite. |
| FACE-014 | Une association faciale automatique doit pouvoir être distinguée d'une annotation indépendante lors d'un retrait. | Décidée (FACE-025, FACE-027) | Modèle séparé avec provenance « face-match » ; purge limitée à cette provenance. |
| FACE-015 | Les profils inscrits dont l'autorisation est active peuvent être associés automatiquement aux photos lorsque le rapprochement satisfait les critères ; aucune validation utilisateur photo par photo n'est requise. L'utilisateur peut consulter, corriger ou supprimer les associations après coup ; non-correspondance et ambiguïté restent sans attribution. | Décidée — produit ; qualification E.4 requise avant activation | Mettre à jour la cible produit sans présenter le comportement comme livré. Fixer et valider les seuils et mesures avant toute association réelle ; prévoir correction et retrait. Remplace FACE-004. |
| FACE-016 | Conserver localement un reçu minimal par décision : version de notice, horodatage, portée « indexation faciale locale » et acceptation/refus ; durée maximale 90 jours avec suppression automatique à échéance. | Décidée — produit ; validation juridique requise | Aucun identifiant de tâche, nom, photo, profil, gabarit ou signature dans le reçu. Le reçu n'autorise jamais une tâche ultérieure. |
| FACE-017 | À l'annulation/retrait pendant une tâche, ne démarrer aucune nouvelle photo ; laisser l'analyse en cours finir si nécessaire, supprimer ses temporaires, produire aucun résultat après la demande et marquer la tâche annulée. | Décidée — produit ; preuve d'intégration requise | Propager l'annulation aux frontières entre éléments ; le moteur en cours doit libérer ses buffers avant la clôture. |
| FACE-018 | L'utilisateur déclare disposer des autorisations nécessaires pour les personnes qu'il enregistre. Cette version ne vérifie ni l'âge ni l'autorité parentale ; les données de mineurs ne sont pas validées et les fonctionnalités associées restent limitées tant qu'un mécanisme dédié n'existe pas. | Décidée — produit ; validation juridique requise | Pour le build de test, exiger un statut majeur ou une confirmation explicite du titulaire, séparément de l'autorisation individuelle ; ne pas utiliser de donnée réelle de mineur (voir FACE-009). |
| FACE-019 | L'état familial conserve, par profil, seulement `{ status: active\|withdrawn, noticeVersion, timestamp }` ; l'autorisation dure jusqu'au retrait explicite. Le retrait invalide immédiatement le profil et supprime ses références du coffre ; la purge des associations existantes relève du lot 7. | Décidée — produit | Toute autre clé est rejetée ; aucun gabarit, photo ou vecteur dans `state.js`. |
| FACE-020 | Le coffre expose une interface avec adaptateur de stockage atomique et fournisseur de scellement injectés. Un fournisseur Android AES-256-GCM et un adaptateur natif existent ; le coffre par défaut reste désactivé. | Décidée — produit ; validation du fournisseur soumise à FACE-012 | Seul le build de test FACE-031 raccorde le fournisseur Android. Le « sealer » fictif des tests n'est pas un chiffrement ; vérifications natives synthétiques et revue restent requises, sans activation production. |
| FACE-021 | Une photo de référence n'est traitée que si le détecteur y trouve exactement un visage, établi avant tout calcul d'embedding ; zéro ou plusieurs visages = rejet sans gabarit. | Décidée — produit ; validation sur de vraies photos requise | La garantie porte sur les visages détectés au seuil du détecteur (un visage non détecté n'est pas exclu) ; seuil et qualité restent à fixer (FACE-011/E.4). Testé sur motifs synthétiques seulement. |
| FACE-022 | Le protocole du worker est versionné (version 2) ; les résultats d'analyse ne contiennent ni vecteur, ni gabarit, ni pixels ; le seul gabarit sortant est celui de la commande `enroll-reference`, destiné au coffre. Les messages de durée E.5, activés explicitement en mode QA, ne transportent que des durées numériques. | Décidée — technique | Toute évolution incrémente la version ; un message sans version ou de version différente est refusé. |
| FACE-023 | Pipeline local : aucun fichier n'est lu avant l'accord de la tâche ; photos traitées une à une ; plafond de 500 Mo vérifié à la sélection (taille déclarée) et à la lecture (taille réelle) ; une photo illisible ou hors limite est ignorée avec un code, sans nom ni contenu, et ne fait pas échouer la tâche ; une panne de l'analyseur fait échouer la tâche. | Décidée — technique, dans le cadre de FACE-003 et FACE-010 | Un contrôleur sert une seule tâche. Le sélecteur Android natif lit les octets dès la sélection : il n'est pas utilisable pour cette tâche tant qu'une variante paresseuse n'existe pas. |
| FACE-024 | Bornes de décodage : 50 millions de pixels maximum, bord le plus long réduit à 2 048 px. | Candidat technique, non mesuré | À confirmer par les mesures E.5 sur Android 4 Go ; l'effet de la réduction sur la détection n'est pas évalué (E.4). |
| FACE-025 | Les associations face-match vivent dans un modèle dédié, séparé de `photoAnnotations` ; ni score, ni vecteur, ni gabarit n'y figurent. Leur effet sur la recherche et l'index reste hors du build de test. Précise FACE-014. | Décidée — produit (arbitrage du 4 décembre 2026), portée de persistance précisée par FACE-031 | Le build de test peut persister uniquement une association explicitement confirmée, dans le coffre Android ; E.4 ne produit aucune association. Recherche, index et annotations restent inchangés. |
| FACE-026 | `requiresHumanConfirmation` est supprimé des sorties de rapprochement et du worker : la confirmation photo par photo n'existe plus (FACE-015). La décision d'écrire une association appartient au service de revue, bloqué par une constante `FACE_AUTOMATIC_ASSOCIATIONS_QUALIFIED = false` tant que E.4 n'est pas qualifiée. | Décidée — produit/technique | Un rapprochement « candidate » ne produit aucune association sans qualification ; consultation, correction et suppression restent possibles a posteriori. |
| FACE-027 | Séparation stricte des provenances : les associations `face-match` sont des données dérivées et révocables, purgées lors d'un retrait d'autorisation, d'une suppression de membre ou d'un nettoyage ; leur suppression n'affecte jamais les annotations manuelles, qui restent la source de vérité. Les purges n'agissent que sur la provenance `face-match`. | Décidée — produit (arbitrage du 4 décembre 2026) | Les modules de purge n'ont aucun accès aux annotations ni aux fichiers ; tests de préservation. Résout FACE-014. |
| FACE-028 | Ordre de retrait : (1) invalidation immédiate du profil, (2) annulation des tâches en cours et attente de leur fin, (3) purge des références du coffre et des associations `face-match`. Chaque étape est rejouable ; un échec laisse le profil invalidé et `cleanup()` reprend la purge. Aucune trace persistante du résultat n'est conservée. | Décidée — technique ; trace persistante à décider | Les résultats exposent des compteurs et codes d'erreur sans identifiant ni contenu. Contenu et rétention d'une trace d'audit (E.6) restent à décider ; l'effacement physique sur mémoire flash n'est pas garanti. |
| FACE-029 | Pendant les évaluations E.4/E.5, leurs sorties restent des candidats et mesures agrégées ; aucune qualification ni association ne peut être déduite de ces travaux. | Décidée — portée E.4/E.5 maintenue ; exceptions de build test par FACE-031 | L'interdiction d'association dans les preuves E.4/E.5 reste active. Elle ne s'applique pas au parcours synthétique distinct du build de test, qui exige une confirmation humaine et n'autorise aucune donnée réelle. |
| FACE-030 | Pour cette seule passe exploratoire locale E.4 : `scoreThreshold=0.6` et `nmsThreshold=0.3`. Choix initial a priori du responsable de projet, sans reprendre les valeurs QA/benchmark et sans ajustement sur le corpus réel. | Décidée par le responsable, 8 décembre 2026 ; portée limitée à la passe E.4 exploratoire | Le runner E.4 doit rejeter toute autre paire avant lecture des entrées. Ce choix n'est ni un seuil global de production, ni une calibration, ni une qualification ou clôture E.4. |
| FACE-031 | Décision du responsable, 8 décembre 2026 : remplace les restrictions de mémoire volatile antérieures uniquement dans un build de test dédié, désactivé en production. Raccordement au coffre et persistance locale Android des gabarits, associations confirmées explicitement par l'utilisateur et leur purge. E.4 reste ouverte ; aucune qualification biométrique ou FAR n'est revendiqué et FACE-030 n'est pas modifiée. FACE-009/018 restent actives : aucun mineur ; statut majeur ou confirmation explicite du titulaire, sans exiger une date de naissance. Afficher les 1 à 3 meilleurs candidats avec score brut ; toute association exige confirmation manuelle. | Décidée — responsable, 8 décembre 2026 ; portée limitée au build de test | Schéma versionné dans le coffre ; association scellée sans score ni gabarit, liée à l'empreinte SHA-256 locale de la photo, créée uniquement après confirmation. Le build standard reste sans worker ni poids `.onnx`; le build de test ne vaut ni validation du fournisseur Android, ni preuve E.4/E.5/E.6, ni autorisation de données réelles. |
| FACE-032 | Décision du responsable, 12 décembre 2026 (B-04) : l'indexation obtient les octets des photos par une abstraction `AssetProvider` (`has`, `describe`, `read`), jamais par un `File` natif. Seul le fournisseur de session est implémenté : l'import garde la référence du `File` en mémoire pendant la session active. Métadonnées, vignette et empreinte SHA-256 restent les seules données persistées ; aucune copie durable des photos dans IndexedDB ou un coffre sans décision produit explicite. | Décidée — responsable, 12 décembre 2026 ; adaptateurs OneDrive, Google Drive et stockage Android non implémentés | Les photos hors session sont signalées « non indexables : réimportez la photo » ; les sources cloud restent hors périmètre (FACE-013). Aucune lecture avant l'accord de tâche (FACE-003/023). Tout futur adaptateur exige sa propre décision (droits d'accès, scopes, tests réseau). |

## Travaux restants signalés (suite aux lots 2 à 4)

- FACE-012 : Android AES-256-GCM/Keystore/`noBackupFilesDir` et absence de récupération décidés ; le fournisseur est raccordé au build de test FACE-031, mais n'est pas vérifié sur appareil ni validé pour des données réelles. iOS reste à traiter si une cible est ajoutée.
- Raccordement du contrôle d'autorisation aux profils dans le parcours applicatif (le lien existe dans `face-engine-bridge.js`, pas dans `app.js`).
- Purge à la suppression d'un membre : le coordinateur et le crochet `onFamilyMemberDeleted` existent (lot 7, FACE-027/028) ; restent le câblage dans `app.js`, la trace persistante du résultat (E.6) et la purge physique garantie.
- Déclaration explicite de l'utilisateur avant `authorize()` (FACE-018), non implémentée dans l'interface.
- Décodeur d'image borné et pipeline d'indexation : livrés au lot 5 (FACE-023/024) ; restent le sélecteur natif paresseux, le branchement dans `app.js` et la validation de l'orientation EXIF. Cinq passages QA synthétiques ont été mesurés sur la Tab A8 et cinq sous Windows Chrome ; les résultats et réserves E.5 sont consignés dans le protocole associé, sans clôture du lot.
- Lot 6 livré (FACE-025/026) : le build de test FACE-031 persiste les associations seulement après confirmation manuelle ; leur effet sur la recherche/l'index et le schéma des annotations restent hors périmètre. Restent la qualification E.4/E.6 qui conditionne toute écriture automatique et un test avec lecteur d'écran.

## Gouvernance du registre

- Les identifiants `FACE-###` sont stables ; une décision modifiée est marquée
  comme remplacée avec lien vers son successeur, jamais effacée silencieusement.
- Toute modification du registre incrémente sa version et ajoute une entrée à
  l'historique ci-dessous.
- Une case du plan ne se coche qu'avec la preuve prévue par le protocole associé.
- Les données de test et exemples de ce registre restent synthétiques ; aucune
  photo, identité réelle, signature ou jeton n'y est consigné.

## Historique

| Version | Date | Changement |
|---|---|---|
| 1.0 | 2026-12-04 | Création ; séparation des décisions produit, candidats techniques et validations à obtenir. |
| 1.1 | 2026-12-04 | Confirmation du reçu de 90 jours et de l'annulation coopérative ; FACE-004 remplacée par FACE-015 pour autoriser les associations automatiques corrigibles a posteriori. |
| 1.2 | 2026-12-04 | Ajout de FACE-018 (déclaration utilisateur, sans vérification d'âge/autorité) et FACE-019 (métadonnées d'autorisation individuelle, retrait). |
| 1.3 | 2026-12-04 | Ajout de FACE-020 (coffre sous forme d'interface avec adaptateurs fictifs, persistance réelle désactivée). |
| 1.4 | 2026-12-04 | Ajout de FACE-021 (exactement un visage pour une photo de référence), FACE-022 (protocole du worker versionné, sorties limitées) et de la liste des travaux restants. |
| 1.5 | 2026-12-04 | Ajout de FACE-023 (pipeline local : lecture après accord, plafond, erreurs par fichier) et FACE-024 (bornes de décodage candidates). |
| 1.6 | 2026-12-04 | Ajout de FACE-025 (modèle séparé des associations automatiques) et FACE-026 (suppression de `requiresHumanConfirmation`, écriture bloquée avant qualification E.4). |
| 1.7 | 2026-12-04 | Ajout de FACE-027 (séparation stricte des provenances, purge limitée à `face-match`) et FACE-028 (ordre et rejouabilité du retrait) ; FACE-014 décidée. |
| 1.8 | 2026-12-06 | Passage à la version 2 du protocole pour ajouter les durées E.5 opt-in, sans pixels, gabarits, vecteurs, profils ni résultats biométriques dans les messages de mesure. |
| 1.9 | 2026-12-07 | Ajout de FACE-029 : sorties E.4/E.5 limitées aux candidats et mesures agrégées, sans nom ni association persistée ; activation future à décider séparément. |
| 2.0 | 2026-12-07 | FACE-012 mise à jour : cibles Android/iOS/Web et absence de récupération confirmées ; fournisseurs et persistance Web restent à arbitrer. |
| 2.1 | 2026-12-07 | FACE-012 : persistance navigateur refusée; direction retenue Android/iOS via fournisseurs natifs, détails et validation sécurité à établir. |
| 2.2 | 2026-12-07 | Mise à jour du suivi E.5 : campagnes QA synthétiques mesurées sur Tab A8 et Windows ; lot toujours ouvert, voir le protocole. |
| 2.3 | 2026-12-07 | FACE-012 : décision Android AES-256-GCM/Keystore/`noBackupFilesDir` sans récupération ; fournisseur natif prototype présent, non validé et non raccordé au produit. |
| 2.4 | 2026-12-08 | Ajout de FACE-030 : seuils YuNet/NMS gelés uniquement pour la passe exploratoire E.4 (`0.6`/`0.3`), choix a priori du responsable, sans portée production. |
| 2.5 | 2026-12-08 | Ajout de FACE-031 : build Android de test dédié avec coffre, gabarits et associations à confirmation humaine ; E.4 reste ouverte, FACE-030 inchangée, build standard et production désactivés. |
| 2.6 | 2026-12-12 | Ajout de FACE-032 : octets des photos fournis par une abstraction `AssetProvider` ; seul le fournisseur de session (références mémoire) est implémenté, aucun octet n'est persisté. |

## Références

- [Architecture cible](./reconnaissance-faciale-cible.md)
- [Priorités du plan actif](../../DEVELOPPEMENT_PLAN.md)
- [État détaillé E.3–E.6 archivé le 8 décembre 2026](../../DEVELOPPEMENT_PLAN_old_2026-12-08.md)
- [Protocole E.4](../validation/face-e4-protocol.md)
- [Protocole E.5](../validation/face-e5-protocol.md)
- [Cycle de vie et protocole E.6](../compliance/E6/Rgpd/face-data-lifecycle.md)
