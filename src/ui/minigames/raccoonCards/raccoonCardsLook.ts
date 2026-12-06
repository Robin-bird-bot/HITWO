/**
 * Raccoon Cards' new look (50-gallery-mode-fixes-and-new-looks.md, section
 * 10; mock-ups in docs/mockups/dec6/raccoon-cards/): where things sit in the
 * 320 × 240 scene, the mock-ups' pixel suits, pot icons and arrows (`rc.py`
 * in `tools/art/dec6/`), and what Rocco says (50-game-text.md, "Raccoon
 * Cards (the new look)").
 */
import { asset } from '../../../config/assets';
import { g } from '../../../minigames/greens';
import { MISTAKE_RED, MISTAKE_RED_DARK, MISTAKE_RED_LIGHT } from '../../../minigames/palette';
import { prizeLabel, type Prize } from '../../../minigames/prizes/prizes';
import type { RaccoonCardsState, Suit, Turned } from '../../../minigames/raccoonCards/logic';
import type { PixelColors } from '../shell/pixelSprites';

/** The PNG layers, from `tools/art/dec6/layers_dice_cards.py`. */
export const ART = {
  bg: asset('minigames/raccoon-cards/bg.png'),
  rocco: {
    smug: asset('minigames/raccoon-cards/rocco-smug.png'),
    laugh: asset('minigames/raccoon-cards/rocco-laugh.png'),
  },
  deck: asset('minigames/raccoon-cards/deck.png'),
  back: asset('minigames/raccoon-cards/card-back.png'),
  stamp: asset('minigames/raccoon-cards/stamp.png'),
} as const;

/** Where the script crops each sprite: the same boxes, in scene units. */
export const ROCCO_BOX = { x: 134, y: 28, w: 53, h: 77 } as const;
export const DECK_BOX = { x: 176, y: 104, w: 44, h: 60 } as const;
export const BACK_BOX = { x: 176, y: 104, w: 40, h: 56 } as const;
export const STAMP_BOX = { x: 206, y: 98, w: 15, h: 15 } as const;

/** The two cards: the one turned up, and the deck (or the card just turned), 40 × 56. */
export const CARD = { w: 40, h: 56, y: 104, left: 104, right: 176 } as const;
/** IN THE DECK, on the left (rc.py's `counter`), and THE POT, on the right (`ladder`). */
export const COUNTER = { x: 6, y: 26 } as const;
export const LADDER = { x: 262, y: 26 } as const;
/** Rocco's speech bubble (rc.py's `bubble`). */
export const BUBBLE = { x: 192, y: 30, w: 64, h: 26 } as const;
/** THIS TURN's row of small cards, centered under the big ones. */
export const HISTORY = { cx: 160, y: 165, card: 13, gap: 9, most: 6 } as const;
/** The buttons, under the table: their top, and each one's left edge and width. */
export const BUTTONS = {
  y: 187.5,
  higher: [66.5, 61],
  lower: [132.5, 61],
  take: [198.5, 71],
} as const;
/**
 * What's in the pot, on a tag under THE POT's ladder (the ladder ends at
 * y 154), above the buttons: a line for each kind, in two columns past
 * `rows` lines.
 */
export const POT_TAG = { x: 262, y: 156, w: 52, rows: 4, line: 5.2, pad: 3.5 } as const;

/** The mock-ups' suits (rc.py's `SUITS`): a outline, b fill, c shine. */
export const SUIT_ROWS: Readonly<Record<Suit, readonly string[]>> = {
  pinecone: [
    '...a...',
    '..aba..',
    '.abcba.',
    '.acbca.',
    '.abcba.',
    '.acbca.',
    '..aba..',
    '...a...',
  ],
  leaf: [
    '...a...',
    '..bab..',
    '.bbabb.',
    'bbbabbb',
    'bbbabbb',
    '.bbabb.',
    '..bab..',
    '...a...',
    '...a...',
  ],
  acorn: [
    '...a...',
    '.aaaaa.',
    'aacacaa',
    'aaaaaaa',
    '.bbbbb.',
    '.bbbcb.',
    '.bbbcb.',
    '..bbb..',
    '...b...',
  ],
};

export type PotIcon = 'pouch' | 'sack' | 'chest';

/** The pot's icons (rc.py's `ICONS`): a pouch, a sack and a chest (two chests for DOUBLE). */
export const POT_ICONS: Readonly<Record<PotIcon, readonly string[]>> = {
  pouch: [
    '..........',
    '..........',
    '..........',
    '..a....a..',
    '...aaaa...',
    '..abbbba..',
    '.abbccbba.',
    '.abbbbbba.',
    '..aaaaaa..',
  ],
  sack: [
    '..a....a..',
    '...aaaa...',
    '...abba...',
    '..abbbba..',
    '.abbbbbba.',
    'abbbccbbba',
    'abbccccbba',
    'abbbccbbba',
    '.abbbbbba.',
    '..aaaaaa..',
  ],
  chest: [
    '.aaaaaaaa.',
    'abbbbbbbba',
    'abbbbbbbba',
    'aaaaccaaaa',
    'abbbccbbba',
    'abbbbbbbba',
    'abbbbbbbba',
    'aaaaaaaaaa',
  ],
};

/** The pot's rungs, bottom up: the word and its icon (two chests for DOUBLE). */
export const RUNGS: readonly { word: string; icon: PotIcon; two?: true }[] = [
  { word: 'SMALL', icon: 'pouch' },
  { word: 'MEDIUM', icon: 'sack' },
  { word: 'BIG', icon: 'chest' },
  { word: 'DOUBLE', icon: 'chest', two: true },
];

/** The marker beside the pot's rung, pointing in from the left. */
export const MARKER: readonly string[] = ['a..', 'aa.', 'aaa', 'aa.', 'a..'];

/** The small arrows in THIS TURN, and the big ones between the cards (rc.py). */
export const ARROW = {
  up: ['..a..', '.aaa.', 'aaaaa'],
  down: ['aaaaa', '.aaa.', '..a..'],
  bigUp: ['...a...', '..aaa..', '.aaaaa.', 'aaaaaaa', '..aaa..', '..aaa..'],
  bigDown: ['..aaa..', '..aaa..', 'aaaaaaa', '.aaaaa.', '..aaa..', '...a...'],
} as const;

const RUNG_BOX = {
  reached: { f: g(3), o: g(1) },
  lost: { f: MISTAKE_RED_DARK, o: g(1) },
  next: { f: g(8), o: g(1) },
  ahead: { f: g(8), o: g(6) },
} as const;
const RUNG_ICON = {
  reached: { a: g(9), b: g(7), c: g(9) },
  lost: { a: MISTAKE_RED_LIGHT, b: MISTAKE_RED, c: MISTAKE_RED_LIGHT },
  ahead: { a: g(5), b: g(7), c: g(6) },
} as const;

/** How a rung looks: its box, icon and word colors, the marker beside it, and dotted edges. */
export interface RungLook {
  box: PixelColors;
  icon: PixelColors;
  label: string;
  /** The pot is here: the marker points at it. */
  marker: boolean;
  /** The next rung up: dotted top and bottom. */
  dotted: boolean;
}

/**
 * Rung `k` (0: SMALL) after `step` right guesses (rc.py's `ladder`): the
 * rungs reached are dark, or red once the pot's lost; the marker is on the
 * last one reached; the next one up has dotted edges.
 */
export function rungLook(k: number, step: number, lost: boolean): RungLook {
  const reached = step > k;
  const next = step === k;
  return {
    box: RUNG_BOX[reached ? (lost ? 'lost' : 'reached') : next ? 'next' : 'ahead'],
    icon: RUNG_ICON[reached ? (lost ? 'lost' : 'reached') : 'ahead'],
    label: reached ? (lost ? MISTAKE_RED_LIGHT : g(9)) : g(3),
    marker: step === k + 1 && !lost,
    dotted: next && !lost,
  };
}

/** Where rung `k` sits (rc.py's `ladder`: 27 apart, SMALL at the bottom). */
export const rungY = (k: number): number => LADDER.y + 100 - k * 27;

export type Mood = 'smug' | 'laugh';

/**
 * What Rocco says (50-game-text.md), and how he looks: a new card, a right
 * guess, a wrong one (he laughs) and a pot taken.
 */
export function roccoSays(s: RaccoonCardsState): { mood: Mood; lines: readonly [string, string] } {
  if (s.phase === 'lost') return { mood: 'laugh', lines: ['Heh heh heh!', "The pot's mine."] };
  if (s.phase === 'took' || s.phase === 'won') {
    return { mood: 'smug', lines: ['Fine, take it.', 'Come back soon!'] };
  }
  if (s.step > 0 && !s.tie) return { mood: 'smug', lines: ['Hmph. Lucky.', 'Again?'] };
  return { mood: 'smug', lines: [`It's a ${s.card.value}.`, 'Feeling lucky?'] };
}

/** THIS TURN: the last few cards turned up (all that fit), with the guess before each. */
export const shownHistory = (history: readonly Turned[]): readonly Turned[] =>
  history.slice(-HISTORY.most);

/** Where THIS TURN's row of `n` small cards starts (rc.py's `history`). */
export const historyX = (n: number): number =>
  HISTORY.cx - Math.floor((n * HISTORY.card + (n - 1) * HISTORY.gap) / 2);

/** What's in the pot, a line for each kind: "2 WOOD", "1 FISH", or "+2 ENERGY". None before a right guess. */
export function potLines(pot: Prize | null): readonly string[] {
  return pot ? prizeLabel(pot).split(', ') : [];
}

/** The pot's tag for these lines: its height, the words' size, and where each line sits (its middle and baseline). */
export function potTag(lines: readonly string[]): {
  h: number;
  size: number;
  at: readonly { x: number; y: number }[];
} {
  const { x, y, w, rows: most, line: tall, pad } = POT_TAG;
  const cols = lines.length > most ? 2 : 1;
  const rows = Math.max(1, Math.ceil(lines.length / cols));
  // More lines than fit (not in today's numbers): they squeeze to keep clear of the buttons.
  const line = Math.min(tall, (most * tall) / rows);
  const size = cols === 2 ? 3.8 : 4.2;
  const at = lines.map((_, k) => ({
    x: cols === 2 ? x + w / 4 + (k % 2) * (w / 2) : x + w / 2,
    y: y + pad + Math.floor(k / cols) * line + size,
  }));
  return { h: Math.round(rows * line + 2 * pad), size, at };
}
