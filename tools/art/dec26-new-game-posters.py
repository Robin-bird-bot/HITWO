"""Stand-in posters for the six Dec 26 games (98-new-games.md, section 9).

Each is the game's own mock-up scene in the TrailMate greens, scaled up with
hard pixels inside a screen's frame, on sunburst rays in the game's colors,
with the title in the posters' heavy type. 1200 x 1800, plus 400 x 600 thumbs.
Wyatt's real posters replace these files and nothing else changes.

    python3 tools/art/dec26-new-game-posters.py . docs/mockups/dec26/mock98/scenes public/assets/posters

The scenes (320 x 240 each) are the mock-ups' own scenes without their labels, saved by
docs/mockups/dec26/mock98/scenes.html.

Needs Pillow, numpy and fontTools with brotli (to read the game's .woff2 fonts).
"""
import math
import sys
import tempfile
from pathlib import Path

import numpy as np
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFilter, ImageFont

REPO, SCENES, OUT = Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3])
W, H = 1200, 1800
FONTS = Path(tempfile.mkdtemp())


def ttf(name):
    """The game's .woff2 font as a .ttf Pillow can read."""
    f = TTFont(REPO / 'public/assets/fonts' / f'{name}.woff2')
    f.flavor = None
    f.save(FONTS / f'{name}.ttf')
    return str(FONTS / f'{name}.ttf')


HEAVY = ImageFont.truetype(ttf('archivo-black'), 10)

# Each game: its poster's name (also its scene's), the part of the scene to show (x0, y0, x1, y1),
# the background's colors, the title's words and their colors.
GOLD = ((255, 220, 130), (236, 128, 52))
CREAM = ((252, 240, 214), (214, 176, 120))
ICE = ((240, 248, 255), (150, 200, 240))
MINT = ((226, 248, 214), (140, 206, 150))
SAND = ((248, 238, 206), (196, 184, 132))
GAMES = [
    ('sun-spark', (0, 20, 210, 200), (226, 128, 46), (150, 60, 22), (255, 206, 110), ['SUN', 'SPARK'], [GOLD, GOLD]),
    ('tumble-box', (30, 10, 290, 225), (122, 80, 46), (70, 42, 22), (176, 122, 70), ['TUMBLE', 'BOX'], [CREAM, CREAM]),
    ('water-filter', (40, 28, 290, 200), (46, 104, 156), (18, 50, 90), (110, 170, 214), ['WATER', 'FILTER'], [ICE, ICE]),
    ('clear-the-trail', (100, 40, 300, 230), (74, 96, 70), (36, 52, 36), (130, 150, 112), ['CLEAR THE', 'TRAIL'], [SAND, SAND]),
    ('tlc-needed', (0, 0, 320, 240), (26, 58, 62), (8, 24, 28), (70, 120, 116), ['TLC', 'NEEDED'], [MINT, MINT]),
    ('bear-breakfast', (20, 0, 270, 150), (132, 46, 36), (70, 18, 16), (204, 102, 64), ['BEAR', 'BREAKFAST'], [GOLD, GOLD]),
]


def rays(base, dark, light, seed):
    """Sunburst rays from behind the scene, a soft vignette and a fine halftone."""
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    cx, cy = W / 2, H * 0.66
    ang = np.arctan2(yy - cy, xx - cx)
    n = 18
    stripe = (np.floor((ang + math.pi) / (2 * math.pi) * n * 2) % 2)[..., None]
    out = np.array(base, np.float32) * (1 - 0.16 * stripe) + np.array(light, np.float32) * 0.16 * stripe
    r = np.hypot((xx - cx) / W, (yy - cy) / H)[..., None]
    out = out * (1 - np.clip(r * 1.1, 0, 0.75)) + np.array(dark, np.float32) * np.clip(r * 1.1, 0, 0.75)
    dots = ((xx % 10 - 5) ** 2 + (yy % 10 - 5) ** 2 < 4)[..., None]
    out = out * (1 - 0.06 * dots)
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))


def framed(scene, max_w, max_h):
    """The scene scaled up by a whole number with hard pixels, inside a dark screen frame."""
    s = max(1, min(max_w // scene.width, max_h // scene.height))
    big = scene.resize((scene.width * s, scene.height * s), Image.NEAREST)
    pad = 22
    frame = Image.new('RGBA', (big.width + pad * 2, big.height + pad * 2), (0, 0, 0, 0))
    d = ImageDraw.Draw(frame)
    d.rounded_rectangle([0, 0, frame.width - 1, frame.height - 1], 30, fill=(17, 26, 16, 255))
    d.rounded_rectangle([6, 6, frame.width - 7, frame.height - 7], 26, outline=(82, 101, 63, 255), width=3)
    frame.paste(big, (pad, pad))
    return frame


def title(canvas, words, top, colors, max_w=1080):
    """Stacked heavy words, each as wide as fits, filled top to bottom with a dark shadow."""
    y = top
    for word, size_cap, (c1, c2) in zip(words, (300, 230, 160), colors):
        size = size_cap
        while True:
            f = HEAVY.font_variant(size=size)
            box = f.getbbox(word)
            if box[2] - box[0] <= max_w or size < 40:
                break
            size -= 4
        w, h = box[2] - box[0], box[3] - box[1]
        x = (W - w) // 2 - box[0]
        mask = Image.new('L', (W, H), 0)
        ImageDraw.Draw(mask).text((x, y - box[1]), word, font=f, fill=255)
        shadow = Image.new('RGBA', (W, H), (16, 10, 6, 0))
        shadow.putalpha(mask.filter(ImageFilter.GaussianBlur(3)).point(lambda v: int(v * 0.85)))
        canvas.alpha_composite(shadow, (8, 12))
        grad = np.zeros((H, W, 4), np.uint8)
        t = np.clip((np.arange(H) - y) / max(h, 1), 0, 1)[:, None]
        for k in range(3):
            grad[..., k] = (c1[k] * (1 - t) + c2[k] * t).astype(np.uint8)
        grad[..., 3] = np.asarray(mask)
        canvas.alpha_composite(Image.fromarray(grad, 'RGBA'))
        y += h + int(size * 0.18)
    return y


def poster(name, crop, base, dark, light, words, colors, seed):
    bg = rays(base, dark, light, seed).convert('RGBA')
    bottom = title(bg, words, 110, colors)
    scene = Image.open(SCENES / f'{name}.png').convert('RGB').crop(crop)
    room_h = H - bottom - 120
    fr = framed(scene, 1060, room_h)
    x = (W - fr.width) // 2
    y = bottom + 40 + max(0, (room_h - fr.height) // 2)
    glow = Image.new('RGBA', bg.size, (0, 0, 0, 0))
    ImageDraw.Draw(glow).rounded_rectangle([x - 10, y - 10, x + fr.width + 10, y + fr.height + 10], 40, fill=light + (150,))
    bg.alpha_composite(glow.filter(ImageFilter.GaussianBlur(28)))
    bg.alpha_composite(fr, (x, y))
    out = bg.convert('RGB')
    out.save(OUT / f'{name}.webp', quality=88)
    (OUT / 'thumb').mkdir(exist_ok=True)
    out.resize((400, 600), Image.LANCZOS).save(OUT / 'thumb' / f'{name}.webp', quality=86)
    return out


OUT.mkdir(parents=True, exist_ok=True)
made = [poster(*g, seed=i) for i, g in enumerate(GAMES)]
if len(sys.argv) > 4:
    # A contact sheet of all six (98-posters.png).
    sheet = Image.new('RGB', (6 * 400 + 5 * 12, 600), (17, 26, 16))
    for i, p in enumerate(made):
        sheet.paste(p.resize((400, 600), Image.LANCZOS), (i * 412, 0))
    sheet.save(sys.argv[4])
print('posters written')
