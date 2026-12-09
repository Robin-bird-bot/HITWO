"""Snagged Pack's harder rules (spec 57): four boards drawn like the game's."""
import random, sys
from PIL import Image, ImageDraw, ImageFont
F = sys.argv[2]
COL = ['#e2683c', '#4a8fd4', '#ebc04a', '#a06cc9', '#6fbf5a', '#3fb8b0', '#d64545', '#f08db8']
DARK, PANEL, CELL, INK, LIGHT = '#111a10', '#1d2918', '#a0b37d', '#1d2918', '#d3dfaf'

def snake(n, rng):
    # A path through every cell: rows back and forth, then reshaped with backbites.
    p = []
    for y in range(n):
        xs = range(n) if y % 2 == 0 else range(n - 1, -1, -1)
        p += [(x, y) for x in xs]
    for _ in range(n * n * 30):
        end = p[-1] if rng.random() < .5 else p[0]
        if end is p[0]: p.reverse()
        x, y = p[-1]
        nb = [(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)) if 0 <= x + dx < n and 0 <= y + dy < n]
        q = rng.choice(nb)
        i = p.index(q)
        if i == len(p) - 2: continue
        p = p[:i + 1] + p[i + 1:][::-1]
    return p

def board(n, pairs, seed):
    rng = random.Random(seed)
    while True:
        p = snake(n, rng); cuts = sorted(rng.sample(range(3, n * n - 3), pairs - 1))
        pieces = []; prev = 0
        for c in cuts + [n * n]: pieces.append(p[prev:c]); prev = c
        if min(len(q) for q in pieces) >= 3 and all(abs(q[0][0] - q[-1][0]) + abs(q[0][1] - q[-1][1]) > 1 for q in pieces): return pieces

def draw(n, pieces, title, sub, shown, marks=None, colmarks=None, lengths=None, fill=False):
    S = 52; pad = 10; bw = n * S + pad * 2
    im = Image.new('RGB', (bw + 40, bw + 120), PANEL); d = ImageDraw.Draw(im)
    f1 = ImageFont.truetype(F, 18); f2 = ImageFont.truetype(F, 13); f3 = ImageFont.truetype(F, 15)
    d.text((20, 14), title, fill=LIGHT, font=f1); d.text((20, 40), sub, fill='#a0b37d', font=f2)
    ox, oy = 20, 70
    d.rounded_rectangle((ox, oy, ox + bw, oy + bw), 8, fill=DARK)
    cc = lambda c: (ox + pad + c[0] * S + S // 2, oy + pad + c[1] * S + S // 2)
    filled = set()
    for k in shown: filled |= set(pieces[k][:shown[k]])
    for y in range(n):
        for x in range(n):
            X, Y = ox + pad + x * S, oy + pad + y * S
            empty = fill and (x, y) not in filled and not any((x, y) in (q[0], q[-1]) for q in pieces)
            d.rounded_rectangle((X + 3, Y + 3, X + S - 3, Y + S - 3), 4, fill=CELL if not empty else '#8a9c6a')
    # Ropes drawn so far.
    for k, m in shown.items():
        pts = [cc(c) for c in pieces[k][:m]]
        if len(pts) > 1: d.line(pts, fill=COL[k], width=int(S * .38), joint='curve')
        for pnt in pts: d.ellipse((pnt[0] - S * .19, pnt[1] - S * .19, pnt[0] + S * .19, pnt[1] + S * .19), fill=COL[k])
    # Marked spots: a cream ring (any color) or a colored diamond (that color).
    for c in marks or []:
        x, y = cc(c); r = S * .17
        d.ellipse((x - r, y - r, x + r, y + r), outline='#fff4dc', width=3)
    for c, k in colmarks or []:
        x, y = cc(c); r = S * .24
        d.polygon([(x, y - r - 2), (x + r + 2, y), (x, y + r + 2), (x - r - 2, y)], fill=DARK)
        d.polygon([(x, y - r), (x + r, y), (x, y + r), (x - r, y)], fill=COL[k])
        d.polygon([(x, y - r * .4), (x + r * .4, y), (x, y + r * .4), (x - r * .4, y)], fill='#fff4dc')
    # Sockets.
    for k, q in enumerate(pieces):
        for e in (q[0], q[-1]):
            x, y = cc(e); r = S * .3
            d.ellipse((x - r - 2, y - r - 2, x + r + 2, y + r + 2), fill=DARK)
            d.ellipse((x - r, y - r, x + r, y + r), fill=COL[k]); d.ellipse((x - r * .38, y - r * .38, x + r * .38, y + r * .38), fill=DARK)
    # Length badges on both sockets.
    for k, txt in (lengths or {}).items():
        for e in (pieces[k][0], pieces[k][-1]):
            x, y = cc(e)
            tw = d.textlength(txt, font=f3)
            d.rounded_rectangle((x + 6, y - 26, x + 14 + tw, y - 8), 4, fill='#fff4dc', outline=DARK, width=2)
            d.text((x + 10, y - 25), txt, fill=INK, font=f3)
    if fill:
        left = n * n - len(filled | {q[0] for q in pieces} | {q[-1] for q in pieces})
        d.text((20, oy + bw + 12), f'EMPTY CELLS: {left}', fill='#e9b44c', font=f3)
    return im

if __name__ == '__main__':
    out = sys.argv[1]
    b1 = board(6, 5, 3); b2 = board(7, 6, 5); b3 = board(7, 6, 8); b5 = board(8, 7, 13)
    rng = random.Random(1)
    m1 = [b1[1][len(b1[1]) // 2], b1[3][len(b1[3]) // 2], b1[0][2]]
    i1 = draw(6, b1, 'TIER I: MARKED SPOTS', 'A ROPE, ANY COLOR, MUST GO THROUGH EACH RING', {0: 3}, marks=m1)
    cm = [(b2[2][len(b2[2]) // 2], 2), (b2[4][2], 4), (b2[0][len(b2[0]) - 3], 0)]
    i2 = draw(7, b2, 'TIER II: COLORED SPOTS', 'THAT COLOR\'S ROPE MUST GO THROUGH ITS DIAMOND', {2: len(b2[2]) // 2 + 1}, marks=[b2[5][len(b2[5]) // 2]], colmarks=cm)
    man = lambda q: abs(q[0][0] - q[-1][0]) + abs(q[0][1] - q[-1][1]) + 1
    kmin = max(range(len(b3)), key=lambda k: len(b3[k]) - man(b3[k]))
    kmax = max((k for k in range(len(b3)) if k != kmin), key=lambda k: man(b3[k]) * 10 - len(b3[k]))
    L = {kmax: f'MAX {len(b3[kmax])}', kmin: f'MIN {len(b3[kmin])}'}
    i3 = draw(7, b3, 'TIERS III AND IV: ROPE LENGTHS', 'MAX: NO LONGER THAN THAT (III). MIN: AT LEAST THAT (IV)', {kmin: len(b3[kmin])}, lengths=L, marks=[b3[(kmin + 2) % len(b3)][1]])
    i5 = draw(8, b5, 'TIER V: FILL EVERY CELL', 'EVERY CELL NEEDS A ROPE, AND ALL THE RULES ABOVE', {0: len(b5[0]), 2: len(b5[2]), 4: 3}, marks=[b5[6][len(b5[6]) // 2]], colmarks=[(b5[3][2], 3)], lengths={5: f'MAX {len(b5[5])}'}, fill=True)
    ims = [i1, i2, i3, i5]
    W = sum(i.width for i in ims) + 10 * 5; H = max(i.height for i in ims) + 20
    sheet = Image.new('RGB', (W, H), '#111a10'); x = 10
    for i in ims: sheet.paste(i, (x, 10)); x += i.width + 10
    sheet.save(out); print(sheet.size)
