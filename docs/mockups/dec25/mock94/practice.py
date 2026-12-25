"""Spec 94's practice mock-ups, drawn over screenshots of the real pop-up and game.

python3 practice.py <popup.png> <playing.png> <end.png> <out-dir>
"""
import sys
from PIL import Image, ImageDraw, ImageFont

POP, PLAY, END, OUT = sys.argv[1:5]
F = 'edit-undo.ttf'
PALE = (211, 223, 175)
GOLD = (233, 180, 76)
YEL = (242, 185, 80)
INK = (29, 41, 24)


def font(px):
    return ImageFont.truetype(F, px)


def ctext(d, cx, y, s, px, fill, spacing=0):
    f = font(px)
    w = d.textlength(s, font=f) + spacing * (len(s) - 1)
    x = cx - w / 2
    if not spacing:
        d.text((x, y), s, font=f, fill=fill)
        return
    for ch in s:
        d.text((x, y), ch, font=f, fill=fill)
        x += d.textlength(ch, font=f) + spacing


# 1. The pop-up: the demo with CLICK TO PRACTICE, hovered.
im = Image.open(POP).convert('RGB')
d = ImageDraw.Draw(im)
page = im.getpixel((560, 900))
start = im.crop((826, 787, 1029, 861))
d.rectangle([560, 777, 1045, 880], fill=page)
im.paste(start, (800 - 101, 787))
# the gold ring of the hovered screen
d.rounded_rectangle([633, 215, 967, 657], radius=16, outline=GOLD, width=4)
# CLICK TO PRACTICE in the dark under the demo
d.rounded_rectangle([680, 586, 920, 622], radius=4, fill=(43, 58, 35), outline=(17, 26, 16))
ctext(d, 800, 596, 'CLICK TO PRACTICE', 15, PALE, 2)
# the cursor
cx, cy = 858, 470
d.polygon([(cx, cy), (cx, cy + 26), (cx + 7, cy + 19), (cx + 12, cy + 30), (cx + 16, cy + 28), (cx + 11, cy + 17), (cx + 20, cy + 17)], fill=(255, 255, 255), outline=(0, 0, 0))
im.save(f'{OUT}/94-practice-popup.png')

# 2. Playing a practice: the PRACTICE strip, and RESTART and EXIT by the side buttons.
im = Image.open(PLAY).convert('RGB')
d = ImageDraw.Draw(im)
d.rounded_rectangle([330, 82, 640, 116], radius=4, fill=INK)
d.text((346, 91), 'PRACTICE', font=font(15), fill=GOLD)
d.text((452, 92), '· NOTHING COUNTS', font=font(12), fill=PALE)
body = im.getpixel((142, 380))
for label, y in (('RESTART', 352), ('EXIT', 732)):
    ctext(d, 142, y, label, 13, YEL, 2)
# the buttons lit, as they are while practising
for y0 in (282, 660):
    d.rounded_rectangle([110, y0, 173, y0 + 60], radius=8, outline=YEL, width=3)
im.save(f'{OUT}/94-practice-playing.png')

# 3. The practice's end: PRACTICE FAILED, nothing counts, PRACTICE AGAIN and BACK TO PREPARE.
im = Image.open(END).convert('RGB')
d = ImageDraw.Draw(im)
red = im.getpixel((566, 236))
px = im.load()
for box in ([550, 208, 990, 262], [600, 276, 940, 297], [640, 736, 900, 760]):
    # each column blended from the screen just above to just below, so the sheen carries on
    x0, y0, x1, y1 = box
    for x in range(x0, x1):
        a, b = px[x, y0 - 2], px[x, y1 + 2]
        for y in range(y0, y1):
            t = (y - y0) / (y1 - y0)
            px[x, y] = tuple(round(a[i] * (1 - t) + b[i] * t) for i in range(3))
d = ImageDraw.Draw(im)
ctext(d, 768, 212, 'PRACTICE FAILED', 38, (196, 62, 52), 3)
ctext(d, 770, 280, 'PRACTICE · NOTHING COUNTS', 12, (150, 168, 120), 3)
for label, cx, filled in (('PRACTICE AGAIN', 640, True), ('BACK TO PREPARE', 900, False)):
    x0, x1 = cx - 118, cx + 118
    d.rectangle([x0, 700, x1, 760], fill=PALE if filled else (43, 58, 35), outline=(120, 138, 92), width=2)
    ctext(d, cx, 722, label, 14, INK if filled else PALE, 2)
im.save(f'{OUT}/94-practice-end.png')
