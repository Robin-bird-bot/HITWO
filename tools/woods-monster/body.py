"""The Woods Monster's body for his entrance (spec 84, section 2.4): made of branches, with a cape of leaves over his shoulders.

In the game's GPS greens (G0 darkest to G9 lightest), with a G9 rim so he reads on a dark screen.
"""
from PIL import Image, ImageDraw
import math, random

OUT = 'public/assets/woods-monster/'
G = ['#111A10', '#1D2918', '#2B3A23', '#3C4E2F', '#52653F', '#6A7E51', '#859A66', '#A0B37D', '#BAC995', '#D3DFAF']
def c(i):
    h = G[i].lstrip('#'); return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255)
random.seed(5)
W, H = 132, 84
CX = W // 2
img = Image.new('RGBA', (W, H), (0, 0, 0, 0))
d = ImageDraw.Draw(img)

def branch(pts, width, fill, light):
    d.line(pts, fill=fill, width=width, joint='curve')
    d.line([(x - (width // 2), y) for x, y in pts], fill=light, width=1)

# ── The torso: a bundle of twisted branches ──
torso = [(CX - 15, 0), (CX + 15, 0), (CX + 27, 40), (CX + 31, H), (CX - 31, H), (CX - 27, 40)]
d.polygon(torso, fill=c(0))
for k, x0 in enumerate((-17, -9, 9, 17)):
    pts = []
    for y in range(0, H + 2, 2):
        spread = 0.7 + y / H * 0.9
        pts.append((round(CX + x0 * spread + math.sin(y / 5 + k * 2.1) * 2), y))
    branch(pts, 3, c(2), c(5))
# Ribs: branches curving out and down from his spine, with knots and twigs.
for y0 in (11, 23, 36, 50):
    for side in (-1, 1):
        reach = 13 + y0 * 0.22
        pts = [(round(CX + side * (2 + u / 10 * reach)), round(y0 + (u / 10) ** 2 * 8)) for u in range(11)]
        branch(pts, 2, c(3), c(7))
        tx, ty = pts[6]
        d.line([(tx, ty), (tx + side * 2, ty - 3)], fill=c(6))
# The spine, knotted.
branch([(CX, 0), (CX, H)], 3, c(1), c(6))
for y in range(5, H, 10):
    d.rectangle([CX - 2, y, CX + 1, y + 2], fill=c(5))
    d.point((CX - 1, y), fill=c(8))

# ── The cape: big hanging leaves, open at the front ──
def ragged(points, jag):
    out = []
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        n = max(1, int(math.hypot(x1 - x0, y1 - y0) / 3))
        for i in range(n):
            u = i / n
            out.append((x0 + (x1 - x0) * u + random.choice((-jag, 0, jag)), y0 + (y1 - y0) * u))
    out.append(points[-1])
    return out
outer = [(CX - 16, -1), (CX - 30, 3), (CX - 44, 9), (CX - 53, 18), (CX - 59, 32), (CX - 62, 52), (CX - 64, H)]
inner = [(CX - 12, 3), (CX - 17, 16), (CX - 21, 34), (CX - 24, 56), (CX - 27, H)]
mask = Image.new('L', (W, H), 0)
md = ImageDraw.Draw(mask)
for side in (-1, 1):
    flip = (lambda pts: pts) if side == -1 else (lambda pts: [(2 * CX - x, y) for x, y in pts])
    poly = ragged(flip(outer), 1) + ragged(flip(inner), 1)[::-1]
    d.polygon(poly, fill=c(1))
    md.polygon(poly, fill=255)

LEAF = ['..###..', '.#####.', '#######', '#######', '#######', '.#####.', '..###..', '...#...', '...#...']
def leaf(x, y, tone):
    body, light, vein = (c(3), c(5), c(1)) if tone else (c(2), c(4), c(1))
    for j, row in enumerate(LEAF):
        for i, ch in enumerate(row):
            if ch == '#':
                d.point((x + i - 3, y + j + 1), fill=c(0))
    for j, row in enumerate(LEAF):
        for i, ch in enumerate(row):
            if ch == '#':
                d.point((x + i - 3, y + j), fill=body)
    d.line([(x, y + 1), (x, y + 6)], fill=vein)
    d.line([(x - 2, y + 2), (x - 2, y + 4)], fill=light)
    d.point((x - 1, y + 1), fill=light)
# Rows from the bottom up, so each row hangs over the one below.
rows = list(range(-2, H, 6))
for r, y in enumerate(reversed(rows)):
    off = 3 if (len(rows) - r) % 2 else 0
    for x in range(off, W, 6):
        if mask.getpixel((min(W - 1, max(0, x)), min(H - 1, max(0, y + 4)))):
            leaf(x + random.choice((-1, 0, 1)), y + random.choice((0, 1)), random.random() < 0.6)
# Leaves hanging past the cape's outer edge and at its front.
for side in (-1, 1):
    for y in range(12, H, 7):
        t = (y - 12) / (H - 12)
        leaf(round(CX + side * (54 + t * 10)), y, random.random() < 0.5)
    for y in range(6, H, 9):
        t = y / H
        leaf(round(CX + side * (14 + t * 12)), y, True)
# A collar of leaves where his head meets the cape.
for k in (-4, -3, -2, -1, 0, 1, 2, 3, 4):
    leaf(CX + k * 5, round(abs(k) * 1.2) - 1, True)
# Twigs poking up through the cape at his shoulders.
for side in (1, -1):
    P = lambda x, y: (x if side == 1 else W - 1 - x, y)
    d.line([P(22, 12), P(17, 6), P(13, 0)], fill=c(1), width=2)
    d.line([P(17, 6), P(11, 5)], fill=c(1), width=1)
    d.line([P(31, 8), P(29, 1)], fill=c(1), width=1)

# A light rim around all of him.
pad = Image.new('RGBA', (W + 2, H + 2), (0, 0, 0, 0))
pad.alpha_composite(img, (1, 1))
px = pad.load()
solid = [[px[x, y][3] > 0 for x in range(W + 2)] for y in range(H + 2)]
for y in range(H + 2):
    for x in range(W + 2):
        if not solid[y][x] and any(0 <= x + dx < W + 2 and 0 <= y + dy < H + 2 and solid[y + dy][x + dx]
                                   for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
            px[x, y] = c(9)
pad.save(OUT + 'body.png')

