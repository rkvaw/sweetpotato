# Glitch reference and adaptation

Visual reference supplied by the user: JoshuaVB, “Glitch Equalizer [CPC]”, https://codepen.io/JoshuaVB/pen/poWQNaJ, also listed at https://freefrontend.com/javascript-glitch-effects/ . The user supplied the pixel-displacement JavaScript in the conversation.

This prototype implements the same broad visual ideas—small block displacements, shifted horizontal bands and RGB channel offsets—in newly written local code. It does not import the CodePen app, jQuery, its external image, audio track, AudioContext or equalizer. There is no microphone/audio access. Pixel lookups clamp to the same crop row to avoid wrapping at the image boundaries.

Glitch now uses a separate prompted object-foreground segmentation mask as well as target/detection bounds, not a filled rectangle. Mask/prompt quality is approximate; no valid fresh mask means no glitch. Pixels outside the estimated foreground stay unchanged. The model always sees raw input, not glitched pixels. A 640-pixel crop bound, eight-update/second budget and mild displacement cap limit work. There are no brightness strobes; reduced-motion preference disables the effect. Strength can be set to zero and the toggle pauses it.

The rest of the HUD is monochrome; coloured mesh, surface tint and full-feed tech grading are removed. Brief RGB fringes belong to the glitch effect itself.
