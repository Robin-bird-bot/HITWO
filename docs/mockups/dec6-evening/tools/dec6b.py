"""Dec 6 evening mock-ups: Leaf Search, Leaf Raker, Pile Jump, Cliff Dive, Beach Glass,
Cocoa Counter (walk anywhere), Floor Is Lava (rocks and bats) and Rope Swing (the power bar).

320 x 240 TrailMate scenes in the GPS greens; hikers' things in their colors.
Run: python3 dec6b.py OUT_DIR
"""
import math
import random
import sys

import os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from px import Canvas, G, RED, RED_D, HIKER
from hd import hiker
from games import pine, floor_is_lava, rock_ledge, M_ORANGE, M_YELLOW
from cc import counter, critter, MUG

FINN, ELLIE, MOM, WYATT = HIKER['finn'], HIKER['ellie'], HIKER['mom'], HIKER['wyatt']

# ── shapes ──────────────────────────────────────────────────────────────────
MAPLE = ['....a....', '.a.aba.a.', '.abbbbba.', 'aabbbbbaa', '.abbbbba.', 'aabbbbbaa', '..abbba..', '...aca...', '....c....']
OAK = ['..aa.aa..', '.abbabba.', 'abbbbbbba', '.abbbbba.', 'abbbbbbba', '.abbbbba.', '..abbba..', '...aca...', '....c....']
LONG = ['...aa...', '..abba..', '.abbbba.', '.abbbba.', 'abbbbbba', '.abbbba.', '.abbbba.', '..abba..', '...ac...', '....c...']
MITTEN = ['.aaa....', 'abbba.aa', 'abbbbaba', 'abbbbbba', 'abbbbbba', '.abbbba.', '.accccа.', '.aaaaaa.']
MITTEN = [r.replace('а', 'a') for r in MITTEN]
BIRD = ['a.....a', 'aa...aa', '.abbba.', '..aba..']
BAT = ['a.........a', 'aa..a.a..aa', 'aba.aaa.aba', 'abbaabaabba', '.abbbbbbba.', '..ab.a.ba..', '...a...a...']
GULL = ['aa.....aa', '.aa...aa.', '..aabaa..', '....a....']


def leaf(cv, x, y, kind, shade, flip=False):
    shape = {'maple': MAPLE, 'oak': OAK, 'long': LONG}[kind]
    cv.sprite(shape, {'a': G[max(0, shade - 3)], 'b': G[shade], 'c': G[max(0, shade - 4)]}, x, y, flip=flip, scale=2)


def hand(cv, x, y):
    """The pointer: a little grabbing hand."""
    cv.sprite(['..aa.aa..', '.abbabba.', '.abbbbba.', 'abbbbbbba', 'abbbbbbba', '.abbbbba.', '..abbba..', '..aaaaa..'],
              {'a': G[0], 'b': G[9]}, x, y)


def found_strip(cv, items):
    """Who found theirs: a mitten pip per hiker, top right under the tier box."""
    x = 300 - len(items) * 12
    cv.rrect(x - 4, 24, len(items) * 12 + 6, 14, G[9], G[2], 3)
    for k, (col, got) in enumerate(items):
        cv.sprite(MITTEN, {'a': G[1], 'b': col if got else G[7], 'c': G[9] if got else G[8]}, x + k * 12, 27)


# ── Leaf Search / Beach Glass ───────────────────────────────────────────────
def leaf_search():
    cv = Canvas()
    cv.rect(0, 0, 320, 240, G[3])
    rnd = random.Random(11)
    for _ in range(500):  # soil and twigs under the leaves
        cv.px(rnd.randrange(320), rnd.randrange(22, 206), G[2] if rnd.random() < 0.7 else G[4])
    for _ in range(18):
        x, y = rnd.randrange(10, 300), rnd.randrange(30, 196)
        cv.line([(x, y), (x + rnd.randrange(8, 20), y + rnd.randrange(-6, 6))], G[1])
    # the hidden mittens: Finn's half under leaves, Mom's showing a corner, Ellie's still covered
    cv.sprite(MITTEN, {'a': G[0], 'b': FINN, 'c': G[9]}, 202, 128, scale=2)
    cv.sprite(MITTEN, {'a': G[0], 'b': MOM, 'c': G[9]}, 64, 70, scale=2)
    # leaves, back to front: each later one covers the earlier ones
    kinds = ['maple', 'oak', 'long']
    spots = []
    for _ in range(150):
        spots.append((rnd.randrange(-6, 304), rnd.randrange(16, 196), rnd.choice(kinds), rnd.choice((4, 5, 6, 7, 8)), rnd.random() < 0.5))
    for (x, y, k, s, f) in spots:
        if 190 < x < 222 and 116 < y < 150:  # leave Finn's mitten half uncovered
            continue
        if 56 < x < 78 and 62 < y < 84:      # and a corner of Mom's
            continue
        leaf(cv, x, y, k, s, f)
    # a leaf being dragged off Finn's mitten, with the hand
    leaf(cv, 222, 112, 'maple', 9)
    for k in range(4):
        cv.px(214 - k * 5, 124 + k * 2, G[9])
    hand(cv, 230, 120)
    found_strip(cv, [(FINN, False), (ELLIE, False), (MOM, False), (WYATT, True)])
    return cv


def beach_glass():
    cv = Canvas()
    cv.rect(0, 0, 320, 240, G[6])  # wet sand
    rnd = random.Random(5)
    for _ in range(700):
        cv.px(rnd.randrange(320), rnd.randrange(22, 206), G[7] if rnd.random() < 0.6 else G[5])
    # a wash of foam along the top
    for x in range(0, 320):
        y = 24 + int(3 * math.sin(x / 13.0))
        cv.rect(x, 20, 1, y - 20, G[8])
        cv.px(x, y, G[9])
    # the glass: Ellie's showing between stones, Finn's under them
    cv.poly([(150, 120), (162, 116), (168, 126), (158, 132), (148, 128)], fill=ELLIE, outline=G[1])
    cv.px(154, 121, '#CFE3F6')
    cv.px(155, 121, '#CFE3F6')
    cv.poly([(250, 70), (262, 68), (264, 78), (252, 80)], fill=FINN, outline=G[1])
    # stones, back to front
    for _ in range(120):
        x, y = rnd.randrange(-10, 312), rnd.randrange(26, 196)
        if 140 < x < 172 and 108 < y < 138:
            continue
        w, h = rnd.randrange(14, 30), rnd.randrange(9, 18)
        shade = rnd.choice((2, 3, 4, 5))
        cv.ellipse(x, y, x + w, y + h, fill=G[shade], outline=G[max(0, shade - 2)])
        cv.ellipse(x + 3, y + 2, x + w // 2, y + h // 2, fill=G[min(9, shade + 1)])
        if rnd.random() < 0.3:
            cv.line([(x + 4, y + h - 3), (x + w - 5, y + 4)], G[max(0, shade - 1)])
    # a stone being dragged away, and the hand
    cv.ellipse(176, 92, 204, 110, fill=G[5], outline=G[3])
    cv.ellipse(179, 94, 190, 100, fill=G[6])
    hand(cv, 196, 98)
    for k in range(4):
        cv.px(170 - k * 5, 112 + k * 3, G[9])
    found_strip(cv, [(FINN, False), (ELLIE, False), (MOM, True), (WYATT, True)])
    return cv


# ── Leaf Raker ──────────────────────────────────────────────────────────────
def leaf_raker():
    cv = Canvas()
    cv.rect(0, 0, 320, 240, G[5])  # the lawn
    rnd = random.Random(3)
    for _ in range(900):
        cv.px(rnd.randrange(320), rnd.randrange(22, 206), G[6] if rnd.random() < 0.5 else G[4])
    # the tarp to rake onto (the drop zone), top right
    cv.rrect(238, 30, 70, 50, G[8], G[2], 3)
    for x in range(242, 304, 6):
        cv.rect(x, 34, 1, 42, G[7])
    cv.rrect(242, 26, 62, 10, G[2], G[0], 2)
    # its pile so far
    for k in range(26):
        leaf(cv, 248 + (k * 13) % 44, 40 + (k * 7) % 26, ('maple', 'oak', 'long')[k % 3], (4, 6, 7, 8)[k % 4])
    # leaves scattered on the lawn
    for _ in range(40):
        x, y = rnd.randrange(8, 228), rnd.randrange(30, 196)
        if 120 < x < 190 and 100 < y < 160:
            continue
        leaf(cv, x, y, rnd.choice(('maple', 'oak', 'long')), rnd.choice((6, 7, 8, 9)), rnd.random() < 0.5)
    # a bunch of leaves in front of the rake
    for k in range(9):
        leaf(cv, 166 + (k % 3) * 8, 102 + (k // 3) * 7, ('maple', 'oak', 'long')[k % 3], (7, 8, 9)[k % 3])
    # the hiker (WASD) and the rake pointing at the mouse
    hiker(cv, 120, 120, FINN, arm_up=False)
    cv.line([(134, 134), (168, 118)], G[1], 2)  # the handle
    cv.line([(165, 109), (172, 127)], G[1], 2)  # the head
    for k in range(5):
        cv.line([(166 + k * 1.6, 110 + k * 3.6), (170 + k * 1.6, 108 + k * 3.6)], G[1])
    # the pointer
    cv.sprite(['...a...', '...a...', '.......', 'aa.a.aa', '.......', '...a...', '...a...'], {'a': G[9]}, 196, 104)
    # a gust of wind at higher tiers: arrows
    for (x, y) in ((30, 60), (40, 150)):
        cv.line([(x, y), (x + 22, y)], G[8])
        cv.line([(x + 18, y - 3), (x + 22, y), (x + 18, y + 3)], G[8])
    return cv


# ── Pile Jump / Cliff Dive ──────────────────────────────────────────────────
def falling(cv, x, y, color):
    """A hiker falling, arms and legs out."""
    hiker(cv, x, y, color, arm_up=True)
    cv.rect(x - 4, y + 4, 3, 8, color)  # the other arm up too
    cv.rect(x - 4, y + 2, 3, 3, '#E8C9A0')
    for k in range(3):  # wind lines above them
        cv.rect(x + 2 + k * 5, y - 12 - (k % 2) * 4, 1, 6, G[9])


def pile_jump():
    cv = Canvas()
    for y in range(240):  # the sky, lighter near the ground
        cv.rect(0, y, 320, 1, G[7] if y < 120 else G[8])
    # far trees, the cliff on the left, tall trunks
    cv.rect(0, 0, 44, 240, G[3])
    for y in range(0, 240, 9):
        cv.rect(0, y, 44, 1, G[2])
        cv.rect(30 + (y % 3), y + 3, 8, 3, G[4])
    for (tx, w) in ((96, 10), (270, 12)):
        cv.rect(tx, 0, w, 240, G[2])
        for y in range(0, 240, 7):
            cv.rect(tx + 2, y, 2, 3, G[1])
    # branches sticking out, with autumn leaves
    for (x0, x1, y, side) in ((106, 176, 66, 1), (200, 270, 120, -1), (106, 150, 168, 1)):
        cv.rect(min(x0, x1), y, abs(x1 - x0), 4, G[2])
        cv.rect(min(x0, x1), y, abs(x1 - x0), 1, G[3])
        for k in range(6):
            lx = (x1 if side > 0 else x0) - 10 - k * 9 if side > 0 else x0 + 4 + k * 9
            leaf(cv, lx, y - 8 + (k % 2) * 8, ('maple', 'oak')[k % 2], (6, 7, 8)[k % 3])
    # birds flying across
    cv.sprite(BIRD, {'a': G[1], 'b': G[3]}, 220, 52, scale=2)
    cv.sprite(BIRD, {'a': G[1], 'b': G[3]}, 64, 140, scale=2, flip=True)
    # the hiker falling, steering left
    falling(cv, 186, 84, FINN)
    cv.sprite(['..a', '.aa', 'aaa', '.aa', '..a'], {'a': G[9]}, 168, 96)  # ← steer
    # the leaf pile far below: the target, with a marker
    cv.rect(44, 196, 226, 14, G[4])
    cv.ellipse(150, 178, 236, 204, fill=G[5], outline=G[3])
    for k in range(20):
        leaf(cv, 152 + (k * 17) % 76, 174 + (k * 5) % 14, ('maple', 'oak', 'long')[k % 3], (6, 7, 8, 9)[k % 4])
    cv.sprite(['aaaaaaa', '.aaaaa.', '..aaa..', '...a...'], {'a': G[9]}, 189, 160)
    # depth: a little gauge on the right edge
    cv.rrect(306, 40, 8, 150, G[9], G[2], 2)
    cv.rect(308, 42, 4, 64, G[3])
    return cv


def cliff_dive():
    cv = Canvas()
    for y in range(240):
        cv.rect(0, y, 320, 1, G[8] if y < 150 else G[7])
    # the sea cliff, left and right, with outcrops to miss
    cv.poly([(0, 0), (60, 0), (52, 40), (68, 80), (56, 130), (74, 180), (60, 240), (0, 240)], fill=G[3], outline=G[1])
    cv.poly([(320, 0), (262, 0), (270, 60), (254, 110), (272, 160), (258, 240), (320, 240)], fill=G[3], outline=G[1])
    for y in range(6, 240, 11):
        cv.rect(10, y, 40, 1, G[2])
        cv.rect(276, y + 4, 40, 1, G[2])
    for (x, y, w, right) in ((68, 76, 60, False), (186, 140, 70, True)):
        if right:
            cv.poly([(x + w, y), (x, y + 4), (x + 4, y + 10), (x + w, y + 12)], fill=G[2], outline=G[1])
        else:
            cv.poly([(x, y), (x + w, y + 4), (x + w - 4, y + 10), (x, y + 12)], fill=G[2], outline=G[1])
        cv.rect(x + (w - 18 if not right else 6), y - 3, 10, 3, G[5])  # grass tuft
    # gulls
    cv.sprite(GULL, {'a': G[1], 'b': G[9]}, 150, 48, scale=2)
    cv.sprite(GULL, {'a': G[1], 'b': G[9]}, 100, 120, scale=2)
    # the hiker diving
    falling(cv, 150, 92, ELLIE)
    cv.sprite(['a..', 'aa.', 'aaa', 'aa.', 'a..'], {'a': G[9]}, 168, 104)  # → steer
    # the sea below: rocks, and the deep pool to land in
    cv.rect(0, 180, 320, 30, G[5])
    for x in range(0, 320, 6):
        cv.rect(x, 180 + (x // 6) % 2, 4, 1, G[9])
    for (x, w) in ((60, 40), (220, 36)):
        cv.ellipse(x, 176, x + w, 194, fill=G[2], outline=G[1])
    cv.ellipse(128, 184, 196, 196, fill=G[3], outline=G[9])
    cv.sprite(['aaaaaaa', '.aaaaa.', '..aaa..', '...a...'], {'a': G[9]}, 159, 168)
    cv.rrect(306, 40, 8, 150, G[9], G[2], 2)
    cv.rect(308, 42, 4, 96, G[3])
    return cv


# ── Cocoa Counter: walk anywhere ────────────────────────────────────────────
SYM = {
    'square': ['aaaaaaa', 'abbbbba', 'abbbbba', 'abbbbba', 'abbbbba', 'abbbbba', 'aaaaaaa'],
    'circle': ['..aaa..', '.abbba.', 'abbbbba', 'abbbbba', 'abbbbba', '.abbba.', '..aaa..'],
    'triangle': ['...a...', '..aba..', '..aba..', '.abbba.', '.abbba.', 'abbbbba', 'aaaaaaa'],
    'snow': ['a..a..a', '.a.a.a.', '..aaa..', 'aaaaaaa', '..aaa..', '.a.a.a.', 'a..a..a'],
}


def sym(cv, kind, x, y, dark=True):
    cv.sprite(SYM[kind], {'a': G[1] if dark else G[9], 'b': G[6] if dark else G[4]}, x, y)


def brewer(cv, x, y, kind, cups, cap=5, brewing=None):
    """A brewer: its kind's plaque, cups left as pips, or a brewing ring when empty."""
    cv.rrect(x, y, 30, 30, G[2], G[0], 3)
    cv.rrect(x + 4, y + 3, 22, 14, G[1], G[0], 2)
    cv.rrect(x + 9, y + 5, 11, 10, G[8], G[0], 2)
    sym(cv, kind, x + 11, y + 6)
    cv.rect(x + 13, y + 20, 4, 6, G[3])  # the spout
    for k in range(cap):
        cv.rect(x + 3 + k * 5, y + 26, 4, 2, G[8] if k < cups else G[3])
    if brewing is not None:
        cx, cy, r = x + 15, y - 9, 7
        cv.ellipse(cx - r, cy - r, cx + r, cy + r, fill=G[9], outline=G[2])
        for k in range(40):
            a = -math.pi / 2 + 2 * math.pi * k / 40
            if k / 40 <= brewing:
                cv.px(round(cx + (r - 2) * math.cos(a)), round(cy + (r - 2) * math.sin(a)), G[2])
        for j in range(3):
            cv.px(x + 8 + j * 6, y - 1 - (j % 2), G[9])


def cocoa_counter():
    cv = Canvas()
    # the room: plank floor, back wall
    cv.rect(0, 0, 320, 240, G[6])
    for y in range(26, 206, 8):
        cv.rect(0, y, 320, 1, G[5])
        for x in range((y // 8 % 2) * 20, 320, 40):
            cv.rect(x, y, 1, 8, G[5])
    cv.rect(0, 20, 320, 10, G[3])
    # the counters on the left, patrons at their door ends
    for k, cy in enumerate((46, 86, 126, 166)):
        counter(cv, cy, 6, 186)
    critter(cv, 'bunny', 24, 46, cold=True)
    critter(cv, 'fox', 60, 86, cold=True)
    critter(cv, 'skier', 30, 166, cold=True)
    # wish bubbles with the new symbols
    for (bx, by, kinds) in ((22, 22, ['square']), (58, 62, ['circle', 'snow']), (30, 142, ['triangle'])):
        w = 4 + len(kinds) * 9 + (len(kinds) - 1) * 4
        cv.rrect(bx, by, w, 12, G[9], G[2], 3)
        for j, kd in enumerate(kinds):
            sym(cv, kd, bx + 3 + j * 13, by + 3)
    # a mug sliding down counter 2
    cv.sprite(MUG, {'a': G[1], 'b': G[8], 'c': G[3]}, 120, 80)
    for k in range(3):
        cv.rect(130 + k * 5, 84, 3, 1, G[9])
    # the kitchen on the right: a rail, and the brewers top right and bottom right
    cv.rect(196, 26, 2, 180, G[3])
    cv.rect(198, 26, 122, 180, G[7])
    for y in range(30, 206, 10):
        for x in range(202 + (y // 10 % 2) * 10, 320, 20):
            cv.rect(x, y, 8, 8, G[8])
    brewer(cv, 228, 34, 'square', 3)
    brewer(cv, 274, 34, 'circle', 5)
    brewer(cv, 228, 168, 'triangle', 0, brewing=0.6)
    brewer(cv, 274, 168, 'snow', 2)
    # the hiker at counter 2's end, with the E prompt and the tray they carry
    hiker(cv, 200, 90, MOM, arm_up=False)
    cv.rrect(214, 80, 11, 11, G[9], G[1], 2)
    cv.sprite(['aaa', 'a..', 'aa.', 'a..', 'aaa'], {'a': G[1]}, 218, 83)  # E
    for j, kd in enumerate(('square', 'snow', 'circle')):
        cv.sprite(MUG, {'a': G[1], 'b': G[8], 'c': G[3]}, 194 + j * 8, 122)
        sym(cv, kd, 194 + j * 8, 130)
    return cv


# ── Floor Is Lava: rocks and bats ───────────────────────────────────────────
def floor_is_lava_rocks():
    cv = floor_is_lava()
    # a bat on its beat, with its health
    cv.sprite(BAT, {'a': G[0], 'b': G[2]}, 120, 46, scale=2)
    for k in range(2):
        cv.rect(128 + k * 5, 40, 4, 3, RED if k == 0 else G[3])
    cv.line([(104, 54), (114, 54)], G[8])
    cv.line([(150, 54), (160, 54)], G[8])
    # an ember wisp rising from the lava
    cv.ellipse(240, 130, 250, 140, fill=M_ORANGE, outline=G[0])
    cv.px(243, 134, G[0])
    cv.px(247, 134, G[0])
    for k in range(3):
        cv.px(244 + (k % 2), 142 + k * 3, M_YELLOW)
    # the thrown rock's arc toward the pointer, and the rock
    for k in range(9):
        t = k / 8
        x = 172 + (126 - 172) * t
        y = 80 - 40 * t + 30 * t * t
        if k % 2 == 0:
            cv.px(round(x), round(y), G[9])
    cv.ellipse(138, 58, 144, 63, fill=G[3], outline=G[0])
    cv.sprite(['...a...', '...a...', '.......', 'aa.a.aa', '.......', '...a...', '...a...'], {'a': G[9]}, 122, 48)
    return cv


# ── Rope Swing: a longer course and the power bar ───────────────────────────
def rope_swing_power():
    cv = Canvas()
    cv.rect(0, 0, 320, 240, G[8])
    cv.poly([(0, 120), (50, 90), (100, 116), (160, 76), (230, 112), (290, 84), (320, 100), (320, 150), (0, 150)], fill=G[7])
    for x in range(-4, 330, 11):
        pine(cv, x, 140, 18 + (x * 7) % 9, G[6])
    cv.rect(0, 150, 320, 50, G[5])
    cv.rect(0, 176, 320, 24, G[6])
    for y in range(178, 200, 4):
        for x in range((y * 7) % 13, 320, 16):
            cv.rect(x, y, 6, 1, G[7] if y % 8 else G[9])
    # the branch overhead
    cv.rect(0, 22, 320, 6, G[2])
    cv.rect(0, 22, 320, 1, G[3])
    # ropes, farther apart: the one Finn is on, and the next far ahead
    for k in range(41):
        t = k / 40
        cv.px(round(60 + 30 * t), round(28 + 60 * t), G[2] if k % 2 else G[4])
        cv.px(round(61 + 30 * t), round(28 + 60 * t), G[3])
    hiker(cv, 80, 86, FINN, arm_up=True)
    for k in range(48):
        t = k / 47
        cv.px(round(250 - 6 * t), round(28 + 70 * t), G[2] if k % 2 else G[4])
        cv.px(round(251 - 6 * t), round(28 + 70 * t), G[3])
    cv.ellipse(241, 97, 247, 102, fill=G[2], outline=G[1])
    # the power bar beside the hiker: it climbs and falls while Space is held
    cv.rrect(102, 70, 9, 46, G[9], G[1], 2)
    for k in range(40):
        fill = k < 30
        cv.rect(104, 113 - k, 5, 1, (G[2] if k > 34 else G[3]) if fill else G[8])
    cv.sprite(['a....', 'aa...', 'aaa..', 'aa...', 'a....'], {'a': G[1]}, 112, 80)  # the moving marker
    for k in range(4):
        cv.px(113 + k, 74 + k * 0, G[9])
    # the jump it would make: a dotted arc toward the next rope
    for k in range(14):
        t = k / 13
        x = 92 + (238 - 92) * t
        y = 96 - 46 * math.sin(math.pi * t * 0.85)
        if k % 2 == 0:
            cv.px(round(x), round(y), G[1])
    # the course: a mini map across the top under the HUD
    cv.rrect(110, 30, 100, 8, G[9], G[2], 2)
    for k in range(7):
        cv.rect(116 + k * 13, 33, 2, 2, G[3])
    cv.rect(128, 32, 3, 4, FINN)
    return cv


def main(out):
    for name, fn in (('leaf-search', leaf_search), ('leaf-raker', leaf_raker), ('pile-jump', pile_jump),
                     ('cliff-dive', cliff_dive), ('beach-glass', beach_glass), ('cocoa-counter', cocoa_counter),
                     ('floor-is-lava', floor_is_lava_rocks), ('rope-swing', rope_swing_power)):
        fn().save(f'{out}/{name}.png')
        print(name)


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else '.')
