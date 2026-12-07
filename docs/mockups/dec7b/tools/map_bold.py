"""How Hard?'s trail map in the bold, simple style (spec 54, section 5.3): flat shapes, crisp
edges, fine contour lines, no painted trees. Two palettes: 'neutral' (whites, off-whites and
browns) and 'color'.

python3 map_bold.py <out dir>   ->  how-hard-map-neutral.png, how-hard-map-color.png (1720x600, 2x)
Uses map_art.py's trails, so both styles share the same routes.
"""
import importlib.util
import math
import os
import sys
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter

here = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('map_art', os.path.join(here, 'map_art.py'))
MA = importlib.util.module_from_spec(spec)
spec.loader.exec_module(MA)

S, W, H = MA.S, MA.W, MA.H

PALETTES = {
    'neutral': {
        'meadow': (247, 242, 231), 'forest': (232, 221, 199), 'alpine': (238, 232, 220),
        'stand': (214, 198, 170), 'stand_meadow': (232, 221, 199),
        'facet': [(224, 214, 196), (201, 186, 160), (176, 158, 130)], 'snow': (255, 254, 250),
        'contour': (168, 146, 112), 'water': (178, 196, 196), 'water_edge': (250, 247, 240),
        'lot': (196, 188, 174), 'lodge': (92, 64, 44), 'roof': (60, 40, 28), 'edge': (186, 166, 134),
    },
    'color': {
        'meadow': (218, 236, 172), 'forest': (170, 210, 140), 'alpine': (222, 216, 236),
        'stand': (112, 172, 104), 'stand_meadow': (182, 218, 146),
        'facet': [(206, 198, 228), (176, 164, 210), (146, 132, 186)], 'snow': (255, 255, 255),
        'contour': (88, 120, 80), 'water': (92, 176, 226), 'water_edge': (236, 248, 255),
        'lot': (190, 190, 196), 'lodge': (196, 74, 52), 'roof': (120, 40, 30), 'edge': (120, 150, 100),
    },
}


def fields():
    rng = np.random.default_rng(7)
    w, h = W * S, H * S
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    X, Y = xx / S, yy / S
    SX, SY = MA.SUMMIT
    hgt = 0.35 * (X / W) + 0.25 * (1 - Y / H)
    d = np.hypot(X - SX, (Y - SY) * 1.1)
    hgt += 1.15 * np.clip(1 - d / 175.0, 0, 1) ** 1.4 + 0.25 * np.exp(-(d / 240.0) ** 2)
    for ang, length, wdt in ((150, 150, 20), (195, 230, 24), (228, 200, 20), (262, 160, 18), (300, 120, 16), (20, 110, 16)):
        a = math.radians(ang)
        ux, uy = math.cos(a), math.sin(a)
        px, py = X - SX, Y - SY
        along = px * ux + py * uy
        across = -px * uy + py * ux
        hgt += 0.3 * np.clip(1 - np.abs(across) / wdt, 0, 1) * np.clip(1 - along / length, 0, 1) * (along > 0)
    noise = sum(gaussian_filter(rng.normal(0, 1, (h, w)), s) * a for s, a in ((40, 9.0), (16, 2.2), (6, 0.5)))
    hgt += 0.09 * noise
    b12 = MA.border(Y, MA.B12, 10, 0.7)
    b23 = MA.border(Y, MA.B23, 12, 2.3)
    return X, Y, hgt, noise, d, b12, b23


def render(name, P, F):
    X, Y, hgt, noise, d, b12, b23 = F
    h, w = hgt.shape
    meadow, forest, alpine = X < b12, (X >= b12) & (X < b23), X >= b23
    col = np.zeros((h, w, 3), np.float32)
    col[meadow] = P['meadow']
    col[forest] = P['forest']
    col[alpine] = P['alpine']
    # Stands of trees: flat blobs, thick in the forest, a few in the meadow.
    blob = gaussian_filter(np.random.default_rng(3).normal(0, 1, (h, w)), 14 * S)
    blob /= blob.std()
    stand_f = forest & (blob > -0.55)
    stand_m = meadow & (blob > 1.1)
    stand_a = alpine & (blob > 0.9) & (d > 170)
    col[stand_m] = P['stand_meadow']
    col[stand_f | stand_a] = P['stand']
    # The peak in flat facets, and snow.
    gy, gx = np.gradient(hgt * 400)
    nx, ny = -gx, -gy
    n = np.sqrt(nx * nx + ny * ny + 1)
    L = np.array([-0.6, -0.7, 0.75])
    L /= np.linalg.norm(L)
    shade = (nx * L[0] + ny * L[1] + L[2]) / n

    # Fine contour lines.
    sm = gaussian_filter(hgt, 5 * S)
    lv = sm * 26
    frac = np.abs(lv - np.round(lv))
    sgy, sgx = np.gradient(lv)
    width = np.hypot(sgx, sgy) * 1.1 + 1e-6
    line = np.clip(1.2 - frac / width, 0, 1) * (d > 24)
    img = Image.fromarray(np.clip(col, 0, 255).astype(np.uint8), 'RGB')
    dr = ImageDraw.Draw(img)
    # The peak in bold flat faces between ridges, lit from the upper left, with a snowcap.
    SX, SY = MA.SUMMIT
    ridges = [(18, 84), (60, 100), (104, 122), (150, 112), (192, 150), (228, 128), (262, 120), (298, 90), (336, 96)]
    ends = []
    for ang, ln in ridges:
        a_ = math.radians(ang)
        ends.append((SX + math.cos(a_) * ln, SY + math.sin(a_) * ln * 0.9))
    lightdir = np.array([-0.6, -0.8])
    for i in range(len(ends)):
        e1, e2 = ends[i], ends[(i + 1) % len(ends)]
        mid = np.array([(e1[0] + e2[0]) / 2 - SX, (e1[1] + e2[1]) / 2 - SY])
        mid /= np.linalg.norm(mid) + 1e-9
        lit = float(mid @ lightdir)
        tone = P['facet'][0] if lit > 0.35 else P['facet'][1] if lit > -0.35 else P['facet'][2]
        dr.polygon([(SX * S, SY * S), (e1[0] * S, e1[1] * S), (e2[0] * S, e2[1] * S)], fill=tone)
    snow_pts = []
    for i, (ang, ln) in enumerate(ridges):
        a_ = math.radians(ang)
        r1 = ln * 0.46
        snow_pts.append((SX + math.cos(a_) * r1, SY + math.sin(a_) * r1 * 0.9))
        a2 = math.radians((ang + ridges[(i + 1) % len(ridges)][0] + (360 if i == len(ridges) - 1 else 0)) / 2)
        r2 = ln * 0.32
        snow_pts.append((SX + math.cos(a2) * r2, SY + math.sin(a2) * r2 * 0.9))
    dr.polygon([(x * S, y * S) for x, y in snow_pts], fill=P['snow'])
    for e in ends:
        dr.line([(SX * S, SY * S), (e[0] * S, e[1] * S)], fill=P['facet'][2], width=2)
    # Contour lines over everything but the snow.
    arr = np.array(img).astype(np.float32)
    snowmask = np.all(arr == np.array(P['snow']), axis=-1)
    a = (0.42 * line * (~snowmask))[..., None]
    arr = arr * (1 - a) + np.array(P['contour']) * a
    img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), 'RGB')
    dr = ImageDraw.Draw(img)
    # Biome edges: a thin line.
    for edge in (b12, b23):
        ys = np.arange(0, h, 2)
        pts = [(float(edge[y, 0]) * S, float(y)) for y in ys]
        dr.line(pts, fill=P['edge'], width=2)
    # Water: the creek and the lake, flat.
    creek = MA.catmull([(706, 186), (668, 200), (640, 222), (606, 226), (566, 238), (540, 262), (522, 300)], 8)
    pts = [(x * S, y * S) for x, y in creek]
    dr.line(pts, fill=P['water_edge'], width=9, joint='curve')
    dr.line(pts, fill=P['water'], width=5, joint='curve')
    lake = [(84, 52), (74, 34), (48, 28), (26, 36), (22, 54), (38, 68), (68, 66)]
    dr.polygon([(x * S, y * S) for x, y in lake], fill=P['water_edge'])
    lake_in = [(80, 51), (71, 37), (49, 32), (30, 38), (26, 53), (40, 64), (66, 62)]
    dr.polygon([(x * S, y * S) for x, y in lake_in], fill=P['water'])
    # The trailhead: a lodge and a lot, as bold blocks.
    lx, ly = MA.TRAILHEAD
    dr.rounded_rectangle([(lx - 34) * S, (ly + 6) * S, (lx - 6) * S, (ly + 24) * S], radius=4 * S, fill=P['lot'])
    dr.rectangle([(lx + 6) * S, (ly + 4) * S, (lx + 24) * S, (ly + 18) * S], fill=P['lodge'])
    dr.polygon([((lx + 3) * S, (ly + 5) * S), ((lx + 15) * S, (ly - 5) * S), ((lx + 27) * S, (ly + 5) * S)], fill=P['roof'])
    img.save(os.path.join(OUT, f'how-hard-map-{name}.png'), optimize=True)


if __name__ == '__main__':
    OUT = sys.argv[1] if len(sys.argv) > 1 else '.'
    F = fields()
    for name, P in PALETTES.items():
        render(name, P, F)
