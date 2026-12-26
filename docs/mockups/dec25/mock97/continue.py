"""Spec 97 section 3.2: the end screen's CONTINUE button, over a screenshot.
python3 continue.py <end-shot.png> <out-button.png> <out-waiting.png>"""
import sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter

src, out_a, out_b = sys.argv[1:4]
F = 'edit-undo.ttf'


def f(px):
    return ImageFont.truetype(F, px)


def spaced_w(d, s, px, sp):
    return sum(d.textlength(ch, font=f(px)) + sp for ch in s) - sp


def spaced(d, cx, y, s, px, fill, sp):
    x = cx - spaced_w(d, s, px, sp) / 2
    for ch in s:
        d.text((x, y), ch, font=f(px), fill=fill)
        x += d.textlength(ch, font=f(px)) + sp


def base():
    im = Image.open(src).convert('RGBA')
    # Cover TAP TO CONTINUE with the rows just above it (the screen's bands run up and down).
    im.paste(im.crop((640, 700, 900, 730)), (640, 735))
    return im


CX = 770  # the screen's middle

# A: the button, mid-pulse.
im = base()
glow = Image.new('RGBA', im.size, (0, 0, 0, 0))
g = ImageDraw.Draw(glow)
x0, y0, w, h = CX - 150, 706, 300, 64
g.rounded_rectangle([x0 - 12, y0 - 12, x0 + w + 12, y0 + h + 12], 22, fill=(207, 224, 168, 70))
glow = glow.filter(ImageFilter.GaussianBlur(9))
im = Image.alpha_composite(im, glow)
d = ImageDraw.Draw(im, 'RGBA')
d.rounded_rectangle([x0, y0 + 5, x0 + w, y0 + h + 5], 12, fill=(12, 18, 10, 255))
d.rounded_rectangle([x0, y0, x0 + w, y0 + h], 12, fill=(207, 224, 168, 255))
spaced(d, CX, y0 + 18, 'CONTINUE', 28, (29, 41, 24, 255), 5)
# a faint ring, where the pulse reaches
d.rounded_rectangle([x0 - 7, y0 - 7, x0 + w + 7, y0 + h + 12], 17, outline=(207, 224, 168, 90), width=2)
im.convert('RGB').save(out_a)

# B: online, after pressing: the waiting line and a tick for each who has pressed.
im = base()
d = ImageDraw.Draw(im, 'RGBA')
spaced(d, CX, 716, 'WAITING FOR MOM', 18, (207, 224, 168, 255), 4)


def tick(x, y, col):
    d.line([(x, y + 6), (x + 5, y + 11), (x + 14, y)], fill=col, width=3)


# Wyatt has pressed (a tick), Mom hasn't (an empty ring).
row_y = 752
d.ellipse([CX - 112, row_y - 2, CX - 92, row_y + 18], fill=(226, 104, 60, 255))
tick(CX - 84, row_y + 2, (207, 224, 168, 255))
spaced(d, CX - 30, row_y + 3, 'WYATT', 13, (207, 224, 168, 255), 3)
d.ellipse([CX + 30, row_y - 2, CX + 50, row_y + 18], outline=(74, 143, 212, 255), width=3)
spaced(d, CX + 86, row_y + 3, 'MOM', 13, (140, 160, 120, 255), 3)
im.convert('RGB').save(out_b)
