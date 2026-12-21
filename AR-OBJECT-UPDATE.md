# AR Particulate v26 — smoother mobile camera preview

Drop-in update for the paper-journal portfolio. Extract the ZIP and merge the **contents** of `sweetpotato-v26/` into the root of your existing `petsite` branch. Replace the included files and add or merge the whole `ar-object/` folder. Keep your existing `assets/`, `ar-worker.js`, `ar-recorder.js`, music, scenes and other site files. Tests and this guide are optional for deployment. Commit to `petsite`, wait for GitHub Pages to deploy, then refresh. No extra page, iframe, or second launch was added; the GitHub repository was not modified.

## What changed on phones

- The native preview requests **1280 × 720, up to 30 fps** on phones. This is a browser request, not a guarantee. Desktop still requests the existing 1920 × 1080 profile. Camera permissions and local-only video capture are unchanged.
- The preview starts with lighter worker inputs and smaller overlay canvases on phones. If animation frames stay slow, detection/masking, Face Follow sampling and Baby Tracing back off further. Once animation stays fast for a few seconds, they return to their normal phone settings. The camera feed itself keeps playing; slower effects may lag a little rather than putting more pressure on playback.
- The two object graphs start in sequence on phones to reduce the initial CPU spike. A reusable canvas can downscale camera frames on browsers that reject direct video-to-bitmap conversion or ignore its resize request. If a browser cannot run a model, the normal camera and supported modes still work.
- **Controls → Face Follow** pans and zooms using a video transform instead of changing video layout every frame. It still follows one nearby face in the current view and zooms back out when the face is lost. The same crop is used for recording and photos. Face Follow is opt-in and uses no identity recognition.
- Camera controls have larger touch targets. The Object Glitch palette and mask-only effect, Baby Tracing coordinates, and 10-second local recording controls are unchanged. Phone source resolution can affect recording detail; the recorder was not downscaled separately.

## Try on a phone

Open the site directly in Chrome on Android or Safari on iPhone. Connect over HTTPS and try without recording first. For Face Follow, use the front camera in good light. If model effects are unavailable on a browser/device, the camera can still run. All camera and model processing is local; no upload, audio capture or analytics were added.

## Verification

On Node 22.15+ from the merged site root: run `node tests/ar-object-inline.mjs`, `node tests/ar-object-inline.mjs --phone`, `node tests/ar-camera-v24.mjs`, `node tests/ar-camera-v25.mjs` and `node tests/ar-camera-v26.mjs`. Tests use a simulated camera and model replies and cover desktop/phone settings, adaptive fallback and recovery, transform/crop math, mask-only rendering and bounded bitmap fallback. Real Android/iOS performance and Safari camera/WASM/codec compatibility have not been measured here.
