"""
Rocco's Shell Game's prize card (docs/design/48-hikers-games-and-gallery.md,
section 6.10): Raccoon Shuffle's card (card.png, 30 x 26) with its red minus
swapped for a dark green plus, so a raccoon's card reads as a prize to win.

Writes public/assets/minigames/raccoon-shuffle/card-plus.png.

Python 3, standard library only:  python3 tools/art/shell_game_card.py
"""
import os
import struct
import zlib

DIR = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'assets', 'minigames', 'raccoon-shuffle')

PAPER = (186, 201, 149, 255)
INK = (29, 41, 24, 255)
RED = (200, 66, 58)


def read_png(path):
    """An 8-bit RGBA PNG as rows of (r, g, b, a) tuples."""
    data = open(path, 'rb').read()
    i, chunks = 8, []
    while i < len(data):
        n = struct.unpack('>I', data[i:i + 4])[0]
        chunks.append((data[i + 4:i + 8], data[i + 8:i + 8 + n]))
        i += 12 + n
    w, h, depth, color = struct.unpack('>IIBB', [c for t, c in chunks if t == b'IHDR'][0][:10])
    assert depth == 8 and color == 6, 'expects 8-bit RGBA'
    raw = zlib.decompress(b''.join(c for t, c in chunks if t == b'IDAT'))
    bpp, rows, prev, o = 4, [], bytearray(w * 4), 0
    for _ in range(h):
        f = raw[o]
        o += 1
        line = bytearray(raw[o:o + w * bpp])
        o += w * bpp
        for x in range(len(line)):
            a = line[x - bpp] if x >= bpp else 0
            b = prev[x]
            c = prev[x - bpp] if x >= bpp else 0
            if f == 1:
                line[x] = (line[x] + a) & 255
            elif f == 2:
                line[x] = (line[x] + b) & 255
            elif f == 3:
                line[x] = (line[x] + (a + b) // 2) & 255
            elif f == 4:
                p = a + b - c
                pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                line[x] = (line[x] + (a if pa <= pb and pa <= pc else b if pb <= pc else c)) & 255
        rows.append([tuple(line[k:k + 4]) for k in range(0, len(line), 4)])
        prev = line
    return rows


def write_png(path, rows):
    h, w = len(rows), len(rows[0])
    raw = bytearray()
    for row in rows:
        raw.append(0)
        for px in row:
            raw.extend(px)

    def chunk(kind, body):
        return struct.pack('>I', len(body)) + kind + body + struct.pack('>I', zlib.crc32(kind + body) & 0xFFFFFFFF)

    png = b'\x89PNG\r\n\x1a\n'
    png += chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0))
    png += chunk(b'IDAT', zlib.compress(bytes(raw), 9))
    png += chunk(b'IEND', b'')
    with open(path, 'wb') as f:
        f.write(png)


def main():
    rows = read_png(os.path.join(DIR, 'card.png'))
    # Paint out the red minus.
    rows = [[PAPER if px[:3] == RED else px for px in row] for row in rows]
    # A 6 x 6 plus, 2 px thick, where the minus was (left of the icon).
    for y in (7, 8):
        for x in range(4, 10):
            rows[y][x] = INK
    for y in range(5, 11):
        for x in (6, 7):
            rows[y][x] = INK
    write_png(os.path.join(DIR, 'card-plus.png'), rows)
    print('wrote card-plus.png')


if __name__ == '__main__':
    main()
