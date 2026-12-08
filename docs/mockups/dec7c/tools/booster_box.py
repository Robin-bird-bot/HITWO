"""The Booster Box in the packs' new art style: a pixel-art box in three-quarter view, its front a rainbow
night scene with a title like Wyatt's and his band, the lid folded back, three Random pack tops inside.
Built on an 8 px grid (the scenes') with the lettering on a 4 px grid, like his titles.
Usage: python3 booster_box.py <rainbow-layers-dir> <composited-packs-dir> <out.png> <alfa.ttf> <pixel.ttf>"""
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

LAY, PACKS, OUT, SLAB, PIX = sys.argv[1:6]
G = 8                                   # the scene's pixel
W, H = 160, 150                         # the canvas, in scene pixels
OUTLINE = (20, 14, 28, 255)

def up(im, k=G): return im.resize((im.width * k, im.height * k), Image.NEAREST)
def poly_mask(pts, w=W, h=H):
    m = Image.new('L', (w, h), 0); ImageDraw.Draw(m).polygon(pts, fill=255); return m

import json, math
PAL = json.load(open(f'{LAY}/../../palettes.json'))['rainbow']
hx = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))

# the night scene's own pieces (rounded.py), at any size
def sky(cols, w, h, top=0, bottom=None):
    bottom = bottom or h
    a = np.zeros((h, w, 4), np.uint8); n = len(cols) - 1
    for y in range(h):
        f = min(n, max(0.0, (y - top) / (bottom - top) * n)); i = int(f); t = f - i
        for x in range(w):
            d = (0.25 if (x + y) % 2 == 0 else -0.25) + (0.2 if (x % 4 == 0 and y % 2) else 0)
            a[y, x] = hx(cols[min(n, i + (1 if t + d > 0.5 else 0))]) + (255,)
    return a
def ridge(a, base, amp, col, seed, snow=None):
    for x in range(a.shape[1]):
        h = base - round(amp * (abs(math.sin(x / 17 + seed)) * .7 + abs(math.sin(x / 7 + seed * 2)) * .3))
        a[max(0, h):, x] = hx(col) + (255,)
        if snow and h < base - amp * .7: a[h:h + 2, x] = hx(snow) + (255,)
def pines(a, top0, col):
    for k in range(a.shape[1] // 8 + 1):
        px, top = k * 8 + (k % 3) * 2, top0 + (k % 4) * 4
        for yy in range(26):
            if top + yy >= a.shape[0]: break
            half = (yy // 3) % 3 + yy // 9
            a[top + yy, max(0, px - half):min(a.shape[1], px + half + 1)] = hx(col) + (255,)
def scene_at(w, h):
    """The rainbow scene fitted to a w x h face: the whole rainbow over the top, then mountains, pines, ground."""
    a = sky(PAL['sky'], w, h, 0, int(h * .62))
    ridge(a, int(h * .70), int(h * .26), PAL['far'][1], 1.3, PAL['snow'])
    ridge(a, int(h * .80), int(h * .16), PAL['near'][1], 3.1)
    pines(a, int(h * .74), PAL['pine_near'])
    a[int(h * .9):] = hx(PAL['ground']) + (255,)
    return Image.fromarray(a, 'RGBA')

# geometry (scene pixels): the front face, the side going up-right, the opening, and the lid folded back
FX0, FX1, FY0, FY1 = 10, 122, 62, 140          # front
DX, DY = 26, -16                               # depth: the back is this far right and up
canvas = Image.new('RGBA', (W, H), (0, 0, 0, 0))

# 1. the lid, folded back and leaning away: the full-height rainbow sky
lid_pts = [(FX0 + DX - 6, 6), (FX1 + DX - 6, 6), (FX1 + DX, FY0 + DY), (FX0 + DX, FY0 + DY)]
lid_fill = Image.new('RGBA', (W, H)); lid_fill.paste(Image.fromarray(sky(PAL['sky'], W, FY0 + DY - 6, 0, FY0 + DY - 6), 'RGBA'), (0, 6))
lid = Image.new('RGBA', (W, H), (0, 0, 0, 0)); lid.paste(lid_fill, (0, 0), poly_mask(lid_pts))
canvas.alpha_composite(lid)
ImageDraw.Draw(canvas).polygon(lid_pts, outline=OUTLINE)

# 2. the inside of the box, dark
in_pts = [(FX0, FY0), (FX1, FY0), (FX1 + DX, FY0 + DY), (FX0 + DX, FY0 + DY)]
ImageDraw.Draw(canvas).polygon(in_pts, fill=(16, 10, 30, 255), outline=OUTLINE)

big = up(canvas)                                   # from here on, work at full size (8x)

# 3. three Random pack tops standing in it (the box holds Random packs), at a quarter of their full size
tops = ['random-hiker', 'random-class', 'random-family']
pw = 280
for i, n in enumerate(tops):
    p = Image.open(f'{PACKS}/{n}.png').convert('RGBA')
    p = p.resize((pw, int(p.height * pw / p.width)), Image.NEAREST)
    x = (FX0 + 8) * G + i * 300 + (i * 40)
    y = (FY0 - 30) * G + (abs(i - 1) * 40)
    big.alpha_composite(p, (x, y))

# 4. the front: the rainbow scene, with the band and the title
front = Image.new('RGBA', (W * G, H * G), (0, 0, 0, 0))
fw, fh = FX1 - FX0, FY1 - FY0
crop = scene_at(fw, fh)
fimg = up(crop)
# Wyatt's band across the bottom: darker, a thin light line on top, the pill
band_h = 15 * G
band = Image.new('RGBA', (fimg.width, band_h), (18, 10, 34, 215))
ImageDraw.Draw(band).rectangle((0, 0, fimg.width, 3), fill=(190, 170, 255, 200))
fimg.alpha_composite(band, (0, fimg.height - band_h))
front.alpha_composite(fimg, (FX0 * G, FY0 * G))

def lettering(text, size, fill_top, fill_bottom, grid=4, outline=2):
    """Big slab letters on a 4 px grid: a two-step fill and a thick dark outline, like Wyatt's titles."""
    f = ImageFont.truetype(SLAB, size)
    l, t, r, b = f.getbbox(text)
    w, h = r - l + outline * 2 + 2, b - t + outline * 2 + 2
    m = Image.new('L', (w, h), 0); ImageDraw.Draw(m).text((outline + 1 - l, outline + 1 - t), text, font=f, fill=255)
    a = (np.array(m) > 110)
    o = np.array(Image.fromarray(a.astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(outline * 2 + 1))) > 0
    img = np.zeros((h, w, 4), np.uint8)
    img[o] = OUTLINE
    ys = np.arange(h)[:, None].repeat(w, 1)
    top = ys < (t + (b - t) * .55 - t + outline + 1)
    img[a & top] = fill_top; img[a & ~top] = fill_bottom
    # a one-pixel shine along the top of each letter
    sh = a & ~np.vstack([np.zeros((1, w), bool), a[:-1]])
    img[sh] = (255, 255, 255, 255)
    im = Image.fromarray(img, 'RGBA')
    return im.resize((w * grid, h * grid), Image.NEAREST)

t1 = lettering('BOOSTER', 23, (255, 255, 255, 255), (214, 218, 230, 255))
t2 = lettering('BOX', 30, (255, 224, 120, 255), (236, 164, 52, 255))
cx = (FX0 + FX1) // 2 * G
front.alpha_composite(t1, (cx - t1.width // 2, FY0 * G + 4 * G))
front.alpha_composite(t2, (cx - t2.width // 2, FY0 * G + 4 * G + t1.height - 3 * G))

# the band's words: a pill, like DRAW ③ · CHOOSE ①
pf = ImageFont.truetype(PIX, 13)
pill_txt = '3 RANDOM PACKS'
pl = Image.new('RGBA', (124, 22), (0, 0, 0, 0)); d = ImageDraw.Draw(pl)
d.rounded_rectangle((0, 0, 123, 21), radius=10, fill=(14, 8, 24, 255), outline=(255, 255, 255, 255), width=2)
d.ellipse((8, 4, 22, 18), fill=(255, 255, 255, 255)); d.text((12, 3), '3', font=pf, fill=(14, 8, 24, 255))
d.text((30, 3), 'RANDOM PACKS', font=pf, fill=(255, 255, 255, 255))
pl = pl.resize((pl.width * 4, pl.height * 4), Image.NEAREST)
front.alpha_composite(pl, (cx - pl.width // 2, (FY1 - 11) * G))
big.alpha_composite(front)

# 5. the side: the front's colors carried round the corner, darker, row by row
side = np.zeros((H, W, 4), np.uint8)
fr = np.array(up(crop, 1))
for y in range(FY0 + DY, FY1 + 1):
    for x in range(FX1, FX1 + DX + 1):
        # the side runs from the front's right edge (x = FX1) back to x = FX1 + DX, sloping up by DY
        k = (x - FX1) / DX
        top = FY0 + DY * k; bot = FY1 + DY * k
        if top <= y <= bot:
            sy = int(np.clip(round(y - DY * k - FY0), 0, fh - 1))
            c = fr[sy, fw - 1].astype(float) * (.48 - .1 * k)
            side[y, x] = (*c[:3].astype(np.uint8), 255)
side_im = up(Image.fromarray(side, 'RGBA'))
big.alpha_composite(side_im)

# 6. outlines on the scene grid, a gold rim along the opening's front edge
ol = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(ol)
d.rectangle((FX0 - 1, FY0, FX1, FY1), outline=OUTLINE)
d.polygon([(FX1, FY0), (FX1 + DX, FY0 + DY), (FX1 + DX, FY1 + DY), (FX1, FY1)], outline=OUTLINE)
d.line((FX0, FY0, FX1, FY0), fill=(255, 214, 110, 255)); d.line((FX0, FY0 + 1, FX1 - 1, FY0 + 1), fill=(196, 132, 40, 255))
d.line((FX1 + 1, FY0, FX1 + DX, FY0 + DY + 1), fill=(220, 160, 60, 255))
big.alpha_composite(up(ol))
# a soft shadow under it
sh = Image.new('RGBA', big.size, (0, 0, 0, 0))
ImageDraw.Draw(sh).ellipse(((FX0 - 4) * G, (FY1 - 4) * G, (FX1 + DX + 6) * G, (FY1 + 8) * G), fill=(0, 0, 0, 110))
sh = sh.filter(ImageFilter.GaussianBlur(24))
out = Image.alpha_composite(sh, big)
out = out.crop(out.getbbox())
out.save(OUT)
print('ok', out.size)
