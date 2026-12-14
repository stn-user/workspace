# U-05 — Audit de vérité produit : identification des membres de la famille

**Date : 14 décembre 2026.** Phase 7ter. Audit en lecture seule : aucun code, test ni écran n'a été modifié. Question : « Que peut réellement faire Famili-IA aujourd'hui concernant l'identification des membres ? »

## Réponse courte

Le produit **standard** (Web, APK standard) n'analyse aucune photo : aucun poids de modèle, aucun worker, aucun coffre, aucun écran d'analyse. Un **moteur complet existe et est testé**, mais il n'est raccordé qu'au build dédié `face-test` ou à un build construit avec `VITE_FACE_MEMORY=1`, avec des fixtures synthétiques et des seuils non calibrés. Même dans ces builds, **aucune association automatique n'est écrite** : l'utilisateur confirme chaque association. La personne est retrouvée dans les souvenirs aujourd'hui **par ses annotations manuelles**, pas par son visage.

## Preuves sur le raccordement

| Constat | Source |
| --- | --- |
| Le parcours facial n'est monté que si `MODE === "face-test"` ou `VITE_FACE_MEMORY === "1"` | `app.js` (bloc `import("./face-experimental-view.js")`), `face-experimental-config.js` |
| Dans le build standard, la capacité `faces` vaut `faceFeatureMounted = false` ; le texte affiché est « Pas encore disponible dans cette version : aucune photo n'est analysée » (cause `feature-disabled`) | `app.js` (`describeIdentificationStatus`, `LOCAL_CAPABILITIES.FACES`) |
| Aucun poids `.onnx` dans le build standard ; les poids YuNet (≈ 0,23 Mo) et SFace (≈ 38,7 Mo) ne sont que des fixtures de test copiées dans `face-test` ; `public/models` n'existe pas | `tests/fixtures/face-models/`, `vite.config.js`, FACE-007 |
| Constaté sur Pixel 10a (13 décembre) : en build standard, associations faciales « désactivées car la fonction n'est pas activée dans cette version » ; coffre non testé ; aucune donnée biométrique créée | `DEVELOPPEMENT_PLAN.md` (D-03) |
| Écriture automatique bloquée : `FACE_AUTOMATIC_ASSOCIATIONS_QUALIFIED = false` | `face-match-review.js`, FACE-026, FACE-033 |
| Persistance Web interdite ; coffre Android AES-256-GCM prototype « non validé sur appareil ni en revue » | FACE-012, FACE-020 |

## Capacités

Légende : **Implémentée** = code présent ; **Testée** = tests existants ; **Utilisée** = accessible à un utilisateur du build standard.

| Capacité | Absente / implémentée | Testée | Utilisée dans l'application standard |
| --- | --- | --- | --- |
| Détection de visage (YuNet via ONNX Runtime Web, worker, décodage borné) | Implémentée (`face-onnx-engine.js`, `face-onnx-analysis*.js`, `face-image-decoder.js`) | Oui : Node et navigateur sur 50 images synthétiques, annulation ; E.4 exploratoire sur 27 JPG (détection seule, sans FAR) | **Non** (build `face-test` / `VITE_FACE_MEMORY=1` uniquement) |
| Création de profils / références (exactement un visage, gabarit dans le coffre) | Implémentée (`face-enrollment.js`, `face-profile-references.js`, `face-vault*.js`) | Oui : tests Node et `face-reference-worker.spec.js` | **Non** |
| Association d'une personne à des photos | Implémentée en mode **manuel** (suggestions des 1 à 3 meilleurs candidats avec score brut, confirmation, association `face-match` dans le coffre) ; mode automatique **bloqué** par constante | Oui : `face-match-review`, `face-indexing-pipeline/app`, session expérimentale | **Non** ; annotation manuelle d'une personne sur une photo : **oui** |
| Recherche d'une personne dans les souvenirs | Implémentée (`family-memory-service.js`) : par annotations manuelles ; les associations faciales confirmées n'ajoutent qu'un enrichissement facultatif | Oui (178 tests Node ciblés dont service de mémoire familiale) | **Oui, via annotations manuelles** ; via visage : non |
| Révocation (retrait d'autorisation, purge des références et dérivés, suppression d'un membre, rejet persistant) | Implémentée (`face-revocation.js`, `face-purge.js`, ordre FACE-028) | Oui : `face-revocation.spec.js`, tests Node | **Non** pour la part faciale ; suppression d'un membre : oui, sans effet facial |
| Référence d'identification (gabarit distinct du portrait) | Implémentée dans le coffre, distincte du portrait (`portrait-membre-gouvernance.md`) ; accord par tâche distinct de l'autorisation individuelle (FACE-003) | Oui | **Non** ; le **portrait** existe, lui, dans le produit standard et n'est pas une référence |
| Interface utilisateur | **Partielle** : vue expérimentale complète (profils, analyse, suggestions, associations consultables, corrigeables, supprimables, retrait) mais confinée aux builds dédiés, libellés « test », cachée du parcours produit ; en standard, uniquement la rubrique Paramètres › Identification (bénéfice, garanties, état) | Spécifications de l'interface QA E.5 ; test de la rubrique Paramètres | Rubrique d'information seulement |

## Tests exécutés pour cet audit

- `node --test tests/face*.test.js tests/family-memory*.test.js tests/family-member*.test.js` : **178 réussis, 0 échec**.
- Playwright (9 specs faciales) : **19 réussis, 1 échec** : `face-reference-worker.spec.js › le worker refuse une commande sans version de protocole` attend `protocolVersion === 1` alors que le protocole est en version 2 (FACE-022). Test périmé, antérieur à cet audit ; non corrigé ici.
- Non exécutés : tout essai sur appareil avec coffre ou avec le build `face-test`, tout test sur photos réelles de profils inscrits.

## Preuves de qualité : ce qui manque

- E.4 reste **ouverte** : aucune qualification, aucun FAR/FRR, seuils `provisional-not-calibrated` (0,75 de similarité, marge 0,1). Les mesures E.4 portent sur la détection (corpus de 27 JPG) ; l'identification n'est pas qualifiée.
- E.5 (budgets Android) et E.6 (conformité, mineurs, AIPD) : dossiers candidats ; aucune décision globale de mise en service ; revues internes non indépendantes.
- FACE-033 (12 décembre) autorise l'intégration logicielle sans lever ces gates **pour toute activation ou revendication**.
- Aucune donnée réelle n'est autorisée ; les tests utilisent des fixtures synthétiques.

## Point critique : la phrase est-elle exacte ?

> « Pas encore disponible dans cette version : aucune photo n'est analysée »

**Conclusion : partiellement exacte (exacte pour le build standard, incomplète pour le produit).**

- Exacte : dans le build standard, aucune photo n'est lue ni analysée ; la capacité est désactivée (cause `feature-disabled`), ce qui a été constaté sur Pixel 10a. La phrase n'est donc pas devenue fausse.
- Incomplète : elle laisse croire que le travail n'existe pas. Un moteur de détection, des profils, des associations confirmables, une révocation et une interface existent, testés sur données synthétiques, et sont accessibles dans un build dédié.
- Elle ne dit pas non plus ce qui bloque l'activation : qualification E.4, E.5/E.6, validation du coffre, décision de distribution des poids.

## Écarts entre ce qui est montré et le réel (UX-L4)

| Élément UX-L4 | Réel |
| --- | --- |
| Démo, scène 4 : « Contenus rapprochés, que vous pouvez corriger ou supprimer » | Même en build de test, aucun rapprochement automatique : suggestions confirmées une à une (FACE-031). Corriger/supprimer existe. |
| Paramètres › Identification : « rapprochez les photos qui leur sont liées » ; prototype « Rapprocher automatiquement » | Automatique = cible FACE-015, non livrée, bloquée par `FACE_AUTOMATIC_ASSOCIATIONS_QUALIFIED = false`. |
| « Votre accord avant chaque analyse » | Exact (FACE-003) mais uniquement dans les builds dédiés. |
| « Retrouver une personne dans vos souvenirs » | Exact aujourd'hui par annotations manuelles, pas par reconnaissance. |
| Pastille « Bêta » sur l'identification | Trompeuse : la capacité n'est pas disponible dans le produit standard ; « Bientôt » ou « En préparation » décrit mieux l'état. |

## Recommandation

**Option B — la fonctionnalité existe partiellement et doit être présentée différemment.**

Justification factuelle : elle ne remplit pas l'option C (absente du produit standard, non qualifiée, gates ouvertes, aucune donnée réelle, mode automatique désactivé, coffre non validé) ; elle dépasse l'option A (le moteur, la gouvernance et la révocation sont réalisés et testés, et la recherche d'une personne fonctionne déjà par annotations manuelles).

Présentation recommandée (à décider par le responsable produit avant toute modification) :

1. **Démo et Prisme** : montrer d'abord ce qui existe : fiches avec portrait, annotation manuelle « qui est sur la photo », recherche d'une personne. Présenter l'identification automatique comme **« À venir »**, sans scène la montrant comme opérationnelle ni la formule « Contenus rapprochés ».
2. **Libellés** : remplacer « Bêta » par « En préparation » tant que le build standard ne l'active pas ; remplacer « rapprocher automatiquement » par « proposer des personnes, vous confirmez » (comportement réel du build de test).
3. **Phrase d'état** : « Pas encore disponible dans cette version. Aujourd'hui, indiquez vous-même les personnes sur une photo : vous les retrouvez dans Recherche. Aucune photo n'est analysée. »
4. **Conserver** les garanties (local, aucune transmission, portrait ≠ référence, accord avant chaque analyse, retrait) en les formulant comme engagements de conception.
5. **Documentation** : D-UX-9 (valeur de proposition) reste valable comme cible ; consigner que la mise en avant est conditionnée aux gates E.4/E.5/E.6 et à l'activation dans un build produit.
6. **Hors UX** : corriger le test périmé `face-reference-worker` (protocole v2) ; décider du passage d'un build `VITE_FACE_MEMORY=1` sur appareil pour obtenir la première preuve réelle du coffre.

## Limites de l'audit

Audit sur le code, les tests et les documents du dépôt ; aucun appareil, aucun build `face-test` ni build `VITE_FACE_MEMORY=1` lancé ; pièces E.4/E.6 non rouvertes ni requalifiées ; aucune appréciation juridique.
