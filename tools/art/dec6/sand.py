"""Dodge's sand floor (Painted Hills and High Desert): a seamless 32x32 sand tile with wind ripples.

One pixel per scene unit. Run: python3 sand.py OUT_DIR
"""
import math
import random
import sys

from PIL import Image

BASE = (143, 122, 82)
HI = (170, 147, 100)
LO = (113, 96, 63)
SPECK = (128, 109, 72)


def tile(n=32, seed=5):
    rnd = random.Random(seed)
    img = Image.new('RGB', (n, n), BASE)
    for y in range(n):
        for x in range(n):
            # Ripples: wavy lines every 8 px, lit above and shaded below.
            row = (y + 1.6 * math.sin(2 * math.pi * x / n + (y // 8) * 1.7)) / 8
            wave = 8 * (row % 1)
            broken = (int(row) * 13 + x * 7) % 11 < 3
            if wave < 1 and not broken:
                img.putpixel((x, y), HI)
            elif 1 <= wave < 2 and not broken:
                img.putpixel((x, y), LO)
            elif rnd.random() < 0.06:
                img.putpixel((x, y), SPECK)
    return img


if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else '.'
    t = tile()
    t.save(f'{out}/sand.png')
    big = Image.new('RGB', (96, 96))
    for a in range(3):
        for b in range(3):
            big.paste(t, (a * 32, b * 32))
    big.resize((384, 384), Image.NEAREST).save(f'{out}/sand-preview.png')
