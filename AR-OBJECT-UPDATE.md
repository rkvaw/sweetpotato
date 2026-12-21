# AR Particulate v24 — camera polish

Drop-in update for the paper-journal portfolio. Extract the ZIP and merge the **contents** of `sweetpotato-v24/` into the root of your existing `petsite` branch. Replace the included files and add or merge the whole `ar-object/` folder. Keep your existing `assets/`, `ar-worker.js`, `ar-recorder.js`, music, scene files and other portfolio styles/scripts. `tests/` and this guide are optional for deployment. Commit to `petsite`, wait for GitHub Pages to deploy, then refresh the site. The ZIP is not a new site or a separate camera page.

## What's changed

- **Enable camera** opens the existing in-page dialog and requests native browser permission in the same click. It no longer shows the enable/retry card while waiting for permission or the first frame. The retry/sample/image card appears only after the camera fails or permission is denied. There is no artificial wait, page navigation, iframe or second click on successful launch.
- The two modes are **Object Glitch** and **Baby Tracing**. Focus Lens, mode numbers, the mode-help copy, the live-camera readout and the bottom camera notice were removed from the camera view. The object panel stays quiet in Auto when no target is found, but still makes an explicitly selected lost target clear.
- Object detection uses sharper live inputs and a lower score floor. An occasional centre-crop pass can pick up a smaller centred object when the full image has no confident non-person target. EfficientDet-Lite0 and MagicTouch weights are unchanged; labels and masks are still approximate, not identity recognition. Try selecting a detection or tapping inside the object to refine the silhouette.
- Object Glitch adds subtle violet and blue strokes on stationary as well as moving subjects. Only masked foreground pixels are affected, never the whole frame or box. A brief failed refresh may keep the previous mask only if it's fresh and still matches the same target. The effect clears when the mask expires or is lost. Reduced motion disables distortion.
- Baby Tracing's source coordinates have no background plates; the numbers and leader lines use the same pale colour as the wires.

The existing camera-free sample and local image input, photo saving and local recording are still available. Camera frames and chosen images are processed locally, with no microphone or uploads. Initial model assets are served from the same host and may load after the camera starts. Use HTTPS or localhost and a current Chrome or Edge. GitHub and the live site have not been updated by this work.

## Verification

From the merged site root on Node 22.15+, run `node tests/ar-object-inline.mjs` and `node tests/ar-camera-v24.mjs`. These check the flow with synthetic permission/camera and worker replies; the stationary tint and trace labels are checked against generated pixels and drawing calls. The detector's centre-crop geometry and cadence are checked with simulated graph outputs. Real webcam/browser quality and detection-accuracy changes were not measured here.
