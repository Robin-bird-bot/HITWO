"""Spec 94's version widget, drawn over a screenshot of the menu. python3 version.py <menu.png> <out.png>"""
import sys
from PIL import Image, ImageDraw, ImageFont
src, out = sys.argv[1:3]
im = Image.open(src).convert('RGBA')
# the dev links aren't on the real site: map from just above in their place
im.paste(im.crop((18, 800, 192, 884)), (18, 894))
d = ImageDraw.Draw(im, 'RGBA')
F = 'edit-undo.ttf'
def f(px): return ImageFont.truetype(F, px)
def spaced(x, y, s, px, fill, sp):
    for ch in s:
        d.text((x, y), ch, font=f(px), fill=fill)
        x += d.textlength(ch, font=f(px)) + sp
    return x
# the box, as the biome tag's on the right: 40 from the left and the bottom
x0, y1 = 40, 960
w, h = 196, 66
y0 = y1 - h
d.rectangle([x0, y0, x0 + w, y1], fill=(43, 37, 32, 199))
d.rectangle([x0, y0, x0 + w, y1], outline=(246, 238, 219, 255), width=2)
spaced(x0 + 16, y0 + 9, 'B1.4', 26, (233, 180, 76, 255), 3)
spaced(x0 + 16, y0 + 41, 'ONLINE CO-OP', 11, (255, 246, 228, 200), 2)
im.convert('RGB').save(out)
