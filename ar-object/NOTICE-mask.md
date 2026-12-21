# Object segmentation adapter — provenance, protocol and validation

This is a personal/public standalone prototype component. It uses only public MediaPipe software, Google pretrained MagicTouch weights and the existing original generated `assets/sample.png`. It does not use Meta code, internal data, branding, external photographs, uploads or runtime CDN requests. Existing `vendor/mediapipe`, detector, UI, app, glitch, overlay and Baby-tracing files are unchanged by this work.

## Runtime and model decision

- **Google MagicTouch v1**, `models/mask/magic_touch.tflite`, **6,227,884 bytes (5.94 MiB)**. Downloaded unmodified from the version-pinned official Google URL: <https://storage.googleapis.com/mediapipe-models/interactive_segmenter/magic_touch/float32/1/magic_touch.tflite>. GCS generation observed: `1683146867404767`, last modified `2023-05-03T20:47:47Z`.
- Model SHA-256: `e24338a717c1b7ad8d159666677ef400babb7f33b8ad60c4d96db4ecf694cd25`.
- **`@mediapipe/tasks-vision@0.10.21`**, isolated under `models/mask/mediapipe-0.10.21/`; JS bundle and WASM unmodified. CPU delegate. Separate runtime assets are approximately **9.92 MB**, not a new npm dependency/install. The existing 1.4.0 vendor assets remain untouched.
- The existing 1.4.0 types declare `BrushMode` but its local bundle does not export it. Its `setImage(image); segment(strokes)` API supports v2; it rejects v1. Real v2 CPU inference took approximately **8 seconds/image** here, so it is **not shipped**. Its model is 30,525,312 bytes, above the requested 30 MB investigation threshold. See the current [official guide](https://ai.google.dev/edge/mediapipe/solutions/vision/interactive_segmenter/web_js).
- V1 uses `InteractiveSegmenter.segment(image, {keypoint: {x,y}})`, returning **one foreground confidence mask**, not separate background/foreground result masks. The raw model's associated `labels.txt` contains `background` / `subject`: this is **not a selfie/person-only model**. Its model card explicitly describes objects/animals/humans and photo object annotation; cup, bottle and book were tested.
- V1 model runs its fixed 512×512 graph; adapter caps the input's longest side to **512**, preserves aspect ratio, and nearest-neighbour expands the returned mask to **the entire original bitmap width and height**. No crop coordinates or box-shaped mask are returned.

## Licence and source records (source statements, not legal advice)

- Google model card, March 13, 2023, authors Valentin Bazarevsky and Ben Hahn, states **Apache License, Version 2.0**. A copy is `models/mask/MagicTouch-model-card.pdf`; source <https://huggingface.co/litert-community/MediaPipe-InteractiveSegmenter-MagicTouch/resolve/main/Model%20Card%20MagicTouch.pdf>, SHA-256 `b4accf5f7be991903646e6dd9765faa6974cdf69c5a9e84841684dffa27df0f1`. The binary's embedded associated labels do **not** provide the licence statement; the model card does. No licence is inferred from the labels.
- Npm package manifest for exact **0.10.21** states author `mediapipe@google.com`, licence **Apache-2.0**. Source tarball: <https://registry.npmjs.org/@mediapipe/tasks-vision/-/tasks-vision-0.10.21.tgz>, SHA-256 `343736570f433c0100ffc360dbe70f09cc502a5fc573f5cd95954692edc9cfde`. The tarball has no separate LICENSE/NOTICE file. The original JS/WASM file bytes and embedded comments are preserved except for the documented loader transformation below. `models/mask/LICENSE` is the existing vendor's Apache 2.0 text, copied without changing that vendor file.
- Adapter/tests are original code marked SPDX `Apache-2.0`. Test mask images are outputs of true local inference on the original generated still-life; no clearance or accuracy guarantee is claimed.
- All download work used a fresh `faas-oss` node and the prescribed public proxy. No public fetch ran on the parent's roleless repository node. No npm settings changed; npm was absent on the download node, so the exact public npm tarball was fetched via that prescribed proxy.
- `models/mask/NOTICE-assets.json` lists file sizes/hashes, URLs, version observations and the exact loader transformation. `node tests/mask-assets.mjs` verifies hashes and reverses the patch to reproduce the **exact original loader hash**.

### Module-worker loader transformation

The stock 0.10.21 loader calls `importScripts`, unavailable in module workers. Its original `vision_wasm_internal.js` was copied to `vision_wasm_module.mjs`, with `export default ModuleFactory;` appended. The adapter imports this factory, sets `self.ModuleFactory` immediately before task creation, and omits `wasmLoaderPath` so the library does not try to load it a second time. No eval, `importScripts` monkey-patching or security-control workaround is involved.

Making the generated loader strict (ES module) exposes a block-scoped `custom_dbg` fallback bug. Only `custom_emscripten_dbgn` was changed to `console.warn(UTF8ToString(str,len))`, preserving debug output. Original build comment and other implementation bytes remain intact. A new comment identifies both changes; the WASM and model are unmodified. No GPU delegate is used; the old MediaPipe graph still needs a worker WebGL upload canvas. A separate 2D OffscreenCanvas performs resizing/statistics; both are cleared at shutdown.

## Exact worker protocol

Create `new Worker('./mask-worker.js', {type: 'module'})`, on localhost/HTTPS with same-origin local JS, WASM and model assets.

```js
// Request
{type: 'init'}
// Reply
{type: 'ready'}

// Request: transfer ownership of bitmap; all coordinates normalized to full bitmap
{type: 'segment', bitmap: ImageBitmap, generation: 0, targetId: 'cup',
 box: {x: 0.035, y: 0.425, w: 0.3, h: 0.39},
 point: {x: 0.215, y: 0.62}} // point optional; defaults to box centre

// Success: pixels is transferred, not cloned
{type: 'mask', generation: 0, targetId: 'cup', width, height,
 pixels: ArrayBuffer, ms, coverage}

// Failure: no pixels, never a fake rectangle
{type: 'error', generation, targetId, code, message}
// code: NOT_READY | INVALID_REQUEST | UNSUPPORTED | NO_VALID_MASK | INFERENCE_ERROR

// Shutdown; no acknowledgement (worker closes)
{type: 'close'}
```

- `width`/`height` exactly match the request bitmap; `new Uint8Array(pixels).length === width * height`. Row-major, top-left origin; **0 = background, 255 = foreground**. Retained model confidences are **160..255**; lower-confidence and disconnected pixels are zeroed. Parent threshold **>=160** is correct. This is **not** an RGBA mask or a crop.
- `coverage` is `count(pixels >= 160) / (width * height)` for the **full image**, not the target box. `ms` is resize/statistics + CPU inference + validation/component extraction + full-size expansion, excluding init, caller bitmap creation and queue wait.
- `generation` must be a non-negative safe integer. `targetId` is a non-empty string (max256 chars) or safe integer. The box must be normalized, positive, inside the image; the supplied point must be finite, inside that box and `[0,1)` image bounds. Input cap **4,194,304 pixels**. Invalid input produces an error retaining request identity.
- All genuine transferred ImageBitmaps are closed on success, pre-init error, validation/inference error, unknown message, init/close with unexpected bitmap, and arrivals after close requested. Segmentation result masks close in a nested `finally`; task and both canvases close/clear on shutdown. Init is idempotent and messages serialized.
- Supported prompt: **one positive interior point**, or default target-box centre, for arbitrary visible object candidates such as cup/bottle/book. No class/text prompt, negative stroke, lasso or multi-point protocol. The model may segment more categories, but those are not verified here.
- Only the threshold-connected component containing the prompt is retained. Reject blank/transparent/near-uniform images, unconfident prompt, non-finite mask, empty/tiny/full-frame masks, essentially filled rectangles, components largely outside the target box and strong disconnected ambiguity. The box validates the mask but does not construct or crop it. Caller should additionally clamp to the current target box.
- Keep **one frame in flight**. Drop changed/lost target identities, outdated generation and results older than the caller's capture-time freshness budget. Do not show an old mask merely because it just returned. Caller owns camera/static-image scheduling, stale-mask hiding and user-click selection. Fast motion cannot be made exact by this snapshot segmenter.

## Tests and actual observations

Run from the prototype root:

```sh
node tests/mask-assets.mjs
node tests/mask-unit.mjs
node --check mask-worker.js
node tests/mask-browser.mjs
```

`mask-unit.mjs` is explicitly **MOCKED**: it verifies transfer protocol, CPU options, prompt/default validation, rejection rules, bitmap/result ownership, init retry/idempotence, serialization, inference errors and close. It is not inference evidence.

`mask-browser.mjs` launches **real Chromium 157 on the parent node**, a localhost server serving original assets, and a **module worker using real WASM/weights**; it does not import/edit the parent app/UI. It tests `assets/sample.png` at full **1792×1344** and parent-sized **640×480**. Runtime assets are same-origin; the test blocks external HTTP(S) requests. Report/evidence: `tests/mask-results.json`, `tests/mask-cup.png`, `tests/mask-bottle.png`, `tests/mask-book.png`.

| Prompt | Full-image coverage | Mask fill of its own bounding rectangle | Target-box fill | Adapter latency |
|---|---:|---:|---:|---:|
| cup | 6.89% | 71.13% | 58.86% | ~303–307 ms (first inference) |
| bottle | 8.23% | 84.98% | 72.57% | ~188–190 ms |
| book | 10.44% | 71.79% | 59.31% | ~182–185 ms |

All tested object interior pixels are255; tested background pixels **inside their target boxes** are0. The cup has a **hollow handle**, and bottle neck corner remains background0: direct evidence against a filled detection rectangle. Background click is rejected (even though raw model can confidently select irrelevant regions); black/white/grey blank inputs rejected; default cup-centre prompt works at640; five repeated640 bottle requests take approximately **168–169 ms**. Every successful browser reply is below850 ms on this host. This is a **single still-life and local CPU measurement**, not broad accuracy validation, a mobile benchmark, or a parallel detector/camera throughput claim. Parent integration is tested separately by the parent; this worker does not change it.

## Limitations

The model is not pixel-perfect, may merge nearby objects or miss thin features; lighting/noise/motion/occlusion degrade results, per its card. Conservative component/rectangle/box checks may reject legitimate rectangular books, tight boxes, small objects, occluded/disconnected parts or low-contrast scenes. Box-centre can lie in a handle/hole/background: user interior click is preferable. Transparent bottle worked on this sample, not all transparent materials. Nearest-neighbour mask upscaling cannot add detail beyond the512 input. CPU timing is host-specific. This is frame-wise interactive snapshot inference, **not tracking or real-time geometric truth**. No person/selfie feature is required or implied.

## Exact deliverable file list

Runtime/provenance:
- `mask-worker.js`
- `NOTICE-mask.md`
- `models/mask/magic_touch.tflite`
- `models/mask/LICENSE`
- `models/mask/MagicTouch-model-card.pdf`
- `models/mask/NOTICE-assets.json`
- `models/mask/mediapipe-0.10.21/vision_bundle.mjs`
- `models/mask/mediapipe-0.10.21/vision_wasm_module.mjs`
- `models/mask/mediapipe-0.10.21/vision_wasm_internal.wasm`

Tests/evidence:
- `tests/mask-assets.mjs`
- `tests/mask-unit.mjs`
- `tests/mask-browser-helper.mjs`
- `tests/mask-browser.mjs`
- `tests/mask-results.json`
- `tests/mask-cup.png`
- `tests/mask-bottle.png`
- `tests/mask-book.png`

Only those files were added/edited under the prototype root. Probe/download scratch files live outside that root and are not deliverables. No artifacts, ZIP, publication, repository work or parent node release performed by this worker task.
