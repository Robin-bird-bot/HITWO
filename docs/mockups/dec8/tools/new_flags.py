"""The new flags (spec 56, Part C): 12 x 8 art pixels each, in the same
letters-for-colors form as src/content/flags.ts. Prints the TypeScript to add
and draws a preview sheet.

  python3 new_flags.py SHEET.png [flags.ts.txt]
"""
import sys
from PIL import Image, ImageDraw, ImageFont

# Today's letters (src/content/flags.ts FLAG_PALETTE) ...
PALETTE = {
  'K': '#1d1a22', 'W': '#fff6e4', 'G': '#2E6B45', 'g': '#9aa3ab', 'D': '#5a5f66', 'B': '#7ac8ff',
  'O': '#E8743B', 'Y': '#FFD35A', 'P': '#5B3A8A', 'L': '#C9A6F0', 'R': '#7A4A2A', 'C': '#F2DDB4',
}
# ... and the new ones.
NEW_LETTERS = {
  'a': '#D8283C',  # cherry red
  'c': '#8E1626',  # cherry shade
  'e': '#4FA84A',  # leaf green
  'f': '#8FD47A',  # light leaf
  'h': '#E40303',  # pride red
  'i': '#FF8C00',  # pride orange
  'j': '#FFED00',  # pride yellow
  'k': '#008026',  # pride green
  'l': '#004DFF',  # pride blue
  'm': '#750787',  # pride violet
  'n': '#1E2A5A',  # night navy
  'o': '#F6E7A8',  # moon
  'p': '#F7C531',  # petal
  'q': '#5A3A1E',  # seed brown
  's': '#8EC9F0',  # sky
  't': '#E2452B',  # flame red
  'u': '#FF9B2F',  # flame orange
  'v': '#2F6FB8',  # deep blue
  'x': '#E0364F',  # heart red
  'y': '#FF9EBB',  # pink
  'z': '#2E8B48',  # clover green
}
PALETTE.update(NEW_LETTERS)

FLAGS = [
  ('cherries', 'Cherries', [
    'WWWWWWWWWWWW',
    'WWWWWWReefWW',
    'WWWWWRWReWWW',
    'WWWWRWWWRWWW',
    'WWaRaWWaRaWW',
    'WaWaaWWaWaaW',
    'WaaacWWaaacW',
    'WWccWWWWccWW',
  ]),
  ('pride', 'Pride', [
    'hhhhhhhhhhhh',
    'iiiiiiiiiiii',
    'jjjjjjjjjjjj',
    'jjjjjjjjjjjj',
    'kkkkkkkkkkkk',
    'kkkkkkkkkkkk',
    'llllllllllll',
    'mmmmmmmmmmmm',
  ]),
  ('sunflower', 'Sunflower', [
    'ssssspssssss',
    'sssppppspsss',
    'ssppqqqppsss',
    'sspqqqqqppss',
    'sppqqqqqpsss',
    'ssppqqqppsss',
    'sssppepppsss',
    'eeeeeeeeeeee',
  ]),
  ('moonAndStars', 'Moon and Stars', [
    'nnnnnnnnnWnn',
    'nnnooonnnnnn',
    'nnooonnnnnnW',
    'nnoonnnnWnnn',
    'nnoonnnnnnnn',
    'nnooonnnnnWn',
    'nnnooonnWnnn',
    'nWnnnnnnnnnn',
  ]),
  ('clover', 'Clover', [
    'WWWWWWWWWWWW',
    'WWWzzWWzzWWW',
    'WWzzzzzzzzWW',
    'WWWzzffzzWWW',
    'WWzzzzzzzzWW',
    'WWWzzWWzzWWW',
    'WWWWWWzWWWWW',
    'WWWWWWWzWWWW',
  ]),
  ('snowflake', 'Snowflake', [
    'vvvvvWvvvvvv',
    'vvvWvWvWvvvv',
    'vvvvWWWvvvvv',
    'vWWWWWWWWWvv',
    'vvvvWWWvvvvv',
    'vvvWvWvWvvvv',
    'vvvvvWvvvvvv',
    'vvvvvvvvvvvv',
  ]),
  ('heart', 'Heart', [
    'yyyyyyyyyyyy',
    'yyxxyyyxxyyy',
    'yxxWxyxxxxyy',
    'yxxxxxxxxxyy',
    'yyxxxxxxxyyy',
    'yyyxxxxxyyyy',
    'yyyyxxxyyyyy',
    'yyyyyxyyyyyy',
  ]),
  ('smiley', 'Smiley', [
    'ssssYYYYssss',
    'sssYYYYYYsss',
    'ssYYKYYKYYss',
    'ssYYKYYKYYss',
    'ssYYYYYYYYss',
    'ssYKYYYYKYss',
    'sssYKKKKYsss',
    'ssssYYYYssss',
  ]),
  ('campfire', 'Campfire', [
    'nnnnnnnnnnnn',
    'nnnnnunnnnnn',
    'nnnnuunnnnnn',
    'nnnutuunnnnn',
    'nnnuttjunnnn',
    'nnnutjjtunnn',
    'nnRRRRRRRRnn',
    'nnnRnnnnRnnn',
  ]),
  ('american', 'American', [
    'nWnWnaaaaaaa',
    'nnWnnWWWWWWW',
    'nWnWnaaaaaaa',
    'nnnnnWWWWWWW',
    'aaaaaaaaaaaa',
    'WWWWWWWWWWWW',
    'aaaaaaaaaaaa',
    'WWWWWWWWWWWW',
  ]),
  ('canadian', 'Canadian', [
    'aaaWWWWWWaaa',
    'aaaWWaaWWaaa',
    'aaaWaaaaWaaa',
    'aaaaaaaaaaaa',
    'aaaWaaaaWaaa',
    'aaaWWaaWWaaa',
    'aaaWWaaWWaaa',
    'aaaWWWWWWaaa',
  ]),
  ('swiss', 'Swiss', [
    'aaaaaaaaaaaa',
    'aaaaaWWaaaaa',
    'aaaaaWWaaaaa',
    'aaaWWWWWWaaa',
    'aaaWWWWWWaaa',
    'aaaaaWWaaaaa',
    'aaaaaWWaaaaa',
    'aaaaaaaaaaaa',
  ]),
  ('german', 'German', [
    'KKKKKKKKKKKK',
    'KKKKKKKKKKKK',
    'KKKKKKKKKKKK',
    'hhhhhhhhhhhh',
    'hhhhhhhhhhhh',
    'hhhhhhhhhhhh',
    'pppppppppppp',
    'pppppppppppp',
  ]),
  ('mexican', 'Mexican', [
    'kkkkWWWWhhhh',
    'kkkkWWWWhhhh',
    'kkkkWWWWhhhh',
    'kkkkWqqWhhhh',
    'kkkkWqqWhhhh',
    'kkkkWzzWhhhh',
    'kkkkWWWWhhhh',
    'kkkkWWWWhhhh',
  ]),
  # Animated (56, Part C): the pattern here is the still look; the game moves it.
  ('fiery', 'Fiery', [
    'nnnnnnnnnnnn',
    'nnnnunnnnunn',
    'nnnuunnnuunn',
    'nunttunuttun',
    'uuttjtuttjtu',
    'utjjjjtjjjjt',
    'ttjjjjjjjjtt',
    'tttttttttttt',
  ]),
  ('tieDye', 'Tie Dye', [
    'llkkkkkkllmh',
    'kjjiiijjkklm',
    'jiihhhhijkll',
    'jihmlWWijkkl',
    'ihhmlWWijklm',
    'iihmlkkkkllm',
    'jihhmmlllmmh',
    'kjiihhhhhhii',
  ]),
  ('icy', 'Icy', [
    'ssBBsWsBBsss',
    'sBWBsssBWBss',
    'ssBssWsssBsW',
    'sssWWWWWsssB',
    'BssssWsssBss',
    'BWBssWssBWBs',
    'sBsssssssBss',
    'ssssWsssssss',
  ]),
  ('fish', 'Fish', [
    'ssssssssssss',
    'ssssssssssss',
    'sssssOOOsssO',
    'sssOOOOOOsOO',
    'ssOOKOOOOOOs',
    'sssOOOOOOsOO',
    'sssssOOOsssO',
    'wwwwwwwwwwww',
  ]),
]
PALETTE['w'] = '#2B5D8C'  # water under the fish
NEW_LETTERS['w'] = '#2B5D8C'

ANIMATED = {'fiery', 'tieDye', 'icy'}

def check():
    for fid, name, px in FLAGS:
        assert len(px) == 8, fid
        for row in px:
            assert len(row) == 12, (fid, row)
            for ch in row:
                assert ch in PALETTE, (fid, ch)

def sheet(path):
    cell, pad, cols = 22, 30, 5
    fw, fh = 12 * cell, 8 * cell
    rows = (len(FLAGS) + cols - 1) // cols
    W, H = cols * (fw + pad) + pad, rows * (fh + 70) + pad
    im = Image.new('RGB', (W, H), '#2a2620')
    d = ImageDraw.Draw(im)
    try:
        font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 18)
    except OSError:
        font = ImageFont.load_default()
    for i, (fid, name, px) in enumerate(FLAGS):
        x0 = pad + (i % cols) * (fw + pad)
        y0 = pad + (i // cols) * (fh + 70)
        for r, row in enumerate(px):
            for c, ch in enumerate(row):
                d.rectangle([x0 + c * cell, y0 + r * cell, x0 + (c + 1) * cell - 1, y0 + (r + 1) * cell - 1], fill=PALETTE[ch])
        d.rectangle([x0 - 1, y0 - 1, x0 + fw, y0 + fh], outline='#00000088')
        d.text((x0, y0 + fh + 10), name, fill='#f3ead8', font=font)
    im.save(path)

def ts():
    out = ['// New letters for FLAG_PALETTE:']
    for k, v in NEW_LETTERS.items():
        out.append(f"  {k}: '{v}',")
    out.append('\n// New entries for FLAGS (and their ids in FlagId):')
    for fid, name, px in FLAGS:
        out.append('  {')
        out.append(f"    id: '{fid}',")
        out.append(f"    name: '{name}',")
        if fid in ANIMATED:
            out.append(f"    anim: '{fid}', // moves: see the preview's FLAG_ANIM")
        out.append('    px: [')
        for row in px:
            out.append(f"      '{row}',")
        out.append('    ],')
        out.append('  },')
    return '\n'.join(out)

if __name__ == '__main__':
    check()
    sheet(sys.argv[1] if len(sys.argv) > 1 else 'new-flags.png')
    if len(sys.argv) > 2:
        open(sys.argv[2], 'w').write(ts())
