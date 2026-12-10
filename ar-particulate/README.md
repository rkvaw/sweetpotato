# AR Particulate — supplied webcam experiment

Integrated from the user's `Open Living Digital Reality.html` attachment. The embedded font files and their existing notices are retained. The worker/camera/effect algorithms were not replaced with an external library.

## How it opens

The portfolio's AR Particulate entry links to this separate page. The main portfolio does not embed it, start the camera, or download the app until the link is opened. The experience uses the same tab, so portfolio music and scene playback stop when navigating away.

On the experience, camera access starts only through **Enable camera** and the browser's permission prompt. **Explore sample scene** works without camera access. A **Portfolio** link returns to the journal. The camera stops on Back to intro, when the tab is hidden, or when leaving the page.

## What it does

It analyses small local image frames, follows image edges/motion, and draws luminous contours and particles. The brighter edition uses saturated cyan, sky blue, violet, pink, lime, and amber with stronger cached glows and slightly larger particle cores. Light intensity starts at 78%; lower it in Field controls if preferred. Particle/contour count limits and camera analysis resolution are unchanged; no flashing effect or new library was added. It is an experimental 2D webcam effect, not subject recognition, depth sensing, 3D tracking, or anchored AR.

Full frame shows the uncropped camera image. Fill screen crops to cover the view. Save photo creates a download on the visitor's device; it does not upload anything. Avoid photographing anything sensitive. Browser/OS camera permissions still apply.

No microphone is requested (`audio: false`), no external network requests or analytics are added, and a restrictive Content Security Policy blocks network connections from this page. Its code, embedded fonts, canvases, and local worker stay in the browser. The hosting provider still receives the request for the page; this is not a zero-data-collection guarantee.

## Hosting

Use a direct HTTPS page, such as GitHub Pages. On a phone, avoid downloaded-file previews or embedded webviews. Normal desktop testing can use localhost. No server-side processing or API keys are required.

For an optional local preview, run `python3 -m http.server 8000 --bind 127.0.0.1` from the portfolio root, then open `http://127.0.0.1:8000/ar-particulate/`. The supplied start.py launcher is not needed for the hosted site and is not packaged.

If permission is denied, use browser/OS site camera settings before trying again. Close other camera apps if the camera is busy. No code route bypasses permission refusals.

## Verification limits

Camera tests use Chromium's simulated webcam, never a person's physical camera. No physical Pixel/iPhone/Safari testing is claimed. Performance and framing vary by device. Font notices remain inside index.html.
