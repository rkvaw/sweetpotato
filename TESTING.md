# Verification — four-area edition

The isolated Chromium suite covers:

- Areas 10–13: one Change area button cycles MG Road, KR Market, Lalbagh, Vidhana Soudha and wraps back.
- One bottom dock with Play/Pause and Volume; no background arrows/dropdown, music title, wordmark, after-hours label, or footer.
- Larger system sans-serif page/UI fonts, higher-contrast navigation, and 44 px controls.
- Silent supplied videos, poster-first loading, real pause/resume, rapid scene changes, and reduced-motion stills.
- Four-minute local music, volume/mute, real-click and keyboard playback, pause/resume playhead, and background-tab pause without automatic resume.
- Same-page navigation, menu search/shortcut/focus return, project filters, contribution expansion, light/dark reading panels, and text-only terminal commands.
- Responsive layouts at 320, 375, 390, 540, 600, 768, 1024, 1440, and 1920 px: no horizontal page overflow, dock in viewport, visible menu, and readable font sizes.
- Native project details and supplied default poster without JavaScript.
- No JavaScript exceptions, HTTP failures, or third-party runtime requests in the successful run.

Desktop/mobile, menu, and Vidhana Soudha screenshots were visually reviewed. The previous supplied area assets and existing audio were preserved. The added GIF was hash-checked against the attachment and converted into a 640×360, three-second, silent VP9 WebM with TV colour range, verified with ffprobe. Chromium decoded and played area 13 with the existing pause control. Its original GIF is included; baked scanlines cannot be removed by the site's optional overlay toggle. Area 13 has WebM only, with a still poster fallback if the browser cannot play it.

A first test attempt reached all interactive/layout checks but stalled in the test harness's no-JavaScript wait. The harness was corrected to use native browser events in that case and the complete suite was re-run. The website code was not the source of that timeout.

This is Chromium testing, not exhaustive cross-browser/accessibility certification or a physical low-end-phone performance test. MP4/Safari fallback is included but unverified here. Music taste was not human-auditioned; no blanket privacy/copyright guarantee is claimed.

Run `node tests/browser.mjs` using Node.js 22+ and Chromium. Tests make only localhost requests, close their server/browser, and put results under ignored `test-results/`. Both browser.mjs and ui-checks.mjs are included.
