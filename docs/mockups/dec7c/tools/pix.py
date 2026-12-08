import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
B = 8
IN = '/home/claude/packs_in3/'
R = '/home/claude/work25/rounded/'

def pixelate(icon, light_t=0.5, opaque_t=0.35):
    """Snap an outlined icon to the 8 px art grid: each block is the fill, the outline or clear."""
    a = np.array(icon.convert('RGBA')).astype(float)
    H, W = a.shape[:2]
    h, w = H // B, W // B
    blocks = a[:h * B, :w * B].reshape(h, B, w, B, 4).transpose(0, 2, 1, 3, 4).reshape(h, w, B * B, 4)
    al = blocks[..., 3] > 128
    lum = blocks[..., :3].mean(-1)
    lightpx = al & (lum >= 150)
    darkpx = al & (lum < 150)
    lf, of = lightpx.mean(-1), al.mean(-1)
    light = lf >= light_t
    opaque = of >= opaque_t
    dark = opaque & ~light
    # a clear block touching the fill becomes outline, so the outline never breaks
    edge = ndimage.binary_dilation(light, structure=np.array([[0,1,0],[1,1,1],[0,1,0]])) & ~light & ~dark
    dark |= edge
    out = np.zeros((h, w, 4), np.uint8)
    fill = np.zeros((h, w, 3))
    for y in range(h):
        for x in range(w):
            if light[y, x]:
                fill[y, x] = blocks[y, x][lightpx[y, x]][:, :3].mean(0)
    out[light] = np.concatenate([np.round(fill[light]).astype(np.uint8), np.full((light.sum(), 1), 255, np.uint8)], 1)
    out[dark] = (0, 0, 0, 255)
    small = Image.fromarray(out, 'RGBA')
    big = small.resize((w * B, h * B), Image.NEAREST)
    full = Image.new('RGBA', (W, H)); full.paste(big, (0, 0))
    return full

def bg(palette):
    return Image.open(R + palette + '/all-layers.png').convert('RGB')

def clean(pack, mask, palette, grow=3):
    a = np.array(pack.convert('RGB'))
    m = ndimage.binary_dilation(mask, iterations=grow)
    b = np.array(bg(palette))
    a[m] = b[m]
    return Image.fromarray(a)

def symmetric(full, axis_px=560, keep='left'):
    """Mirror one half of a pixel icon onto the other, about x = axis_px (on the 8 px grid)."""
    a = np.array(full.convert('RGBA'))
    c = axis_px
    w = min(c, a.shape[1] - c)
    if keep == 'left':
        a[:, c:c + w] = a[:, c - w:c][:, ::-1]
    else:
        a[:, c - w:c] = a[:, c:c + w][:, ::-1]
    return Image.fromarray(a, 'RGBA')
