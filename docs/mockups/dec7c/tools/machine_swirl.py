"""A static, swirly purple-and-red texture for the vending machine's cabinet (spec 55 §11.1).
Pixelated and banded like the Trading Post's background shader, so the two match."""
import numpy as np, sys
from PIL import Image

W, H, PX = int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]) if len(sys.argv) > 4 else 4
w, h = W // PX, H // PX
rng = np.random.default_rng(int(sys.argv[5]) if len(sys.argv) > 5 else 7)

def hexc(s): return np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)], float) / 255

# value noise + fbm
G = rng.random((257, 257))
def noise(x, y):
    xi, yi = np.floor(x).astype(int), np.floor(y).astype(int); xf, yf = x - xi, y - yi
    u, v = xf * xf * (3 - 2 * xf), yf * yf * (3 - 2 * yf)
    xi %= 256; yi %= 256
    a, b, c, d = G[yi, xi], G[yi, xi + 1], G[yi + 1, xi], G[yi + 1, xi + 1]
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
def fbm(x, y, o=5):
    s, amp, f = 0, .5, 1
    for _ in range(o):
        s += amp * noise(x * f + 17.3 * f, y * f - 9.1 * f); f *= 2.03; amp *= .5
    return s

ys, xs = np.mgrid[0:h, 0:w].astype(float)
p = np.stack([xs / h, ys / h])            # aspect-correct units
# twirls: each spins the space around its centre, strongest in the middle
twirls = [(.18, .22, 5.0, .22), (.62, .55, -6.0, .28), (1.05, .18, 4.0, .2), (.35, .85, -4.5, .24), (1.2, .8, 5.5, .26), (.85, 1.05, -3.5, .2)]
x, y = p[0].copy(), p[1].copy()
for cx, cy, s, r in twirls:
    dx, dy = x - cx * W / H, y - cy
    d2 = dx * dx + dy * dy
    a = s * np.exp(-d2 / (r * r))
    ca, sa = np.cos(a), np.sin(a)
    x, y = cx * W / H + dx * ca - dy * sa, cy + dx * sa + dy * ca
# domain-warped marbling
q1 = fbm(x * 2.2, y * 2.2); q2 = fbm(x * 2.2 + 5.2, y * 2.2 + 1.3)
v = fbm(x * 2.6 + 2.4 * q1, y * 2.6 + 2.4 * q2)
v = (v - v.min()) / (v.max() - v.min())
# which regions lean purple and which red: a slow field
m = fbm(x * .9 + 3.1, y * .9 - 2.2, 3); m = (m - m.min()) / (m.max() - m.min())
m = np.clip((m - .35) / .3, 0, 1); m = m * m * (3 - 2 * m)

LV = 5
lv = np.floor(np.clip(v, 0, .999) * LV) / (LV - 1)
purple = [hexc(c) for c in ('#1E0C3A', '#3A1766', '#5A2596', '#7A3FC0', '#A46BE0')]
red = [hexc(c) for c in ('#2E0814', '#5E1426', '#8A2238', '#B4344C', '#E0607A')]
idx = np.floor(np.clip(v, 0, .999) * LV).astype(int)
P = np.stack(purple)[idx]; R = np.stack(red)[idx]
col = P * (1 - m[..., None]) + R * m[..., None]
# seams between bands: a thin warm line, like the background's
fr = np.abs(np.clip(v, 0, .999) * LV - np.round(np.clip(v, 0, .999) * LV))
seam = (fr < .045) & (v > .25)
col[seam] = col[seam] * .55 + hexc('#E9B44C') * .45
# soft vignette toward the edges so the trim reads
vx, vy = (xs / w - .5) * 2, (ys / h - .5) * 2
vig = 1 - .28 * np.clip((vx ** 2 + vy ** 2) ** .5 - .45, 0, 1)
col *= vig[..., None]
# a few sparkles: small pixel plus-signs in gold and cream
img = (np.clip(col, 0, 1) * 255).astype(np.uint8)
for _ in range(int(w * h / 900)):
    sx, sy = rng.integers(2, w - 2), rng.integers(2, h - 2)
    c = (255, 236, 190) if rng.random() < .6 else (233, 180, 76)
    img[sy, sx] = c
    if rng.random() < .45:
        for ox, oy in ((1, 0), (-1, 0), (0, 1), (0, -1)): img[sy + oy, sx + ox] = (np.array(c) * .6 + img[sy + oy, sx + ox] * .4).astype(np.uint8)
Image.fromarray(img).resize((W, H), Image.NEAREST).save(sys.argv[1])
print('ok', sys.argv[1])
