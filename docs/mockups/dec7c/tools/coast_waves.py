"""The Oregon Coast's waves, redrawn (spec 55, section 1): surf lines that bend with the
coastline and stay on the water, plus small wavelets out at sea. Before / after.

python3 coast_waves.py <out.png>
"""
import math
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import distance_transform_edt, gaussian_filter

W, H = 900, 620
WATER = np.array([63, 141, 170])
DEEP = np.array([52, 124, 156])
LAND = np.array([164, 184, 140])
LAND2 = np.array([150, 172, 128])
SAND = np.array([232, 214, 168])
FOAM = np.array([246, 250, 248])


def coast_mask(rng):
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    edge = 430 + 70 * np.sin(yy / 95.0) + 34 * np.sin(yy / 37.0 + 1.3) + 18 * np.sin(yy / 13.0)
    # A headland and a cove.
    edge -= 120 * np.exp(-((yy - 170) / 55.0) ** 2)
    edge += 90 * np.exp(-((yy - 430) / 60.0) ** 2)
    land = xx > edge
    return land, yy, xx


def base(land, rng):
    img = np.zeros((H, W, 3), np.float32)
    dist_w = distance_transform_edt(~land)
    dist_l = distance_transform_edt(land)
    t = np.clip(dist_w / 220.0, 0, 1)[..., None]
    img[:] = WATER * (1 - t) + DEEP * t
    n = gaussian_filter(rng.normal(0, 1, (H, W)), 18)
    land_col = np.where((n > 0.02)[..., None], LAND, LAND2)
    img[land] = land_col[land]
    sand = land & (dist_l < 9)
    img[sand] = SAND
    return img, dist_w


def before(img):
    out = Image.fromarray(img.astype(np.uint8))
    d = ImageDraw.Draw(out)
    for x in (300, 318, 340):  # straight stripes through land and sea, like today
        d.line([(x, 0), (x, H)], fill=(235, 243, 244), width=2)
    return out


def after(img, dist_w, t=0.35):
    out = img.copy()
    water = dist_w > 0
    # Surf: 3 fronts, offset from the shore, rolling in; each a soft line with a bright crest.
    reach = 70.0
    for f in range(3):
        p = (t + f / 3) % 1
        front = reach * (1 - p) + 4
        a = np.clip(1 - np.abs(dist_w - front) / 2.6, 0, 1) * water
        a *= 0.35 + 0.65 * p
        out = out * (1 - a[..., None] * 0.85) + FOAM * a[..., None] * 0.85
    # The foam right at the edge, and the wet sand line.
    edge = np.clip(1 - dist_w / 4.0, 0, 1) * water
    out = out * (1 - edge[..., None] * 0.7) + FOAM * edge[..., None] * 0.7
    img2 = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))
    # Wavelets out at sea: small curved dashes, parallel-ish to the coast, fading with distance.
    d = ImageDraw.Draw(img2, 'RGBA')
    rng = np.random.default_rng(3)
    for _ in range(140):
        x, y = rng.uniform(10, W - 10), rng.uniform(10, H - 10)
        dw = dist_w[int(y), int(x)]
        if dw < 90 or dw > 600:
            continue
        L = rng.uniform(10, 18)
        alpha = int(150 * max(0.25, 1 - (dw - 90) / 500))
        pts = [(x + i * L / 6, y - 2.2 * math.sin(i / 6 * math.pi)) for i in range(7)]
        d.line(pts, fill=(236, 246, 248, alpha), width=2, joint='curve')
    return img2


if __name__ == '__main__':
    rng = np.random.default_rng(54)
    land, _, _ = coast_mask(rng)
    img, dist_w = base(land, rng)
    b = before(img)
    a = after(img, dist_w)
    sheet = Image.new('RGB', (W * 2 + 30, H + 60), (243, 236, 220))
    sheet.paste(b, (10, 50))
    sheet.paste(a, (W + 20, 50))
    dr = ImageDraw.Draw(sheet)
    try:
        from PIL import ImageFont
        f = ImageFont.truetype('/home/claude/hm2/public/assets/fonts/silkscreen-latin-400-normal.woff2', 22)
    except Exception:
        f = None
    dr.text((14, 14), 'NOW: STRAIGHT STRIPES, OVER THE LAND TOO', fill=(43, 37, 32), font=f)
    dr.text((W + 24, 14), 'AFTER: SURF ALONG THE COAST + WAVELETS', fill=(43, 37, 32), font=f)
    sheet.save(sys.argv[1] if len(sys.argv) > 1 else 'coast-waves.png')
