"""Fire Flower's pixel source (59 §14): the flower without its watercolor wash.

The TrailMate greens (packing reels, item card screens) light every pixel
more than about 43% opaque, so the soft flame wash behind the flower turns
into a big blob. This keeps only the solid flower (head, stem, leaves): the
pixels at least 98% opaque that touch the biggest solid shape.

python3 clean_fire_flower.py <in fire-flower.png> <out pixel/fire-flower.png>
"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage

src, out = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('RGBA')
a = np.array(im)
solid = a[..., 3] >= 250
lab, n = ndimage.label(solid)
sizes = ndimage.sum(solid, lab, range(1, n + 1))
keep = np.zeros_like(solid)
big = sizes.max()
for k, s in enumerate(sizes, start=1):
    if s >= big * 0.02:  # the head, and the leaves and stem if they come apart
        keep |= lab == k
keep = ndimage.binary_fill_holes(keep)
# A pixel's soft edge back, so the outline isn't jagged.
edge = ndimage.binary_dilation(keep, iterations=1) & (a[..., 3] >= 200)
mask = keep | edge
a[..., 3] = np.where(mask, a[..., 3], 0)
# The same 384 px canvas and place as the painting, so it's drawn the same size as every other item.
Image.fromarray(a).save(out)
print('kept', int(mask.sum()), 'of', int((a[..., 3] > 0).sum() + (~mask & (np.array(im)[..., 3] > 0)).sum()))
