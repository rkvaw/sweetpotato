# AR Particulate — inline three-mode camera lab

The portfolio's **Enable camera** button opens a native in-page dialog and immediately requests browser camera permission. It does not open another page/tab or an iframe. The local renderer and worker are loaded on the first click. No camera access is attempted before that click. Old `ar-particulate/` bookmarks return to the portfolio section.

## Modes

- **Baby Tracing (default):** measured 2D image-edge paths, feature brackets, nearby-point wires, stable feature IDs and source-image pixel coordinates. This is image feature tracking, not recognition of babies, people or objects. Labelled points describe tracked pixels, not semantic object parts. Local patch checks reject ambiguous/lost points. Wires indicate feature proximity only.
- **Focus Lens:** tap a visible tracked edge to select it. A magnified crop follows that feature. Adjust zoom (1.5–4×) and select Natural, Monochrome, Invert, Thermal tint, or Edge view. The tint is a visual filter, not temperature measurement. If the selected feature is lost, the lens clears instead of switching silently to a different object.
- **Element Lab:** six schematic models: Hydrogen, Helium, Carbon, Neon, Iron, Gold. Buttons always work. With Motion gestures enabled, left/right movement in the camera view cycles the models. Translation supported by the background is subtracted from local motion; rotation, parallax, poor light or low texture can still interfere. This is not hand/finger-pose recognition. Touch/mouse swipes also work. The orbit illustrations are simplified visuals, not physically accurate electron trajectories or 3D anchored models.

## Controls and privacy

Effect intensity starts at 78%; vivid colours and glow are retained. Effects can be disabled, framing set to Full frame or Fill screen, and photos explicitly saved to the visitor's device. No microphone (`audio:false`), external model/API, video upload, analytics, storage, Google account, or spreadsheet access is added. Do not photograph sensitive surroundings. Ordinary requests still reach the hosting provider.

Close, Escape, Stop camera, leaving the page, or hiding the tab stop camera tracks. Returning never automatically reopens capture. Opening the panel pauses portfolio music and scenery; closing resumes scenery only if previously enabled, never music.

Use a direct HTTPS site in Chrome/Edge, or localhost for preview. Physical iPhone/Pixel/Safari behaviour is not verified. If permission is denied, the panel offers retry guidance and a local sample, not a bypass. Optional `python3 -m http.server 8000 --bind 127.0.0.1` from the extracted root is sufficient; start.py is not required.

## Technical limits

Tracking uses tiny grayscale frames and validated patch correspondence, not a trained recognition model. Fast motion, textureless surfaces, rotation, occlusion or large inter-frame displacement can lose points. Output stops/fades when measurements are stale. Camera analysis budgets remain capped. Reduced motion disables particle animation/flash; camera measurements can still update with real scene changes.

The renderer/worker are adapted from the user's supplied HTML and original local code. Reference recordings guide the visual style only; they are not redistributed in the site.
