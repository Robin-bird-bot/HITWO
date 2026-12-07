"""Dec 7 mock-ups: Leaf Search and Beach Glass with big leaves and stones, Berry Patch
rebuilt, and Train! with free movement and things to grab.

320 x 240 TrailMate scenes in the GPS greens. Run: python3 dec7.py OUT_DIR
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from px import Canvas, G, RED, HIKER
from hd import hiker

FINN, ELLIE, MOM, WYATT = HIKER['finn'], HIKER['ellie'], HIKER['mom'], HIKER['wyatt']
MITTEN = ['.aaa....', 'abbba.aa', 'abbbbaba', 'abbbbbba', 'abbbbbba', '.abbbba.', '.acccca.', '.aaaaaa.']


def rot(pts, cx, cy, a):
    c, s = math.cos(a), math.sin(a)
    return [(cx + x * c - y * s, cy + x * s + y * c) for x, y in pts]


def big_leaf(cv, cx, cy, size, angle, shade, bite=False):
    """An almond leaf like Wyatt's picture: dark outline, a lighter half, the midrib and a stem."""
    L, W = size, size * 0.42
    n = 18
    top = [(-L / 2 + L * i / n, -W * math.sin(math.pi * i / n) ** 0.8) for i in range(n + 1)]
    bot = [(L / 2 - L * i / n, W * math.sin(math.pi * i / n) ** 0.8) for i in range(n + 1)]
    if bite:  # a nibbled notch on the lower edge
        bot = [(x, y * (0.55 if abs(x - L * 0.12) < L * 0.12 else 1)) for x, y in bot]
    cv.poly(rot(top + bot, cx, cy, angle), fill=G[shade], outline=G[1])
    cv.poly(rot(top + [(L / 2, 0), (-L / 2, 0)], cx, cy, angle), fill=G[min(9, shade + 1)], outline=G[1])
    cv.line(rot([(-L / 2 - 6, 0), (L / 2 - 2, 0)], cx, cy, angle), G[1])
    for k in range(1, 4):  # side veins
        x = -L / 2 + L * k / 4
        cv.line(rot([(x, 0), (x + L * 0.1, -W * 0.6)], cx, cy, angle), G[max(0, shade - 2)])
        cv.line(rot([(x, 0), (x + L * 0.1, W * 0.6)], cx, cy, angle), G[max(0, shade - 2)])


def maple(cv, cx, cy, r, angle, shade):
    """A big maple leaf: five points, the outline, veins and a stem."""
    pts = []
    for i in range(60):
        t = 2 * math.pi * i / 60
        k = 1 + 0.38 * math.cos(5 * (t - angle)) + 0.08 * math.cos(15 * (t - angle))
        if abs(((t - angle - math.pi / 2) + math.pi) % (2 * math.pi) - math.pi) < 0.35:
            k *= 0.55  # the stem's notch, at the bottom
        pts.append((cx + r * k * math.cos(t - math.pi / 2), cy + r * k * math.sin(t - math.pi / 2)))
    cv.poly(pts, fill=G[shade], outline=G[1])
    for j in range(5):
        t = angle + 2 * math.pi * j / 5 - math.pi / 2
        cv.line([(cx, cy), (cx + r * 1.15 * math.cos(t), cy + r * 1.15 * math.sin(t))], G[max(0, shade - 2)])
    t = angle + math.pi / 2
    cv.line([(cx, cy), (cx + r * 1.3 * math.cos(t), cy + r * 1.3 * math.sin(t))], G[1], 2)


def hand(cv, x, y):
    cv.sprite(['..aa.aa..', '.abbabba.', '.abbbbba.', 'abbbbbbba', 'abbbbbbba', '.abbbbba.', '..abbba..', '..aaaaa..'],
              {'a': G[0], 'b': G[9]}, x, y)


def found_strip(cv, items):
    x = 300 - len(items) * 12
    cv.rrect(x - 4, 24, len(items) * 12 + 6, 14, G[9], G[2], 3)
    for k, (col, got) in enumerate(items):
        cv.sprite(MITTEN, {'a': G[1], 'b': col if got else G[7], 'c': G[9] if got else G[8]}, x + k * 12, 27)


def leaf_search_big():
    cv = Canvas()
    cv.rect(0, 0, 320, 240, G[3])
    rnd = random.Random(4)
    for _ in range(400):
        cv.px(rnd.randrange(320), rnd.randrange(22, 206), G[2])
    cv.sprite(MITTEN, {'a': G[0], 'b': FINN, 'c': G[9]}, 196, 112, scale=3)
    cv.sprite(MITTEN, {'a': G[0], 'b': MOM, 'c': G[9]}, 52, 60, scale=3)
    spots = []
    for _ in range(46):
        spots.append((rnd.randrange(0, 320), rnd.randrange(24, 206), rnd.random() * math.pi, rnd.choice((4, 5, 6, 7)), rnd.random()))
    for (x, y, a, s, r) in spots:
        if 180 < x < 240 and 100 < y < 150:
            continue
        if 40 < x < 80 and 50 < y < 82:
            continue
        if r < 0.25:
            maple(cv, x, y, 22, a, s)
        else:
            big_leaf(cv, x, y, 46, a, s, bite=r > 0.85)
    # one being dragged off Finn's mitten
    big_leaf(cv, 250, 118, 46, 0.4, 8)
    hand(cv, 262, 120)
    for k in range(4):
        cv.px(236 - k * 5, 128 + k * 2, G[9])
    found_strip(cv, [(FINN, False), (ELLIE, False), (MOM, False), (WYATT, True)])
    return cv


def beach_glass_big():
    cv = Canvas()
    cv.rect(0, 0, 320, 240, G[6])
    rnd = random.Random(9)
    for _ in range(600):
        cv.px(rnd.randrange(320), rnd.randrange(22, 206), G[7] if rnd.random() < 0.6 else G[5])
    cv.poly([(150, 120), (166, 114), (174, 128), (160, 136), (146, 130)], fill=ELLIE, outline=G[1])
    cv.px(156, 120, '#CFE3F6')
    cv.px(157, 120, '#CFE3F6')
    for _ in range(40):
        x, y = rnd.randrange(-10, 312), rnd.randrange(24, 200)
        if 136 < x < 180 and 104 < y < 140:
            continue
        w, h = rnd.randrange(34, 58), rnd.randrange(22, 34)
        shade = rnd.choice((2, 3, 4, 5))
        cv.ellipse(x, y, x + w, y + h, fill=G[shade], outline=G[1])
        cv.ellipse(x + 5, y + 3, x + w * 0.55, y + h * 0.5, fill=G[min(9, shade + 1)])
        if rnd.random() < 0.4:
            cv.line([(x + 8, y + h - 6), (x + w - 10, y + 7)], G[max(0, shade - 1)])
        for _k in range(3):
            cv.px(x + rnd.randrange(6, w - 6), y + rnd.randrange(4, h - 4), G[max(0, shade - 1)])
    hand(cv, 210, 96)
    found_strip(cv, [(FINN, False), (ELLIE, False), (MOM, True), (WYATT, True)])
    return cv


# ── Berry Patch, rebuilt ─────────────────────────────────────────────────────
MAZE = [
    '##########################',
    '#H....#.......~~.......H.#',
    '#.##..#.#####.~~.####.##.#',
    '#.##........=.==.......#.#',
    '#....###.#.###~~###.#....#',
    '###....#.#....~~....#.####',
    '#...gg.#.###.DDDD.###.gg.#',
    '#.#.gg.....#.DDDD.#....#.#',
    '#.#.####.#.#......#.##.#.#',
    '#........#...####.......#',
    '#.####.#####..~~..####.#.#',
    '#H.....gg.....~~......H..#',
    '##########################',
]


def bush(cv, x, y, rnd):
    cv.rrect(x, y, 12, 12, G[2], G[1], 3)
    cv.ellipse(x + 2, y + 1, x + 7, y + 5, fill=G[3])
    if rnd.random() < 0.35:
        cv.px(x + 4 + rnd.randrange(5), y + 4 + rnd.randrange(5), G[9])


def bear(cv, x, y, kind):
    body = {'big': G[1], 'cub': G[2], 'grizzly': G[0], 'sneaky': G[1]}[kind]
    s = 1 if kind != 'cub' else 0
    cv.ellipse(x - 5 - s, y - 4 - s, x + 5 + s, y + 5 + s, fill=body, outline=G[0])
    cv.ellipse(x - 5 - s, y - 6 - s, x - 2, y - 3, fill=body)
    cv.ellipse(x + 2, y - 6 - s, x + 5 + s, y - 3, fill=body)
    cv.px(x - 2, y - 1, G[9])
    cv.px(x + 2, y - 1, G[9])
    if kind == 'grizzly':
        cv.rect(x - 2, y + 1, 5, 2, G[7])
    if kind == 'sneaky':
        cv.rect(x - 4, y - 2, 9, 2, G[6])  # the mask
        cv.px(x - 2, y - 2, G[0])
        cv.px(x + 2, y - 2, G[0])


def berry_patch():
    cv = Canvas()
    cv.rect(0, 0, 320, 240, G[6])
    rnd = random.Random(2)
    ox, oy, T = 4, 34, 12
    for r, row in enumerate(MAZE):
        for c, ch in enumerate(row):
            x, y = ox + c * T, oy + r * T
            if ch == '#':
                bush(cv, x, y, rnd)
            elif ch == '~':
                cv.rect(x, y, T, T, G[4])
                for k in range(0, T, 4):
                    cv.rect(x + k, y + (k * 3 + r) % T, 3, 1, G[7])
            elif ch == '=':
                cv.rect(x, y + 2, T, 8, G[3])
                for k in range(0, T, 3):
                    cv.rect(x + k, y + 2, 1, 8, G[2])
            elif ch == 'g':
                cv.rect(x, y, T, T, G[5])
                for k in range(4):
                    cv.line([(x + 1 + k * 3, y + T), (x + 2 + k * 3, y + 3 + (k % 2) * 2)], G[3])
            elif ch == 'D':
                cv.rect(x, y, T, T, G[4])
            elif ch == 'H':
                cv.ellipse(x + 2, y + 2, x + 10, y + 11, fill=G[8], outline=G[1])
                cv.rect(x + 3, y + 1, 6, 2, G[2])
                cv.px(x + 5, y + 6, G[2])
            elif ch == '.':
                if rnd.random() < 0.82:
                    cv.ellipse(x + 4, y + 4, x + 7, y + 7, fill=G[9], outline=G[2])
    # the den: a hollow log in the middle
    dx, dy = ox + 13 * T, oy + 6 * T
    cv.rrect(dx, dy + 2, 4 * T, 2 * T - 4, G[3], G[1], 5)
    cv.ellipse(dx + 4, dy + 6, dx + 14, dy + 18, fill=G[1])
    # the bears, each its own way
    bear(cv, ox + 11 * T + 6, oy + 3 * T + 6, 'big')
    bear(cv, ox + 4 * T + 6, oy + 9 * T + 6, 'cub')
    bear(cv, ox + 20 * T + 6, oy + 9 * T + 6, 'grizzly')
    bear(cv, ox + 17 * T + 6, oy + 1 * T + 6, 'sneaky')
    # the grizzly stops to eat: a bubble
    cv.rrect(ox + 20 * T - 2, oy + 7 * T + 2, 22, 9, G[9], G[2], 2)
    cv.sprite(['a.a.aaa.a.a', 'aaa.a.a.aaa', 'a.a.aaa.a.a'], {'a': G[1]}, ox + 20 * T + 4, oy + 7 * T + 5)
    # the hiker in the tall grass, carrying a honey pot
    hiker(cv, ox + 4 * T + 6, oy + 6 * T + 8, ELLIE, arm_up=False)
    cv.ellipse(ox + 4 * T + 12, oy + 6 * T + 2, ox + 4 * T + 18, oy + 6 * T + 9, fill=G[8], outline=G[1])
    # the basket meter
    cv.rrect(110, 24, 100, 9, G[9], G[2], 2)
    cv.rect(112, 26, 62, 5, G[3])
    return cv


# ── Train!: free on the tracks, things to grab ──────────────────────────────
def train_grab():
    cv = Canvas()
    cv.rect(0, 0, 320, 240, G[6])
    tracks = [56, 92, 128, 164]
    for y in tracks:
        cv.rect(0, y - 6, 320, 16, G[5])
        for x in range(0, 320, 10):
            cv.rect(x, y - 5, 4, 14, G[3])
        cv.rect(0, y - 3, 320, 2, G[1])
        cv.rect(0, y + 5, 320, 2, G[1])
    cv.rect(0, 22, 320, 22, G[7])
    cv.rect(0, 182, 320, 24, G[7])
    rnd = random.Random(1)
    for _ in range(60):
        cv.px(rnd.randrange(320), rnd.choice((rnd.randrange(24, 42), rnd.randrange(184, 204))), G[5])
    # a train on track 2, coming from the right
    tx, ty = 230, tracks[1]
    for k in range(3):
        x = tx + k * 34
        cv.rrect(x, ty - 12, 30, 18, G[2] if k else G[1], G[0], 3)
        cv.rect(x + 4, ty - 9, 22, 5, G[8] if k else G[7])
    cv.ellipse(tx - 6, ty - 6, tx + 2, ty + 2, fill=G[9], outline=G[0])
    for k in range(3):
        cv.line([(tx - 10 - k * 6, ty - 2), (tx - 16 - k * 6, ty - 2)], G[9])
    # a warning on track 4: the headlight flashing at the edge
    cv.rrect(302, tracks[3] - 10, 14, 16, G[9], RED, 3)
    cv.rect(308, tracks[3] - 7, 2, 6, RED)
    cv.rect(308, tracks[3], 2, 2, RED)
    # the hiker on track 3, running left
    hiker(cv, 120, tracks[2] - 14, FINN, arm_up=False)
    for k in range(3):
        cv.rect(140 + k * 6, tracks[2] - 4 + k, 4, 1, G[9])
    # two things to grab, glowing: a lost water bottle and a map
    for (x, y) in ((64, tracks[3] - 10), (210, tracks[0] - 10)):
        cv.ellipse(x - 4, y - 4, x + 14, y + 14, outline=G[9])
        cv.ellipse(x - 6, y - 6, x + 16, y + 16, outline=G[8])
    cv.rrect(66, tracks[3] - 9, 7, 13, FINN, G[0], 2)
    cv.rect(67, tracks[3] - 11, 5, 3, G[1])
    cv.rrect(211, tracks[0] - 9, 12, 10, G[9], G[0], 1)
    cv.line([(213, tracks[0] - 6), (220, tracks[0] - 3)], FINN)
    return cv


def main(out):
    for name, fn in (('leaf-search-big', leaf_search_big), ('beach-glass-big', beach_glass_big),
                     ('berry-patch', berry_patch), ('train', train_grab)):
        fn().save(f'{out}/{name}.png')
        print(name)


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else '.')
