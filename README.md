# Paper-journal portfolio — complete site

A complete one-page personal portfolio for Ramesh Vawadra. Main, About Me, and Projects are sections on the same page, not separate routes. Warm cream paper, small clean text, serif headings, original supplied scenes, and a small music player in the upper-right of the main section.

The postcard-making tool was removed as requested. There is no form, guestbook, terminal, top-left logo, or separate footer. The scene frame looks like a paper photograph; it is decorative, not a download tool.

## Upload to your existing site

1. Download and unzip this package.
2. Open `https://github.com/rkvaw/sweetpotato` and switch to **petsite**.
3. Choose **Add file → Upload files**.
4. Drag the contents **inside** the extracted `sweetpotato` folder, not the ZIP or the enclosing folder. Keep the `assets` folder and its subfolders intact.
5. Commit directly to petsite with a message such as `Switch to the complete paper-journal portfolio`.
6. Your existing GitHub Pages source will rebuild from petsite. Check the Pages deployment under Actions.
7. Visit `https://rkvaw.github.io/sweetpotato/`. On Mac, force-refresh with Command+Shift+R if it shows the previous layout.

No new Pages configuration, merge to main, terminal, password sharing, install, or build is needed. The agent has not modified the repository or live site.

### Important files

- `index.html` — all three sections, actual résumé-based content, music and scene controls.
- `journal.css` — full responsive paper-journal design.
- `app.js` — current-section highlighting and project filters.
- `scenes.js` — five selectable supplied scene videos, pause and CRT control.
- `music.js` — audio play/pause, quiet volume, fades and tab-hide handling.
- `assets/custom-scenes/scenes/` — all scene videos and still posters used by this version.
- `assets/audio/quiet-workbench.mp3` — the existing original four-minute music track.
- `assets/fonts/` — local open-source heading font and its licence notice.

This ZIP contains the full runtime site, not just changed files. Original large GIF copies, previous unused scene files, and the rejected postcard tool are not needed to run it and are not bundled. The supplied video/poster bytes are preserved. Older uploaded files may remain in GitHub without affecting this version; only the paths referenced by index.html and the current scripts load.

The versioned asset URLs use `?v=14` to avoid cached code from previous editions.

## Content

- Main: personal introduction, role, clear links and a rotating supplied scene.
- About Me: bio, toolkit, selected previous experience and education.
- Projects: four résumé-based experience summaries with expandable contributions and filters.
- Contact: the supplied personal GitHub profile; no invented email, phone, contact form or résumé download.

Meta-related roles, internal technical details, company code, credentials and raw résumé screenshots are excluded. Project summaries describe experience; they are not presented as open-source product code. Review the public wording before uploading.

## Audio and scenery

Music and scene animation start **off**. Visitors can play them independently. Only the current still poster is downloaded initially; audio and video are requested after an explicit Play click. The music player is in the upper-right of Main, not fixed across the page. It has Play/Pause and a quiet volume slider, with no visible track title. It stops when the tab is hidden and does not resume automatically.

The five supplied areas are 10 MG Road, 11 KR Market, 12 Lalbagh, 13 Vidhana Soudha, and 14 Vashi Station. Change area cycles them in the framed scene. Play scene enables the silent loop. Reduced-motion preferences force still scenery.

Vashi has supplied clean and CRT versions; CRT switches them. Vidhana Soudha has scanlines already baked into the supplied image. The other scenes use a subtle optional overlay. Existing supplied artwork and the original track are unchanged. Browser codec differences may leave a still poster if a video is unavailable; Vidhana Soudha/clean Vashi have WebM only, with no promised Safari fallback.

The music is an original synthesised draft from tones/noise, not a copied recording. Its provenance is in assets/audio/README.md. Listen before publishing; no legal clearance or zero-data-collection guarantee is claimed. Ordinary hosting requests still reach the provider. No external music embeds, analytics, cookies, persistent storage or microphone access are used.

## Local preview

Optional, if you want to view it before uploading:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Run from the extracted sweetpotato folder and open http://127.0.0.1:8000. Relative paths work under the GitHub Pages `/sweetpotato/` path.

## Verification

Tests are in tests/browser.mjs and tests/ui-checks.mjs. Run with Node.js 22+ and Chromium (`CHROME_BIN` can name its location):

```sh
node tests/browser.mjs
```

No npm dependencies. Tests use an isolated localhost server and close it and the browser. Test screenshots/reports go under the ignored test-results directory. See TESTING.md for results and limitations.
