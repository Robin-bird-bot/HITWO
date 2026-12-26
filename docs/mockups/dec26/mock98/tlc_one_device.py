"""Spec 98 section 6.5: TLC Needed on one device, and the switch between the TrailMate and the manual.
Draws three panels from the two-device mock-up (98-tlc-needed.png): on the TrailMate, mid-switch, in the manual.

    python3 tlc_one_device.py 98-tlc-needed.png public/assets/fonts/edit-undo.ttf 98-tlc-one-device.png
"""
import sys
from PIL import Image, ImageDraw, ImageFont, ImageEnhance

src, font, out = sys.argv[1:4]
G = ['#111A10', '#1D2918', '#2B3A23', '#3C4E2F', '#52653F', '#6A7E51', '#859A66', '#A0B37D', '#BAC995', '#D3DFAF']
im = Image.open(src).convert('RGB')
PW, TOP, SCR = 640, 44, 480          # one panel's width, the top bar's height, the screen's height
GAP, CAP = 14, 40                    # gap between panels, caption row above
device = im.crop((0, 0, PW, im.height))
manual = im.crop((PW + 14, 0, PW * 2 + 14, im.height))


def f(px):
    return ImageFont.truetype(font, px)


def spaced(d, cx, y, s, px, fill, sp=2, center=True):
    w = sum(d.textlength(ch, font=f(px)) + sp for ch in s) - sp
    x = cx - w / 2 if center else cx
    for ch in s:
        d.text((x, y), ch, font=f(px), fill=fill)
        x += d.textlength(ch, font=f(px)) + sp
    return x


def foot(panel, left, right):
    d = ImageDraw.Draw(panel)
    d.rectangle([0, TOP + SCR, PW, panel.height], fill=G[0])
    d.rounded_rectangle([4, TOP + SCR + 9, 380, TOP + SCR + 38], 4, fill=G[1], outline=G[8], width=2)
    d.ellipse([14, TOP + SCR + 17, 26, TOP + SCR + 29], fill='#E2683C')
    spaced(d, 34, TOP + SCR + 18, left, 11, G[9], 2, center=False)
    d.rounded_rectangle([388, TOP + SCR + 9, 636, TOP + SCR + 38], 4, fill=G[1], outline=G[3], width=1)
    spaced(d, 512, TOP + SCR + 18, right, 11, G[8], 2)


def button(panel, label, dim=False):
    d = ImageDraw.Draw(panel)
    w = 300
    x0, y0 = (PW - w) // 2, TOP + SCR - 50
    d.rounded_rectangle([x0, y0 + 4, x0 + w, y0 + 40], 6, fill=G[0])
    d.rounded_rectangle([x0, y0, x0 + w, y0 + 36], 6, fill=G[5] if dim else G[9], outline=G[1], width=3)
    spaced(d, PW // 2, y0 + 11, label, 14, G[3] if dim else G[1], 3)


# 1: on the TrailMate.
a = device.copy()
button(a, 'OPEN THE MANUAL')
foot(a, 'ONE DEVICE · THE TRAILMATE', 'TAB: SWITCH')

# 2: mid-switch (about 45%): the TrailMate gone face down off the bottom, the manual sliding in, closed.
b = device.copy()
screen = Image.new('RGB', (PW, SCR), G[2])
dt = ImageDraw.Draw(screen)
for y in range(0, SCR, 24):
    dt.line([(0, y), (PW, y)], fill=G[1], width=2)
    dt.line([(0, y + 11), (PW, y + 11)], fill=G[3], width=1)
back = Image.new('RGB', (560, 300), G[3])
db = ImageDraw.Draw(back)
db.rounded_rectangle([0, 0, 559, 299], 18, fill=G[3], outline=G[1], width=4)
for sx, sy in ((30, 30), (530, 30), (30, 270), (530, 270)):
    db.ellipse([sx - 7, sy - 7, sx + 7, sy + 7], fill=G[5], outline=G[1], width=2)
spaced(db, 280, 40, 'TRAILMATE 2', 20, G[5], 4)
back = ImageEnhance.Brightness(back).enhance(0.85).convert('RGBA').rotate(-5, expand=True)
screen.paste(back, (50, SCR - 150), back)
cover = Image.new('RGB', (420, 300), G[7])
dc = ImageDraw.Draw(cover)
dc.rectangle([0, 0, 419, 299], fill=G[7], outline=G[1], width=4)
dc.rectangle([0, 0, 26, 299], fill=G[5], outline=G[1], width=3)
spaced(dc, 222, 150, 'REPAIR MANUAL', 22, G[1], 3)
spaced(dc, 222, 186, 'TRAILMATE 2', 14, G[2], 3)
spaced(dc, 222, 262, 'TIER III EDITION', 11, G[3], 2)
screen.paste(cover, (110, -60))
d = ImageDraw.Draw(screen)
d.rectangle([0, 0, PW, 30], fill=G[1])
spaced(d, PW // 2 - 40, 8, 'SWITCHING', 14, G[9], 3)
d.rectangle([PW // 2 + 50, 12, PW // 2 + 230, 20], outline=G[6], width=1)
d.rectangle([PW // 2 + 51, 13, PW // 2 + 51 + int(178 * 0.45), 19], fill=G[9])
b.paste(screen, (0, TOP))
button(b, 'SWITCHING', dim=True)
foot(b, 'THE BATTERY KEEPS GOING', '4 S AT TIER III')

# 3: in the manual.
c = manual.copy()
button(c, 'BACK TO THE TRAILMATE')
foot(c, 'ONE DEVICE · THE MANUAL', 'TAB: SWITCH')

W = PW * 3 + GAP * 2
canvas = Image.new('RGB', (W, CAP + im.height), G[0])
dd = ImageDraw.Draw(canvas)
for i, (p, cap) in enumerate(((a, '1 · ON THE TRAILMATE'), (b, '2 · SWITCHING: NOTHING CAN BE PRESSED'), (c, '3 · IN THE MANUAL, ON THE PAGE LAST READ'))):
    x = i * (PW + GAP)
    canvas.paste(p, (x, CAP))
    spaced(dd, x + 8, 12, cap, 14, G[8], 3, center=False)
canvas.save(out)
