# AR Particulate v0.0.32 — Randomised Signal Glitch + Edge Lock

Merge the **contents** of `sweetpotato-v32/` into the root of your `petsite` branch. Keep the existing homepage assets, music and scenes, `ar-worker.js`, and `ar-recorder.js`. Replace the included files and merge the full `ar-object/` folder. Refresh after GitHub Pages deploys and look for **v0.0.32** next to “A personal journal.” This ZIP does not alter GitHub or the live site.

## Signal Glitch

**Enable camera** still opens the existing in-page camera. The effect starts automatically. The first burst starts around half a second after the camera goes live. Continued bursts vary in timing, length, slice position, direction, and blue/violet/magenta accents, with clean intervals. Use **Glitch style → Glitch strength** to tune it. Reduced-motion mode suppresses the animated bursts; a still image shows a held glitch when motion is enabled.

**Outline a clear subject** is on by default. Try holding a mug or another distinct shape in front of a plain wall or sheet of paper. The effect estimates the foreground from contrast with the image border. If it finds a clean isolated shape, it draws the measured contour, corner marks and an `EDGE LOCK` readout, then clips the burst to that shape. It follows changes in the outline by re-measuring the image, rather than assigning object names or assuming a rectangular box. If the scene is too busy, low contrast, or the subject touches the frame, the outline can disappear and the regular frame glitch continues. This is a lightweight visual effect, not robust segmentation of every object or identity tracking.

Signal Glitch does not download a model and does not require a target or tap to work. Night Trace, Baby Tracing, optional Face Follow, local photos and short video recordings remain. No camera frames, stills, or reference recordings are bundled or uploaded. See `ar-object/NOTICE-night.md` for the separate Night Trace models.

## Verification

On Node 22+: `node tests/ar-camera-v32.mjs` checks burst variation, contour extraction, background rejection and alpha compositing. `node tests/ar-browser-v32.mjs` (or `--phone`) runs Chromium with a synthetic camera and checks the real frame burst, localized burst and cleanup. Set `AR_CHROME` to the executable if needed. The optional `AR_FIXTURES` directory described in `NOTICE-night.md` exercises both Night Trace models. A simulated phone browser profile is not a physical Android or iPhone test.
