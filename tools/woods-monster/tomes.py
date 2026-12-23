"""The Woods Monster's gifts (spec 84, section 4) as pixel-art tomes, one per rune color, and his mirrored left arm and hands."""
from PIL import Image, ImageDraw, ImageOps

OUT = 'public/assets/woods-monster/'
INK = (17, 26, 16, 255)
PAGE = (241, 234, 219, 255)
PAGE2 = (201, 194, 178, 255)
RUNES = {'purple': '#b98cf0', 'red': '#e5624a', 'yellow': '#f2d25a', 'orange': '#f0913a', 'blue': '#6fb6ff'}

def rgb(h):
    h = h.lstrip('#'); return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))
def mix(a, b, t):
    return tuple(round(x + (y - x) * t) for x, y in zip(a, b)) + (255,)

# The boons' icons, 11 x 11 (# light, + dark).
ICONS = {
    'energy': ['....###....', '...###.....', '..###......', '.#######...', '....####...', '....###....', '...###.....', '..###......', '.##........', '.#.........', '...........'],
    'appetite': ['......###..', '.....#####.', '....######.', '....######.', '.....####..', '....##.....', '...##......', '..##.......', '.###.......', '.##........', '...........'],
    'morale': ['..##...##..', '.####.####.', '###########', '###########', '###########', '.#########.', '..#######..', '...#####...', '....###....', '.....#.....', '...........'],
    'heal': ['....###....', '....###....', '....###....', '###########', '###########', '###########', '....###....', '....###....', '....###....', '...........', '...........'],
    'condition': ['.....#.....', '.....#.....', '..#..#..#..', '...#####...', '...#####...', '#########..', '...#####...', '...#####...', '..#..#..#..', '.....#.....', '.....#.....'],
    'item': ['..##...##..', '...##.##...', '....###....', '###########', '#....#....#', '###########', '.#...#...#.', '.#...#...#.', '.#...#...#.', '.#########.', '...........'],
}

def tome(color, icon):
    base = rgb(color)
    dark, deep, light = mix(base, (0, 0, 0), 0.45), mix(base, (0, 0, 0), 0.7), mix(base, (255, 255, 255), 0.55)
    W, H = 28, 34
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    # Pages: the right edge and the bottom, behind the cover.
    d.rectangle([5, 3, 26, 32], fill=INK)
    d.rectangle([6, 4, 25, 31], fill=PAGE)
    for y in range(6, 31, 2):
        d.line([(23, y), (25, y)], fill=PAGE2)
    for x in range(8, 24, 3):
        d.point((x, 30), fill=PAGE2)
    # The cover.
    d.rectangle([0, 0, 23, 29], fill=INK)
    d.rectangle([1, 1, 22, 28], fill=base + (255,))
    # The spine: darker, with two bands.
    d.rectangle([1, 1, 4, 28], fill=dark)
    for y in (5, 23):
        d.rectangle([1, y, 4, y + 1], fill=light)
    d.line([(5, 1), (5, 28)], fill=deep)
    # A frame on the cover, and corner clasps.
    d.rectangle([7, 3, 20, 26], outline=light)
    for (x, y) in ((6, 2), (20, 2), (6, 25), (20, 25)):
        d.rectangle([x, y, x + 1, y + 1], fill=PAGE)
    # A shine down the cover's edge.
    d.line([(21, 2), (21, 27)], fill=light)
    # The boon's icon in the middle, in its light shade with a dark shadow.
    for j, row in enumerate(ICONS[icon]):
        for i, ch in enumerate(row):
            if ch == '#':
                d.point((9 + i, 9 + j + 1), fill=light)
    for j, row in enumerate(ICONS[icon]):
        for i, ch in enumerate(row):
            if ch == '#':
                d.point((9 + i, 9 + j), fill=deep)
    return im

def open_tome(color):
    base = rgb(color)
    dark, light = mix(base, (0, 0, 0), 0.45), mix(base, (255, 255, 255), 0.55)
    W, H = 46, 26
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rectangle([0, 3, W - 1, H - 1], fill=INK)
    d.rectangle([1, 4, W - 2, H - 2], fill=base + (255,))
    d.rectangle([1, H - 4, W - 2, H - 2], fill=dark)
    # Two pages, curling up at the middle.
    d.polygon([(3, 5), (21, 2), (22, 21), (3, 22)], fill=INK)
    d.polygon([(4, 6), (21, 3), (21, 20), (4, 21)], fill=PAGE)
    d.polygon([(W - 4, 5), (W - 22, 2), (W - 23, 21), (W - 4, 22)], fill=INK)
    d.polygon([(W - 5, 6), (W - 22, 3), (W - 22, 20), (W - 5, 21)], fill=PAGE)
    d.line([(22, 2), (22, 21)], fill=dark)
    for y in range(8, 20, 3):
        d.line([(7, y), (18, y - 1)], fill=PAGE2)
        d.line([(W - 8, y), (W - 19, y - 1)], fill=PAGE2)
    # Runes glowing on the pages.
    for (x, y) in ((10, 9), (14, 14), (W - 13, 10), (W - 16, 15)):
        d.rectangle([x, y, x + 2, y + 2], fill=light)
    return im

BOONS = {'appetite': 'orange', 'energy': 'yellow', 'morale': 'purple', 'heal': 'red', 'condition': 'blue'}
for boon, col in BOONS.items():
    tome(RUNES[col], boon).save(OUT + f'tome-{boon}.png')
    open_tome(RUNES[col]).save(OUT + f'tome-{boon}-open.png')
# The items tome, one per rune color (it cycles through them).
for col in RUNES:
    tome(RUNES[col], 'item').save(OUT + f'tome-item-{col}.png')
open_tome(RUNES['yellow']).save(OUT + 'tome-item-open.png')

# His left arm and hands: the right ones, mirrored.
for n in ('arm', 'hand-open', 'hand-grab'):
    ImageOps.mirror(Image.open(OUT + f'{n}.png')).save(OUT + f'{n}-l.png')

