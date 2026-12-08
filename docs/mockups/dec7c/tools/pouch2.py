"""A foil trading-card pouch: crimped, serrated seals and a pillowed, streaky
metallic body. Writes a grey base, a shading overlay and a specular overlay,
then a tinted copy per pack color (a gradient map of the base)."""
import numpy as np, json, sys
from PIL import Image
from scipy.ndimage import gaussian_filter
K = 2
W, H = 560 * K, 900 * K
SEAL = 64 * K
TOOTH = 16           # serration
rng = np.random.default_rng(7)
y, x = np.mgrid[0:H, 0:W].astype(np.float32)

# ── silhouette ──────────────────────────────────────────────
pinch = lambda yy: 7 * K * (np.exp(-((yy - SEAL) / (46 * K)) ** 2) + np.exp(-((yy - (H - SEAL)) / (46 * K)) ** 2))
left = 18 * K + pinch(y)
right = W - 18 * K - pinch(y)
body = (x >= left) & (x <= right) & (y >= SEAL - 6 * K) & (y <= H - SEAL + 6 * K)
# seals: full width, serrated outer edge
saw = (np.abs(((x % TOOTH) / TOOTH) - 0.5) * 2) * 10 * K
top_seal = (y >= saw) & (y < SEAL)
bot_seal = (y <= H - 1 - saw) & (y > H - SEAL)
seal = top_seal | bot_seal
alpha = (body | seal).astype(np.float32)
alpha = gaussian_filter(alpha, 0.7 * K)

# ── body light ──────────────────────────────────────────────
u = (x - left) / np.maximum(right - left, 1)          # 0..1 across
v = (y - SEAL) / (H - 2 * SEAL)                        # 0..1 down
L = np.full((H, W), 0.60, np.float32)
# soft vertical bands, like the reference: bright middle-right, darker left-middle
# the bands wobble down the pouch, as foil does
wob = gaussian_filter(rng.normal(0, 1, (H, 1)), (90 * K, 0)); wob = wob / (wob.std() + 1e-6)
u2 = u + 0.022 * wob + 0.03 * (v - 0.5)
bands = [(0.14, 0.09, 0.09), (0.33, 0.13, -0.12), (0.56, 0.16, 0.14), (0.73, 0.06, 0.07), (0.88, 0.09, -0.09)]
for c, w, a in bands:
    L += a * np.exp(-((u2 - c) / w) ** 2)
# pillow highlights: a big soft glow low in the middle, a smaller one up top
L += 0.20 * np.exp(-(((u - 0.56) / 0.26) ** 2 + ((v - 0.68) / 0.20) ** 2))
L += 0.14 * np.exp(-(((u - 0.47) / 0.20) ** 2 + ((v - 0.16) / 0.10) ** 2))
L -= 0.08 * np.exp(-(((u - 0.30) / 0.15) ** 2 + ((v - 0.45) / 0.30) ** 2))
# a low, wide pillow: brighter toward the middle top-to-bottom
L += 0.10 * np.exp(-((v - 0.42) / 0.38) ** 2)
# edges: dark just inside the side, then a thin bright fold line at the very edge
d = np.minimum(x - left, right - x)
L -= 0.30 * np.exp(-(d / (22 * K)) ** 2)
L += 0.22 * np.exp(-((d - 4 * K) / (2.4 * K)) ** 2)
# shadow band right under the top seal and above the bottom seal, then a bright lip
ds = np.minimum(y - SEAL, (H - SEAL) - y)
L -= 0.26 * np.exp(-(ds / (16 * K)) ** 2)
L += 0.10 * np.exp(-((ds - 22 * K) / (9 * K)) ** 2)
# wrinkles near the seals: short vertical streaks
streak = gaussian_filter(rng.normal(0, 1, (1, W)).repeat(H, 0), (0, 2.2 * K))
L += 0.07 * streak * np.exp(-(ds / (45 * K)) ** 2)
# big soft blotches and fine grain
L += 0.06 * gaussian_filter(rng.normal(0, 1, (H, W)), 60 * K) * 12 * K
L += 0.025 * gaussian_filter(rng.normal(0, 1, (H, W)), 1.2 * K)
L = np.clip(L, 0.03, 1)

# ── seals: knurled diamond texture ──────────────────────────
kn = (np.sin((x + y) * 0.9 / K) * np.sin((x - y) * 0.9 / K))
S = 0.62 + 0.16 * kn + 0.06 * np.cos(np.pi * (np.where(top_seal, y / SEAL, (H - y) / SEAL)))
S += 0.10 * np.exp(-((u - 0.6) / 0.3) ** 2)
grey = np.where(seal & ~body, S, L)
grey = np.where(seal & body & ((y < SEAL - 4 * K) | (y > H - SEAL + 4 * K)), S, grey)

# ── overlays for the printed label ──────────────────────────
inside = body & ~seal
shade = np.clip(0.5 + (L - 0.55) * 0.9, 0, 1)        # soft-light: 0.5 is no change
spec = np.zeros((H, W), np.float32)
for c, w, a in [(0.56, 0.06, 0.40), (0.72, 0.025, 0.25), (0.15, 0.035, 0.20)]:
    spec += a * np.exp(-((u2 - c) / w) ** 2)
spec += 0.30 * np.exp(-(((u - 0.56) / 0.22) ** 2 + ((v - 0.68) / 0.16) ** 2))
spec += 0.35 * np.exp(-((d - 4 * K) / (2.2 * K)) ** 2)
spec *= (0.6 + 0.4 * np.exp(-((v - 0.4) / 0.45) ** 2))
spec = np.clip(spec, 0, 1) * inside

def save_gray(arr, a, name):
    img = np.dstack([arr * 255] * 3 + [a * 255]).astype(np.uint8)
    Image.fromarray(img, 'RGBA').save(name)

np.savez('/tmp/pouch2.npz', grey=grey, alpha=alpha, L=L, spec=spec, seal=seal, body=body, inside=inside, left=left, right=right)

