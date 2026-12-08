"""Wyatt's Booster Set art, finished like his other packs: the bag icon snapped to the 8 px grid (pix.py),
and the band across the ground with "② RANDOM PACKS" (made after, by band-set.html)."""
import sys
sys.path.insert(0, '/home/claude/work26')
import numpy as np
from PIL import Image
from scipy import ndimage
from pix import pixelate

art = Image.open('in/13.png').convert('RGB')
lone = np.array(Image.open('in/14.png').convert('RGB')).astype(int)
vals, c = np.unique(lone.reshape(-1, 3), axis=0, return_counts=True); bg = vals[c.argmax()]
mask = np.abs(lone - bg).sum(2) > 40
icon = np.zeros((*mask.shape, 4), np.uint8); icon[mask, :3] = lone[mask]; icon[mask, 3] = 255
icon_im = Image.fromarray(icon, 'RGBA')
pix = pixelate(icon_im)
pix.save('out/bag-icon-pixel.png'); icon_im.save('out/bag-icon-smooth.png')
# clear his smooth icon: underneath is the rainbow scene's own layers
lay = np.array(Image.open('/home/claude/work32/rainbow/rounded/rainbow/all-layers.png').convert('RGB'))
a = np.array(art); m = ndimage.binary_dilation(mask, iterations=3); a[m] = lay[m]
out = Image.fromarray(a).convert('RGBA'); out.alpha_composite(pix)
out.convert('RGB').save('out/booster-set-noband.png')
print('ok', pix.getbbox())
