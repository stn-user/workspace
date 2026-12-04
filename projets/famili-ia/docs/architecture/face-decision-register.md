# Registre des décisions — reconnaissance faciale Famili-IA

**Version : 1.0 — 4 décembre 2026**  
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
| FACE-004 | Pas d'identification automatique : absence ou ambiguïté reste « inconnu » ; une association persistante exige une confirmation humaine. | Décidée — produit | Tests de seuil/ambiguïté et de non-écriture avant confirmation ; aucune agrégation automatique de groupes. |
| FACE-005 | YuNet 2023mar + SFace 2021dec est le candidat de travail E.4. | Candidat, non qualifié | Ne pas annoncer une qualité de production ; critères et test indépendant précèdent les propositions nominatives. |
| FACE-006 | EdgeFace n'est pas le candidat d'implémentation actuel, compte tenu de l'incertitude sur les droits de l'artefact exact. | Écartée pour le périmètre actuel | Réouverture uniquement après comparaison documentée et clarification des droits de l'artefact. |
| FACE-007 | ONNX Runtime Web/WASM est la base du prototype technique, pas une approbation de distribution. | Candidat, validation de distribution requise | Garder les artefacts hors du build produit jusqu'à décision de distribution et notices exactes. |
| FACE-008 | Seuls les gabarits de référence peuvent persister, dans un coffre local chiffré ; les vecteurs des photos analysées sont temporaires. | Décidée — produit ; conception technique ouverte | Pas d'embeddings dans `state.js`, les logs, exports ou synchronisations ; aucune persistance réelle avant validation du coffre. |
| FACE-009 | Aucun produit-wide exclusion des mineurs n'est décidé si une procédure de consentement adaptée peut être établie. | Décidée — produit ; validation juridique requise | Concevoir la procédure avec conseil compétent avant toute donnée réelle de mineur ; ne pas coder une exclusion définitive implicite. |
| FACE-010 | Le plafond de photos source par tâche est de 500 Mo ; pas de plafond produit fixe de cinq photos Android. | Décidée — produit | Traiter progressivement, accepter les sélections successives et mesurer les budgets E.5. |
| FACE-011 | Les seuils de rapprochement, la tolérance FAR/FRR et la couverture minimale ne sont pas arrêtés. | À décider | Le propriétaire produit fixe les critères avant le test final E.4 ; aucun seuil ne doit être ajusté sur ce test. |
| FACE-012 | Les primitives, le format, la récupération et les fournisseurs de clés du coffre ne sont pas choisis. | À décider / validation sécurité requise | L'hypothèse AES-GCM/Keystore reste une hypothèse ; pas de code de coffre réel avant revue et décision par plateforme. |
| FACE-013 | Première tranche locale seulement est recommandée ; la lecture faciale depuis des sources cloud n'est pas incluse par défaut. | Proposée | Toute extension doit examiner droits d'accès, scopes, information et tests réseau sans élargissement implicite. |
| FACE-014 | Une association faciale confirmée doit pouvoir être distinguée d'une annotation indépendante lors d'un retrait. | À décider | Proposer une provenance d'association et définir la politique de suppression avant le lot 7. |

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

## Références

- [Architecture cible](./reconnaissance-faciale-cible.md)
- [Plan d'implémentation](./face-implementation-plan.md)
- [Protocole E.4](../validation/face-e4-protocol.md)
- [Protocole E.5](../validation/face-e5-protocol.md)
- [Cycle de vie et protocole E.6](../compliance/E6/Rgpd/face-data-lifecycle.md)
