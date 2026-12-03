# Modèle

EdgeFace XS gamma 0.6 (candidat étudié, non sélectionné pour intégration).

# Version

Export ONNX, release `weights`, commit de l'exporteur `e5fe780`.

# Fichier utilisé

`edgeface_xs_gamma_06.onnx` — 7 277 264 octets.

# Provenance

Le README du dépôt d'export indique que le fichier ONNX est exporté à partir des
poids PyTorch officiels d'EdgeFace. La chaîne de droits entre ces poids source et
le fichier ONNX distribué reste à confirmer.

# URL de téléchargement

https://github.com/yakhyo/edgeface-onnx/releases/download/weights/edgeface_xs_gamma_06.onnx

# Date de téléchargement

02/12/2026

# SHA256

`9206e2eb13a2761d7b5b76e13016d4b9acd3fa3535a9a09939f3adacd139a5ff`

# Licence identifiée

Le README et le fichier `LICENSE` du dépôt d'export ONNX indiquent MIT. Le dépôt
EdgeFace d'origine indique BSD-3-Clause ; la fiche Idiap du checkpoint
XS-GAMMA indique CC BY-NC-SA 4.0. L'applicabilité de ces licences au fichier ONNX
exact et à ses poids source reste à établir.

# Redistribution commerciale autorisée

À compléter

## Classement de livraison

**Hors périmètre du candidat actuel ; pas de blocage pour la livraison tant que
EdgeFace reste exclu.** La licence applicable à l'ONNX exact et les droits de
redistribution restent inconnus au vu des éléments recensés. Ce serait un
**blocage conditionnel** si cet artefact était réintroduit dans le produit, car la
licence et les droits applicables au fichier exact ne sont pas établis. Cette
incertitude ne démontre pas une violation ni une interdiction commerciale.

# Restrictions connues

La fiche Idiap du checkpoint XS-GAMMA indique CC BY-NC-SA 4.0. La portée de cette
licence par rapport au fichier ONNX exact n'est pas établie. Ne pas déduire une
autorisation ou une interdiction commerciale pour ce fichier sans clarification
documentée.

# Preuves collectées

- [Release ONNX `weights`](https://github.com/yakhyo/edgeface-onnx/releases/tag/weights)
- [Fichier ONNX du release](https://github.com/yakhyo/edgeface-onnx/releases/download/weights/edgeface_xs_gamma_06.onnx)
- [Licence du dépôt d'export au commit `e5fe780`](https://github.com/yakhyo/edgeface-onnx/blob/e5fe78095c59fca94b442c49d09c64bf7c7b7539/LICENSE)
- [Dépôt EdgeFace d'origine](https://github.com/otroshi/edgeface)
- [Fiche Idiap du checkpoint XS-GAMMA](https://huggingface.co/Idiap/EdgeFace-XS-GAMMA)

# Décision finale

Écarté du candidat d'implémentation par décision utilisateur du 2 décembre 2026,
au profit de YuNet + SFace, en raison de l'incertitude documentaire sur la chaîne
de droits. Cette décision ne signifie pas qu'une interdiction commerciale de
l'ONNX exact a été démontrée. Ne pas redistribuer cet artefact dans le produit
tant qu'il est écarté ; réexaminer ses droits seulement s'il est proposé de le
réintroduire. Son statut est un risque hors périmètre aujourd'hui et un blocage
conditionnel si sa réintégration est envisagée.
