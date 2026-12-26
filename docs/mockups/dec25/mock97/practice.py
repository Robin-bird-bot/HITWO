"""Spec 97 section 4: who's ready during a practice, and watching one.
python3 practice.py <94-practice-playing.png> <out-ready.png> <out-watching.png>"""
import sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter

src, out_a, out_b = sys.argv[1:4]
F = 'edit-undo.ttf'
STRIP = (29, 41, 24, 255)
GOLD = (233, 180, 76, 255)
PALE = (207, 224, 168, 255)
DARKTXT = (29, 41, 24, 255)
BEZEL = (28, 32, 30, 255)
ORANGE = (226, 104, 60, 255)
BLUE = (74, 143, 212, 255)


def f(px):
    return ImageFont.truetype(F, px)


def spaced(d, x, y, s, px, fill, sp):
    for ch in s:
        d.text((x, y), ch, font=f(px), fill=fill)
        x += d.textlength(ch, font=f(px)) + sp
    return x


def width(d, s, px, sp):
    return sum(d.textlength(ch, font=f(px)) + sp for ch in s) - sp


def strip(d, x0, x1):
    d.rectangle([x0, 82, x1, 116], fill=STRIP)
    d.line([(x0, 117), (x1, 117)], fill=(16, 24, 13, 255), width=2)


def dot(d, x, y, col, r=8):
    d.ellipse([x - r, y - r, x + r, y + r], fill=col, outline=(16, 24, 13, 255), width=2)


def players(d, rows, note):
    """The strip at the top right: one line per other player."""
    x1 = 1440
    w = 26 + max(width(d, n + '  ' + s, 13, 3) for n, s, _ in rows) + 24
    x0 = int(x1 - w)
    h = 14 + 26 * len(rows)
    d.rectangle([x0, 82, x1, 82 + h], fill=STRIP)
    d.line([(x0, 83 + h), (x1, 83 + h)], fill=(16, 24, 13, 255), width=2)
    for i, (name, status, col) in enumerate(rows):
        y = 92 + i * 26
        dot(d, x0 + 18, y + 7, col, 7)
        xe = spaced(d, x0 + 34, y + 1, name, 13, PALE, 3)
        spaced(d, xe + 12, y + 1, status, 13, GOLD if status == 'READY' else (150, 170, 120, 255), 3)
    if note:
        spaced(d, x1 - width(d, note, 12, 3), 82 + h + 12, note, 12, DARKTXT, 3)


# A: Wyatt practicing. Mom is ready, and watching.
im = Image.open(src).convert('RGBA')
d = ImageDraw.Draw(im, 'RGBA')
strip(d, 330, 760)
spaced(d, 345, 91, 'PRACTICE', 16, GOLD, 2)
x = spaced(d, 450, 93, '· NOTHING COUNTS', 11, PALE, 2)
x = spaced(d, x + 10, 93, '· ', 11, PALE, 2)
dot(d, x + 8, 99, BLUE, 6)
spaced(d, x + 20, 93, 'MOM IS WATCHING', 11, PALE, 2)
players(d, [('MOM', 'READY', BLUE)], 'EVERYONE ELSE IS READY')
# the EXIT button pulses
glow = Image.new('RGBA', im.size, (0, 0, 0, 0))
g = ImageDraw.Draw(glow)
g.rounded_rectangle([98, 648, 185, 732], 16, fill=(233, 180, 76, 110))
glow = glow.filter(ImageFilter.GaussianBlur(8))
im = Image.alpha_composite(im, glow)
d = ImageDraw.Draw(im, 'RGBA')
d.rounded_rectangle([110, 660, 173, 720], 9, fill=(43, 48, 45, 255), outline=GOLD, width=3)
d.rounded_rectangle([103, 653, 180, 727], 13, outline=(233, 180, 76, 120), width=2)
im.convert('RGB').save(out_a)

# B: Mom's TrailMate, watching Wyatt's practice.
im = Image.open(src).convert('RGBA')
d = ImageDraw.Draw(im, 'RGBA')
strip(d, 330, 760)
x = spaced(d, 345, 91, 'WATCHING', 16, GOLD, 2)
x = spaced(d, x + 12, 91, 'WYATT', 16, ORANGE, 2)
spaced(d, x, 91, "'S PRACTICE", 16, GOLD, 2)
players(d, [('WYATT', 'PRACTICING', ORANGE)], None)
# RESTART is off while watching; the bottom button is BACK
d.rectangle([96, 278, 190, 370], fill=BEZEL)
d.rounded_rectangle([110, 282, 173, 342], 9, fill=(38, 43, 40, 255), outline=(70, 74, 70, 255), width=3)
d.rectangle([96, 726, 190, 752], fill=BEZEL)
spaced(d, 141 - width(d, 'BACK', 12, 3) / 2, 732, 'BACK', 12, GOLD, 3)
im.convert('RGB').save(out_b)
