"""
Placeholder sprites for Line-Off (docs/design/48-hikers-games-and-gallery.md,
section 6.3), in the GPS greens and the mistake red, until Wyatt draws them.
Each faces right (the game turns them):

- ant-red-1/2 (the ant line's head) and ant-black-1/2 (the rest), 9 x 7,
  two leg frames each;
- crumb-1 to crumb-5 (7 x 7): a bread crumb, a cookie bit, a cracker, a
  cheese corner and a berry;
- sugar (7 x 7): the speed food, a sugar cube;
- rock (16 x 16, two cells across) and stick (32 x 8, four cells).

They go in public/assets/minigames/line-off/.

Python 3, standard library only:  python3 tools/art/lineoff_placeholders.py
"""
import math
import os
import struct
import zlib

OUT = os.path.join(
    os.path.dirname(__file__), '..', '..', 'public', 'assets', 'minigames', 'line-off'
)

# The GPS greens, G0 (darkest) to G9, and the mistake red.
PALETTE = {
    '0': (0x11, 0x1A, 0x10),
    '1': (0x1D, 0x29, 0x18),
    '2': (0x2B, 0x3A, 0x23),
    '3': (0x3C, 0x4E, 0x2F),
    '4': (0x52, 0x65, 0x3F),
    '5': (0x6A, 0x7E, 0x51),
    '6': (0x85, 0x9A, 0x66),
    '7': (0xA0, 0xB3, 0x7D),
    '8': (0xBA, 0xC9, 0x95),
    '9': (0xD3, 0xDF, 0xAF),
    'r': (0xC8, 0x42, 0x3A),
    'R': (0xE0, 0x6A, 0x5A),
}


def write_png(path, rows):
    """Writes rows of palette keys ('.' clear) as an RGBA PNG."""
    h = len(rows)
    w = len(rows[0])
    raw = bytearray()
    for row in rows:
        assert len(row) == w, (path, row)
        raw.append(0)
        for ch in row:
            raw.extend((0, 0, 0, 0) if ch == '.' else (*PALETTE[ch], 255))

    def chunk(kind, data):
        body = kind + data
        return struct.pack('>I', len(data)) + body + struct.pack('>I', zlib.crc32(body) & 0xFFFFFFFF)

    png = b'\x89PNG\r\n\x1a\n'
    png += chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0))
    png += chunk(b'IDAT', zlib.compress(bytes(raw), 9))
    png += chunk(b'IEND', b'')
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'wb') as f:
        f.write(png)


# ── Ants (9 x 7, head on the right) ─────────────────────────────────────────
# b: the body, d: legs and the waist, e: the eye. Abdomen, thorax, head.

ANT = [
    [
        '..d..d..d',
        '...d.d.d.',
        '.bb.bbbb.',
        'bbbdbbbe.',
        '.bb.bbbb.',
        '...d.d.d.',
        '..d..d..d',
    ],
    [
        '...d..d.d',
        '...d.d.d.',
        '.bb.bbbb.',
        'bbbdbbbe.',
        '.bb.bbbb.',
        '...d.d.d.',
        '...d..d.d',
    ],
]


def ant(frame, body, eye):
    return [row.replace('b', body).replace('d', '0').replace('e', eye) for row in ANT[frame]]


# ── Crumbs (7 x 7) ──────────────────────────────────────────────────────────

CRUMBS = [
    # A bread crumb: a lumpy piece with a darker crust.
    [
        '.......',
        '..222..',
        '.24442.',
        '2445542',
        '2455442',
        '.2222..',
        '.......',
    ],
    # A cookie bit, with chips.
    [
        '.......',
        '..222..',
        '.24042.',
        '2444402',
        '2404442',
        '.22442.',
        '...22..',
    ],
    # A cracker: a square with holes.
    [
        '.......',
        '.22222.',
        '.25452.',
        '.24542.',
        '.25452.',
        '.22222.',
        '.......',
    ],
    # A cheese corner.
    [
        '.......',
        '.....2.',
        '....252',
        '...2552',
        '..25352',
        '.222222',
        '.......',
    ],
    # A berry, with a shine.
    [
        '...3...',
        '..121..',
        '.11111.',
        '.11171.',
        '.11111.',
        '..111..',
        '.......',
    ],
]

# The sugar cube: bright, with a darker side and a sparkle.
SUGAR = [
    '.....9.',
    '.00009.',
    '0999970',
    '0999760',
    '0997760',
    '0776660',
    '.00000.',
]


# ── The rock (16 x 16) and the stick (32 x 8) ───────────────────────────────


def rock():
    rows = []
    for y in range(16):
        row = ''
        for x in range(16):
            d = ((x - 7.5) / 7.4) ** 2 + ((y - 8.3) / 6.8) ** 2
            if d > 1:
                row += '.'
            elif d > 0.78:
                row += '1'
            elif (x - 5) ** 2 + (y - 5.5) ** 2 < 7:
                row += '5'
            elif y > 10 or x > 11:
                row += '2'
            else:
                row += '3'
        rows.append(row)
    # A crack.
    rows[7] = rows[7][:9] + '1' + rows[7][10:]
    rows[8] = rows[8][:10] + '1' + rows[8][11:]
    rows[9] = rows[9][:10] + '1' + rows[9][11:]
    return rows


def stick():
    rows = [['.'] * 32 for _ in range(8)]
    # The branch, a little bent, with bark lines.
    for x in range(1, 31):
        y = 3 + round(math.sin(x / 9) * 0.8)
        for dy in (0, 1):
            rows[y + dy][x] = '3' if dy == 0 else '2'
        if x % 6 == 0:
            rows[y][x] = '1'
    # A twig and a knot.
    for k in range(4):
        rows[2 - min(2, k // 2)][20 + k] = '3'
    rows[4][9] = '1'
    # The outline.
    out = [r[:] for r in rows]
    for y in range(8):
        for x in range(32):
            if rows[y][x] != '.':
                continue
            if any(
                0 <= y + dy < 8 and 0 <= x + dx < 32 and rows[y + dy][x + dx] not in ('.', '0')
                for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1))
            ):
                out[y][x] = '0'
    return [''.join(r) for r in out]


def main():
    for f in (0, 1):
        write_png(os.path.join(OUT, f'ant-red-{f + 1}.png'), ant(f, 'r', '9'))
        write_png(os.path.join(OUT, f'ant-black-{f + 1}.png'), ant(f, '1', '5'))
    for i, art in enumerate(CRUMBS, 1):
        write_png(os.path.join(OUT, f'crumb-{i}.png'), art)
    write_png(os.path.join(OUT, 'sugar.png'), SUGAR)
    write_png(os.path.join(OUT, 'rock.png'), rock())
    write_png(os.path.join(OUT, 'stick.png'), stick())
    print('wrote 4 ants, 5 crumbs, a sugar cube, a rock and a stick')


if __name__ == '__main__':
    main()
