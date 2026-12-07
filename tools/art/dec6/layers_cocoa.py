"""Renders Cocoa Counter's layers (50-gallery-mode-fixes-and-new-looks.md, sections 6 and 10; the kitchen
and its brewers are 52-gallery-dodge-biome-games-and-muffin.md, section 7) to PNGs.

    python3 tools/art/dec6/layers_cocoa.py   # into public/assets/minigames/cocoa-counter/

Standard library only, like `layers.py`: the mock-ups' own drawing code
(`cc.py` and `cc2.py`, copies of `docs/mockups/dec6/tools/`) on the stdlib
`px.py` Canvas, one pixel to a scene unit (the scene is 320 x 240). Only what
stands still is here: the room, a counter, and a brewer (the look of
`docs/mockups/dec6-evening/cocoa-counter.png`). Patrons, mugs, the kinds'
symbols, wish bubbles, the TRAY and MISSES panels, the brewers' symbols,
lights, steam and rings, and the hiker are drawn by the game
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

# The counters' ends (cc.counter's x0 and x1): a counter is x1 - x0 + 3 wide with its end cap.
# They end at the kitchen's rail (the game's END).
COUNTER_X0 = 34
COUNTER_X1 = 200
# The kitchen's floor starts just past the rail.
KITCHEN_X = COUNTER_X1 + 3
# A brewer (the game's BREWER_W and BREWER_H).
BREWER_W = 29
BREWER_H = 28


def room():
    """The lodge, as in cc2.scene: the log wall with the sign and string lights (the window covered
    where the TRAY panel goes) and the door on the left; the rail, and the kitchen's checkered floor
    right of it (section 7)."""
    cv = Canvas()
    cc.wall(cv)
    for y in range(20, 46):
        for x in range(60, 116):
            cv.px(x, y, G[6] if (y - 20) % 7 else G[5])
    cc.door(cv)
    cv.rect(KITCHEN_X, 44, 320 - KITCHEN_X, 152, G[7])
    for y in range(48, 196, 8):
        for x in range(KITCHEN_X + 1 + (y // 8 % 2) * 8, 320, 16):
            cv.rect(x, y, 8, 8, G[8])
    # The rail between the counters and the kitchen.
    cv.rect(COUNTER_X1, 44, 3, 152, G[2])
    cv.rect(COUNTER_X1, 44, 1, 152, G[1])
    return cv


def counter():
    """One counter with its end cap, 219 x 14: its top at y 1 (the game puts it at x 34, y - 1)."""
    w = COUNTER_X1 - COUNTER_X0
    cv = Canvas(w + 3, 14)
    cc.counter(cv, 1, x0=0, x1=w)
    return cv


def brewer():
    """A brewer, 29 x 28 (the mock-up's): a dark box with a plaque up top for the kind's symbol, a
    spout and its drip tray, and the slot along the bottom where the game lights a light per mug."""
    cv = Canvas(BREWER_W, BREWER_H)
    cv.rrect(0, 0, BREWER_W, BREWER_H, G[1], G[0], 3)
    cv.rect(3, 1, BREWER_W - 6, 1, G[2])
    # the plaque (the symbol goes at 11, 5)
    cv.rrect(9, 3, 11, 11, G[8], G[0], 2)
    # the spout and the drip tray
    cv.rect(13, 14, 3, 4, G[3])
    cv.rect(13, 18, 3, 1, G[2])
    cv.rect(9, 20, 11, 1, G[2])
    # the lights' slot (the game draws the lights at 4..24, 23..24)
    cv.rect(3, 22, BREWER_W - 6, 4, G[0])
    return cv


# Each layer: (folder under public/assets/minigames/, file name, how to draw it).
LAYERS = [
    ('cocoa-counter', 'room.png', room),
    ('cocoa-counter', 'counter.png', counter),
    ('cocoa-counter', 'brewer.png', brewer),
]


def render_layers():
    for folder, name, draw in LAYERS:
        path = os.path.join(OUT, folder, name)
        draw().save(path)
        print(os.path.relpath(path, ROOT))


if __name__ == '__main__':
    render_layers()
