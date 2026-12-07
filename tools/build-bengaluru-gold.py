"""Render original Bengaluru golden-hour loops offline.

Run with Pillow, NumPy and imageio-ffmpeg installed:
    python3 tools/build-bengaluru-gold.py
The local JPGs in tools/bengaluru-stills are the editable stills.
"""
from pathlib import Path
import json
import math
import random
import subprocess

from PIL import Image, ImageDraw, ImageFilter, ImageOps
import imageio_ffmpeg
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets' / 'scenes'
SOURCE = ROOT / 'tools' / 'bengaluru-stills'
W, H, COLS, N = 480, 270, 8, 48
GIF_SIZE = (640, 360)
TAU = math.tau
X, Y = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))

# Scene coordinates are measured in the 480×270 background.
SCENES = {
    'mg-gold': dict(seed=220, sun=(391, 100, 84, 86), particles=(270, 54, 460, 229), style='steam', steam=(385,166), accent=(254, 217, 161)),
    'market-gold': dict(seed=907, sun=(391, 103, 108, 73), particles=(196, 55, 449, 191), style='flower', petals=[(335,157),(408,172),(374,117)], accent=(255, 223, 158)),
    'lalbagh-gold': dict(seed=650, sun=(406, 94, 85, 83), particles=(211, 125, 453, 245), style='petals', petals=[(284,184),(407,204),(231,186)], accent=(248, 193, 162)),
}


def soft_mask(x, y, rx, ry):
    return np.exp(-1.8 * (((X - x) / rx) ** 2 + ((Y - y) / ry) ** 2))


def build_frames(name, cfg):
    img = ImageOps.fit(Image.open(SOURCE / f'{name}.jpg').convert('RGB'), (W, H), Image.Resampling.LANCZOS)
    raw = np.array(img, dtype=np.float32)
    warm = raw * np.array([1.025, 1.005, .982], dtype=np.float32)
    blur = np.array(img.filter(ImageFilter.GaussianBlur(2.0)), dtype=np.float32)
    warm += np.maximum(blur.mean(axis=2) - 160, 0)[..., None] * .09
    streak = np.exp(-.5 * ((X - cfg['sun'][0] + (Y-cfg['sun'][1])*.59)/22)**2)
    light = soft_mask(*cfg['sun'])
    rng = random.Random(cfg['seed'])
    a, b, c, d = cfg['particles']
    motes = [(rng.uniform(a,c), rng.uniform(b,d), rng.random(), rng.uniform(7,25), rng.uniform(3,9), rng.randrange(25,85)) for _ in range(26)]
    accent = cfg['accent']
    for i in range(N):
        t = i/N
        film = warm + ((.56+.44*math.sin(t*TAU))*light*(.6+.4*streak))[..., None] * np.array([9., 5., 1.])
        base = Image.fromarray(np.clip(film,0,255).astype(np.uint8)).convert('RGBA')
        overlay = Image.new('RGBA', (W,H))
        draw = ImageDraw.Draw(overlay)
        for j, (x, y, offset, dx, dy, opacity) in enumerate(motes):
            phase = (t+offset) % 1
            mx = x + math.sin(phase*TAU)*dx
            my = y + math.cos(phase*TAU)*dy
            alpha = int((.25+.75*math.sin(phase*math.pi)**2)*opacity)
            shape = (mx, my, mx+1, my+1) if j%4 else (mx, my, mx+2, my+1)
            draw.ellipse(shape, fill=(*accent,alpha))
        if cfg['style'] == 'steam':
            x0, y0 = cfg['steam']
            steam = Image.new('RGBA', (W,H))
            mist = ImageDraw.Draw(steam)
            for lane in range(2):
                for segment in range(22):
                    h = segment/21
                    x = x0+lane*6+math.sin(TAU*(t+lane/5-h*.8))*(1+h*4)+h*4
                    y = y0-h*(23+lane*4)
                    alpha = round(76*(1-h)*(.55+.45*math.sin(TAU*(t-h))**2))
                    mist.ellipse((x-1-h,y-1,x+1+h,y+2), fill=(255,235,207,alpha))
            overlay = Image.alpha_composite(overlay, steam.filter(ImageFilter.GaussianBlur(1.0)))
        elif cfg['style'] in ('flower','petals'):
            petals = cfg['petals']
            for j, (x,y) in enumerate(petals):
                phase = (t+j*.29) % 1
                mx = x + phase*(24+j*3)+math.sin(TAU*(phase+j*.18))*5
                my = y + phase*(14+j*2)+math.cos(TAU*phase)*2
                alpha = round((math.sin(phase*math.pi)**2)*145)
                colour = (255, 174, 105) if cfg['style']=='flower' else (229, 132, 167)
                draw.line((mx,my,mx+2,my+math.sin(phase*TAU)*2),fill=(*colour,alpha),width=2)
        yield Image.alpha_composite(base, overlay).convert('RGB')


def with_crt(image):
    # Fine, low-contrast lines preserve the warmth; the site handles its own overlay.
    data = np.array(image.resize(GIF_SIZE, Image.Resampling.BILINEAR), dtype=np.float32)
    data[3::4] *= .93
    data[...,0] = .96*data[...,0] + .04*np.roll(data[...,0], 1, axis=1)
    data[...,2] = .96*data[...,2] + .04*np.roll(data[...,2], -1, axis=1)
    return Image.fromarray(np.clip(data,0,255).astype(np.uint8))


def render(name, cfg):
    frames = list(build_frames(name,cfg))
    frames[0].save(OUT / f'{name}.png', optimize=True)
    atlas = Image.new('RGB',(COLS*W,(N//COLS)*H))
    for i, frame in enumerate(frames):
        atlas.paste(frame,((i%COLS)*W,(i//COLS)*H))
    atlas.save(OUT / f'{name}-atlas.webp', quality=84, method=6)
    video_frames = [with_crt(frame) for frame in frames]
    palette = video_frames[0].quantize(colors=256, method=Image.Quantize.MEDIANCUT)
    gif_frames = [frame.quantize(palette=palette,dither=Image.Dither.NONE) for frame in video_frames]
    gif_frames[0].save(OUT / f'{name}.gif',save_all=True,append_images=gif_frames[1:],duration=[80,80,90]*16,loop=0,optimize=True,disposal=1)
    subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(),'-hide_banner','-loglevel','error','-y','-f','rawvideo','-pixel_format','rgb24','-video_size','640x360','-framerate','12','-i','-','-an','-vf','scale=out_range=tv,format=yuv420p','-color_range','tv','-c:v','libvpx-vp9','-b:v','0','-crf','28','-threads','2',str(OUT / f'{name}.webm')],input=b''.join(frame.tobytes() for frame in video_frames),check=True)
    return dict(id=name,width=W,height=H,frames=N,columns=COLS,durationMs=4000,gifBytes=(OUT/f'{name}.gif').stat().st_size,atlasBytes=(OUT/f'{name}-atlas.webp').stat().st_size,webmBytes=(OUT/f'{name}.webm').stat().st_size)


if __name__ == '__main__':
    manifest = OUT/'manifest.json'
    entries = [entry for entry in json.loads(manifest.read_text()) if entry['id'] not in SCENES]
    for name, cfg in SCENES.items():
        entry = render(name, cfg)
        entries.append(entry)
        print(entry)
    manifest.write_text(json.dumps(entries,indent=2)+'\n')
