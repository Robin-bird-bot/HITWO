"""Puts a phone screenshot (852 x 393 at 2x) in a simple iPhone frame held sideways, with a caption.
python3 phone_frame.py in.png out.png "caption" [portrait]"""
import sys
from PIL import Image, ImageDraw, ImageFont

src, out, cap = sys.argv[1], sys.argv[2], sys.argv[3]
portrait = len(sys.argv) > 4
shot = Image.open(src).convert('RGB')
w, h = shot.size
pad = 34
bw = 18
W, H = w + 2 * (pad + bw), h + 2 * (pad + bw) + 70
c = Image.new('RGB', (W, H), '#EDE6D6')
d = ImageDraw.Draw(c)
x0, y0 = pad, pad
d.rounded_rectangle((x0, y0, x0 + w + 2 * bw, y0 + h + 2 * bw), radius=92, fill='#1A1A1C')
d.rounded_rectangle((x0 + 4, y0 + 4, x0 + w + 2 * bw - 4, y0 + h + 2 * bw - 4), radius=88, outline='#3A3A3E', width=3)
mask = Image.new('L', (w, h), 0)
ImageDraw.Draw(mask).rounded_rectangle((0, 0, w, h), radius=76, fill=255)
c.paste(shot, (x0 + bw, y0 + bw), mask)
if portrait:
    # the Dynamic Island at the top
    cx = x0 + bw + w // 2
    d.rounded_rectangle((cx - 120, y0 + bw + 22, cx + 120, y0 + bw + 92), radius=35, fill='#000')
else:
    cy = y0 + bw + h // 2
    d.rounded_rectangle((x0 + bw + 22, cy - 120, x0 + bw + 92, cy + 120), radius=35, fill='#000')
    # the home bar
    d.rounded_rectangle((x0 + bw + w // 2 - 140, y0 + bw + h - 18, x0 + bw + w // 2 + 140, y0 + bw + h - 10), radius=4, fill='#d9d9d9')
f = ImageFont.truetype('/home/claude/hm2/public/assets/fonts/edit-undo.ttf', 30)
d.text((pad, H - 62), cap.upper(), fill='#2A2420', font=f)
c.save(out)
