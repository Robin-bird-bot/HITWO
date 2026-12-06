/**
 * Cocoa Counter's art (50-gallery-mode-fixes-and-new-looks.md, sections 6
 * and 10; the kitchen and brewers are 52, section 7, and `docs/mockups/
 * dec6-evening/cocoa-counter.png`): the PNG layers `tools/art/dec6/
 * layers_cocoa.py` renders (the room, a counter, a brewer), and the sprites
 * the game moves, as the mock-ups' rows (`docs/mockups/dec6/tools/cc.py` and
 * `cc2.py`): patrons, mugs, the kinds' symbols, wish bubbles, the brewers'
 * lights and rings and the panels' frames.
 */
import { asset } from '../../../config/assets';
import { BALANCE } from '../../../config/balance';
import {
  BREWER_W,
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

/** The kinds' names, in order (52-game-text.md, `game:cocoaCounter:kinds`). */
export const KIND_NAMES = ['Classic', 'Marshmallow', 'Peppermint', 'Mint'];

// ── Where things go, in scene units ────────────────────────────────────────

/** The counter layer is (END − 34 + 3) × 14, its top one row down. */
export const COUNTER_LEFT = 34;
export const COUNTER_H = 14;
/** A brewer's plaque (the game draws the kind's symbol in it), from the brewer's top-left. */
export const PLAQUE = { x: 11, y: 5 };
/** A brewer's lights: one per mug it holds, along its slot. */
export const LEDS = { x: 4, y: 23, w: 21, h: 2 };
/** The batch's ring: its radius, and how far out from the brewer's front its middle is. */
export const RING = { r: 6, out: 9 };

/** The lights' left edges and width for a brewer that holds `n` mugs, centered in the slot. */
export function ledSegments(n: number): { xs: number[]; w: number } {
  const count = Math.max(1, n);
  const w = Math.max(1, Math.floor((LEDS.w - (count - 1)) / count));
  const total = count * w + (count - 1);
  const left = LEDS.x + Math.floor((LEDS.w - total) / 2);
  return { xs: Array.from({ length: count }, (_, k) => left + k * (w + 1)), w };
}

/**
 * The ring's pixels around its middle (0, 0), clockwise from the top: the
 * first `progress × length` of them are lit.
 */
export function ringPixels(r: number = RING.r): { x: number; y: number }[] {
  const out: { x: number; y: number; a: number }[] = [];
  for (let y = -r; y <= r; y++)
    for (let x = -r; x <= r; x++) {
      const d = Math.hypot(x, y);
      if (d > r - 1 && d <= r + 0.5) {
        // Clockwise from 12 o'clock, 0 to 2π.
        const a = (Math.atan2(x, -y) + 2 * Math.PI) % (2 * Math.PI);
        out.push({ x, y, a });
      }
    }
  return out.sort((p, q) => p.a - q.a).map(({ x, y }) => ({ x, y }));
}

/** A brewer's middle, across. */
export const brewerMid = (x: number): number => x + Math.floor(BREWER_W / 2);

/** The panels. */
export const TRAY_AT = { x: 4, y: 20 };
export const MISSES_AT = { x: 200, y: 20 };
export const trayWidth = (slots: number): number => 4 + slots * 15;
/** The sign over the counters: HOT COCOA. */
export const SIGN = { x: 162, y: 30 };

// ── Sprites (the mock-ups' rows) ───────────────────────────────────────────

/** The kinds' symbols (52, section 7): square, circle, triangle and snowflake. */
export const KIND_ROWS: readonly (readonly string[])[] = [
  ['aaaaaaa', 'abbbbba', 'abbbbba', 'abbbbba', 'abbbbba', 'abbbbba', 'aaaaaaa'],
  ['..aaa..', '.abbba.', 'abbbbba', 'abbbbba', 'abbbbba', '.abbba.', '..aaa..'],
  ['...a...', '..aba..', '..aba..', '.abbba.', '.abbba.', 'abbbbba', 'aaaaaaa'],
  ['a..a..a', '.a.a.a.', '..aaa..', 'aaaaaaa', '..aaa..', '.a.a.a.', 'a..a..a'],
];
/** Each kind's symbol, by name (the words doc's `game:cocoaCounter:kinds`). */
export const KIND_SYMBOLS = ['square', 'circle', 'triangle', 'snowflake'];
export const KIND_COLORS: PixelColors = { a: G[1], b: G[6] };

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
/** Someone who reached the rail still cold: a frost flake, in red. */
export const FLAKE_ROWS = ['..a..', 'a.a.a', '.aaa.', 'a.a.a', '..a..'];
export const HEART_ROWS = ['.a.a.', 'aaaaa', 'aaaaa', '.aaa.', '..a..'];
/** "Any": a question mark. */
export const ANY_ROWS = ['.aaa.', 'a...a', '...a.', '..a..', '.....', '..a..'];
/** "Either": the slash between two kinds. */
export const SLASH_ROWS = ['...a', '..a.', '..a.', '.a..', '.a..', 'a...', 'a...'];
/** NEXT: the arrow over the tray's first mug. */
export const ARROW_ROWS = ['aaaaa', '.aaa.', '..a..'];
/** The E key over the hiker when E would do something there. */
export const KEY_CAP = { w: 9, h: 9 };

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
