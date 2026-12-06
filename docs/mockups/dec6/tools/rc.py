"""Raccoon Cards mock-up art: two states, 320 x 240, in the GPS greens."""
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from px import Canvas, G, RED, RED_D, RED_L, digits, digits_w

SUITS = {
    'pinecone': ['...a...', '..aba..', '.abcba.', '.acbca.', '.abcba.', '.acbca.', '..aba..', '...a...'],
    'leaf': ['...a...', '..bab..', '.bbabb.', 'bbbabbb', 'bbbabbb', '.bbabb.', '..bab..', '...a...', '...a...'],
    'acorn': ['...a...', '.aaaaa.', 'aacacaa', 'aaaaaaa', '.bbbbb.', '.bbbcb.', '.bbbcb.', '..bbb..', '...b...'],
}
SUIT_C = {'a': G[1], 'b': G[4], 'c': G[7]}
SUIT_BIG = {
    'acorn': ['.....aa.....', '....a.......', '..aaaaaaaa..', '.aacaacaacaa', 'aacaacaacaaa', 'aaaaaaaaaaaa',
              '.bbbbbbbbbb.', '.bbbbbbbcbb.', '.bbbbbbbcbb.', '.bbbbbbcbbb.', '..bbbbbbbb..', '...bbbbbb...',
              '....bbbb....', '.....bb.....'],
}


def backdrop(cv):
    cv.rect(0, 0, 320, 240, G[8])
    # far pines
    import math
    for k, x in enumerate(range(-6, 330, 17)):
        h = 26 + (k * 7) % 14
        base = 92
        for j in range(h):
            half = max(1, (j * 6) // h + (1 if j % 6 > 2 else 0))
            cv.rect(x - half, base - h + j, 2 * half + 1, 1, G[7])
        cv.rect(x, base, 1, 3, G[7])
    cv.rect(0, 92, 320, 4, G[7])
    # lantern string
    pts = []
    for x in range(0, 321, 2):
        y = 24 + int(5 * math.sin(math.pi * ((x % 80) / 80.0)))
        pts.append((x, y))
    for (x, y) in pts:
        cv.px(x, y, G[5])
        cv.px(x + 1, y, G[5])
    for x in range(10, 320, 20):
        y = 24 + int(5 * math.sin(math.pi * ((x % 80) / 80.0)))
        cv.rect(x - 1, y + 1, 3, 1, G[2])
        cv.rrect(x - 2, y + 2, 5, 5, G[9], G[5], 1)


def rocco(cv, cx=160, top=30, mood='smug'):
    fur, furd, light, mask = G[5], G[3], G[9], G[1]
    # body: vest over shirt
    cv.rrect(cx - 26, top + 40, 52, 34, G[2], G[1], 6)
    cv.poly([(cx - 8, top + 40), (cx + 8, top + 40), (cx, top + 56)], fill=G[8])
    cv.rect(cx - 4, top + 41, 9, 3, RED_D if False else G[0])  # bow tie knot band
    cv.poly([(cx - 7, top + 40), (cx - 1, top + 43), (cx - 7, top + 46)], fill=G[0])
    cv.poly([(cx + 7, top + 40), (cx + 1, top + 43), (cx + 7, top + 46)], fill=G[0])
    for yy in (top + 50, top + 56, top + 62):
        cv.px(cx - 10, yy, G[6])
        cv.px(cx + 10, yy, G[6])
    # ears
    for s in (-1, 1):
        ex = cx + s * 16
        cv.poly([(ex - 6, top + 10), (ex + s * 3, top - 2), (ex + 6, top + 10)], fill=fur, outline=G[1])
        cv.poly([(ex - 3, top + 9), (ex + s * 2, top + 2), (ex + 3, top + 9)], fill=G[2])
    # head
    cv.ellipse(cx - 23, top + 2, cx + 23, top + 42, fill=fur, outline=G[1])
    # cheek tufts
    for s in (-1, 1):
        for k, (dx, dy) in enumerate([(23, 22), (25, 25), (23, 28), (24, 31)]):
            cv.px(cx + s * dx, top + dy, fur)
            cv.px(cx + s * (dx + 1), top + dy, G[1])
    # dealer's visor
    cv.rect(cx - 20, top + 9, 41, 3, G[2])
    cv.poly([(cx - 24, top + 12), (cx + 24, top + 12), (cx + 20, top + 17), (cx - 20, top + 17)], fill=G[6], outline=G[3])
    cv.dither(cx - 19, top + 13, 39, 3, G[7])
    # brows
    for s in (-1, 1):
        cv.rect(cx + s * 12 - 4, top + 19, 8, 1, light)
    # mask
    cv.poly([(cx - 21, top + 22), (cx - 4, top + 21), (cx, top + 24), (cx + 4, top + 21), (cx + 21, top + 22),
             (cx + 19, top + 29), (cx + 8, top + 30), (cx, top + 27), (cx - 8, top + 30), (cx - 19, top + 29)], fill=mask)
    # eyes
    for s in (-1, 1):
        ex = cx + s * 11
        if mood == 'laugh':
            cv.rect(ex - 3, top + 25, 7, 1, light)
            cv.px(ex - 4, top + 26, light)
            cv.px(ex + 4, top + 26, light)
        else:
            cv.rect(ex - 3, top + 24, 7, 4, light)
            cv.rect(ex - 3, top + 24, 7, 1, mask)  # half-lidded
            cv.rect(ex + (0 if s < 0 else -1), top + 25, 2, 3, G[0])
            cv.px(ex + (1 if s < 0 else 0), top + 25, light)
    # muzzle
    cv.ellipse(cx - 9, top + 28, cx + 9, top + 40, fill=light, outline=None)
    cv.rect(cx - 2, top + 29, 5, 3, G[0])
    cv.px(cx - 1, top + 29, G[6])
    if mood == 'laugh':
        cv.ellipse(cx - 5, top + 33, cx + 5, top + 40, fill=G[1])
        cv.rect(cx - 3, top + 33, 7, 1, light)
        cv.rect(cx - 2, top + 37, 5, 2, G[6])
    else:
        cv.line([(cx, top + 32), (cx, top + 34)], G[2])
        cv.line([(cx - 5, top + 35), (cx, top + 35), (cx + 6, top + 33)], G[2])
        cv.px(cx + 6, top + 32, G[2])
    # paws on the table
    for s, dx in ((-1, -20), (1, 20)):
        px0 = cx + dx - 6
        cv.ellipse(px0, top + 66, px0 + 12, top + 74, fill=fur, outline=G[1])
        for k in range(3):
            cv.px(px0 + 3 + k * 3, top + 70, G[2])
            cv.px(px0 + 3 + k * 3, top + 71, G[2])


def table(cv, y0=96, y1=186):
    cv.rrect(30, y0, 260, y1 - y0, G[2], G[0], 10)
    cv.rrect(34, y0 + 3, 252, y1 - y0 - 6, G[4], G[1], 8)
    # stitching
    for x in range(44, 276, 4):
        cv.rect(x, y0 + 7, 2, 1, G[6])
        cv.rect(x, y1 - 8, 2, 1, G[6])
    for y in range(y0 + 11, y1 - 9, 4):
        cv.rect(39, y, 1, 2, G[6])
        cv.rect(280, y, 1, 2, G[6])
    # felt texture
    for j in range(y0 + 10, y1 - 10, 3):
        for i in range(42 + (j % 6), 278, 9):
            cv.px(i, j, G[5])


def card_face(cv, x, y, value, suit, w=40, h=56, edge=None):
    edge = edge or G[1]
    cv.rect(x + 2, y + h, w - 2, 2, G[2])  # shadow
    cv.rrect(x, y, w, h, G[9], edge, 4)
    if edge != G[1]:
        cv.rrect(x + 1, y + 1, w - 2, h - 2, None, edge, 3)
    cv.rrect(x + 3, y + 3, w - 6, h - 6, None, G[8], 2)
    s = str(value)
    digits(cv, s, x + 5, y + 5, G[1])
    cv.sprite(SUITS[suit], SUIT_C, x + 4, y + 12)
    digits(cv, s, x + w - 5 - digits_w(s), y + h - 10, G[1])
    sw = digits_w(s, big=True, scale=2)
    digits(cv, s, x + (w - sw) // 2, y + 18, G[1], big=True, scale=2)
    cv.sprite(SUITS[suit], SUIT_C, x + w - 11, y + h - 22)


def card_back(cv, x, y, w=40, h=56, depth=4):
    for k in range(depth, 0, -1):
        cv.rrect(x + k, y + k, w, h, G[2], G[1], 4)
    cv.rrect(x, y, w, h, G[3], G[1], 4)
    cv.rrect(x + 3, y + 3, w - 6, h - 6, None, G[6], 2)
    for j in range(y + 6, y + h - 6, 6):
        for i in range(x + 6 + ((j - y) // 6 % 2) * 3, x + w - 6, 6):
            cv.px(i, j, G[5])
    paw = ['.aa...aa.', '.aa...aa.', '....a....', 'aa.aaa.aa', 'aa.aaa.aa', '..aaaaa..', '.aaaaaaa.', '.aaaaaaa.', '..aaaaa..']
    cv.rrect(x + w // 2 - 8, y + h // 2 - 8, 17, 17, G[3], None, 3)
    cv.sprite(paw, {'a': G[7]}, x + w // 2 - 4, y + h // 2 - 4)


def mini_card(cv, x, y, value, mark=None):
    cv.rrect(x, y, 13, 17, G[9], RED if mark == 'wrong' else G[1], 2)
    if mark == 'wrong':
        cv.rrect(x + 1, y + 1, 11, 15, None, RED, 1)
    s = str(value)
    digits(cv, s, x + (13 - digits_w(s)) // 2, y + 6, G[1])


ARROW_UP = ['..a..', '.aaa.', 'aaaaa']
ARROW_DN = ['aaaaa', '.aaa.', '..a..']
BIG_UP = ['...a...', '..aaa..', '.aaaaa.', 'aaaaaaa', '..aaa..', '..aaa..']
BIG_DN = ['..aaa..', '..aaa..', 'aaaaaaa', '.aaaaa.', '..aaa..', '...a...']


def history(cv, cards, cx, y, marks):
    total = len(cards) * 13 + (len(cards) - 1) * 9
    x = cx - total // 2
    for k, v in enumerate(cards):
        wrong = k == len(cards) - 1 and len(marks) >= len(cards)
        mini_card(cv, x, y, v, 'wrong' if wrong else None)
        if k < len(cards) - 1:
            m = marks[k]
            spr = ARROW_UP if m.startswith('up') else ARROW_DN
            cv.sprite(spr, {'a': RED if m.endswith('x') else G[9]}, x + 15, y + 7)
        x += 22


ICONS = {
    'pouch': ['..........', '..........', '..........', '..a....a..', '...aaaa...', '..abbbba..', '.abbccbba.',
              '.abbbbbba.', '..aaaaaa..'],
    'sack': ['..a....a..', '...aaaa...', '...abba...', '..abbbba..', '.abbbbbba.', 'abbbccbbba', 'abbccccbba',
             'abbbccbbba', '.abbbbbba.', '..aaaaaa..'],
    'chest': ['.aaaaaaaa.', 'abbbbbbbba', 'abbbbbbbba', 'aaaaccaaaa', 'abbbccbbba', 'abbbbbbbba', 'abbbbbbbba',
              'aaaaaaaaaa'],
}


def ladder(cv, x, y, step, lost=False):
    cv.rrect(x, y, 52, 128, G[9], G[2], 3)
    cv.rect(x + 3, y + 3, 46, 11, G[2])  # title band
    rows = [('pouch', 'SMALL'), ('sack', 'MEDIUM'), ('chest', 'BIG'), ('chest2', 'DOUBLE')]
    for k, (ic, _) in enumerate(rows):
        ry = y + 100 - k * 27
        reached = step > k
        cur = step == k + 1
        nxt = step == k
        fill = G[3] if reached else G[8]
        if lost and reached:
            fill = RED_D
        cv.rrect(x + 4, ry, 44, 24, fill, G[1] if (reached or nxt) else G[6], 2)
        a, b, c = (G[9], G[7], G[9]) if reached else (G[5], G[7], G[6])
        if lost and reached:
            a, b, c = (RED_L, RED, RED_L)
        if ic == 'chest2':
            cv.sprite(ICONS['chest'], {'a': a, 'b': b, 'c': c}, x + 7, ry + 3)
            cv.sprite(ICONS['chest'], {'a': a, 'b': b, 'c': c}, x + 11, ry + 9)
        else:
            cv.sprite(ICONS[ic], {'a': a, 'b': b, 'c': c}, x + 8, ry + 6)
        if cur and not lost:
            # the marker arrow, pointing in from the left edge
            cv.sprite(['a..', 'aa.', 'aaa', 'aa.', 'a..'], {'a': G[1]}, x - 4, ry + 9)
        if nxt and not lost:
            cv.dither(x + 5, ry + 1, 42, 1, G[1])
            cv.dither(x + 5, ry + 22, 42, 1, G[1])
    if lost:
        # a red cross over the whole ladder's won rungs
        for k in range(0, 100):
            pass


def counter(cv, x, y, left):
    """The cards-left panel: for 1-10, three pips each (filled while still in the deck)."""
    cv.rrect(x, y, 46, 128, G[9], G[2], 3)
    cv.rect(x + 3, y + 3, 40, 11, G[2])
    for v in range(1, 11):
        ry = y + 17 + (v - 1) * 11
        s = str(v)
        digits(cv, s, x + 5 + (7 - digits_w(s)), ry + 2, G[1])
        for p in range(3):
            px0 = x + 18 + p * 8
            if p < left.get(v, 0):
                cv.rrect(px0, ry + 1, 6, 7, G[3], G[1], 1)
            else:
                cv.rrect(px0, ry + 1, 6, 7, None, G[6], 1)


def bubble(cv, x, y, w, h, tail_x):
    cv.rrect(x, y, w, h, G[9], G[1], 4)
    cv.poly([(tail_x, y + h - 1), (tail_x - 8, y + h + 6), (tail_x - 2, y + h - 1)], fill=G[9])
    cv.line([(tail_x, y + h - 1), (tail_x - 8, y + h + 6)], G[1])
    cv.line([(tail_x - 8, y + h + 6), (tail_x - 3, y + h - 1)], G[1])


def scene(state):
    cv = Canvas()
    backdrop(cv)
    table(cv)
    lost = state == 'b'
    rocco(cv, mood='laugh' if lost else 'smug')
    bubble(cv, 192, 30, 64, 26, 194)
    # left: cards still in the deck. Drawn so far: 4, 9, 7 (and the 1 of pinecones from the start isn't counted)
    left = {v: 3 for v in range(1, 11)}
    for v in (4, 9, 7):
        left[v] -= 1
    if lost:
        left[9] -= 1
    counter(cv, 6, 26, left)
    ladder(cv, 262, 26, 2, lost=lost)
    # the cards
    card_face(cv, 104, 104, 7, 'acorn')
    if lost:
        card_face(cv, 176, 104, 9, 'leaf', edge=RED)
        # the stamp: a red badge on the corner, the card still readable
        cv.ellipse(206, 98, 220, 112, fill=RED, outline=RED_D)
        cv.line([(210, 102), (216, 108)], RED_L)
        cv.line([(216, 102), (210, 108)], RED_L)
    else:
        card_back(cv, 176, 104)
    # between the cards: the choice
    if lost:
        cv.sprite(BIG_DN, {'a': G[9]}, 154, 128)
    else:
        cv.sprite(BIG_UP, {'a': G[9]}, 154, 116)
        cv.sprite(BIG_DN, {'a': G[9]}, 154, 140)
        cv.rect(157, 124, 1, 15, G[6])
    if lost:
        history(cv, [4, 9, 7, 9], 160, 165, ['up', 'down', 'downx', 'x'])
    else:
        history(cv, [4, 9, 7], 160, 165, ['up', 'down'])
    return cv


if __name__ == '__main__':
    for st in ('a', 'b'):
        cv = scene(st)
        cv.save(os.path.join(os.path.dirname(os.path.abspath(__file__)), f'rc_{st}.png'))
    print('ok')
