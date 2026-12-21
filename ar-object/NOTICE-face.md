# Face Follow model provenance

- Model: MediaPipe **BlazeFace Short-Range**, FP16, version 1, 229,746 bytes. Used only for opt-in live framing; no identity recognition, face embeddings, storage, or remote inference.
- Official distribution: <https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite>
- Model card and Apache-2.0 licence declaration: <https://huggingface.co/litert-community/MediaPipe-FaceDetector-BlazeFace-Short-Range>. The bytes are identical to the model card's download. See `models/LICENSE` (Apache-2.0).
- SHA-256: `b4578f35940bf5a1a655214a1cce5cab13eba73c1297cd78e1a04c2380b0152f`.
- Task documentation: <https://ai.google.dev/edge/mediapipe/solutions/vision/face_detector>. Uses the same vendored MediaPipe runtime and WASM as EfficientDet; the other models and runtime binaries are unchanged.
- Designed for nearby faces and ordinary webcam framing. Distance, eye/face visibility and motion can cause misses. Bounding boxes are used only to compute the in-page camera crop. The original frame is still used for object/tracing inference.
