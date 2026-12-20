"""Spec 74, section 7.1: bake the Ranger Station's window forest.

Run from the repo root: python3 tools/make-station-band.py
Needs Pillow and numpy. Reads public/assets/backgrounds/{241,271,266,265}-*.webp (the 3200 x 2000
originals, scaled to the stage's 1600 x 1000)
and writes public/assets/station/:
  forest-band.webp    3200 x 400, opaque: the four layers, their filters and the
                      window's gradient flattened into one picture, the image
                      then its mirror (the phone's one drifting layer)
  forest-0..3.webp    1600 x 400 each, alpha kept: each layer cropped to the band
                      the window shows (y 400-800) with its filter baked in
                      (the computer's four drifting layers, no CSS filter)
"""
import os
import numpy as np
from PIL import Image

SRC = 'public/assets/backgrounds'
OUT = 'public/assets/station'
LAYERS = [  # stationArt.ts FOREST, back to front: file, brightness, saturate
    ('241-mountains-blue.webp', 0.42, 0.75),
    ('271-pine-row-navy.webp', 0.50, 0.80),
    ('266-pine-forest-dense.webp', 0.55, 0.80),
    ('265-pine-row-bright.webp', 0.60, 0.85),
]
TOP, BOTTOM = 400, 800  # .forest sits at top -400 in a 400-tall .window


def css_filter(rgb, b, s):
    """CSS brightness(b) then saturate(s), on float RGB 0..1."""
    x = rgb * b
    m = np.array([
        [0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s],
        [0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s],
        [0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s],
    ])
    return np.clip(x @ m.T, 0, 1)


def gradient(w, h):
    top = np.array([0x26, 0x35, 0x36]) / 255
    bot = np.array([0x55, 0x63, 0x4f]) / 255
    t = np.linspace(0, 1, h)[:, None, None]
    return np.broadcast_to(top + (bot - top) * t, (h, w, 3)).copy()


os.makedirs(OUT, exist_ok=True)
canvas = gradient(1600, BOTTOM - TOP)
for i, (name, b, s) in enumerate(LAYERS):
    im = (Image.open(os.path.join(SRC, name)).convert('RGBA')
          .resize((1600, 1000), Image.LANCZOS).crop((0, TOP, 1600, BOTTOM)))
    a = np.asarray(im, dtype=np.float64) / 255
    rgb = css_filter(a[..., :3], b, s)
    alpha = a[..., 3:4]
    out = np.concatenate([rgb, alpha], axis=2)
    Image.fromarray((out * 255 + 0.5).astype(np.uint8), 'RGBA').save(
        os.path.join(OUT, f'forest-{i}.webp'), quality=86, method=6)
    canvas = rgb * alpha + canvas * (1 - alpha)

flat = Image.fromarray((canvas * 255 + 0.5).astype(np.uint8), 'RGB')
pair = Image.new('RGB', (3200, BOTTOM - TOP))
pair.paste(flat, (0, 0))
pair.paste(flat.transpose(Image.FLIP_LEFT_RIGHT), (1600, 0))
pair.save(os.path.join(OUT, 'forest-band.webp'), quality=86, method=6)
print('wrote', OUT)
