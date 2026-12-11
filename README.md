# Paper-journal portfolio — polished Baby Tracing edition

Full one-page personal site. The AR camera stays inside the portfolio: click **Enable camera**, allow the browser's permission, and use the native camera dialog. No new page/tab or iframe.

## Update the live site

Download and extract the ZIP. On `https://github.com/rkvaw/sweetpotato`, select **petsite** → Add file → Upload files. Upload the contents **inside** the extracted sweetpotato folder to the repository root, including all folders and updated files. Commit to petsite. Existing GitHub Pages settings stay the same; check its deployment under Actions. Then open `https://rkvaw.github.io/sweetpotato/` and force-refresh (Mac: Command+Shift+R).

The full ZIP includes index.html, ar-loader.js, ar-runtime.js, **ar-trace.js**, ar-worker.js, ar-camera.css, ar-section.css, scenes.js, music.js, ar-particulate/ and assets/. Runtime version is **v20**. The agent has not changed the GitHub repository or live site. No build, API keys, passwords, hosting change or merge to main is needed.

## What changed

**Element Lab is removed.** Only two modes remain:

- **Baby Tracing — default:** fine pale frames around measured contour patches, subdued gold edge lines, small red crosshairs, thin wires and compact source-pixel coordinates. No broad glow or moving sparkles in this mode. Labels avoid overlap, the display uses measured point positions, and mobile gets fewer frames. Tracing details controls coordinates, connections, edge paths and balanced/detailed density.
- **Focus Lens:** select a measured image feature, follow its local magnified crop and choose zoom (1.5–4×) and Natural/Monochrome/Invert/Thermal tint/Edge view. Lost points clear rather than silently switching to another object.

The reference-inspired frames are based on actual 2D edge measurements, not complete object segmentation or baby/person recognition. R labels are contour-patch IDs; numeric tags are feature IDs and source-image pixel coordinates. Wires indicate local point proximity, not semantic relationships. Thermal tint is not a temperature measurement. Fast motion, weak texture, occlusion and rotation can still lose tracking.

## Camera and privacy

Camera access begins only after the Enable camera click and browser permission. Permission denial offers retry guidance and a camera-free sample, not a bypass. Close, Escape, Stop camera, hiding the tab or leaving the page stop capture. Returning never automatically reopens it. Mode switching reuses the same stream. Music/scenery pause behind the panel; only previously enabled scenery resumes on closing, not music.

Frames are processed locally. No microphone, external model/API, video upload, analytics, cookies, storage, account or spreadsheet access is added. Save photo is an explicit local download; avoid sensitive surroundings. Hosting still receives normal page/asset requests. HTTPS (GitHub Pages) or localhost is needed. No physical iPhone/Pixel/Safari testing is claimed.

## Existing portfolio

Main/About Me/Projects, cream-paper styling, compact upper-right music, local fonts and the four résumé-based summaries remain. Music attempts 3% autoplay with a browser-blocked Play fallback. Five supplied silent scenes auto-start except under reduced motion, with Pause, Change area and CRT controls. Media and font bytes are preserved. No Meta code, internal material, credentials or original résumé screenshots are bundled. The rejected postcard maker and separate footer remain absent. Old AR bookmarks redirect to the portfolio section.

## Local preview / tests

Optional: run `python3 -m http.server 8000 --bind 127.0.0.1` from the extracted sweetpotato folder and open http://127.0.0.1:8000. No Python launcher or installation is required for GitHub Pages.

Node.js 22+ and Chromium: `node tests/worker-checks.mjs`, `node tests/trace-checks.mjs`, and `node tests/browser.mjs`. Tests use deterministic generated frames and Chromium's synthetic camera, no physical camera or production data. Results/screenshots go in ignored test-results/. See TESTING.md and ar-particulate/README.md for limits.
