# The Citro Tub mock-up (spec 77, section 6): Gone Fishin's real frame turned into the tub.
from PIL import Image, ImageDraw, ImageFont
FONT = '/home/claude/hm2/assets/fonts/edit-undo.ttf'
CAP = '/usr/share/fonts/opentype/inter/Inter-SemiBold.otf'
REG = '/usr/share/fonts/opentype/inter/Inter-Regular.otf'
L1, L2, W, D1, D2, MID = (186, 201, 149), (149, 169, 116), (133, 154, 102), (29, 41, 24), (17, 26, 16), (60, 78, 47)
WOOD = (106, 126, 81)
g = lambda s: ImageFont.truetype(FONT, s)
im = Image.open('/tmp/mg/gf-00.png').convert('RGB').crop((0, 0, 1280, 1000))
src = im.copy()
d = ImageDraw.Draw(im)
P = 4  # one scene pixel


def px(x, y, w, h, c):
    d.rectangle((x, y, x + w - 1, y + h - 1), fill=c)


# The water: clear the floaters (keep the surface line, the chest, the bar and the hook).
px(0, 214, 1160, 470, W)
# The hook line and hook as they were.
im.paste(src.crop((200, 120, 260, 380)), (200, 120))
# The barrel's sides: staves with two hoops, left and right.
for x0 in (0, 1240):
    for k in range(0, 40, 12):
        px(x0 + k, 120, 10, 580, WOOD if (k // 12) % 2 == 0 else MID)
        px(x0 + k + 10, 120, 2, 580, D1)
    for hy in (250, 560):
        px(x0, hy, 40, 12, D1)
        px(x0, hy + 2, 40, 4, MID)
# Ice cubes at the surface.
for x in (120, 300, 520, 700, 860, 1040):
    px(x, 196, 36, 28, L1)
    d.rectangle((x, 196, x + 35, 223), outline=D1, width=P)
    px(x + 8, 202, 8, 4, (225, 235, 205))


def bottle(x, y):
    # A Citro bottle on its side drifting: body, neck, cap (scene pixels ×4).
    px(x, y, 52, 24, L1)
    d.rectangle((x, y, x + 51, y + 23), outline=D1, width=P)
    px(x + 52, y + 6, 12, 12, L1)
    d.rectangle((x + 50, y + 6, x + 63, y + 17), outline=D1, width=P)
    px(x + 64, y + 4, 8, 16, D1)
    px(x + 12, y + 4, 24, 16, L2)
    px(x + 16, y + 8, 16, 8, MID)


def tag(x, y, icon, text, ring=False):
    w = 30 + 14 * len(text) + 8
    px(x, y, w, 34, L1)
    d.rectangle((x, y, x + w - 1, y + 33), outline=D1, width=P)
    if ring:
        d.ellipse((x + 4, y + 4, x + 30, y + 30), outline=D1, width=3)
    im.paste(icon, (x + 6, y + 6))
    d.text((x + 34, y + 17), text, font=g(20), fill=D1, anchor='lm')


def resource_icon(box):
    ic = src.crop(box).resize((22, 22), Image.NEAREST)
    return ic


def glyph(kind):
    ic = Image.new('RGB', (22, 22), L1)
    gd = ImageDraw.Draw(ic)
    if kind == 'energy':
        gd.polygon([(12, 1), (4, 12), (10, 12), (8, 21), (18, 8), (12, 8), (15, 1)], fill=D1)
    elif kind == 'morale':
        gd.ellipse((2, 2, 19, 19), outline=D1, width=3); gd.rectangle((7, 7, 8, 9), fill=D1); gd.rectangle((13, 7, 14, 9), fill=D1); gd.arc((6, 8, 15, 16), 20, 160, fill=D1, width=2)
    elif kind == 'appetite':
        gd.ellipse((8, 2, 20, 14), fill=D1); gd.rectangle((4, 12, 10, 16), fill=D1); gd.rectangle((2, 15, 6, 20), fill=D1)
    elif kind == 'inspired':
        gd.polygon([(11, 1), (14, 8), (21, 8), (15, 13), (17, 20), (11, 16), (5, 20), (7, 13), (1, 8), (8, 8)], fill=D1)
    elif kind == 'energized':
        gd.polygon([(12, 1), (4, 12), (10, 12), (8, 21), (18, 8), (12, 8), (15, 1)], outline=D1, width=2)
    elif kind == 'happy':
        gd.ellipse((2, 2, 19, 19), fill=D1); gd.arc((6, 6, 15, 15), 20, 160, fill=L1, width=2)
    return ic


R1, R2, R3 = (417, 308, 455, 362), (880, 311, 922, 365), (296, 418, 350, 471)
# Lane 1 (near the top): quick, small.
bottle(150, 322); tag(230, 300, resource_icon(R1), 'x1')
bottle(620, 322); tag(700, 300, glyph('energy'), '+1')
bottle(930, 322); tag(1010, 300, glyph('happy'), '1', ring=True)
# Lane 2 (the middle): a bit slower to reel, more in it.
bottle(80, 434); tag(160, 412, resource_icon(R2), 'x2')
bottle(470, 434); tag(550, 412, glyph('morale'), '+2')
bottle(860, 434); tag(940, 412, glyph('energized'), '2', ring=True)
# Lane 3 (deep): slow to reel, the most in it.
bottle(330, 546); tag(410, 524, resource_icon(R3), 'x3')
bottle(700, 546); tag(780, 524, glyph('appetite'), '+3')
# Title box: CITRO TUB.
px(24, 20, 330, 44, D2)
d.text((189, 43), 'CITRO TUB', font=g(26), fill=L1, anchor='mm')
im.save('/tmp/mg/citro-frame.png')

# The board: the frame, then the four reels side by side.
B = Image.new('RGB', (1280 + 560 + 60, 1000 + 120), (43, 37, 32))
bd = ImageDraw.Draw(B)
bd.text((24, 24), 'Citro Tub (spec 77, section 6): Gone Fishin\u2019s game in the tub', font=ImageFont.truetype(CAP, 30), fill=(246, 238, 219))
B.paste(im, (20, 90))
# Reels panel.
x0, y0 = 1320, 90
bd.rectangle((x0, y0, x0 + 560, y0 + 1000), fill=(246, 238, 219))
bd.text((x0 + 24, y0 + 20), 'Deeper is slower to reel, with more inside', font=ImageFont.truetype(CAP, 22), fill=(43, 37, 32))
rows = [
    ('Top', 'Reels in [0.7]x the time; green zone [1.2]x', 'a small prize', 0.42, 0.7),
    ('Middle', 'The tier\u2019s reel time and green zone', 'a medium prize', 0.34, 1.0),
    ('Deep', 'Reels in [1.35]x the time; green zone [0.85]x', 'a big prize', 0.29, 1.35),
    ('Chest', '[1.7]x the time; zone [0.7]x; drifts [1.3]x faster', 'an item', 0.24, 1.7),
]
for i, (name, how, what, zone, fill) in enumerate(rows):
    y = y0 + 80 + i * 225
    bx = x0 + 40
    bd.rectangle((bx, y, bx + 44, y + 190), fill=L1, outline=D1, width=4)
    zh = int(190 * zone)
    zy = y + 95 - zh // 2 + (i * 9) % 30
    bd.rectangle((bx + 4, zy, bx + 40, zy + zh), fill=MID)
    bd.rectangle((bx - 6, zy + zh // 2 - 4, bx + 50, zy + zh // 2 + 4), fill=D1)
    bd.text((bx + 70, y + 4), name.upper(), font=g(28), fill=(43, 37, 32))
    bd.text((bx + 70, y + 48), how, font=ImageFont.truetype(REG, 18), fill=(70, 62, 52))
    bd.text((bx + 70, y + 80), 'Holds ' + what, font=ImageFont.truetype(CAP, 19), fill=(43, 37, 32))
B.save('/home/claude/pkg40/mockups/citro-tub.png')
print('ok')
