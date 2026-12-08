import math, sys
from PIL import Image, ImageDraw
PAL = {'K':'#1d1a22','W':'#fff6e4'}
JOLLY = ['KKKKKKKKKKKK','KKKKWWWWKKKK','KKKWWWWWWKKK','KKKWKWWKWKKK','KKKKWWWWKKKK','KWWKWKKWKWWK','KKKWWKKWWKKK','KWWKKKKKKWWK']
def hexc(h): return tuple(int(h[i:i+2],16) for i in (1,3,5)) + (255,)
im = Image.open('map.png').convert('RGBA')
def flag(cx, cy, phase):
    S = 4
    lay = Image.new('RGBA', im.size, (0,0,0,0)); d = ImageDraw.Draw(lay)
    # shadow at the pole's foot
    d.ellipse([cx-9, cy-3, cx+9, cy+4], fill=(0,0,0,90))
    top = cy - 17 * S
    d.rectangle([cx-1, top, cx+1, cy], fill=hexc('#3a2a1a'))
    for yy, row in enumerate(JOLLY):
        for xx, ch in enumerate(row):
            wv = round(math.sin(xx * 0.9 - phase) * 0.8)
            x = cx + 2 + xx * S; y = top + (yy + wv) * S
            d.rectangle([x, y, x + S - 1, y + S - 1], fill=hexc(PAL[ch]))
    # a thin dark outline round the cloth so it reads on the map
    im.alpha_composite(lay)
for (x, y, ph) in [(712, 770, 0.3), (596, 622, 1.4), (890, 640, 2.2)]:
    flag(x, y, ph)
im.save('map-flags-full.png')
c = im.crop((500, 520, 1100, 880)).convert('RGB')
c.resize((380, int(380 * c.height / c.width)), Image.LANCZOS).save('flag-map.png')
