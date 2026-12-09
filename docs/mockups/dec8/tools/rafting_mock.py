"""
Rafting, overhauled (spec 57): a pixel mock-up at the game's 320 x 240, in the
GPS greens, then 4x. Free steering; rocks, rapids, drifting logs, whirlpools,
waterfall chutes and low branches. Writes a still and a GIF.
"""
import math, random, sys
from PIL import Image, ImageDraw
G = ['#111A10', '#1D2918', '#2B3A23', '#3C4E2F', '#52653F', '#6A7E51', '#859A66', '#A0B37D', '#BAC995', '#D3DFAF']
C = [tuple(int(c[i:i+2], 16) for i in (1, 3, 5)) for c in G]
HIKERS = [(226, 104, 60), (74, 143, 212), (235, 192, 74)]  # orange, blue, yellow
W, H = 320, 240
L, R = 44, 276              # the river's banks
RAFT_Y = 182
rnd = random.Random(7)

# The course (world y goes up the river; the camera's bottom is at `cam`).
course = []
def add(kind, y, **k): course.append(dict(kind=kind, y=y, **k))
add('rock', 300, x=110, r=9); add('rock', 330, x=205, r=12); add('rock', 360, x=150, r=7)
add('branch', 420, side='L', reach=96)
add('log', 480, x=120, vx=18, w=44)
add('whirl', 560, x=200, r=17)
add('rapids', 610, x0=70, x1=250)
add('rock', 640, x=90, r=10); add('rock', 660, x=240, r=8)
add('chute', 740, gaps=[(130, 168)])
add('log', 820, x=230, vx=-22, w=40)
add('branch', 880, side='R', reach=104)
add('rock', 930, x=150, r=11); add('whirl', 990, x=100, r=15)
add('chute', 1060, gaps=[(70, 100), (210, 244)])

def px(d, x, y, c):
    if 0 <= x < W and 0 <= y < H: d.point((x, y), fill=C[c] if isinstance(c, int) else c)

def scene(cam, t, raft_x):
    im = Image.new('RGB', (W, H), C[3]); d = ImageDraw.Draw(im)
    sy = lambda wy: int(H - (wy - cam))          # world y to screen y
    # Banks: grass, a dark edge, tufts, pines and reeds.
    d.rectangle((0, 0, L - 1, H), fill=C[6]); d.rectangle((R + 1, 0, W, H), fill=C[6])
    for y in range(H):
        wy = cam + (H - y)
        e1 = L + int(3 * math.sin(wy * 0.07)) ; e2 = R + int(3 * math.sin(wy * 0.05 + 2))
        for x in range(e1 - 3, e1): px(d, x, y, 4)
        for x in range(e2 + 1, e2 + 4): px(d, x, y, 4)
        px(d, e1, y, 7); px(d, e2, y, 7)
        if int(wy) % 9 == 0:
            px(d, e1 - 6, y, 5); px(d, e1 - 7, y + 1, 5); px(d, e2 + 7, y, 5)
    for k in range(-3, 16):
        wy0 = (cam // 30) * 30 + k * 30
        for side in ('L', 'R'):
            rr = random.Random(int(wy0) * 2 + (side == 'R'))
            bx = rr.randint(6, L - 16) if side == 'L' else rr.randint(R + 16, W - 6)
            yy = sy(wy0 + rr.randint(0, 25)); r = rr.randint(7, 14)
            if rr.random() < 0.25:  # a boulder on the bank
                d.ellipse((bx - 5, yy - 4, bx + 5, yy + 4), fill=C[3]); d.ellipse((bx - 4, yy - 4, bx + 2, yy + 1), fill=C[5]); continue
            d.ellipse((bx - r, yy - r + 3, bx + r, yy + r + 3), fill=C[1])          # shadow
            d.ellipse((bx - r, yy - r, bx + r, yy + r), fill=C[2])
            d.ellipse((bx - r + 2, yy - r + 1, bx + r - 4, yy + r - 5), fill=C[3])
            d.ellipse((bx - r + 4, yy - r + 2, bx - r + 4 + r // 2, yy - r + 2 + r // 2), fill=C[4])
            for _ in range(3): px(d, bx + rr.randint(-r // 2, r // 2), yy + rr.randint(-r // 2, r // 2), 4)
    # Shallows: a lighter band along each bank.
    for y in range(H):
        wy = cam + (H - y)
        e1 = L + int(3 * math.sin(wy * 0.07)); e2 = R + int(3 * math.sin(wy * 0.05 + 2))
        d.line((e1 + 1, y, e1 + 6, y), fill=C[4]); d.line((e2 - 6, y, e2 - 1, y), fill=C[4])
        if int(wy) % 7 == 0: px(d, e1 + 2, y, 6); px(d, e2 - 3, y, 6)
    # Water: ripples drifting down.
    for k in range(70):
        x = L + 6 + (k * 37) % (R - L - 12); wy = (k * 53) % 260 + (cam // 260) * 260
        for rep in (0, 260):
            y = sy(wy + rep) + int(t * 60) % 8
            if 0 <= y < H: d.line((x, y, x + 5, y), fill=C[4])
    for k in range(40):
        x = L + 4 + (k * 61) % (R - L - 8); y = (k * 29 + int(t * 90)) % H
        d.line((x, y, x + 2, y), fill=C[5])
    # Things on the river.
    for o in course:
        y = sy(o['y'])
        if y < -60 or y > H + 60: continue
        k = o['kind']
        if k == 'rock':
            x, r = o['x'], o['r']
            d.ellipse((x - r - 3, y - r + 1, x + r + 3, y + r + 5), outline=C[8])
            d.ellipse((x - r - 1, y - r + 3, x + r + 1, y + r + 4), outline=C[7])
            d.ellipse((x - r, y - r, x + r, y + r), fill=C[2]); d.ellipse((x - r + 2, y - r + 1, x + r - 3, y + r - 4), fill=C[4])
            d.ellipse((x - r + 4, y - r + 2, x - r + 4 + r // 2, y - r + 2 + r // 2), fill=C[6])
        elif k == 'log':
            x = o['x'] + o['vx'] * t; w = o['w']
            d.line((x - w // 2 - 6, y + 4, x + w // 2 + 6, y + 4), fill=C[7])
            d.rectangle((x - w // 2, y - 3, x + w // 2, y + 3), fill=C[2])
            d.rectangle((x - w // 2 + 1, y - 2, x + w // 2 - 1, y), fill=C[4])
            for bx in range(int(x - w // 2 + 4), int(x + w // 2 - 2), 6): px(d, bx, y + 1, 1); px(d, bx + 1, y - 1, 3)
            d.ellipse((x + w // 2 - 3, y - 3, x + w // 2 + 3, y + 3), fill=C[6]); px(d, int(x + w // 2), y, 4)
        elif k == 'whirl':
            x, r = o['x'], o['r']
            d.ellipse((x - r, y - r, x + r, y + r), fill=C[2])
            for a in range(0, 720, 6):
                rr = r * (1 - a / 760); ang = math.radians(a) + t * 5
                px(d, int(x + rr * math.cos(ang)), int(y + rr * math.sin(ang) * 0.8), 7 if a % 48 < 24 else 5)
            px(d, x, y, 0); px(d, x + 1, y, 0)
        elif k == 'rapids':
            for row in range(3):
                for x in range(o['x0'], o['x1'], 10):
                    yy = y + row * 7 + (int(t * 40) % 7)
                    d.line((x, yy, x + 4, yy - 3), fill=C[8]); d.line((x + 4, yy - 3, x + 8, yy), fill=C[8])
        elif k == 'chute':
            # A shelf of rocks across the river with gaps; below it the drop, foam and mist.
            d.rectangle((L, y + 2, R, y + 8), fill=C[1])
            for mx in range(L, R):
                for my in range(y + 9, y + 15):
                    v = (mx * 7 + my * 13 + int(t * 40)) % 9
                    if v < 3: px(d, mx, my, 9 if v == 0 else 8)
            for gap in o['gaps']:
                mid = (gap[0] + gap[1]) // 2
                for gy in range(y - 16, y - 3):   # the smooth tongue leading in
                    half = (gy - (y - 16)) // 2 + 2
                    d.line((mid - half, gy, mid + half, gy), fill=C[5])
                for gx in range(gap[0], gap[1]):
                    for gy in range(y - 3, y + 15):
                        v = (gx * 3 + gy + int(t * 60)) % 6
                        px(d, gx, gy, 9 if v == 0 else 8 if v < 3 else 7)
            rr = random.Random(o['y']); x = L - 2
            while x < R:
                gap = next((g for g in o['gaps'] if g[0] - 4 <= x < g[1]), None)
                if gap: x = gap[1] + 1; continue
                r = rr.randint(4, 8)
                d.ellipse((x, y - r + 2, x + 2 * r, y + r + 2), fill=C[1])
                d.ellipse((x, y - r, x + 2 * r, y + r), fill=C[2]); d.ellipse((x + 2, y - r + 1, x + 2 * r - 3, y + r - 3), fill=C[4])
                px(d, x + 3, y - r + 2, 6); px(d, x + 4, y - r + 2, 6)
                x += 2 * r - 3
        elif k == 'branch':
            reach = o['reach']; side = o['side']
            x0 = L - 10 if side == 'L' else R + 10; dirn = 1 if side == 'L' else -1
            # Shadow on the water first.
            for k2 in range(0, reach, 2):
                xx = x0 + dirn * k2; yy = y + 8 + int(3 * math.sin(k2 * 0.15))
                d.ellipse((xx - 5, yy - 3, xx + 5, yy + 3), fill=C[2])
            d.line((x0, y, x0 + dirn * reach, y - 6), fill=C[1], width=3)
            for k2 in range(14, reach, 11):
                xx = x0 + dirn * k2; yy = y - int(6 * k2 / reach)
                d.ellipse((xx - 7, yy - 6, xx + 7, yy + 6), fill=C[3]); d.ellipse((xx - 5, yy - 5, xx + 4, yy + 3), fill=C[5])
                px(d, xx - 2, yy - 3, 7)
    # The raft: five logs, a rope, three hikers from above.
    rx = int(raft_x); ry = RAFT_Y
    d.line((rx - 20, ry + 14, rx - 24, ry + 22), fill=C[7]); d.line((rx + 20, ry + 14, rx + 24, ry + 22), fill=C[7])
    for i in range(5):
        lx = rx - 15 + i * 6
        d.rectangle((lx, ry - 12, lx + 5, ry + 13), fill=C[1]); d.rectangle((lx + 1, ry - 11, lx + 4, ry + 12), fill=C[5])
        px(d, lx + 2, ry - 11, 7); px(d, lx + 2, ry + 12, 3)
    d.line((rx - 16, ry - 7, rx + 15, ry - 7), fill=C[8]); d.line((rx - 16, ry + 8, rx + 15, ry + 8), fill=C[8])
    for i, col in enumerate(HIKERS):
        hx = rx - 9 + i * 9; hy = ry - 2 + (2 if i == 1 else 0)
        d.ellipse((hx - 3, hy - 3, hx + 3, hy + 3), fill=col); d.ellipse((hx - 2, hy - 3, hx + 1, hy - 1), fill=(255, 235, 210))
        px(d, hx, hy + 4, 1)
    # A paddle.
    d.line((rx + 18, ry - 4, rx + 26, ry + 8), fill=C[2], width=2)
    return im

def frames(n, out_gif, still):
    imgs = []
    for f in range(n):
        t = f / 12
        cam = 520 + f * 9  # the river comes down fast
        raft_x = 160 + 46 * math.sin(f / 7)
        imgs.append(scene(cam, t, raft_x).resize((W * 4, H * 4), Image.NEAREST))
    imgs[0].save(out_gif, save_all=True, append_images=imgs[1:], duration=83, loop=0)
    global course
    keep = course
    course = []
    add('chute', 200, gaps=[(146, 182)])
    add('branch', 168, side='L', reach=92)
    add('log', 140, x=212, vx=0, w=44)
    add('rapids', 122, x0=60, x1=150)
    add('whirl', 98, x=236, r=16)
    add('rock', 90, x=100, r=10); add('rock', 70, x=146, r=7)
    scene(0, 0.3, 168).resize((W * 4, H * 4), Image.NEAREST).save(still)
    course = keep
if __name__ == '__main__':
    frames(int(sys.argv[3]) if len(sys.argv) > 3 else 48, sys.argv[1], sys.argv[2])
