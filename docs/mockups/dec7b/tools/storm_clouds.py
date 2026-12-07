"""Storm clouds for the trail map (spec 54, section 6.4), in the illustrated map's soft painted look.

python3 storm_clouds.py <out dir>

Writes:
- storm-field.png  512x512, tiles both ways: the cloud cover over covered rows.
- storm-front.png  512x240, tiles left-right: the ragged front, drawn over the field's top edge
  (its bottom 60 px fade out over the field).
- band-sample.png  the two together over some land.

Each cloud is a cluster of round lobes merged into one shape, lit from the upper left like the
map's trees: a lit rim and face on the upper left, a shadowed rim on the lower right, soft
crescents between lobes, a soft shadow on whatever is under it, and a faint grain.
"""
import math
import sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, shift as nd_shift

DEEP = np.array([40, 47, 58], np.float32)
SHADOW = np.array([58, 67, 81], np.float32)
BODY = np.array([86, 97, 112], np.float32)
LIGHT = np.array([116, 128, 143], np.float32)
TOP = np.array([158, 168, 180], np.float32)


def disc(size, cx, cy, r):
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    d = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2)
    return np.clip(r - d + 0.5, 0, 1)


def moved(m, dx, dy):
    return np.clip(nd_shift(m, (dy, dx), order=1, mode='constant', cval=0.0), 0, 1)


def cloud(rng, R):
    """One cloud cluster as (rgb, alpha) arrays, about 2R across."""
    S = int(R * 2.9)
    tint = rng.uniform(0.86, 1.04)
    c = S / 2
    lobes = [(c, c + R * 0.08, R * 0.62)]
    n = int(rng.integers(5, 8))
    for i in range(n):
        a = (i / n) * math.tau + rng.uniform(-0.35, 0.35)
        dist = R * rng.uniform(0.45, 0.62)
        lobes.append((c + math.cos(a) * dist * 1.2, c + math.sin(a) * dist * 0.85, R * rng.uniform(0.34, 0.5)))
    mask = np.zeros((S, S), np.float32)
    for x, y, r in lobes:
        mask = np.maximum(mask, disc(S, x, y, r))
    rgb = np.empty((S, S, 3), np.float32)
    rgb[:] = BODY
    s1 = R * 0.12
    shadow = mask * (1 - moved(mask, -s1, -s1))  # lower-right rim
    lit = mask * (1 - moved(mask, R * 0.32, R * 0.36))  # broad upper-left face
    top = mask * (1 - moved(mask, R * 0.12, R * 0.14))  # bright upper-left rim
    # Soft crescents under each lobe, so the lobes read inside the cluster.
    cres = np.zeros_like(mask)
    for x, y, r in lobes[1:]:
        d = disc(S, x, y, r)
        cres = np.maximum(cres, d * (1 - disc(S, x - r * 0.18, y - r * 0.2, r)))
    cres = gaussian_filter(cres, R * 0.03) * mask
    lit = gaussian_filter(lit, R * 0.05)
    top = gaussian_filter(top, R * 0.03)
    shadow = gaussian_filter(shadow, R * 0.025)
    for tone, amt in ((LIGHT, lit * 0.9), (TOP, top * 0.75), (SHADOW, cres * 0.55), (SHADOW, shadow * 0.9)):
        rgb = rgb * (1 - amt[..., None]) + tone * amt[..., None]
    rgb *= tint
    rgb += rng.normal(0, 2.0, (S, S))[..., None]
    alpha = gaussian_filter(mask, 0.8)
    return np.clip(rgb, 0, 255), alpha


def paste(canvas_rgb, canvas_a, rgb, a, x, y, wrap_x, wrap_y, shadow=True):
    H, W = canvas_a.shape
    h, w = a.shape
    xs = [x - W, x, x + W] if wrap_x else [x]
    ys = [y - H, y, y + H] if wrap_y else [y]
    sh = gaussian_filter(a, 6) * 0.45 if shadow else None
    for ox in xs:
        for oy in ys:
            for layer, (lr, la, dx, dy) in enumerate(
                ([(None, sh, 10, 14)] if shadow else []) + [(rgb, a, 0, 0)]
            ):
                x0, y0 = int(ox - w / 2 + dx), int(oy - h / 2 + dy)
                cx0, cy0 = max(0, x0), max(0, y0)
                cx1, cy1 = min(W, x0 + w), min(H, y0 + h)
                if cx0 >= cx1 or cy0 >= cy1:
                    continue
                sa = la[cy0 - y0:cy1 - y0, cx0 - x0:cx1 - x0][..., None]
                if lr is None:  # the shadow darkens what's under it
                    canvas_rgb[cy0:cy1, cx0:cx1] *= 1 - sa * 0.55
                    canvas_a[cy0:cy1, cx0:cx1] = np.maximum(canvas_a[cy0:cy1, cx0:cx1], sa[..., 0] * 0.6)
                else:
                    src = lr[cy0 - y0:cy1 - y0, cx0 - x0:cx1 - x0]
                    canvas_rgb[cy0:cy1, cx0:cx1] = canvas_rgb[cy0:cy1, cx0:cx1] * (1 - sa) + src * sa
                    canvas_a[cy0:cy1, cx0:cx1] = sa[..., 0] + canvas_a[cy0:cy1, cx0:cx1] * (1 - sa[..., 0])


def field(rng, W=512, H=512):
    rgb = np.empty((H, W, 3), np.float32)
    rgb[:] = DEEP
    a = np.ones((H, W), np.float32)
    spots = []
    rows = 6
    for j in range(rows):
        y = (j + 0.5) * H / rows
        k = 5
        for i in range(k):
            x = (i + 0.5 + (0.5 if j % 2 else 0)) * W / k + rng.uniform(-26, 26)
            spots.append((x % W, (y + rng.uniform(-16, 16)) % H, rng.uniform(62, 86)))
    for x, y, R in sorted(spots, key=lambda s: s[1]):
        c_rgb, c_a = cloud(rng, R)
        paste(rgb, a, c_rgb, c_a, x, y, True, True)
    return rgb, a


def front(rng, W=512, H=240):
    rgb = np.empty((H, W, 3), np.float32)
    rgb[:] = DEEP
    a = np.zeros((H, W), np.float32)
    a[150:, :] = 1.0
    spots = []
    x = 0.0
    while x < W - 10:
        spots.append((x, rng.uniform(118, 140), rng.uniform(58, 80)))
        x += rng.uniform(80, 110)
    x = 40.0
    while x < W - 10:
        spots.append((x, rng.uniform(176, 200), rng.uniform(62, 80)))
        x += rng.uniform(95, 120)
    for sx, sy, R in sorted(spots, key=lambda s: s[1]):
        c_rgb, c_a = cloud(rng, R)
        paste(rgb, a, c_rgb, c_a, sx, sy, True, False)
    fade = np.clip((H - 1 - np.arange(H)) / 60.0, 0, 1)[:, None]
    return rgb, a * fade


def to_img(rgb, a):
    return Image.fromarray(np.dstack([np.clip(rgb, 0, 255), np.clip(a, 0, 1) * 255]).astype(np.uint8), 'RGBA')


if __name__ == '__main__':
    outdir = sys.argv[1] if len(sys.argv) > 1 else '.'
    rng = np.random.default_rng(54)
    fld = to_img(*field(rng))
    frn = to_img(*front(rng))
    fld.save(f'{outdir}/storm-field.png')
    frn.save(f'{outdir}/storm-front.png')
    W, H = 1536, 760
    land = Image.new('RGBA', (W, H), (196, 212, 160, 255))
    top = 230
    for x in range(0, W, 512):
        for y in range(top, H, 512):
            land.alpha_composite(fld, (x, y))
    sh = np.zeros((H, W, 4), np.uint8)
    for y in range(top - 160, top + 10):
        sh[y, :, 3] = int(60 * max(0, min(1, (y - (top - 160)) / 170)))
    land.alpha_composite(Image.fromarray(sh, 'RGBA'))
    for x in range(0, W, 512):
        land.alpha_composite(frn, (x, top - 150))
    land.convert('RGB').save(f'{outdir}/band-sample.png')
