import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
d = np.load('/tmp/pouch2.npz')
grey, alpha, spec, seal, body = d['grey'], d['alpha'], d['spec'], d['seal'], d['body']
H, W = grey.shape
SAFE = (100, 190, 1020, 1610)
TEAR = 155
def rgba(r, g, b, a):
    return Image.fromarray(np.dstack([r, g, b, a]).clip(0, 255).astype(np.uint8), 'RGBA')
one = np.ones_like(grey)
# mask
Image.fromarray((alpha * 255).astype(np.uint8), 'L').save('packkit/pack-mask.png')
# shading relative to the foil's middle grey
ref = np.where(seal & ~body, 0.62, 0.60)
delta = grey - ref
dark = np.clip(-delta * 1.35, 0, 0.6)
light = np.clip(delta * 1.0, 0, 0.45)
light = np.clip(light + spec * 0.35, 0, 0.6)
sealmask = (seal & ~(body & (np.arange(H)[:, None] > 128) & (np.arange(H)[:, None] < H - 128))).astype(float)
# the seals read as pressed foil: a little extra sheen and their knurl
light = np.clip(light + sealmask * 0.10, 0, 0.8)
a_dark = dark * alpha; a_light = light * alpha
# one normal-blend overlay: white over black, alpha-composited
a_out = a_light + a_dark * (1 - a_light)
c = np.where(a_out > 0, (255 * a_light) / np.maximum(a_out, 1e-6), 0)
rgba(c, c, c, a_out * 255).save('packkit/pack-overlay.png')
# blend-mode layers
mul = 1 - dark                      # white = no change
rgba(mul * 255, mul * 255, mul * 255, alpha * 255).save('packkit/pack-shade-multiply.png')
scr = light                         # black = no change
rgba(scr * 255, scr * 255, scr * 255, alpha * 255).save('packkit/pack-shine-screen.png')

F = lambda s: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', s)
# template
t = Image.new('RGBA', (W, H), (0, 0, 0, 0))
base = np.where(seal & ~body, 200, 246)
t = rgba(base, base, base - 6, alpha * 255)
dr = ImageDraw.Draw(t)
for y0, y1 in ((0, 128), (H - 128, H)):
    for x in range(-200, W, 22):
        dr.line([(x, y1), (x + (y1 - y0), y0)], fill=(170, 170, 170, 255), width=2)
def dashed(p0, p1, col, w=4, dash=22):
    x0, y0 = p0; x1, y1 = p1
    L = max(abs(x1 - x0), abs(y1 - y0)); n = int(L // dash)
    for i in range(0, n, 2):
        a = i / n; b = min(1, (i + 1) / n)
        dr.line([(x0 + (x1 - x0) * a, y0 + (y1 - y0) * a), (x0 + (x1 - x0) * b, y0 + (y1 - y0) * b)], fill=col, width=w)
x0, y0, x1, y1 = SAFE
for p, q in (((x0, y0), (x1, y0)), ((x1, y0), (x1, y1)), ((x1, y1), (x0, y1)), ((x0, y1), (x0, y0))):
    dashed(p, q, (47, 111, 168, 255))
dashed((20, TEAR), (W - 20, TEAR), (229, 98, 74, 255), 5)
dr.line([(W / 2, y0), (W / 2, y1)], fill=(200, 200, 210, 255), width=2)
dr.line([(x0, H / 2), (x1, H / 2)], fill=(200, 200, 210, 255), width=2)
dr.text((W / 2, 64), 'SEAL (crimped)', fill=(90, 90, 90, 255), font=F(34), anchor='mm')
dr.text((W / 2, H - 64), 'SEAL (crimped)', fill=(90, 90, 90, 255), font=F(34), anchor='mm')
dr.text((W / 2, TEAR - 2), 'TEAR LINE', fill=(229, 98, 74, 255), font=F(26), anchor='md')
dr.text((x0 + 14, y0 + 12), 'SAFE AREA: keep words, faces and the emblem inside', fill=(47, 111, 168, 255), font=F(28))
dr.text((W / 2, H / 2 - 120), '1120 x 1800 px', fill=(120, 120, 120, 255), font=F(64), anchor='mm')
dr.text((W / 2, H / 2 - 40), '(the game shows it at 560 x 900)', fill=(140, 140, 140, 255), font=F(34), anchor='mm')
dr.text((W / 2, H / 2 + 60), 'Paint the whole silhouette, seals too:', fill=(140, 140, 140, 255), font=F(30), anchor='mm')
dr.text((W / 2, H / 2 + 104), 'the overlay goes on top.', fill=(140, 140, 140, 255), font=F(30), anchor='mm')
dr.text((W / 2, y1 - 90), 'In the machine it is only about 92 px wide:', fill=(140, 140, 140, 255), font=F(28), anchor='mm')
dr.text((W / 2, y1 - 50), 'big shapes and a big name read best.', fill=(140, 140, 140, 255), font=F(28), anchor='mm')
t.save('packkit/pack-template.png')

# sample art, to show the overlay working
art = Image.new('RGB', (W, H))
ad = ImageDraw.Draw(art)
for yy in range(H):
    f = yy / H
    ad.line([(0, yy), (W, yy)], fill=(int(226 - 70 * f), int(118 - 40 * f), int(58 - 20 * f)))
ad.ellipse([W / 2 - 330, 420 - 330, W / 2 + 330, 420 + 330], fill=(255, 246, 228), outline=(43, 37, 32), width=14)
ad.ellipse([W / 2 - 372, 420 - 372, W / 2 + 372, 420 + 372], outline=(168, 64, 28), width=30)
ad.polygon([(W / 2 - 200, 470), (W / 2, 290), (W / 2 + 200, 470)], fill=(168, 64, 28), outline=(43, 37, 32), width=10)
ad.rectangle([W / 2 - 150, 460, W / 2 + 150, 620], fill=(255, 246, 228), outline=(43, 37, 32), width=10)
ad.rectangle([W / 2 - 40, 520, W / 2 + 40, 620], fill=(168, 64, 28), outline=(43, 37, 32), width=8)
ad.rounded_rectangle([W / 2 - 230, 210, W / 2 + 230, 262], 20, fill=(30, 22, 16))
ad.text((W / 2, 236), 'HIKE IN THE WOODS', fill=(255, 246, 228), font=F(30), anchor='mm')
for txt, yy in (('RANDOM', 960), ('FAMILY', 1130)):
    ad.text((W / 2, yy), txt, fill=(255, 246, 228), font=F(170), anchor='mm', stroke_width=14, stroke_fill=(43, 37, 32))
ad.rounded_rectangle([W / 2 - 260, 1480, W / 2 + 260, 1560], 40, fill=(30, 22, 16))
ad.text((W / 2, 1520), 'DRAW 3 · CHOOSE 1', fill=(255, 246, 228), font=F(40), anchor='mm')
art.save('packkit/sample-art.png')
# preview: art clipped to the mask, the overlay on top
m = Image.open('packkit/pack-mask.png')
pack = Image.new('RGBA', (W, H), (0, 0, 0, 0)); pack.paste(art, (0, 0), m)
pack.alpha_composite(Image.open('packkit/pack-overlay.png'))
pack.save('packkit/sample-with-overlay.png')
# side by side for the chat
bg = Image.new('RGB', (W * 3 + 160, H + 120), (42, 30, 58))
bd = ImageDraw.Draw(bg)
tp = Image.open('packkit/pack-template.png')
for i, (im, lab) in enumerate(((tp, '1. The template'), (art.convert('RGBA'), '2. Your art (sample)'), (pack, '3. In the game: clipped + overlay'))):
    bg.paste(im, (40 + i * (W + 40), 100), im)
    bd.text((40 + i * (W + 40), 40), lab, fill=(242, 201, 76), font=F(46))
bg.resize((bg.width // 3, bg.height // 3), Image.LANCZOS).save('packkit/pack-kit-preview.png')
print('ok')
