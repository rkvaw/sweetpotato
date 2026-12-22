# AR Particulate v0.0.34 — PowerGlitch Quick

Merge the **contents** of `sweetpotato-v34/` into the root of your `petsite` branch. Keep the existing homepage assets, music and scenes, `ar-worker.js`, and `ar-recorder.js`. Replace the included files and merge the full `ar-object/` folder. Refresh after GitHub Pages deploys and look for **v0.0.34** next to “A personal journal.” The ZIP does not modify GitHub or the live site.

## What's new

**Signal Glitch** uses the actual **Glitch on hover → Quick** keyframe generator from [7PH/PowerGlitch](https://github.com/7PH/powerglitch), not a hand-tuned lookalike. The upstream demo invokes the default `hover` options for Quick: a one-shot 250 ms effect, a shaking base, six clipped slices and hue rotation. This adaptation plays the keyframe layers on a camera canvas instead of cloning a DOM element. It triggers automatically shortly after the camera goes live and repeats at irregular intervals, with the occasional quick repeat or longer pause. The first burst is the original 250 ms; later bursts vary from 220–280 ms and vary their strength slightly. No hover or tap is needed. The strength control scales the shake and transparency; Canvas2D hue filters are used where supported.

**Outline a clear subject** stays on by default. A distinct subject against a plain background gets a measured outline and the Quick burst is clipped to its silhouette. Where there is no clear subject, the effect plays across the camera view. Turn the outline off in **Glitch style** to always use the full-frame effect. There is no object classifier in Signal Glitch. It loads no model, CDN or new camera feed. Reduced Motion suppresses animated bursts. Night Trace, Baby Tracing, Face Follow, and the existing local photo/video export path remain. Live frames and reference recordings are not uploaded or bundled.

## Attribution

PowerGlitch 2.5.0, Benjamin Raymond, MIT. `ar-object/vendor/powerglitch/powerglitch.min.js` is the unmodified distribution from commit `d82fc318057a0644a55a06aa9a20c2f23ddffcb2`, SHA-256 `0b77ee9ba35bab53a0da29cf505b460669dfb11ca4ef24be90c2894a8887ee2f`. See the included `ar-object/vendor/powerglitch/LICENSE` and [upstream Quick example](https://github.com/7PH/powerglitch/blob/d82fc318057a0644a55a06aa9a20c2f23ddffcb2/docs-src/src/views/HomeView.vue#L49-L52).

## Testing

Node 22+: `node tests/ar-camera-v34.mjs` checks actual upstream Quick defaults, automatic timing, and clipped rendering. `node tests/ar-browser-v34.mjs` (or add `--phone`) checks rendered pixels, automatic playback with no hover, Edge Lock, reduced motion, and cleanup using Chromium and a synthetic camera. Set `AR_CHROME` to your executable if needed. The optional `AR_FIXTURES` directory described in `ar-object/NOTICE-night.md` exercises both Night Trace models. Phone profile is browser simulation, not a physical Android/iPhone test.
