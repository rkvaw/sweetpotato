"""Build original four-second pixel loops (Pillow required).
Run from the site root: python3 tools/build-scenes.py
Source PNGs are included at 320x180. No network requests.
"""
from pathlib import Path
from PIL import Image, ImageDraw
import random, math, json

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets' / 'scenes'
SOURCES = Path('/tmp/pixel-art-sources')
N, W, H, COLS = 48, 320, 180, 8
SEEDS = {'cafe':13, 'train':29, 'desk':43, 'sunrise':61, 'sunset':71, 'golden':83}

def build(name):
    source = OUT / f'{name}.png'
    if not source.exists():
        OUT.mkdir(parents=True, exist_ok=True)
        base = Image.open(SOURCES / f'{name}.png').convert('RGB').resize((W,H), Image.Resampling.NEAREST)
        base = base.quantize(colors=96).convert('RGB')
        base.save(source)
    base = Image.open(source).convert('RGB')
    rng = random.Random(SEEDS[name])
    warm = name in ['sunrise', 'sunset', 'golden']
    drops = [(rng.randrange(W), rng.randrange(H), rng.randrange(2,6), rng.choice([70,90,115])) for _ in range(85 if name=='cafe' else 45)]
    motes = [(rng.randint(185,312), rng.randint(20,145), rng.random(), rng.randint(3,7)) for _ in range(28)]
    frames = []
    for frame in range(N):
        t = frame/N
        image = base.convert('RGBA')
        overlay = Image.new('RGBA',(W,H))
        draw = ImageDraw.Draw(overlay)
        if warm:
            # Periodic paths return to the same phase at the loop boundary.
            # One-pixel motes drift in the warm right side, never flash or cover text.
            for x,y,offset,radius in motes:
                phase = (t+offset)*math.pi*2
                px = x+int(math.sin(phase)*radius)
                py = y+int(math.cos(phase)*radius*.55)
                alpha = int(35+25*(1+math.sin(phase))*.5)
                draw.point((px,py),fill=(255,224,168,alpha))
            if name=='sunrise':
                # Two distant pixel birds gently bob, without sliding off the scene.
                for i in range(2):
                    x = 218+i*19+int(math.sin(t*math.pi*2)*3)
                    y = 26+i*5+int(math.cos(t*math.pi*2+i)*1)
                    wing = 1 if frame%24<12 else 0
                    draw.line((x-2,y-wing,x,y+1,x+2,y-wing),fill=(94,90,115,150),width=1)
            if name=='golden':
                for i in range(5):
                    phase = (t+i*.16)*math.pi*2
                    px = 299+int(math.sin(phase)*2)
                    py = 133-i*4+int(math.cos(phase)*2)
                    draw.rectangle((px,py,px+1,py+1),fill=(249,224,190,60))
        else:
            if name=='train': box=(205,27,319,134)
            elif name=='desk': box=(212,9,303,87)
            else: box=(0,0,W,H)
            for x,start,length,alpha in drops:
                y = int((start+t*H)%H)
                if box[0] < x < box[2] and box[1] < y < box[3]-length:
                    draw.line((x,y,x-1,y+length),fill=(111,151,174,alpha),width=1)
            if name=='cafe':
                for i in range(12):
                    x=169+(i*23)%140
                    y=133+(i*7)%40
                    phase=(t*4+i/12)%1
                    radius=1+int(phase*4)
                    draw.line((x-radius,y,x+radius,y),fill=(166,178,182,int(75*(1-phase))))
            if name=='desk':
                for i in range(5):
                    y=134-int((t*24+i*5)%24)
                    x=236+int(math.sin((t+i*.17)*math.pi*2)*2)
                    draw.rectangle((x,y,x+1,y+1),fill=(195,188,166,65))
                draw.rectangle((277,119,281,120),fill=(149,180,110,90))
        frames.append(Image.alpha_composite(image,overlay).convert('RGB'))
    atlas = Image.new('RGB',(W*COLS,H*(N//COLS)))
    for i,image in enumerate(frames): atlas.paste(image,((i%COLS)*W,(i//COLS)*H))
    atlas.save(OUT/f'{name}-atlas.webp',lossless=True,method=6)
    palette = atlas.resize((640,360)).quantize(colors=128)
    gifs = [image.resize((640,360),Image.Resampling.NEAREST).quantize(palette=palette,dither=Image.Dither.NONE) for image in frames]
    gifs[0].save(OUT/f'{name}.gif',save_all=True,append_images=gifs[1:],duration=[80,80,90]*16,loop=0,optimize=True,disposal=1)
    return {'id':name,'width':W,'height':H,'frames':N,'columns':COLS,'durationMs':4000,'gifBytes':(OUT/f'{name}.gif').stat().st_size,'atlasBytes':(OUT/f'{name}-atlas.webp').stat().st_size}

if __name__ == '__main__':
    manifest = OUT / 'manifest.json'
    other_entries = [item for item in json.loads(manifest.read_text()) if item['id'] not in SEEDS] if manifest.exists() else []
    entries = [build(name) for name in SEEDS]
    manifest.write_text(json.dumps(entries + other_entries, indent=2)+'\n')
    for entry in entries: print(entry)
