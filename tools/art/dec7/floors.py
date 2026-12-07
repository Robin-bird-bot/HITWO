"""Dodge's floor patches (Dec 7): spotted sand (Stardew-like, no ripples) and snow.

Seamless 32x32 tiles, one pixel per scene unit. Run: python3 floors.py OUT_DIR
"""
import random
import sys

from PIL import Image


def spotted(base, darks, lights, seed, n=32, density=0.10, pebbles=3):
    rnd = random.Random(seed)
    img = Image.new('RGB', (n, n), base)
    for y in range(n):
        for x in range(n):
            r = rnd.random()
            if r < density * 0.6:
                img.putpixel((x, y), rnd.choice(darks))
            elif r < density:
                img.putpixel((x, y), rnd.choice(lights))
    # a few 2x1 / 2x2 pebbles: a dark pixel with a light one on top-left
    for _ in range(pebbles):
        x, y = rnd.randrange(n), rnd.randrange(n)
        img.putpixel((x, y), darks[0])
        img.putpixel(((x + 1) % n, y), darks[0])
        img.putpixel((x, (y - 1) % n), lights[-1])
    return img


def sand():
    # Warm, soft sand with darker and lighter specks (Stardew-like), muted for Dodge's dark box.
    return spotted((166, 140, 94), [(140, 116, 76), (150, 126, 84)], [(184, 158, 108), (194, 170, 120)], seed=21)


def snow():
    return spotted((206, 214, 214), [(178, 190, 194), (190, 200, 202)], [(226, 232, 232), (238, 242, 242)], seed=8, density=0.08, pebbles=0)


if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else '.'
    for name, fn in (('sand', sand), ('snow', snow)):
        t = fn()
        t.save(f'{out}/{name}.png')
        big = Image.new('RGB', (96, 96))
        for a in range(3):
            for b in range(3):
                big.paste(t, (a * 32, b * 32))
        big.resize((288, 288), Image.NEAREST).save(f'{out}/{name}-preview.png')
