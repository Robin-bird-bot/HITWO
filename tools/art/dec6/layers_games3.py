"""Renders Trail Gauntlet's, Incoming Bike!'s and Coastal Cliff's pixel art (50-gallery-mode-fixes-and-new-looks.md, section 10).

    python3 tools/art/dec6/layers_games3.py   # just these
    python3 tools/art/dec6/layers.py          # every layer, these included

Standard library only, like `layers.py` (which it leaves alone). Each layer is
drawn on a fresh 320 x 240 canvas with the mock-ups' own helpers and numbers
(`games.py`'s `trail_gauntlet` and `pine`, `cliffbike.py`'s `incoming_bike`
and `coastal_cliff`),
then cropped where it's a sprite, so the game matches the mock-ups pixel for
pixel. Only the static parts are here: what moves is drawn by the game (the
hikers, the pines coming nearer, the bikers, the rings, the hearts). Text is
never drawn here: the game keeps text in SVG.

Trail Gauntlet's other seven little games weren't mocked up; their pieces
(the compass, the bush, the rope, the branch) are new, drawn in the same style.
Coastal Cliff keeps Wyatt's one cliff top (section 8): the mock-up's coast is
drawn around it, its near cliff stretched to the world's width and its far
cliff left out.
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
ROOT = os.path.normpath(os.path.join(HERE, '..', '..', '..'))
OUT = os.path.join(ROOT, 'public', 'assets', 'minigames')

from px import Canvas, G  # noqa: E402
from games import pine  # noqa: E402

# Coastal Cliff's world (BALANCE.minigames.coastalCliff): its width and the cliff's edge.
CLIFF_WORLD = 916
CLIFF_EDGE = 860


# ── Trail Gauntlet ──────────────────────────────────────────────────────────
def gauntlet_forest():
    """The forest and the trail: `trail_gauntlet()` without the banner, the log, the hiker or the games' row."""
    cv = Canvas()
    cv.rect(0, 0, 320, 240, G[8])
    for x in range(-6, 330, 13):
        pine(cv, x, 104, 30 + (x * 5) % 13, G[7])
    for x in range(0, 330, 17):
        pine(cv, x, 128, 34 + (x * 3) % 11, G[6])
    cv.rect(0, 128, 320, 72, G[6])
    # the trail
    cv.rect(0, 150, 320, 18, G[8])
    cv.rect(0, 150, 320, 1, G[7])
    cv.rect(0, 167, 320, 1, G[7])
    for x in range(4, 320, 23):
        cv.rect(x, 157 + (x % 5), 3, 1, G[7])
    for x in range(0, 320, 6):
        cv.rect(x, 147 + (x % 3), 1, 3, G[5])
    return cv


# The banner's box in the scene (the game places the PNG here).
BANNER = (96, 26, 129, 36)


def gauntlet_banner():
    """The ribbon banner for the big word, and the frame of its timer under it."""
    cv = Canvas()
    cv.rrect(104, 26, 112, 26, G[1], G[0], 4)
    cv.rrect(106, 28, 108, 22, None, G[3], 3)
    cv.poly([(96, 32), (104, 32), (104, 48), (96, 48), (100, 40)], fill=G[2])
    cv.poly([(224, 32), (216, 32), (216, 48), (224, 48), (220, 40)], fill=G[2])
    cv.rrect(110, 56, 100, 6, G[9], G[1], 2)
    return cv.crop(*BANNER)


# The log's box in the mock-up (end, body and the speed lines behind it).
LOG = (184, 144, 63, 15)


def gauntlet_log(frame=0):
    """The rolling log; frames 1-3 turn its bark round (frame 0 is the mock-up's)."""
    cv = Canvas()
    cv.rrect(190, 144, 40, 14, G[3], G[1], 4)
    for x in range(194, 226, 5):
        for (y, w, dx) in ((147 + (x % 3), 3, 0), (152 + (x % 2), 2, 2)):
            # rolling: the bark goes round, inside the log's outline (rows 146 to 155)
            cv.rect(x + dx, 146 + (y - 146 + 3 * frame) % 10, w, 1, G[2])
    cv.ellipse(184, 144, 196, 158, fill=G[6], outline=G[1])
    cv.ellipse(187, 147, 193, 155, outline=G[4])
    for k in range(3):
        cv.rect(234 + k * 5, 148 + k * 3, 3, 1, G[9])
    return cv.crop(*LOG)


def gauntlet_panel(kind):
    """One of the games' row: done, now (the one being played) or next."""
    fill = {'done': G[3], 'now': G[1], 'next': G[8]}[kind]
    cv = Canvas(20, 14)
    cv.rrect(0, 0, 20, 14, fill, G[1], 3)
    return cv


def gauntlet_compass():
    """STOP: the compass face, without its needle (71 x 71, centered on pixel 35, 35)."""
    cv = Canvas(71, 71)
    cv.ellipse(0, 0, 70, 70, fill=G[2], outline=G[1])
    cv.ellipse(3, 3, 67, 67, fill=G[9], outline=G[1])
    cv.ellipse(9, 9, 61, 61, outline=G[7])
    c = 35
    # east, south and west ticks (north is the pointer)
    for (dx, dy) in ((1, 0), (0, 1), (-1, 0)):
        for k in range(26, 31):
            cv.rect(c + dx * k - (dy != 0), c + dy * k - (dx != 0), 1 + (dy != 0), 1 + (dx != 0), G[3])
    for (dx, dy) in ((1, 1), (1, -1), (-1, 1), (-1, -1)):
        for k in range(20, 22):
            cv.px(c + dx * k, c + dy * k, G[5])
    # north: a dark pointer at the top, the N under it (the N is SVG text)
    cv.poly([(35, 6), (31, 12), (39, 12)], fill=G[1])
    return cv


def gauntlet_bush():
    """PICK: a berry bush (30 x 22); the berries are the game's."""
    cv = Canvas(30, 22)
    blobs = ((0, 7, 14, 21), (7, 0, 23, 17), (15, 7, 29, 21))
    for (x0, y0, x1, y1) in blobs:
        cv.ellipse(x0, y0, x1, y1, fill=G[3], outline=G[2])
    for (x0, y0, x1, y1) in blobs:  # one bush: no outlines inside it
        cv.ellipse(x0 + 1, y0 + 1, x1 - 1, y1 - 1, fill=G[3])
    cv.ellipse(10, 3, 20, 10, fill=G[4])
    for (x, y) in ((3, 12), (10, 4), (17, 6), (23, 13), (13, 15)):
        cv.sprite(['.a.', 'aba', '.a.'], {'a': G[5], 'b': G[6]}, x, y)
    return cv


def gauntlet_rope():
    """MASH: a branch across the top and a braided rope down to the trail (60 x 100)."""
    cv = Canvas(60, 100)
    # the branch: the top of the climb
    cv.rect(0, 1, 60, 5, G[2])
    cv.rect(0, 1, 60, 1, G[3])
    for x in range(2, 60, 11):
        cv.rect(x, 3, 4, 1, G[1])
    for (x, r) in ((4, 6), (54, 6)):
        cv.ellipse(x - r, 0, x + r, 6, fill=G[3], outline=G[2])
        cv.sprite(['.a.', 'aba', '.a.'], {'a': G[5], 'b': G[6]}, x - 1, 1)
    # the rope, knotted on the branch, braided down to the trail
    cv.ellipse(27, 4, 33, 9, fill=G[2], outline=G[1])
    for y in range(9, 96):
        cv.px(30, y, G[2] if y % 2 else G[4])
        cv.px(31, y, G[3])
    cv.ellipse(27, 94, 34, 99, fill=G[2], outline=G[1])
    return cv


def gauntlet_branch():
    """DUCK: a leafy branch coming at head height, with speed lines behind (52 x 12)."""
    cv = Canvas(52, 12)
    cv.rect(0, 5, 40, 3, G[2])
    cv.rect(0, 5, 40, 1, G[3])
    cv.rect(1, 8, 38, 1, G[1])
    cv.px(0, 6, G[1])
    for (x, up) in ((8, True), (20, False), (30, True)):
        if up:
            cv.line([(x, 5), (x + 3, 2)], G[2])
        else:
            cv.line([(x, 8), (x + 3, 10)], G[2])
    for (x, y, r) in ((4, 4, 5), (14, 3, 5), (25, 5, 6), (35, 3, 5)):
        cv.ellipse(x - r, y - 3, x + r, y + 3, fill=G[3], outline=G[2])
        cv.sprite(['.a.', 'aba', '.a.'], {'a': G[5], 'b': G[6]}, x - 1, y - 1)
    for k in range(3):
        cv.rect(43 + k * 3, 3 + k * 3, 3, 1, G[9])
    return cv


# ── Incoming Bike! ──────────────────────────────────────────────────────────
def bike_trail():
    """The far hills, the woods' ground and the trail toward the far point: `incoming_bike()` without the pines (they come nearer in the game), the bikers, the hiker or the hearts."""
    cv = Canvas()
    cv.rect(0, 0, 320, 240, G[8])
    cv.poly([(0, 62), (60, 44), (120, 58), (180, 40), (250, 56), (320, 46), (320, 70), (0, 70)], fill=G[7])
    cv.rect(0, 64, 320, 136, G[6])
    vx, vy = 160, 62
    cv.poly([(vx - 4, vy), (vx + 4, vy), (226, 200), (94, 200)], fill=G[8])
    for y in range(66, 200, 6):
        t = (y - vy) / (200 - vy)
        half = 4 + t * 62
        for x in range(int(vx - half) + 2, int(vx + half) - 2, max(3, int(14 * t))):
            if (x + y) % 3 == 0:
                cv.px(x, y, G[7])
    for side in (-1, 1):
        cv.line([(vx + side * 4, vy), (160 + side * 66, 200)], G[5])
    return cv


# ── Coastal Cliff ───────────────────────────────────────────────────────────
# The coast pans slower than the cliff (the game's `COAST_PARALLAX`, 0.5), so
# it's this wide: the screen and half the camera's travel, and a little more.
COAST_WIDTH = 640
COAST_CLOUDS = ((30, 34, 40), (150, 28, 54), (250, 40, 36), (352, 30, 46), (470, 38, 40), (580, 26, 50))
COAST_STACKS = ((60, 18, 30), (84, 10, 18), (210, 26, 40), (240, 10, 16),
                (372, 22, 34), (396, 12, 20), (520, 18, 26), (590, 28, 44), (622, 12, 18))
COAST_GULLS = ((110, 50), (122, 46), (190, 60), (430, 54), (442, 50), (560, 42))


def cliff_coast():
    """The coast behind the cliff: sky, clouds, the sun, sea stacks, the sea and gulls (the mock-up's, then more of the same)."""
    w = COAST_WIDTH
    cv = Canvas(w, 200)
    cv.rect(0, 0, w, 200, G[9])
    cv.rect(0, 60, w, 50, G[8])
    for (x, y, cw) in COAST_CLOUDS:
        cv.ellipse(x, y, x + cw, y + 10, fill=G[8])
        cv.ellipse(x + 8, y - 4, x + cw - 10, y + 6, fill=G[8])
    cv.ellipse(268, 24, 290, 46, fill=G[8], outline=G[7])
    for (x, sw, h) in COAST_STACKS:
        cv.poly([(x, 112), (x + 3, 112 - h), (x + sw - 4, 112 - h - 3), (x + sw, 112)], fill=G[7])
    cv.rect(0, 110, w, 90, G[6])
    for y in range(114, 200, 6):
        for x in range((y * 13) % 19, w, 24):
            cv.rect(x, y, 7, 1, G[7])
            cv.px(x + 2, y - 1, G[8])
    for (x, y) in COAST_GULLS:
        cv.sprite(['a...a', '.a.a.', '..a..'], {'a': G[3]}, x, y)
    return cv


# The cliff layer's top in the scene (it starts at the grass blades).
CLIFF_TOP = 112
# The mock-up's cracks in the cliff face, repeated along it.
CRACKS = ((30, 150), (70, 166), (120, 144), (160, 178), (48, 186), (140, 160))


def cliff_top():
    """The cliff, the world's width: the mock-up's near cliff, layered, with its edge at the world's `edgeX`."""
    e = CLIFF_EDGE - 196  # the mock-up's edge is at 196
    cv = Canvas(CLIFF_WORLD, 240)
    cv.poly([(0, 124), (196 + e, 124), (204 + e, 132), (200 + e, 150), (206 + e, 170), (198 + e, 200), (0, 200)],
            fill=G[3])
    for y in range(132, 200, 7):
        cv.line([(0, y), (196 + e - (y % 3), y)], G[2])
    for x in range(10, 190 + e, 23):
        cv.rect(x, 140 + (x % 4) * 9, 6, 2, G[4])
    for start in range(0, CLIFF_EDGE, 200):
        for (x, y) in CRACKS:
            if start + x + 4 < CLIFF_EDGE - 8:
                cv.line([(start + x, y), (start + x + 4, y + 5), (start + x + 2, y + 9)], G[2])
    cv.dither(0, 125, 196 + e, 3, G[5])
    cv.rect(0, 120, 198 + e, 5, G[4])
    for x in range(0, 198 + e, 3):
        cv.rect(x, 117 + (x % 2), 1, 3, G[5])
    # spray at the cliff's foot
    for (x, y) in ((206, 190), (212, 186), (218, 192)):
        cv.rect(x + e, y, 3, 2, G[9])
    return cv.crop(0, CLIFF_TOP, CLIFF_WORLD, 201 - CLIFF_TOP)


# The rock's box in the mock-up: its left edge is the world's `rockX`, its base the ground.
ROCK = (150, 111, 19, 10)


def cliff_rock():
    cv = Canvas()
    cv.poly([(150, 120), (154, 113), (162, 111), (167, 116), (168, 120)], fill=G[2], outline=G[1])
    cv.px(158, 114, G[4])
    return cv.crop(*ROCK)


# The speed gauge's box in the mock-up (its segments are the game's).
GAUGE = (298, 36, 12, 70)


def cliff_gauge():
    cv = Canvas()
    cv.rrect(298, 36, 12, 70, G[9], G[1], 3)
    return cv.crop(*GAUGE)


# Each layer: (folder under public/assets/minigames/, file name, how to draw it).
LAYERS = [
    ('trail-gauntlet', 'forest.png', gauntlet_forest),
    ('trail-gauntlet', 'banner.png', gauntlet_banner),
    *[('trail-gauntlet', f'log-{f}.png', (lambda f=f: gauntlet_log(f))) for f in range(4)],
    *[('trail-gauntlet', f'panel-{k}.png', (lambda k=k: gauntlet_panel(k))) for k in ('done', 'now', 'next')],
    ('trail-gauntlet', 'compass.png', gauntlet_compass),
    ('trail-gauntlet', 'bush.png', gauntlet_bush),
    ('trail-gauntlet', 'rope.png', gauntlet_rope),
    ('trail-gauntlet', 'branch.png', gauntlet_branch),
    ('incoming-bike', 'trail.png', bike_trail),
    ('coastal-cliff', 'coast.png', cliff_coast),
    ('coastal-cliff', 'cliff.png', cliff_top),
    ('coastal-cliff', 'rock.png', cliff_rock),
    ('coastal-cliff', 'gauge.png', cliff_gauge),
]


def render_layers():
    for folder, name, draw in LAYERS:
        path = os.path.join(OUT, folder, name)
        draw().save(path)
        print(os.path.relpath(path, ROOT))


if __name__ == '__main__':
    render_layers()
