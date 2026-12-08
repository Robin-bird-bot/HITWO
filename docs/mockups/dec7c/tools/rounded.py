"""The original Pixel Night concept's look, in all ten colors, as separate layers:
a plain sky (no stars or moon), rounded mountains (far with a snow line, near) and thin layered pines, plus the ground.
Art is 140 x 225 pixels, saved at 1x and at 8x (1120 x 1800)."""
import json, math, os
import numpy as np
from PIL import Image

W, H, S = 140, 225, 8
hx = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
P = json.load(open('palettes.json'))

def sky(cols, top=0, bottom=H):
    a = np.zeros((H, W, 4), np.uint8)
    n = len(cols) - 1
    for y in range(H):
        f = min(n, max(0.0, (y - top) / (bottom - top) * n))
        i = int(f); t = f - i
        for x in range(W):
            d = (0.25 if (x + y) % 2 == 0 else -0.25) + (0.2 if (x % 4 == 0 and y % 2) else 0)
            j = min(n, i + (1 if t + d > 0.5 else 0))
            a[y, x] = hx(cols[j]) + (255,)
    return a

def ridge(base, amp, col, seed, snow=None):
    a = np.zeros((H, W, 4), np.uint8)
    for x in range(W):
        h = base - round(amp * (abs(math.sin(x / 17 + seed)) * .7 + abs(math.sin(x / 7 + seed * 2)) * .3))
        a[h:, x] = hx(col) + (255,)
        if snow and h < base - amp * .7:
            a[h:h + 2, x] = hx(snow) + (255,)
    return a

def pines(col):
    a = np.zeros((H, W, 4), np.uint8)
    for k in range(18):
        px, top = k * 8 + (k % 3) * 2, 160 + (k % 4) * 4
        for yy in range(26):
            half = (yy // 3) % 3 + yy // 9
            x0, x1 = max(0, px - half), min(W, px + half + 1)
            a[top + yy, x0:x1] = hx(col) + (255,)
    return a

def ground(col):
    a = np.zeros((H, W, 4), np.uint8); a[186:] = hx(col) + (255,); return a

os.makedirs('rounded', exist_ok=True)
for name, p in P.items():
    L = {
        '1-sky': sky(p['sky'], 0, 150),
        '2-far-mountains': ridge(150, 40, p['far'][1], 1.3, p['snow']),
        '3-near-mountains': ridge(165, 26, p['near'][1], 3.1),
        '4-trees': pines(p['pine_near']),
        '5-ground': ground(p['ground']),
    }
    d = f'rounded/{name}'; os.makedirs(d + '/pixel-size', exist_ok=True)
    flat = Image.new('RGBA', (W, H))
    for k, arr in L.items():
        im = Image.fromarray(arr, 'RGBA')
        im.save(f'{d}/pixel-size/{k}.png')
        im.resize((W * S, H * S), Image.NEAREST).save(f'{d}/{k}.png')
        flat.alpha_composite(im)
    full = Image.fromarray(sky(p['sky']), 'RGBA')
    full.save(f'{d}/pixel-size/sky-full-height.png')
    full.resize((W * S, H * S), Image.NEAREST).save(f'{d}/sky-full-height.png')
    flat.save(f'{d}/pixel-size/all-layers.png')
    flat.resize((W * S, H * S), Image.NEAREST).save(f'{d}/all-layers.png')
print('ok', len(P))
