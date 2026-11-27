# Verification — one-page résumé edition

Tests cover the personalised portfolio using an isolated localhost server and Chromium. They do not read or modify any shared production data.

Verified scope:

- Exactly three top-level page sections: Main, About Me, Projects.
- Résumé-based name and intro; no Meta-related role or internal terms in visible page content, and no personal contact fields.
- Valid same-page navigation and current-section highlighting on scroll.
- Semantic HTML, one main landmark, one main heading, and unique element IDs.
- Safe external-link attributes and accessible names for interactive controls.
- Keyboard skip link and keyboard/click activation of the virtual LED.
- Project filters and inline contribution panels.
- Optional playground opens and resizes its canvas correctly.
- Square, sine, and triangle waveforms; frequency/duty readouts; reset behaviour.
- Reduced-motion initial pause, explicit opt-in to playback, and paused reset.
- Responsive layouts at 320, 390, 540, 768, 820, 1024, 1440, and 1920 px without horizontal page overflow.
- Native contribution panels work by keyboard even when JavaScript is disabled.
- No external runtime requests, HTTP errors, or JavaScript exceptions.

Desktop and mobile screenshots were visually checked. This is Chromium testing, not exhaustive cross-browser testing or accessibility certification.

Re-run: `node tests/browser.mjs` with Node.js 22+ and Chromium. The generated `test-results/report.json` contains the result and check count for that run. No npm dependencies are required.
