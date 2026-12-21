# AR Particulate v27 — quicker first Object Glitch on phones

Drop-in update for the paper-journal portfolio. Extract the ZIP and merge the **contents** of `sweetpotato-v27/` into the root of your existing `petsite` branch. Replace included files and merge the whole `ar-object/` folder. Keep your existing `assets/`, music, scenes, `ar-worker.js`, `ar-recorder.js` and other site files. Tests and this guide are optional for deployment. Commit to `petsite`, wait for GitHub Pages to deploy, then refresh. No separate page or second launch was added. The GitHub repository and live deployment were not modified.

## What changed

- On phones, the **Enable camera** click starts the native permission request first, then lets the object worker warm while the camera is opening. The workers receive no frames until the camera is live. No models load on page entry; there is no new request for camera data or permission. The two model initialisations stay staggered on phones to protect preview playback.
- When first finding a target, the phone can take up to three appropriately spaced detection snapshots before returning to its normal schedule. The first snapshot skips the optional second detector pass so a clear result can arrive sooner. Classification confidence and confirmation rules are unchanged. A slower phone backs off and the preview does not restart.
- The first silhouette uses a smaller, bounded frame. A rejected automatic mask can get up to two quicker retries using different points within the **same object box**. Explicit taps keep the chosen point. The first valid mask paints immediately; later updates stay paced. No masks are guessed, no rectangle is shown, and the violet/blue styling remains unchanged.
- Baby Tracing, opt-in Face Follow, the 720p mobile camera request, and local photo/video recording are unchanged. Camera and model inference remain local. Cold first use still has to load the same model files; weak lighting, motion, or a poorly defined subject can delay a valid mask.

## Verification

On Node 22.15+ in the merged root: `node tests/ar-object-inline.mjs`, `node tests/ar-object-inline.mjs --phone`, `node tests/ar-camera-v24.mjs`, `node tests/ar-camera-v25.mjs`, `node tests/ar-camera-v26.mjs`. The phone flow simulates model warmup while permission is pending, frame-free warmup, faster early detections, early same-object mask retry, immediate first-mask paint and the existing mobile backoff. These tests don't measure a physical phone's speed or a first load over a real network.
