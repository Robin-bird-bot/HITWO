"""How Hard?'s trail map: the land under the trails (spec 54, section 5.3).

python3 map_art.py <out dir>

Writes how-hard-map.png (1720x600: drawn at 2x for an 860x300 map) and trails.ts (the three
trails' points, in map units, for the SVG drawn over it). In the look of a modern resort trail
map: shaded hills with faint contour lines, a meadow, a dense conifer forest, an alpine slope
under a snowy peak, a creek into a small lake, and a trailhead lodge where all three trails start.
"""
import json
import math
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter

S = 2  # drawn at 2x
W, H = 860, 300
TRAILHEAD = (60, 246)
SUMMIT = (772, 98)

# The three trails, in map units. Easy is long and gentle; Medium winds; Hard climbs early and
# zigzags hard up the peak. All start at the trailhead and end at the summit.
TRAILS = {
    'easy': [TRAILHEAD, (120, 266), (190, 262), (240, 236), (250, 196), (282, 168), (340, 164),
             (380, 190), (396, 236), (450, 262), (520, 258), (560, 224), (566, 180), (604, 150),
             (664, 150), (712, 176), (770, 196), (816, 170), (800, 134), (760, 120), SUMMIT],
    'medium': [TRAILHEAD, (92, 216), (132, 226), (162, 196), (150, 160), (186, 128), (240, 122),
               (270, 154), (300, 196), (346, 204), (380, 172), (384, 128), (424, 100), (482, 104),
               (510, 140), (546, 170), (600, 160), (626, 124), (666, 110), (704, 128), (738, 116), SUMMIT],
    'hard': [TRAILHEAD, (84, 230), (58, 218), (86, 204), (58, 190), (88, 176), (62, 162), (96, 148),
             (150, 104), (176, 76), (226, 70), (250, 104), (246, 150), (280, 190), (316, 214),
             (344, 204), (322, 190), (348, 176), (324, 162), (350, 148), (328, 134), (356, 120),
             (408, 92), (456, 72), (512, 78), (540, 112), (536, 150), (576, 176), (618, 160),
             (646, 144), (624, 132), (654, 120), (630, 108), (662, 98), (694, 104), (720, 90),
             (748, 98), SUMMIT],
}
SMOOTH = {'easy': True, 'medium': True, 'hard': False}
# Hard is drawn as straight runs with tight round hairpins (corner radius 5), not smooth curves.
# Normal length (Easy, Medium) starts here: the point where the trail enters Biome 2 for good.
NORMAL_START = {'easy': 6, 'medium': 9}
B12 = 300  # Biome 1 | Biome 2, about
B23 = 600  # Biome 2 | Biome 3, about


def catmull(pts, n=10):
    out = []
    for i in range(len(pts) - 1):
        p0, p1, p2, p3 = pts[max(0, i - 1)], pts[i], pts[i + 1], pts[min(len(pts) - 1, i + 2)]
        for k in range(n):
            t = k / n
            t2, t3 = t * t, t * t * t
            out.append(tuple(0.5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2
                                    + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3) for j in (0, 1)))
    out.append(pts[-1])
    return out


def polyline(name):
    pts = TRAILS[name]
    if SMOOTH[name]:
        return catmull(pts)
    out = []
    for a, b in zip(pts, pts[1:]):
        for k in range(8):
            out.append((a[0] + (b[0] - a[0]) * k / 8, a[1] + (b[1] - a[1]) * k / 8))
    out.append(pts[-1])
    return out


def border(y, base, amp, seed):
    """A wavy biome edge: its x at each y."""
    return base + amp * np.sin(y / 37.0 + seed) + amp * 0.5 * np.sin(y / 13.0 + seed * 2.1)


def main(outdir):
    rng = np.random.default_rng(7)
    w, h = W * S, H * S
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    X, Y = xx / S, yy / S

    # Height: rising to the right, a big peak, a few ridges off it, rolling hills.
    hgt = 0.35 * (X / W) + 0.25 * (1 - Y / H)
    d = np.hypot(X - SUMMIT[0], (Y - SUMMIT[1]) * 1.1)
    # A faceted peak: a cone with sharp ridges running off it.
    hgt += 1.15 * np.clip(1 - d / 175.0, 0, 1) ** 1.4 + 0.25 * np.exp(-(d / 240.0) ** 2)
    for ang, length, wdt in ((150, 150, 20), (195, 230, 24), (228, 200, 20), (262, 160, 18), (300, 120, 16), (20, 110, 16)):
        a = math.radians(ang)
        ux, uy = math.cos(a), math.sin(a)
        px, py = X - SUMMIT[0], Y - SUMMIT[1]
        along = px * ux + py * uy
        across = -px * uy + py * ux
        ridge = np.clip(1 - np.abs(across) / wdt, 0, 1) * np.clip(1 - along / length, 0, 1) * (along > 0)
        hgt += 0.3 * ridge
    noise = sum(gaussian_filter(rng.normal(0, 1, (h, w)), s) * a for s, a in ((40, 9.0), (16, 2.2), (6, 0.5)))
    hgt += 0.09 * noise

    # Biome areas, with wavy edges.
    b12 = border(Y, B12, 10, 0.7)
    b23 = border(Y, B23, 12, 2.3)
    meadow = X < b12
    forest = (X >= b12) & (X < b23)
    alpine = X >= b23

    col = np.zeros((h, w, 3), np.float32)
    col[meadow] = (190, 212, 146)
    col[forest] = (150, 182, 128)
    col[alpine] = (200, 196, 182)
    # Soften the edges between areas.
    for c in range(3):
        col[..., c] = gaussian_filter(col[..., c], 3 * S)
    # Snow near the top, and rock streaks on the alpine slope.
    snow = np.clip((hgt - 1.26) / 0.08, 0, 1) * alpine
    col = col * (1 - snow[..., None]) + np.array([246, 246, 242]) * snow[..., None]

    # Hill shade from the upper left.
    gy, gx = np.gradient(hgt * 400)
    nx, ny, nz = -gx, -gy, np.full_like(gx, 1.0)
    n = np.sqrt(nx * nx + ny * ny + nz * nz)
    L = np.array([-0.6, -0.7, 0.75])
    L /= np.linalg.norm(L)
    shade = (nx * L[0] + ny * L[1] + nz * L[2]) / n
    relief = np.where(alpine, 0.5 + 0.58 * shade, 0.74 + 0.38 * shade)
    relief = gaussian_filter(relief, 0.8)
    col *= relief[..., None]

    # Faint contour lines.
    lv = hgt * 22
    frac = np.abs(lv - np.round(lv))
    contour = (frac < 0.06).astype(np.float32)
    contour = gaussian_filter(contour, 0.6)
    slope = np.hypot(gx, gy)
    contour *= np.clip(1.6 - slope / 2.5, 0, 1) * (1 - snow) * np.clip((d - 40) / 40, 0, 1)
    col = col * (1 - 0.16 * contour[..., None])

    img = Image.fromarray(np.clip(col, 0, 255).astype(np.uint8), 'RGB').convert('RGBA')
    dr = ImageDraw.Draw(img)

    # The creek: off the peak's flank, down through the forest, into a lake in the meadow.
    creek = catmull([(706, 186), (668, 200), (640, 222), (606, 226), (566, 238), (540, 262), (522, 300)], 8)
    pts = [(x * S, y * S) for x, y in creek]
    dr.line(pts, fill=(226, 240, 246), width=7 * S // 2 + 2, joint='curve')
    dr.line(pts, fill=(96, 160, 196), width=3 * S // 2 + 2, joint='curve')
    lake = [(84, 52), (74, 34), (48, 28), (26, 36), (22, 54), (38, 68), (68, 66)]
    dr.polygon([(x * S, y * S) for x, y in lake], fill=(226, 240, 246))
    lake_in = [(80, 51), (71, 37), (49, 32), (30, 38), (26, 53), (40, 64), (66, 62)]
    dr.polygon([(x * S, y * S) for x, y in lake_in], fill=(108, 170, 204))

    # Where trees can't go: near the trails, the creek, the lake, the lodge and the snow.
    block = np.zeros((h, w), bool)
    bm = Image.new('L', (w, h), 0)
    bd = ImageDraw.Draw(bm)
    for name in TRAILS:
        bd.line([(x * S, y * S) for x, y in polyline(name)], fill=255, width=9 * S, joint='curve')
    bd.line(pts, fill=255, width=8 * S, joint='curve')
    bd.polygon([(x * S, y * S) for x, y in lake], fill=255)
    bd.ellipse([(TRAILHEAD[0] - 34) * S, (TRAILHEAD[1] - 26) * S, (TRAILHEAD[0] + 34) * S, (TRAILHEAD[1] + 30) * S], fill=255)
    block = np.array(bm) > 0

    # Trees: a dense conifer forest, scattered ones in the meadow and low on the alpine slope.
    trees = []
    tries = 26000
    tx = rng.uniform(0, W, tries)
    ty = rng.uniform(8, H, tries)
    for x, y in zip(tx, ty):
        ix, iy = int(x * S), int(y * S)
        if ix >= w or iy >= h or block[iy, ix]:
            continue
        b1 = border(y, B12, 10, 0.7)
        b2 = border(y, B23, 12, 2.3)
        if x < b1:
            p = 0.025 + 0.06 * np.clip((x - (b1 - 70)) / 70, 0, 1)
        elif x < b2:
            # Dense, with a few clearings.
            clear = noise[iy, ix] > 1.1
            p = 0.05 if clear else 0.42
        else:
            p = 0.12 * np.clip(1 - (hgt[iy, ix] - 0.62) / 0.3, 0, 1)
        if rng.random() < p:
            trees.append((x, y))
    trees.sort(key=lambda t: t[1])
    shadow_l = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow_l)
    for x, y in trees:
        s = rng.uniform(0.85, 1.25)
        sd.ellipse([(x + 1) * S, (y - 1.5 * s) * S, (x + 7 * s) * S, (y + 1.6 * s) * S], fill=(20, 40, 20, 70))
    shadow_l = shadow_l.filter(ImageFilter.GaussianBlur(1.2 * S))
    img.alpha_composite(shadow_l)
    dr = ImageDraw.Draw(img)
    for x, y in trees:
        s = rng.uniform(0.85, 1.25)
        hh, ww = 9.5 * s, 3.4 * s
        dark = tuple(int(c) for c in rng.choice([(38, 66, 44), (44, 74, 48), (34, 58, 40)]))
        light = tuple(min(255, c + 26) for c in dark)
        top = (x * S, (y - hh) * S)
        dr.polygon([top, ((x - ww) * S, y * S), (x * S, y * S)], fill=light)
        dr.polygon([top, (x * S, y * S), ((x + ww) * S, y * S)], fill=dark)

    # The trailhead: a small lodge with a gravel lot.
    lx, ly = TRAILHEAD
    dr.rounded_rectangle([(lx - 30) * S, (ly + 6) * S, (lx - 6) * S, (ly + 22) * S], radius=3 * S, fill=(176, 172, 162))
    dr.rectangle([(lx + 6) * S, (ly + 4) * S, (lx + 22) * S, (ly + 16) * S], fill=(150, 96, 64))
    dr.polygon([((lx + 3) * S, (ly + 5) * S), ((lx + 14) * S, (ly - 4) * S), ((lx + 25) * S, (ly + 5) * S)], fill=(110, 62, 44))
    dr.rectangle([(lx + 12) * S, (ly + 10) * S, (lx + 16) * S, (ly + 16) * S], fill=(70, 44, 30))

    img.convert('RGB').save(f'{outdir}/how-hard-map.png', optimize=True)
    with open(f'{outdir}/trails.ts', 'w') as f:
        f.write('/** How Hard?\'s trail map: the three trails, in map units (860 x 300). */\n')
        f.write(f'export const TRAILHEAD = {list(TRAILHEAD)};\nexport const SUMMIT = {list(SUMMIT)};\n')
        f.write(f'export const TRAILS = {json.dumps({k: [list(p) for p in v] for k, v in TRAILS.items()})};\n')
        f.write(f'export const SMOOTH = {json.dumps(SMOOTH)};\n')
        f.write(f'export const NORMAL_START = {json.dumps(NORMAL_START)};\n')


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else '.')
