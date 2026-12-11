"""Fallen Branch as a team (59 §6): a mock-up in scene units (320 x 240), drawn 4x.
A log each, one after another on one clock; the TEMPO needle glides; binding only off the top."""
import math
from PIL import Image, ImageDraw, ImageFont

S = 4
G = ['#111A10', '#1D2918', '#2B3A23', '#3C4E2F', '#52653F', '#6A7E51', '#859A66', '#A0B37D', '#BAC995', '#D3DFAF']
FONT = '/home/claude/hm2/public/assets/fonts/edit-undo.ttf'
def f(px): return ImageFont.truetype(FONT, int(px * S))
im = Image.new('RGB', (320 * S, 240 * S), G[8])
d = ImageDraw.Draw(im)
def R(x0, y0, x1, y1, **k): d.rounded_rectangle([x0 * S, y0 * S, x1 * S, y1 * S], radius=k.pop('r', 1.5) * S, **k)
def C(x, y, r, **k): d.ellipse([(x - r) * S, (y - r) * S, (x + r) * S, (y + r) * S], **k)
def T(x, y, s, size=5, fill=G[9], anchor='mm'): d.text((x * S, y * S), s, font=f(size), fill=fill, anchor=anchor)

# HUD
for (x0, x1, words) in [(5, 90, 'FALLEN BRANCH'), (100, 250, None), (261, 315, 'TIER II')]:
    R(x0, 5, x1, 18, fill=G[1], outline=G[8], width=int(0.75 * S))
    if words: T((x0 + x1) / 2, 11.5, words)
T(118, 11.5, 'TIME 14S')
R(138, 9, 232, 14, fill=G[3], r=1); R(138, 9, 186, 14, fill=G[8], r=1)

# TEMPO: the zone, the gliding needle and its trail, BIND off the top.
R(90, 26, 230, 58, fill=G[1], outline=G[8], width=int(0.75 * S))
T(160, 32, 'TEMPO', 4.5)
R(98, 38, 214, 46, fill=G[3], r=1.5)
R(150, 38, 180, 46, fill=G[7], r=1.5)              # the right tempo
for k, a in enumerate([0.16, 0.3, 0.5]):            # the needle's glide, fading
    x = 158 + k * 3
    d.rectangle([x * S, 37 * S, (x + 1) * S, 47 * S], fill=G[5 + k])
d.rectangle([167 * S, 35.5 * S, 169 * S, 48.5 * S], fill=G[9], outline=G[0], width=S // 2)
# off the top: a hatched red cap past the bar's end
for i in range(6):
    d.line([((215 + i * 2) * S, 46 * S), ((218 + i * 2) * S, 38 * S)], fill='#C8423A', width=S // 2)
T(220, 52, 'BINDS', 3.6, fill='#E26A5E')
T(104, 52, 'TOO SLOW', 3.6, fill=G[7], anchor='lm')
T(196, 52, 'TOO FAST', 3.6, fill=G[7], anchor='rm')

# Ellie's log, cut: rolled off to the left.
C(34, 168, 17, fill=G[3], outline=G[1], width=S)
C(34, 168, 11, fill=G[6]); C(34, 168, 6, outline=G[4], width=S // 2)
d.arc([(34 - 17) * S, (168 - 17) * S, (34 + 17) * S, (168 + 17) * S], 0, 360, fill='#4A8FD4', width=int(1.6 * S))
T(34, 143, 'ELLIE  CUT', 4, fill=G[1])

# Finn's log, now: big, his color round the bark, the cut coming down.
cx, cy, r = 146, 142, 44
C(cx, cy, r + 4, fill=G[1])
d.arc([(cx - r - 3) * S, (cy - r - 3) * S, (cx + r + 3) * S, (cy + r + 3) * S], 0, 360, fill='#E2683C', width=int(2.4 * S))
C(cx, cy, r, fill=G[6])
for rr in (36, 27, 19, 11, 5):
    C(cx, cy, rr, outline=G[4], width=S // 2)
d.ellipse([(cx - 10) * S, (cy + 18) * S, (cx + 6) * S, (cy + 26) * S], fill=G[3])   # a knot
d.rectangle([(cx - 2) * S, (cy - r) * S, (cx + 2) * S, (cy - r + 52) * S], fill=G[8])   # the cut so far
# the saw across it
d.rectangle([(cx - 70) * S, (cy - r + 50) * S, (cx + 72) * S, (cy - r + 54) * S], fill=G[9], outline=G[0], width=S // 2)
for i in range(18):
    x = cx - 66 + i * 8
    d.polygon([(x * S, (cy - r + 54) * S), ((x + 4) * S, (cy - r + 54) * S), ((x + 2) * S, (cy - r + 57) * S)], fill=G[9])
R(cx - 82, cy - r + 46, cx - 70, cy - r + 58, fill=G[3], outline=G[0], width=S // 2, r=2)
R(cx + 72, cy - r + 46, cx + 84, cy - r + 58, fill=G[3], outline=G[0], width=S // 2, r=2)
R(cx - 26, 64, cx + 26, 74, fill='#E2683C', r=2)
T(cx, 69, "FINN'S LOG", 4.5, fill=G[0])

# Mom's log, next: waiting on the right.
C(276, 150, 20, fill=G[3], outline=G[1], width=S)
C(276, 150, 14, fill=G[6]); C(276, 150, 8, outline=G[4], width=S // 2)
d.arc([(276 - 20) * S, (150 - 20) * S, (276 + 20) * S, (150 + 20) * S], 0, 360, fill='#EBC04A', width=int(1.6 * S))
T(276, 122, 'NEXT: MOM', 4, fill=G[1])
T(276, 180, '< ROLLS IN', 3.6, fill=G[4])

# Hint and the hiker bar
d.rectangle([0, 198 * S, 320 * S, 205 * S], fill=G[8])
T(160, 201.5, 'ALTERNATE A AND D IN TIME. ONE CLOCK: CUT EVERYONE’S LOG.', 3.5, fill=G[3])
R(5, 207, 315, 235, fill=G[1], outline=G[8], width=int(0.75 * S))
for k, (name, col, word) in enumerate([('ELLIE', '#4A8FD4', 'CUT'), ('FINN', '#E2683C', 'SAWING 54%'), ('MOM', '#EBC04A', 'NEXT')]):
    x = 14 + k * 102
    if k == 1: R(x - 6, 210, x + 92, 232, outline=G[8], width=int(0.6 * S), r=2)
    C(x + 6, 221, 4.5, fill=col, outline=G[0], width=S // 3)
    T(x + 6, 221, name[0], 4, fill=G[0])
    T(x + 15, 217, name, 4, anchor='lm'); T(x + 15, 225, word, 3.4, fill=G[7], anchor='lm')
im.save('/home/claude/pkg24/mockups/fallen-branch-team.png')
print('ok', im.size)
