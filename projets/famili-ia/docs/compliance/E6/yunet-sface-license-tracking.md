# Suivi des licences — YuNet + SFace

## Périmètre

Cette fiche documente les poids évalués pour le candidat YuNet + SFace, depuis
OpenCV Zoo au commit `48b10fa505aeb51fbd127fc60a5c660040e823b7`. Elle porte sur
les fichiers de modèles indiqués ci-dessous. Par décision utilisateur du
2 décembre 2026, YuNet + SFace est retenu comme candidat pour une implémentation
ultérieure et EdgeFace est écarté de ce candidat. Cette décision ne vaut ni
qualification technique, ni avis juridique, ni validation des droits de tous les
composants qui seraient distribués avec l'application.

## YuNet

### Modèle

YuNet, modèle de détection faciale.

### Version et fichier utilisé

`face_detection_yunet_2023mar.onnx` — 232 589 octets.

### Provenance

Le README OpenCV Zoo du commit épinglé indique comme source du modèle le dépôt
`ShiqiYu/libfacedetection.train`. La provenance complète des données d'entraînement
n'a pas été auditée dans cette revue.

### URL source

- [Répertoire YuNet au commit évalué](https://github.com/opencv/opencv_zoo/tree/48b10fa505aeb51fbd127fc60a5c660040e823b7/models/face_detection_yunet)
- [README YuNet au même commit](https://github.com/opencv/opencv_zoo/blob/48b10fa505aeb51fbd127fc60a5c660040e823b7/models/face_detection_yunet/README.md)
- [Licence YuNet au même commit](https://github.com/opencv/opencv_zoo/blob/48b10fa505aeb51fbd127fc60a5c660040e823b7/models/face_detection_yunet/LICENSE)
- [Dépôt source indiqué par OpenCV Zoo](https://github.com/ShiqiYu/libfacedetection.train)

### Date de téléchargement

À compléter

### SHA256

`8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4`

### Licence identifiée

Le README du répertoire au commit évalué indique que tous les fichiers de ce
répertoire sont sous licence MIT.

## SFace

### Modèle

SFace, modèle de représentation faciale.

### Version et fichier utilisé

`face_recognition_sface_2021dec.onnx` — 38 696 353 octets.

### Provenance

Le README OpenCV Zoo du commit épinglé indique que le modèle encode MobileFaceNet
entraîné avec la fonction de perte SFace. Il attribue la conversion ONNX à
Chengrui Wang et renvoie au code source `zhongyy/SFace`. Les droits et la
provenance complète des données d'entraînement n'ont pas été audités dans cette
revue.

### URL source

- [Répertoire SFace au commit évalué](https://github.com/opencv/opencv_zoo/tree/48b10fa505aeb51fbd127fc60a5c660040e823b7/models/face_recognition_sface)
- [README SFace au même commit](https://github.com/opencv/opencv_zoo/blob/48b10fa505aeb51fbd127fc60a5c660040e823b7/models/face_recognition_sface/README.md)
- [Licence SFace au même commit](https://github.com/opencv/opencv_zoo/blob/48b10fa505aeb51fbd127fc60a5c660040e823b7/models/face_recognition_sface/LICENSE)
- [Code source SFace cité par OpenCV Zoo](https://github.com/zhongyy/SFace)

### Date de téléchargement

À compléter

### SHA256

`0ba9fbfa01b5270c96627c4ef784da859931e02f04419c829e83484087c34e79`

### Licence identifiée

Le README du répertoire au commit évalué indique que tous les fichiers de ce
répertoire sont sous licence Apache-2.0.

## Redistribution commerciale

**Classement : risque résiduel documenté, pas de blocage de livraison identifié.**
Les README des répertoires au commit épinglé déclarent MIT pour YuNet et
Apache-2.0 pour SFace pour les fichiers de ces répertoires ; les empreintes des
fixtures correspondent aux fichiers suivis et les licences locales correspondent
aux fichiers de licence upstream. Ces licences sont compatibles en principe avec
un usage commercial, sous réserve de respecter leurs obligations et de joindre les
avis/licences applicables lors d'une éventuelle distribution.

Aucune incompatibilité ni violation n'est démontrée. La provenance complète des
données d'entraînement et l'inventaire final des composants/notices restent des
risques documentaires à suivre ; leur seule absence de preuve complémentaire ne
bloque pas la livraison selon la règle E.6. Réévaluer si une nouvelle preuve
identifie une restriction incompatible ou une violation potentielle. Cette
classification ne vaut pas avis juridique.

## État de l'évaluation technique

Les mesures du plan E.4 ont été calculées sur un petit corpus de 27 photos avant la
revue indépendante à l'aveugle du 2 décembre 2026. Cette revue a trouvé 10 écarts
de nombre de visages par photo sur 27, dont 6 désaccords présence/absence ; seules
2/25 paires de boîtes comparées atteignent IoU 0,5 (IoU médian 0,134). Les
annotations de conditions diffèrent aussi et les identités ne sont pas comparables
de façon fiable avant adjudication. Le rappel YuNet rapporté reste 94,3 % (33/35
visages annotés) ; le leave-one-photo-out SFace a donné 18/115 faux rejets (15,7 %)
et 65/397 fausses acceptations (16,4 %). Le regroupement exploratoire par
composantes connexes a aussi mélangé des identités. Ces mesures restent
exploratoires et ne permettent pas de qualifier SFace ni d'autoriser un regroupement
automatique.
Voir le [rapport E.4–E.6](../../../DEVELOPPEMENT_PLAN.md).

## Décision finale

YuNet + SFace est le candidat retenu par décision utilisateur pour une
implémentation ultérieure ; EdgeFace est écarté du candidat produit en raison de
l'incertitude documentaire sur sa chaîne de droits. Pour YuNet/SFace, les licences
des fichiers épinglés sont identifiées et aucun manquement n'est démontré ; la
provenance des données d'entraînement et l'inventaire des notices sont des risques
résiduels documentés, non des blocages de licence. Cette décision ne clôt pas E.4,
E.5 ou E.6 : la qualité mesurée de SFace comporte encore des erreurs, et les
validations indépendantes, Android et juridiques restent ouvertes.
