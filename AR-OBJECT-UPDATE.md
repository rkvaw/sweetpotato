# AR Particulate · v0.0.29

This ZIP is a drop-in update for the paper-journal portfolio. Extract and merge the **contents** of `sweetpotato-v29/` into the root of the existing `petsite` branch. Replace included files and merge the full `ar-object/` folder. Keep the existing `assets/`, `ar-worker.js`, `ar-recorder.js`, music, scenes, and other site files. Tests and this guide are optional. After GitHub Pages deploys, refresh and check for **v0.0.29** next to “A personal journal.” The repository and live site were not changed.

## Automatic Object Glitch: find → lock → glitch

**Enable camera** still opens the same page's camera, with Object Glitch selected. **No tap is required.** Auto excludes the detector’s `person` class. It ranks supported objects by confidence, usable size and proximity to the centre. A rejected outline can use another automatically selected point on the object. If attempts keep failing, Auto briefly skips that candidate and tries the next one.

A real MagicTouch mask is still required. With sufficient texture, a small local tracker matches only features taken from that silhouette. It shifts the existing mask with the object between model calls. The detector goes idle while the lock holds, and segmentation refreshes less frequently. If the tracker cannot find enough matching features or the mask is stale, the effect clears. If the lock is lost, Auto resumes finding an object. With insufficient texture to create a lock, an untracked mask remains subject to the short detector/mask expiry. Nothing uses a box as an effect substitute. The lightweight strip compositor runs for live Object Glitch on desktop and phones, with mobile load controls and a slower pixel fallback.

The existing detector and segmenter weights are unchanged. This version uses a small, model-free foreground texture matcher instead of adding NanoTrack and another inference runtime. It handles modest 2D motion rather than scale/rotation, extended occlusion, very fast motion, or arbitrary unknown objects. The detector still has a fixed vocabulary; tiny, glossy or low-texture objects can be hard. The target dropdown is optional; Face Follow, Baby Tracing, Performance and local recording remain separate. No camera data is uploaded.

## Verification

On Node 22.15+: `node tests/ar-object-inline.mjs`, `node tests/ar-object-inline.mjs --phone`, and `node tests/ar-camera-v29.mjs`. They cover no-tap acquisition, person exclusion, wrong/late mask rejection, camera lifecycle and visual tracking with known motion and ambiguous/absent texture. For a local Chromium smoke test with the real bundled weights and a synthetic moving image, set `AR_CHROME` to the browser or headless-shell executable and run `node tests/ar-browser-v29.mjs` (or add `--phone` to select the phone profile on the same browser). These are functional checks, not a real-device speed, accuracy or success-rate certification.

For a real-device check, try ten clear objects/scenes under ordinary lighting. Count a hit only if the correct object shows the glitch automatically, stays attached through a short move, and clears when the object leaves frame. Check separately on Android, iPhone and Mac; do not infer an 8/10 result from the synthetic tests.
