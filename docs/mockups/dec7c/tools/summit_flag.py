import sys, numpy as np
from PIL import Image
import math
PAL = {'K':'#1d1a22','W':'#fff6e4','G':'#2E6B45','g':'#9aa3ab','D':'#5a5f66','B':'#7ac8ff','O':'#E8743B','Y':'#FFD35A','P':'#5B3A8A','L':'#C9A6F0','R':'#7A4A2A','C':'#F2DDB4','r':'#C1502E','b':'#2F6FA8'}
JOLLY = ['KKKKKKKKKKKK','KKKKWWWWKKKK','KKKWWWWWWKKK','KKKWKWWKWKKK','KKKKWWWWKKKK','KWWKWKKWKWWK','KKKWWKKWWKKK','KWWKKKKKKWWK']
PINE = ['GGGGGWGGGGGG','GGGGWWWGGGGG','GGGWWWWWGGGG','GGGGWWWGGGGG','GGGWWWWWGGGG','GGWWWWWWWGGG','GGGGGWGGGGGG','GGGGGWGGGGGG']
def hexc(h): return tuple(int(h[i:i+2],16) for i in (1,3,5))
im = Image.open('/home/claude/hm2/docs/mockups/phase-12f/summit-alpine.png').convert('RGB')
a = np.array(im)
px = JOLLY if sys.argv[1] == 'jolly' else PINE
# erase the old flag: red/cream pixels right of the pole, replaced by the sky at that row
for y in range(250, 300):
    sky = a[y, 520].copy()
    for x in range(425, 470):
        r, g, b = a[y, x].astype(int)
        if (r > 170 and g < 110 and b < 110) or (r > 240 and g > 230 and b > 200):
            a[y, x] = sky
# the pole, 4 art px taller
for y in range(240, 262):
    a[y, 420:425] = hexc('#3a2a1a')
S = 5; X0 = 425; Y0 = 240
for yy, row in enumerate(px):
    for xx, ch in enumerate(row):
        wv = round(math.sin(xx * 0.9 - 1.0) * 0.8)
        y = Y0 + (yy + wv) * S; x = X0 + xx * S
        a[y:y+S, x:x+S] = hexc(PAL[ch])
out = Image.fromarray(a).crop((250, 150, 650, 410))
out.resize((out.width * 2, out.height * 2), Image.NEAREST).save(sys.argv[2])
