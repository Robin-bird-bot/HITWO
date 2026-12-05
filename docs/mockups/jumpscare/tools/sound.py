"""The jumpscare's sounds: Wyatt's sting and roar mixed into one hit, a claw swish,
and the preview's whole track (heartbeat, hit, swish)."""
import subprocess, numpy as np
SR = 48000
IN = '/home/claude/js/in'
OUT = '/home/claude/js/out'

def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).copy()

def fade(a, start, end):
    n = len(a)
    g = np.ones(n, np.float32)
    s, e = int(start * SR), int(end * SR)
    g[s:e] = np.linspace(1, 0, e - s) ** 2
    g[e:] = 0
    return a * g[:, None]

def save(a, name):
    raw = np.clip(a, -1, 1).astype(np.float32).tobytes()
    for ext, args in (('ogg', ['-c:a', 'libvorbis', '-q:a', '6']), ('mp3', ['-c:a', 'libmp3lame', '-b:a', '160k'])):
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', *args,
                        f'{OUT}/{name}.{ext}'], input=raw, check=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-',
                    f'{OUT}/{name}.wav'], input=raw, check=True)

sting = load(f'{IN}/sting.mp3')
roar = load(f'{IN}/roar.mp3')

# the hit: the sting at once, the roar from where it's already loud
LEN = 2.6
hit = np.zeros((int(LEN * SR), 2), np.float32)
s = fade(sting[: len(hit)], 1.5, 2.5) * 0.42
r = roar[int(0.45 * SR): int(0.45 * SR) + len(hit)]
r = np.pad(r, ((0, len(hit) - len(r)), (0, 0)))
r = fade(r, 2.0, 2.55) * 0.95
hit[: len(s)] += s
hit += r
hit /= np.abs(hit).max() / 0.89            # peak -1 dBFS
save(hit, 'jumpscare-bear')

# the claw: a fast noise swish falling from bright to dark, and a soft thump
n = int(0.22 * SR)
t = np.arange(n) / SR
rng = np.random.default_rng(5)
noise = rng.normal(0, 1, n).astype(np.float32)
# a one-pole band sweep: centre 7 kHz -> 1.2 kHz
out = np.zeros(n, np.float32)
lp = bp = 0.0
for i in range(n):
    fc = 7000 * (1200 / 7000) ** (t[i] / 0.22)
    f = 2 * np.sin(np.pi * fc / SR)
    q = 0.35
    hp = noise[i] - lp - q * bp
    bp += f * hp
    lp += f * bp
    out[i] = bp
env = np.minimum(1, t / 0.008) * np.exp(-t * 16)
sw = out * env
thump = np.sin(2 * np.pi * 70 * t) * np.exp(-t * 28) * 0.8
claw = sw / np.abs(sw).max() * 0.8 + thump
claw = np.stack([claw, claw * 0.85], 1).astype(np.float32)
claw /= np.abs(claw).max() / 0.7
save(claw, 'jumpscare-slash')

# the preview's track, matching anim.py's timeline
beat = load('/home/claude/hm/public/assets/audio/sfx/ghost-heartbeat.ogg')
total = np.zeros((int(3.6 * SR), 2), np.float32)
def put(a, at, gain=1.0):
    i = int(at * SR)
    j = min(len(total), i + len(a))
    total[i:j] += a[: j - i] * gain
for at in (0.0, 0.42):
    put(beat, at, 0.9)
put(hit, 0.78)
put(claw, 1.32, 0.8)
total = np.clip(total, -1, 1)
save(total, 'preview-track')
print('ok')
