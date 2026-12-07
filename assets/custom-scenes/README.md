# Bengaluru golden-hour backgrounds

Three original, stylised Bengaluru scenes, not location footage. The artwork is the same as the approved golden-hour set. The site-ready renders retain more of the original detail. The separately shareable GIFs are the original 640×360 versions with faint CRT lines baked in.

| ID | Scene |
| --- | --- |
| `mg-road-metro` | Sunlit Metro, green-and-yellow auto, steel tumblers and a filter-coffee cart. |
| `kr-market` | Hanging jasmine, marigold baskets, old scales and a folded newspaper. |
| `lalbagh-glass-house` | Warm glass reflections, bougainvillea and petals on the garden path. |

## Use on a site

- Copy the `scenes/` folder. `manifest.json` has filenames for the 1280×720 WebM, MP4 fallback and still WebP poster, plus the 640×360 GIF. The videos are silent four-second loops.
- Use the WebM first and MP4 second in a `<video muted loop playsinline preload="none">`. Set the matching poster. Only load and play the active scene. Keep a pause control and honour `prefers-reduced-motion`; use the poster when motion is off. Play or pause video instead of using a GIF for a site background.
- Fill the viewport with `object-fit: cover`. Keep the controls small. Put a mild contrast gradient under text, not over the whole scene. For a CRT look, use a faint optional CSS overlay on the scene only; the video and poster don't have scanlines baked in.
- Open `preview.html` after unzipping for a minimal, offline example. It starts paused. No dependencies, network requests, audio or analytics.
