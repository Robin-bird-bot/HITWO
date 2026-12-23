"""The Woods Monster's entrance sprites (spec 84, section 2.4), from the Dodge art.

Run from the repo root: python3 tools/woods-monster/sprites.py, then body.py, then tomes.py.
"""
import os
from PIL import Image, ImageDraw
import random

SRC = 'public/assets/minigames/dodge/'
OUT = 'public/assets/woods-monster/'
LINE = (211, 223, 175, 255)   # g9, the light sprites' green
DARK = (14, 20, 13, 255)      # under g0
RED = (229, 98, 74, 255)      # the rune red, brighter than #C8423A on black
DARKLINE = (29, 41, 24)

LIGHT = (186, 201, 149, 255)  # g8, the screen's green, showing through him

def dark_red(im):
    im = im.convert('RGBA')
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a:
                px[x, y] = DARK if (r, g, b) == DARKLINE else RED
    return im

def rim(im):
    """A 1-pixel rim of the screen's light green around him, so he reads on a dark screen."""
    pad = Image.new('RGBA', (im.width + 2, im.height + 2), (0, 0, 0, 0))
    pad.alpha_composite(im, (1, 1))
    px = pad.load()
    solid = [[px[x, y][3] > 0 for x in range(pad.width)] for y in range(pad.height)]
    for y in range(pad.height):
        for x in range(pad.width):
            if solid[y][x]:
                continue
            if any(0 <= x + dx < pad.width and 0 <= y + dy < pad.height and solid[y + dy][x + dx]
                   for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                px[x, y] = LINE
    return pad

def head(name):
    im = dark_red(Image.open(SRC + 'portraits/solid-red/' + name))
    px = im.load()
    # Inside the head, the screen's green shows through (his eyes, as in Dodge).
    for y in range(15, 43):
        xs = [x for x in range(im.width) if px[x, y][3] > 0]
        if not xs:
            continue
        for x in range(min(xs), max(xs) + 1):
            if px[x, y][3] == 0:
                px[x, y] = LIGHT
    return rim(im)

os.makedirs(OUT, exist_ok=True)
head('woods-monster.png').save(OUT + 'head.png')
head('woods-monster-blink.png').save(OUT + 'head-blink.png')

# The hands, pointing left (rotated 90 degrees clockwise): dark, with the rim.
for src, dst in [('monster-hand.png', 'hand-open.png'), ('monster-hand-grab.png', 'hand-grab.png')]:
    rim(dark_red(Image.open(SRC + src)).rotate(-90, expand=True)).save(OUT + dst)

# The arm that takes the card: a gnarled limb, wrist on the left, off the screen on the right.
AW, AH = 124, 40
arm = Image.new('RGBA', (AW, AH), (0, 0, 0, 0))
a = ImageDraw.Draw(arm)
path = [(0, 12), (14, 10), (30, 7), (46, 5), (60, 7), (76, 14), (92, 22), (108, 30), (123, 37)]
a.line(path, fill=DARK, width=5, joint='curve')
# Knots: a little thicker at the elbow and the wrist.
a.ellipse([56, 2, 66, 12], fill=DARK)
a.ellipse([0, 8, 7, 16], fill=DARK)
# Twig spurs.
a.line([(40, 6), (38, 1)], fill=DARK, width=1)
a.line([(84, 18), (86, 12), (90, 10)], fill=DARK, width=1)
arm = rim(arm)
# Bark lines along it.
ad = ImageDraw.Draw(arm)
for (x0, y0, x1, y1) in [(18, 11, 26, 9), (48, 6, 54, 6), (70, 13, 78, 17), (96, 25, 102, 28)]:
    ad.line([(x0 + 1, y0 + 1), (x1 + 1, y1 + 1)], fill=LIGHT, width=1)
arm.save(OUT + 'arm.png')
