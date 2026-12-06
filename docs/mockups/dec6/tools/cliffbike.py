"""Coastal Cliff and Incoming Bike! mock-up art (320 x 240)."""
import math
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from px import Canvas, G, RED, RED_D, RED_L, HIKER
from hd import hiker
from games import pine

HEART = ['.aa.aa.', 'abbabba', 'abbbbba', '.abbba.', '..aba..', '...a...']


def coastal_cliff():
    cv = Canvas()
    cv.rect(0, 0, 320, 240, G[9])
    cv.rect(0, 60, 320, 50, G[8])
    # clouds
    for (x, y, w) in ((30, 34, 40), (150, 28, 54), (250, 40, 36)):
        cv.ellipse(x, y, x + w, y + 10, fill=G[8])
        cv.ellipse(x + 8, y - 4, x + w - 10, y + 6, fill=G[8])
    # sun
    cv.ellipse(268, 24, 290, 46, fill=G[8], outline=G[7])
    # far sea stacks
    for (x, w, h) in ((60, 18, 30), (84, 10, 18), (210, 26, 40), (240, 10, 16)):
        cv.poly([(x, 112), (x + 3, 112 - h), (x + w - 4, 112 - h - 3), (x + w, 112)], fill=G[7])
    # the sea
    cv.rect(0, 110, 320, 90, G[6])
    for y in range(114, 200, 6):
        for x in range((y * 13) % 19, 320, 24):
            cv.rect(x, y, 7, 1, G[7])
            cv.px(x + 2, y - 1, G[8])
    # gulls
    for (x, y) in ((110, 50), (122, 46), (190, 60)):
        cv.sprite(['a...a', '.a.a.', '..a..'], {'a': G[3]}, x, y)
    # the near cliff, where the hiker runs
    cv.poly([(0, 124), (196, 124), (204, 132), (200, 150), (206, 170), (198, 200), (0, 200)], fill=G[3])
    for y in range(132, 200, 7):
        cv.line([(0, y), (196 - (y % 3), y)], G[2])
    for x in range(10, 190, 23):
        cv.rect(x, 140 + (x % 4) * 9, 6, 2, G[4])
    for (x, y) in ((30, 150), (70, 166), (120, 144), (160, 178), (48, 186), (140, 160)):
        cv.line([(x, y), (x + 4, y + 5), (x + 2, y + 9)], G[2])
    cv.dither(0, 125, 196, 3, G[5])
    cv.rect(0, 120, 198, 5, G[4])
    for x in range(0, 198, 3):
        cv.rect(x, 117 + (x % 2), 1, 3, G[5])
    # the far cliff, to land on
    cv.poly([(252, 132), (320, 132), (320, 200), (248, 200), (256, 170), (250, 150)], fill=G[3])
    for y in range(140, 200, 7):
        cv.line([(256, y), (320, y)], G[2])
    cv.rect(252, 128, 68, 5, G[4])
    for x in range(252, 320, 3):
        cv.rect(x, 125 + (x % 2), 1, 3, G[5])
    # spray at the cliffs' feet
    for (x, y) in ((206, 190), (212, 186), (218, 192), (244, 188), (238, 184)):
        cv.rect(x, y, 3, 2, G[9])
    # the rock to trip on
    cv.poly([(150, 120), (154, 113), (162, 111), (167, 116), (168, 120)], fill=G[2], outline=G[1])
    cv.px(158, 114, G[4])
    # the hiker, running, with speed lines
    hiker(cv, 112, 88, HIKER['finn'], arm_up=False)
    for k in range(4):
        cv.rect(88 - k * 4, 96 + k * 5, 14 - k * 2, 1, G[6])
    for (dx, dy) in ((-4, 30), (-8, 29), (-11, 31)):
        cv.rect(112 + dx, 88 + dy, 2, 2, G[7])
    # the jump key, with its closing ring
    cv.ellipse(108, 52, 132, 76, outline=G[1])
    cv.ellipse(111, 55, 129, 73, outline=G[5])
    cv.rrect(113, 57, 14, 14, G[9], G[1], 3)
    cv.sprite(['..a..', '.aaa.', 'a.a.a', '..a..', '..a..'], {'a': G[1]}, 118, 61)
    # the speed gauge
    cv.rrect(298, 36, 12, 70, G[9], G[1], 3)
    for k in range(10):
        cv.rect(301, 100 - k * 6, 6, 4, G[3] if k < 7 else G[7])
    return cv


BIKER = ['....aaaa....', '...abbbba...', '...accccа...'.replace('а', 'a'), '....acca....', 'aaaaaaaaaaaa',
         '.a.addda.a..', '...addda....', '...addda....', '...aeeea....', '....aea.....', '....aea.....',
         '....afa.....', '...affffa...', '...affffa...', '...affffa...', '....afa.....', '....aaa.....']


def biker(cv, x, y, s, helmet):
    cv.sprite(BIKER, {'a': G[1], 'b': helmet, 'c': '#E8C9A0', 'd': G[5], 'e': G[3], 'f': G[2]}, x, y, scale=s)


def incoming_bike():
    cv = Canvas()
    cv.rect(0, 0, 320, 240, G[8])
    # far hills
    cv.poly([(0, 62), (60, 44), (120, 58), (180, 40), (250, 56), (320, 46), (320, 70), (0, 70)], fill=G[7])
    # the woods on both sides, rows getting bigger toward us
    cv.rect(0, 64, 320, 136, G[6])
    for row, (base, h, gap) in enumerate(((72, 12, 9), (92, 18, 13), (124, 28, 19), (170, 44, 29))):
        for side in (-1, 1):
            for k in range(6):
                x = 160 + side * (26 + row * 28 + k * gap)
                if 0 <= x <= 320:
                    pine(cv, x, base, h, G[4] if row % 2 else G[3])
    # the trail, toward a far point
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
    # a far biker and a near one, with dust
    biker(cv, 154, 76, 1, G[5])
    for k in range(3):
        cv.px(160 + k * 2 - 2, 94 + k, G[7])
    biker(cv, 132, 104, 2, G[4])
    for (dx, dy) in ((-6, 32), (26, 32), (-10, 28), (30, 28), (-3, 35), (24, 35)):
        cv.rect(132 + dx, 104 + dy, 3, 2, G[9])
    # its key bubble and the ring closing on it
    cv.ellipse(130, 72, 158, 100, outline=G[1])
    cv.ellipse(134, 76, 154, 96, outline=G[1])
    cv.rrect(136, 78, 16, 16, G[9], G[1], 3)
    # the hiker on the trail, from behind
    cv.ellipse(150, 186, 172, 192, fill=G[7])
    hiker(cv, 154, 158, HIKER['finn'], arm_up=False)
    # hearts
    for k in range(3):
        cv.sprite(HEART, {'a': RED_D if k < 2 else G[4], 'b': RED if k < 2 else G[7]}, 282 + k * 10, 24)
    return cv


if __name__ == '__main__':
    for name, fn in (('cliff', coastal_cliff), ('bike', incoming_bike)):
        cv = fn()
        cv.save(os.path.join(os.path.dirname(os.path.abspath(__file__)), f'{name}.png'))
    print('ok')
