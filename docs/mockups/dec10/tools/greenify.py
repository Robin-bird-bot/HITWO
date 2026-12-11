"""A Python copy of src/ui/packing/greenify.ts, for mock-ups: an item's art in
the TrailMate's LCD greens, 42 px, drawn at 2x (scale)."""
import sys
import numpy as np
from PIL import Image

GREENS = ['#111A10', '#1D2918', '#2B3A23', '#3C4E2F', '#52653F', '#6A7E51', '#859A66', '#A0B37D', '#BAC995', '#D3DFAF']
def rgb(h): return tuple(int(h[i:i+2], 16) for i in (1, 3, 5))
PAL = [rgb(GREENS[k]) for k in (1, 3, 5, 7)]
OUT = rgb(GREENS[0])

def greenify(path, px=42):
    im = Image.open(path).convert('RGBA')
    fit = min((px - 4) / im.width, (px - 4) / im.height, 1)
    w, h = max(1, round(im.width * fit)), max(1, round(im.height * fit))
    small = im.resize((w, h), Image.LANCZOS)
    can = Image.new('RGBA', (px, px), (0, 0, 0, 0))
    can.alpha_composite(small, ((px - w) // 2, (px - h) // 2))
    d = np.array(can).astype(float)
    on = d[..., 3] > 110
    lum = d[..., 0] * .3 + d[..., 1] * .59 + d[..., 2] * .11
    lit = np.sort(lum[on])
    lo, hi = (np.percentile(lit, 4), np.percentile(lit, 96)) if lit.size else (0, 1)
    span = max(1, hi - lo)
    out = np.zeros((px, px, 4), np.uint8)
    for y in range(px):
        for x in range(px):
            if on[y, x]:
                v = min(1, max(0, (lum[y, x] - lo) / span))
                out[y, x] = (*PAL[min(3, int(v * 4))], 255)
            else:
                near = (x > 0 and on[y, x-1]) or (x < px-1 and on[y, x+1]) or (y > 0 and on[y-1, x]) or (y < px-1 and on[y+1, x])
                if near: out[y, x] = (*OUT, 255)
    return Image.fromarray(out)

if __name__ == '__main__':
    greenify(sys.argv[1]).resize((84 * 2, 84 * 2), Image.NEAREST).save(sys.argv[2])
