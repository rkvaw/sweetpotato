"""Build the Bengaluru after-dark loops from original stills. Offline.

Dependencies: Pillow, NumPy, imageio-ffmpeg. Run: python3 tools/build-bengaluru.py
"""
from pathlib import Path
import json
import math
import random
import subprocess

from PIL import Image, ImageDraw, ImageOps, ImageFilter
import numpy as np
import imageio_ffmpeg

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets' / 'scenes'
SOURCES = ROOT / 'tools' / 'bengaluru-stills'
W, H, FRAME_COUNT, COLS = 320, 180, 48, 8
SIZE = (640, 360)
TAU = 2 * math.pi
SCENES = {
    'mg-road': {'seed': 1403, 'lights': [(104, 183, 65, 48, (245, 156, 70), .18), (520, 225, 38, 40, (180, 88, 245), .06)], 'rain': 88, 'street': 248, 'reflect': (139, 166, 195)},
    'kr-market': {'seed': 2609, 'lights': [(146, 52, 67, 38, (224, 83, 250), .24), (532, 150, 39, 46, (255, 166, 71), .07)], 'rain': 36, 'street': 241, 'reflect': (184, 142, 211)},
    'lalbagh': {'seed': 4033, 'lights': [(534, 267, 45, 48, (255, 171, 86), .12), (228, 219, 18, 24, (245, 164, 93), .05)], 'rain': 38, 'street': 265, 'reflect': (95, 158, 167)},
}

X, Y = np.meshgrid(np.arange(SIZE[0], dtype=np.float32), np.arange(SIZE[1], dtype=np.float32))
NEAREST = Image.Resampling.NEAREST


def glow(x, y, rx, ry):
    return np.exp(-1.5 * (((X-x)/rx)**2 + ((Y-y)/ry)**2))


def make_frames(name, cfg):
    source = ImageOps.fit(Image.open(SOURCES / f'{name}.jpg').convert('RGB'), SIZE)
    rgb = np.asarray(source, dtype=np.float32)
    blurred = np.asarray(source.filter(ImageFilter.GaussianBlur(2.3)), dtype=np.float32)
    luma = (blurred[..., 0] * .25 + blurred[..., 1] * .6 + blurred[..., 2] * .15)
    bloom = np.maximum(luma - 70, 0)[:, :, None] * .075
    rgb = rgb * np.array([1.06, .99, 1.04], dtype=np.float32) + bloom
    rng = random.Random(cfg['seed'])
    drops = [(rng.randrange(SIZE[0]), rng.random(), rng.randint(4, 14), rng.randint(16, 57), rng.choice((1, 2)), rng.randrange(1, 3)) for _ in range(cfg['rain'])]
    ripples = [(rng.randrange(75, 564), rng.randrange(cfg['street'], 355), rng.random(), rng.uniform(.6, 1.65)) for _ in range(22)]
    lamps = [(glow(x, y, rx, ry)[:, :, None], np.array(colour), power) for x, y, rx, ry, colour, power in cfg['lights']]
    fog_gate = glow(330, 229, 210, 14)
    preview, display = [], []
    for i in range(FRAME_COUNT):
        t = i/FRAME_COUNT
        frame = rgb.copy()
        for j, (mask, colour, power) in enumerate(lamps):
            pulse = math.sin(TAU*(t*2 + j*.32))*.5 + math.cos(TAU*(t*3 - j*.17))*.23
            frame += mask * colour * (pulse * power * .75 + power * .12)
        if name == 'lalbagh':
            drift = fog_gate * (.55+.45*np.sin(X*.024-Y*.045+TAU*t)) * .09
            frame += drift[:, :, None] * np.array([40, 88, 105])
        art = Image.fromarray(np.clip(frame, 0, 255).astype(np.uint8)).convert('RGBA')
        layer = Image.new('RGBA', SIZE)
        draw = ImageDraw.Draw(layer)
        for x, offset, length, opacity, speed, width in drops:
            pos = ((t*speed+offset) % 1)
            y = round(pos * (SIZE[1]+24)) - 12
            opacity = round(opacity * (0.7 if y < 150 else 1))
            if name == 'kr-market' and (x < 205 or x > 445):
                continue
            draw.line((x, y, x-3, y+length), fill=(139, 167, 195, opacity), width=width)
        for x, y, offset, scale in ripples:
            phase = (offset + t*3) % 1
            radius = 1 + round(phase * 10 * scale)
            alpha = int(85*math.sin(phase*math.pi)*(1-phase))
            draw.ellipse((x-radius, y-1, x+radius, y+1), outline=(*cfg['reflect'],alpha))
        art = Image.alpha_composite(art, layer).convert('RGB').resize((W,H),Image.Resampling.BOX)
        display.append(art)
        # Bake the CRT into downloadable media only; the site uses its switchable overlay.
        raw = np.asarray(art.resize(SIZE, NEAREST)).astype(np.float32)
        raw[1::4] *= .91
        raw[3::4] *= .80
        raw[...,0] = .90*raw[...,0] + .10*np.roll(raw[...,0], 1, axis=1)
        raw[...,2] = .90*raw[...,2] + .10*np.roll(raw[...,2], -1, axis=1)
        preview.append(Image.fromarray(np.clip(raw, 0, 255).astype(np.uint8)))
    return display, preview


def render(name, cfg):
    frames, previews = make_frames(name, cfg)
    frames[0].save(OUT/f'{name}.png', optimize=True)
    atlas = Image.new('RGB', (W*COLS, H*(FRAME_COUNT//COLS)))
    for i, image in enumerate(frames):
        atlas.paste(image, ((i%COLS)*W, (i//COLS)*H))
    atlas.save(OUT/f'{name}-atlas.webp', quality=86, method=6)
    palette = atlas.resize((640, 360), Image.Resampling.BOX).quantize(colors=256)
    gifs = [im.quantize(palette=palette, dither=Image.Dither.NONE) for im in previews]
    gifs[0].save(OUT/f'{name}.gif', save_all=True, append_images=gifs[1:], duration=[80,80,90]*16, loop=0, optimize=True, disposal=1)
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    subprocess.run([ffmpeg, '-hide_banner', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pixel_format', 'rgb24', '-video_size', '640x360', '-framerate', '12', '-i', '-', '-an', '-vf', 'scale=out_range=tv,format=yuv420p', '-color_range', 'tv', '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '29', '-threads', '2', str(OUT/f'{name}.webm')], input=b''.join(im.tobytes() for im in previews), check=True)
    stats = {'id':name, 'width':W, 'height':H, 'frames':FRAME_COUNT, 'columns':COLS, 'durationMs':4000}
    for key, suffix in [('gifBytes','.gif'), ('atlasBytes','-atlas.webp'), ('webmBytes','.webm')]:
        stats[key] = (OUT / f'{name}{suffix}').stat().st_size
    return stats


if __name__ == '__main__':
    manifest = OUT/'manifest.json'
    entries = [item for item in json.loads(manifest.read_text()) if item['id'] not in SCENES]
    entries.extend(render(name, cfg) for name, cfg in SCENES.items())
    manifest.write_text(json.dumps(entries, indent=2)+'\n')
    for entry in entries[-3:]:
        print(entry)
