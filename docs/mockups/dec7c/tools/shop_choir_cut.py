"""Cut Wyatt's suspense choir into one build per rarity, all ending on the same climax (the choir's cut-off at 8.72 s)."""
import subprocess, numpy as np, wave, sys, os
SR = 44100
SRC = sys.argv[1]; OUT = sys.argv[2]
CLIMAX = 8.72          # where the choir stops, in the source
TAIL = 1.0             # keep this much of its reverb after the climax, fading out
BUILD = {'common': 1.1, 'rare': 1.6, 'epic': 2.2, 'legendary': 3.0}
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', SRC, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout
a = np.frombuffer(raw, np.float32).reshape(-1, 2).astype(np.float64)
os.makedirs(OUT, exist_ok=True)
for name, build in BUILD.items():
    s, e = int((CLIMAX - build) * SR), int((CLIMAX + TAIL) * SR)
    x = a[s:e].copy()
    fin = int(min(0.35, build * 0.25) * SR)
    x[:fin] *= np.linspace(0, 1, fin)[:, None] ** 1.5
    fo = int(0.7 * SR)
    x[-fo:] *= np.linspace(1, 0, fo)[:, None] ** 2
    x *= 10 ** (-3 / 20) / np.abs(x).max()
    pcm = (x * 32767).astype(np.int16)
    w = wave.open(f'/tmp/choir-{name}.wav', 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes()); w.close()
    for ext, args in (('mp3', ['-codec:a', 'libmp3lame', '-q:a', '3']), ('ogg', ['-codec:a', 'libvorbis', '-q:a', '4'])):
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'/tmp/choir-{name}.wav', *args, f'{OUT}/shop-choir-{name}.{ext}'])
    print(name, f'{len(x)/SR:.2f} s, climax at {build:.2f} s')
