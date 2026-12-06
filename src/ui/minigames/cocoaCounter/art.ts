/**
 * Cocoa Counter's art (50-gallery-mode-fixes-and-new-looks.md, sections 6
 * and 10): the PNG layers `tools/art/dec6/layers_cocoa.py` renders (the room,
 * a counter, each kind's pot), and the sprites the game moves, as the
 * mock-ups' rows (`docs/mockups/dec6/tools/cc.py` and `cc2.py`): patrons,
 * mugs, the kinds' symbols, wish bubbles and the panels' frames.
 */
import { asset } from '../../../config/assets';
import { BALANCE } from '../../../config/balance';
import {
  BOTTOM_FEET,
  newCocoaCounter,
  tick,
  type CocoaCounterState,
} from '../../../minigames/cocoaCounter/logic';
import {
  LCD_GREENS as G,
  MISTAKE_RED,
  MISTAKE_RED_DARK,
  MISTAKE_RED_LIGHT,
} from '../../../minigames/palette';
import { SKIN, type PixelColors } from '../shell/pixelSprites';

/** A layer in public/assets/minigames/cocoa-counter/. */
export const art = (file: string): string => asset(`minigames/cocoa-counter/${file}`);

/** The pot files' names for each kind, in order. */
const POT_FILES = ['classic', 'marsh', 'mint', 'pepper'];
export const potArt = (kind: number, full: boolean): string =>
  art(`pot-${POT_FILES[kind] ?? 'classic'}${full ? '' : '-empty'}.png`);

/** The kinds' names (50-game-text.md, `game:cocoaCounter:kinds`). */
export const KIND_NAMES = ['Classic', 'Marshmallow', 'Mint', 'Peppermint'];

// ── Where things go, in scene units ────────────────────────────────────────

/** Each kind's pot (its top-left): Classic top left, Marshmallow bottom left, Mint top right, Peppermint bottom right. */
export const POT_SPOT: readonly { x: number; y: number }[] = [
  { x: 256, y: 49 },
  { x: 256, y: 165 },
  { x: 287, y: 49 },
  { x: 287, y: 165 },
];
export const POT_W = 27;
export const POT_H = 23;
/** A pot's base: a hiker whose feet are above it stands behind it. */
export const TOP_POT_BASE = 49 + POT_H;
/** The brew bar: under a top pot, over the hiker's head at a bottom one. */
export const brewBarY = (kind: number): number =>
  (POT_SPOT[kind]?.y ?? 0) < BOTTOM_FEET - 30 ? (POT_SPOT[kind]?.y ?? 0) + 24 : BOTTOM_FEET - 41;
/** The counter layer is 219 × 14, its top one row down. */
export const COUNTER_LEFT = 34;
/** The panels. */
export const TRAY_AT = { x: 4, y: 20 };
export const MISSES_AT = { x: 200, y: 20 };
export const trayWidth = (slots: number): number => 4 + slots * 15;
/** The sign over the counters: HOT COCOA. */
export const SIGN = { x: 162, y: 30 };

// ── Sprites (the mock-ups' rows) ───────────────────────────────────────────

/** The kinds' symbols, shapes so they read in the greens (section 6.2). */
export const KIND_ROWS: readonly (readonly string[])[] = [
  ['..aaa..', '.abbba.', 'abbbbba', 'abbbbba', 'abbbbba', '.abbba.', '..aaa..'],
  ['aaaaaaa', 'accccba', 'acbbbba', 'acbbbba', 'acbbbba', 'abbbbba', 'aaaaaaa'],
  ['....aaa', '..aabba', '.abbbba', 'abbabba', 'abaabba', 'aabba..', 'a......'],
  ['...a...', '..aba..', 'aabbbaa', '.abbba.', '.abbba.', 'aba.aba', 'a.....a'],
];
export const KIND_COLORS: PixelColors = { a: G[1], b: G[6], c: G[9] };

/** The patrons, drawn twice size: a bunny, a fox and a skier. */
export const PATRON_ROWS: readonly (readonly string[])[] = [
  [
    '..a...a.....',
    '.aba.aba....',
    '.aba.aba....',
    '.aba.aba....',
    '.abaaaba....',
    'abbbbbbba...',
    'abebbbebba..',
    'abbbcbbbba..',
    '.abbbbbba...',
    '..abbbbba...',
    '.abbbbbbba..',
    'abbbbbbbbba.',
    'abbbbbbbbba.',
    '.aaaaaaaaa..',
  ],
  [
    '.a.......a..',
    'aba.....aba.',
    'abbaaaaabba.',
    'abbbbbbbbba.',
    'abebbbbebba.',
    '.abbbbbbba..',
    '..abdddba...',
    '...adeda....',
    '..abbbbba...',
    '.abbbbbbba..',
    'abbbbbbbbba.',
    'abbbbbbbbbaa',
    '.aaaaaaaaaab',
    '...........a',
  ],
  [
    '...aaaa.....',
    '..accca.....',
    '.acdcdca....',
    '.aaaaaaa....',
    '.affffffa...',
    '.afefefa....',
    '.affffffa...',
    '..affffa....',
    '.accccccca..',
    'acccdccccca.',
    'acccdcccca..',
    'accccccca...',
    'abbbbbbba...',
    '.aaaaaaa....',
  ],
];
const PATRON_BASE: PixelColors = { a: G[1], b: G[8], c: G[4], d: G[9], e: G[0], f: SKIN };
export const patronColors = (look: number): PixelColors =>
  look === 1 ? { ...PATRON_BASE, b: G[5], d: G[9] } : PATRON_BASE;
/** A patron is drawn this many times size; their rows are 14 tall. */
export const PATRON_SCALE = 2;
export const PATRON_H = 14 * PATRON_SCALE;

export const MUG_ROWS = ['.aaaa..', 'abbbba.', 'accccaa', 'accccaa', 'accccaa', '.aaaa..'];
export const MUG_COLORS: PixelColors = { a: G[1], b: G[2], c: G[9] };
/** A miss not yet made, in the MISSES panel. */
export const MUG_GHOST: PixelColors = { a: G[5], b: G[8], c: G[8] };
/** A miss: a broken mug, in the mistake reds. */
export const BROKEN_ROWS = ['.aa.aa.', 'ab.bba.', 'a.cc.a', 'ac..ca', 'acc.ca', '.aa.a.'];
export const BROKEN_COLORS: PixelColors = {
  a: MISTAKE_RED_DARK,
  b: MISTAKE_RED_LIGHT,
  c: MISTAKE_RED,
};
/** Someone who reached the aisle still cold: a frost flake, in red. */
export const FLAKE_ROWS = ['..a..', 'a.a.a', '.aaa.', 'a.a.a', '..a..'];
export const HEART_ROWS = ['.a.a.', 'aaaaa', 'aaaaa', '.aaa.', '..a..'];
/** "Any": a question mark. */
export const ANY_ROWS = ['.aaa.', 'a...a', '...a.', '..a..', '.....', '..a..'];
/** "Either": the slash between two kinds. */
export const SLASH_ROWS = ['...a', '..a.', '..a.', '.a..', '.a..', 'a...', 'a...'];
/** NEXT: the arrow over the tray's first mug. */
export const ARROW_ROWS = ['aaaaa', '.aaa.', '..a..'];
/** A little mug on the tray in the hiker's hand. */
export const MINI_MUG_ROWS = ['aaa', 'aba', 'aaa'];

// ── Frames ─────────────────────────────────────────────────────────────────

/**
 * A rounded rect as rows ('a' its outline, 'b' inside), pixel for pixel as
 * the mock-ups' `px.py` `rrect` draws it.
 */
export function rrectRows(w: number, h: number, r0: number): string[] {
  const x1 = w - 1;
  const y1 = h - 1;
  const r = Math.max(0, Math.min(r0, Math.floor((w - 1) / 2), Math.floor((h - 1) / 2)));
  const inside = (i: number, j: number) => {
    if (i < 0 || i > x1 || j < 0 || j > y1) return false;
    const cx = Math.min(Math.max(i, r), x1 - r);
    const cy = Math.min(Math.max(j, r), y1 - r);
    return (i - cx) ** 2 + (j - cy) ** 2 <= r * r + r * 0.8;
  };
  const rows: string[] = [];
  for (let j = 0; j <= y1; j++) {
    let row = '';
    for (let i = 0; i <= x1; i++) {
      if (!inside(i, j)) row += '.';
      else {
        const edge = !(
          inside(i - 1, j) &&
          inside(i + 1, j) &&
          inside(i, j - 1) &&
          inside(i, j + 1)
        );
        row += edge ? 'a' : 'b';
      }
    }
    rows.push(row);
  }
  return rows;
}

/** A wish bubble's width for this many symbols (cc2.py's `wish`). */
export const bubbleWidth = (n: number): number => 4 + n * 9 + (n - 1) * 5;

/** A wish bubble, `w` wide: a 12-tall rounded rect with its tail down on the left, 16 tall in all. */
export function bubbleRows(w: number): string[] {
  const rows = rrectRows(w, 12, 3);
  const put = (row: string, at: number, s: string) =>
    (row.padEnd(w, '.').slice(0, at) + s + row.padEnd(w, '.').slice(at + s.length)).slice(0, w);
  rows[11] = put(rows[11]!, 3, 'abbbbb');
  const tail = ['....abbbb', '....babb.', '.....abb.', '......a..'];
  return [...rows, ...tail.map((t) => put('', 0, t))];
}

// ── The still ──────────────────────────────────────────────────────────────

/** The pop-up's and the Gallery's still frame: a few seconds in, so patrons are at the counters. */
export function stillGame(
  options: Parameters<typeof newCocoaCounter>[0],
  order: readonly string[],
  seed: number,
): CocoaCounterState {
  let s = newCocoaCounter(options, order, seed);
  const sec = BALANCE.minigames.cocoaCounter.stillSec;
  for (let i = 0; i < sec * 30 && !s.over && !s.shiftOver; i++) s = tick(s, 1 / 30);
  return s;
}
