"""Cuts Wyatt's two injury recordings into game sounds (59 §2).

grunts-33249.mp3 (41 s, 33 grunts) -> hurt-grunt-1..29 (under 0.5 s) and
hurt-groan-1..4 (the long ones, 0.5 s and up), each leveled to -24 LUFS like
the voices' oofs; bone-crack-3-121580.mp3 -> hurt-crack, trimmed of silence
and leveled to -21 LUFS. Mono, 44.1 kHz, mp3 and ogg. Run from art/audio/sfx/.
The segments were found with a 20 ms RMS gate 35 dB under the peak.
"""
import subprocess

SEGS = [(0.48, 0.76), (1.52, 1.78), (3.30, 3.54), (4.56, 4.84), (5.60, 5.92), (6.88, 7.24), (8.08, 8.54),
        (9.42, 9.72), (11.04, 11.34), (12.14, 12.46), (13.34, 13.68), (14.50, 14.84), (15.80, 16.18),
        (17.10, 17.36), (18.14, 18.40), (19.16, 19.42), (20.32, 20.62), (21.46, 21.78), (22.56, 22.88),
        (23.64, 23.90), (24.80, 25.26), (25.96, 26.22), (27.16, 27.50), (28.24, 28.56), (30.16, 30.48),
        (31.14, 31.76), (32.42, 32.96), (33.84, 34.48), (35.30, 35.62), (36.50, 37.14), (37.88, 38.28),
        (39.06, 39.46), (40.32, 40.72)]
CODECS = (('mp3', ['-c:a', 'libmp3lame', '-q:a', '4']), ('ogg', ['-c:a', 'libvorbis', '-q:a', '4']))

def main():
    n = {'hurt-grunt': 0, 'hurt-groan': 0}
    for a, b in SEGS:
        name = 'hurt-groan' if b - a >= 0.5 else 'hurt-grunt'
        n[name] += 1
        s, d = max(0, a - 0.04), (b - a) + 0.14
        af = f'afade=t=in:d=0.005,afade=t=out:st={d - 0.05:.3f}:d=0.05,loudnorm=I=-24:TP=-3:LRA=7'
        for ext, codec in CODECS:
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{s:.3f}', '-t', f'{d:.3f}', '-i', 'source/grunts-33249.mp3',
                            '-af', af, '-ar', '44100', '-ac', '1', *codec, f'{name}-{n[name]}.{ext}'], check=True)
    crack = ('silenceremove=start_periods=1:start_threshold=-50dB,areverse,'
             'silenceremove=start_periods=1:start_threshold=-50dB,areverse,loudnorm=I=-21:TP=-2:LRA=7')
    for ext, codec in CODECS:
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', 'source/bone-crack-3-121580.mp3', '-af', crack,
                        '-ar', '44100', '-ac', '1', *codec, f'hurt-crack.{ext}'], check=True)
    print(n)

if __name__ == '__main__':
    main()
