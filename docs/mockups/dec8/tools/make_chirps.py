# Cuts Birdsong's note and decoy chirps from Wyatt's recordings (spec 57, Birdsong).
# Notes: one clear whistle, pitched to a pentatonic ladder (same length each).
# Decoys: other birds' calls, left as they are.
import subprocess, os, sys, numpy as np, scipy.io.wavfile as w
SRC = sys.argv[1]; OUT = sys.argv[2]; os.makedirs(OUT, exist_ok=True)
def cut(f, s, e, name):
    sr, x = w.read(os.path.join(SRC, f)); x = x.astype(np.float32) / 32768
    seg = x[int((s - 0.015) * sr):int((e + 0.04) * sr)].copy()
    n = len(seg); fi = int(0.006 * sr); fo = int(0.045 * sr)
    seg[:fi] *= np.linspace(0, 1, fi); seg[-fo:] *= np.linspace(1, 0, fo) ** 2
    seg -= seg.mean(); seg *= 0.7 / np.abs(seg).max()
    p = os.path.join(OUT, name + '.wav'); w.write(p, sr, (seg * 32767).astype(np.int16)); return p
def shift(src, semis, name, gain=-8):
    r = 2 ** (semis / 12); tempo = 1 / r; chain = []
    while tempo < 0.5: chain.append('atempo=0.5'); tempo /= 0.5
    while tempo > 2: chain.append('atempo=2'); tempo /= 2
    chain.append(f'atempo={tempo:.5f}')
    af = f'highpass=f=900,asetrate={int(44100 * r)},aresample=44100,{",".join(chain)},loudnorm=I=-16:TP=-2:LRA=7,volume={gain}dB,aresample=44100'
    out = os.path.join(OUT, name)
    for ext, codec in (('ogg', ['-c:a', 'libvorbis', '-q:a', '5']), ('mp3', ['-c:a', 'libmp3lame', '-q:a', '3'])):
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-af', af, '-ac', '2', *codec, f'{out}.{ext}'], check=True)
base = cut('29a25159.wav', 15.65, 15.84, '_base')
# G major pentatonic round the whistle (about 2.6 kHz): orange, blue, yellow, purple, red, teal, pink, white.
for k, semis in enumerate([-7, -5, -3, 0, 2, 5, 7, 9], 1):
    shift(base, semis, f'mg-note{k}')
# Decoys (Tiers III–IV): other calls that are plainly not the notes.
for k, (f, s, e) in enumerate([('4ab07a0f.wav', 12.20, 12.46), ('4ab07a0f.wav', 30.30, 30.55), ('4ab07a0f.wav', 34.85, 35.04),
                                ('e421267a.wav', 6.36, 6.63), ('e421267a.wav', 16.71, 16.99)], 1):
    shift(cut(f, s, e, f'_d{k}'), 0, f'mg-birdDecoy-{k}', gain=-5)
for f in os.listdir(OUT):
    if f.startswith('_'): os.remove(os.path.join(OUT, f))
print(sorted(os.listdir(OUT)))
