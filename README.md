# sweetpotato

A one-page personal portfolio with three main sections:

1. **Main** — name, firmware-developer introduction, experience highlight, and decorative circuit artwork.
2. **About Me** — bio, toolkit, selected previous experience, and education.
3. **Projects** — four résumé-based summaries, expandable contributions, and a small optional signal playground.

Navigation scrolls to sections on the same page; it does not open separate pages. The current section is highlighted as you scroll. The circuit and terminal aesthetic is a visual theme, with no hardware connection.

## Run locally

No install or build is needed:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open http://127.0.0.1:8000. All assets are local. HTML, CSS, and vanilla JavaScript only.

## Add to the existing sweetpotato repository

The GitHub repository has not been changed. Extract the ZIP and copy the files **inside** its `sweetpotato` folder to the root of your local `rkvaw/sweetpotato` checkout. Include the new `portfolio.css` file; it contains the one-page layout styles.

Review on a branch:

```sh
git switch -c resume-portfolio
git add index.html styles.css portfolio.css app.js favicon.svg .nojekyll .gitignore README.md LICENSE TESTING.md tests/browser.mjs
git commit -m "Personalise one-page portfolio with resume sections"
git push -u origin resume-portfolio
```

Create a pull request using your own authenticated GitHub setup. Never share an account password or token. Publishing or merging is a separate decision.

## Optional GitHub Pages publication

In the repository's **Settings → Pages**, select **Deploy from a branch**, then `main` and `/ (root)` after your reviewed changes have been merged. GitHub will show the deployed URL. The usual project-site address is `https://rkvaw.github.io/sweetpotato/`.

All asset paths are relative, so the site works at both `/` and `/sweetpotato/`. No Actions workflow or build dependencies are required.

## Content and privacy choices

The supplied résumé was used to draft the introduction, toolkit, selected previous roles, education, and project summaries. Review the final wording before making the site public.

- The Meta-related role, projects, internal technical details, metrics, and affiliations were excluded.
- No company code, proprietary source files, company branding, photographs, or hardware schematics are included.
- Only brief descriptive summaries of four other résumé projects are shown. They are not presented as personal open-source releases or linked to invented project repositories.
- Phone number, email address, location, and the original résumé screenshots are not packaged or displayed. Contact currently links to the supplied personal GitHub profile.
- The 5+ years claim follows the supplied résumé; update it yourself when appropriate.
- There is no résumé-download button because the provided screenshots include material excluded from this site. Add a separate, reviewed public PDF later if wanted.
- Project illustrations are original decorative artwork. The LED and signal playground are simulated and do not connect to devices.

## Customise

- Edit `index.html` for the name, bio, toolkit, experience, education, and projects.
- Project contributions use native `<details>` elements and expand on the same page.
- The `data-category` values drive the project filters. Update the filter count if adding projects.
- `styles.css` contains the original shared design. `portfolio.css` adds the résumé edition and its responsive layout.
- The GitHub links are in `index.html`. There is no contact form or invented email.
- `app.js` handles navigation highlighting, filtering, the virtual LED, and simulated waveforms. The waveform scrolling is intentionally slowed for readability, not a timing instrument.

## Accessibility and testing

Native keyboard controls, visible focus outlines, skip navigation, semantic sections, live filter announcements, reduced-motion support, and a no-JavaScript fallback are included. Native contribution panels still work without JavaScript; filters and demos require it.

Animation pauses when the tab, optional playground, or waveform is not visible. All runtime assets are local: no analytics, cookies, storage, fonts, libraries, API calls, or build dependencies.

Run `node tests/browser.mjs` with Node.js 22+ and Chromium installed. Set `CHROME_BIN` if it is not at `/usr/bin/chromium-browser`. The test uses only localhost, closes its server and browser, and writes screenshots and its report under the Git-ignored `test-results/` folder. See `TESTING.md` for the verified scope.
