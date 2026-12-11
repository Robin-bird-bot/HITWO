"""Incoming Bike! on a phone (60 §8.4): what each bike's bubble asks for, by tier. Scene units x4."""
from PIL import Image, ImageDraw, ImageFont
S = 4
G = ['#111A10', '#1D2918', '#2B3A23', '#3C4E2F', '#52653F', '#6A7E51', '#859A66', '#A0B37D', '#BAC995', '#D3DFAF']
FONT = '/home/claude/hm2/public/assets/fonts/edit-undo.ttf'
def f(px): return ImageFont.truetype(FONT, int(px * S))
W, H = 330, 112
im = Image.new('RGB', (W * S, H * S), G[8]); d = ImageDraw.Draw(im)
def P(pts): return [(x * S, y * S) for x, y in pts]
def bubble(x, y, w, h):
    d.rounded_rectangle([x * S, y * S, (x + w) * S, (y + h) * S], radius=3 * S, fill=G[9], outline=G[0], width=S)
    d.polygon(P([(x + w / 2 - 4, y + h - 0.5), (x + w / 2 + 4, y + h - 0.5), (x + w / 2, y + h + 5)]), fill=G[9], outline=G[0])
    d.line(P([(x + w / 2 - 3.6, y + h - 0.5), (x + w / 2 + 3.6, y + h - 0.5)]), fill=G[9], width=S)
def arrow(cx, cy, dx, dy, L=9):
    import math
    a = math.atan2(dy, dx); ux, uy = math.cos(a), math.sin(a); px, py = -uy, ux
    x0, y0, x1, y1 = cx - ux * L / 2, cy - uy * L / 2, cx + ux * L / 2, cy + uy * L / 2
    d.line(P([(x0, y0), (x1 - ux * 2, y1 - uy * 2)]), fill=G[0], width=int(2.2 * S))
    d.polygon(P([(x1 + ux * 1.5, y1 + uy * 1.5), (x1 - ux * 3.5 + px * 3.2, y1 - uy * 3.5 + py * 3.2), (x1 - ux * 3.5 - px * 3.2, y1 - uy * 3.5 - py * 3.2)]), fill=G[0])
    for k in (1, 2):  # a little motion trail
        tx, ty = x0 - ux * 2.2 * k, y0 - uy * 2.2 * k
        d.line(P([(tx + px * 1.5, ty + py * 1.5), (tx - px * 1.5, ty - py * 1.5)]), fill=G[5], width=S // 2 + 1)
def T(x, y, s, size=4.2, fill=G[1]): d.text((x * S, y * S), s, font=f(size), fill=fill, anchor='mm')
cols = [('TIER I', 'SWIPE'), ('TIER II', 'DOUBLE TAP'), ('TIER III', 'TWO SWIPES'), ('TIER IV-V', 'THREE SWIPES'), ('TIER V', "DON'T")]
for k, (tier, what) in enumerate(cols):
    cx = 33 + k * 66
    T(cx, 9, tier, 4.2, G[0]); T(cx, 98, what, 4.0, G[1])
    if k == 0:
        bubble(cx - 12, 30, 24, 22); arrow(cx, 41, 0, -1)
    elif k == 1:
        bubble(cx - 14, 30, 28, 22)
        d.ellipse(P([(cx - 7, 35), (cx + 3, 45)]), outline=G[0], width=S)
        d.ellipse(P([(cx - 4.5, 37.5), (cx + 0.5, 42.5)]), fill=G[0])
        T(cx + 8, 41, '2x', 5.2, G[0])
    elif k == 2:
        bubble(cx - 17, 30, 34, 22); arrow(cx - 7, 41, 0, -1, 8); arrow(cx + 7, 41, 1, 0, 8)
        T(cx - 7, 57.5, '1', 3.4, G[3]); T(cx + 7, 57.5, '2', 3.4, G[3])
    elif k == 3:
        bubble(cx - 22, 30, 44, 22); arrow(cx - 13, 41, 0, 1, 8); arrow(cx, 41, -1, 0, 8); arrow(cx + 13, 41, 0, -1, 8)
    else:
        bubble(cx - 12, 30, 24, 22); arrow(cx, 41, 1, 0)
        d.line(P([(cx - 11, 51), (cx + 11, 31)]), fill='#C8423A', width=int(2 * S))
    # the biker under it, simply
    d.rounded_rectangle(P([(cx - 4, 64), (cx + 4, 80)]), radius=2 * S, fill=G[3])
    d.ellipse(P([(cx - 3.5, 58), (cx + 3.5, 65)]), fill=G[4])
    d.ellipse(P([(cx - 3, 78), (cx + 3, 90)]), outline=G[1], width=S)
im.save('/home/claude/pkg24/mockups/biker-phone-bubbles.png'); print('ok')
