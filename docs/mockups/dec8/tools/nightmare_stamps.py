"""The Nightmare Lands' map stamps (spec 56, Part B), drawn flat and
two-toned like the game's other stamps (left side lit, right side in shade,
a soft shadow at the foot). Drawn at 4x and scaled down.

Three looks, one per area (Wyatt: "progressively more fiery"):
- ash:   Area 1, The Ashes: dark burnt snags and dead trees, cold stumps;
- ember: Area 2, The Embers: an ember on the snags, smoldering leaves, a
         glowing stump with smoke;
- blaze: Area 3, The Blaze: snags and trees on fire, a burning stump.

  python3 nightmare_stamps.py OUT_DIR LAVA_STAMPS_DIR [ash|ember|blaze]
"""
import math, os, shutil, sys
from PIL import Image, ImageDraw

S = 4  # supersampling
SHADOW = (25, 50, 61, 71)  # the other stamps' foot shadow
LIT, SHADE = (104, 90, 82, 255), (44, 36, 33, 255)       # charred wood
LIT2, SHADE2 = (66, 56, 52, 255), (31, 25, 23, 255)
EMBER, EMBER_HOT = (226, 96, 36, 255), (255, 178, 82, 255)
ASH = (122, 114, 108, 255)

def canvas(w, h):
    im = Image.new('RGBA', (w * S, h * S), (0, 0, 0, 0))
    return im, ImageDraw.Draw(im)

def done(im, w, h, path):
    im.resize((w, h), Image.LANCZOS).save(path)

def shadow(d, cx, cy, rx, ry):
    d.ellipse([(cx - rx) * S, (cy - ry) * S, (cx + rx) * S, (cy + ry) * S], fill=SHADOW)

def poly(d, pts, fill):
    d.polygon([(x * S, y * S) for x, y in pts], fill=fill)

def trunk(d, cx, base, top, wb, wt, lit=LIT, shade=SHADE, jag=None):
    """A tapering trunk split down the middle: lit left half, shaded right."""
    jag = jag or [(0, 0)]
    left = [(cx - wb / 2, base), (cx - wt / 2, top + jag[0][1])]
    poly(d, [(cx - wb / 2, base), (cx, base), (cx, top), (cx - wt / 2, top + 3)], lit)
    poly(d, [(cx, base), (cx + wb / 2, base), (cx + wt / 2, top + 5), (cx, top)], shade)

def branch(d, x, y, length, ang, thick, fill):
    a = math.radians(ang)
    x2, y2 = x + math.cos(a) * length, y - math.sin(a) * length
    nx, ny = -math.sin(a) * thick / 2, -math.cos(a) * thick / 2
    poly(d, [(x + nx, y + ny), (x2 + nx * .4, y2 + ny * .4), (x2 - nx * .4, y2 - ny * .4), (x - nx, y - ny)], fill)
    return x2, y2

def speck(d, x, y, r, fill):
    d.ellipse([(x - r) * S, (y - r) * S, (x + r) * S, (y + r) * S], fill=fill)

LOOK = 'ember'
FLAME = [(176, 34, 14, 255), (236, 90, 26, 255), (255, 160, 48, 255), (255, 222, 120, 255)]

def flame(d, x, y, h, w=None):
    """A flame standing on (x, y), h tall: four nested tongues, dark red to pale yellow."""
    w = w or h * 0.55
    for i, col in enumerate(FLAME):
        k = 1 - i * 0.22
        hh, ww = h * k, w * k
        poly(d, [(x - ww / 2, y), (x - ww * 0.35, y - hh * 0.45), (x - ww * 0.1, y - hh * 0.62),
                 (x, y - hh), (x + ww * 0.18, y - hh * 0.55), (x + ww * 0.42, y - hh * 0.4), (x + ww / 2, y)], col)

def snag(path):
    """'conifer': a burned snag, its top snapped off, stubs of branches, an ember or two."""
    w, h = 101, 186
    im, d = canvas(w, h)
    shadow(d, 50, 176, 28, 9)
    cx = 50
    # broken stubs, alternating, shorter toward the top
    for i, (y, side, ln) in enumerate([(150, -1, 20), (134, 1, 22), (118, -1, 18), (101, 1, 17),
                                       (86, -1, 14), (71, 1, 12), (57, -1, 10), (44, 1, 7)]):
        ang = 35 if side > 0 else 145
        fill = SHADE if side > 0 else LIT2
        branch(d, cx + side * 3, y, ln, ang, 3.2, fill)
        # a scorched tuft on a few
        if i in (1, 4):
            tx, ty = cx + side * (ln * .75 + 3), y - ln * .45
            poly(d, [(tx - 5, ty + 3), (tx + 5, ty + 3), (tx, ty - 7)], (38, 33, 30, 255))
    # the trunk, a jagged snapped top
    poly(d, [(cx - 7, 172), (cx, 172), (cx, 30), (cx - 2, 26), (cx - 4, 33)], LIT)
    poly(d, [(cx, 172), (cx + 7, 172), (cx + 3.5, 36), (cx + 2, 22), (cx, 30)], SHADE)
    # charring: a few dark bands, and a seam of ember low on the lit side
    for y in (160, 141, 112, 77):
        poly(d, [(cx - 6.5, y), (cx + 6.5, y + 1), (cx + 6.5, y + 3), (cx - 6.5, y + 2)], (30, 24, 22, 255))
    if LOOK == 'ember':
        poly(d, [(cx - 6, 168), (cx - 3, 168), (cx - 4, 150), (cx - 6, 154)], EMBER)
        speck(d, cx - 4.6, 161, 1.4, EMBER_HOT)
    if LOOK == 'blaze':
        flame(d, cx, 40, 38, 26)
        for (fx, fy, fh) in ((cx - 18, 140, 18), (cx + 20, 124, 16), (cx - 15, 104, 15), (cx + 15, 90, 13), (cx - 4, 170, 16)):
            flame(d, fx, fy, fh)
    done(im, w, h, path)

def dead_tree(path, leaves=None):
    """'leafy-tree' (bare) and 'autumn-tree' (a few smoldering leaves)."""
    w, h = 122, 163
    im, d = canvas(w, h)
    shadow(d, 61, 153, 30, 9)
    cx = 61
    poly(d, [(cx - 6, 150), (cx, 150), (cx, 70), (cx - 4, 72)], LIT)
    poly(d, [(cx, 150), (cx + 6, 150), (cx + 4, 72), (cx, 70)], SHADE)
    tips = []
    # main forks, then twigs
    for ang, ln, y in [(130, 46, 86), (52, 44, 80), (98, 40, 72), (155, 30, 104), (25, 30, 100)]:
        x2, y2 = branch(d, cx, y, ln, ang, 5, LIT2 if ang > 90 else SHADE2)
        for da, l2 in ((22, ln * .45), (-24, ln * .4)):
            tips.append(branch(d, x2, y2, l2, ang + da, 2.4, LIT2 if ang > 90 else SHADE2))
        tips.append((x2, y2))
    if LOOK == 'blaze':
        for i, (x, y) in enumerate(tips):
            flame(d, x, y + 5, 24 if i % 2 else 18)
        flame(d, cx, 96, 30)
    elif leaves and LOOK == 'ember':
        for i, (x, y) in enumerate(tips):
            col = leaves[i % len(leaves)]
            for dx, dy in ((0, 0), (4, 3), (-3, 4)):
                if (i + dx) % 3 == 2: continue
                speck(d, x + dx, y + dy, 3.2, col)
    done(im, w, h, path)

def stump(path):
    """'bush': a charred stump with a glowing heart and a thread of smoke."""
    w, h = 70, 88
    im, d = canvas(w, h)
    shadow(d, 35, 80, 22, 7)
    cx = 35
    poly(d, [(cx - 15, 78), (cx, 78), (cx, 52), (cx - 5, 48), (cx - 10, 53), (cx - 13, 50)], LIT)
    poly(d, [(cx, 78), (cx + 15, 78), (cx + 13, 52), (cx + 8, 47), (cx + 4, 51), (cx, 52)], SHADE)
    d.ellipse([(cx - 9) * S, 49 * S, (cx + 9) * S, 56 * S], fill=(26, 20, 18, 255))
    if LOOK != 'ash':
        d.ellipse([(cx - 5) * S, 51 * S, (cx + 5) * S, 54.5 * S], fill=EMBER)
        speck(d, cx - 1, 52.6, 1.6, EMBER_HOT)
    # roots
    poly(d, [(cx - 15, 78), (cx - 21, 80), (cx - 12, 74)], LIT2)
    poly(d, [(cx + 15, 78), (cx + 22, 80), (cx + 12, 73)], SHADE2)
    if LOOK == 'blaze':
        flame(d, cx, 54, 34, 26)
    elif LOOK == 'ember':
        # smoke: soft grey puffs rising
        for i, (x, y, r, a) in enumerate([(36, 42, 4, 120), (33, 32, 5, 95), (37, 21, 6, 70), (34, 10, 6.5, 45)]):
            speck(d, x, y, r, (150, 142, 136, a))
    done(im, w, h, path)

def ash_peak(src, path):
    """The Lava Lands' peak, its rust face turned to charred grey and its snow to ash."""
    im = Image.open(src).convert('RGBA')
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if not a: continue
            if r > g + 30:                      # the lit rust face
                px[x, y] = (128, 116, 108, a)
            elif r > 200 and g > 200:           # snow
                px[x, y] = (168, 160, 152, a)
    im.save(path)

def main():
    global LOOK
    out = sys.argv[1] if len(sys.argv) > 1 else 'nightmare'
    lava = sys.argv[2] if len(sys.argv) > 2 else None
    LOOK = sys.argv[3] if len(sys.argv) > 3 else 'ember'
    os.makedirs(out, exist_ok=True)
    snag(os.path.join(out, 'conifer.png'))
    dead_tree(os.path.join(out, 'leafy-tree.png'))
    dead_tree(os.path.join(out, 'autumn-tree.png'), leaves=[EMBER, (196, 70, 30, 255), EMBER_HOT])
    stump(os.path.join(out, 'bush.png'))
    if lava:  # the Lava Lands' dark rock, and their peak gone ashy
        shutil.copy(os.path.join(lava, 'rock.png'), os.path.join(out, 'rock.png'))
        ash_peak(os.path.join(lava, 'peak.png'), os.path.join(out, 'peak.png'))
    print('stamps in', out)

if __name__ == '__main__':
    main()
