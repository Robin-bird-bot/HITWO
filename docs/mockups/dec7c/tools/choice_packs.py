"""Wyatt's choice packs (Choice Class, Choice Difficulty, Choice Family): each is its Random sibling's art with
the title swapped for his CHOICE title, the word CHOICE and the icon turned gold, and gold foil seals.
Usage: python3 choice.py <wyatt-titles-dir> <random-art-dir> <night-layers-dir> <out-dir> <pack-kit-dir>"""
import sys, os
import numpy as np
from PIL import Image

TITLES, ART, LAYERS, OUT, KIT = sys.argv[1:6]
PACKS = {  # choice pack: (Wyatt's title file, its Random sibling, the night palette it was painted on)
    'class': ('14.png', 'random-class', 'midnight-blue'),
    'difficulty': ('15.png', 'random-difficulty', 'golden-dawn'),
    'family': ('16.png', 'random-family', 'rose-twilight'),
}
TOP_SEAL, BOTTOM_SEAL = 127, 1675     # the pouch's crimped ends (pack-mask.png): rows above / below these
PX = 8                                 # the night scenes' pixel size

def load(p): return np.array(Image.open(p).convert('RGB')).astype(float)
def textmask(a):
    vals, counts = np.unique(a.reshape(-1, 3), axis=0, return_counts=True)
    bg = vals[counts.argmax()]
    return np.abs(a - bg).sum(2) > 40

# gold, from shadow to highlight
GOLD = np.array([[94, 54, 10], [150, 94, 22], [205, 140, 40], [240, 184, 66], [255, 216, 110], [255, 238, 176], [255, 250, 226]], float)
def gold(t):
    t = np.clip(t, 0, 1) * (len(GOLD) - 1)
    i = np.minimum(np.floor(t).astype(int), len(GOLD) - 2); f = (t - i)[..., None]
    return GOLD[i] * (1 - f) + GOLD[i + 1] * f
def lum(a): return (a[..., 0] * .299 + a[..., 1] * .587 + a[..., 2] * .114) / 255
def sat(a): mx, mn = a.max(2), a.min(2); return (mx - mn) / np.maximum(mx, 1)

def to_gold(img, mask, lo=.22, hi=.70, sheen=.16):
    """Recolor the light, grey parts under the mask to gold: by their brightness, and lighter at the top than
    the bottom in whole pixel rows (a metal sheen); outlines stay dark."""
    L = lum(img); fill = mask & (L > .30) & (sat(img) < .22)
    ys, xs = np.where(fill)
    if not len(ys): return img
    v = L[fill]; t = (v - v.min()) / max(1e-6, v.max() - v.min())
    y0, y1 = ys.min(), ys.max()
    band = np.floor((ys - y0) / PX) * PX / max(1, y1 - y0)          # 0 at the top row of pixels, 1 at the bottom
    g = lo + (hi - lo) * t + sheen * (1 - 2 * band)
    # a thin bright highlight a quarter of the way down
    g = np.where(np.abs(band - .22) < PX / max(1, y1 - y0) * .6, np.maximum(g, .9), g)
    img[ys, xs] = gold(g)
    return img

def seal(h, w, top):
    """A gold foil band in the scenes' pixel style: banded, with a dithered step between bands."""
    rows = []
    n = int(np.ceil(h / PX))
    for k in range(n):
        u = k / max(1, n - 1)
        # bright toward the body of the pack, darker at the very end
        u = u if top else 1 - u
        rows.append(.12 + .5 * u)
    out = np.zeros((h, w, 3))
    for k, t in enumerate(rows):
        y0, y1 = k * PX, min(h, (k + 1) * PX)
        c1, c2 = gold(t), gold(min(1, t + .12))
        cells = np.arange(w) // PX
        checker = ((cells + k) % 2 == 0)[None, :, None]
        out[y0:y1] = np.where(checker & (k % 2 == 1), c2, c1)
    # a bright line where the seal meets the body
    edge = slice(h - PX // 2, h) if top else slice(0, PX // 2)
    out[edge] = gold(.85)
    return out

mask = np.array(Image.open(os.path.join(KIT, 'pack-mask.png')).convert('L')) > 128
overlay = Image.open(os.path.join(KIT, 'pack-overlay.png')).convert('RGBA')
choice_word = textmask(load(os.path.join(TITLES, '13.png')))
os.makedirs(OUT, exist_ok=True)
for name, (tfile, sib, pal) in PACKS.items():
    art = load(os.path.join(ART, sib + '.png'))
    layers = load(os.path.join(LAYERS, pal, 'all-layers.png'))
    title = load(os.path.join(TITLES, tfile)); tmask = textmask(title)
    # 1. clear the old title: those rows are only sky, so take them from the scene's own layers
    rows = np.where((np.abs(art - layers).sum(2) > 30)[:540].any(1))[0]
    y0, y1 = max(TOP_SEAL, rows[rows >= 150].min() - 6), 536
    art[y0:y1] = layers[y0:y1]
    # 2. the icon (everything new between the title and the band) turns gold
    diff = np.abs(art - layers).sum(2) > 30
    icon = np.zeros_like(diff); icon[540:1480] = diff[540:1480]
    art = to_gold(art, icon)
    # 3. Wyatt's title, with CHOICE in gold
    tt = title.copy()
    word = choice_word.copy()
    tt = to_gold(tt, word, lo=.30, hi=.74, sheen=.14)
    art[tmask] = tt[tmask]
    # 4. gold foil seals
    art[:TOP_SEAL] = seal(TOP_SEAL, art.shape[1], True)
    art[BOTTOM_SEAL:] = seal(art.shape[0] - BOTTOM_SEAL, art.shape[1], False)
    img = Image.fromarray(np.clip(art, 0, 255).astype(np.uint8))
    img.save(os.path.join(OUT, f'{name}.png'))
    # and as the game shows it: clipped to the pouch, the overlay on top
    rgba = img.convert('RGBA'); rgba.putalpha(Image.fromarray((mask * 255).astype(np.uint8)))
    ov = Image.composite(overlay, Image.new('RGBA', overlay.size, (0, 0, 0, 0)), Image.fromarray((mask * 255).astype(np.uint8)))
    Image.alpha_composite(rgba, ov).save(os.path.join(OUT, f'{name}-as-pack.png'))
    print(name, 'title rows cleared', y0, y1)
