# Verification — crisp Baby Tracing edition

All tests use only an isolated local server, Chromium's synthetic webcam and generated frames. No physical camera or shared/production data is used.

- `node tests/worker-checks.mjs`: 17 deterministic tracking tests across 76 frames. Stable IDs under small translations, blank/lost features, unrelated/repetitive texture rejection, reset/generation, finite bounds, measured contours, noise/exposure, search-range loss and stale output. The worker preserves the prior validated tracking implementation; fast motion, textureless areas, rotation and parallax remain limitations.
- `node tests/trace-checks.mjs`: 8 layout tests. Deterministic stationary geometry, bounded density, mobile clutter limits, measured contour frames, no invented geometry on blank/invalid input, source-pixel coordinate labels, label collision avoidance and thin no-blur strokes/red crosshairs. The trace renderer has no shadow blur or moving sparkles.
- `node tests/browser.mjs`: portfolio regression plus camera lifecycle, default Baby Tracing, two-mode selector, Element Lab removal, measured markers/regions/labels, Focus Lens selection/zoom/filter/loss, coordinate and density controls, stream reuse, reduced motion, Close/Escape, tab hiding and responsive camera controls. Old portfolio media, music and project panels remain tested. No runtime/HTTP/outside-origin errors in a successful run.

- `node tests/recorder-checks.mjs`: validates the ten-second bound/encoder headroom, MP4/WebM selection and unsupported capability handling.
- The browser suite also records real simulated-camera clips: manual Stop, automatic limit and decoded playback/duration; writes actual local downloads to ignored test-results/downloads; checks video-only recording tracks, Cancel/Discard, close cleanup, mobile controls and unavailable MediaRecorder behaviour. No real webcam or user footage is recorded. Downloaded test files are not included in the website ZIP.

Actual browser screenshots use a simulated camera or the illustrated local sample. They are not physical-phone evidence. The new short flower-tracking recording was examined to guide fine pale frame lines, red crosshairs, sparse connections and compact numeric tags; the reference recording/crops are not packaged or published.

R tags identify measured contour patches, not whole recognised objects. Feature tags describe measured source-image pixel coordinates. Wires show point proximity only. No baby/person recognition, learned subject segmentation, hand-pose recognition, temperature sensing, depth or world-anchor capability is claimed.

The camera opens in-page on one Enable camera click and never bypasses browser permission. No microphone/API/model/upload/analytics/account/storage is added. Closing/hiding/escaping stops tracks. Camera processing remains local; hosting requests still occur. CSP and local assets remain. Existing media/font assets are hash-checked against the previous package. No Meta source/internal information is used.

Tests use Node.js 22+ and Chromium, need no npm install, and close browser/server. Ignored test-results/ holds screenshots/reports. Physical iPhone/Pixel/Safari, performance certification and exhaustive accessibility certification are not claimed.
