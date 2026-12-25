"""Mock-ups for spec 94's Torn Postcards (Picture Puzzle) with jigsaw pieces.

Drawn at 2x scene resolution (640 x 480 for the 320 x 240 scene), then scaled
to the game's 1280 x 960 layout with nearest-neighbour, so the tabs are chunky
pixels like the rest of the LCD greens. Usage: python3 jigsaw.py <out-dir>
"""
import random
import sys
from PIL import Image, ImageDraw, ImageFont, ImageChops

OUT = sys.argv[1] if len(sys.argv) > 1 else '.'
S = 2  # pixels per scene unit while drawing
BG = (186, 201, 149)
BOARD = (160, 179, 125)
INK = (29, 41, 24)
LINE = (131, 148, 102)
TRAY = (43, 58, 35)
PALE = (211, 223, 175)
FONT = 'edit-undo.ttf'


def font(px):
    return ImageFont.truetype(FONT, px)


def edges_for(grid, rng):
    """For each cell: [top, right, bottom, left], 0 flat, 1 tab out, -1 hole in."""
    h = [[rng.choice([1, -1]) for _ in range(grid)] for _ in range(grid - 1)]  # between row r and r+1, col c: tab on top piece if 1
    v = [[rng.choice([1, -1]) for _ in range(grid - 1)] for _ in range(grid)]  # between col c and c+1, row r: tab on left piece if 1
    out = {}
    for r in range(grid):
        for c in range(grid):
            top = 0 if r == 0 else -h[r - 1][c]
            bottom = 0 if r == grid - 1 else h[r][c]
            left = 0 if c == 0 else -v[r][c - 1]
            right = 0 if c == grid - 1 else v[r][c]
            out[(r, c)] = [top, right, bottom, left]
    return out


def piece_mask(cell, edges):
    """A mask (mode L) of size cell + 2*m with the piece's shape; m is the margin for tabs."""
    m = int(round(cell * 0.32))
    size = cell + 2 * m
    mask = Image.new('L', (size, size), 0)
    d = ImageDraw.Draw(mask)
    d.rectangle([m, m, m + cell - 1, m + cell - 1], fill=255)
    r = cell * 0.17
    neck = cell * 0.11
    reach = cell * 0.16
    mid = m + cell / 2
    sides = [
        (0, -1, mid, m),  # top: centre x, edge y
        (1, 0, m + cell, mid),  # right
        (0, 1, mid, m + cell),  # bottom
        (-1, 0, m, mid),  # left
    ]
    for (dx, dy, ex, ey), kind in zip(sides, edges):
        if kind == 0:
            continue
        sign = 1 if kind == 1 else -1
        cx = ex + dx * reach * sign
        cy = ey + dy * reach * sign
        fill = 255 if kind == 1 else 0
        # the neck from the edge to the knob
        if dx == 0:
            d.rectangle([ex - neck, min(ey, cy), ex + neck, max(ey, cy)], fill=fill)
        else:
            d.rectangle([min(ex, cx), ey - neck, max(ex, cx), ey + neck], fill=fill)
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=fill)
    return mask, m


def outline_of(mask):
    """The mask's edge, one pixel wide, inside it."""
    er = mask.filter(__import__('PIL.ImageFilter', fromlist=['MinFilter']).MinFilter(3))
    return ImageChops.subtract(mask, er)


def piece_image(photo, grid, r, c, edges, board_px):
    cell = board_px // grid
    mask, m = piece_mask(cell, edges)
    size = mask.size[0]
    big = photo.resize((board_px, board_px), Image.NEAREST)
    tile = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    x0, y0 = c * cell - m, r * cell - m
    crop = big.crop((x0, y0, x0 + size, y0 + size))
    tile.paste(crop, (0, 0))
    tile.putalpha(mask)
    line = outline_of(mask)
    ink = Image.new('RGBA', (size, size), INK + (255,))
    tile.paste(ink, (0, 0), line)
    return tile, m, cell


def draw_board(img, photo, grid, edges, at, board_px, placed, outlines, turned=None):
    d = ImageDraw.Draw(img)
    x, y = at
    d.rectangle([x - 2, y - 2, x + board_px + 1, y + board_px + 1], fill=INK)
    d.rectangle([x, y, x + board_px - 1, y + board_px - 1], fill=BOARD)
    cell = board_px // grid
    for i in range(1, grid):
        d.line([x + i * cell, y, x + i * cell, y + board_px], fill=LINE)
        d.line([x, y + i * cell, x + board_px, y + i * cell], fill=LINE)
    if outlines:
        for (r, c), e in edges.items():
            if (r, c) in placed:
                continue
            mask, m = piece_mask(cell, e)
            line = outline_of(mask)
            faint = Image.new('RGBA', mask.size, (110, 128, 80, 255))
            img.paste(faint, (x + c * cell - m, y + r * cell - m), line)
    for (r, c) in placed:
        tile, m, _ = piece_image(photo, grid, r, c, edges[(r, c)], board_px)
        img.alpha_composite(tile, (x + c * cell - m, y + r * cell - m))


def pile(img, tile, m, cell, at, depth, count_text):
    d = ImageDraw.Draw(img)
    x, y = at
    w = tile.size[0]
    for k in range(depth, 0, -1):
        d.rectangle([x + m + k * 3, y + m + k * 3, x + m + k * 3 + cell - 1, y + m + k * 3 + cell - 1], fill=(82, 101, 63), outline=(17, 26, 16))
    img.alpha_composite(tile, (x, y))
    d.text((x + m + cell + depth * 3 + 8, y + m), count_text, font=font(10), fill=(140, 158, 110))


def scene(name, photos, grid, tier, placed_frac, outlines, turns, seed, notes):
    rng = random.Random(seed)
    W, H = 320 * S, 240 * S
    img = Image.new('RGBA', (W, H), BG + (255,))
    d = ImageDraw.Draw(img)
    board_px = 120 * S
    boards = [(33 * S, 27 * S), (165 * S, 27 * S)]
    names = ['FINN', 'ELLIE']
    all_edges = []
    for k, photo in enumerate(photos):
        edges = edges_for(grid, rng)
        all_edges.append(edges)
        cells = list(edges.keys())
        rng.shuffle(cells)
        placed = set(cells[: int(len(cells) * placed_frac[k])])
        draw_board(img, photo, grid, edges, boards[k], board_px, placed, outlines)
        bx, by = boards[k]
        col = (226, 104, 60) if k == 0 else (74, 143, 212)
        d.ellipse([bx, by - 15 * S // 2 - 8, bx + 15, by - 15 * S // 2 + 7], fill=col, outline=INK)
        d.text((bx + 22, by - 15 * S // 2 - 6), f"{names[k]}'S PICTURE", font=font(10), fill=INK)
    # the clock
    d.rectangle([272 * S, 4 * S, 316 * S, 19 * S], fill=INK)
    cw = d.textlength(notes['clock'], font=font(14))
    d.text((294 * S - cw / 2, 8 * S), notes['clock'], font=font(14), fill=PALE)
    if tier == 1:
        th = photos[0].resize((28 * S, 28 * S), Image.NEAREST)
        img.paste(th, (2 * S + 2, 27 * S))
        d.rectangle([2 * S + 1, 27 * S - 1, 2 * S + 2 + 28 * S, 27 * S + 28 * S], outline=INK)
    # the tray
    d.rounded_rectangle([4 * S, 162 * S, 316 * S, 236 * S], radius=4, fill=TRAY, outline=(17, 26, 16))
    words = notes['tray']
    tw = d.textlength(words, font=font(8))
    d.text(((W - tw) / 2, 166 * S), words, font=font(8), fill=PALE)
    xs = [22, 98, 174, 250]
    for i, px in enumerate(xs):
        k = i % 2
        edges = all_edges[k]
        r, c = rng.randrange(grid), rng.randrange(grid)
        tile, m, cell = piece_image(photos[k], grid, r, c, edges[(r, c)], board_px)
        t = turns[i] if turns else 0
        if t:
            tile = tile.rotate(-90 * t, expand=False)
        pile(img, tile, m, cell, (px * S - m, 186 * S - m), 3, notes['counts'][i])
    # a held piece being turned
    if notes.get('held'):
        k = 0
        edges = all_edges[k]
        r, c = notes['held']
        tile, m, cell = piece_image(photos[k], grid, r, c, edges[(r, c)], board_px)
        tile = tile.rotate(-90, expand=False)
        hx, hy = notes['held_at']
        shadow = Image.new('RGBA', tile.size, (0, 0, 0, 0))
        sh = Image.new('RGBA', tile.size, (17, 26, 16, 110))
        shadow.paste(sh, (0, 0), tile.split()[3])
        img.alpha_composite(shadow, (hx + 5, hy + 7))
        img.alpha_composite(tile, (hx, hy))
        lab = notes['held_label']
        lw = d.textlength(lab, font=font(8))
        d.rectangle([hx + tile.size[0] / 2 - lw / 2 - 5, hy - 18, hx + tile.size[0] / 2 + lw / 2 + 5, hy - 4], fill=INK)
        d.text((hx + tile.size[0] / 2 - lw / 2, hy - 15), lab, font=font(8), fill=PALE)
    big = img.resize((1280, 960), Image.NEAREST)
    big.convert('RGB').save(f'{OUT}/{name}')


def main():
    p = lambda n: Image.open(f'picture-{n}.png').convert('RGB')
    scene('94-postcards-tier1.png', [p('mountain-lake'), p('canyon-trail')], 4, 1, [0.45, 0.3], True, None, 7,
          {'clock': '1:31', 'tray': 'THE SHAPES SHOW WHAT FITS WHERE.', 'counts': ['X5', 'X5', 'X5', 'X4']})
    scene('94-postcards-tier3.png', [p('lake-island'), p('foggy-forest')], 5, 3, [0.4, 0.28], False, None, 11,
          {'clock': '1:52', 'tray': 'FLAT EDGES GO AROUND THE OUTSIDE.', 'counts': ['X8', 'X8', 'X7', 'X7']})
    scene('94-postcards-tier4.png', [p('green-valley'), p('rocky-butte')], 6, 4, [0.3, 0.22], False, [1, 2, 0, 3], 5,
          {'clock': '2:24', 'tray': 'R OR RIGHT-CLICK TURNS A PIECE.', 'counts': ['X14', 'X13', 'X13', 'X13'],
           'held': (2, 3), 'held_at': (196 * S, 112 * S), 'held_label': 'R: TURN'})
    scene('94-postcards-tier5.png', [p('mountain-lake'), p('lake-island')], 7, 5, [0.35, 0.2], False, [2, 0, 1, 3], 13,
          {'clock': '3:05', 'tray': 'R OR RIGHT-CLICK TURNS A PIECE.', 'counts': ['X20', 'X19', 'X19', 'X19']})


main()
