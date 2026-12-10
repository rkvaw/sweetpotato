# Verification — AR Particulate edition

The portfolio remains a one-page paper-journal site with a small AR Particulate section. Its launch link opens the supplied camera app as a separate page, not in an iframe. The portfolio makes no getUserMedia request and does not load the AR document on entry.

Verification uses Chromium, an isolated localhost server, and a **synthetic webcam only**. It never reads a person's physical camera.

Portfolio checks retain the prior résumé content, five local scenery loops, music autoplay attempt at 3% with blocked/allowed fallback, pause/mute/keyboard controls, reduced-motion stills, one-page navigation, project filters and native contribution panels, mobile widths, and no-JavaScript fallback.

Camera checks cover:

- Brightness edition: saturated particle colours, stronger halos, slightly larger cores, default 78% intensity. Pixel-level checks in the illustrated sample verify colourful rendered particles and increased brightness when intensity changes; image analysis/particle-count budgets remain unchanged.

- Entry and illustrated sample with no camera request.
- Explicit Enable camera request, camera-denied error/retry guidance, no microphone requested (`audio:false`).
- Synthetic camera capture, effect canvas, local worker behaviour, default uncropped framing, Fill screen/Full frame, intensity and effect pause.
- Back to intro stops all camera tracks; hiding the tab stops them and never automatically reopens capture.
- Return-to-portfolio link navigates out of the camera page.
- AR entry/start/return layout at mobile portrait, tablet, and landscape sizes.
- No JavaScript errors, HTTP failures, or third-party runtime requests in the completed run.

The camera app was read from the attached HTML and reviewed; embedded fonts and their source notices are preserved. The integration adds return navigation, privacy/limitation text and a restrictive CSP with `connect-src 'none'`. There is no external model, recognition, depth map, 3D anchor, analytics, account request, microphone or upload endpoint. Local photo export is user-triggered and not a server upload.

The still illustration on the portfolio AR entry is original SVG markup, not a live camera preview or hardware diagram. No Meta repository code, credentials, or private résumé images are used. Existing scenes/audio are hash-preserved against the input package.

This is not physical Pixel/iPhone/Safari testing, a performance certification, or a blanket privacy/copyright guarantee. Browser/OS permissions and codec support vary. Host requests still occur; camera frames stay local in this code.

Run `node tests/browser.mjs` using Node.js 22+ and Chromium. It uses fake media and explicit isolated permission settings, closes server/browser, and writes screenshots/results under ignored test-results/. The page itself needs no build or installation.
