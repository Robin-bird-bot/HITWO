"""
Placeholder sprites for the December 4 reskins
(docs/design/47-opportunities-and-new-challenges.md, section 9.1), in the GPS
greens, until Wyatt draws them:

- Fossil Dig (Find the Object): eight 16 x 16 fossils in
  public/assets/minigames/find-object/fossils/.
- Mosquito Swatter (Fly Swatter): mosquito-1 and mosquito-2 (14 x 12) in
  public/assets/minigames/fly-swatter/.
- Rattlesnake (Sleeping Bear): a coiled rattlesnake on a rock, 120 x 66, as
  snake-sleep-1, snake-sleep-2, snake-stir, snake-awake and snake-roar in
  public/assets/minigames/sleeping-bear/.

Python 3, standard library only:  python3 tools/art/reskin_placeholders.py
"""
import math
import os
import struct
import zlib

ROOT = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'assets', 'minigames')

# The GPS greens, dark to light (0 is clear).
GREENS = [
    None,
    (0x11, 0x1A, 0x10),
    (0x1D, 0x29, 0x18),
    (0x2B, 0x3A, 0x23),
    (0x3C, 0x4E, 0x2F),
    (0x52, 0x65, 0x3F),
    (0x6A, 0x7E, 0x51),
    (0x85, 0x9A, 0x66),
    (0xA0, 0xB3, 0x7D),
    (0xBA, 0xC9, 0x95),
]


def write_png(path, grid):
    """Writes a grid of palette indexes (rows of ints) as an RGBA PNG."""
    h = len(grid)
    w = len(grid[0])
    raw = bytearray()
    for row in grid:
        raw.append(0)
        for i in row:
            c = GREENS[i]
            raw.extend((0, 0, 0, 0) if c is None else (*c, 255))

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


def from_art(lines):
    """ASCII art to a grid: '.' clear, '1'-'9' the greens."""
    return [[0 if ch == '.' else int(ch) for ch in line] for line in lines]


def outlined(grid, ink=1):
    """Adds a 1 px dark outline around the drawing (clear pixels next to it)."""
    h, w = len(grid), len(grid[0])
    out = [row[:] for row in grid]
    for y in range(h):
        for x in range(w):
            if grid[y][x]:
                continue
            near = any(
                0 <= y + dy < h and 0 <= x + dx < w and grid[y + dy][x + dx] not in (0, ink)
                for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1))
            )
            if near:
                out[y][x] = ink
    return out


# ── Fossils (16 x 16) ───────────────────────────────────────────────────────

FOSSILS = {
    'ammonite': [
        '................',
        '.....777777.....',
        '...7788888877...',
        '..788666666887..',
        '.78866444466887.',
        '.786644886446887',
        '7886448668446887',
        '7864486446844687',
        '7864486444684687',
        '7864486666844687',
        '.78644888888468.',
        '.786644444444687',
        '..7866666666687.',
        '...77888888877..',
        '.....7777777....',
        '................',
    ],
    'tooth': [
        '................',
        '.....888888.....',
        '....89999998....',
        '...8999999998...',
        '...8999899998...',
        '...8999989998...',
        '...8999999998...',
        '...8899999988...',
        '....89999998....',
        '....8999.998....',
        '....899..998....',
        '....899..998....',
        '....89....98....',
        '....8.....8.....',
        '................',
        '................',
    ],
    'leaf': [
        '................',
        '...........77...',
        '.........77887..',
        '.......778888...',
        '.....77886888...',
        '....7886668887..',
        '...788668888.7..',
        '..78868888887...',
        '..7868888887....',
        '.786888888877...',
        '.76888888877....',
        '.7688877777.....',
        '.6877...........',
        '6...............',
        '................',
        '................',
    ],
    'fish': [
        '................',
        '................',
        '.......7777.....',
        '.....77888877...',
        '..7.788686887...',
        '.787886868698..7',
        '.78888686868887.',
        '..7888868686888.',
        '.78888686868887.',
        '.787886868688..7',
        '..7.788686887...',
        '.....77888877...',
        '.......7777.....',
        '................',
        '................',
        '................',
    ],
    'trilobite': [
        '................',
        '......7777......',
        '....77888877....',
        '...7888888887...',
        '...7866886687...',
        '....77777777....',
        '...7886886887...',
        '....77777777....',
        '...7886886887...',
        '....77777777....',
        '...7886886887...',
        '....77777777....',
        '.....788887.....',
        '......7777......',
        '.......77.......',
        '................',
    ],
    'bone': [
        '................',
        '..77........77..',
        '.7887......7887.',
        '.78887....78887.',
        '..788877778887..',
        '...7888888887...',
        '....78888887....',
        '....78888887....',
        '....78888887....',
        '...7888888887...',
        '..788877778887..',
        '.78887....78887.',
        '.7887......7887.',
        '..77........77..',
        '................',
        '................',
    ],
    'shell': [
        '................',
        '.......77.......',
        '......7887......',
        '.....786687.....',
        '....78686687....',
        '...7868686687...',
        '..786868686687..',
        '.78686868686687.',
        '.78686868686687.',
        '.78686868686687.',
        '..788888888887..',
        '...7777777777...',
        '.....788887.....',
        '......7777......',
        '................',
        '................',
    ],
    'fern': [
        '................',
        '.......7........',
        '......787.......',
        '.....78687......',
        '....7868687.....',
        '...786.6.687....',
        '....7.868.7.....',
        '...78686868.....',
        '..786.868.687...',
        '...7.86868.7....',
        '..786.868.687...',
        '...7..868..7....',
        '.......6........',
        '.......6........',
        '.......6........',
        '................',
    ],
}

# ── Mosquitoes (14 x 12): long legs, a thin body, a long nose ───────────────

MOSQUITO = [
    [
        '..............',
        '...88....88...',
        '....88..88....',
        '.....8888.....',
        '1.....11......',
        '.1...1111.....',
        '..11111111....',
        '.....1111.....',
        '....1.11.1....',
        '...1..1...1...',
        '..1...1....1..',
        '.1....1.....1.',
    ],
    [
        '..............',
        '..............',
        '..888....888..',
        '....888888....',
        '1.....11......',
        '.1...1111.....',
        '..11111111....',
        '.....1111.....',
        '....1.11.1....',
        '...1..1...1...',
        '...1..1...1...',
        '..1...1....1..',
    ],
]

# ── The rattlesnake (120 x 66): coiled on a sunny rock ──────────────────────


def blank(w, h):
    return [[0] * w for _ in range(h)]


def ellipse(grid, cx, cy, rx, ry, color, fill=True, width=1.0):
    h, w = len(grid), len(grid[0])
    for y in range(h):
        for x in range(w):
            d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
            if fill and d <= 1:
                grid[y][x] = color
            elif not fill and abs(math.sqrt(d) - 1) * min(rx, ry) <= width / 2:
                grid[y][x] = color


def snake(frame):
    """frame: sleep-1, sleep-2, stir, awake, roar."""
    g = blank(120, 66)
    # The rock it suns on.
    ellipse(g, 60, 56, 54, 12, 4)
    ellipse(g, 56, 53, 46, 8, 5)
    # The coil: three rings of body, dark to light, a little taller as it breathes.
    tall = 1 if frame == 'sleep-2' else 0
    for i, (rx, ry, c) in enumerate(((34, 15 + tall, 3), (27, 11 + tall, 6), (19, 8 + tall, 3), (11, 5 + tall, 6))):
        ellipse(g, 60, 40 - i, rx, ry, c)
    # Diamonds along the outer ring.
    for k in range(14):
        a = k / 14 * math.tau
        x = int(60 + math.cos(a) * 30)
        y = int(40 + math.sin(a) * 13)
        if 0 <= y < 66:
            for dx, dy in ((0, 0), (1, 0), (0, 1), (-1, 0), (0, -1)):
                if 0 <= x + dx < 120 and 0 <= y + dy < 66 and g[y + dy][x + dx]:
                    g[y + dy][x + dx] = 8
    # The tail with its rattle: down at rest, up and shaking when it stirs.
    up = frame in ('stir', 'awake', 'roar')
    tail = [(92 + i, 38 - (i if up else 0) // 2) for i in range(10)]
    for x, y in tail:
        for dy in (0, 1):
            g[y + dy][x] = 3
    rx, ry = tail[-1]
    for i in range(4):
        for dy in (-1, 0, 1, 2):
            g[ry + dy][rx + 1 + i * 2] = 8 if i % 2 == 0 else 7
    if up:
        # Shake marks.
        for i, (sx, sy) in enumerate(((110, ry - 6), (113, ry), (110, ry + 6))):
            for k in range(3):
                g[sy][sx + k] = 9
    # The head: resting on the coil, or raised and looking.
    raised = frame in ('awake', 'roar')
    hx, hy = (44, 22) if raised else (48, 30)
    if raised:
        for y in range(hy + 4, 34):
            for x in range(hx + 2, hx + 7):
                g[y][x] = 3
    ellipse(g, hx + 4, hy + 3, 8, 5, 3)
    ellipse(g, hx + 3, hy + 2, 6, 3, 6)
    if frame in ('sleep-1', 'sleep-2'):
        for x in range(hx - 1, hx + 2):
            g[hy + 2][x] = 1
    else:
        g[hy + 1][hx] = 9
        g[hy + 1][hx + 1] = 1
    if frame == 'roar':
        # Mouth open, tongue out.
        for x in range(hx - 6, hx - 1):
            g[hy + 5][x] = 1
        for i, (x, y) in enumerate(((hx - 8, hy + 4), (hx - 9, hy + 3), (hx - 9, hy + 5))):
            g[y][x] = 9
    return outlined(g)


def main():
    for name, art in FOSSILS.items():
        write_png(os.path.join(ROOT, 'find-object', 'fossils', f'{name}.png'), outlined(from_art(art)))
    for i, art in enumerate(MOSQUITO, 1):
        write_png(os.path.join(ROOT, 'fly-swatter', f'mosquito-{i}.png'), from_art(art))
    for frame in ('sleep-1', 'sleep-2', 'stir', 'awake', 'roar'):
        write_png(os.path.join(ROOT, 'sleeping-bear', f'snake-{frame}.png'), snake(frame))
    print('wrote 8 fossils, 2 mosquitoes and 5 rattlesnake frames')


if __name__ == '__main__':
    main()
