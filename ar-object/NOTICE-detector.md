# Local pretrained detector: integration and provenance

This independent public prototype module uses Google's MediaPipe ObjectDetector and the real pretrained EfficientDet-Lite0 uint8 model. No Meta source, ML5, Next app, external label map, invented recognitions, metadata or timing is included. UI, tracking, camera access and packaging belong to the parent prototype.

## Worker protocol (exact shapes)

Create `new Worker(new URL('./detector-worker.js', import.meta.url), { type: 'module' })` from the prototype. All paths resolve relative to the worker; the prototype can be served at a subdirectory.

Requests:

```js
{ type: 'init' }
{ type: 'detect', bitmap: ImageBitmap, timestamp: number, generation: number, allowProbe?: boolean }
{ type: 'close' }
```

Responses:

```js
{ type: 'ready' }
{ type: 'error', message: string }
{ type: 'detections', generation: number, detections: [
  { label: string, score: number, box: { x: number, y: number, w: number, h: number } }
], ms: number }
```

- Transfer each bitmap: `worker.postMessage(request, [request.bitmap])`. Ownership moves to the worker, which calls `bitmap.close()` on success and failure. The caller must not reuse the transferred bitmap.
- Wait for `ready` before normal use. Init, inference and close are serialised, so init/detect sent back-to-back also work. Repeated init is idempotent and does not reset the graph timestamp.
- `timestamp` is finite, non-negative, **strictly increasing milliseconds** for that worker, including across generation changes. A new camera session that resets its clock should create a new worker. A failed model invocation may have consumed the timestamp. `generation` is a finite number echoed unchanged; the parent must discard stale generations and limit frames in flight to prevent queue growth.
- Portfolio v25 uses CPU / VIDEO, up to 8 raw results and a 0.28 raw confidence floor. If no clearly scored non-person foreground detection is available, a rate-limited centre crop may make one additional pass and reproject a confident detection back into full-frame coordinates. The UI independently confirms candidate labels over time and is stricter about automatic toothbrush selections; the original model weights are unmodified.
- Labels and scores come directly from MediaPipe/model metadata. Boxes are normalised against the input bitmap's dimensions and clipped to [0,1]; x+w and y+h do not exceed 1. Coordinates refer to the unmirrored input bitmap; the parent handles preview mirroring/cropping.
- `ms` is the actual `performance.now()` elapsed duration of the synchronous `detectForVideo` call. It excludes queue wait, initialisation, serialisation and camera FPS. No timing is estimated.
- `close` releases the detector, resets the OffscreenCanvas and closes the worker. No close acknowledgement is specified. Do not send further frames after close.
- Errors are explicit, not empty-success detections. The caller must handle both protocol `error` and the browser Worker's `error` event (for import/CSP/load failures).

## Local assets and exact pin

`@mediapipe/tasks-vision@1.4.0` was the actual available stable npm version on 2026-12-17. It was fetched via the prescribed open-source download node. The tarball's npm SHA-512 integrity was verified before extracting assets. Original runtime vendor files, package metadata, licence and full third-party NOTICE are preserved without edits.

| Runtime asset | Bytes |
|---|---:|
| `vendor/mediapipe/vision_bundle.mjs` | 156,393 |
| `vendor/mediapipe/wasm/vision_wasm_module_internal.js` | 336,913 |
| `vendor/mediapipe/wasm/vision_wasm_module_internal.wasm` | 14,754,828 |
| `models/efficientdet_lite0_uint8.tflite` | 4,563,519 |
| **Total runtime assets** | **19,811,653** |

Package source: https://registry.npmjs.org/@mediapipe/tasks-vision/-/tasks-vision-1.4.0.tgz

Model source (the exact requested official URL, no replacement needed): https://storage.googleapis.com/mediapipe-tasks/object_detector/efficientdet_lite0_uint8.tflite

Model SHA-256: `2e04c53bfeac0ac2a30c057c7e2a777594ce39baaac35a92f74fb1e8c4fc4e0b`.

The model's own embedded metadata reports name `EfficientDet Lite0 V1`, version `v1`, author `TensorFlow`, and licence `Apache License. Version 2.0 http://www.apache.org/licenses/LICENSE-2.0.` Its embedded `labelmap.txt` supplies the labels. See `models/NOTICE-model.json` for the extracted metadata, not metadata borrowed from a different current model card.

- MediaPipe package: **Apache-2.0**, with original `vendor/mediapipe/LICENSE` (12,331 bytes) and full `vendor/mediapipe/NOTICE` (1,385,900 bytes; contains third-party notices/licences).
- Model: **Apache-2.0** according to its embedded licence, with `models/LICENSE` preserved.
- Adapter and focused tests: **Apache-2.0** (SPDX headers); licence text available in the included LICENSE files.
- `vendor/mediapipe/NOTICE-assets.json` gives SHA-256 and exact byte counts for all preserved vendor/model assets, package tarball provenance and verified SHA-512 integrity.

## Runtime requirements and network policy

The delivered runtime has no npm, Node, browser automation or browser-global DOM dependency. It imports a local ES module and uses local module-WASM and a local model. No CDN, remote fetch, analytics or network label lookup is configured. Cross-Origin Storage is explicitly off.

Requires a secure context (HTTPS or localhost), module Workers, transferable ImageBitmap, WebAssembly and OffscreenCanvas. CPU inference still uses a WebGL-capable OffscreenCanvas for MediaPipe's image preprocessing; it is not a GPU inference delegate and is not a guarantee of compatibility with browsers lacking worker WebGL.

Serve `.mjs`/`.js` as `text/javascript`, `.wasm` as `application/wasm`, and `.tflite` as binary. The isolated test uses this CSP:

```
default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'
```

The root can remain entirely same-origin. If the parent allows camera/blob UI data, extend its policy only for those UI requirements. The original vendor bundle mentions an omitted local source-map file for devtools only; it contains no remote source-map URL.

## Observed validation (2026-12-17)

Real inference passed in Chromium `157.0.8103.78` on the granted parent node with CPU delegate and SwiftShader WebGL preprocessing. All 14 observed HTTP page/worker network requests were same-origin, no outside requests were attempted, no runtime exceptions were recorded, and both workers were observed to close. `tests/detector-result.json` contains the full protocol responses and network record.

- Official 640 x 416 photo: `dog` score `0.7890625` and `cat` score `0.7578125`. Actual measured calls: `132.79999995231628`, `62.09999990463257`, `61.59999990463257` ms.
- Blank 640 x 416 input: no detections; `60.39999985694885` ms.
- Parent's original generated 1792 x 1344 still-life `assets/sample.png`: `cup` `0.73828125`, `book` `0.6484375`, `bottle` `0.54296875`, and `dining table` `0.5234375`; `73.10000014305115` ms. These are actual model predictions, not inferred test labels or guaranteed correctness.
- A second worker accepted init/detect back-to-back, returned ready then the real cat/dog result, and closed.
- Separate explicitly mocked adapter unit tests passed lifecycle/bitmap ownership, CPU configuration, clipping, idempotent init, invalid inputs and late-close cleanup. They are not presented as model inference evidence.

## Focused validation and packaging boundary

Run `node tests/detector-chromium.mjs` on a machine with Node >=22 and installed Chromium (`CHROMIUM_PATH` optional). It serves only this root on ephemeral isolated localhost, launches a separate temporary Chromium profile, blocks non-local page/worker requests using CDP and enforces same-origin CSP. It exercises real inference on the official sample, a blank frame, protocol validation, repeat init, queued init/detect and close; the report is `tests/detector-result.json`.

The official `cat_and_dog.jpg` is **test-only**, acquired from the URL documented in Google's example notebook. Image-specific redistribution permissions have not been established. **Exclude `tests/fixtures/**` from every distributable ZIP; never publish the image or a screenshot containing it as an artifact.** Exclude `tests/detector-result.json` from distribution as a local machine-specific validation report. Keep `tests/detector-fixture-NOTICE.md` so this boundary is explicit. Do not run a broad root ZIP that silently includes the fixture.

Only `vendor/`, `models/`, `detector-worker.js`, focused `tests/detector-*` files, `tests/fixtures/` test input and this NOTICE are contributed here. No UI/portfolio edits or publications are performed.
