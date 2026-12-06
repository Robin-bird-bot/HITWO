"""Crop, tune and level Wyatt's four campfire notes into 6-note sets (D major pentatonic) for Sing-Along."""
import subprocess, wave, numpy as np, json, os
SR = 44100
SRC = {  # name: (file, onset s, measured Hz, target notes)
    'keys':    ('re.wav',      0.62, 294.0,  ['A3', 'B3', 'D4', 'E4', 'F#4', 'A4']),
    'sansula': ('sansula.wav', 0.02, 219.9,  ['E3', 'F#3', 'A3', 'B3', 'D4', 'E4']),
    'guitar':  ('guitar.wav',  1.00, 80.0,   ['D2', 'E2', 'F#2', 'A2', 'B2', 'D3']),
    'electric':('epick.wav',   0.05, 82.05,  ['D2', 'E2', 'F#2', 'A2', 'B2', 'D3']),
}
NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
def hz(n):
    name, octv = n[:-1], int(n[-1])
    m = NAMES.index(name) + (octv + 1) * 12
    return 440 * 2 ** ((m - 69) / 12)
def load(p):
    w = wave.open(p); return np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
def save(p, a):
    w = wave.open(p, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((np.clip(a, -1, 1) * 32767).astype(np.int16).tobytes()); w.close()
MAXLEN, FADE_FROM = 1.6, 0.7
report = {}
for inst, (f, onset, f0, targets) in SRC.items():
    a = load(f)
    start = max(0, int((onset - 0.004) * SR))
    seg = a[start:start + int(SR * 4)]
    for k, t in enumerate(targets, 1):
        ratio = hz(t) / f0
        # resample like a sampler: higher notes play faster (and ring shorter)
        n_out = int(len(seg) / ratio)
        x = np.interp(np.arange(n_out) * ratio, np.arange(len(seg)), seg).astype(np.float32)
        x = x[:int(MAXLEN * SR)]
        # a quick fade in (no click) and a fade out from FADE_FROM to the end
        fi = int(0.003 * SR); x[:fi] *= np.linspace(0, 1, fi)
        fo0 = int(FADE_FROM * SR)
        if len(x) > fo0:
            x[fo0:] *= np.linspace(1, 0, len(x) - fo0) ** 2
        # level: the first 0.3 s at RMS 0.09, peak no more than 0.6
        rms = np.sqrt(np.mean(x[:int(0.3 * SR)] ** 2)) + 1e-9
        x *= 0.09 / rms
        pk = np.abs(x).max()
        if pk > 0.6: x *= 0.6 / pk
        name = f'mg-sing-{inst}{k}'
        save(f'out/{name}.wav', x)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'out/{name}.wav', '-c:a', 'libvorbis', '-q:a', '4', f'out/{name}.ogg'], check=True)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'out/{name}.wav', '-c:a', 'libmp3lame', '-q:a', '4', f'out/{name}.mp3'], check=True)
        report[name] = {'note': t, 'shift_semitones': round(12 * np.log2(ratio), 2), 'sec': round(len(x) / SR, 2)}
json.dump(report, open('out/notes.json', 'w'), indent=1)
print(json.dumps(report, indent=0)[:1500])
