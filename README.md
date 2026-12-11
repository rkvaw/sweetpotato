# Paper-journal portfolio — inline camera edition

The full one-page personal portfolio retains Main, About Me, Projects, five supplied scenes and the 3% music autoplay attempt. AR Particulate now opens directly **inside the same page** from Enable camera: no new tab, route or iframe.

## Upload the complete site

1. Download and extract this ZIP.
2. In `https://github.com/rkvaw/sweetpotato`, select **petsite**.
3. Choose Add file → Upload files. Upload the contents **inside** the extracted sweetpotato folder to the repository root, preserving assets and subfolders.
4. Include updated index.html, ar-loader.js, ar-runtime.js, ar-worker.js, ar-camera.css, ar-section.css, scenes.js, music.js and ar-particulate/. The ZIP includes everything, not just changes.
5. Commit to petsite. Existing GitHub Pages settings remain unchanged; check its deployment under Actions.
6. Open `https://rkvaw.github.io/sweetpotato/` and force-refresh (Mac: Command+Shift+R).

No build, API keys, password sharing, hosting migration or merge to main is required. The agent has not pushed or changed the live site. Runtime asset versions use `?v=19`. The old AR page redirects visitors to the main AR section without opening their camera.

## AR Particulate

Click **Enable camera** in the portfolio and allow browser camera access. The dialog opens directly with **Baby Tracing** selected. You can switch modes while the camera stays on:

- **Focus Lens:** select a tracked edge, zoom its local crop and choose Natural, Monochrome, Invert, Thermal tint or Edge view. Lost selection clears rather than switching to another object.
- **Element Lab:** Hydrogen, Helium, Carbon, Neon, Iron and Gold illustrations. Buttons always work; left/right motion swipes or touch/mouse swipes cycle models. Disable Motion gestures if needed. These are local motion gestures, not finger-pose recognition; moving the camera, parallax or poor lighting can interfere. Atom orbits are visual schematics, not accurate electron trajectories.
- **Baby Tracing (default):** measured image edges, small brackets, nearby-feature wires, feature IDs and source-pixel coordinates. Local patch checks improve stable correspondence. There is no recognition of babies/people/objects or anchored 3D model. Wires describe point proximity, not semantic relationships.

Effects use the vivid palette and 78% starting intensity. Controls retain effect toggle, Full frame/Fill screen, switch camera and explicit local photo download. Close, Escape, Stop camera, hiding the tab or leaving the page stop camera tracks. Reopening resets to Baby Tracing. The camera never automatically reopens when returning to the tab.

The renderer/worker load lazily after the button click. Opening the panel pauses portfolio music and scenery. Closing resumes scenery only if it was enabled, never music. If camera access fails, the dialog gives retry guidance and offers a sample rather than bypassing permissions.

All image processing is local. No microphone (`audio:false`), external recognition model, APIs, analytics, cookies, persistent storage, uploads, account or spreadsheet access is added. Hosting requests still reach the provider. Save photo creates a local image; avoid sensitive surroundings. HTTPS (GitHub Pages) or localhost is needed. Chrome/Edge are the tested browsers; physical iPhone/Pixel/Safari behaviour is not verified.

## Existing portfolio

The cream-paper aesthetic, compact upper-right music, clean fonts and supplied silent scene video/poster bytes are retained. Music attempts 3% autoplay once, falling back to Play if the browser blocks it. Scene animation auto-starts muted except under reduced-motion preference; Pause and Change area remain. The four résumé-based project summaries are not presented as open-source product code. No Meta-related roles, internal technical details, credentials or original résumé screenshots are bundled.

The rejected postcard-making tool, separate footer, terminal and branding are absent. Original large GIFs and unused older styles are not bundled. The five areas remain 10 MG Road, 11 KR Market, 12 Lalbagh, 13 Vidhana Soudha and 14 Vashi Station.

## Preview and testing

For local preview: `python3 -m http.server 8000 --bind 127.0.0.1` from the extracted sweetpotato folder. Open http://127.0.0.1:8000. The provided start.py launcher is unnecessary for this integrated site.

Run `node tests/worker-checks.mjs` for deterministic local tracking tests and `node tests/browser.mjs` for Chromium's synthetic camera plus portfolio checks (Node 22+ and Chromium). Tests need no npm dependencies, use only localhost and fake media, and close server/browser. Results and screenshots go in ignored test-results/. No physical camera or user data is read in the tests. See TESTING.md and ar-particulate/README.md for limitations.
