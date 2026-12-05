"""
Placeholder art for the phone apps (docs/design/48-hikers-games-and-gallery.md,
section 5) until Wyatt draws them: a phone with each app's icon on its
screen, on a 24 x 24 grid scaled up to the item art's 384 x 384.

- weather-app, goggle-maps, facetome, fib-social, pinteresting, amazin and
  uber-treats.

They go in public/assets/items/.

Python 3, standard library only:  python3 tools/art/phone_app_placeholders.py
"""
import os
import struct
import zlib

OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'assets', 'items')
GRID = 24
SCALE = 16

BODY = (0x1D, 0x22, 0x20)
BEZEL = (0x3C, 0x4E, 0x2F)
SCREEN = (0xBA, 0xC9, 0x95)
SCREEN_DARK = (0x85, 0x9A, 0x66)
BUTTON = (0x6A, 0x7E, 0x51)

COLORS = {
    'w': (0xF1, 0xEA, 0xDB),
    'y': (0xE9, 0xB4, 0x4C),
    'r': (0xE5, 0x62, 0x4A),
    'o': (0xF0, 0x87, 0x5A),
    't': (0xC9, 0xA2, 0x6B),
    'b': (0xD9, 0xA4, 0x5B),
    'p': (0x6B, 0x3E, 0x26),
    'g': (0x7F, 0xC2, 0x9B),
}

# Each app: its icon's background, and a 6 x 6 glyph ('.' is the background).
APPS = {
    'weather-app': ((0x5F, 0xA8, 0xD3), ['..yy..', '.yyyy.', '.yyww.', '.wwwww', 'wwwwww', '......']),
    'goggle-maps': ((0x7F, 0xC2, 0x9B), ['.rrrr.', 'rrwwrr', 'rrwwrr', '.rrrr.', '..rr..', '...r..']),
    'facetome': ((0x3B, 0x59, 0x98), ['...ww.', '..w...', '.wwww.', '..w...', '..w...', '..w...']),
    'fib-social': ((0xF0, 0x87, 0x5A), ['.wwww.', 'wwwwww', 'wwwwww', '.wwww.', '.w....', 'w.....']),
    'pinteresting': ((0xE5, 0x62, 0x4A), ['.wwww.', '.w..ww', '.w..ww', '.wwww.', '.w....', '.w....']),
    'amazin': ((0x29, 0x2F, 0x2C), ['tttttt', 'tttttt', 'tttttt', '......', 'o....o', '.oooo.']),
    'uber-treats': ((0x1F, 0x4D, 0x3A), ['.bbbb.', 'bbbbbb', 'gggggg', 'pppppp', 'bbbbbb', '......']),
}


def phone(bg, glyph):
    """The 24 x 24 picture: None is clear."""
    px = [[None] * GRID for _ in range(GRID)]

    def fill(x0, y0, x1, y1, c, round_corners=False):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                corner = (x in (x0, x1)) and (y in (y0, y1))
                if round_corners and corner:
                    continue
                px[y][x] = c

    fill(5, 1, 18, 22, BODY, round_corners=True)
    fill(6, 2, 17, 21, BEZEL, round_corners=True)
    fill(7, 4, 16, 18, SCREEN)
    # The status bar and the dock, a shade darker.
    fill(7, 4, 16, 4, SCREEN_DARK)
    fill(7, 17, 16, 18, SCREEN_DARK)
    fill(10, 3, 13, 3, BODY)  # speaker
    fill(11, 20, 12, 20, BUTTON)  # home button
    # The app's icon, 8 x 8 with rounded corners, and its glyph.
    fill(8, 7, 15, 14, bg, round_corners=True)
    for gy, row in enumerate(glyph):
        for gx, ch in enumerate(row):
            if ch != '.':
                px[8 + gy][9 + gx] = COLORS[ch]
    return px


def write_png(path, px):
    size = GRID * SCALE
    raw = bytearray()
    for y in range(size):
        raw.append(0)
        row = px[y // SCALE]
        for x in range(size):
            c = row[x // SCALE]
            raw.extend((0, 0, 0, 0) if c is None else (*c, 255))

    def chunk(kind, data):
        body = kind + data
        return struct.pack('>I', len(data)) + body + struct.pack('>I', zlib.crc32(body) & 0xFFFFFFFF)

    png = b'\x89PNG\r\n\x1a\n'
    png += chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 6, 0, 0, 0))
    png += chunk(b'IDAT', zlib.compress(bytes(raw), 9))
    png += chunk(b'IEND', b'')
    with open(path, 'wb') as f:
        f.write(png)


if __name__ == '__main__':
    for name, (bg, glyph) in APPS.items():
        write_png(os.path.join(OUT, f'{name}.png'), phone(bg, glyph))
        print(f'{name}.png')
