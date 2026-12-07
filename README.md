# Personal portfolio — five-area edition

One scrolling page: Main, About Me, Projects. The cleaner layout is unchanged: larger system sans-serif text, visible navigation, no wordmark/after-hours label/footer, and one bottom dock with Play/Pause, Volume, and Change area.

## Background rotation

10. MG Road golden hour
11. KR Market golden hour
12. Lalbagh golden hour
13. Vidhana Soudha sunflare
14. Vashi Station — slower front-plaza loop

The single Change area button rotates through the list and returns to 10. There are no left/right arrows or dropdown.

## Vashi assets

The attached `vashi-station-front-slow-crt.zip` supplies the new artwork and animations. No new scene was generated. The files were copied without changing their bytes, using shorter filenames:

- `assets/custom-scenes/scenes/vashi-station-crt.webm` — supplied silent 1280×720, 20 fps, 6.75-second CRT loop, about 2.6 MB.
- `vashi-station-crt.mp4` — supplied MP4 alternative.
- `vashi-station-clean.webm` — supplied video without CRT effects, about 2.3 MB.
- `vashi-station-poster.webp` — supplied still image, about 221 KB.
- `vashi-station.gif` — original supplied 640×360 shareable GIF, about 3.9 MB; not used for site playback.

The package's source notes are preserved as `assets/custom-scenes/vashi-source.md` and `vashi-source-manifest.json`. Their original relative paths refer to the attached source ZIP; the live filenames are recorded in `assets/custom-scenes/manifest.json`.

Only the poster loads when Vashi is selected while motion is off. Native video loads only after motion has been explicitly enabled. Videos stay silent; the music player is independent.

Menu → Scanlines switches between Vashi's supplied CRT and clean WebM videos. Our extra scanline overlay is suppressed for this area to avoid double scanlines. Changing CRT mode restarts that area's video from the beginning. If motion is off, its clean poster stays visible. Other areas retain the previous overlay behaviour; Vidhana Soudha has scanlines baked into the supplied GIF/video that cannot be removed by our overlay toggle.

Menu → Play background motion enables the loop; the same setting pauses it. Reduced-motion preferences force a still image. Backgrounding a tab pauses scene playback. Unsupported video browsers keep a still poster and a retry control. Vashi CRT has the supplied MP4 alternative; Vashi clean and Vidhana Soudha use WebM only.

## Music and privacy

The original four-minute music file and player are unchanged. Sound remains off on entry and downloads only after Play, with quiet initial volume and gentle fades. Leaving the tab pauses music; returning does not automatically resume it. No stock music, streaming embeds, external scripts, analytics, cookies, microphone access, or persistent storage are added. The hosting provider still receives ordinary asset requests.

The résumé content and previous exclusions remain. No company source code/internal information, credentials, phone/email fields, or raw résumé images are in this package. Supplied artwork is used as user-provided material; no blanket copyright/privacy guarantee is claimed.

## Upload the update

The agent has not pushed or changed your live repository.

1. Extract the ZIP and upload the contents inside `sweetpotato` to the root of **petsite**, replacing matching files.
2. Include the new Vashi files under `assets/custom-scenes/`, preserving their paths.
3. Replace `scenes.js`, `interactions.js`, `index.html`, and the updated manifest/docs. The rest of the site can be uploaded together without changing the audio.
4. Commit to petsite. GitHub Pages will rebuild from its configured source. No main or Pages-settings changes are needed.
5. Force-refresh with Command+Shift+R on Mac if the old version is cached.

Code asset URLs use `?v=12`. Old unused files from earlier uploads are not loaded by this edition. Do not upload the ZIP itself as the website.

## Local preview and tests

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open http://127.0.0.1:8000. No build or dependencies needed to run the site. Relative paths work under `/sweetpotato/`.

```sh
node tests/browser.mjs
```

Requires Node.js 22+ and a local Chromium binary; no npm packages. Tests run only on localhost, close the server/browser, and write into ignored `test-results/`. Both `browser.mjs` and `ui-checks.mjs` are included. See TESTING.md for coverage and limitations.

Further supplied scenes can be appended to the `areas` list in `scenes.js`. The one Change area button automatically cycles the updated list.
