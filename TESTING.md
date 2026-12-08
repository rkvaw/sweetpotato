# Verification — complete paper-journal site

The website contains the full Main, About Me, and Projects sections. The rejected postcard generator is absent from the markup, runtime script list, and final package. The five supplied scene video/poster files and original four-minute audio are preserved unchanged.

The isolated Chromium suite covers:

- Cream-paper design, local serif font loading, small clean body text, and compact upper-right music player.
- One-page sections, résumé content, exclusions, unique IDs, valid anchors, and safe external links.
- Accessible native controls and keyboard skip link.
- Quiet autoplay is attempted once at 3%. Isolated browser runs verify both an allowed-autoplay policy and a policy that requires a user gesture; blocked autoplay leaves a working Play button and message.
- The selected muted scene autoplays on entry, including when audible music autoplay is blocked. Pause scene freezes its playhead. Only the active video is requested; original GIFs are not fetched.
- Entry with reduced-motion uses only a poster, with no video sources. Turning off the preference does not automatically resume animation. Reload starts scene autoplay again under normal motion preferences.
- Actual audio play, volume/mute, pause/resume, keyboard operation, and stop when tab is hidden.
- All five supplied scene videos play/pause inside the frame; Change area cycles them and wraps.
- Vashi clean/CRT variants and reduced-motion stills.
- Four project summaries, expandable contributions, filtering, and current-section navigation.
- Responsive layouts at 320, 375, 390, 600, 768, 1024, 1440, and 1920 px without horizontal overflow.
- No-JavaScript poster and native project contribution panels.
- No JavaScript exceptions, HTTP failures, or third-party runtime requests in the successful run.

Actual desktop/mobile, About, and Projects screenshots are visually reviewed. This is Chromium testing, not exhaustive accessibility/browser certification or physical-phone performance testing. MP4/Safari support varies and is not verified here; unavailable video leaves a still poster. Music taste is not human-auditioned in this session. No legal clearance or zero-data-collection guarantee is claimed.

The packaged serif font is the unchanged STIXGeneral.ttf from the public matplotlib distribution, with its font notice/OFL licence included in assets/fonts/STIX-LICENSE.txt. It loads locally, not from a font service.

Run `node tests/browser.mjs` with Node.js 22+ and local Chromium. Tests run only on localhost, close the browser/server, and write reports/screenshots into ignored test-results/. Both browser.mjs and ui-checks.mjs are included. No installation or build is needed for the website itself.
