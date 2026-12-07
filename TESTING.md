# Verification — supplied GIF/video integration

Browser tests run only against an isolated localhost server and Chromium. No shared data is written.

## Supplied backgrounds

- The uploaded ZIP has three scenes with WebM, MP4, poster, and GIF files. All 14 copied asset/document files were hash-checked against the upload.
- Each WebM was checked with ffprobe: silent VP9 video, 1280×720, 12 fps, yuv420p, limited/TV colour range, four-second duration.
- Chromium decoded and played each of the three supplied WebMs. Pause stops the playhead, and keyboard Play resumes it.
- No GIF, video, or large golden-hour atlas is downloaded before the first explicit background Play request. Initial display uses the supplied poster.
- Scene switching removes the old video's sources. Rapid selection uses the final choice; rejected playback preserves a still poster and retry control.
- Reduced-motion mode disables animation, shows a still, and does not automatically restart it.
- The site uses the supplied videos directly, not re-encoded copies. The included MP4 alternate is provided as a browser fallback; Safari/MP4 playback has not been verified here (the local ffprobe H.264 decoder was unavailable).
- Original GIF copies are preserved separately for reuse; the site does not render them as unpausable backgrounds.

## Regression checks

- Twelve choices: nine original atlas backgrounds plus three updated supplied golden-hour scenes.
- One-page sections, semantic landmarks, unique IDs, anchor targets, safe links, and exclusion checks for internal material.
- Keyboard controls, current-section navigation, project filtering/expansion, scanline toggle, focus dimming, light/dark reading panels, quick-menu focus and search, and text-only bounded terminal.
- Music remains locally hosted, off on entry, loaded on request, with real-click/keyboard playback, volume readout, pause/resume, background-tab stop, and blocked-playback feedback.
- Responsive widths 320, 375, 390, 540, 768, 820, 1024, 1440, 1920 px, without horizontal overflow.
- Native project panels and supplied MG Road poster remain available without JavaScript.
- Runtime requests stay same-origin, with no HTTP failures or JavaScript exceptions in the successful run.

Screenshots of desktop/mobile, supplied scene posters, reading panels, menu, and terminal were visually reviewed. The original music file, music-player JavaScript/CSS, and existing scene assets were preserved unchanged against the input package.

This is Chromium testing, not exhaustive cross-browser or accessibility certification. Musical taste is not human-auditioned here. No privacy/copyright guarantee is claimed.

Run `node tests/browser.mjs` with Node.js 22+ and local Chromium; `test-results/report.json` records the current result and check count. No npm packages or build step are needed to run the website.
