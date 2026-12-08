"""Pixel night-scene pack backgrounds: 140 x 225 art pixels, shown at 8x (1120 x 1800).
No text, no symbols: sky, stars, moon or sun, aurora, mountains, pines, a lake."""
import numpy as np, math, json, sys
from PIL import Image

W, H, S = 140, 225, 8
B4 = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16.0
hx = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.uint8)

def rng(seed):
    s = [seed * 9301 + 49297]
    def r():
        s[0] = (s[0] * 16807) % 2147483647
        return s[0] / 2147483647
    return r

def sky(img, cols, top, bottom):
    n = len(cols) - 1
    for y in range(top, bottom):
        f = (y - top) / max(1, bottom - top - 1) * n
        i = int(f); t = f - i
        for x in range(W):
            j = min(n, i + (1 if t > B4[y % 4, x % 4] else 0))
            img[y, x] = hx(cols[j])

def dot(img, x, y, c):
    if 0 <= x < W and 0 <= y < H: img[y, x] = c

def stars(img, r, n, ymax, cols):
    for _ in range(n):
        x, y = int(r() * W), int(r() * ymax * r() ** 0.3)
        c = hx(cols[int(r() * len(cols))])
        dot(img, x, y, c)
        if r() > 0.93:
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)): dot(img, x + dx, y + dy, (c * 0.6).astype(np.uint8))

def disc(img, cx, cy, rad, face, shade, glow, crescent=False, sun=False):
    for yy in range(-rad - 6, rad + 7):
        for xx in range(-rad - 6, rad + 7):
            d = math.hypot(xx, yy)
            x, y = cx + xx, cy + yy
            if not (0 <= x < W and 0 <= y < H): continue
            if d <= rad:
                if crescent and math.hypot(xx + rad * 0.45, yy - rad * 0.2) < rad * 0.92: continue
                c = face
                if not sun and ((xx + 3) ** 2 + (yy - 2) ** 2 < rad * 0.6 or (xx - rad * 0.4) ** 2 + (yy + rad * 0.35) ** 2 < rad * 0.35): c = shade
                if sun and d > rad - 1.5: c = shade
                img[y, x] = hx(c)
            elif d <= rad + 5 and glow and B4[y % 4, x % 4] < (rad + 5 - d) / 10:
                img[y, x] = (img[y, x] * 0.55 + hx(glow) * 0.45).astype(np.uint8)

def aurora(img, r, cols, y0, amp):
    ph = r() * 6
    for x in range(W):
        mid = y0 + amp * math.sin(x / 19 + ph) + amp * 0.5 * math.sin(x / 7 + ph * 2)
        height = 18 + 8 * math.sin(x / 11 + ph)
        for k in range(int(height)):
            y = int(mid - k)
            if not (0 <= y < H): continue
            t = k / height
            a = (1 - t) * (0.85 if (x // 2) % 3 else 0.55)
            if B4[y % 4, x % 4] < a:
                c = hx(cols[min(len(cols) - 1, int(t * len(cols)))])
                img[y, x] = (img[y, x] * 0.35 + c * 0.65).astype(np.uint8)

def ridge(r, base, amp, rough):
    pts = [base - amp * (0.25 + 0.5 * r()) for _ in range(7)]
    h = np.interp(np.arange(W), np.linspace(-10, W + 10, 7), pts)
    for _ in range(3):
        px, ph, sl = int(r() * W), amp * (0.55 + 0.6 * r()), 0.9 + 0.5 * r()
        h = np.minimum(h, base - ph + np.abs(np.arange(W) - px) * sl)
    h += np.array([rough * (r() - 0.5) * 2 for _ in range(W)])
    return np.round(h).astype(int)

def mountains(img, h, lit, shade, snow, snowdepth, fill_to, r=None):
    hs = np.convolve(np.pad(h.astype(float), 4, mode='edge'), np.ones(9) / 9, mode='valid')
    # peaks: local highs of the smoothed ridge; each column is lit on a peak's left, shaded on its right
    pk = [x for x in range(W) if hs[x] == hs[max(0, x - 16):x + 17].min() and (x == 0 or hs[x] < hs[x - 1])]
    pk = pk or [int(np.argmin(hs))]
    peak = h.min()
    snowline = peak + snowdepth
    for x in range(W):
        top = max(0, h[x])
        near = min(pk, key=lambda p: abs(p - x))
        isl = x <= near
        sb = snowline + int(2 * math.sin(x * 1.7) + (x % 5 == 0))
        for y in range(top, fill_to):
            c = lit if isl else shade
            if snow and y < sb:
                c = snow if isl else _mix(snow, shade, 0.35)
            img[y, x] = hx(c)

def _mix(a, b, t):
    A, B = hx(a).astype(float), hx(b).astype(float)
    v = (A * (1 - t) + B * t).astype(int)
    return '#%02x%02x%02x' % tuple(v)

def pines(img, r, base, hmin, hmax, col, spacing, jitter):
    x = -int(r() * spacing)
    while x < W + 4:
        ht = int(hmin + (hmax - hmin) * r())
        bx = x + int(jitter * (r() - 0.5))
        for k in range(ht):
            y = base - k
            tier = (ht - k)
            half = min(1 + tier // 3, 1 + ht // 4) - (k % 3 == 0 and k > 2)
            for xx in range(bx - half, bx + half + 1): dot(img, xx, y, hx(col))
        for y in range(base, base + 3): dot(img, bx, y, hx(col))
        x += spacing + int(r() * spacing * 0.6)

def lake(img, top, tint, ripple, sky_cols, moon_x, glint):
    n = len(sky_cols) - 1
    for y in range(top, H):
        f = n - min(n, (y - top) / max(1, H - top) * 3)
        i = int(f); t = f - i
        for x in range(W):
            j = min(n, i + (1 if t > B4[y % 4, x % 4] else 0))
            c = hx(sky_cols[j]).astype(float) * 0.55 + hx(tint) * 0.45
            img[y, x] = c.astype(np.uint8)
        k = y - top
        if k % 3 == 1:
            for x in range(W):
                if B4[y % 4, x % 4] < 0.3: img[y, x] = (img[y, x] * 0.55 + hx(ripple) * 0.45).astype(np.uint8)
        # the moon's glint: short broken bars under it
        if glint and k % 2 == 0:
            half = max(1, 5 - k // 6)
            off = int(2 * math.sin(k * 1.3))
            for x in range(moon_x - half + off, moon_x + half + off):
                if 0 <= x < W and (x + k) % 3: img[y, x] = hx(glint)
    img[top] = (img[top] * 0.5 + hx(ripple) * 0.5).astype(np.uint8)

SENT = np.array([1, 2, 3], np.uint8)

def blank():
    c = np.zeros((H, W, 3), np.uint8); c[:] = SENT; return c

def rgba(c):
    a = (np.abs(c.astype(int) - SENT).sum(-1) > 0).astype(np.uint8) * 255
    return np.dstack([c, a])

def scene(p, layers=False):
    r = rng(p['seed'])
    img = np.zeros((H, W, 3), np.uint8)
    horizon = p.get('horizon', 150)
    sky(img, p['sky'], 0, H)
    stars(img, r, p.get('stars', 140), horizon - 20, p['starcols'])
    if p.get('aurora'): aurora(img, r, p['aurora'], p.get('aurora_y', 70), 10)
    m = p['moon']; disc(img, m['x'], m['y'], m['r'], m['face'], m['shade'], m.get('glow'), m.get('crescent', False), m.get('sun', False))
    L = {'1-sky': np.dstack([img.copy(), np.full((H, W), 255, np.uint8)])}
    far = ridge(r, horizon + 4, p.get('far_amp', 62), 1.2)
    c = blank(); mountains(c, far, p['far'][0], p['far'][1], p['snow'], 16, H); L['2-far-mountains'] = rgba(c)
    near = ridge(r, horizon + 22, p.get('near_amp', 34), 1.2)
    c = blank(); mountains(c, near, p['near'][0], p['near'][1], p.get('snow2'), 8, H); L['3-near-mountains'] = rgba(c)
    c = blank(); pines(c, r, horizon + 26, 10, 22, p['pine_far'], 6, 3); L['4-far-pines'] = rgba(c)
    lk = p.get('lake')
    c = blank()
    if lk:
        lake(c, lk['y'], lk['tint'], lk['ripple'], p['sky'], p['moon']['x'], p['moon']['face'])
        pines(c, r, lk['y'] - 1, 14, 30, p['pine_near'], 9, 4)
    else:
        c[horizon + 40:] = hx(p['ground'])
        for y in range(horizon + 40, H):
            for x in range(W):
                if B4[y % 4, x % 4] < 0.12: c[y, x] = (c[y, x] * 0.8 + hx(p['pine_near']) * 0.2).astype(np.uint8)
        pines(c, r, horizon + 40, 16, 34, p['pine_near'], 8, 4)
    L['5-foreground'] = rgba(c)
    flat = Image.fromarray(L['1-sky'], 'RGBA')
    for k in ['2-far-mountains', '3-near-mountains', '4-far-pines', '5-foreground']:
        flat.alpha_composite(Image.fromarray(L[k], 'RGBA'))
    return (flat.convert('RGB'), L) if layers else flat.convert('RGB')

if __name__ == '__main__':
    P = json.load(open(sys.argv[1]))
    import os
    for name, p in P.items():
        small, L = scene(p, layers=True)
        small.save(f'out/{name}-140x225.png')
        small.resize((W * S, H * S), Image.NEAREST).save(f'out/{name}.png')
        os.makedirs(f'out/layers/{name}', exist_ok=True)
        for k, arr in L.items():
            Image.fromarray(arr, 'RGBA').resize((W * S, H * S), Image.NEAREST).save(f'out/layers/{name}/{k}.png')
    print('ok', len(P))
