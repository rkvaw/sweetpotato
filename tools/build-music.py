"""Render an original soft instrumental, using synthesised tones/noise only.
No recordings, samples, copied melody, or network requests. 64 BPM, four minutes.
Regeneration only: pip install numpy; python3 tools/build-music.py
Requires ffmpeg with libmp3lame. The website itself needs no dependencies.
"""
from pathlib import Path
import numpy as np
import math, wave, subprocess, tempfile, json

ROOT = Path(__file__).resolve().parents[1]
SR, BPM, BARS = 22050, 64, 64
BEAT = 60 / BPM
DURATION = BARS * 4 * BEAT
TOTAL = int(SR * DURATION)
TAU = 2 * math.pi
rng = np.random.default_rng(71927)
mix = np.zeros((TOTAL, 2), dtype=np.float32)

def frequency(midi):
    return 440 * 2 ** ((midi - 69) / 12)

def put(signal, start, amplitude, pan=0):
    position = int(start * SR)
    length = min(len(signal), TOTAL - position)
    if length <= 0: return
    # Equal-power panning, quiet and not hard-left/hard-right.
    angle = (pan + 1) * math.pi / 4
    mix[position:position+length, 0] += signal[:length] * amplitude * math.cos(angle)
    mix[position:position+length, 1] += signal[:length] * amplitude * math.sin(angle)

def keys(note, length=3.8):
    t = np.arange(int(length * SR), dtype=np.float32) / SR
    f = frequency(note)
    envelope = (1 - np.exp(-t * 42)) * np.exp(-t / 1.3)
    release = np.minimum(1, (length - t) / .16)
    # Warm electric-piano-like partials, restrained highs and no hard transient.
    sound = (np.sin(TAU*f*t + .65*np.sin(TAU*2*f*t)*np.exp(-t*2))
             + .13*np.sin(TAU*2.001*f*t)*np.exp(-t*1.8)
             + .035*np.sin(TAU*3*f*t)*np.exp(-t*3))
    return (sound * envelope * release).astype(np.float32)

progression = [[62,65,69,72,76], [59,65,69,74,76], [60,64,67,71,74], [57,60,64,67,71]]
# Sparse original note motifs; breaths instead of a constant repeating arpeggio.
motifs = [[(1.5,76),(3.25,74)], [(2.5,72)], [(1.25,71),(3.5,74)], [(2,69)]]
for bar in range(BARS):
    start = bar * 4 * BEAT
    chord = progression[(bar//2) % 4]
    # Slow two-bar harmonic rhythm; slight variations across four one-minute passes.
    if bar % 2 == 0:
        for i, note in enumerate(chord):
            put(keys(note, 5.2), start + i*.028, .105 if i<3 else .075, (i-2)*.11)
    if bar % 2 == 1 and bar % 8 != 7:
        for beat,note in motifs[(bar//2)%4]:
            put(keys(note, 2.5), start+beat*BEAT+.03, .075, .18)
    # Subdued bass, not sub-heavy, round attack.
    for beat in [0, 2.65]:
        length = 1.5
        t = np.arange(int(length*SR), dtype=np.float32)/SR
        f = frequency(chord[0]-24)
        bass = (np.sin(TAU*f*t)+.07*np.sin(TAU*2*f*t))*(1-np.exp(-t*28))*np.exp(-t*2.5)
        put(bass, start+beat*BEAT, .16)
    # Soft downbeat and brushed/snare-like texture. No sharp hi-hats or vinyl crackle.
    for beat in [0, 2.5]:
        t = np.arange(int(.23*SR), dtype=np.float32)/SR
        phase = TAU*(44*t + 38*.024*(1-np.exp(-t/.024)))
        kick = np.sin(phase)*(1-np.exp(-t*180))*np.exp(-t*24)
        put(kick, start+beat*BEAT, .11)
    for beat in [1,3]:
        t = np.arange(int(.13*SR), dtype=np.float32)/SR
        noise = rng.uniform(-1,1,len(t)).astype(np.float32)
        brush = np.convolve(noise, np.ones(19,dtype=np.float32)/19, 'same')
        brush *= (1-np.exp(-t*150))*np.exp(-t*28)
        put(brush, start+beat*BEAT+.035, .11, -.12)

# Short quiet stereo echoes give warmth without a heavy reverb library.
source = mix.copy()
for seconds, level in [(.23,.13),(.41,.08),(.67,.04)]:
    shift = int(seconds*SR)
    mix[shift:] += source[:-shift, ::-1]*level
# Fade at both ends: soft repetition, not advertised as gapless MP3 playback.
fade = int(SR*.8)
mix[:fade] *= np.linspace(0,1,fade,dtype=np.float32)[:,None]
mix[-fade:] *= np.linspace(1,0,fade,dtype=np.float32)[:,None]
peak = float(np.max(np.abs(mix)))
mix *= .62 / peak
pcm = (np.clip(mix,-1,1)*32767).astype('<i2')
out = ROOT / 'assets' / 'audio'
out.mkdir(parents=True, exist_ok=True)
with tempfile.TemporaryDirectory() as directory:
    wav = Path(directory)/'quiet-workbench.wav'
    with wave.open(str(wav),'wb') as stream:
        stream.setnchannels(2); stream.setsampwidth(2); stream.setframerate(SR)
        stream.writeframes(pcm.tobytes())
    subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(wav),
                    '-codec:a','libmp3lame','-b:a','80k','-ar','44100',
                    '-metadata','title=Quiet Workbench','-metadata','artist=Personal portfolio original',
                    str(out/'quiet-workbench.mp3')],check=True)
metadata = {'title':'Quiet Workbench','durationSeconds':DURATION,'bpm':BPM,
            'source':'Original composition synthesised from tones and generated noise; no external samples',
            'fileBytes':(out/'quiet-workbench.mp3').stat().st_size,'bitrateKbps':80}
(out/'track.json').write_text(json.dumps(metadata,indent=2)+'\n')
print(json.dumps(metadata))
