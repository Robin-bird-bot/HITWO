"""Hiker Dice mock-up art: two states, 320 x 240."""
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from px import Canvas, G, RED, RED_D, RED_L, PUR, PUR_D, PUR_L, HIKER, digits
from rc import backdrop

ICON = {
    'item': ['....aaaa....', '...a....a...', '.aaaaaaaaaa.', 'abbbbbbbbbba', 'abbbbbbbbbba', 'abaaaaaaaaba',
             'abaccccccaba', 'abaccaacc aba'.replace(' ', ''), 'abaaaaaaaaba', 'abbbbbbbbbba', 'abbbbbbbbbba',
             '.aaaaaaaaaa.'],
    'energy': ['.......aaaa.', '......abbba.', '.....abbba..', '....abbba...', '...abbba....', '..abbbaaaaa.',
               '.abbbbbbbba.', '.aaaaabbba..', '.....abba...', '....abba....', '...abba.....', '..aba.......',
               '..aa........', '.a..........'],
    'appetite': ['.......aaaaa..', '.....aabbbbba.', '....abbbbbbbba', '...abcbbbbbbba', '...abccbbbbbba',
                 '...abbbbbbbbba', '...abbbbbbbba.', '....abbbbbbaa.', '....aabbbaa...', '...acaaaa.....',
                 '..aca.........', 'aaca..........', 'acca..........', '.aa...........'],
    'morale': ['..aaa...aaa..', '.abbba.abbba.', 'abccbbabbbbba', 'abcbbbbbbbbba', 'abbbbbbbbbbba', '.abbbbbbbbba.',
               '..abbbbbbba..', '...abbbbba...', '....abbba....', '.....aba.....', '......a......'],
    'resource': ['....aa....', '....aa....', '...abba...', '..abccba..', '.abcbbcba.', '.acbccbca.', 'abcbbbbcba',
                 'acbccccbca', 'abcbbbbcba', '.acbccbca.', '.abcbbcba.', '..abccba..', '...abba...', '....aa....'],
    'bust': ['...aaaaaa...', '.aabbbbbbaa.', 'abbbbbbbbbba', 'abbbbbbbbbba', 'abaaabbaaaba', 'abaaabbaaaba',
             'abbbbaabbbba', '.abbbaabbba.', '..abbbbbba..', '..ababbaba..', '..aaaaaaaa..'],
    'wipe': ['aaaaaaaaaaaaa', '.abbbbbbbbba.', '..aaaaaaaaa..', '...abbbbbba..', '....aaaaaa...', '....abbbba...',
             '.....aaaa....', '.....abba....', '......aa.....', '.....aa......', '....aa.......'],
}
TIMES = ['a...a', '.a.a.', '..a..', '.a.a.', 'a...a']


def icon(cv, name, cx, cy, a, b, c=None):
    if name == 'x2':
        cv.sprite(TIMES, {'a': a}, cx - 7, cy - 1)
        digits(cv, '2', cx + 1, cy - 4, a, big=True)
        return
    rows = ICON[name]
    w, h = max(len(r) for r in rows), len(rows)
    cv.sprite(rows, {'a': a, 'b': b, 'c': c or b}, cx - w // 2, cy - h // 2)


FACE_COL = {  # box fill, border, icon a, icon b, icon c
    'prize': (G[9], G[2], G[1], G[6], G[8]),
    'lit': (G[2], G[0], G[9], G[7], G[9]),
    'red': (RED, RED_D, RED_D, RED_L, RED_L),
    'purple': (PUR, PUR_D, PUR_D, PUR_L, PUR_L),
}


def face_row(cv, faces, lit=None, y=24):
    x0, w, gap = 13, 46, 3
    for k, f in enumerate(faces):
        x = x0 + k * (w + gap)
        kind = 'red' if f == 'bust' else 'purple' if f == 'wipe' else 'prize'
        fill, border, a, b, c = FACE_COL[kind]
        if lit == k and kind == 'prize':
            fill, border, a, b, c = FACE_COL['lit']
        cv.rrect(x, y, w, 32, fill, border, 3)
        if lit == k:
            cv.rrect(x - 2, y - 2, w + 4, 36, None, G[0], 4)
            cv.rrect(x - 1, y - 1, w + 2, 34, None, G[0], 4)
        icon(cv, f, x + w // 2, y + 12, a, b, c)
    # the luck strip under the boxes
    for i in range(0, 294):
        t = i / 293
        col = G[3] if t < 0.5 else (G[5] if t < 0.75 else RED_D)
        cv.px(13 + i, y + 37, col)
    cv.sprite(['..a', '.aa', 'aaa', '.aa', '..a'], {'a': G[3]}, 8, y + 35)
    cv.sprite(['a..', 'aa.', 'aaa', 'aa.', 'a..'], {'a': RED_D}, 309, y + 35)


def planks(cv, y0=92, y1=182):
    cv.rect(14, y0, 292, y1 - y0, G[5])
    for y in range(y0, y1, 11):
        cv.rect(14, y, 292, 10, G[6])
        cv.rect(14, y + 10, 292, 1, G[4])
        for x in range(20 + (y * 7) % 23, 300, 37):
            cv.rect(x, y + 3 + (x % 3), 9, 1, G[7])
    cv.rect(14, y1, 292, 3, G[3])
    cv.rect(12, y0, 2, y1 - y0 + 3, G[3])
    cv.rect(306, y0, 2, y1 - y0 + 3, G[3])


def die(cv, x, y, face, kind='prize', s=30):
    d = 8
    front = {'prize': G[9], 'purple': PUR, 'red': RED}[kind]
    top = {'prize': G[8], 'purple': PUR_L, 'red': RED_L}[kind]
    side = {'prize': G[6], 'purple': PUR_D, 'red': RED_D}[kind]
    # shadow
    cv.ellipse(x - 4, y + s - 3, x + s + d + 4, y + s + 7, fill=G[4])
    cv.poly([(x, y), (x + d, y - d), (x + s + d, y - d), (x + s, y)], fill=top, outline=G[1])
    cv.poly([(x + s, y), (x + s + d, y - d), (x + s + d, y + s - d), (x + s, y + s)], fill=side, outline=G[1])
    cv.rrect(x, y, s + 1, s + 1, front, G[1], 3)
    if kind == 'prize':
        icon(cv, face, x + s // 2, y + s // 2, G[1], G[6], G[8])
    elif kind == 'purple':
        icon(cv, 'wipe', x + s // 2, y + s // 2, PUR_D, PUR_L)
    # pips on the top face, for a die feel
    for (dx, dy) in ((12, -4), (20, -4), (16, -6)):
        cv.px(x + dx, y + dy, G[5] if kind == 'prize' else PUR_D)


def hiker(cv, x, y, color, arm_up=True):
    """A chunky 14 x 30 hiker in their color."""
    o = G[1]
    cv.rect(x + 3, y, 8, 2, o)            # hat brim
    cv.rect(x + 4, y - 3, 6, 3, color)    # hat
    cv.rrect(x + 3, y + 2, 8, 8, '#E8C9A0', o, 2)  # face
    cv.px(x + 5, y + 5, o)
    cv.px(x + 8, y + 5, o)
    cv.rrect(x + 1, y + 10, 12, 12, color, o, 2)   # body
    cv.rrect(x - 3, y + 11, 5, 9, G[3], o, 1)     # pack
    if arm_up:
        cv.rect(x + 12, y + 4, 3, 8, color)
        cv.rect(x + 12, y + 2, 3, 3, '#E8C9A0')
    else:
        cv.rect(x + 12, y + 12, 3, 8, color)
    cv.rect(x + 3, y + 22, 3, 8, G[2])
    cv.rect(x + 8, y + 22, 3, 8, G[2])
    cv.rect(x + 2, y + 29, 4, 2, o)
    cv.rect(x + 8, y + 29, 4, 2, o)


def info_panel(cv, x, y, next_in, of=2):
    cv.rrect(x, y, 62, 46, G[9], G[2], 3)
    cv.rect(x + 3, y + 3, 56, 11, G[2])
    for k in range(of):
        px0 = x + 14 + k * 14
        if k < of - next_in:
            cv.rrect(px0, y + 30, 10, 10, RED, RED_D, 2)
        else:
            cv.rrect(px0, y + 30, 10, 10, None, G[5], 2)


def tray(cv, x, y, w, prizes, multiplier=False, faded=False):
    cv.rrect(x, y, w, 28, G[3], G[1], 4)
    cv.rrect(x + 3, y + 3, w - 6, 22, G[5], None, 3)
    cv.rrect(x + 8, y - 8, 54, 10, G[3], G[1], 2)  # the name tab
    px0 = x + 12
    for name, _count in prizes:
        cv.rrect(px0, y + 5, 38, 18, G[8], G[2], 2)
        icon(cv, name, px0 + 10, y + 14, G[1], G[6], G[8])
        px0 += 44
    if multiplier:
        cv.rrect(px0 + 2, y + 5, 40, 18, G[1], G[0], 2)
        icon(cv, 'x2', px0 + 13, y + 14, G[9], G[9])
        for (dx, dy) in ((-1, 3), (41, 4), (40, 19), (0, 18)):
            cv.px(px0 + 2 + dx, y + dy + 2, G[9])


def scene(state):
    cv = Canvas()
    backdrop(cv)
    planks(cv)
    if state == 'a':
        faces = ['item', 'x2', 'energy', 'appetite', 'bust', 'bust']
        face_row(cv, faces, lit=2)
        hiker(cv, 96, 110, HIKER['finn'])
        die(cv, 144, 112, 'energy')
        # dust puffs where it landed
        for (dx, dy) in ((-8, 30), (-11, 27), (44, 28), (47, 25), (-6, 34), (46, 33)):
            cv.rect(144 + dx, 112 + dy, 2, 2, G[8])
        info_panel(cv, 212, 98, next_in=1)
        tray(cv, 62, 150, 196, [('energy', 2), ('appetite', 1), ('resource', 3)], multiplier=True)
    else:
        faces = ['item', 'x2', 'energy', 'wipe', 'bust', 'bust']
        face_row(cv, faces, lit=3)
        # a purple shockwave
        for r, c in ((46, PUR_L), (38, PUR)):
            cv.ellipse(160 - r, 128 - r // 2, 160 + r, 128 + r // 2, outline=c)
        hiker(cv, 96, 110, HIKER['mom'], arm_up=False)
        die(cv, 144, 112, 'wipe', kind='purple')
        info_panel(cv, 212, 98, next_in=2)
        tray(cv, 62, 150, 196, [], multiplier=False)
        # the prizes flying off
        for (x, y, n) in ((50, 124, 'item'), (82, 100, 'energy'), (292, 104, 'morale'), (290, 156, 'resource')):
            icon(cv, n, x, y, PUR_D, PUR_L)
            for k in range(3):
                cv.rect(x + (8 + k * 4) * (1 if x < 160 else -1), y + 2 + k, 3, 1, PUR_L)
    return cv


if __name__ == '__main__':
    for st in ('a', 'b'):
        cv = scene(st)
        cv.save(os.path.join(os.path.dirname(os.path.abspath(__file__)), f'hd_{st}.png'))
    print('ok')
