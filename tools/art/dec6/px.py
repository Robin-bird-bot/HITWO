"""Tiny pixel-art helpers for 320 x 240 TrailMate scenes (no anti-aliasing).

The same Canvas API as the mock-ups' `docs/mockups/dec6/tools/px.py`, but on
the standard library only (no Pillow): shapes are drawn pixel by pixel and
saved as PNG with zlib. The scene scripts next to this file (copies of the
mock-ups' scripts) import it unchanged, so `layers.py` can render their layers.
"""
import math
import os
import struct
import zlib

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


class _Size:
    def __init__(self, w, h):
        self.width = w
        self.height = h


class Canvas:
    def __init__(self, w=320, h=240, bg=None):
        self.w = w
        self.h = h
        self.im = _Size(w, h)
        fill = None if bg is None else hexrgb(bg)
        self.pix = [[fill] * w for _ in range(h)]

    # ── Pixels ──────────────────────────────────────────────────────────────
    def px(self, x, y, c):
        x, y = int(x), int(y)
        if 0 <= x < self.w and 0 <= y < self.h:
            self.pix[y][x] = hexrgb(c)

    def get(self, x, y):
        """The pixel's color as '#RRGGBB', or None where it's clear."""
        p = self.pix[y][x]
        return None if p is None else '#%02X%02X%02X' % p[:3]

    def _span(self, x0, x1, y, c):
        for x in range(int(x0), int(x1) + 1):
            self.px(x, y, c)

    def _shape(self, inside, x0, y0, x1, y1, fill, outline):
        """Fills the pixels `inside(i, j)` says are in; the outline is the ones with a 4-neighbour out."""
        for j in range(int(y0), int(y1) + 1):
            for i in range(int(x0), int(x1) + 1):
                if not inside(i, j):
                    continue
                edge = not (inside(i - 1, j) and inside(i + 1, j) and inside(i, j - 1) and inside(i, j + 1))
                if outline and edge:
                    self.px(i, j, outline)
                elif fill:
                    self.px(i, j, fill)

    # ── Shapes ──────────────────────────────────────────────────────────────
    def rect(self, x, y, w, h, c):
        if w > 0 and h > 0:
            for j in range(int(y), int(y + h)):
                self._span(x, x + w - 1, j, c)

    def frame(self, x, y, w, h, c, t=1):
        for i in range(t):
            x0, y0, x1, y1 = x + i, y + i, x + w - 1 - i, y + h - 1 - i
            if x1 < x0 or y1 < y0:
                break
            self._span(x0, x1, y0, c)
            self._span(x0, x1, y1, c)
            for j in range(int(y0), int(y1) + 1):
                self.px(x0, j, c)
                self.px(x1, j, c)

    def rrect(self, x, y, w, h, fill, outline=None, r=2):
        """A rounded rect with pixel corners."""
        x1, y1 = x + w - 1, y + h - 1
        r = max(0, min(r, (w - 1) // 2, (h - 1) // 2))

        def inside(i, j):
            if i < x or i > x1 or j < y or j > y1:
                return False
            cx = min(max(i, x + r), x1 - r)
            cy = min(max(j, y + r), y1 - r)
            return (i - cx) ** 2 + (j - cy) ** 2 <= r * r + r * 0.8

        self._shape(inside, x, y, x1, y1, fill, outline)

    def ellipse(self, x0, y0, x1, y1, fill=None, outline=None):
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        rx, ry = (x1 - x0) / 2 + 0.5, (y1 - y0) / 2 + 0.5

        def inside(i, j):
            return ((i - cx) / rx) ** 2 + ((j - cy) / ry) ** 2 <= 1.0

        self._shape(inside, math.floor(x0), math.floor(y0), math.ceil(x1), math.ceil(y1), fill, outline)

    def poly(self, pts, fill=None, outline=None):
        pts = [(float(a), float(b)) for a, b in pts]
        if fill:
            ys = [p[1] for p in pts]
            n = len(pts)
            for j in range(math.floor(min(ys)), math.ceil(max(ys)) + 1):
                xs = []
                for k in range(n):
                    (ax, ay), (bx, by) = pts[k], pts[(k + 1) % n]
                    if (ay <= j < by) or (by <= j < ay):
                        xs.append(ax + (j - ay) * (bx - ax) / (by - ay))
                xs.sort()
                for a, b in zip(xs[0::2], xs[1::2]):
                    self._span(math.ceil(a - 0.5), math.floor(b + 0.5), j, fill)
            # The edges belong to the shape, as in PIL.
            self.line(pts + [pts[0]], fill)
        if outline:
            self.line(pts + [pts[0]], outline)

    def line(self, pts, c, w=1):
        pts = [(int(round(a)), int(round(b))) for a, b in pts]
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            dx, dy = abs(x1 - x0), -abs(y1 - y0)
            sx, sy = (1 if x0 < x1 else -1), (1 if y0 < y1 else -1)
            err = dx + dy
            while True:
                if w <= 1:
                    self.px(x0, y0, c)
                else:
                    o = (w - 1) // 2
                    self.rect(x0 - o, y0 - o, w, w, c)
                if x0 == x1 and y0 == y1:
                    break
                e2 = 2 * err
                if e2 >= dy:
                    err += dy
                    x0 += sx
                if e2 <= dx:
                    err += dx
                    y0 += sy
        if len(pts) == 1:
            self.px(pts[0][0], pts[0][1], c)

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

    # ── Saving ──────────────────────────────────────────────────────────────
    def crop(self, x, y, w, h):
        """A new canvas with this region."""
        out = Canvas(w, h)
        for j in range(h):
            for i in range(w):
                if 0 <= x + i < self.w and 0 <= y + j < self.h:
                    out.pix[j][i] = self.pix[y + j][x + i]
        return out

    def save(self, path, scale=1):
        raw = bytearray()
        for row in self.pix:
            for _ in range(scale):
                raw.append(0)
                for p in row:
                    raw.extend(((0, 0, 0, 0) if p is None else p) * scale)

        def chunk(kind, data):
            body = kind + data
            return struct.pack('>I', len(data)) + body + struct.pack('>I', zlib.crc32(body) & 0xFFFFFFFF)

        png = b'\x89PNG\r\n\x1a\n'
        png += chunk(b'IHDR', struct.pack('>IIBBBBB', self.w * scale, self.h * scale, 8, 6, 0, 0, 0))
        png += chunk(b'IDAT', zlib.compress(bytes(raw), 9))
        png += chunk(b'IEND', b'')
        folder = os.path.dirname(path)
        if folder:
            os.makedirs(folder, exist_ok=True)
        with open(path, 'wb') as f:
            f.write(png)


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
