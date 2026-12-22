# Night Trace: model and runtime attribution

Night Trace uses Google MediaPipe Tasks Face Landmarker and Hand Landmarker, v1 float16 task bundles. These are local landmark estimates, not identity recognition. The existing MediaPipe vision JS/WASM runtime and license files remain under `vendor/mediapipe/`. The model license text is in `models/LICENSE` (Apache 2.0). The original task bundles are unmodified.

| Model | Official asset | SHA-256 |
|---|---|---|
| Face Landmarker | https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task | `64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff` |
| Hand Landmarker | https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task | `fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1` |

Model documentation and provenance: [Face Landmarker task](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker), [Face model card](https://huggingface.co/litert-community/MediaPipe-FaceLandmarker), [Hand Landmarker task](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker), [matching hand weights and licence](https://huggingface.co/ThyaTechnology/hand-landmarker). The unchanged Face Follow model has separate provenance in `NOTICE-face.md`.

The browser landmark smoke test can use public test images: [`face.png`](https://raw.githubusercontent.com/scikit-image/scikit-image/v0.24.0/skimage/data/astronaut.png) and [`hand.jpg`](https://storage.googleapis.com/mediapipe-assets/thumb_up.jpg). They should be supplied through `AR_FIXTURES`, not packaged with the portfolio. Neither the sample-test inputs nor the user's reference recordings are included in the ZIP.
