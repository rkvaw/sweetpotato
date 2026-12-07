# Verification — Vashi Station edition

Isolated Chromium tests run only against localhost; no shared data is written.

- Change area cycles 10 → 11 → 12 → 13 → 14 → 10 with no old arrows/dropdown.
- All five silent video backgrounds decode and play. Vashi is 1280×720 with a 6.75-second duration; Vidhana Soudha remains 640×360 with a three-second duration.
- Vashi CRT and clean video alternatives load correctly via the existing scanline setting. No extra CSS scanlines are stacked on either Vashi variant.
- Poster-first loading, no GIF/video/audio request before explicit Play, real pause/resume, rapid area cycling, and reduced-motion stills.
- Existing music, volume/mute, playhead preservation, keyboard controls, and background-tab pause without automatic resume.
- The clearer one-page layout, branding/footer removal, large fonts, dock and navigation, menu search/focus, filters, native project details, themes, and text-only terminal.
- Responsive widths 320, 375, 390, 540, 600, 768, 1024, 1440, 1920 px: no sideways page overflow; visible navigation and dock.
- No-JavaScript poster/native details, and no JavaScript errors, HTTP failures, or third-party runtime requests in the successful run.

The seven copied Vashi asset/source files were hash-verified against the attached ZIP. Both WebMs were inspected with ffprobe: VP9, silent, 1280×720, 20 fps, TV colour range, 6.75 seconds. The prior four areas and music files were preserved.

Desktop/mobile/menu and Vashi screenshots are visually reviewed. This is Chromium testing, not exhaustive browser/accessibility certification or a physical low-end-phone benchmark. Supplied MP4 fallback/Safari playback is not verified here. The original music has not been human-auditioned in this session; no copyright/privacy guarantee is claimed.

Run `node tests/browser.mjs` with Node.js 22+ and Chromium. The result and check count are in `test-results/report.json`. No npm dependencies are needed.
