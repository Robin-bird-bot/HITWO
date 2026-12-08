"""The hat sheet kit (spec 55 §17.3): a blank sheet of every non-variant
portrait, debug markers, the same sheet with markers at the current anchors,
and a reader that turns an edited sheet back into anchors.

Layout: 8 columns x 4 rows. Each cell: a 30 px label, 120 px of headroom,
then the 750 x 620 portrait at 50% (375 x 310). 24 px gutters.

Markers (draw them anywhere in the cell, scaled and turned as needed):
- Debug hat: a magenta outline with a CYAN bar (#00FFFF) along its base.
  The bar = the top of the head, as wide as the head.
- Debug glasses: an orange outline with a LIME bar (#00FF00) through the
  middle. The bar = how wide the sunglasses should be, at eye level.
"""
import json, math, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage

P = '/home/claude/hm2/public/assets/portraits/'
ORDER = ['wyatt','mom','ellie','finn','gdog','wink','cody','sherman',
         'pearl','brutus','duke','scarlet','hershal','sinjon','kai','boss-and-gracie',
         'pepper','goldie','loki','coco','muffin','catie','melissa','leah',
         'erin','jackson','anni','mitchell','nathan','ben','mindy','madeline']
COLS, S = 8, 0.5
PW, PH = int(750 * S), int(620 * S)
LABEL, HEAD, GUT = 30, 120, 24
CW, CH = PW, LABEL + HEAD + PH
W = COLS * CW + (COLS + 1) * GUT
H = 4 * CH + 5 * GUT
CYAN = (0, 255, 255); LIME = (0, 255, 0); MAG = (255, 0, 255); ORANGE = (255, 128, 0)
F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 18)
FS = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 15)

def cell(i):
    c, r = i % COLS, i // COLS
    x0 = GUT + c * (CW + GUT); y0 = GUT + r * (CH + GUT)
    return x0, y0, x0, y0 + LABEL + HEAD   # cell origin, picture origin

def blank():
    im = Image.new('RGB', (W, H), (58, 54, 64))
    d = ImageDraw.Draw(im)
    for i, n in enumerate(ORDER):
        x0, y0, px, py = cell(i)
        d.rectangle([x0, y0 + LABEL, x0 + CW - 1, y0 + CH - 1], fill=(205, 212, 203))
        d.rectangle([x0, y0 + LABEL, x0 + CW - 1, y0 + LABEL + HEAD - 1], fill=(222, 227, 220))
        d.text((x0 + 4, y0 + 5), n, fill=(255, 226, 120), font=F)
        p = Image.open(P + n + '.png').convert('RGBA').resize((PW, PH), Image.LANCZOS)
        im.paste(p, (px, py), p)
    return im

def hat_marker(width):
    """Magenta hat outline over a cyan base bar `width` px long (bar centred at the
    returned pivot)."""
    w = int(round(width)); bh = max(6, w // 28); hh = int(w * 0.62)
    m = Image.new('RGBA', (w + 8, hh + bh + 8), (0, 0, 0, 0)); d = ImageDraw.Draw(m)
    ox, base = 4, hh + 4
    t = max(3, w // 40)
    d.line([(ox + w * 0.18, base), (ox + w * 0.26, base - hh * 0.62), (ox + w * 0.5, base - hh * 0.95),
            (ox + w * 0.74, base - hh * 0.62), (ox + w * 0.82, base)], fill=MAG + (255,), width=t, joint='curve')
    d.rectangle([ox, base, ox + w - 1, base + bh - 1], fill=CYAN + (255,))
    return m, (ox + w / 2, base + bh / 2)

def glasses_marker(width):
    w = int(round(width)); bh = max(4, w // 30); lh = int(w * 0.30)
    m = Image.new('RGBA', (w + 8, lh + 8), (0, 0, 0, 0)); d = ImageDraw.Draw(m)
    ox, cy = 4, 4 + lh / 2
    t = max(2, w // 45)
    d.ellipse([ox + w * 0.06, cy - lh / 2, ox + w * 0.46, cy + lh / 2], outline=ORANGE + (255,), width=t)
    d.ellipse([ox + w * 0.54, cy - lh / 2, ox + w * 0.94, cy + lh / 2], outline=ORANGE + (255,), width=t)
    d.rectangle([ox, cy - bh / 2, ox + w - 1, cy + bh / 2], fill=LIME + (255,))
    return m, (ox + w / 2, cy)

def paste_rot(im, m, pivot, at, deg):
    """Paste marker m so its pivot lands at `at`, turned `deg` (clockwise positive)."""
    big = Image.new('RGBA', (m.width * 3, m.height * 3), (0, 0, 0, 0))
    big.paste(m, (m.width, m.height), m)
    pv = (pivot[0] + m.width, pivot[1] + m.height)
    big = big.rotate(-deg, center=pv, resample=Image.NEAREST)
    im.paste(big, (int(round(at[0] - pv[0])), int(round(at[1] - pv[1]))), big)

GLASSES_SCALE = 1.35   # today's sunglasses width = eyes w x 1.35

def placed(anchors):
    im = blank()
    for i, n in enumerate(ORDER):
        x0, y0, px, py = cell(i)
        a = anchors[n]
        ex, ey, ew, er = a['eyes']
        m, pv = glasses_marker(ew * GLASSES_SCALE * PW)
        paste_rot(im, m, pv, (px + ex * PW, py + ey * PH), er)
        for hx, hy, hw, hr in a['head']:
            m, pv = hat_marker(hw * PW)
            paste_rot(im, m, pv, (px + hx * PW, py + hy * PH), hr)
    return im

def bars(region, color, tol=90):
    a = region.astype(int)
    dist = np.sqrt(((a - np.array(color)) ** 2).sum(-1))
    mask = dist < tol
    lab, n = ndimage.label(mask)
    out = []
    for k in range(1, n + 1):
        ys, xs = np.nonzero(lab == k)
        if len(xs) < 30: continue
        pts = np.stack([xs, ys], 1).astype(float); c = pts.mean(0)
        u, s, vt = np.linalg.svd(pts - c, full_matrices=False)
        v = vt[0]
        if v[0] < 0: v = -v
        proj = (pts - c) @ v
        length = proj.max() - proj.min() + 1
        ang = math.degrees(math.atan2(v[1], v[0]))
        out.append((c[0], c[1], length, ang))
    return out

def read(sheet_path):
    im = np.array(Image.open(sheet_path).convert('RGB'))
    res = {}
    for i, n in enumerate(ORDER):
        x0, y0, px, py = cell(i)
        reg = im[y0 + LABEL:y0 + CH, x0:x0 + CW]
        oy = y0 + LABEL
        heads = sorted(bars(reg, CYAN), key=lambda b: b[0])
        eyes = bars(reg, LIME)
        ent = {'head': [[round((x0 + cx - px) / PW, 3), round((oy + cy - py) / PH, 3), round(L / PW, 3), round(a, 1)] for cx, cy, L, a in heads]}
        if eyes:
            cx, cy, L, a = max(eyes, key=lambda b: b[2])
            ent['eyes'] = [round((x0 + cx - px) / PW, 3), round((oy + cy - py) / PH, 3), round(L / PW / GLASSES_SCALE, 3), round(a, 1)]
        res[n] = ent
    return res

if __name__ == '__main__':
    cmd = sys.argv[1]
    if cmd == 'make':
        A = json.load(open('/home/claude/work22/anchors.json'))
        blank().save('hatkit/hat-sheet-blank.png')
        placed(A).save('hatkit/hat-sheet-placed.png')
        m, _ = hat_marker(300); m.save('hatkit/debug-hat.png')
        g, _ = glasses_marker(260); g.save('hatkit/debug-glasses.png')
        print('sheet', W, H)
    elif cmd == 'read':
        out = read(sys.argv[2]); json.dump(out, open(sys.argv[3], 'w'), indent=1); print('read', len(out))
