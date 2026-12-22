"""Wyatt's Dec 21 recordings, cut into the sounds that were silent (77-new-hikers-citro-tub-and-sounds.md, section 9).

Usage (from tools/audio, with the clips in rec/): python3 dec21_sounds.py
Writes out/ogg/*.ogg and out/mp3/*.mp3 with render.py's levels, and prints each file's length and level.
The clips in rec/ are already trimmed to the parts used, so the times below are into those clips.
"""
import os, subprocess
import numpy as np
from scipy.io import wavfile
from synth import N, SR, stereo, trim, fade, mix
from sounds import rec
import render

OUT = render.OUT

# id: (level, [one recipe per version])
SOUNDS = {
    # The vending machine's coil: a small motor spinning up (about 0.9 s).
    'shop.whirr': ('soft', [
        lambda: rec('freesound_community-electric-motor-whir-77588', 0.06, 0.95, fin=0.01, fout=0.15),
    ]),
    # A haunted box shaking: a wooden rattle with a creak behind it.
    'station.rattle': ('normal', [
        lambda: mix(rec('universfield-old-wooden-door-402153', 0.05, 0.75, fout=0.12),
                    (rec('freesound_community-door-creak-38423', 0.1, 1.4, fin=0.05, fout=0.3) * 0.5, 0.25)),
        lambda: mix(rec('universfield-old-wooden-door-402153', 1.7, 2.7, fout=0.15),
                    (rec('freesound_community-door-creak-38423', 1.0, 2.3, fin=0.05, fout=0.3) * 0.5, 0.2)),
    ]),
    # A haunted box opened: the door swings, then the ghost.
    'station.boo': ('loud', [
        lambda: mix(rec('dragon-studio-opening-door-450444', 0.0, 1.05, fout=0.2),
                    (rec('dragon-studio-ghost-horror-sound-382709', 0.45, 1.75, fin=0.02, fout=0.3), 0.2)),
    ]),
    # Leaf Raker: the rake catching leaves.
    'leafRaker.rake': ('soft', [
        lambda: rec('tanweraman-leaves-rustling-2-329002', 0.3, 1.4, fout=0.25),
        lambda: rec('tanweraman-leaves-rustle-03-329001', 0.05, 1.2, fout=0.25),
        lambda: rec('freesound_community-leaves-64875', 1.35, 2.4, fout=0.25),
    ]),
    # Pile Dive: landing in the leaves.
    'pileJump.leafLand': ('normal', [
        lambda: rec('freesound_community-leaves-crunching-6954', 1.25, 2.2, fout=0.25),
        lambda: rec('freesound_community-leaves-crunching-6954', 0.5, 1.35, fout=0.25),
    ]),
    # Berry Patch: a honey pot set down.
    'berryPatch.honeyDrop': ('normal', [
        lambda: rec('universfield-slime-impact-352473', 0.0, 0.75, fout=0.2),
    ]),
    # Dodge: touching a burning wall.
    'dodge.burn': ('normal', [
        lambda: rec('freesound_community-sizzle-104894', 0.02, 0.75, fout=0.3),
    ]),
    # The night events.
    'night.raccoons': ('loud', [
        lambda: rec('freesound_community-small-metal-pots-rattling-76063', 1.1, 3.25, fout=0.3, wet=0.2, t60=1.4),
    ]),
    'night.raccoonGang': ('loud', [
        lambda: rec('freesound_community-small-metal-pots-rattling-76063', 1.1, 7.75, speed=1.15, fout=0.5, wet=0.2, t60=1.4),
    ]),
    'night.coyotes': ('loud', [
        lambda: rec('freesound_community-coyote-barks-and-howls-79603', 0.8, 6.7, fin=0.05, fout=0.6, wet=0.25, t60=1.8),
    ]),
    'night.hyenas': ('loud', [
        lambda: rec('dragon-studio-hyena-laugh-3-515979', 0.0, 0.95, fout=0.15, wet=0.2, t60=1.4),
        lambda: rec('dragon-studio-hyena-laugh-2-515981', 0.05, 1.5, fout=0.2, wet=0.2, t60=1.4),
    ]),
}


def level_and_save(x, kind, f):
    x = stereo(np.nan_to_num(np.asarray(x, float)))
    x = fade(trim(x), 0.001, 0.008)
    x -= x.mean(axis=0)
    x = x * 10 ** ((render.TARGET[kind] - render.level(x, kind)) / 20)
    pk = np.abs(x).max()
    if pk > 0.89:
        x *= 0.89 / pk
    wavfile.write(f'{OUT}/wav/{f}.wav', SR, (x * 32767).astype(np.int16))
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f'{OUT}/wav/{f}.wav', '-c:a', 'libvorbis', '-q:a', '4', f'{OUT}/ogg/{f}.ogg'], check=True)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f'{OUT}/wav/{f}.wav', '-c:a', 'libmp3lame', '-q:a', '4', f'{OUT}/mp3/{f}.mp3'], check=True)
    return len(x) / SR, render.db(pk), render.level(x, kind)


if __name__ == '__main__':
    for sid, (kind, recipes) in SOUNDS.items():
        base = sid.replace('.', '-')
        files = []
        for i, make in enumerate(recipes):
            f = f'{base}-{i + 1}' if len(recipes) > 1 else base
            d, pk, lv = level_and_save(make(), kind, f)
            files.append(f)
            print(f'{f:28s} {d:5.2f}s  peak {pk:6.1f}  level {lv:6.1f}')
        print(f'  "{sid}": files {files}')
