"""Cocoa Counter mock-up art: a ski-lodge cocoa bar. Two states, 320 x 240."""
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from px import Canvas, G, RED, RED_D, RED_L, HIKER
from hd import hiker

SKIN = '#E8C9A0'

BUNNY = ['..a...a.....', '.aba.aba....', '.aba.aba....', '.aba.aba....', '.abaaaba....', 'abbbbbbba...',
         'abebbbebba..', 'abbbcbbbba..', '.abbbbbba...', '..abbbbba...', '.abbbbbbba..', 'abbbbbbbbba.',
         'abbbbbbbbba.', '.aaaaaaaaa..']
FOX = ['.a.......a..', 'aba.....aba.', 'abbaaaaabba.', 'abbbbbbbbba.', 'abebbbbebba.', '.abbbbbbba..',
       '..abdddba...', '...adeda....', '..abbbbba...', '.abbbbbbba..', 'abbbbbbbbba.', 'abbbbbbbbbaa',
       '.aaaaaaaaaab', '...........a']
SKIER = ['...aaaa.....', '..accca.....', '.acdcdca....', '.aaaaaaa....', '.affffffa...', '.afefefa....',
         '.affffffa...', '..affffa....', '.accccccca..', 'acccdccccca.', 'acccdcccca..', 'accccccca...',
         'abbbbbbba...', '.aaaaaaa....']
MUG = ['.aaaa..', 'abbbba.', 'accccaa', 'accccaa', 'accccaa', '.aaaa..']


def wall(cv):
    cv.rect(0, 0, 320, 240, G[6])
    for y in range(20, 200, 7):
        cv.rect(0, y, 320, 1, G[5])
        for x in range((y * 13) % 31, 320, 47):
            cv.rect(x, y + 3, 1, 2, G[5])
            cv.px(x + 1, y + 3, G[7])
    # window with snow
    cv.rrect(62, 21, 52, 22, G[2], G[1], 2)
    cv.rect(65, 24, 46, 16, G[8])
    cv.rect(65, 35, 46, 5, G[9])
    for (x, y) in ((70, 27), (80, 31), (92, 26), (101, 33), (74, 36), (107, 29)):
        cv.px(x, y, G[9])
        cv.px(x + 1, y, G[7])
    cv.rect(87, 24, 2, 16, G[2])
    cv.rect(65, 31, 46, 2, G[2])
    # sign
    cv.rrect(132, 21, 60, 13, G[3], G[1], 3)
    cv.rect(136, 24, 52, 1, G[4])
    for x in (138, 186):
        cv.px(x, 29, G[1])
    # string lights
    for x in range(118, 320, 16):
        y = 36 + (x // 16) % 2
        cv.rect(x - 1, y, 3, 3, G[9])
        cv.px(x, y + 3, G[8])
    for x in range(118, 320):
        cv.px(x, 35 + ((x - 118) // 8) % 2, G[4])


def door(cv):
    cv.rect(0, 46, 30, 150, G[2])
    cv.rect(3, 50, 24, 146, G[9])
    for (x, y) in ((6, 58), (14, 70), (20, 62), (9, 90), (22, 104), (12, 126), (18, 150), (7, 170), (23, 182)):
        cv.px(x, y, G[7])
    cv.rect(3, 180, 24, 16, G[8])
    cv.rect(0, 46, 30, 3, G[1])


def counter(cv, y, x0=34, x1=250):
    cv.rect(x0, y, x1 - x0, 4, G[3])
    cv.rect(x0, y, x1 - x0, 1, G[4])
    cv.rect(x0, y + 4, x1 - x0, 8, G[2])
    for x in range(x0 + 6, x1, 12):
        cv.rect(x, y + 5, 1, 7, G[1])
    cv.rect(x0, y + 12, x1 - x0, 1, G[1])
    # the end cap where the hiker stands
    cv.rect(x1, y - 1, 3, 14, G[1])


def critter(cv, kind, x, ybase, cold=True):
    rows = {'bunny': BUNNY, 'fox': FOX, 'skier': SKIER}[kind]
    col = {'a': G[1], 'b': G[8], 'c': G[4], 'd': G[9], 'e': G[0], 'f': SKIN}
    if kind == 'fox':
        col['b'] = G[5]
        col['d'] = G[9]
    S = 2
    cv.sprite(rows, col, x, ybase - len(rows) * S, scale=S)
    h = len(rows) * S
    if cold is None:
        return
    if cold:
        # a little frost cloud with a snowflake over the head
        fx, fy = x + 8, ybase - h - 10
        cv.rrect(fx - 1, fy - 1, 9, 8, G[9], G[5], 2)
        flake = ['..a..', 'a.a.a', '.aaa.', 'a.a.a', '..a..']
        cv.sprite(flake, {'a': G[3]}, fx + 1, fy)
        for (dx, dy) in ((-3, 10), (-2, 16), (25, 12), (26, 18)):
            cv.px(x + dx, ybase - dy, G[9])
    else:
        for k in range(3):
            cv.px(x + 8 + k * 3, ybase - h - 3 - (k % 2), G[9])
        cv.sprite(['.a.a.', 'aaaaa', 'aaaaa', '.aaa.', '..a..'], {'a': G[9]}, x + 9, ybase - h - 10)


def mug(cv, x, y, full=True, steam=True):
    cv.sprite(MUG, {'a': G[1], 'b': G[2] if full else G[8], 'c': G[9]}, x, y)
    if steam and full:
        cv.px(x + 2, y - 2, G[9])
        cv.px(x + 3, y - 3, G[9])
        cv.px(x + 2, y - 4, G[9])


def sliding_mug(cv, x, y):
    mug(cv, x, y)
    for k in range(3):
        cv.rect(x + 9 + k * 3, y + 2 + k, 2, 1, G[9])


def pot(cv, x, y, brewing=0.0):
    # stove
    cv.rect(x, y + 24, 40, 10, G[1])
    cv.rect(x + 2, y + 26, 36, 2, G[2])
    for k in range(4):
        cv.rect(x + 6 + k * 9, y + 29, 4, 3, G[3])
    # flames (greens only)
    for (dx, h) in ((8, 4), (13, 6), (18, 5), (23, 6), (28, 5), (33, 4)):
        cv.rect(x + dx, y + 24 - h, 3, h, G[9] if h > 4 else G[8])
        cv.px(x + dx + 1, y + 24 - h - 1, G[8])
    # the pot
    cv.ellipse(x + 3, y + 2, x + 37, y + 20, fill=G[1])
    cv.rect(x + 3, y + 4, 35, 10, G[1])
    cv.ellipse(x + 5, y, x + 35, y + 8, fill=G[3], outline=G[0])
    cv.ellipse(x + 8, y + 2, x + 32, y + 7, fill=G[2])
    for (dx, dy) in ((12, 4), (20, 3), (26, 5)):
        cv.px(x + dx, y + dy, G[4])
    cv.rect(x + 1, y + 6, 3, 2, G[1])
    cv.rect(x + 36, y + 6, 3, 2, G[1])
    # steam
    for k, dx in enumerate((12, 20, 28)):
        for j in range(4):
            cv.px(x + dx + (j % 2), y - 3 - j * 2 - k, G[9])
    if brewing > 0:
        bx, by = x - 2, y - 18
        cv.rrect(bx, by, 44, 8, G[9], G[1], 2)
        cv.rect(bx + 2, by + 2, int(40 * brewing), 4, G[3])


def tray_panel(cv, x, y, full, of=4):
    cv.rrect(x, y, 50, 22, G[9], G[2], 3)
    for k in range(of):
        if k < full:
            mug(cv, x + 5 + k * 11, y + 10, full=True, steam=False)
        else:
            cv.sprite(MUG, {'a': G[6], 'b': G[8], 'c': G[8]}, x + 5 + k * 11, y + 10)


def misses_panel(cv, x, y, broken):
    cv.rrect(x, y, 46, 22, G[9], G[2], 3)
    for k in range(3):
        mx = x + 5 + k * 13
        if k < broken:
            cv.sprite(['.aa.aa.', 'ab.bba.', 'a.cc.a', 'ac..ca', 'acc.ca', '.aa.a.'], {'a': RED_D, 'b': RED_L, 'c': RED}, mx, y + 10)
        else:
            cv.sprite(MUG, {'a': G[5], 'b': G[8], 'c': G[8]}, mx, y + 10)


def tray_on_hiker(cv, x, y, n):
    cv.rect(x + 12, y + 9, 16, 2, G[2])
    for k in range(n):
        cv.sprite(['aaa', 'aba', 'aaa'], {'a': G[1], 'b': G[9]}, x + 13 + (k % 2) * 4 + (k // 2) * 8, y + 6)


def scene(state):
    cv = Canvas()
    wall(cv)
    door(cv)
    # the aisle and the floor behind the counters' ends
    cv.rect(253, 44, 67, 152, G[7])
    for y in range(48, 196, 8):
        for x in range(254 + (y // 8 % 2) * 8, 320, 16):
            cv.rect(x, y, 8, 8, G[8])
    if state == 'a':
        rows = [
            (72, [('bunny', 66, True), ('skier', 150, True)]),
            (116, [('fox', 104, True)]),
            (160, [('skier', 52, True), ('bunny', 182, False)]),
        ]
    else:
        rows = [
            (66, [('fox', 84, True), ('bunny', 168, True)]),
            (98, [('skier', 128, True)]),
            (130, [('fox', 60, True), ('skier', 200, True)]),
            (162, [('bunny', 116, True)]),
        ]
    for (y, pats) in rows:
        for (kind, x, cold) in pats:
            critter(cv, kind, x, y + 9, cold)
        counter(cv, y)
    if state == 'a':
        mug(cv, 196, 154)  # the warm bunny's mug, going home
        sliding_mug(cv, 160, 110)
        hiker(cv, 262, 86, HIKER['finn'], arm_up=False)
        tray_on_hiker(cv, 262, 86, 3)
        pot(cv, 266, 158)
        tray_panel(cv, 262, 46, 3)
        misses_panel(cv, 6, 22, 1)
    else:
        hiker(cv, 262, 122, HIKER['ellie'], arm_up=True)
        pot(cv, 266, 158)
        bx, by = 258, 110
        cv.rrect(bx, by, 52, 8, G[9], G[1], 2)
        cv.rect(bx + 2, by + 2, int(48 * 0.6), 4, G[3])
        tray_panel(cv, 262, 46, 0)
        misses_panel(cv, 6, 22, 0)
    return cv


if __name__ == '__main__':
    for st in ('a', 'b'):
        cv = scene(st)
        cv.save(os.path.join(os.path.dirname(os.path.abspath(__file__)), f'cc_{st}.png'))
    print('ok')
