# Modèles ONNX de test uniquement

Ces poids sont des fixtures pour les tests locaux synthétiques de `face-onnx-engine.js`.
Ils ne sont pas raccordés à l'application, copiés dans `public/` ou destinés à une
distribution produit. Aucun test de cette suite n'utilise de photo réelle.

Source épinglée : OpenCV Zoo, commit
`48b10fa505aeb51fbd127fc60a5c660040e823b7`.

| Fichier | SHA-256 | Licence vérifiée dans la source épinglée |
|---|---|---|
| `face_detection_yunet_2023mar.onnx` | `8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4` | MIT ([LICENSE upstream](https://github.com/opencv/opencv_zoo/blob/48b10fa505aeb51fbd127fc60a5c660040e823b7/models/face_detection_yunet/LICENSE), copie locale `LICENSE-YUNET.txt`, blob `4cdf89a445b7e84d2352700309440f8428be5f71`) |
| `face_recognition_sface_2021dec.onnx` | `0ba9fbfa01b5270c96627c4ef784da859931e02f04419c829e83484087c34e79` | Apache 2.0 ([LICENSE upstream](https://github.com/opencv/opencv_zoo/blob/48b10fa505aeb51fbd127fc60a5c660040e823b7/models/face_recognition_sface/LICENSE), copie locale `LICENSE-SFACE.txt`, blob `d645695673349e3947e8e5ae42332d0ac3164cd7`) |

Le [README upstream de SFace au même commit](https://github.com/opencv/opencv_zoo/blob/48b10fa505aeb51fbd127fc60a5c660040e823b7/models/face_recognition_sface/README.md) précise que les fichiers du répertoire sont sous Apache 2.0. Les deux copies locales des licences correspondent aux blobs Git de ces fichiers upstream.

Les licences déclarées ne remplacent pas la revue de provenance, de chaîne de droits
et de distribution prévue en E.6.
