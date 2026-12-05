"""The jumpscare preview: frames (960x720, the 320x240 scene at x3) and its sound."""
import math, subprocess, os
import numpy as np
from PIL import Image, ImageDraw

OUT = '/home/claude/js/out'
FR = f'{OUT}/frames'
os.makedirs(FR, exist_ok=True)
for f in os.listdir(FR):
    os.remove(os.path.join(FR, f))
FPS = 30
W, H = 320, 240
rng = np.random.default_rng(3)

bear = (np.array(Image.open(f'{OUT}/bear2_1bit.png')) > 127)
station = Image.open(f'{OUT}/station320.png').convert('RGB')

# ---- the claw slash: four chunky red pixel slashes (2x pixels), like Wyatt's reference ----------
CW, CH = 160, 120
RED_DARK, RED, RED_HI = (110, 10, 18), (200, 28, 38), (244, 80, 84)
def claw_layers(progress):
    """(mask, outline, highlight) at 320x240 for slashes drawn up to `progress` (0..1 each)."""
    im = Image.new('L', (CW, CH), 0)
    d = ImageDraw.Draw(im)
    for k, p in enumerate(progress):
        if p <= 0:
            continue
        off = (k - 1.5) * 21
        x0, y0, x1, y1 = 118 + off, 14 + abs(off) * 0.25, 52 + off, 106 - abs(off) * 0.15
        n = 30
        top, bot = [], []
        dx, dy = x1 - x0, y1 - y0
        L = math.hypot(dx, dy)
        nx, ny = -dy / L, dx / L
        for i in range(n + 1):
            t = i / n * p
            bow = math.sin(t * math.pi) * (6 + k * 0.8)
            x = x0 + dx * t + nx * bow
            y = y0 + dy * t + ny * bow
            wid = 1.7 * math.sin(min(1.0, t / max(p, 1e-3)) * math.pi) ** 0.8 * (0.55 + 0.45 * math.sin(t * math.pi)) + 0.35
            top.append((x + nx * wid, y + ny * wid))
            bot.append((x - nx * wid, y - ny * wid))
        d.polygon(top + bot[::-1], fill=255)
    m = np.array(im) > 127
    m[0, :] = m[-1, :] = False
    m[:, 0] = m[:, -1] = False
    o = m.copy()
    for ddy in (-1, 0, 1):
        for ddx in (-1, 0, 1):
            o |= np.roll(np.roll(m, ddy, 0), ddx, 1)
    o &= ~m
    hi = m & ~np.roll(np.roll(m, 1, 0), 1, 1)
    up = lambda a: a.repeat(2, 0).repeat(2, 1)
    return up(m), up(o), up(hi)

def scaled(mask, s, cx=160, cy=128):
    """Nearest-neighbour scale of a 1-bit picture about (cx, cy)."""
    ys, xs = np.mgrid[0:H, 0:W]
    sx = ((xs - cx) / s + cx).round().astype(int)
    sy = ((ys - cy) / s + cy).round().astype(int)
    ok = (sx >= 0) & (sx < W) & (sy >= 0) & (sy < H)
    out = np.zeros((H, W), bool)
    out[ok] = mask[sy[ok], sx[ok]]
    return out

B4 = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16 + 1 / 32
TH = np.tile(B4, (H // 4, W // 4))

def to_rgb(bits):
    a = np.where(bits[..., None], 255, 0).astype(np.uint8).repeat(3, 2)
    return Image.fromarray(a)

def save(img, i):
    img.resize((W * 3, H * 3), Image.NEAREST).save(f'{FR}/{i:04d}.png')

# ---- the timeline (seconds) -----------------------------------------------------------------------------------------------
T_FREEZE, T_CUT, T_BEAR, T_SLASH, T_FADE, T_BACK, T_END = 0.0, 0.70, 0.78, 1.32, 2.30, 2.75, 3.6
frames = int(T_END * FPS)
for i in range(frames):
    t = i / FPS
    if t < T_CUT:
        # the game, frozen: it dims a touch as the heartbeat stops
        dim = 1.0 - 0.25 * max(0, (t - 0.45) / 0.25)
        img = Image.eval(station, lambda v: int(v * dim))
        save(img, i)
        continue
    if t < T_BEAR:
        save(Image.new('RGB', (W, H)), i)
        continue
    if t < T_FADE + 0.45:
        tb = t - T_BEAR
        # the lunge: 0.55 -> 1.12 -> 1.0, then a slow breathing push
        if tb < 0.10:
            s = 0.55 + (1.12 - 0.55) * (tb / 0.10) ** 0.7
        elif tb < 0.26:
            s = 1.12 - 0.12 * (tb - 0.10) / 0.16
        else:
            s = 1.0 + 0.015 * math.sin((tb - 0.26) * 9)
        ts = t - T_SLASH
        if ts > 0:
            s += 0.04 * math.exp(-ts * 10)
        pic = scaled(bear, s)
        # shake: big on the lunge, again on the slash
        amp = 7 * math.exp(-tb * 6) + (6 * math.exp(-ts * 9) if ts > 0 else 0)
        dx, dy = (int(round(v)) for v in rng.normal(0, amp / 2, 2))
        pic = np.roll(np.roll(pic, dy, 0), dx, 1)
        rgb = np.where(pic[..., None], 255, 0).astype(np.uint8).repeat(3, 2)
        if ts > 0:
            prog = [min(1, max(0, (ts - k * 0.03) / 0.10)) for k in range(4)]
            m, o, hi = claw_layers(prog)
            rgb[o] = RED_DARK
            rgb[m] = RED
            rgb[hi] = RED_HI
        if t > T_FADE:
            # dissolve to black
            f = (t - T_FADE) / 0.45
            rgb[~(TH > f)] = 0
        save(Image.fromarray(rgb), i)
        continue
    # back to the game
    f = min(1, (t - (T_FADE + 0.45)) / 0.3)
    img = Image.eval(station, lambda v: int(v * f))
    save(img, i)
print(frames, 'frames')
