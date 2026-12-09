"""
The ranger stations' pixel art (spec 57, Abandoned Ranger Station): furniture,
floor, walls and things lying about, drawn in the GPS greens (G0 darkest .. G9
lightest), 1 art pixel = 1 scene unit (a cell is 8 x 8). '.' is clear.

Two looks share the sprites: `torn` (Abandoned: the bears tore it up) and
`dusty` (Bountiful: dust and cobwebs, nothing broken).

Writes station-sprites.png (the sheet), station-sprites.json (each sprite's
x, y, w, h on the sheet) and a 6x preview.
"""
import json, sys, os
from PIL import Image, ImageDraw, ImageFont

G = ['#111A10', '#1D2918', '#2B3A23', '#3C4E2F', '#52653F', '#6A7E51', '#859A66', '#A0B37D', '#BAC995', '#D3DFAF']
RGB = [tuple(int(c[i:i+2], 16) for i in (1, 3, 5)) for c in G]

S = {}
def sprite(name, rows):
    rows = [r for r in rows]
    w = max(len(r) for r in rows)
    S[name] = [r.ljust(w, '.') for r in rows]

# ── Furniture (3/4 view: top surface, then the front face) ──
sprite('locker', [
    '11111111',
    '15555551',
    '14222241',
    '14444441',
    '14222241',
    '14444741',
    '14444441',
    '11111111'])
sprite('locker.torn', [
    '11111111',
    '15585551',
    '14282241',
    '14448441',
    '14222841',
    '14444781',
    '13444441',
    '11111111'])
sprite('barrel', [
    '.111111.',
    '15666651',
    '16777761',
    '15666651',
    '13444431',
    '12222221',
    '13444431',
    '.111111.'])
sprite('barrel.torn', [
    '.111111.',
    '15666651',
    '16787761',
    '15668651',
    '13448431',
    '12282221',
    '13444431',
    '.111111.'])
sprite('crate', [
    '11111111',
    '15555551',
    '15655651',
    '15566551',
    '14455441',
    '14544541',
    '14444441',
    '11111111'])
sprite('crate.torn', [
    '1111..11',
    '155.5551',
    '15.5..51',
    '1.56.5.1',
    '14455.41',
    '1.45.441',
    '14.44441',
    '11.11111'])
sprite('footlocker', [
    '........',
    '11111111',
    '13333331',
    '12444421',
    '12277221',
    '12222221',
    '11111111',
    '........'])
sprite('footlocker.torn', [
    '........',
    '11111111',
    '13383331',
    '12448421',
    '12277821',
    '12222221',
    '11111111',
    '........'])
sprite('desk', [
    '1111111111111111',
    '1666666666666661',
    '1669996666677661',
    '1669896666676661',
    '1444444444444441',
    '1442224444222441',
    '1444444444444441',
    '1111111111111111'])
sprite('desk.torn', [
    '1111111111111111',
    '1666668666666661',
    '1666686666667661',
    '1666866666686661',
    '1444444448444441',
    '144222444842.441',
    '144444448444..41',
    '1111111111111..1'])
sprite('shelf', [
    '1111111111111111',
    '1475836472583641',
    '1475836472583641',
    '1222222222222221',
    '1638472583647281',
    '1638472583647281',
    '1222222222222221',
    '1111111111111111'])
sprite('shelf.torn', [
    '1111111111111111',
    '14758...7258..41',
    '1475844.7258..41',
    '1222222222222221',
    '16..47....647281',
    '16..47....647281',
    '1222222222222221',
    '1111111111111111'])
sprite('cot', [
    '1111111111111111',
    '1998866666666661',
    '1999865555556661',
    '1998866666666661',
    '1111111111111111',
    '1333333333333331',
    '12............21',
    '................'])
sprite('cot.torn', [
    '1111111111111111',
    '1998866696666961',
    '1999869595596661',
    '1998866669666961',
    '1111111111111111',
    '1333333333333331',
    '12............21',
    '................'])

# ── The floor: boards, a plank 4 px tall, seams staggered ──
sprite('floor.a', [
    '55555555',
    '66666766',
    '66766666',
    '66665666',
    '55555555',
    '67666666',
    '66666676',
    '56666666'])
sprite('floor.b', [
    '55555555',
    '66766666',
    '66666656',
    '76666666',
    '55555555',
    '66665666',
    '66666666',
    '66676665'])
# Grime and a scratch (torn), and dust (dusty), laid over a board tile.
sprite('floor.grime', [
    '........',
    '..55....',
    '.5555...',
    '..555...',
    '........',
    '.....5..',
    '....555.',
    '........'])
sprite('floor.dust', [
    '........',
    '...7....',
    '........',
    '......7.',
    '.7......',
    '........',
    '....7...',
    '........'])
sprite('floor.hole', [
    '55555555',
    '6644.466',
    '641000.6',
    '6400000.',
    '5.10004.',
    '6.41104.',
    '66.44.66',
    '56666666'])

# ── Walls: dark logs; a wall with floor below shows its face ──
sprite('wall', [
    '11111111',
    '12111211',
    '11111111',
    '11121111',
    '11111111',
    '12111121',
    '11111111',
    '11111111'])
sprite('wall.face', [
    '11111111',
    '12111211',
    '11111111',
    '11121111',
    '33333333',
    '22222222',
    '34333343',
    '22222222'])
sprite('wall.claw', [
    '11111111',
    '12111211',
    '11111111',
    '11121111',
    '37383733',
    '27282722',
    '34737343',
    '22222222'])

# Things on the wall's face: a window (moonlight), a broken one, a framed map, one knocked crooked.
TOP = ['11111111', '12111211', '11111111', '11121111']
sprite('wall.window', TOP + ['33444433', '34788743', '34787843', '22444422'])
sprite('wall.window.broken', TOP + ['33444433', '34710843', '34017043', '22444422'])
sprite('wall.map', TOP + ['33555533', '35767653', '35676753', '22555522'])
sprite('wall.map.crooked', TOP + ['33335553', '33557675', '35676753', '25552222'])

# ── Rugs (24 x 16) ──
RUG = [
    '9.9.9.9.9.9.9.9.9.9.9.9.',
    '333333333333333333333333',
    '355555555555555555555553',
    '357775555557755555577753',
    '357.7555557..75555577.53',
    '357775555557755555577753',
    '355555555555555555555553',
    '355557777777777777755553',
    '355557777777777777755553',
    '355555555555555555555553',
    '357775555557755555577753',
    '357.7555557..75555577.53',
    '357775555557755555577753',
    '355555555555555555555553',
    '333333333333333333333333',
    '.9.9.9.9.9.9.9.9.9.9.9.9']
sprite('rug', [r.replace('.', '5') if 0 < i < 15 else r for i, r in enumerate(RUG)])
# Torn: three claw slashes through it (the floor shows), a bitten corner, frayed edge.
torn = [list(r.replace('.', '5') if 0 < i < 15 else r) for i, r in enumerate(RUG)]
for k in range(3):
    for t in range(9):
        x, y = 9 + k * 3 + t // 2, 3 + t
        if 0 <= y < 16 and 0 <= x < 24: torn[y][x] = '.'
for y in range(10, 16):
    for x in range(0, 6 - (15 - y) // 1):
        if x + (15 - y) < 6: torn[y][x] = '.'
for x in (17, 18, 21): torn[0][x] = '.'; torn[1][x] = '.'
sprite('rug.torn', [''.join(r) for r in torn])
sprite('runner', [
    '9.9.9.9.9.9.9.9.',
    '3333333333333333',
    '3577557755775573',
    '3577557755775573',
    '3333333333333333',
    '.9.9.9.9.9.9.9.9'])

# ── Things lying about (8 x 8 decals) ──
sprite('papers', [
    '........',
    '.999....',
    '.969..99',
    '.999.969',
    '......99',
    '..99....',
    '..969...',
    '..99....'])
sprite('paws', [
    '........',
    '.3.3....',
    '33333...',
    '.333....',
    '....3.3.',
    '...33333',
    '....333.',
    '........'])
sprite('splinters', [
    '........',
    '.4......',
    '..4..3..',
    '...4..3.',
    '.......3',
    '.33.....',
    '...33...',
    '........'])
sprite('chair', [
    '........',
    '.4......',
    '.4......',
    '.444444.',
    '.4....4.',
    '.4....4.',
    '........',
    '........'])
sprite('chair.over', [
    '........',
    '........',
    '.44444..',
    '.....4..',
    '.4...4..',
    '.444444.',
    '........',
    '........'])
sprite('lantern', [
    '........',
    '...11...',
    '..1771..',
    '..1871..',
    '..1771..',
    '..1111..',
    '........',
    '........'])
sprite('lantern.over', [
    '........',
    '........',
    '.11111..',
    '1777881.',
    '1777771.',
    '.11111..',
    '......7.',
    '.....7..'])
sprite('claws', [
    '........',
    '.4..4..4',
    '..4..4..',
    '...4..4.',
    '....4..4',
    '.....4..',
    '........',
    '........'])
sprite('cobweb', [
    '87878787',
    '7.8..8..',
    '8..8.8..',
    '7...88..',
    '8.88.8..',
    '7.......',
    '8.......',
    '7.......'])
sprite('books', [
    '........',
    '.47.....',
    '.47..38.',
    '.....38.',
    '..5555..',
    '..6666..',
    '........',
    '.73.....'])
sprite('stuffing', [
    '........',
    '..9.....',
    '.999..9.',
    '..9..999',
    '......9.',
    '.9......',
    '999.....',
    '.9......'])

def sheet(path_png, path_json, preview):
    names = list(S)
    pad = 1; x = pad; y = pad; rowh = 0; W = 200; place = {}
    for n in names:
        h = len(S[n]); w = len(S[n][0])
        if x + w + pad > W: x = pad; y += rowh + pad; rowh = 0
        place[n] = (x, y, w, h); x += w + pad; rowh = max(rowh, h)
    H = y + rowh + pad
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    for n, (x, y, w, h) in place.items():
        for j, r in enumerate(S[n]):
            for i, c in enumerate(r):
                if c != '.': im.putpixel((x + i, y + j), RGB[int(c)] + (255,))
    im.save(path_png)
    json.dump({n: {'x': a, 'y': b, 'w': c, 'h': d} for n, (a, b, c, d) in place.items()}, open(path_json, 'w'), indent=1)
    # The preview: each sprite at 6x on the screen green, with its name.
    Z = 6; cols = 6; cw = 24 * Z + 30; ch = 16 * Z + 40
    pv = Image.new('RGB', (cols * cw + 20, ((len(names) + cols - 1) // cols) * ch + 20), RGB[8])
    d = ImageDraw.Draw(pv)
    try: font = ImageFont.truetype(sys.argv[4], 14)
    except Exception: font = ImageFont.load_default()
    for k, n in enumerate(names):
        cx = 10 + (k % cols) * cw; cy = 10 + (k // cols) * ch
        x, y, w, h = place[n]
        spr = im.crop((x, y, x + w, y + h)).resize((w * Z, h * Z), Image.NEAREST)
        bg = Image.new('RGBA', spr.size, RGB[6] + (255,)); bg.alpha_composite(spr)
        pv.paste(bg.convert('RGB'), (cx, cy))
        d.text((cx, cy + h * Z + 6), n, fill=RGB[1], font=font)
    pv.save(preview)

if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    sheet(os.path.join(out, 'station-sprites.png'), os.path.join(out, 'station-sprites.json'), sys.argv[2])
    print('sprites', len(S))
