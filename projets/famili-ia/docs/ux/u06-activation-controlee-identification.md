# U-06 — Préparation de l'activation contrôlée de l'identification des membres

**Date : 14 décembre 2026.** Phase 7ter. Rapport de préparation, sans modification de code. Il part de l'état réel du dépôt et de [U-05](./u05-audit-verite-identification.md). Il ne rouvre aucun arbitrage acté (FACE-003, 012, 015, 026, 031, 033) ni les hypothèses E.4/E.5/E.6.

## Recommandation

> **Mise à jour du 14 décembre 2026 (FACE-034).** W1, W2 (sur Tab A8) et W4 sont réalisés ; W3 reste à exécuter sur appareil. Voir le [rapport d'avancement](../validation/face-activation-controlee-rapport.md).

**Option B — activation après quelques travaux identifiés.** Aucun obstacle technique ne rend la fonction impossible à mettre à disposition ; l'option C n'est pas justifiée. L'option A n'est pas atteignable aujourd'hui : il manque un profil de build empaqueté, une première exécution réelle du parcours sur appareil et un habillage produit. Effort total estimé : **4 à 7 jours-personne**, plus une décision de gouvernance courte (voir W5).

## 1. État exact des blocages

Vérifications faites pour ce rapport : lecture du code (`app.js`, `face-experimental-view.js`, `face-experimental-integration.js`, `face-vault-android.js`, `vite.config.js`, `scripts/build-android-*.ps1`, Android natif) ; build avec `VITE_FACE_MEMORY=1` : le worker ONNX et le runtime WASM sont embarqués, **aucun poids de modèle n'est copié** (`dist/models/face` absent) ; build standard : aucun fichier `face-onnx*` ; aucun appareil Android connecté pendant l'audit.

| Étape | Ce qui bloque aujourd'hui | Réf. |
| --- | --- | --- |
| Activation manuelle | Il n'existe **aucun profil de build** « mémoire familiale + visages » : ni mode Vite qui copie les poids vers `/models/face`, ni option dans `build-android-debug.ps1`, ni variante Gradle à identifiant d'application distinct. L'indicateur `VITE_FACE_MEMORY=1` seul produit une application dont le chargement des modèles échoue (`model-unavailable`). | W1 |
| Création de références | (a) poids absents du paquet ; (b) coffre Android (`FaceVaultPlugin`, Keystore AES-256-GCM) compilé et enregistré mais **jamais exécuté sur appareil** ; (c) la vue complète n'a **jamais tourné de bout en bout**, ni sur navigateur (coffre Android uniquement) ni sur appareil ; (d) libellés de test (« données synthétiques », « build de test non qualifié ») incompatibles avec un essai utilisateur. | W1–W4 |
| Proposition d'associations | Mêmes points (a) à (d) ; en plus, les photos ne sont analysables que si elles ont été importées **pendant la session** (FACE-032) ; mémoire et durée du moteur (YuNet + SFace, ≈ 38,9 Mo de poids) non mesurées sur le Pixel 10a. | W3, W6, W8 |
| Révocation | Implémentée et testée avec coffre simulé (retrait, purge des références et dérivés, suppression d'un membre, rejet persistant) ; **non vérifiée sur le coffre natif réel**. | W2 |
| Hors blocage | Écriture automatique désactivée (`FACE_AUTOMATIC_ASSOCIATIONS_QUALIFIED = false`) : la confirmation manuelle est le comportement retenu pour la version contrôlée, pas un défaut. | — |

## 2. Plus petite version activable

**Application Android Debug dédiée** (identifiant d'application distinct, stockage et coffre isolés du standard, sur le modèle de `semanticTest` / du QA E.5), construite avec `VITE_FACE_MEMORY=1` et les poids YuNet/SFace épinglés servis depuis `/models/face`. Le produit standard reste inchangé : ni poids, ni worker (FACE-007).

| Fonction demandée | Existe déjà | Manque | Réutilisable |
| --- | --- | --- | --- |
| Sélectionner des photos | Liste des photos indexables de l'inventaire, cases à cocher, photos non indexables signalées (`family-memory-indexing.js`) | Rien de bloquant ; limite : photos importées dans la session | `AssetProvider` de session, import existant |
| Créer des références | Autorisation individuelle + titulaire majeur, sélecteur de photo de référence (exactement un visage), enregistrement dans le coffre (`face-enrollment.js`, `face-profile-references.js`) | Paquet avec poids, validation du coffre natif, libellés | Moteur, coffre, vue |
| Suggérer des rapprochements | Accord par tâche, analyse photo par photo, 1 à 3 candidats par visage avec score brut, suivi et annulation | Première exécution réelle, mesure mémoire/durée | Session expérimentale, panneau de tâche |
| Confirmer ou refuser | Association `face-match` après confirmation ; Corriger, Rejeter (persistant), Supprimer | Idem ; affichage sans score pour l'utilisateur final | Service de revue, coffre |
| Supprimer les références | Retrait de l'autorisation d'un profil (ordre FACE-028), purge complète, purge à la suppression d'un membre | Vérification sur coffre réel | Modules de révocation et de purge |
| Retrouver la personne | Service de mémoire familiale lit les associations confirmées (enrichissement), recherche par annotations déjà opérationnelle | Vérification en situation | `family-memory-service.js` |

## 3. Parcours utilisateur cible (version contrôlée)

1. **Découverte.** Famille propose une carte « Retrouver vos proches dans vos souvenirs » ; Paramètres › Identification affiche l'état réel (« Disponible dans cette version d'essai ») ; la visite guidée la présente avec cette même étiquette. Elle reste un engagement mesuré : suggestions que vous confirmez.
2. **Activation.** L'utilisateur ouvre l'écran dédié, lit les garanties (local, aucune transmission, accord à chaque analyse), puis choisit une personne.
3. **Création d'une référence.** Pour une personne : confirmer qu'elle est majeure et qu'elle autorise l'usage (deux cases distinctes, déjà présentes), choisir une photo de référence où elle est seule, enregistrer. Le portrait n'est pas utilisé comme référence.
4. **Suggestions.** Choisir des photos de la session, accepter la tâche (accord pour cette tâche), voir pour chaque visage 1 à 3 personnes proposées, avec bouton Confirmer, Choisir une autre personne ou Rejeter. Aucune association sans clic.
5. **Retrait.** Depuis la fiche de la personne : « Retirer l'autorisation et supprimer la référence » (purge de la référence et de ses associations ; annotations manuelles et photos intactes) ; suppression du membre = même purge.

## 4. Intégration produit

| Surface | Proposition |
| --- | --- |
| Famille | Point d'entrée principal : action « Retrouver dans les souvenirs » par personne (créer une référence, voir les associations, retirer) ; état par personne (sans référence, référence active, retirée). |
| Mémoire familiale | Filtre « personne » qui inclut les associations confirmées, avec provenance visible (manuelle ou suggérée et confirmée) ; compteur de photos associées. |
| Recherche | Requêtes « photos de Lou » déjà servies par les annotations ; ajouter la mention de provenance quand une association confirmée contribue. |
| Visite guidée | Version d'essai : scène avec les vrais écrans et l'étiquette « Version d'essai ». Build standard : scène « À venir », sans « contenus rapprochés ». |
| Démo produit | Reste sur données fictives ; scène identification cohérente avec le build (essai réel ou « À venir »). Ne jamais montrer de rapprochement automatique. |
| Paramètres › Identification | Corriger la phrase « le portrait sert à le reconnaître » (portrait ≠ référence), remplacer « Bêta » par « Version d'essai » ou « À venir » selon le build, lier à l'écran Famille. |

Garde-fou de communication : « suggère, vous confirmez », « version d'essai », pas de promesse de fiabilité (seuils non calibrés, pas de taux d'erreur annoncé).

## 5. Critère de décision

> *Existe-t-il aujourd'hui un obstacle réel empêchant la mise à disposition d'une première version contrôlée ?*

**Non pour l'impossibilité technique ; oui pour cinq travaux à faire avant la mise à disposition (dont un seul de gouvernance).** Aucun ne remet en cause l'architecture.

| # | Obstacle | Nature | Impact | Effort | Bloquant ? |
| --- | --- | --- | --- | --- | --- |
| W1 | Pas de profil de build avec poids (Vite + Gradle + script, identifiant distinct, contrôle que le standard reste sans poids) | Technique | Aucune activation possible | 1–2 j | **Oui** |
| W2 | Coffre natif jamais validé sur appareil (exécuter `FaceVaultCryptoTest`, puis écrire, relire, purger une référence et une association) | Technique | Références et révocation non prouvées | 0,5–1 j | **Oui** |
| W3 | Parcours réel jamais exécuté de bout en bout (appareil + test navigateur avec coffre simulé) ; corrections attendues | Technique | Risque de défauts à la première exécution | 1–2 j | **Oui** |
| W4 | Libellés et emplacement de la vue orientés test (avertissements « synthétique », panneau en bas de Famille, texte Paramètres erroné) | Produit | Parcours incompréhensible pour un essai utilisateur ; texte contradictoire | 1–2 j | **Oui** pour des essais utilisateurs ; non pour une démo interne |
| W5 | Photos réelles : FACE-031/033 laissent toute donnée réelle à une autorisation distincte du responsable | Gouvernance | Sans elle, essais limités à des photos synthétiques | décision | Bloquant **uniquement** pour des photos réelles |
| W6 | Photos analysables seulement si importées pendant la session (FACE-032) | Produit | Il faut réimporter après redémarrage | — (évolution future) | Non |
| W7 | Mémoire et durée du moteur non mesurées (Pixel 10a ; appareils 4 Go non qualifiés) | Technique | Risque de lenteur ou d'arrêt ; garde par appareil à prévoir | 0,5 j de mesure | Non sur Pixel 10a ; oui pour d'autres appareils |
| W8 | Test périmé `face-reference-worker` (protocole v2) | Technique | Bruit dans la suite | 0,1 j | Non |
| W9 | Trois variantes WASM embarquées (≈ 73 Mo) alors qu'une seule sert | Technique | Taille de l'APK d'essai | 0,5 j | Non |
| W10 | Web : pas de coffre persistant (FACE-012) | Décision actée | Fonction Android seulement | — | Non |

### Séquence proposée

1. W1 (profil de build) puis W2 (coffre sur appareil, avec le Pixel 10a branché).
2. W3 en s'appuyant sur W1/W2, puis W4 (libellés, emplacement).
3. W7 en passant, W8/W9 en finition.
4. W5 : décision explicite avant d'utiliser des photos réelles ; en attendant, essais avec photos synthétiques ou de démonstration.

### Critères de sortie de la version contrôlée

APK d'essai installable à identifiant distinct ; coffre validé sur appareil ; parcours complet (référence → suggestion → confirmation → recherche → retrait) joué sur appareil avec photos synthétiques ; test navigateur du parcours avec coffre simulé ; build standard prouvé sans poids ni worker ; aucun trafic réseau pendant l'analyse ; libellés révisés ; rapport de mesures (durée, mémoire).

## Limites

Rapport fondé sur le code et des builds locaux ; aucun appareil n'était connecté ; aucune exécution du coffre natif ni du parcours de la vue ; estimations d'effort indicatives ; aucune appréciation juridique.
