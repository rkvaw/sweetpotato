# Verification — minimal yellow edition

The dependency-free browser test runs only against an isolated localhost server with Chromium. It does not read or modify production or shared data.

Coverage:

- Three top-level sections and same-page navigation: Main, About Me, Projects.
- Personalised résumé content and checks for excluded work-related details and contact fields.
- Semantic landmarks, unique element IDs, valid anchor targets, and safe external-link attributes.
- Accessible control names, keyboard skip link, and keyboard operation of the motion toggle.
- Static gradient by default, explicit start/stop, and reduced-motion support without automatic restart.
- Current-section navigation and readable sticky header on scroll.
- All four project panels expand and collapse, with contribution details.
- Wearable/sensing filters and selected-button state.
- Responsive layouts at 320, 375, 390, 540, 768, 820, 1024, 1440, and 1920 px without horizontal page overflow.
- Project panels expand by keyboard even when JavaScript is disabled.
- No external runtime asset requests, HTTP failures, or JavaScript exceptions.

Desktop and mobile screenshots are visually reviewed after the run. This is Chromium testing, not exhaustive cross-browser testing or accessibility certification.

Re-run with `node tests/browser.mjs` using Node.js 22+ and Chromium. Its `test-results/report.json` records the result and passed check count.
