# AR Particulate v23 — inline Object Glitch update

This ZIP is a drop-in update for the paper-journal v22 portfolio, **not** a new site. `index.html` is the existing portfolio homepage with its in-page camera updated. There is no separate prototype page, iframe, route, redirect, build step or backend.

## Apply to the portfolio

1. Extract this ZIP and open the `sweetpotato-v23` folder.
2. Merge **the contents** into the root of your existing site (the `petsite` branch of `rkvaw/sweetpotato`). Replace `index.html`, `ar-loader.js`, `ar-runtime.js` and `ar-camera.css`. Add the entire `ar-object/` folder. Keep your existing `assets/`, `ar-trace.js`, `ar-worker.js`, `ar-recorder.js`, other styles/scripts, music and scenes. `tests/ar-object-inline.mjs` and this guide are optional for deployment.
3. Commit the update to `petsite`. After GitHub Pages finishes deploying in Actions, open `https://rkvaw.github.io/sweetpotato/#ar-particulate` and refresh. The GitHub repository and live deployment were not modified by this work.

## Try it

- Click **Enable camera** on the portfolio. The native dialog opens and requests browser permission immediately from the same click. Once permission is granted, the camera feed appears in that dialog without waiting for the model. **Object Glitch** is selected by default.
- Try a well-lit cup, bottle or book. The detector identifies supported classes. Tracking connects recent detections by class and overlap; it is not object identity recognition. **Object controls** lets you choose from current detections, return to Auto target, toggle distortion and source coordinates, and adjust strength. Tap inside a detected object to refine the silhouette prompt. If a manually selected track is lost, it is not silently replaced by another target.
- Distortion affects only shifted pixels inside the **estimated foreground mask**. No usable fresh mask means no distortion, not a rectangular fallback. Masks can be incomplete for blur, occlusion, reflection, transparency or unfamiliar objects. Reduced motion disables image distortion without stopping object detection.
- Use **Use sample instead** or **Choose image** if you do not grant camera permission. With the camera already running, **Controls → Use sample / Choose image** switches input within the same dialog and stops the camera. Local images are PNG/JPEG/WebP under 25 MB and up to 24 megapixels; they are not uploaded. Baby Tracing and Focus Lens retain their original illustrated sample. You can switch back to **Enable camera** from Controls.
- **Baby Tracing** and **Focus Lens** remain available and reuse an open camera stream. Photo and the existing up-to-10-second local recording/download include the rendered camera view and effects, not the controls. Browser recording/codec support varies. Close, Escape (with Controls closed), leaving or hiding the tab stop capture and model processing; returning does not reopen the camera.

## Model and browser notes

EfficientDet-Lite0 detection and MagicTouch segmentation run in Web Workers using same-origin MediaPipe/WASM files supplied in the prototype. Detection begins only after a camera or image source is active in Object Glitch; the segmentation assets load after a supported target is found. Their combined first-use transfer is about 36 MB uncompressed, so the camera can be visible before the effects are ready. The bundled sample is a separate ~2.7 MB image. Inference uses downscaled frames; the normal camera and export resolutions are preserved. No microphone, upload, API key, external inference service or new storage is used. The site host still receives ordinary asset requests. See `ar-object/NOTICE-detector.md`, `ar-object/NOTICE-mask.md`, `ar-object/NOTICE-glitch.md` and bundled licenses for provenance.

Serve via HTTPS or localhost; do not open `index.html` from `file://`. Current Chrome or Edge is recommended. At the merged site root, run `python3 -m http.server 8000 --bind 127.0.0.1` and open `http://127.0.0.1:8000/#ar-particulate`. For a camera-free check, use the bundled sample and try selecting the cup or bottle. No camera trick bypasses the system permission. If the model is unsupported, the camera and other effects still work.

## Verification for this update

- Passed a Node 22 integration test (`node tests/ar-object-inline.mjs`) with a synthetic camera, DOM and worker replies: same-click permission request, no added page/iframe, auto and manual targeting, tap coordinates, stale-mask and lost-target handling, stream reuse, denial and sample fallback, reduced motion, and teardown.
- Passed prototype detector/mask adapter unit tests, asset integrity checks, and 14 rendering/targeting checks. Bundled weights, WASM files and notices match the attached prototype byte for byte.
- Chromium could not start with its sandbox enabled in the build environment, so the integrated model was not rerun in a real browser here. Physical phone/Safari and end-to-end image quality or frame rates are not verified by the synthetic checks.
