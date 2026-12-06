"""Renders the Dec 6 pixel art (50-gallery-mode-fixes-and-new-looks.md) to PNGs.

    python3 tools/art/dec6/layers.py             # the game's layers, into public/assets/minigames/
    python3 tools/art/dec6/layers.py scenes DIR  # the mock-ups' full scenes, into DIR, to compare

Standard library only. The scene scripts here are copies of the mock-ups'
(`docs/mockups/dec6/tools/`); `px.py` is a stdlib Canvas with the same API.
Each layer is drawn on a fresh canvas by the scripts' own helpers, so the game
matches the mock-ups pixel for pixel. Text is never drawn here: the game keeps
text in SVG.

Each game's layers can also live in their own `layers_<name>.py` beside this
file, with a `LAYERS` list like the one below: they're found and rendered too.
"""
import glob
import importlib
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
ROOT = os.path.normpath(os.path.join(HERE, '..', '..', '..'))
OUT = os.path.join(ROOT, 'public', 'assets', 'minigames')

from px import Canvas  # noqa: E402
import games  # noqa: E402


def magma_tile():
    """Dodge's hot floor and Floor Is Lava's lava (section 9): the 32 x 32 tile, seamless both ways."""
    tile = games.MAGMA
    n = len(tile)
    cv = Canvas(n, n)
    for y in range(n):
        for x in range(n):
            cv.px(x, y, tile[y][x])
    return cv


# Each layer: (folder under public/assets/minigames/, file name, how to draw it).
LAYERS = [
    ('lava', 'magma.png', magma_tile),
]


def all_layers():
    """This file's layers, then each `layers_<name>.py`'s, in name order."""
    layers = list(LAYERS)
    for path in sorted(glob.glob(os.path.join(HERE, 'layers_*.py'))):
        module = importlib.import_module(os.path.splitext(os.path.basename(path))[0])
        layers += module.LAYERS
    return layers


def render_layers():
    for folder, name, draw in all_layers():
        path = os.path.join(OUT, folder, name)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        draw().save(path)
        print(os.path.relpath(path, ROOT))


def render_scenes(out):
    import cc
    import cc2
    import cliffbike
    import hd
    import rc

    scenes = [
        ('lava', games.floor_is_lava), ('rope', games.rope_swing), ('corral', games.corral),
        ('gauntlet', games.trail_gauntlet), ('hail', games.hailstorm),
        ('cliff', cliffbike.coastal_cliff), ('bike', cliffbike.incoming_bike),
        ('cc_a', lambda: cc.scene('a')), ('cc_b', lambda: cc.scene('b')), ('cc2', cc2.scene),
        ('rc_a', lambda: rc.scene('a')), ('rc_b', lambda: rc.scene('b')),
        ('hd_a', lambda: hd.scene('a')), ('hd_b', lambda: hd.scene('b')),
    ]
    for name, draw in scenes:
        path = os.path.join(out, f'{name}.png')
        draw().save(path)
        print(path)


if __name__ == '__main__':
    if len(sys.argv) > 2 and sys.argv[1] == 'scenes':
        render_scenes(sys.argv[2])
    else:
        render_layers()
