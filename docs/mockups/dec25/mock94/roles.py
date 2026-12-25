"""Spec 96's Line up roles for the Abandoned Ranger Station, over a screenshot of Line up. python3 roles.py <lineup.png> <out.png>"""
import sys
from PIL import Image, ImageDraw, ImageFont
src, out = sys.argv[1:3]
im = Image.open(src).convert('RGB')
d = ImageDraw.Draw(im)
F = 'edit-undo.ttf'
def f(px): return ImageFont.truetype(F, px)
INK = (29, 41, 24); PALE = (211, 223, 175); MID = (160, 179, 125); LINE = (131, 148, 102)
def spaced(x, y, s, px, fill, sp=2):
    for ch in s:
        d.text((x, y), ch, font=f(px), fill=fill); x += d.textlength(ch, font=f(px)) + sp
    return x
def width(s, px, sp=2):
    return sum(d.textlength(ch, font=f(px)) + sp for ch in s) - sp
# rename the two hikers' people: the first card is Wyatt's, the second Mom's (the screenshot's names stay)
# the roles box, between the line and GO
x0, y0, x1, y1 = 520, 676, 1240, 742
d.rectangle([x0, y0, x1, y1], fill=MID, outline=INK, width=2)
spaced(x0 + 18, y0 + 10, 'WHO GOES IN?', 13, INK)
spaced(x0 + 18, y0 + 34, 'ONE PLAYER CAN WATCH THE CAMERAS.', 10, (60, 74, 46))
def seg(x, y, name, color, on_station):
    d.ellipse([x, y + 6, x + 18, y + 24], fill=color, outline=INK)
    spaced(x + 26, y + 9, name, 12, INK)
    nx = x + 100
    labels = ['STATION', 'CAMERAS']
    bx = nx
    for i, lab in enumerate(labels):
        w = width(lab, 10) + 20
        on = (i == 0) == on_station
        d.rectangle([bx, y + 2, bx + w, y + 28], fill=INK if on else PALE, outline=INK, width=2)
        spaced(bx + 10, y + 10, lab, 10, PALE if on else (90, 104, 72))
        bx += w
    return bx
seg(x0 + 330, y0 + 4, 'WYATT', (226, 104, 60), True)
seg(x0 + 330, y0 + 34, 'MOM', (74, 143, 212), False)
im.save(out)
