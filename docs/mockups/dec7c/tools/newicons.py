import sys, math
sys.path.insert(0, '/home/claude/work26')
from pix import *
from PIL import ImageDraw
OL = 30           # outline, like Wyatt's icons
WHITE = (255, 255, 255, 255); BLACK = (0, 0, 0, 255)

def card(w, h, emblem=True):
    pad = 4
    im = Image.new('RGBA', (w + pad * 2, h + pad * 2)); d = ImageDraw.Draw(im)
    d.rounded_rectangle([pad, pad, pad + w, pad + h], radius=34, fill=WHITE, outline=BLACK, width=OL)
    if emblem:
        cx, cy, r = pad + w / 2, pad + h / 2, w * 0.27
        d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=BLACK, width=18)
        d.polygon([(cx - r * 0.72, cy + r * 0.42), (cx - r * 0.1, cy - r * 0.5), (cx + r * 0.22, cy - r * 0.05), (cx + r * 0.42, cy - r * 0.28), (cx + r * 0.75, cy + r * 0.42)], fill=BLACK)
    return im

def place(canvas, im, cx, cy, deg):
    r = im.rotate(-deg, resample=Image.BICUBIC, expand=True)
    canvas.alpha_composite(r, (int(round(cx - r.width / 2)), int(round(cy - r.height / 2))))

def fit(canvas, box=(560, 865), size=(640, 638)):
    bb = canvas.getbbox(); c = canvas.crop(bb)
    s = min(size[0] / c.width, size[1] / c.height, 1.0)
    print('  fit scale', round(s, 2), c.size)
    c = c.resize((round(c.width * s), round(c.height * s)), Image.LANCZOS)
    out = Image.new('RGBA', (1120, 1800))
    out.alpha_composite(c, (int(box[0] - c.width / 2), int(box[1] - c.height / 2)))
    return out

def fan(n, spread, cw=250, ch=350, pivot_drop=520):
    big = Image.new('RGBA', (2400, 2400))
    px, py = 1200, 1200 + pivot_drop
    order = sorted(range(n), key=lambda i: -abs(i - (n - 1) / 2))   # outer first, middle on top
    for i in order:
        a = (i - (n - 1) / 2) * spread
        rad = math.radians(a)
        cx = px + math.sin(rad) * pivot_drop; cy = py - math.cos(rad) * pivot_drop
        place(big, card(cw, ch, emblem=(i == (n - 1) // 2 and n % 2 == 1) or n == 2), cx, cy, a)
    return big

def heart_mask(S, size=2400):
    pts = []
    for k in range(400):
        t = k / 400 * 2 * math.pi
        pts.append((16 * math.sin(t) ** 3 * S, -(13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) * S))
    return pts

def clover(S=8.6):
    W = 2400; cx, cy = 1200, 1100
    leaves = []
    base = heart_mask(S)
    tip_y = max(p[1] for p in base)            # the point of the heart
    for ang in (0, 90, 180, 270):
        rad = math.radians(ang)
        im = Image.new('L', (W, W)); d = ImageDraw.Draw(im)
        pts = []
        for x, y in base:
            y2 = y - tip_y + 10                  # tip just past the middle
            xr = x * math.cos(rad) - y2 * math.sin(rad)
            yr = x * math.sin(rad) + y2 * math.cos(rad)
            pts.append((cx + xr, cy + yr))
        d.polygon(pts, fill=255)
        leaves.append(np.array(im) > 0)
    st = Image.new('L', (W, W)); d = ImageDraw.Draw(st)
    d.line([(cx + 30, cy + 30), (cx + 110, cy + 200), (cx + 230, cy + 330)], fill=255, width=50, joint='curve')
    stem = np.array(st) > 0
    U = stem.copy()
    for L in leaves: U |= L
    out = np.zeros((W, W, 4), np.uint8)
    out[ndimage.binary_dilation(U, iterations=OL) & ~U] = BLACK
    out[U] = WHITE
    LU = np.zeros_like(U)
    for L in leaves: LU |= L
    for M in leaves:
        edge = ndimage.binary_dilation(M, iterations=8) & ~ndimage.binary_erosion(M, iterations=8)
        out[edge & U] = BLACK
    # the stem sits behind the leaves: its edge only shows outside them
    sedge = ndimage.binary_dilation(stem, iterations=8) & ~ndimage.binary_erosion(stem, iterations=8)
    out[sedge & U & ~LU] = BLACK
    return Image.fromarray(out, 'RGBA')

if __name__ == '__main__':
    mega = fit(fan(5, 8, cw=240, ch=400, pivot_drop=640))
    big = Image.new('RGBA', (2400, 2400))
    for sx in (-1, 1):
        place(big, card(290, 430), 1200 + sx * 182, 1200, sx * 9)
    mini = fit(big)
    luck = fit(clover())
    for name, im in (('mega', mega), ('mini', mini), ('lucky', luck)):
        im.save(f'out/icon-{name}-smooth.png')
        p = pixelate(im)
        if name in ('mega', 'mini'): p = symmetric(p)
        p.save(f'out/icon-{name}-pixel.png')
    out = Image.new('RGB', (3 * 330, 2 * 330), (120, 120, 120))
    for i, n in enumerate(['mega', 'mini', 'lucky']):
        for j, s in enumerate(['smooth', 'pixel']):
            im = Image.open(f'out/icon-{n}-{s}.png').crop((200, 520, 920, 1210)); b = Image.new('RGBA', im.size, (120, 120, 120, 255)); b.alpha_composite(im)
            t = b.convert('RGB'); t.thumbnail((320, 320)); out.paste(t, (5 + i * 330, 5 + j * 330))
    out.save('/tmp/c.png')
