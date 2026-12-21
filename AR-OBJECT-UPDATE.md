# AR Particulate v25 — steadier objects and Face Follow

Drop-in update for the paper-journal portfolio. Extract the ZIP and merge the **contents** of `sweetpotato-v25/` into the root of your existing `petsite` branch. Replace the included files and add or merge the whole `ar-object/` folder. Keep your existing `assets/`, `ar-worker.js`, `ar-recorder.js`, music, scenes and other site files. Tests and this guide are optional for deployment. Commit to `petsite`, wait for GitHub Pages to deploy, then refresh. No separate page, extra launch or iframe was added. The GitHub repository was not modified.

## Object Glitch

- The local detector and mask workers warm up in parallel after a camera or image source starts in Object Glitch (if glitch is enabled). A good candidate gets a mask without waiting for a separate model download to start. On a capable device, the scheduler tries a fresh detection every 220 ms and a mask refresh every 300 ms instead of 360/460 ms. There is one object job in flight at a time, with slower pacing on slower devices. These are scheduling targets, not measured frame rates or guaranteed speedups.
- Weaker live labels need repeat evidence. Very confident ordinary detections can show right away. Auto ignores a one-off toothbrush label and needs repeated strong evidence before choosing a toothbrush. A plausible manual detection remains selectable in Object controls. Tracking is geometric; nearby objects with similar appearance can still be confused. EfficientDet-Lite0 has a fixed class list, so unknown objects can still be mislabelled or omitted. The weights were not replaced or retrained, and accuracy on a real camera has not been measured.
- The existing violet/blue effect stays inside the estimated silhouette and remains visible without movement when a valid mask is available. Tap inside a recognised object to refine the mask. No valid fresh mask means no distortion or rectangular fallback. Baby Tracing and its plain wire-colour coordinates are unchanged.

## Face Follow

With the live camera open, choose **Controls → Face Follow**. It works with either effect and is off by default. The camera smoothly crops to a head-and-shoulders, portrait-style framing and follows one nearby face. If the face leaves the shot, the view eases back out. This is a digital crop of the current feed, not Apple's Center Stage hardware or recognition. It cannot see beyond the camera frame or provide additional optical detail. If several people are visible, it tries to stay with the current face until that face is lost; it does not know anyone's identity. On a phone, try the front camera. Photo and recording use the same crop, including front-camera mirroring.

Face boxes, object frames and still-image processing stay on this device. Workers shut down when you close or leave the camera; Face Follow resets off when you close or switch to a sample/still. Model/WASM assets are served from the same site; no microphone, analytics, upload or remote model call is added. See `ar-object/NOTICE-face.md` and original model/runtime notices. Use HTTPS or localhost in a current Chrome or Edge.

## Tests

From the merged root on Node 22.15+: `node tests/ar-object-inline.mjs`, `node tests/ar-camera-v24.mjs`, `node tests/ar-camera-v25.mjs`. These cover camera/worker wiring with simulated replies, confidence and target stability, centre/crop projection and smoothing, and the v24 rendering regressions. They do not validate real-camera quality, cold-start time, live inference rate, or physical device compatibility.
