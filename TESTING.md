# Verification — inline three-mode camera

Tests use an isolated local server, Chromium's simulated webcam, and deterministic generated frames. No physical camera, human image data, production service, or shared data is accessed.

## Worker

`node tests/worker-checks.mjs`: 17 tests across 76 frames. Covers stationary features, signed translations, stable IDs, blank/lost features, unrelated and repetitive texture rejection, reset/generation, bounds, measured contours, pure camera pan suppression, local moving foreground, simultaneous pan/local motion, noise/exposure tolerance, search-range loss, stale gesture clearing and invalid input/resize. Timing is Node VM timing, not device performance. Local tracking uses validated patches and forward/backward correspondence, with bounded search at 112×84 and contour analysis capped at 320×240. Fast motion, rotation and parallax remain limitations.

## Browser

`node tests/browser.mjs`: existing one-page portfolio regression, local scenes, music, filters, navigation, 320–1920px layouts and no-JavaScript portfolio panels, plus inline camera tests:

- No camera access before click. One Enable camera click opens the native dialog and requests video-only access without changing URL or creating another tab/iframe.
- Camera denial/retry guidance and sample fallback; no bypass.
- Baby Tracing defaults on and draws measured local features/contours. Background music and scene pause.
- Focus Lens selects an actual image feature, follows it, zooms, exercises all five filters and clears/loss handling.
- Six elemental models, button selection, injected synthetic motion messages for UI accumulation/opt-out. Worker tests separately verify motion measurement; no real hand-pose recognition is claimed.
- Mode changes reuse the video stream, reduced-motion controls, intensity and fit toggles.
- Close/Escape/Stop and tab-hidden release tracks; returning never automatically reopens the camera.
- Portrait, tablet and landscape controls; URL remains unchanged. No runtime errors/failed HTTP requests/outside-origin requests in a successful suite.

Visual screenshots show simulated camera shapes, not physical surroundings. Source/pixel labels describe measured features, not recognised objects. Nearby-point wires are aesthetic proximity links, not detected semantic structure. Baby Tracing is a mode name, not a baby/person recognition function. Element illustrations are simplified schematic orbits, not accurate physical trajectories. Thermal tint is not temperature sensing.

No external model/CDN, account/API key, microphone, upload endpoint, analytics or storage was added. The camera renderer/worker load lazily on the first click; CSP restricts script/worker sources to this site. Ordinary hosting requests still reach the provider. Supplied scene/audio/font bytes are preserved against the prior package; original recordings are not bundled. No Meta repository code or private résumé attachment is used.

Physical Pixel/iPhone/Safari testing, finger-pose gestures, real 3D tracking, exhaustive accessibility certification or performance certification are not claimed. Save photo is an explicit local image export. The current site needs no build and runs on HTTPS GitHub Pages or localhost.
