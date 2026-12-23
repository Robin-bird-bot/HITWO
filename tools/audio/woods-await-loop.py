"""
A record (spec 84, section 6): how The Woods Await's loop was found. Needs librosa; not part of the build.
Decode Wyatt's recording to 44.1 kHz stereo WAV first (ffmpeg -i The_Woods_Await.m4a -ac 2 -ar 44100 the-woods-await-original.wav).
"""
"""Find a seamless loop in The Woods Await on its beat grid, as spec 45 did for the biome songs."""
import numpy as np, librosa, soundfile as sf, json

y, sr = librosa.load('the-woods-await-original.wav', sr=22050, mono=True)
tempo, beats = librosa.beat.beat_track(y=y, sr=sr, units='frames')
tempo = float(np.atleast_1d(tempo)[0])
bt = librosa.frames_to_time(beats, sr=sr)
# A steady grid from the tracked beats (a straight line through them).
k = np.arange(len(bt))
slope, icpt = np.polyfit(k, bt, 1)
bpm = 60 / slope
print('tempo', tempo, 'grid bpm', bpm, 'first beat', icpt, 'beats', len(bt))
grid = icpt + slope * np.arange(int((len(y) / sr - icpt) / slope))
# The downbeat: the phase (0-3) with the most onset strength.
onset = librosa.onset.onset_strength(y=y, sr=sr)
of = librosa.time_to_frames(grid, sr=sr)
of = of[of < len(onset)]
phase = int(np.argmax([onset[of[p::4]].mean() for p in range(4)]))
print('downbeat phase', phase)
# Beat-synced features: chroma and MFCC.
chroma = librosa.feature.chroma_cqt(y=y, sr=sr)
mfcc = librosa.feature.mfcc(y=y, sr=sr, n_mfcc=13)
feat = np.vstack([librosa.util.normalize(chroma, axis=0), librosa.util.normalize(mfcc, axis=0)])
gf = librosa.time_to_frames(grid, sr=sr)
gf = gf[gf < feat.shape[1]]
sync = librosa.util.sync(feat, gf, aggregate=np.mean)
sync = sync / (np.linalg.norm(sync, axis=0, keepdims=True) + 1e-9)
n = sync.shape[1]
best = None
dur = len(y) / sr
for i in range(phase, n, 4):
    ti = grid[i] if i < len(grid) else None
    if ti is None or ti < 4 or ti > 110:
        continue
    for j in range(i + 32, n - 4, 4):
        tj = grid[j]
        if tj < 140 or tj > 186:
            continue
        a = sum(float(sync[:, i - m] @ sync[:, j - m]) for m in range(1, 9)) / 8
        b = sum(float(sync[:, i + m] @ sync[:, j + m]) for m in range(0, 4)) / 4
        score = 0.6 * a + 0.4 * b
        if best is None or score > best[0]:
            best = (score, i, j)
score, i, j = best
ls, le = float(grid[i]), float(grid[j])
print('loop', ls, le, 'score', score, 'bars', (j - i) / 4)
json.dump({'bpm': round(bpm, 3), 'beatsPerBar': 4, 'bars': (j - i) // 4, 'firstBeat': round(float(icpt), 4),
           'loopStart': round(ls, 4), 'loopEnd': round(le, 4)}, open('loop.json', 'w'))

# ── Bake the join into the file ──
# The last beat and a half before loopEnd fades (equal power) into the music just before
# loopStart, so the jump back is seamless; the file keeps 1 s past loopEnd (never heard).
a, sr = sf.read('the-woods-await-original.wav', dtype='float32')
s0, s1 = round(ls * sr), round(le * sr)
X = round(60 / bpm * 1.5 * sr)
out = a.copy()
r = np.linspace(0, 1, X, dtype=np.float32)[:, None]
out[s1 - X:s1] = out[s1 - X:s1] * np.cos(r * np.pi / 2) + a[s0 - X:s0] * np.sin(r * np.pi / 2)
out = np.concatenate([out[:s1], a[s0:s0 + sr]])
sf.write('the-woods-await.wav', out, sr)
# Then: ffmpeg -i the-woods-await.wav -c:a libvorbis -b:a 192k the-woods-await.ogg
#       ffmpeg -i the-woods-await.wav -c:a libmp3lame -b:a 192k the-woods-await.mp3
