# AR Particulate — inline camera with two polished modes

The portfolio's **Enable camera** button opens a native in-page dialog and immediately requests browser camera permission. It does not open another page/tab or an iframe. The local renderer and worker are loaded on the first click. No camera access is attempted before that click. Old `ar-particulate/` bookmarks return to the portfolio section.

## Modes

- **Baby Tracing (default):** crisp, pale contour-patch frames with restrained gold edge lines, red feature crosshairs, thin proximity wires, compact coordinate labels and sharp corners. Measured bounds replace the old generic marker squares and broad glow. Labels avoid one another and the top/bottom control area; balanced density limits clutter, especially on mobile. Tracing details lets visitors turn coordinates, wires and edge paths off or increase density. Feature positions use the current measured coordinate, avoiding the old display lag. Region IDs describe measured contour patches, not complete recognised objects. There is no baby/person recognition.
- **Focus Lens:** tap a visible tracked edge to select it. A magnified crop follows that feature. Adjust zoom (1.5–4×) and select Natural, Monochrome, Invert, Thermal tint, or Edge view. The tint is a visual filter, not temperature measurement. If the selected feature is lost, the lens clears instead of switching silently to a different object.

Element Lab and its buttons/gesture handling have been removed from the experience.

## Controls and privacy

Effect intensity starts at 78%; fine no-glow tracing is used in Baby Tracing, with a canvas resolution up to 2× for sharper lines. Controls can disable effects, framing set to Full frame or Fill screen, and photos explicitly saved to the visitor's device. No microphone (`audio:false`), external model/API, video upload, analytics, storage, Google account, or spreadsheet access is added. Do not photograph sensitive surroundings. Ordinary requests still reach the hosting provider.

Close, Escape, Stop camera, leaving the page, or hiding the tab stop camera tracks. Returning never automatically reopens capture. Opening the panel pauses portfolio music and scenery; closing resumes scenery only if previously enabled, never music.

Use a direct HTTPS site in Chrome/Edge, or localhost for preview. Physical iPhone/Pixel/Safari behaviour is not verified. If permission is denied, the panel offers retry guidance and a local sample, not a bypass. Optional `python3 -m http.server 8000 --bind 127.0.0.1` from the extracted root is sufficient; start.py is not required.

## Video recording

Record video captures the camera plus the current AR overlay through a local canvas, with no audio. Stop early or allow the automatic cutoff; the capture window is 9.7 seconds with encoder headroom for a maximum ten-second clip. Download video requests a local MP4/WebM file via the browser, not a GitHub/server upload. Cancel discards unfinished video, and Discard clears a completed clip from this page's memory. A new recording replaces the previous in-memory clip. Closing/hiding/leaving cancels an unfinished clip. A finished clip remains available until it is cleared or the page reloads; already downloaded files are not deleted by Discard.

MP4 is preferred when supported, with a clearly labelled WebM fallback. This is genuine MP4 recording, not renaming a WebM file. The native browser chooses the codec: H.264 offers wider phone/player compatibility, but Linux Chromium here records VP9 in MP4. The .mp4 extension alone cannot guarantee playback in every player. Reported codec support can still fail at runtime; errors leave the camera working. On mobile, downloads may be in Files/Downloads or open a preview with Save/Share. Filters are unchanged.

High-quality capture requests up to 1920×1080/30 fps. Export is bounded to a 1920-pixel long edge, samples up to 30 fps and asks for a 12 Mbps bitrate. Source/device capability may be lower; scaling does not add detail. Output follows panel aspect ratio. The ten-second cap is retained, with a 24 MB memory guard. No microphone, upload, external encoder or server conversion is involved.

## Technical limits

Tracking uses tiny grayscale frames and validated patch correspondence, not a trained recognition model. Fast motion, textureless surfaces, rotation, occlusion or large inter-frame displacement can lose points. Output stops/fades when measurements are stale. Camera analysis budgets remain capped. Reduced motion disables particle animation/flash; camera measurements can still update with real scene changes.

The renderer and worker are adapted from the user's supplied HTML and original local code. Reference recordings guide the visual style only; they are not redistributed in the site.
