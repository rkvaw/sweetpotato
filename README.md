# Pixel-loop portfolio

Original generated pixel artwork and custom animations behind Ramesh's one-page portfolio. No artwork, GIFs, music, or code was copied from Lofi Cafe.

## What's included

- **Your supplied Bengaluru golden-hour set:** MG Road Metro (the default), KR Market, and Lalbagh Glass House now use the exact poster/video files from the attached `bengaluru-golden-hour-assets.zip`. No new artwork was generated. The files are stored separately in `assets/custom-scenes/` so the original project assets are not overwritten.
- The three supplied silent 1280×720 videos are four-second loops. WebM is selected first with MP4 as a browser fallback. They load only after Play; a still poster is shown before then. Supplied GIF copies are retained for download/reuse, not used for unpausable playback.
- **Bengaluru after dark:** MG Road Metro in the rain, KR Market with marigold stalls, and Lalbagh Glass House in the mist. The six Bengaluru scenes are stylised interpretations, not location footage, and also come as muted WebM files.
- **Night scenes:** rainy café, night train, and late-night desk.
- **Warm light:** sunrise café (peach/lavender morning, small distant birds), sunset train (salmon sky and sunlit motes), and golden-hour desk (honey light, dust and coffee steam).
- Every scene has a still PNG, a four-second looping GIF, and a compact WebP sprite atlas. The warm scenes have no rain layer; the light stays stable without flashing.
- The fixed background stays behind Main, About Me, and Projects. Dark reading panels keep the résumé content legible as you scroll.
- Previous/next and scene selector switch backgrounds; play/pause controls real animation playback.
- Optional scanlines are confined to the background, not painted over text.
- Focus dims the scenery further. The theme button switches reading panels between dark and light.
- Quick menu, terminal, project filters, scroll progress, and inline project contributions remain.

All backgrounds start **paused**, and prefer-reduced-motion disables playback. Inactive browser tabs stop animation. The three supplied golden-hour backgrounds use native video Play/Pause; the other nine choices use Canvas sprite atlases. No animated GIF is used directly as a website background. Only the active video is kept loaded, and it is unloaded when switching scenes. The poster stays available as a fallback if playback is unavailable.

**Music:** a new locally hosted four-minute original instrumental, “Quiet Workbench” (64 BPM, soft electric-piano-like tones, bass and subdued percussion). No external recordings or samples were used. The small player starts off and loads the MP3 only after an explicit Play click, then fades in at a quiet default. Pause fades out and preserves the playhead. Backgrounding the tab pauses music, and returning requires another Play click. Volume is adjustable from 0–35%.

The 80 kbps MP3 is about 2.4 MB. There are no YouTube/Spotify/radio embeds, third-party music requests, cookies, listening analytics, stored preferences, or microphone access. The ordinary hosting provider still receives asset requests. The sound is synthesised, not a stock recording; audition it before publishing. It repeats with a soft ending, not a promise of gapless MP3 playback. The track and music-player code are unchanged from the previous package.

## Publish the update

The agent has not pushed or changed your live GitHub site.

1. Unzip the package and open the `sweetpotato` folder.
2. In `rkvaw/sweetpotato`, select the **petsite** branch.
3. Use **Add file → Upload files**, and upload the contents inside this folder—not the enclosing folder or ZIP.
4. Upload the new **assets/custom-scenes/** folder, **custom-scenes.css**, and updated **scenes.js** and **index.html**. Keep the existing **assets/audio/**, **music.js**, **music.css**, and **assets/scenes/** files. If uploading the complete package, preserve all folder paths and replace matching site files; no install, GIF regeneration, or build is required.
5. Commit to **petsite**. Your configured GitHub Pages source will rebuild from that branch; no changes to `main` or Pages settings are needed.

The site code asset version in `index.html` is `?v=9`; music files keep their previous version because they did not change. The usual site address is `https://rkvaw.github.io/sweetpotato/`. Check the Pages deployment result under Actions before assessing the update; if old content persists, force-refresh.

## Local preview

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open http://127.0.0.1:8000. No install or build is needed to run the site. All assets are local, with relative paths compatible with `/sweetpotato/`.

## Custom animation sources

`assets/custom-scenes/manifest.json` and its README describe the exact files you supplied. WebM sizes are about 269 KB (MG Road), 315 KB (KR Market), and 397 KB (Lalbagh), versus multi-megabyte GIF copies for two scenes. These video/poster files are used directly, with no conversion. The supplied GIFs contain baked scanlines; the site uses the videos/posters without those lines and adds an optional separate background-only scanline layer.

`assets/scenes/manifest.json` describes the original atlas assets, which are preserved for the nine other background choices. The old golden-hour atlases remain in the package for compatibility but are not loaded by the three updated scene choices.

The GIF copies are 640×360 with 48 frames and a four-second loop, using a fixed 128-colour palette. Night scenes add rain, puddle ripples, and steam. Warm scenes use periodic sunlit dust paths, small bird movement, and coffee steam—no global brightness flashing. These layers were added in code over original generated pixel art. Some rain/steam details in the source artwork remain part of the still image.

To customise or regenerate the GIFs and atlases, install the public open-source Pillow package and run:

```sh
python3 -m pip install Pillow
python3 tools/build-scenes.py
```

This helper regenerates the six original loops from local PNGs. For the Bengaluru artwork, run `python3 -m pip install Pillow numpy imageio-ffmpeg` followed by `python3 tools/build-bengaluru.py`. Run `python3 tools/build-bengaluru-gold.py` for the golden-hour edition. These two scripts use the included source stills in `tools/bengaluru-stills/` and lets you tune rain, glow, and fog. Both run offline and only write into `assets/scenes/`.

## Privacy and content

The résumé-derived text remains unchanged apart from the shorter hero. Meta-related roles, internal details, code, branding, metrics, credentials, contact fields, and the raw résumé screenshots are not included. Other company projects remain descriptive experience summaries, not open-source releases.

There is no analytics, persistent storage, external script, API, or hardware connection. Runtime network activity is only same-origin asset loading, including audio after Play; user-clicked external links go to the supplied GitHub profile. The terminal never interprets arbitrary input as code.

## Audio source

The generated recording and composition are included for this personal project, with no stock-library or streaming-service dependencies. `assets/audio/track.json` records duration, tempo, source and size. `assets/audio/README.md` documents the source. To regenerate the same original track, install public open-source numpy and ffmpeg, then run `python3 tools/build-music.py`. The helper synthesises tones and noise offline; normal site operation does not need these dependencies. When replacing the track later, update the source note and ensure the new file is suitable for your intended use.

## Verification

Run `node tests/browser.mjs` with Node.js 22+ and local Chromium. It tests only localhost and closes the browser and server. Set `CHROME_BIN` if needed. The generated report/screenshots go to Git-ignored `test-results/`.

The site still works without JavaScript: MG Road golden-hour poster, navigation, résumé text, and native project panels. Scene switching and other JS controls are hidden in that case. See `TESTING.md` for the browser/asset checks.
