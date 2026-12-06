"""Mock-up art for Floor Is Lava, Rope Swing, Corral, Trail Gauntlet and Hailstorm (320 x 240)."""
import math
import random
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from px import Canvas, G, RED, RED_D, RED_L, HIKER, hexrgb
from hd import hiker

# Wyatt's magma colors
M_ROCK, M_RED, M_ORANGE, M_YELLOW = '#620E26', '#B22D24', '#ED7423', '#F9C344'


def magma_tile(n=32, cells=11, seed=3):
    """A tileable cracked-magma tile like Wyatt's picture: dark rocks, red rims, orange cracks, yellow hot spots."""
    rnd = random.Random(seed)
    pts = [(rnd.uniform(0, n), rnd.uniform(0, n)) for _ in range(cells)]
    tile = [[None] * n for _ in range(n)]
    for y in range(n):
        for x in range(n):
            ds = []
            for (px_, py_) in pts:
                for ox in (-n, 0, n):
                    for oy in (-n, 0, n):
                        ds.append(math.hypot(x + 0.5 - (px_ + ox), y + 0.5 - (py_ + oy)))
            ds.sort()
            gap = ds[1] - ds[0]
            three = ds[2] - ds[0]
            if gap < 1.1:
                tile[y][x] = M_YELLOW if three < 2.2 else M_ORANGE
            elif gap < 2.3:
                tile[y][x] = M_RED
            else:
                tile[y][x] = M_ROCK
    return tile


MAGMA = magma_tile()


def magma(cv, x, y, w, h, shift=0):
    n = len(MAGMA)
    for j in range(h):
        for i in range(w):
            cv.px(x + i, y + j, MAGMA[(j + shift) % n][(i + shift // 2) % n])


def rock_ledge(cv, x, y, w, h=7):
    cv.rect(x + 1, y, w - 2, 1, G[6])
    cv.rect(x, y + 1, w, h - 2, G[3])
    cv.rect(x, y + 1, w, 1, G[5])
    cv.rect(x + 2, y + h - 1, w - 4, 1, G[2])
    for k in range(x + 4, x + w - 3, 9):
        cv.px(k, y + 3, G[2])
        cv.px(k + 1, y + 4, G[2])
    # a jagged underside
    for k in range(x + 2, x + w - 2, 4):
        cv.rect(k, y + h, 2, 1 + (k % 3), G[2])


def pine(cv, x, base, h, col, snow=False):
    for j in range(h):
        half = max(1, (j * 5) // h + (1 if j % 5 > 2 else 0))
        cv.rect(x - half, base - h + j, 2 * half + 1, 1, col)
        if snow and j % 5 == 0:
            cv.rect(x - half, base - h + j, 2 * half + 1, 1, G[9])
    cv.rect(x, base, 1, 3, G[2])


# ── Floor Is Lava ───────────────────────────────────────────────────────────
def floor_is_lava():
    cv = Canvas()
    cv.rect(0, 0, 320, 240, G[4])
    # back wall of the shaft: rock blocks
    rnd = random.Random(7)
    for y in range(20, 200, 9):
        off = (y // 9) % 2 * 10
        for x in range(-10 + off, 320, 20):
            cv.rect(x + 1, y + 1, 18, 7, G[5] if rnd.random() < 0.5 else G[4])
            cv.px(x + 2, y + 2, G[6])
    # sky through the rim
    cv.rect(26, 20, 268, 10, G[8])
    cv.rect(26, 20, 268, 3, G[9])
    for x in range(26, 294, 3):
        cv.rect(x, 29 + (x % 2), 2, 2, G[5])  # grass on the rim
    cv.rect(160, 12, 1, 14, G[1])
    cv.poly([(161, 12), (170, 15), (161, 18)], fill=G[2])
    # heat glow over the lower wall
    for y in range(120, 168):
        for x in range(20, 300):
            if (x * 7 + y * 3) % 11 == 0 and (y - 120) > (x % 13) * 2:
                cv.px(x, y, M_RED)
    # walls
    for side in (0, 1):
        x0 = 0 if side == 0 else 296
        cv.rect(x0, 20, 24, 180, G[2])
        for y in range(24, 200, 12):
            cv.rect(x0 + (3 if side == 0 else 2), y, 18, 9, G[3])
            cv.rect(x0 + (3 if side == 0 else 2), y, 18, 1, G[4])
        cv.rect(x0 + (23 if side == 0 else 0), 20, 1, 180, G[1])
    # ledges
    for (x, y, w) in ((200, 44, 60), (90, 66, 44), (222, 86, 52), (40, 104, 48), (150, 116, 40), (236, 128, 46)):
        rock_ledge(cv, x, y, w)
    # the rising lava
    top = 158
    magma(cv, 24, top, 272, 42, shift=5)
    for x in range(24, 296):
        wave = int(2 * math.sin(x / 9.0))
        cv.rect(x, top - 2 + wave, 1, 3 - wave, M_ORANGE)
        cv.px(x, top - 3 + wave, M_YELLOW)
    for (x, y) in ((60, 150), (61, 147), (130, 146), (131, 142), (210, 148), (250, 140), (251, 136), (90, 139)):
        cv.px(x, y, M_YELLOW)
        cv.px(x, y + 1, M_ORANGE)
    # a bubble popping
    cv.ellipse(176, top - 6, 186, top + 2, outline=M_YELLOW, fill=M_ORANGE)
    # the hiker mid-jump between ledges
    hiker(cv, 160, 80, HIKER['finn'], arm_up=True)
    for k in range(4):
        cv.px(150 - k * 5, 98 + k * 3, G[9])
    return cv


# ── Rope Swing ───────────────────────────────────────────────────────────────
def rope_swing():
    cv = Canvas()
    cv.rect(0, 0, 320, 240, G[8])
    # far mountains and trees
    cv.poly([(0, 120), (40, 84), (80, 112), (130, 70), (190, 110), (240, 80), (320, 116), (320, 150), (0, 150)], fill=G[7])
    for x in range(-4, 330, 11):
        pine(cv, x, 140, 18 + (x * 7) % 9, G[6])
    # the gorge and the river below
    cv.rect(0, 150, 320, 50, G[5])
    cv.rect(0, 176, 320, 24, G[6])
    for y in range(178, 200, 4):
        for x in range((y * 7) % 13, 320, 16):
            cv.rect(x, y, 6, 1, G[7] if y % 8 else G[9])
    for (x, y) in ((110, 172), (180, 178), (230, 170)):
        cv.ellipse(x, y, x + 12, y + 7, fill=G[3], outline=G[2])
    # cliffs
    for (x0, x1, right) in ((0, 52, False), (268, 320, True)):
        cv.rect(x0, 128, x1 - x0, 72, G[3])
        for y in range(134, 200, 8):
            cv.rect(x0, y, x1 - x0, 1, G[2])
        edge = x1 if not right else x0
        for y in range(128, 200, 2):
            cv.px(edge + (-1 if not right else 0), y, G[1])
        cv.rect(x0, 124, x1 - x0, 5, G[4])
        for x in range(x0, x1, 3):
            cv.rect(x, 121 + (x % 2), 1, 3, G[4])
    # the big branch and its leaves
    cv.rect(0, 22, 320, 6, G[2])
    cv.rect(0, 22, 320, 1, G[3])
    for x in range(0, 320, 14):
        cv.rect(x + 3, 24, 5, 1, G[1])
    for (x, y, r) in ((12, 26, 16), (58, 22, 13), (112, 28, 15), (178, 24, 14), (236, 28, 16), (296, 24, 15)):
        cv.ellipse(x - r, y - 6, x + r, y + r // 2 + 4, fill=G[3], outline=G[2])
        cv.ellipse(x - r + 3, y - 5, x + r - 3, y + r // 2, fill=G[4])
        for k in range(8):
            cv.sprite(['.a.', 'aba', '.a.'], {'a': G[5], 'b': G[6]}, x - r + 4 + k * 4, y - 2 + (k % 3) * 3)
    # ropes (braided), with knots
    for (x0, x1, y1) in ((150, 150, 104), (220, 238, 100)):
        steps = 40
        for k in range(steps + 1):
            t = k / steps
            x = round(x0 + (x1 - x0) * t)
            y = round(28 + (y1 - 28) * t)
            cv.px(x, y, G[2] if k % 2 else G[4])
            cv.px(x + 1, y, G[3])
        cv.ellipse(x1 - 3, y1, x1 + 3, y1 + 5, fill=G[2], outline=G[1])
    # the first rope, with Finn on it, swinging forward over the gorge
    for k in range(41):
        t = k / 40
        x = round(80 + 22 * t)
        y = round(28 + 58 * t)
        cv.px(x, y, G[2] if k % 2 else G[4])
        cv.px(x + 1, y, G[3])
    hiker(cv, 90, 84, HIKER['finn'], arm_up=True)
    for k in range(7):
        a = 2.2 - k * 0.14
        cv.px(round(80 + 62 * math.cos(a)), round(28 + 62 * math.sin(a)), G[9])
    hiker(cv, 6, 94, HIKER['ellie'], arm_up=False)
    hiker(cv, 18, 94, HIKER['mom'], arm_up=False)
    return cv


# ── Corral ───────────────────────────────────────────────────────────────────
ELK = ['a.a..........a.a.', 'aaa...........aaa', '.a.a.........a.a.', '..aa.........aa..', '...aaa.....aaa...',
       '.....aa...aa.....', '......abbba......', '......abebba.....', '......abbbbaaa...', '.......abbbbbbbaa',
       '........abbbbbbba', '........abbbbbbba', '........aab..aab.', '........a.a..a.a.', '........a.a..a.a.']
FOX = ['..a.a.......', '.abab.......', 'abbbba......', 'abebbaaaaaa.', '.abbbbbbbbba', '..abbbbbbbba',
       '..a.a...a.a.', '..a.a...a.a.']


def corral():
    cv = Canvas()
    # the woods around the meadow
    cv.rect(0, 0, 320, 240, G[4])
    for y in range(20, 200, 12):
        for x in range(-6 + (y // 12 % 2) * 7, 330, 14):
            pine(cv, x, y + 12, 12, G[3])
    # the meadow
    mx0, my0, mx1, my1 = 18, 26, 302, 190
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
    # the roped-off part (bottom-left), trampled
    claimed = [(mx0, 128), (110, 128), (110, 150), (150, 150), (150, my1), (mx0, my1)]
    cv.poly(claimed, fill=G[6])
    for y in range(130, my1, 4):
        for x in range(mx0 + 2 + (y // 4 % 2) * 2, 150, 4):
            inside = x < 110 or y > 150
            if inside:
                cv.px(x, y, G[5])
    # the fence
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
    # the rope being laid now, with stakes
    path = [(150, my1), (150, 150), (196, 150), (196, 112), (232, 112)]
    for (a, b) in zip(path, path[1:]):
        steps = max(abs(b[0] - a[0]), abs(b[1] - a[1]))
        for k in range(steps + 1):
            x = a[0] + (b[0] - a[0]) * k // max(1, steps)
            y = a[1] + (b[1] - a[1]) * k // max(1, steps)
            cv.px(x, y, G[2] if k % 3 else G[4])
            cv.px(x + (1 if a[1] != b[1] else 0), y + (1 if a[0] != b[0] else 0), G[3])
    for (x, y) in path[1:-1]:
        cv.rect(x - 1, y - 3, 3, 5, G[1])
    # the old rope line around the claimed part
    for (a, b) in (((mx0, 128), (110, 128)), ((110, 128), (110, 150)), ((110, 150), (150, 150))):
        cv.line([a, b], G[2])
    # the elk and a fox
    cv.sprite(ELK, {'a': G[1], 'b': G[3], 'e': G[9]}, 214, 62, scale=2)
    cv.sprite(FOX, {'a': G[1], 'b': G[4], 'e': G[9]}, 72, 74, scale=2)
    # the hiker on the rope's end
    hiker(cv, 228, 96, HIKER['finn'], arm_up=False)
    return cv


# ── Trail Gauntlet ───────────────────────────────────────────────────────────
def trail_gauntlet():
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
    # the banner with the word
    cv.rrect(104, 26, 112, 26, G[1], G[0], 4)
    cv.rrect(106, 28, 108, 22, None, G[3], 3)
    cv.poly([(96, 32), (104, 32), (104, 48), (96, 48), (100, 40)], fill=G[2])
    cv.poly([(224, 32), (216, 32), (216, 48), (224, 48), (220, 40)], fill=G[2])
    # the timer under it
    cv.rrect(110, 56, 100, 6, G[9], G[1], 2)
    cv.rect(112, 58, 58, 2, G[3])
    # the rolling log
    cv.rrect(190, 144, 40, 14, G[3], G[1], 4)
    for x in range(194, 226, 5):
        cv.rect(x, 147 + (x % 3), 3, 1, G[2])
        cv.rect(x + 2, 152 + (x % 2), 2, 1, G[2])
    cv.ellipse(184, 144, 196, 158, fill=G[6], outline=G[1])
    cv.ellipse(187, 147, 193, 155, outline=G[4])
    for k in range(3):
        cv.rect(234 + k * 5, 148 + k * 3, 3, 1, G[9])
    # the hiker, jumping
    hiker(cv, 140, 112, HIKER['ellie'], arm_up=True)
    cv.ellipse(140, 158, 156, 162, fill=G[5])
    for k in range(3):
        cv.px(144 + k * 4, 146 + (k % 2) * 2, G[9])
    # the games so far: little panels across the bottom of the scene
    games = ['swat', 'catch', 'jump', 'duck', 'stop', 'mash']
    for k, g in enumerate(games):
        x = 88 + k * 24
        fill = G[3] if k < 2 else (G[1] if k == 2 else G[8])
        cv.rrect(x, 174, 20, 14, fill, G[1], 3)
    return cv


# ── Hailstorm ────────────────────────────────────────────────────────────────
def hail(cv, x, y, size):
    r = {'big': 10, 'medium': 6, 'small': 4}[size]
    cv.ellipse(x - r, y - r, x + r, y + r - 1, fill=G[8], outline=G[3])
    cv.poly([(x - r + 3, y - 2), (x - 1, y - r + 2), (x + r - 4, y - 3), (x, y + 1)], fill=G[9])
    cv.poly([(x, y + 2), (x + r - 2, y - 1), (x + r - 3, y + r - 4), (x + 1, y + r - 3)], fill=G[7])
    return
    shapes = {
        'big': ['....aaaa....', '..aabbbbaa..', '.abbcccbbba.', 'abbccdccbbba', 'abccddcbbbba', 'abbcccbbbbba',
                'abbbbbbbbcba', '.abbbbbbbba.', '..aabbbbaa..', '....aaaa....'],
        'medium': ['..aaa..', '.abcba.', 'abcdcba', 'abccbba', '.abbba.', '..aaa..'],
        'small': ['.aa.', 'abca', 'acba', '.aa.'],
    }
    cv.sprite(shapes[size], {'a': G[3], 'b': G[7], 'c': G[8], 'd': G[9]}, x, y)


def hailstorm():
    cv = Canvas()
    cv.rect(0, 0, 320, 240, G[8])
    # storm clouds
    cv.rect(0, 18, 320, 10, G[5])
    for (x, y, r) in ((10, 26, 20), (48, 28, 16), (92, 27, 22), (146, 29, 18), (196, 27, 22), (246, 28, 18), (296, 27, 22)):
        cv.ellipse(x - r, y - r // 2, x + r, y + r // 2, fill=G[5])
        cv.ellipse(x - r + 3, y - r // 2 - 2, x + r - 3, y + r // 2 - 4, fill=G[6])
    cv.dither(0, 38, 320, 4, G[6])
    # snowy pines across the back
    for x in range(-4, 330, 12):
        pine(cv, x, 70, 22 + (x * 7) % 9, G[5], snow=True)
    cv.rect(0, 70, 320, 130, G[9])
    for y in range(74, 200, 9):
        for x in range((y * 11) % 17, 320, 29):
            cv.rect(x, y, 6, 1, G[8])
    # drifts
    for (x, y, w) in ((20, 168, 60), (220, 176, 80), (120, 186, 50)):
        cv.ellipse(x, y, x + w, y + 14, fill=G[8])
    # hail falling, with streaks
    for (x, y, s) in ((40, 44, 'big'), (250, 58, 'big'), (120, 90, 'medium'), (200, 104, 'medium'), (80, 130, 'small'),
                      (276, 120, 'small'), (170, 60, 'small'), (300, 150, 'medium')):
        for k in range(3):
            cv.rect(x - 3 - k * 3, y - 3 - k * 3, 1, 2, G[6])
        hail(cv, x, y, s)
    # a big hail breaking: shards
    for (dx, dy) in ((-6, -4), (8, -6), (-4, 8), (10, 6), (0, -9)):
        cv.rect(214 + dx, 140 + dy, 2, 2, G[6])
    cv.ellipse(206, 132, 222, 148, outline=G[7])
    # snowballs in flight
    for (x, y) in ((176, 140), (196, 128)):
        cv.ellipse(x, y, x + 5, y + 5, fill=G[9], outline=G[5])
    # the hiker, with an aim line
    cv.ellipse(138, 168, 162, 174, fill=G[8])
    hiker(cv, 142, 138, HIKER['finn'], arm_up=True)
    for k in range(8):
        cv.rect(158 + k * 6, 136 - k * 4, 2, 1, G[4])
    cv.ellipse(206, 98, 216, 108, outline=G[2])
    cv.rect(210, 96, 2, 14, G[2])
    cv.rect(204, 102, 14, 2, G[2])
    return cv


if __name__ == '__main__':
    for name, fn in (('lava', floor_is_lava), ('rope', rope_swing), ('corral', corral), ('gauntlet', trail_gauntlet), ('hail', hailstorm)):
        cv = fn()
        cv.save(os.path.join(os.path.dirname(os.path.abspath(__file__)), f'{name}.png'))
    print('ok')
