# Personal portfolio — four-area edition

A single scrolling portfolio with Main, About Me, and Projects. Larger, softer system sans-serif fonts are used for the page, navigation, and player; only the optional terminal keeps a monospace font. No external font downloads.

## Changes in this edition

- Removed the `ramesh.exe / after hours` label, top-left wordmark, and entire bottom footer.
- Areas **10, 11, 12** remain MG Road, KR Market, and Lalbagh. Added **13 · Vidhana Soudha** from the supplied `vidhana-soudha-lofi-sunflare.gif`, preserving the original GIF and creating a smaller silent WebM plus still poster.
- One bottom dock: **Play/Pause + Volume**, and **Change area** with the current area's name.
- One Change area button cycles 10 → 11 → 12 → 13 → 10. No left/right arrows or background dropdown.
- No music track title shown in the interface. The existing local four-minute instrumental is unchanged.
- Moved background-motion, scanlines, and dimming controls into the clearer Menu, rather than crowding the player. Background animation remains opt-in and pausable.
- Larger navigation sits on a high-contrast panel. Body text is 17 px on desktop and 16 px on mobile. Player controls remain at least 15 px with 44 px button targets.
- Removed unused old scene assets from this new ZIP. The site's code never requests them; old uploaded GitHub files can be deleted optionally.

## Update petsite

The agent has not pushed or changed the live repository.

1. Unzip the package and upload the files inside `sweetpotato` to the repository root on **petsite**, replacing matching files.
2. Include `assets/custom-scenes/` and `assets/audio/`, keeping their directory paths.
3. Replace `index.html`, `styles.css`, `portfolio.css`, `scenes.css`, `app.js`, `interactions.js`, `scenes.js`, and `music.js`/`music.css` together.
4. Commit to **petsite**; GitHub Pages will rebuild from your configured source. No changes to main or Pages settings are needed.
5. Force-refresh the site with Command+Shift+R on Mac if the old layout is cached.

The code uses `?v=11` asset URLs. `custom-scenes.css` is no longer needed; its poster styling is included in `scenes.css`.

**Optional cleanup:** after this edition is working, remove the old `assets/scenes/`, `tools/bengaluru-stills/`, `tools/build-scenes.py`, `tools/build-bengaluru.py`, `tools/build-bengaluru-gold.py`, and `custom-scenes.css` from the repository if they remain from previous uploads. They are not loaded by this version. Do not delete `assets/custom-scenes/` or `assets/audio/`.

## Local preview

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

No build or installation required. Open http://127.0.0.1:8000. Relative paths work under `/sweetpotato/`.

## Backgrounds and music

The first three backgrounds use the supplied WebM videos, MP4 alternates, and still posters. Area 13 uses a three-second, 640×360 WebM converted from the supplied GIF, about 269 KB instead of the original 3.26 MB GIF. The GIF has scanlines baked into its pixels; the scanline toggle only changes our extra overlay and cannot remove those baked lines. No MP4 is included for area 13; unsupported video browsers retain the still poster. GIF originals are included for reuse, but not used for runtime playback. Only a still poster loads initially; video starts through Menu → Play background motion. Press the same control to pause. Reduced-motion preferences disable movement. The background is silent; music is independently controlled.

Change area resets a paused scene to its poster. If the visitor already enabled background motion, it continues in the newly selected area. Only the active video's sources are kept loaded.

Music remains off by default and is downloaded only after Play. The four-minute MP3 is about 2.4 MB, locally hosted, with a quiet default volume and gentle fades. Leaving the tab pauses it and returning does not automatically resume. There are no YouTube/Spotify/radio embeds or music-service requests. No credentials, tracking, microphone access, cookies, or persistent storage are added. The hosting provider still receives normal asset requests.

The source/provenance note remains in `assets/audio/README.md`; music is synthesised from original tones/noise, not a stock-library recording. Listen before publishing; no blanket copyright/privacy guarantee is claimed.

## Future areas

Send new GIF/video assets when ready. Each new area can be added to the `areas` list in `scenes.js`; the single Change area button automatically cycles the list. Prefer a small silent WebM/MP4 loop and still poster alongside the GIF, so real pause works without heavy GIF downloads.

## Tests

`node tests/browser.mjs` runs isolated localhost browser checks with Node.js 22+ and Chromium. No npm dependencies. `tests/ui-checks.mjs` holds the checks; both files are included. Screenshots/reports are written to ignored `test-results/` only. See `TESTING.md` for coverage.

The résumé content and privacy exclusions are retained. No company source code or internal material, credentials, phone/email fields, or raw résumé screenshots are packaged. Without JavaScript, the default poster, normal links, and native project details remain available; JS-only dock/menu tools stay hidden.
