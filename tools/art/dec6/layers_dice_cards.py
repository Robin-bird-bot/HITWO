"""Renders Hiker Dice's and Raccoon Cards' new looks (50-gallery-mode-fixes-and-new-looks.md, section 10).

    python3 tools/art/dec6/layers_dice_cards.py   # into public/assets/minigames/hiker-dice/ and raccoon-cards/

Standard library only, like layers.py. Each layer is drawn on a fresh 320 x 240
Canvas by the mock-ups' own helpers in hd.py and rc.py, at 1 pixel per scene
unit. The backgrounds are the parts that never change; sprites are cropped to
where the game places them (the boxes below; the game uses the same numbers).
The game draws the rest over them (the faces, pips, card faces, the pot) as
pixel sprites, and all text in SVG. Text is never drawn here.
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
ROOT = os.path.normpath(os.path.join(HERE, '..', '..', '..'))
OUT = os.path.join(ROOT, 'public', 'assets', 'minigames')

from px import Canvas, G, RED, RED_D, RED_L, PUR, PUR_D, PUR_L  # noqa: E402
import hd  # noqa: E402
import rc  # noqa: E402

# Where each cropped sprite sits in the scene: (x, y, w, h).
TRAY_BOX = (62, 142, 196, 36)
DIE_BOX = (144, 104, 39, 39)
SHADOW_BOX = (140, 139, 47, 11)
ROCCO_BOX = (134, 28, 53, 77)
DECK_BOX = (176, 104, 44, 60)
BACK_BOX = (176, 104, 40, 56)
STAMP_BOX = (206, 98, 15, 15)


def cropped(cv, box):
    """The canvas cut to `box`, checking nothing was drawn outside it."""
    x, y, w, h = box
    for j in range(cv.h):
        for i in range(cv.w):
            if cv.pix[j][i] is not None and not (x <= i < x + w and y <= j < y + h):
                raise ValueError(f'pixel ({i}, {j}) is outside {box}')
    return cv.crop(x, y, w, h)


# ── Hiker Dice ───────────────────────────────────────────────────────────────

def dice_bg():
    """The sky, pines and lanterns, the picnic table's planks, the LUCKIER-RISKIER strip and the roll panel."""
    cv = Canvas()
    rc.backdrop(cv)
    hd.planks(cv)
    hd.face_row(cv, [])  # with no faces, only the strip under them
    hd.info_panel(cv, 212, 98, next_in=0, of=0)  # without its pips
    return cv


def dice_tray():
    """The hiker's pot tray and its name tab, empty (drawn over the wipe-out's shockwave)."""
    cv = Canvas()
    hd.tray(cv, 62, 150, 196, [])
    return cropped(cv, TRAY_BOX)


def die_body(kind):
    """hd.die() at the mock-ups' spot, without its shadow and face picture: the die hops off its shadow, and the game draws the face.

    One change: a red die's top pips are dark red, not purple, so purple shows only on the wipe out.
    """
    cv = Canvas()
    x, y, s, d = 144, 112, 30, 8
    front = {'prize': G[9], 'purple': PUR, 'red': RED}[kind]
    top = {'prize': G[8], 'purple': PUR_L, 'red': RED_L}[kind]
    side = {'prize': G[6], 'purple': PUR_D, 'red': RED_D}[kind]
    cv.poly([(x, y), (x + d, y - d), (x + s + d, y - d), (x + s, y)], fill=top, outline=G[1])
    cv.poly([(x + s, y), (x + s + d, y - d), (x + s + d, y + s - d), (x + s, y + s)], fill=side, outline=G[1])
    cv.rrect(x, y, s + 1, s + 1, front, G[1], 3)
    for (dx, dy) in ((12, -4), (20, -4), (16, -6)):
        cv.px(x + dx, y + dy, {'prize': G[5], 'purple': PUR_D, 'red': RED_D}[kind])
    return cropped(cv, DIE_BOX)


def die_shadow():
    """The die's shadow on the table (hd.die()'s first ellipse)."""
    cv = Canvas()
    x, y, s, d = 144, 112, 30, 8
    cv.ellipse(x - 4, y + s - 3, x + s + d + 4, y + s + 7, fill=G[4])
    return cropped(cv, SHADOW_BOX)


# ── Raccoon Cards ────────────────────────────────────────────────────────────

def cards_bg():
    """The backdrop, the felt table, Rocco's speech bubble, IN THE DECK with every pip empty and THE POT with every rung unreached."""
    cv = Canvas()
    rc.backdrop(cv)
    rc.table(cv)
    rc.bubble(cv, 192, 30, 64, 26, 194)
    rc.counter(cv, 6, 26, {})  # the game fills the pips still in the deck
    rc.ladder(cv, 262, 26, -1)  # the game draws each rung's state over it
    return cv


def rocco(mood):
    """Rocco the dealer: visor, bow tie, paws on the table. Smug, or laughing when you're wrong."""
    cv = Canvas()
    rc.rocco(cv, mood=mood)
    return cropped(cv, ROCCO_BOX)


def deck():
    """The paw-print deck, with its depth."""
    cv = Canvas()
    rc.card_back(cv, 176, 104)
    return cropped(cv, DECK_BOX)


def card_back():
    """One card's back, for the flip."""
    cv = Canvas()
    rc.card_back(cv, 176, 104, depth=0)
    return cropped(cv, BACK_BOX)


def stamp():
    """The red badge on a wrong card's corner (rc.scene('b'))."""
    cv = Canvas()
    cv.ellipse(206, 98, 220, 112, fill=RED, outline=RED_D)
    cv.line([(210, 102), (216, 108)], RED_L)
    cv.line([(216, 102), (210, 108)], RED_L)
    return cropped(cv, STAMP_BOX)


# Each layer: (folder under public/assets/minigames/, file name, how to draw it).
LAYERS = [
    ('hiker-dice', 'bg.png', dice_bg),
    ('hiker-dice', 'tray.png', dice_tray),
    ('hiker-dice', 'die-prize.png', lambda: die_body('prize')),
    ('hiker-dice', 'die-red.png', lambda: die_body('red')),
    ('hiker-dice', 'die-purple.png', lambda: die_body('purple')),
    ('hiker-dice', 'die-shadow.png', die_shadow),
    ('raccoon-cards', 'bg.png', cards_bg),
    ('raccoon-cards', 'rocco-smug.png', lambda: rocco('smug')),
    ('raccoon-cards', 'rocco-laugh.png', lambda: rocco('laugh')),
    ('raccoon-cards', 'deck.png', deck),
    ('raccoon-cards', 'card-back.png', card_back),
    ('raccoon-cards', 'stamp.png', stamp),
]


def render_layers():
    for folder, name, draw in LAYERS:
        path = os.path.join(OUT, folder, name)
        draw().save(path)
        print(os.path.relpath(path, ROOT))


if __name__ == '__main__':
    render_layers()
