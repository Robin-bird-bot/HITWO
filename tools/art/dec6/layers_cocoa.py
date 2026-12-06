"""Renders Cocoa Counter's layers (50-gallery-mode-fixes-and-new-looks.md, sections 6 and 10) to PNGs.

    python3 tools/art/dec6/layers_cocoa.py   # into public/assets/minigames/cocoa-counter/

Standard library only, like `layers.py`: the mock-ups' own drawing code
(`cc.py` and `cc2.py`, copies of `docs/mockups/dec6/tools/`) on the stdlib
`px.py` Canvas, one pixel to a scene unit (the scene is 320 x 240). Only what
stands still is here: the room, a counter, and each kind's pot (with cocoa in
it, and empty). Patrons, mugs, the kinds' symbols, wish bubbles, the TRAY and
MISSES panels, the pots' pips and steam and the hiker are drawn by the game
(`src/ui/minigames/cocoaCounter/`), and text stays SVG text.
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
ROOT = os.path.normpath(os.path.join(HERE, '..', '..', '..'))
OUT = os.path.join(ROOT, 'public', 'assets', 'minigames')

from px import Canvas, G  # noqa: E402
import cc  # noqa: E402
import cc2  # noqa: E402

# The counters' ends (cc.counter's x0 and x1): a counter is x1 - x0 + 3 wide with its end cap.
COUNTER_X0 = 34
COUNTER_X1 = 250


def room():
    """The lodge, as in cc2.scene: the log wall with the sign and string lights (the window covered
    where the TRAY panel goes), the door on the left, and the aisle's checkered floor on the right."""
    cv = Canvas()
    cc.wall(cv)
    for y in range(20, 46):
        for x in range(60, 116):
            cv.px(x, y, G[6] if (y - 20) % 7 else G[5])
    cc.door(cv)
    cv.rect(253, 44, 67, 152, G[7])
    for y in range(48, 196, 8):
        for x in range(254 + (y // 8 % 2) * 8, 320, 16):
            cv.rect(x, y, 8, 8, G[8])
    return cv


def counter():
    """One counter with its end cap, 219 x 14: its top at y 1 (the game puts it at x 34, y - 1)."""
    w = COUNTER_X1 - COUNTER_X0
    cv = Canvas(w + 3, 14)
    cc.counter(cv, 1, x0=0, x1=w)
    return cv


def pot(kind, full):
    """A kind's pot on its stove, 27 x 23, with cocoa in it or empty (no pips or steam: the game draws them)."""
    def draw():
        cv = Canvas(27, 23)
        cc2.pot(cv, 0, 0, kind, 1 if full else 0, cap=0)
        return cv
    return draw


# The kinds in the game's order (section 6.2): Classic, Marshmallow, Mint, Peppermint.
KINDS = ['classic', 'marsh', 'mint', 'pepper']

# Each layer: (folder under public/assets/minigames/, file name, how to draw it).
LAYERS = [
    ('cocoa-counter', 'room.png', room),
    ('cocoa-counter', 'counter.png', counter),
] + [
    ('cocoa-counter', f'pot-{kind}{"" if full else "-empty"}.png', pot(kind, full))
    for kind in KINDS
    for full in (True, False)
]


def render_layers():
    for folder, name, draw in LAYERS:
        path = os.path.join(OUT, folder, name)
        draw().save(path)
        print(os.path.relpath(path, ROOT))


if __name__ == '__main__':
    render_layers()
