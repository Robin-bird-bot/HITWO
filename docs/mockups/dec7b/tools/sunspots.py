"""The smaller, fainter sun spots (spec 54, section 8), drawn over spec 53's heat mock-up.

Usage: python3 sunspots.py <dodge-heat.png from 53> <out.png>
A spot is 16 px across in the 320x240 scene (64 px here, at x4), drawn at 45 % with a 30 % glow.
"""
import sys
from PIL import Image, ImageDraw, ImageFilter

FLOOR = (29, 41, 24, 255)
CENTERS = [(755, 452), (506, 654)]


def spot(alpha=0.45, glow=0.30):
    S = 24
    gl = Image.new('RGBA', (S * 4, S * 4), (0, 0, 0, 0))
    ImageDraw.Draw(gl).ellipse([10, 10, S * 4 - 10, S * 4 - 10], fill=(255, 224, 140, int(255 * glow)))
    gl = gl.filter(ImageFilter.GaussianBlur(8))
    p = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    q = ImageDraw.Draw(p)
    c = 11.5
    q.ellipse([c - 7.5, c - 7.5, c + 7.5, c + 7.5], outline=(255, 214, 110, 255), width=1, fill=(255, 214, 110, 90))
    q.ellipse([c - 2.5, c - 2.5, c + 2.5, c + 2.5], fill=(255, 244, 196, 255))
    for x, y in [(c, c - 5), (c, c + 5), (c - 5, c), (c + 5, c),
                 (c - 3.5, c - 3.5), (c + 3.5, c - 3.5), (c - 3.5, c + 3.5), (c + 3.5, c + 3.5)]:
        q.point((round(x), round(y)), fill=(255, 236, 170, 255))
    p = p.resize((S * 4, S * 4), Image.NEAREST)
    p.putalpha(p.getchannel('A').point(lambda v: int(v * alpha)))
    return Image.alpha_composite(gl, p)


def main(src_path, out_path):
    im = Image.open(src_path).convert('RGBA')
    d = ImageDraw.Draw(im)
    for cx, cy in CENTERS:
        d.ellipse([cx - 62, cy - 62, cx + 62, cy + 62], fill=FLOOR)
    sp = spot()
    for cx, cy in CENTERS:
        im.alpha_composite(sp, (cx - sp.width // 2, cy - sp.height // 2))
    im.convert('RGB').save(out_path)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
