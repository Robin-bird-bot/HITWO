from PIL import Image, ImageDraw, ImageFont
CAP = '/usr/share/fonts/opentype/inter/Inter-SemiBold.otf'; REG = '/usr/share/fonts/opentype/inter/Inter-Regular.otf'
ROWS = [
  ('Thunderstorm', '#31506F', ['#1b2a3c', '#31506f', '#e4f0ff', '#4c7096', '#ffffff']),
  ('Rain', '#4E6E91', ['#24384f', '#3c5a7c', '#e4f0ff', '#587da3']),
  ('Snow', '#BBD9EF', ['#8fbadc', '#d9ecf8', '#ffffff', '#bbd9ef']),
  ('Heat Wave', '#F0642A', ['#b8301a', '#f0642a', '#ffb347', '#ffd27a', '#f0642a']),
  ('Fiery', '#E04A1E', ['#a8201a', '#e04a1e', '#ff8a2a', '#ffd257', '#ff8a2a', '#e04a1e']),
  ('Prismatic', '#8F7BFF', ['#ff6b9e', '#ffb347', '#ffe66b', '#7be08a', '#5cc8ff', '#8f7bff', '#e07bff']),
]
hexrgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
mix = lambda a, b, t: tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))
SEC = 8; PX = 100; W = SEC * PX
STEPS = 24; TOWARD = 0.4
def now_at(keys, t): return hexrgb(keys[int(t * 6) % len(keys)])
def new_at(keys, shade, t):
    soft = [mix(hexrgb(k), hexrgb(shade), TOWARD) for k in keys]
    n = len(soft); step = int((t / SEC) * STEPS) % STEPS
    pos = step / STEPS * n; i = int(pos); f = pos - i
    f = f * f * (3 - 2 * f)
    return mix(soft[i % n], soft[(i + 1) % n], f)
L = 190
im = Image.new('RGB', (L + W + 40, 90 + len(ROWS) * 118), (246, 238, 219))
d = ImageDraw.Draw(im)
d.text((20, 18), 'Minigame colors: now (6 steps a second) and calmer (one slow cycle)', font=ImageFont.truetype(CAP, 24), fill=(43, 37, 32))
d.text((20, 54), f'Each strip is {SEC} seconds. Calmer: the keys pulled [{int(TOWARD*100)}]% toward the color\'s shade, blended over [{SEC}] s in [{STEPS}] steps.', font=ImageFont.truetype(REG, 16), fill=(80, 70, 60))
for r, (name, shade, keys) in enumerate(ROWS):
    y = 96 + r * 118
    d.text((20, y + 8), name, font=ImageFont.truetype(CAP, 18), fill=(43, 37, 32))
    d.text((20, y + 40), 'now', font=ImageFont.truetype(REG, 14), fill=(90, 80, 70))
    d.text((20, y + 80), 'calmer', font=ImageFont.truetype(REG, 14), fill=(90, 80, 70))
    for x in range(W):
        t = x / PX
        d.line((L + x, y + 30, L + x, y + 64), fill=now_at(keys, t))
        d.line((L + x, y + 72, L + x, y + 106), fill=new_at(keys, shade, t))
    d.rectangle((L, y + 30, L + W - 1, y + 64), outline=(43, 37, 32)); d.rectangle((L, y + 72, L + W - 1, y + 106), outline=(43, 37, 32))
im.save('/home/claude/pkg39/mockups/minigame-colors-calmer.png')
print('ok')
