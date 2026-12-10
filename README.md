# Paper-journal portfolio — complete site

A complete one-page personal portfolio for Ramesh Vawadra. Main, About Me, Projects, and a small AR Particulate entry are sections on the same page. Warm cream paper, small clean text, serif headings, supplied scenes, and a compact music player in the upper-right. AR Particulate launches a separate opt-in webcam experience.

The postcard-making tool was removed as requested. There is no form, guestbook, terminal, top-left logo, or separate footer. The scene frame looks like a paper photograph; it is decorative, not a download tool.

## Upload to your existing site

1. Download and unzip this package.
2. Open `https://github.com/rkvaw/sweetpotato` and switch to **petsite**.
3. Choose **Add file → Upload files**.
4. Drag the contents **inside** the extracted `sweetpotato` folder, not the ZIP or the enclosing folder. Keep the `assets` folder and its subfolders intact.
5. Commit directly to petsite with a message such as `Add AR Particulate webcam experience`. Include **ar-particulate/index.html** (the whole folder), **ar-section.css**, and the updated **index.html**. All other site and media files are included too.
6. Your existing GitHub Pages source will rebuild from petsite. Check the Pages deployment under Actions.
7. Visit `https://rkvaw.github.io/sweetpotato/`. On Mac, force-refresh with Command+Shift+R if it shows the previous layout.

No new Pages configuration, merge to main, terminal, password sharing, install, or build is needed. The agent has not modified the repository or live site.

### Important files

- `index.html` — all portfolio sections, résumé content, music/scene controls and AR launch link.
- `ar-section.css` — the small AR Particulate journal entry.
- `ar-particulate/index.html` — the supplied self-contained webcam app, integrated with return navigation and privacy copy; fonts and licence notices remain embedded.
- `journal.css` — full responsive paper-journal design.
- `app.js` — current-section highlighting and project filters.
- `scenes.js` — five selectable supplied scene videos, pause and CRT control.
- `music.js` — audio play/pause, quiet volume, fades and tab-hide handling.
- `assets/custom-scenes/scenes/` — all scene videos and still posters used by this version.
- `assets/audio/quiet-workbench.mp3` — the existing original four-minute music track.
- `assets/fonts/` — local open-source heading font and its licence notice.

This ZIP contains the full runtime site, not just changed files. Original large GIF copies, previous unused scene files, and the rejected postcard tool are not needed to run it and are not bundled. The supplied video/poster bytes are preserved. Older uploaded files may remain in GitHub without affecting this version; only the paths referenced by index.html and the current scripts load.

The versioned asset URLs use `?v=18` to avoid cached code from previous editions.

## Content

- Main: personal introduction, role, clear links and a rotating supplied scene.
- About Me: bio, toolkit, selected previous experience and education.
- Projects: four résumé-based experience summaries with expandable contributions and filters.
- AR Particulate: a small experience entry with a launch link; camera is optional on the separate page, not opened by the portfolio.
- Contact: the supplied personal GitHub profile; no invented email, phone, contact form or résumé download.

## AR Particulate

After publishing, open the section from the navigation and choose **Open the experience**. The AR page uses the same browser tab, so portfolio music/scene playback stops when you leave it. A Portfolio link returns to the AR section.

The attached HTML is integrated at `ar-particulate/index.html`. Choose **Explore sample scene** for a camera-free demo, or **Enable camera** and allow it through the browser. No microphone is requested. Camera frames are analysed locally; no recognition model, external API, 3D anchor or uploaded video is involved. Save photo downloads a local image. Back to intro, leaving the page, or hiding the tab releases camera tracks. Do not photograph sensitive surroundings.

This is an experimental 2D edge/motion effect, not true 3D tracking. Use the direct HTTPS GitHub Pages URL in Chrome/Edge. Mobile downloads and embedded previews often cannot request camera access. Physical-phone and Safari camera behaviour is not verified here; tests use a synthetic Chromium webcam. Permission denials are handled with guidance, not bypassed.

The AR app is about 161 KB and is not loaded until its link is opened. Its embedded fonts and effect worker need no CDN or package install. A restrictive Content Security Policy blocks network connections from that page. It doesn't request your personal Google account or spreadsheet. The provided Python launcher is optional for the standalone attachment and is not needed or bundled for GitHub Pages.

Meta-related roles, internal technical details, company code, credentials and raw résumé screenshots are excluded. Project summaries describe experience; they are not presented as open-source product code. Review the public wording before uploading.

## Audio and scenery

Music attempts to start automatically at **3% volume** on entry. Many browsers block audible autoplay, even at low volume. When blocked, the player returns to Play and announces that the visitor must click; the code does not bypass browser restrictions or repeatedly retry. This attempt can request the 2.4 MB MP3 during initial load, so audio is no longer strictly lazy. The initial attempt uses native audio without waiting on a gesture-blocked AudioContext; manually requested playback retains the gentle gain fades.

Scene animation now **starts automatically**, muted and independent of music, when the page is visible and reduced-motion is not enabled. The selected scene's video downloads on entry; other scene videos are not preloaded. Pause scene stops it, and Change area continues the selected playback setting in the new scene. A hidden tab pauses scene work; returning resumes it only if it was playing before. If a browser rejects video playback, a still poster and Play scene fallback remain. No GIF is used for unpausable autoplay.

The music player stays in the upper-right of Main, with Play/Pause and a volume slider, no track title. Music pauses when the tab is hidden and does not automatically resume on return. Reload attempts quiet music and muted scene autoplay again.

The five supplied areas are 10 MG Road, 11 KR Market, 12 Lalbagh, 13 Vidhana Soudha, and 14 Vashi Station. Change area cycles them in the framed scene. Pause scene / Play scene controls the silent loop. Reduced-motion preferences force still scenery, including on initial entry; disabling that preference does not automatically restart animation.

Vashi has supplied clean and CRT versions; CRT switches them. Vidhana Soudha has scanlines already baked into the supplied image. The other scenes use a subtle optional overlay. Existing supplied artwork and the original track are unchanged. Browser codec differences may leave a still poster if a video is unavailable; Vidhana Soudha/clean Vashi have WebM only, with no promised Safari fallback.

The music is an original synthesised draft from tones/noise, not a copied recording. Its provenance is in assets/audio/README.md. Listen before publishing; no legal clearance or zero-data-collection guarantee is claimed. Ordinary hosting requests still reach the provider. No external music embeds, analytics, cookies, persistent storage or microphone access are used.

## Local preview

Optional, if you want to view it before uploading:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Run from the extracted sweetpotato folder and open http://127.0.0.1:8000. Relative paths work under the GitHub Pages `/sweetpotato/` path.

## Verification

Tests are in tests/browser.mjs, tests/ui-checks.mjs, and tests/camera-checks.mjs. Run with Node.js 22+ and Chromium (`CHROME_BIN` can name its location):

```sh
node tests/browser.mjs
```

No npm dependencies. Tests use an isolated localhost server and close it and the browser. Test screenshots/reports go under the ignored test-results directory. See TESTING.md for results and limitations.
