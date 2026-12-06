"""Renders the new looks' art layers for Floor Is Lava, Rope Swing, Corral and Hailstorm
(50-gallery-mode-fixes-and-new-looks.md, section 10) to PNGs.

    python3 tools/art/dec6/layers_games2.py    # into public/assets/minigames/<game>/

Standard library only, like `layers.py`. Each layer is drawn on a fresh canvas
by the mock-ups' own shapes and helpers (`games.py`: `rock_ledge`, `pine`,
`hail`, `ELK`, `FOX`, the magma colors), one pixel to a scene unit, and fitted
to the boxes the games' logic uses (`src/config/balance.ts`), so the art never
moves a game's box. Only the static parts are here: everything that moves is a
sprite or SVG in the game, and text stays SVG text.

The numbers the logic owns are copied below with where they come from. If one
changes in balance.ts, change it here and run this again.
"""
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
ROOT = os.path.normpath(os.path.join(HERE, '..', '..', '..'))
OUT = os.path.join(ROOT, 'public', 'assets', 'minigames')

from px import Canvas, G  # noqa: E402
import games  # noqa: E402

# ── Floor Is Lava ───────────────────────────────────────────────────────────
# balance.ts `floorIsLava`: the shaft is `left` (10) to `left + width` (310).
FL_LEFT, FL_WIDTH = 10, 300
FL_RIGHT = FL_LEFT + FL_WIDTH
# The shaft repeats every SHAFT_H units as the camera climbs (a multiple of the
# back wall's 18 and the side walls' 12).
SHAFT_H = 180
# The rim piece: the sky over the rim, with the rim line (world y 0) at RIM_LINE.
RIM_H, RIM_LINE = 64, 62
# The heat over the lava: HEAT_UP rows above the lava's top, and 2 below.
HEAT_UP = 38


def lava_shaft():
    """The cone's rock shaft, a tile that repeats going up: the back wall's blocks and the two side walls."""
    cv = Canvas(320, SHAFT_H)
    cv.rect(0, 0, 320, SHAFT_H, G[4])
    rnd = random.Random(7)
    for row in range(SHAFT_H // 9):
        y = row * 9
        off = row % 2 * 10
        for x in range(-10 + off, 320, 20):
            cv.rect(x + 1, y + 1, 18, 7, G[5] if rnd.random() < 0.5 else G[4])
            cv.px(x + 2, y + 2, G[6])
    # The walls: the mock-up's, slid out so their inner edges are the logic's.
    for side in (0, 1):
        x0 = 0 if side == 0 else FL_RIGHT
        w = FL_LEFT if side == 0 else 320 - FL_RIGHT
        cv.rect(x0, 0, w, SHAFT_H, G[2])
        bx = FL_LEFT - 1 - 20 if side == 0 else FL_RIGHT + 2
        for y in range(0, SHAFT_H, 12):
            cv.rect(bx, y, 18, 9, G[3])
            cv.rect(bx, y, 18, 1, G[4])
        cv.rect(FL_LEFT - 1 if side == 0 else FL_RIGHT, 0, 1, SHAFT_H, G[1])
    return cv


def lava_rim():
    """The sky through the rim, the grass on its edge and the flag. Drawn with row RIM_LINE on the rim."""
    cv = Canvas(FL_WIDTH, RIM_H)
    r = RIM_LINE
    cv.rect(0, 0, FL_WIDTH, r, G[9])
    cv.rect(0, r - 7, FL_WIDTH, 7, G[8])
    for x in range(0, FL_WIDTH, 3):
        cv.rect(x, r - 1 + (x + FL_LEFT) % 2, 2, 2, G[5])  # grass on the rim
    fx = 160 - FL_LEFT
    cv.rect(fx, r - 18, 1, 11, G[1])
    cv.poly([(fx + 1, r - 18), (fx + 10, r - 15), (fx + 1, r - 12)], fill=G[2])
    return cv


def lava_heat():
    """The heat glow over the lower wall, thicker toward the lava. Drawn with row HEAT_UP on the lava's top."""
    cv = Canvas(FL_WIDTH, HEAT_UP + 2)
    for j in range(HEAT_UP + 2):
        y = 120 + j  # the mock-up's rows, so the dots fall the same
        for i in range(FL_WIDTH):
            x = FL_LEFT + i
            if (x * 7 + y * 3) % 11 == 0 and j > (x % 13) * 2:
                cv.px(i, j, games.M_RED)
    return cv


# ── Rope Swing ──────────────────────────────────────────────────────────────
# balance.ts `ropeSwing`: the branch's underside (`anchorY`), the ledges' top
# (`ledgeY`), where the start ledge ends (`startEdge`). The river's top is
# `riverY` - 6, as before. The mock-up's cliffs top out at 124, so everything
# from the mountains down moves 8 lower; its branch, 2 higher.
RS_ANCHOR, RS_LEDGE, RS_START_EDGE = 26, 132, 40
RS_DOWN = RS_LEDGE - 124
RS_UP = RS_ANCHOR - 28
# The far cliff's piece: wide enough for the nearest landing ledge, top at FAR_TOP.
FAR_W, FAR_TOP = 240, 128


def cliff(cv, x0, x1, right, top=RS_LEDGE, bottom=240):
    """The mock-up's layered cliff, its cap's top at `top` (the ledge the hikers stand on)."""
    cv.rect(x0, top + 4, x1 - x0, bottom - top - 4, G[3])
    for y in range(top + 10, bottom, 8):
        cv.rect(x0, y, x1 - x0, 1, G[2])
    edge = x1 - 1 if not right else x0
    for y in range(top + 4, bottom, 2):
        cv.px(edge, y, G[1])
    cv.rect(x0, top, x1 - x0, 5, G[4])
    for x in range(x0, x1, 3):
        cv.rect(x, top - 3 + (x % 2), 1, 3, G[4])


def rope_background():
    """The gorge: sky, far mountains and pines, the river, the near cliff and the leafy branch."""
    cv = Canvas()
    d = RS_DOWN
    cv.rect(0, 0, 320, 240, G[8])
    cv.poly([(0, 120 + d), (40, 84 + d), (80, 112 + d), (130, 70 + d), (190, 110 + d), (240, 80 + d),
             (320, 116 + d), (320, 150 + d), (0, 150 + d)], fill=G[7])
    for x in range(-4, 330, 11):
        games.pine(cv, x, 140 + d, 18 + (x * 7) % 9, G[6])
    # The gorge and the river below, on down under the hint.
    cv.rect(0, 150 + d, 320, 240 - 150 - d, G[5])
    cv.rect(0, 176 + d, 320, 240 - 176 - d, G[6])
    for y in range(178, 240 - d, 4):
        for x in range((y * 7) % 13, 320, 16):
            cv.rect(x, y + d, 6, 1, G[7] if y % 8 else G[9])
    for (x, y) in ((110, 172), (180, 178), (230, 170)):
        cv.ellipse(x, y + d, x + 12, y + d + 7, fill=G[3], outline=G[2])
    # The start ledge's cliff, out to where the ledge ends.
    cliff(cv, 0, RS_START_EDGE, False)
    # The big branch and its leaves, its underside on the ropes' anchors.
    u = RS_UP
    cv.rect(0, 22 + u, 320, 6, G[2])
    cv.rect(0, 22 + u, 320, 1, G[3])
    for x in range(0, 320, 14):
        cv.rect(x + 3, 24 + u, 5, 1, G[1])
    for (x, y, r) in ((12, 26, 16), (58, 22, 13), (112, 28, 15), (178, 24, 14), (236, 28, 16), (296, 24, 15)):
        y += u
        cv.ellipse(x - r, y - 6, x + r, y + r // 2 + 4, fill=G[3], outline=G[2])
        cv.ellipse(x - r + 3, y - 5, x + r - 3, y + r // 2, fill=G[4])
        for k in range(8):
            cv.sprite(['.a.', 'aba', '.a.'], {'a': G[5], 'b': G[6]}, x - r + 4 + k * 4, y - 2 + (k % 3) * 3)
    return cv


def rope_far_cliff():
    """The landing ledge's cliff, its own piece: the game puts its left edge where the landing ledge starts."""
    cv = Canvas(FAR_W, 240 - FAR_TOP)
    cliff(cv, 0, FAR_W, True, top=RS_LEDGE - FAR_TOP, bottom=240 - FAR_TOP)
    return cv


# ── Corral ──────────────────────────────────────────────────────────────────
# Corral.tsx: the meadow is balance.ts `corral` cols × rows (64 × 40) cells of 4
# units, centered across, from y 30: x 32 to 288, y 30 to 190.
CR_X0, CR_Y0, CR_X1, CR_Y1 = 32, 30, 288, 190


def corral_background():
    """The woods round the meadow, and the meadow's grass. The fence is its own layer, over the roped-off ground."""
    cv = Canvas()
    cv.rect(0, 0, 320, 240, G[4])
    for y in range(20, 240, 12):
        for x in range(-6 + (y // 12 % 2) * 7, 330, 14):
            games.pine(cv, x, y + 12, 12, G[3])
    mx0, my0, mx1, my1 = CR_X0, CR_Y0, CR_X1, CR_Y1
    cv.rect(mx0, my0, mx1 - mx0, my1 - my0, G[7])
    rnd = random.Random(11)
    for _ in range(170):
        x, y = rnd.randrange(mx0 + 3, mx1 - 3), rnd.randrange(my0 + 3, my1 - 3)
        cv.px(x, y, G[6])
        cv.px(x + 1, y - 1, G[6])
        cv.px(x + 2, y, G[6])
    for _ in range(30):
        x, y = rnd.randrange(mx0 + 3, mx1 - 3), rnd.randrange(my0 + 3, my1 - 3)
        cv.px(x, y, G[9])
        cv.px(x, y + 1, G[5])
    return cv


def corral_fence():
    """The fence round the meadow: posts every 16 and two rails, on a clear layer."""
    cv = Canvas()
    mx0, my0, mx1, my1 = CR_X0, CR_Y0, CR_X1, CR_Y1
    for x in range(mx0, mx1 + 1, 16):
        cv.rect(x - 1, my0 - 4, 3, 7, G[2])
        cv.rect(x - 1, my1 - 3, 3, 7, G[2])
    for y in range(my0, my1 + 1, 16):
        cv.rect(mx0 - 3, y - 1, 7, 3, G[2])
        cv.rect(mx1 - 3, y - 1, 7, 3, G[2])
    for (a, b) in (((mx0, my0 - 2), (mx1, my0 - 2)), ((mx0, my1 + 1), (mx1, my1 + 1))):
        cv.line([a, b], G[3])
        cv.line([(a[0], a[1] + 2), (b[0], b[1] + 2)], G[3])
    cv.line([(mx0 - 1, my0), (mx0 - 1, my1)], G[3])
    cv.line([(mx1 + 1, my0), (mx1 + 1, my1)], G[3])
    return cv


# ── Hailstorm ───────────────────────────────────────────────────────────────
# hailstorm/logic.ts: the hiker stands at HERO (160, 116); Hailstorm.tsx draws
# them half size, feet at 116 + 8.5. balance.ts `hailstorm.radius`: big 12,
# medium 7, small 4.
HERO_X, HERO_FEET = 160, 124
HAIL_R = {'big': 12, 'medium': 7, 'small': 4}


def hail_background():
    """The storm: clouds, snowy pines, the snowfield with its drifts, and the hiker's shadow."""
    cv = Canvas()
    cv.rect(0, 0, 320, 240, G[8])
    cv.rect(0, 18, 320, 10, G[5])
    for (x, y, r) in ((10, 26, 20), (48, 28, 16), (92, 27, 22), (146, 29, 18), (196, 27, 22), (246, 28, 18), (296, 27, 22)):
        cv.ellipse(x - r, y - r // 2, x + r, y + r // 2, fill=G[5])
        cv.ellipse(x - r + 3, y - r // 2 - 2, x + r - 3, y + r // 2 - 4, fill=G[6])
    cv.dither(0, 38, 320, 4, G[6])
    for x in range(-4, 330, 12):
        games.pine(cv, x, 70, 22 + (x * 7) % 9, G[5], snow=True)
    cv.rect(0, 70, 320, 170, G[9])
    for y in range(74, 240, 9):
        for x in range((y * 11) % 17, 320, 29):
            cv.rect(x, y, 6, 1, G[8])
    for (x, y, w) in ((20, 168, 60), (220, 176, 80), (120, 186, 50)):
        cv.ellipse(x, y, x + w, y + 14, fill=G[8])
    cv.ellipse(HERO_X - 8, HERO_FEET - 1, HERO_X + 7, HERO_FEET + 2, fill=G[8])
    return cv


def hailstone(size):
    """One hailstone, its middle at pixel (r, r): the mock-up's `hail` shapes at the logic's radius
    (`games.hail` takes the mock-up's 10, 6 and 4 by name)."""
    r = HAIL_R[size]
    cv = Canvas(2 * r + 1, 2 * r)
    x = y = r
    cv.ellipse(x - r, y - r, x + r, y + r - 1, fill=G[8], outline=G[3])
    cv.poly([(x - r + 3, y - 2), (x - 1, y - r + 2), (x + r - 4, y - 3), (x, y + 1)], fill=G[9])
    cv.poly([(x, y + 2), (x + r - 2, y - 1), (x + r - 3, y + r - 4), (x + 1, y + r - 3)], fill=G[7])
    return cv


# Each layer: (folder under public/assets/minigames/, file name, how to draw it).
LAYERS = [
    ('floor-is-lava', 'shaft.png', lava_shaft),
    ('floor-is-lava', 'rim.png', lava_rim),
    ('floor-is-lava', 'heat.png', lava_heat),
    ('rope-swing', 'background.png', rope_background),
    ('rope-swing', 'far-cliff.png', rope_far_cliff),
    ('corral', 'background.png', corral_background),
    ('corral', 'fence.png', corral_fence),
    ('hailstorm', 'background.png', hail_background),
    ('hailstorm', 'hail-big.png', lambda: hailstone('big')),
    ('hailstorm', 'hail-medium.png', lambda: hailstone('medium')),
    ('hailstorm', 'hail-small.png', lambda: hailstone('small')),
]


def render_layers():
    for folder, name, draw in LAYERS:
        path = os.path.join(OUT, folder, name)
        draw().save(path)
        print(os.path.relpath(path, ROOT))


if __name__ == '__main__':
    render_layers()
