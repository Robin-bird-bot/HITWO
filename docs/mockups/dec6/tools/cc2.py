"""Cocoa Counter, take 2: four kinds of cocoa, four pots (2 at the top of the aisle, 2 at the bottom), Tier IV."""
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from px import Canvas, G, RED, RED_D, RED_L, HIKER
from hd import hiker
from cc import wall, door, counter, critter, MUG

KINDS = {
    'classic': ['..aaa..', '.abbba.', 'abbbbba', 'abbbbba', 'abbbbba', '.abbba.', '..aaa..'],
    'marsh': ['aaaaaaa', 'accccba', 'acbbbba', 'acbbbba', 'acbbbba', 'abbbbba', 'aaaaaaa'],
    'mint': ['....aaa', '..aabba', '.abbbba', 'abbabba', 'abaabba', 'aabba..', 'a......'],
    'pepper': ['...a...', '..aba..', 'aabbbaa', '.abbba.', '.abbba.', 'aba.aba', 'a.....a'],
}


def sym(cv, kind, x, y, dark=True):
    cv.sprite(KINDS[kind], {'a': G[1] if dark else G[9], 'b': G[6] if dark else G[4], 'c': G[9] if dark else G[8]}, x, y)


def wish(cv, x, y, kinds, mode='one'):
    """A wish bubble over a patron: one kind, either of two (/), any (?), or several (+)."""
    n = len(kinds) if mode != 'any' else 1
    w = 4 + n * 9 + (n - 1) * 5
    cv.rrect(x, y, w, 12, G[9], G[2], 3)
    cv.poly([(x + 3, y + 11), (x + 6, y + 15), (x + 8, y + 11)], fill=G[9])
    cv.line([(x + 3, y + 11), (x + 6, y + 15)], G[2])
    if mode == 'any':
        cv.sprite(['.aaa.', 'a...a', '...a.', '..a..', '.....', '..a..'], {'a': G[1]}, x + 4, y + 3)
        return w
    cx = x + 3
    for k, kind in enumerate(kinds):
        sym(cv, kind, cx, y + 3)
        cx += 9
        if k < n - 1:
            if mode == 'either':
                cv.line([(cx + 3, y + 3), (cx, y + 9)], G[3])
            else:
                cv.rect(cx, y + 6, 3, 1, G[3])
                cv.rect(cx + 1, y + 5, 1, 3, G[3])
            cx += 5
    return w


def pot(cv, x, y, kind, fill, cap=6, boost=False):
    cv.rect(x + 2, y + 18, 24, 5, G[1])
    for (dx, h) in ((6, 3), (10, 5), (14, 4), (18, 5), (22, 3)):
        cv.rect(x + dx, y + 18 - h, 2, h, G[9] if h > 3 else G[8])
    cv.ellipse(x + 2, y + 2, x + 26, y + 18, fill=G[1])
    cv.rect(x + 2, y + 4, 25, 7, G[1])
    cv.ellipse(x + 3, y, x + 25, y + 6, fill=G[3], outline=G[0])
    cv.ellipse(x + 6, y + 1, x + 22, y + 5, fill=G[2] if fill else G[1])
    # the kind's plaque
    cv.rrect(x + 9, y + 8, 11, 10, G[8], G[0], 2)
    sym(cv, kind, x + 11, y + 9)
    # its fill: pips up the side
    for k in range(cap):
        cv.rect(x + 28, y + 19 - k * 3, 3, 2, G[3] if k < fill else G[7])
    # steam (more when boosted)
    for k, dx in enumerate((9, 15, 21) if boost else (13,)):
        for j in range(3 + (2 if boost else 0)):
            cv.px(x + dx + (j % 2), y - 2 - j * 2 - k, G[9])
    if boost:
        cv.rrect(x - 1, y - 14, 30, 6, G[9], G[1], 2)
        cv.rect(x + 1, y - 12, 18, 2, G[3])


def tray(cv, x, y, kinds, cap=4):
    cv.rrect(x, y, 64, 22, G[9], G[2], 3)
    for k in range(cap):
        sx = x + 4 + k * 15
        cv.rrect(sx, y + 8, 13, 12, G[8] if k < len(kinds) else G[9], G[5] if k >= len(kinds) else G[2], 2)
        if k < len(kinds):
            sym(cv, kinds[k], sx + 3, y + 10)
    # the next mug: an arrow under the leftmost
    if kinds:
        cv.sprite(['aaaaa', '.aaa.', '..a..'], {'a': G[1]}, x + 8, y + 2)


def misses(cv, x, y, broken):
    cv.rrect(x, y, 46, 22, G[9], G[2], 3)
    for k in range(3):
        mx = x + 5 + k * 13
        if k < broken:
            cv.sprite(['.aa.aa.', 'ab.bba.', 'a.cc.a', 'ac..ca', 'acc.ca', '.aa.a.'], {'a': RED_D, 'b': RED_L, 'c': RED}, mx, y + 10)
        else:
            cv.sprite(MUG, {'a': G[5], 'b': G[8], 'c': G[8]}, mx, y + 10)


def scene():
    cv = Canvas()
    wall(cv)
    # cover the old window with wall again (the tray panel goes there)
    for y in range(20, 46):
        for x in range(60, 116):
            cv.px(x, y, G[6] if (y - 20) % 7 else G[5])
    door(cv)
    # the aisle
    cv.rect(253, 44, 67, 152, G[7])
    for y in range(48, 196, 8):
        for x in range(254 + (y // 8 % 2) * 8, 320, 16):
            cv.rect(x, y, 8, 8, G[8])
    rows = [
        (66, [('bunny', 70, ['marsh'], 'one'), ('skier', 160, ['mint', 'pepper'], 'either')]),
        (98, [('fox', 112, ['classic'], 'one')]),
        (130, [('skier', 60, ['classic', 'mint'], 'both'), ('bunny', 176, [], 'any')]),
        (162, [('fox', 134, ['pepper'], 'one')]),
    ]
    for (y, pats) in rows:
        for (kind, x, wants, mode) in pats:
            critter(cv, kind, x, y + 9, cold=None)
            wish(cv, x + 12, y - 26, wants, mode)
        counter(cv, y)
    # a classic mug sliding toward the fox
    cv.sprite(MUG, {'a': G[1], 'b': G[2], 'c': G[9]}, 182, 92)
    sym(cv, 'classic', 182, 82)
    for k in range(3):
        cv.rect(191 + k * 3, 94 + k, 2, 1, G[9])
    # the pots: two at the top of the aisle, two at the bottom
    pot(cv, 256, 52, 'classic', 4)
    pot(cv, 287, 52, 'marsh', 2)
    pot(cv, 256, 168, 'mint', 5, boost=True)
    pot(cv, 287, 168, 'pepper', 1)
    # the hiker at the mint pot, holding the button
    hiker(cv, 264, 120, HIKER['finn'], arm_up=True)
    tray(cv, 4, 20, ['classic', 'marsh', 'mint'])
    misses(cv, 200, 20, 1)
    return cv


if __name__ == '__main__':
    cv = scene()
    cv.save(os.path.join(os.path.dirname(os.path.abspath(__file__)), f'cc2.png'))
    print('ok')
