# Sweetpotato v0.0.37 — More from today

Merge the **contents of `sweetpotato-v37/`** into the root of your existing `petsite` branch. Leave your original `assets/`, music, scenes, fonts, `ar-worker.js`, and `ar-recorder.js` in place. After GitHub Pages deploys, refresh [your portfolio](https://rkvaw.github.io/sweetpotato/) and look for **v0.0.37** next to “A personal journal.” The camera and its effects were not changed, and nothing was deployed by this update.

## On this day

The 407 bundled notes still cover all 366 dates and show instantly, with no external service required. **More from today** appears when Wikipedia’s public dated-event feed returns suitable extras for the visitor’s local month and day. The page asks for that date once per open page (and again if its local date changes), filters out duplicate years/titles and many heavy topics, and adds up to eight short notes. This is a lightweight filter, not a manual review of live entries. If the feed is unreachable or has nothing suitable, the bundled card and **Explore the archive** still work. **Back to today** returns to the bundled note. The `/events/MM/DD` request is sent without cookies or referrer; it does not send photos, camera data, or other portfolio content. Source and attribution links accompany the extras.

## Visitor counter

There’s just a single **Visits** badge now. It’s wired to [Hits](https://hits.sh/) and is enabled automatically on the live GitHub Pages address above when you publish this update. There’s no Cloudflare Worker, API key, login, or config to fill in. The badge records page views, **not unique people**, and does not backfill old traffic. It sends an image request to Hits (with no referrer); that third-party service powers the shared total. Local previews and other addresses do not increment your live counter. If the badge is blocked or unavailable, the page says so rather than making up a number.

## Photos and files

The optional Photo & File Pocket is unchanged. If you already populated `field-notes-config.json`, keep its `gallery` entries when merging (the old `counterUrl` is no longer used). Put your public photos and downloadable notes in `assets/photo-pocket/`, then list them in `field-notes-config.json`. For example:

```json
{
  "gallery": [
    {"file":"assets/photo-pocket/workbench.jpg","title":"A corner of my workbench","alt":"A soldering iron and a circuit board on a wooden desk"},
    {"file":"assets/photo-pocket/project-notes.pdf","title":"Project notes"}
  ]
}
```

No one else uploads files through your site. The section stays hidden until you add entries. Anyone can download files and inspect their metadata from the public repository, so upload only what you want public.

## Checks

Node 22+: `node tests/field-notes.mjs` verifies every day of a leap year, the notes’ sources, and the badge URL rules. `node tests/field-notes-browser.mjs` checks desktop/phone layout, the archive buttons, and the gallery in Chromium. The badge is checked with a local image fixture, without incrementing your public tally. Use `AR_CHROME` if Chromium isn’t on your PATH.
