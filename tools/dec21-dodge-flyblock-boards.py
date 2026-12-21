# Mock-up boards for spec 76: Woods Monster fire, rune circles, Fly Block swat. Drawn over real frames.
import math, random
from PIL import Image, ImageDraw, ImageFont
FONT = '/home/claude/hm2/assets/fonts/edit-undo.ttf'
CAP = '/usr/share/fonts/opentype/inter/Inter-SemiBold.otf'
CAP2 = '/usr/share/fonts/opentype/inter/Inter-Regular.otf'
f_game = lambda s: ImageFont.truetype(FONT, s)
f_cap = lambda s: ImageFont.truetype(CAP, s)
BX, BY, BW, BH = 300, 344, 680, 440
DARK = (29, 41, 24); PALE = (186, 201, 149); FL = (196, 212, 156); FL2 = (228, 237, 204); FL3 = (150, 170, 112)

def base(path):
    return Image.open(path).convert('RGB').crop((0, 0, 1280, 960))

def clear_box(im):
    d = ImageDraw.Draw(im); d.rectangle((BX, BY, BX + BW - 1, BY + BH - 1), fill=DARK)
    # clear the warning strips above and below the box
    d.rectangle((BX - 4, BY - 46, BX + BW + 4, BY - 6), fill=PALE)
    d.rectangle((BX - 4, BY + BH + 6, BX + BW + 4, BY + BH + 50), fill=PALE)

def hiker(im, cx, cy, col=(233, 180, 76)):
    d = ImageDraw.Draw(im)
    d.rectangle((cx - 9, cy - 26, cx + 9, cy - 12), fill=col, outline=(20, 24, 18), width=3)
    d.rectangle((cx - 18, cy - 12, cx + 18, cy + 12), fill=col, outline=(20, 24, 18), width=3)

def flame(im, cx, w, from_floor, reach, step=8):
    d = ImageDraw.Draw(im)
    top, bot = BY, BY + BH
    h = int(BH * reach)
    for k in range(0, h, step):
        frac = k / max(h, 1)
        ww = w if frac < 0.75 else max(4, w * (1 - (frac - 0.75) / 0.25))
        y0 = bot - k - step if from_floor else top + k
        y1 = y0 + step
        jit = 3 if (k // step) % 2 else 0
        d.rectangle((cx - ww / 2 + jit, y0, cx + ww / 2 + jit, y1), fill=FL)
        d.rectangle((cx - ww / 4 + jit, y0, cx + ww / 4 + jit, y1), fill=FL2)
        d.rectangle((cx - ww / 2 + jit, y0, cx - ww / 2 + jit + 3, y1), fill=FL3)

def bang(im, cx, top, bright=True):
    d = ImageDraw.Draw(im)
    y = BY - 38 if top else BY + BH + 10
    d.rectangle((cx - 12, y, cx + 12, y + 28), fill=(232, 238, 210) if bright else PALE, outline=DARK, width=2 if bright else 1)
    d.text((cx, y + 15), '!', font=f_game(22), fill=DARK if bright else (120, 135, 95), anchor='mm')

def caption(panel, title, sub):
    W, H = panel.size
    out = Image.new('RGB', (W, H + 96), (246, 238, 219))
    out.paste(panel, (0, 0))
    d = ImageDraw.Draw(out)
    d.text((16, H + 12), title, font=f_cap(24), fill=(43, 37, 32))
    d.text((16, H + 50), sub, font=ImageFont.truetype(CAP2, 16), fill=(70, 62, 52))
    return out

def board(panels, cols, out, head):
    pw, ph = panels[0].size
    rows = math.ceil(len(panels) / cols)
    B = Image.new('RGB', (cols * pw + (cols + 1) * 18, rows * ph + (rows + 1) * 18 + 70), (43, 37, 32))
    d = ImageDraw.Draw(B)
    d.text((22, 20), head, font=f_cap(30), fill=(246, 238, 219))
    for i, p in enumerate(panels):
        B.paste(p, (18 + (i % cols) * (pw + 18), 70 + 18 + (i // cols) * (ph + 18)))
    B.save(out)

S = 0.5
def small(im): return im.resize((int(im.width * S), int(im.height * S)), Image.LANCZOS)

# ------------------------------------------------------------ fire
C = 12; cw = BW / C
cx = lambda j: BX + cw * (j + 0.5)
def fire_frame(safe, floor_cols, ceil_cols, show_floor=0.0, show_ceil=0.0, bangs=True, ceil_next=False, hik=None, tier='TIER I'):
    im = base('/tmp/mg/fire-01.png'); clear_box(im)
    d = ImageDraw.Draw(im)
    if bangs:
        for j in floor_cols:
            if show_floor == 0: bang(im, cx(j), False, True)
        for j in ceil_cols:
            if show_ceil == 0: bang(im, cx(j), True, ceil_next or show_floor > 0)
    for j in floor_cols:
        if show_floor: flame(im, cx(j), cw * 0.85, True, show_floor)
    for j in ceil_cols:
        if show_ceil: flame(im, cx(j), cw * 0.85, False, show_ceil)
    for j in safe:
        d.rectangle((cx(j) - cw / 2 + 2, BY + BH - 6, cx(j) + cw / 2 - 2, BY + BH - 2), fill=(70, 96, 58))
    if hik is not None: hiker(im, cx(hik), BY + BH - 40)
    # the tier box
    d.rectangle((1046, 22, 1256, 76), fill=DARK); d.text((1151, 49), tier, font=f_game(26), fill=(222, 232, 196), anchor='mm')
    return im

random.seed(3)
safe1 = [2, 7, 10]
rest = [j for j in range(C) if j not in safe1]
floorA = rest[0::2]; ceilB = rest[1::2]
p1 = fire_frame(safe1, floorA, ceilB, hik=7)
p2 = fire_frame(safe1, floorA, ceilB, show_floor=1.0, hik=7)
p3 = fire_frame(safe1, floorA, ceilB, show_floor=0.0, show_ceil=1.0, bangs=False, hik=7)
safe5 = [5]
rest5 = [j for j in range(C) if j not in safe5]
p4 = fire_frame(safe5, rest5[0::2], rest5[1::2], show_floor=1.0, hik=5, tier='TIER V')
P = [caption(small(p1), '1. The warning', '"!" only over columns that will burn: below for the floor wave, above for the'),
     caption(small(p2), '2. The floor wave', 'Each flame reaches the ceiling, full width until its tip. Tier I: [3] safe columns.'),
     caption(small(p3), '3. The ceiling wave, [1.0] s later', 'It reaches the floor. The gap between the waves is longer than now.'),
     caption(small(p4), '4. Tier V', 'Only [1] column stays safe. Find the one with no "!" at either end.')]
# fix the first caption (two lines)
P[0] = caption(small(p1), '1. The warning', '"!" only where flames come: below = floor wave, above = ceiling wave (next).')
board(P, 2, '/home/claude/pkg39/mockups/monster-1-fire.png', 'Woods Monster: Fire (spec 76, section 9.1)')

# ------------------------------------------------------------ rune circles
def ring(d, x, y, r, col, width=4, runes=6, fill=None):
    if fill: d.ellipse((x - r, y - r, x + r, y + r), fill=fill)
    d.ellipse((x - r, y - r, x + r, y + r), outline=col, width=width)
    for k in range(runes):
        a = k / runes * 2 * math.pi - math.pi / 2
        rx, ry = x + r * math.cos(a), y + r * math.sin(a)
        d.line((rx - 7, ry, rx + 7, ry), fill=col, width=3); d.line((rx, ry - 7, rx, ry + 7), fill=col, width=3)

def rune_frame(circles, hik=None, extra=None, tier='TIER III'):
    im = base('/tmp/mg/fire-01.png'); clear_box(im)
    ov = Image.new('RGBA', im.size, (0, 0, 0, 0)); d = ImageDraw.Draw(ov)
    for c in circles:
        x, y, r, kind = c
        if kind == 'purple':
            ring(d, x, y, r * 1.25, (180, 130, 235, 90), width=2, runes=0)
            ring(d, x, y, r, (196, 150, 255, 255), fill=(150, 90, 220, 95))
        elif kind == 'red':
            ring(d, x, y, r, (240, 90, 70, 255), fill=(220, 60, 50, 120))
        elif kind == 'yellow':
            ring(d, x, y, r, (250, 214, 90, 255), fill=(240, 200, 60, 80))
            for k in range(8):
                a = k / 8 * 2 * math.pi + 0.3; dist = r + 40 + (k % 3) * 46
                sx, sy = x + dist * math.cos(a), y + dist * math.sin(a)
                if BX + 10 < sx < BX + BW - 10 and BY + 10 < sy < BY + BH - 10:
                    pts = [(sx + 11 * math.cos(t * math.pi / 5 - math.pi / 2) * (1 if t % 2 == 0 else 0.45), sy + 11 * math.sin(t * math.pi / 5 - math.pi / 2) * (1 if t % 2 == 0 else 0.45)) for t in range(10)]
                    d.polygon(pts, fill=(250, 224, 120, 255))
        elif kind == 'blue':
            ring(d, x, y, r, (110, 180, 255, 255), fill=(80, 150, 240, 90))
        elif kind == 'blueWarn':
            ring(d, x, y, r, (110, 180, 255, 255), fill=(80, 150, 240, 90))
        elif kind == 'blueFire':
            # flames everywhere in the box outside the circle
            m = Image.new('L', im.size, 0); md = ImageDraw.Draw(m)
            md.rectangle((BX, BY, BX + BW - 1, BY + BH - 1), fill=255); md.ellipse((x - r, y - r, x + r, y + r), fill=0)
            fl = Image.new('RGBA', im.size, (0, 0, 0, 0)); fd = ImageDraw.Draw(fl)
            fd.rectangle((BX, BY, BX + BW, BY + BH), fill=(110, 128, 80, 255))
            far = 900
            for k in range(36):
                a0 = k / 36 * 2 * math.pi
                for (wid, col, reach) in [(0.085, FL3 + (255,), 0), (0.06, FL + (255,), 10), (0.025, FL2 + (255,), 26)]:
                    tip = (x + (r + 6 + reach) * math.cos(a0), y + (r + 6 + reach) * math.sin(a0))
                    pts = [tip, (x + far * math.cos(a0 - wid * 2), y + far * math.sin(a0 - wid * 2)), (x + far * math.cos(a0 + wid * 2), y + far * math.sin(a0 + wid * 2))]
                    fd.polygon(pts, fill=col)
            ov.paste(fl, (0, 0), m)
            ring(d, x, y, r, (110, 180, 255, 255), fill=None)
    im = Image.alpha_composite(im.convert('RGBA'), ov).convert('RGB')
    d = ImageDraw.Draw(im)
    if extra == 'blueWarn':
        x, y, r, _ = circles[0]
        d.rectangle((x - 16, y - r - 50, x + 16, y - r - 12), fill=(232, 238, 210), outline=DARK, width=2)
        d.text((x, y - r - 31), '!', font=f_game(28), fill=DARK, anchor='mm')
    if hik: hiker(im, *hik, col=(233, 180, 76))
    d.rectangle((1046, 22, 1256, 76), fill=DARK); d.text((1151, 49), tier, font=f_game(26), fill=(222, 232, 196), anchor='mm')
    return im

cx0, cy0 = BX + BW * 0.42, BY + BH * 0.5
R = [96, 104, 112, 120, 128]
rp = [
    caption(small(rune_frame([(cx0, cy0, R[0], 'purple')], hik=(int(cx0 + 30), int(cy0 + 20)), tier='TIER I')), 'Purple (Tier I+)', 'Sits [4] s and grows slowly to [1.8]x. Inside, you move at [50]% speed.'),
    caption(small(rune_frame([(cx0, cy0, R[1], 'red')], hik=(int(cx0 + 170), int(cy0 + 60)), tier='TIER II')), 'Red (Tier II+)', 'Stays its size for [3] s. Inside it hurts: get out and stay out.'),
    caption(small(rune_frame([(cx0, cy0, R[2], 'yellow')], hik=(int(cx0 - 20), int(cy0 + 30)), tier='TIER III')), 'Yellow (Tier III+)', 'Shoots small stars from its middle every [0.6] s. Step in: [+40]% speed for [2] s.'),
    caption(small(rune_frame([(cx0 + 120, cy0, R[2], 'blueWarn')], hik=(int(cx0 + 40), int(cy0 + 40)), extra='blueWarn', tier='TIER III')), 'Blue (Tier III+): the "!"', 'Sits [2 to 4] s (random), then shows "!". [1] s later the fire comes. Get inside.'),
    caption(small(rune_frame([(cx0 + 120, cy0, R[2], 'blueFire')], hik=(int(cx0 + 120), int(cy0 + 30)), tier='TIER III')), 'Blue: the fire', 'Flames come in from the box\'s edges, all round it. Its circle is the only safe spot.'),
    caption(small(rune_frame([(BX + 190, cy0 - 40, R[4], 'red'), (BX + 500, cy0 + 50, R[4], 'purple')], hik=(BX + 340, int(cy0 + 120)), tier='TIER V')), 'Tier V: two or three at once', 'Each a different color; never blue with red, never two blues.'),
]
board(rp, 3, '/home/claude/pkg39/mockups/monster-2-rune-circles.png', 'Woods Monster: rune circles (spec 76, section 9.2)')

# ------------------------------------------------------------ fly block swat
fb = Image.open('/tmp/mg/fly-00.png').convert('RGB')
fly = fb.crop((976, 612, 1024, 662)).convert('RGBA')
px = fly.load()
for yy in range(fly.height):
    for xx in range(fly.width):
        r_, g_, b_, a_ = px[xx, yy]
        if r_ > 160 and g_ > 175: px[xx, yy] = (0, 0, 0, 0)
CX, CY = 640, 432
def fly_frame(state):
    im = Image.open('/tmp/mg/fly-02.png').convert('RGB').crop((0, 0, 1280, 960))
    d = ImageDraw.Draw(im)
    # remove the existing swatter (redraw ring area above center)
    d.rectangle((596, 248, 686, 318), fill=PALE)
    d.line((640, 248, 640, 318), fill=(150, 165, 115), width=1)
    ext = 150 if state == 'swat' else 0
    hy = 258 - ext
    # flies in the lane
    flies = [(628, 190), (650, 120), (632, 40)] if state != 'after' else [(632, 40)]
    for fx, fy in flies:
        if state == 'swat' and fy > hy - 20:
            continue
        im.paste(fly, (fx - 24, fy - 25), fly)
    if state == 'swat':
        for fx, fy in [(612, 175), (668, 150)]:
            for k in range(6):
                a = k / 6 * 2 * math.pi
                d.line((fx, fy, fx + 22 * math.cos(a), fy + 22 * math.sin(a)), fill=DARK, width=3)
            d.ellipse((fx - 6, fy - 6, fx + 6, fy + 6), fill=DARK)
        for k in range(5):
            d.line((610 + k * 15, hy + 50, 610 + k * 15, hy + 120), fill=(222, 232, 196), width=3)
        d.text((710, hy + 10), 'SWAT!', font=f_game(30), fill=DARK)
    # handle and head
    d.rectangle((633, hy + 30, 647, 314), fill=DARK)
    d.rectangle((604, hy, 676, hy + 34), fill=(222, 232, 196), outline=DARK, width=4)
    for k in range(4): d.line((618 + k * 15, hy + 7, 618 + k * 15, hy + 27), fill=(90, 110, 70), width=3)
    # the cooldown arc in the hiker's color
    col = (74, 144, 226)
    if state == 'ready':
        d.arc((CX - 128, CY - 128, CX + 128, CY + 128), 250, 290, fill=col, width=12)
        d.text((CX, CY + 170), 'SWAT READY', font=f_game(24), fill=DARK, anchor='mm')
    elif state == 'after':
        d.arc((CX - 128, CY - 128, CX + 128, CY + 128), 0, 360, fill=(160, 176, 124), width=6)
        d.arc((CX - 128, CY - 128, CX + 128, CY + 128), -90, -90 + 360 * 0.4, fill=col, width=10)
        d.text((CX, CY + 170), 'SWAT IN 1.2 S', font=f_game(24), fill=DARK, anchor='mm')
    return im
fp = [
    caption(small(fly_frame('ready')), '1. Ready', 'Space, or click the swatter (phone: the SWAT button, or tap the swatter).'),
    caption(small(fly_frame('swat')), '2. Swat', 'It shoots [40] units out along its row and back in [0.18] s. Flies there are out.'),
    caption(small(fly_frame('after')), '3. Cooldown', 'A ring in the hiker\'s color fills over [2] s. A bee hit by a swat stings.'),
]
board(fp, 3, '/home/claude/pkg39/mockups/flyblock-swat.png', 'Fly Block: the swat (spec 76, section 8)')
print('ok')
