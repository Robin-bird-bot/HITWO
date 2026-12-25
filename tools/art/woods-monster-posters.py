"""Stand-in posters for the Woods Monster and his gift (91-final-clean-up.md, section 4).

Built from his entrance's pixel art (public/assets/woods-monster/): his head on
his body as the entrance draws them, scaled up with hard pixels, on the
entrance's VHS screen (dark red for the challenge, night blue for the gift),
with the title in the posters' heavy type. 1200 x 1800, plus 400 x 600 thumbs.

    python3 tools/art/woods-monster-posters.py . public/assets/posters

Needs Pillow, numpy and fontTools with brotli (to read the game's .woff2 fonts).
"""
import sys
from pathlib import Path

import tempfile

import numpy as np
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFilter, ImageFont

REPO, OUT = Path(sys.argv[1]), Path(sys.argv[2])
ART = REPO / 'public/assets/woods-monster'
W, H = 1200, 1800
FONTS = Path(tempfile.mkdtemp())


def ttf(name):
    """The game's .woff2 font as a .ttf Pillow can read."""
    f = TTFont(REPO / 'public/assets/fonts' / f'{name}.woff2')
    f.flavor = None
    f.save(FONTS / f'{name}.ttf')
    return str(FONTS / f'{name}.ttf')


HEAVY = ImageFont.truetype(ttf('archivo-black'), 10)
PIXEL = ttf('silkscreen-latin-400-normal')


def mottled(base, dark, light, seed):
    """The entrance's screen: soft blotches of two shades over a base colour."""
    rng = np.random.default_rng(seed)
    out = np.zeros((H, W, 3), np.float32) + np.array(base, np.float32)
    for shade, n, size, alpha in ((dark, 60, 120, 0.55), (light, 40, 90, 0.35), (dark, 140, 45, 0.45)):
        layer = Image.new('L', (W // 4, H // 4), 0)
        d = ImageDraw.Draw(layer)
        for _ in range(n):
            x, y = rng.integers(0, W // 4), rng.integers(0, H // 4)
            r = rng.integers(size // 8, size // 4)
            d.ellipse((x - r, y - r, x + r, y + r), fill=int(255 * alpha))
        m = np.asarray(layer.filter(ImageFilter.GaussianBlur(6)).resize((W, H), Image.BICUBIC), np.float32)[..., None] / 255
        out = out * (1 - m) + np.array(shade, np.float32) * m
    # A vignette, a VHS tracking band and scanlines.
    yy, xx = np.mgrid[0:H, 0:W]
    v = 1 - 0.55 * (((xx - W / 2) / (W * 0.75)) ** 2 + ((yy - H / 2) / (H * 0.7)) ** 2)
    out *= np.clip(v, 0.35, 1)[..., None]
    band = (yy > H * 0.70) & (yy < H * 0.725)
    noise = rng.random((H, W)) * 70
    out[band] = out[band] * 0.78 + (noise[band, None] + 30) * 0.22
    out[(yy // 3) % 2 == 0] *= 0.88
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))


def him(scale):
    """His head on his body, as the entrance draws them (a 160-wide sprite)."""
    body, head = Image.open(ART / 'body.png'), Image.open(ART / 'head.png')
    spr = Image.new('RGBA', (160, 36 + body.height), (0, 0, 0, 0))
    spr.alpha_composite(body, (80 - 67, 36))
    spr.alpha_composite(head, (80 - 33, 0))
    return spr.resize((spr.width * scale, spr.height * scale), Image.NEAREST)


def glow(img, color, radius, strength):
    a = img.getchannel('A').filter(ImageFilter.GaussianBlur(radius))
    a = a.point(lambda v: min(255, int(v * strength)))
    g = Image.new('RGBA', img.size, color + (0,))
    g.putalpha(a)
    return g


def title(canvas, words, top, colors, max_w=1080):
    """Stacked heavy words, each as wide as fits, filled top to bottom with a dark shadow."""
    y = top
    for word, size_cap, (c1, c2) in zip(words, (330, 210, 150), colors):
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
        shadow = Image.new('RGBA', (W, H), (20, 6, 4, 0))
        shadow.putalpha(mask.filter(ImageFilter.GaussianBlur(3)).point(lambda v: int(v * 0.9)))
        canvas.alpha_composite(shadow, (8, 12))
        grad = np.zeros((H, W, 4), np.uint8)
        t = np.clip((np.arange(H) - y) / max(h, 1), 0, 1)[:, None]
        for k in range(3):
            grad[..., k] = (c1[k] * (1 - t) + c2[k] * t).astype(np.uint8)
        grad[..., 3] = np.asarray(mask)
        canvas.alpha_composite(Image.fromarray(grad, 'RGBA'))
        y += h + int(size * 0.16)
    return y


def poster(name, base, dark, light, words, colors, seed, tomes=False):
    bg = mottled(base, dark, light, seed).convert('RGBA')
    m = him(8)
    x, y = (W - m.width) // 2, H - m.height + 40
    bg.alpha_composite(glow(m, (255, 120, 60) if not tomes else (120, 190, 255), 26, 1.4), (x, y))
    bg.alpha_composite(m, (x, y))
    if tomes:
        names = ['tome-heal', 'tome-item-yellow', 'tome-morale']
        for i, n in enumerate(names):
            t = Image.open(ART / f'{n}.png')
            t = t.resize((t.width * 8, t.height * 8), Image.NEAREST)
            tx = W // 2 + (i - 1) * 300 - t.width // 2
            ty = H - t.height - 70 - (40 if i == 1 else 0)
            bg.alpha_composite(glow(t, (255, 236, 160), 30, 1.8), (tx, ty))
            bg.alpha_composite(t, (tx, ty))
    title(bg, words, 120, colors)
    small = ImageFont.truetype(PIXEL, 30)
    ImageDraw.Draw(bg).text((40, 34), 'PLAY  >  SP', font=small, fill=(232, 214, 168, 200))
    out = bg.convert('RGB')
    out.save(OUT / f'{name}.webp', quality=88)
    (OUT / 'thumb').mkdir(exist_ok=True)
    out.resize((400, 600), Image.LANCZOS).save(OUT / 'thumb' / f'{name}.webp', quality=86)


OUT.mkdir(parents=True, exist_ok=True)
GOLD = ((255, 214, 120), (232, 120, 48))
EMBER = ((242, 120, 64), (170, 40, 30))
poster('woods-monster', (58, 14, 12), (32, 6, 6), (96, 30, 22), ['WOODS', 'MONSTER'], [GOLD, EMBER], 7)
ICE = ((236, 244, 255), (150, 196, 240))
poster('woods-monster-gift', (14, 30, 52), (6, 14, 28), (34, 64, 96), ['THE WOODS', 'MONSTER’S', 'GIFT'],
       [ICE, ICE, GOLD], 11, tomes=True)
print('posters written')
