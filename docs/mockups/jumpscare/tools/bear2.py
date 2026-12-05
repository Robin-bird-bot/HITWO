"""The jumpscare bear, Undertale-style: only the eyes, nose and roaring mouth, in white
on black (no fur). Drawn from primitives at 320x240, then 1-bit."""
import math
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, binary_dilation, binary_erosion

W, H = 320, 240
SS = 4
w, h = W * SS, H * SS
K, OX, OY = 0.9, 166.0, 112.0
def cv(u, v):
    return ((OX + (u - OX) * K) * SS, (OY + (v - OY) * K) * SS)

def layer():
    im = Image.new('L', (w, h), 0)
    return im, ImageDraw.Draw(im)

def poly(d, pts, fill=255):
    d.polygon([cv(x, y) for x, y in pts], fill=fill)

def ell_pts(cx, cy, rx, ry, ang=0, n=48, a0=0, a1=2 * math.pi):
    a = math.radians(ang)
    out = []
    for i in range(n + 1):
        t = a0 + (a1 - a0) * i / n
        x, y = rx * math.cos(t), ry * math.sin(t)
        out.append((cx + x * math.cos(a) - y * math.sin(a), cy + x * math.sin(a) + y * math.cos(a)))
    return out

def down(im):
    a = np.array(im, np.float32) / 255
    return a.reshape(H, SS, W, SS).mean(axis=(1, 3))

white = np.zeros((H, W), np.float32)     # 1 = white
black = np.zeros((H, W), bool)           # holes cut back to black

# ---- eyes: angry almonds with a pupil and a brow slash -------------------------------------------
im, d = layer()
for ex, ey, tilt in ((122, 34, 16), (232, 50, -16)):
    poly(d, ell_pts(ex, ey, 15, 6.5, tilt))
eyes = down(im)
im, d = layer()
for ex, ey, tilt in ((122, 34, 16), (232, 50, -16)):
    # the lid cuts the top: angry
    s = 1 if tilt > 0 else -1
    poly(d, [(ex - 22, ey - 12 - s * 5), (ex + 22, ey - 12 + s * 5), (ex + 22, ey - 4 + s * 6), (ex - 22, ey - 4 - s * 6)])
lids = down(im)
im, d = layer()
for ex, ey in ((124, 36), (230, 52)):
    poly(d, ell_pts(ex, ey, 3.6, 4.4))
pupils = down(im)
# brows: thick white slashes above the eyes
im, d = layer()
for (x0, y0, x1, y1) in ((98, 12, 144, 24), (256, 26, 210, 40)):
    dx, dy = x1 - x0, y1 - y0
    L = math.hypot(dx, dy); nx, ny = -dy / L * 3.2, dx / L * 3.2
    poly(d, [(x0 + nx * 0.4, y0 + ny * 0.4), (x1 + nx, y1 + ny), (x1 - nx, y1 - ny), (x0 - nx * 0.4, y0 - ny * 0.4)])
brows = down(im)

# ---- nose: a broad white pad with two black nostrils and snarl lines -------------------------------
im, d = layer()
nose_pts = []
for t in np.linspace(0, 1, 60):
    # top edge: a shallow arc; sides: bowed down to a soft point
    pass
top = [(180 + x, 50 - 6 * math.cos(x / 34 * math.pi / 2)) for x in np.linspace(-34, 34, 24)]
right = [(180 + 34 * (1 - t) ** 0.85 + 4 * math.sin(t * math.pi), 50 + 30 * t) for t in np.linspace(0, 1, 16)]
left = [(180 - 34 * (1 - t) ** 0.85 - 4 * math.sin(t * math.pi), 50 + 30 * t) for t in np.linspace(1, 0, 16)]
poly(d, top + right + left)
nose = down(im)
im, d = layer()
# nostrils: small curled commas at the lower corners, and the notch in the middle
for sgn in (-1, 1):
    poly(d, ell_pts(180 + sgn * 13, 66, 7, 3.6, sgn * 30))
d.line([cv(180, 70), cv(180, 80)], fill=255, width=int(SS * 1.6))
nostrils = down(im)
# the philtrum: a white line from the nose down to the lip
im, d = layer()
d.line([cv(180, 80), cv(178, 93)], fill=255, width=int(SS * 2.2))
philtrum = down(im)
im, d = layer()
for k, (yy, half) in enumerate(((22, 16), (28, 22), (34, 27), (40, 31))):
    pts = [(180 + t, yy + 0.016 * t * t) for t in np.linspace(-half, half, 20)]
    d.line([cv(x, y) for x, y in pts], fill=255, width=int(SS * 2.0))
snarl = down(im)

# ---- mouth: a white lip ring, black inside, fangs, teeth, tongue, drool -----------------------------
mouth_pts = [(98, 98), (124, 92), (156, 92), (186, 94), (204, 102), (200, 124), (186, 152),
             (168, 178), (150, 200), (132, 214), (112, 218), (98, 208), (90, 182), (88, 146), (90, 116)]
im, d = layer(); poly(d, mouth_pts); mouth = down(im) > 0.5
lip = binary_dilation(mouth, iterations=3) & ~mouth
im, d = layer()
def fang(a, b, tip, fill=255):
    poly(d, [a, b, tip], fill)
fang((99, 99), (115, 95), (105, 134))
fang((182, 96), (199, 102), (185, 144))
for x0 in range(118, 180, 9):
    fang((x0, 95), (x0 + 8, 95), (x0 + 4, 105))
fang((104, 210), (118, 214), (108, 182))
fang((140, 204), (153, 196), (153, 172))
for x0, y0 in ((120, 212), (128, 210), (136, 206)):
    fang((x0, y0), (x0 + 7, y0 - 2), (x0 + 3, y0 - 10))
teeth = down(im) > 0.45
im, d = layer(); poly(d, ell_pts(121, 200, 28, 13, 28)); tongue = (down(im) > 0.5) & mouth
im, d = layer()
for x0, y0, x1, y1 in ((128, 104, 121, 202), (160, 104, 151, 196), (186, 140, 172, 174)):
    mx = (x0 + x1) / 2 + 4
    pts = [(x0 + (mx - x0) * t * 2 if t < .5 else mx + (x1 - mx) * (t - .5) * 2, y0 + (y1 - y0) * t) for t in np.linspace(0, 1, 14)]
    d.line([cv(x, y) for x, y in pts], fill=255, width=int(SS * 0.9))
drool = (down(im) > 0.3) & mouth
im, d = layer(); poly(d, ell_pts(150, 100, 52, 9, -4)); gums = (down(im) > 0.5) & mouth

# ---- compose (1-bit with a little ordered dither) ---------------------------------------------------
B4 = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16 + 1 / 32
TH = np.tile(B4, (H // 4, W // 4))
eye_on = (eyes > 0.5) & ~(lids > 0.5)
bits = np.zeros((H, W), bool)
# a dithered glow round the eyes
glow = gaussian_filter(eye_on.astype(np.float32), 4.0) * 1.1
bits |= glow > TH * 1.6
bits |= eye_on
bits |= brows > 0.5
bits |= nose > 0.5
bits &= ~(nostrils > 0.5)
bits |= snarl > 0.5
bits |= philtrum > 0.5
bits |= lip
bits &= ~mouth
bits |= teeth
tongue_tone = 0.42 + 0.3 * (gaussian_filter(tongue.astype(np.float32), 2) - 0.5)
bits |= tongue & (tongue_tone > TH)
bits |= teeth
bits |= drool
out = Image.fromarray(bits.astype(np.uint8) * 255)
out.save('/home/claude/js/out/bear2_1bit.png')
out.resize((W * 3, H * 3), Image.NEAREST).save('/home/claude/js/out/bear2_1bit_x3.png')
print('ok')
