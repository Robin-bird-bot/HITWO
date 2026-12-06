"""Dodge's new hot floor: gray stones with thin magma cracks (Wyatt's Dec 6 reference).

A seamless 64x64 tile, one pixel per scene unit. Run: python3 hotfloor.py OUT_DIR [DIM]
DIM (default 0.8, Wyatt's "a bit more subtle", Dec 6) scales the stones' and the cracks' brightness.
"""
import math
import random
import sys

from PIL import Image

STONE = (75, 74, 72)       # stone face
STONE_HI = (99, 99, 97)    # lit top-left edge
STONE_LO = (45, 45, 45)    # shaded bottom-right edge
STONE_SPECK = (62, 61, 59)
CRACK = (250, 106, 40)     # orange line
CRACK_DEEP = (240, 72, 0)  # deeper orange
CRACK_HOT = (214, 28, 20)  # red flecks, and where cracks meet


def dim(c, k):
    return tuple(int(round(v * k)) for v in c)


def tile(n=64, cells=34, seed=11, spacing=8.0, k=0.8):
    rnd = random.Random(seed)
    pts = []
    # Stones about the same size: no two centres closer than `spacing` (wrapping).
    while len(pts) < cells:
        p = (rnd.uniform(0, n), rnd.uniform(0, n))
        if all(math.hypot(min(abs(p[0] - q[0]), n - abs(p[0] - q[0])),
                          min(abs(p[1] - q[1]), n - abs(p[1] - q[1]))) > spacing for q in pts):
            pts.append(p)

    def owner_of(x, y):
        best, who = 1e9, 0
        for k, (px, py) in enumerate(pts):
            dx = min(abs(x + 0.5 - px), n - abs(x + 0.5 - px))
            dy = min(abs(y + 0.5 - py), n - abs(y + 0.5 - py))
            # A little wobble so the cracks aren't ruler-straight.
            d = math.hypot(dx, dy) + 0.6 * math.sin(x * 0.9 + k) * math.cos(y * 0.7 - k)
            if d < best:
                best, who = d, k
        return who

    own = [[owner_of(x, y) for x in range(n)] for y in range(n)]
    O = lambda x, y: own[y % n][x % n]
    crack = [[None] * n for _ in range(n)]
    for y in range(n):
        for x in range(n):
            if O(x, y) != O(x + 1, y) or O(x, y) != O(x, y + 1):
                meet = len({O(x, y), O(x + 1, y), O(x, y + 1), O(x + 1, y + 1)}) >= 3
                fleck = (x * 5 + y * 11) % 13 == 0
                deep = (x * 7 + y * 3) % 6 == 0
                crack[y][x] = dim(CRACK_HOT if (meet or fleck) else (CRACK_DEEP if deep else CRACK), k)
    C = lambda x, y: crack[y % n][x % n]
    img = Image.new('RGB', (n, n))
    for y in range(n):
        for x in range(n):
            if crack[y][x]:
                img.putpixel((x, y), crack[y][x])
                continue
            c = STONE
            if C(x, y + 1) or C(x + 1, y):
                c = STONE_LO
            elif C(x, y - 1) or C(x - 1, y):
                c = STONE_HI
            else:
                r = rnd.random()
                if r < 0.08:
                    c = STONE_SPECK
                elif r < 0.1:
                    c = STONE_HI
            img.putpixel((x, y), dim(c, min(1.0, k + 0.1)))
    return img


if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else '.'
    t = tile(k=float(sys.argv[2]) if len(sys.argv) > 2 else 0.8)
    t.save(f'{out}/hot-floor.png')
    big = Image.new('RGB', (128, 128))
    for a in range(2):
        for b in range(2):
            big.paste(t, (a * 64, b * 64))
    big.resize((128 * 3, 128 * 3), Image.NEAREST).save(f'{out}/hot-floor-preview.png')
