"""Tiny pixel-art helpers for 320 x 240 TrailMate scenes (no anti-aliasing)."""
from PIL import Image, ImageDraw

G = ['#111A10', '#1D2918', '#2B3A23', '#3C4E2F', '#52653F', '#6A7E51', '#859A66', '#A0B37D', '#BAC995', '#D3DFAF']
RED = '#C8423A'
RED_D = '#7E2420'
RED_L = '#F0C9BF'
PUR = '#6B4A9A'
PUR_D = '#3B2560'
PUR_L = '#D9C8F0'
HIKER = {'finn': '#E2683C', 'ellie': '#4A8FD4', 'mom': '#EBC04A', 'wyatt': '#6FBF5A'}


def hexrgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) + (255,)


class Canvas:
    def __init__(self, w=320, h=240, bg=None):
        self.im = Image.new('RGBA', (w, h), (0, 0, 0, 0) if bg is None else hexrgb(bg))
        self.d = ImageDraw.Draw(self.im)

    def px(self, x, y, c):
        if 0 <= x < self.im.width and 0 <= y < self.im.height:
            self.im.putpixel((int(x), int(y)), hexrgb(c))

    def rect(self, x, y, w, h, c):
        if w > 0 and h > 0:
            self.d.rectangle([x, y, x + w - 1, y + h - 1], fill=hexrgb(c))

    def frame(self, x, y, w, h, c, t=1):
        for i in range(t):
            self.d.rectangle([x + i, y + i, x + w - 1 - i, y + h - 1 - i], outline=hexrgb(c))

    def rrect(self, x, y, w, h, fill, outline=None, r=2):
        """A rounded rect with pixel corners (PIL draws without anti-aliasing)."""
        self.d.rounded_rectangle([x, y, x + w - 1, y + h - 1], radius=r, fill=hexrgb(fill) if fill else None,
                                 outline=hexrgb(outline) if outline else None)

    def ellipse(self, x0, y0, x1, y1, fill=None, outline=None):
        self.d.ellipse([x0, y0, x1, y1], fill=hexrgb(fill) if fill else None, outline=hexrgb(outline) if outline else None)

    def poly(self, pts, fill=None, outline=None):
        self.d.polygon(pts, fill=hexrgb(fill) if fill else None, outline=hexrgb(outline) if outline else None)

    def line(self, pts, c, w=1):
        self.d.line(pts, fill=hexrgb(c), width=w)

    def sprite(self, rows, colors, x, y, flip=False, scale=1):
        for j, row in enumerate(rows):
            if flip:
                row = row[::-1]
            for i, ch in enumerate(row):
                if ch in colors and colors[ch]:
                    for a in range(scale):
                        for b in range(scale):
                            self.px(x + i * scale + a, y + j * scale + b, colors[ch])

    def dither(self, x, y, w, h, c, phase=0):
        for j in range(h):
            for i in range(w):
                if (i + j + phase) % 2 == 0:
                    self.px(x + i, y + j, c)

    def save(self, path, scale=1):
        im = self.im
        if scale != 1:
            im = im.resize((im.width * scale, im.height * scale), Image.NEAREST)
        im.save(path)


# ── Digits ──────────────────────────────────────────────────────────────────
D35 = {
    '0': ['111', '101', '101', '101', '111'], '1': ['010', '110', '010', '010', '111'],
    '2': ['111', '001', '111', '100', '111'], '3': ['111', '001', '011', '001', '111'],
    '4': ['101', '101', '111', '001', '001'], '5': ['111', '100', '111', '001', '111'],
    '6': ['111', '100', '111', '101', '111'], '7': ['111', '001', '010', '010', '010'],
    '8': ['111', '101', '111', '101', '111'], '9': ['111', '101', '111', '001', '111'],
}
D57 = {
    '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
    '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
    '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
    '3': ['11111', '00010', '00100', '00010', '00001', '10001', '01110'],
    '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
    '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
    '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
    '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
    '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
    '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
}


def digits(cv, s, x, y, c, big=False, scale=1):
    font = D57 if big else D35
    w = 5 if big else 3
    for k, ch in enumerate(s):
        cv.sprite(font[ch], {'1': c}, x + k * (w + 1) * scale, y, scale=scale)


def digits_w(s, big=False, scale=1):
    w = 5 if big else 3
    return (len(s) * (w + 1) - 1) * scale
