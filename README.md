# sweetpotato — minimal yellow edition

A personal, one-page portfolio inspired by the user's yellow-gradient reference. Original code and wording; no copied site assets.

- **Main:** a simple greeting, short introduction, previous employers, and personal GitHub link.
- **About Me:** résumé-based bio, toolkit, selected previous experience, and education.
- **Projects:** four expandable experience summaries. Nothing opens a separate project page.

The dark circuit panels and waveform demo have been removed. The background is static by default; an optional control enables a gentle gradient drift. Reduced-motion preferences disable the animation, and inactive tabs pause it.

## Update your existing live site

Your GitHub Pages source is the **petsite** branch of `rkvaw/sweetpotato`. This package has not been pushed or published by the agent.

1. Download and unzip this package.
2. Open your repository on GitHub and select the **petsite** branch.
3. Choose **Add file → Upload files**.
4. Upload the contents inside the extracted `sweetpotato` folder, not the ZIP or enclosing folder. Replace the existing files in the repository root. In particular, upload `index.html`, `styles.css`, `portfolio.css`, `app.js`, and `favicon.svg` together.
5. Commit the update to **petsite** with a message such as `Redesign portfolio with minimal yellow theme`.
6. GitHub Pages will rebuild from that branch. Check the repository's **Actions** page for the Pages deployment result.
7. Open `https://rkvaw.github.io/sweetpotato/`. If the previous design remains, force-refresh or use an Incognito window. No changes to the Pages settings or `main` are needed.

The asset URLs include `?v=3` to avoid reusing cached styles and scripts from the earlier design. Future redesigns should bump this version together. `portfolio.css` is retained as an empty compatibility file so no deletions are required when updating the earlier package.

## Local preview

From the site folder:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open http://127.0.0.1:8000. No install, build, or npm packages are needed. All asset paths are relative and work under the `/sweetpotato/` project path.

## Content and privacy

Résumé content is condensed into a bio, toolkit, previous roles, education, and four selected project summaries. Review these descriptions before publishing. Experience is described as listed in the supplied résumé; the site is not a verification of employment or credentials.

- The Meta-related role, affiliations, internal details, project metrics, code, and branding are excluded.
- No phone, email, location, source résumé screenshots, or unrevised résumé download is included.
- Other résumé projects are descriptive experience summaries, not personal open-source releases. There are no invented code links or contact details.
- The gradient is original CSS artwork; no reference-site code, logos, text, fonts, or images were copied.
- The only external links go to the supplied personal GitHub profile.
- No analytics, cookies, storage, external fonts, libraries, APIs, or hardware connections.

## Edit it

Content is in `index.html`; styling is in `styles.css`. `app.js` handles current-section navigation, project filters, and the optional gradient motion control.

Native `<details>` panels expand in place and work without JavaScript. Filters and motion controls are revealed only after JavaScript loads, so no non-functional buttons appear when it is disabled. The greeting emoji is decorative; the actual greeting is readable text.

## Tests

Use Node.js 22+ and a local Chromium binary:

```sh
node tests/browser.mjs
```

Set `CHROME_BIN` if Chromium is not at `/usr/bin/chromium-browser`. Tests use an isolated localhost server and browser, then shut both down. Results and screenshots go to the Git-ignored `test-results/` directory. No shared data is written. See `TESTING.md` for verified scope.
