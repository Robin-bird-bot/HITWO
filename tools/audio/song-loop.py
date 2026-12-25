"""
Find a seamless loop in any song and bake the join (91-final-clean-up.md, section 2.3): the
general form of woods-await-loop.py (spec 84, section 6). Used for The Woods Welcome and Black
Diamond's three songs. Needs librosa and soundfile; not part of the build.

    ffmpeg -i Song.m4a -ar 44100 -ac 2 song.wav
    python3 song-loop.py song.wav out/the-song [--min-share 0.45]

Writes out/the-song.wav (it ends 1 s after loopEnd), out/the-song.json (the manifest numbers:
bpm, bars, firstBeat, loopStart, loopEnd) and out/the-song-seam.wav (8 s before the jump and
8 s after it, to listen to). Then encode as the other songs are:

    ffmpeg -i out/the-song.wav -c:a libvorbis -b:a 192k the-song.ogg
    ffmpeg -i out/the-song.wav -c:a libmp3lame -b:a 192k the-song.mp3

How it picks: beats from librosa (a straight grid when the tempo is steady, the tracked beats when
it wanders, as Suno's songs do), downbeats from the strongest of the four phases, then every bar
pair scored by how alike the 8 beats before and the 4 beats after each point are (chroma and
MFCC) and how close their loudness is. The best 20 are checked beat for beat on the onsets,
loopStart moved up to 80 ms to line up, and the best taken. The manifest's bpm is the loop's own
(bars x beats / its length), so bar lines land on the join.
"""
import json
import sys

import librosa
import numpy as np
import soundfile as sf

src, name = sys.argv[1], sys.argv[2]
min_share = float(sys.argv[sys.argv.index('--min-share') + 1]) if '--min-share' in sys.argv else 0.45

y, sr = librosa.load(src, sr=22050, mono=True)
dur = len(y) / sr
tempo, beats = librosa.beat.beat_track(y=y, sr=sr, units='frames')
bt = librosa.frames_to_time(beats, sr=sr)
# A steady grid from the tracked beats (a straight line through them).
k = np.arange(len(bt))
slope, icpt = np.polyfit(k, bt, 1)
# Start the grid at the first beat in the file.
icpt = icpt - slope * np.floor(icpt / slope)
bpm = 60 / slope
grid = icpt + slope * np.arange(int((dur - icpt) / slope))
resid = np.abs(bt - (np.polyfit(k, bt, 1)[1] + slope * k))
drift = float(resid.max())
# A song whose tempo wanders (Suno's do) loops on its tracked beats instead of a straight grid.
if drift > 0.06:
    grid = bt
print(f'{name}: {dur:.1f} s, grid {bpm:.3f} bpm, first beat {icpt:.4f}, {len(bt)} beats, drift max {drift*1000:.0f} ms, {"tracked beats" if drift > 0.06 else "straight grid"}')
onset = librosa.onset.onset_strength(y=y, sr=sr)
of = librosa.time_to_frames(grid, sr=sr)
of = of[of < len(onset)]
phase = int(np.argmax([onset[of[p::4]].mean() for p in range(4)]))
chroma = librosa.feature.chroma_cqt(y=y, sr=sr)
mfcc = librosa.feature.mfcc(y=y, sr=sr, n_mfcc=13)
rms = librosa.feature.rms(y=y)[0]
feat = np.vstack([librosa.util.normalize(chroma, axis=0), librosa.util.normalize(mfcc, axis=0)])
gf = librosa.time_to_frames(grid, sr=sr)
gf = gf[gf < feat.shape[1]]
sync = librosa.util.sync(feat, gf, aggregate=np.mean)
sync = sync / (np.linalg.norm(sync, axis=0, keepdims=True) + 1e-9)
loud = librosa.util.sync(rms[None, :], gf, aggregate=np.mean)[0]
n = min(sync.shape[1], len(grid))
cands = []
for i in range(phase, n, 4):
    ti = grid[i]
    if ti < 4 or ti > dur * 0.55:
        continue
    for j in range(i + 32, n - 6, 4):
        tj = grid[j]
        if tj - ti < dur * min_share or tj > dur - 4:
            continue
        # The 8 beats before each point, and the 4 after, should sound alike, and as loud.
        a = sum(float(sync[:, i - m] @ sync[:, j - m]) for m in range(1, 9)) / 8
        b = sum(float(sync[:, i + m] @ sync[:, j + m]) for m in range(0, 4)) / 4
        if i < 8 or j + 4 >= len(loud):
            continue
        la, lb = loud[i - 4:i + 4].mean(), loud[j - 4:j + 4].mean()
        level = min(la, lb) / max(la, lb, 1e-9)
        score = 0.55 * a + 0.35 * b + 0.10 * level
        if np.isfinite(score):
            cands.append((float(score), i, j, float(level)))
cands.sort(reverse=True)
# Re-rank the best 20 by how well the 3 s before each point line up beat for beat (onset
# envelopes at a 5.8 ms hop), fine-tuning loopStart within ±80 ms, since tracked beats can be off.
HOP = 128
env = librosa.onset.onset_strength(y=y, sr=sr, hop_length=HOP)
fps = sr / HOP
def win(t):
    e = int(round(t * fps))
    return env[e - int(3 * fps):e]
shifts = list(range(-int(0.08 * fps), int(0.08 * fps) + 1))
ranked = []
for score, i, j, level in cands[:20]:
    ls0, le = float(grid[i]), float(grid[j])
    ref = win(le)
    corr = [float(np.corrcoef(ref, win(ls0 + d / fps))[0, 1]) for d in shifts]
    k = int(np.argmax(corr))
    ranked.append((0.6 * score + 0.4 * corr[k], score, corr[k], ls0 + shifts[k] / fps, le, i, j, level))
ranked.sort(reverse=True)
total, score, oc, ls, le, i, j, level = ranked[0]
print(f'  onset match {oc:.2f} (best of {len(ranked)} candidates)')
print(f'  loop {ls:.3f} -> {le:.3f} ({(le - ls):.1f} s, {(j - i) // 4} bars), score {score:.3f}, level match {level:.2f}')
info = {'bpm': round(float(bpm), 3), 'beatsPerBar': 4, 'bars': int((j - i) // 4), 'firstBeat': round(float(icpt), 4),
        'loopStart': round(ls, 4), 'loopEnd': round(le, 4), 'score': round(float(score), 3), 'drift': round(drift, 3)}
json.dump(info, open(f'{name}.json', 'w'), indent=1)

# Bake the join: the last beat and a half before loopEnd fades (equal power) into the music just
# before loopStart, so the jump back is seamless; the file keeps 1 s past loopEnd (never heard).
a, sr2 = sf.read(src, dtype='float32')
s0, s1 = round(ls * sr2), round(le * sr2)
X = round(60 / bpm * 1.5 * sr2)
out = a.copy()
r = np.linspace(0, 1, X, dtype=np.float32)[:, None]
out[s1 - X:s1] = out[s1 - X:s1] * np.cos(r * np.pi / 2) + a[s0 - X:s0] * np.sin(r * np.pi / 2)
out = np.concatenate([out[:s1], a[s0:s0 + sr2]])
sf.write(f'{name}.wav', out, sr2)
# The seam to listen to: 8 s before loopEnd, then the jump, then 8 s from loopStart.
seam = np.concatenate([out[s1 - 8 * sr2:s1], out[s0:s0 + 8 * sr2]])
sf.write(f'{name}-seam.wav', seam, sr2)
