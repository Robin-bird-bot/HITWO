/**
 * Trail Gauntlet's pixel art and layout (50-gallery-mode-fixes-and-new-looks.md,
 * section 10; mock-up `docs/mockups/dec6/trail-gauntlet/jump.png`, drawn by
 * `tools/art/dec6/games.py`'s `trail_gauntlet`), in scene units (320 × 240).
 *
 * - **PNG layers** (`tools/art/dec6/layers_games3.py`): the forest trail, the
 *   ribbon banner with its timer's frame, the rolling log (four frames), the
 *   games' row's panels, and the other little games' props (the compass, a
 *   berry bush, the rope, a branch).
 * - **Rows** (`PixelSprite`): the hiker (the chunky one, in their color, and
 *   ducking), the hat they catch with, the fly, the acorn, the berries and
 *   the bee.
 * - Only JUMP was mocked up; the other seven games are set in the same scene
 *   with their rules and keys as they were.
 */
import { asset } from '../../../config/assets';
import type { Kind, Micro, Stage } from '../../../minigames/trailGauntlet/logic';
import { LCD_GREENS } from '../../../minigames/palette';
import { CHUNKY_HIKER, type PixelArt, type PixelColors } from '../shell/pixelSprites';

const G = LCD_GREENS;
const art = (f: string) => asset(`minigames/trail-gauntlet/${f}`);

/** The PNG layers and sprites, with where they go (or their size). */
export const LAYER = {
  forest: art('forest.png'),
  banner: { href: art('banner.png'), x: 96, y: 26, w: 129, h: 36 },
  log: { frames: [0, 1, 2, 3].map((f) => art(`log-${f}.png`)), w: 63, h: 15 },
  panel: {
    done: art('panel-done.png'),
    now: art('panel-now.png'),
    next: art('panel-next.png'),
    w: 20,
    h: 14,
  },
  compass: { href: art('compass.png'), x: 125, y: 73, w: 71, h: 71 },
  bush: { href: art('bush.png'), w: 30, h: 22 },
  rope: { href: art('rope.png'), x: 130, y: 64, w: 60, h: 100 },
  branch: { href: art('branch.png'), w: 52, h: 12 },
} as const;

/** Every PNG the game draws, to load them up front. */
export const ALL_ART: readonly string[] = [
  LAYER.forest,
  LAYER.banner.href,
  ...LAYER.log.frames,
  LAYER.panel.done,
  LAYER.panel.now,
  LAYER.panel.next,
  LAYER.compass.href,
  LAYER.bush.href,
  LAYER.rope.href,
  LAYER.branch.href,
];

// ── The banner and its timer ────────────────────────────────────────────────

/** The timer's fill under the banner: G3 on the light bar, 96 at full. */
export const TIMER = { x: 112, y: 58, w: 96, h: 2 } as const;

/** The word's middle in the banner, and the widest it may be. */
export const WORD = { x: 160, y: 38.5, maxWidth: 100, maxSize: 14 } as const;

/** Edit Undo's widths (em): 0.504 a letter, wider M and W, a thin "!". */
const EM: Readonly<Record<string, number>> = { M: 0.576, W: 0.576, '!': 0.216 };

/** The banner word's size: 14 (the mock-up's JUMP!), smaller for a long one (PICK THE ODD ONE!). */
export function wordFontSize(word: string): number {
  const em = [...word].reduce((sum, ch) => sum + (EM[ch] ?? 0.504), 0);
  return Math.min(WORD.maxSize, Math.round((WORD.maxWidth / Math.max(0.5, em)) * 4) / 4);
}

/** How much of the timer is left: full until the game starts, then running down; empty once it's over. */
export function timerLeft(stage: Stage, t: number, sec: number, playing: boolean): number {
  if (!playing || stage === 'prompt') return 1;
  if (stage === 'play') return Math.max(0, Math.min(1, 1 - t / sec));
  return 0;
}

// ── The games' row ──────────────────────────────────────────────────────────

/** Each little game's word on the row (`game:trailGauntlet:row`). */
export const ROW_WORD: Readonly<Record<Kind, string>> = {
  swat: 'SWAT',
  catch: 'CATCH',
  jump: 'JUMP',
  duck: 'DUCK',
  stop: 'STOP',
  mash: 'MASH',
  pick: 'PICK',
  dodge: 'DODGE',
};

export type PanelKind = 'done' | 'now' | 'next';

/** The row's panels, centered as in the mock-up (6 games from x 88), at y 174. */
export function rowPanels(n: number, index: number): { x: number; kind: PanelKind }[] {
  return Array.from({ length: n }, (_, k) => ({
    x: 160 - 12 * n + 24 * k,
    kind: k < index ? 'done' : k === index ? 'now' : 'next',
  }));
}
export const ROW_Y = 174;

// ── Where things are ────────────────────────────────────────────────────────

/** The hiker on the trail (the mock-up's x; standing, their feet at y 159). */
export const STAND = { x: 140, y: 129 } as const;
/** Where the hiker watches from in SWAT, STOP and PICK. */
export const WATCH_X = 40;
/** How high a jump goes. */
export const JUMP_LIFT = 24;

/** SWAT: the fly's four spots (up, right, down, left), round the middle of the forest. */
export const SWAT_SPOTS: readonly (readonly [number, number])[] = [
  [160, 72],
  [226, 100],
  [160, 128],
  [94, 100],
];
/** STOP: the compass's middle and its needle. */
export const COMPASS = { x: 160, y: 108, needle: 24, tail: 12 } as const;
/** PICK: the bushes' middles, the berries' middle height, and the keys' line under them. */
export const BUSH_XS = [110, 160, 210] as const;
export const BERRY_Y = 120;
/** MASH: the rope's x, and the hiker's height at the top of the climb. */
export const ROPE_X = 160;
export const CLIMB_TOP_Y = 72;
/** DODGE: the three lanes (where the hiker's feet are), the hiker's x, and the bee's height over a lane's feet. */
export const DODGE_LANES = [134, 149, 164] as const;
export const DODGE_X = 90;
export const BEE_ABOVE_FEET = 16;
/** DODGE: a tap above this goes up a lane, below it down (the middle lane's bee). */
export const DODGE_TAP_Y = DODGE_LANES[1] - BEE_ABOVE_FEET;

/** Where a thing coming along the trail (the log, the branch, the bee) is: off the right edge at the start, at `atX` when it arrives. */
export const comingX = (m: Micro, t: number, atX: number): number =>
  atX + ((m.arrive - t) * (340 - atX)) / m.arrive;

/**
 * The time to draw a game at: `t` while it plays; in its result, from where
 * it stopped (so the log rolls on past); nothing while the word shows.
 */
export function shownTime(m: Micro, stage: Stage, t: number): number {
  if (stage === 'play') return t;
  if (stage === 'result') {
    const end =
      m.kind === 'jump' || m.kind === 'duck' || m.kind === 'dodge'
        ? Math.min(m.sec, m.arrive + 0.15)
        : m.sec;
    return end + t;
  }
  return 0;
}

// ── Rows ────────────────────────────────────────────────────────────────────

/** The chunky hiker ducking: 8 rows shorter (two of the body, six of the legs), feet where they were. */
export const DUCKING: PixelArt = {
  ox: CHUNKY_HIKER.armDown.ox,
  oy: CHUNKY_HIKER.armDown.oy - 8,
  rows: [
    ...CHUNKY_HIKER.armDown.rows.slice(0, 17),
    ...CHUNKY_HIKER.armDown.rows.slice(19, 25),
    ...CHUNKY_HIKER.armDown.rows.slice(31),
  ],
};

/** CATCH: the hiker's hat, upside down, held up to catch with (in their color). */
export const BOWL: readonly string[] = [
  'o..........o',
  'occcccccccco',
  '.occcccccco.',
  '..oooooooo..',
];

/** SWAT: the fly, wings up and down (drawn 2×). */
export const FLY: readonly (readonly string[])[] = [
  ['.ww...ww.', 'wvvw.wvvw', '.wvwbwvw.', '..bbbbb..', '.bbebbeb.', '..bbbbb..', '...b.b...'],
  ['.........', '.........', 'wwwwbwwww', 'wvvbbbvvw', '.wbebbebw', '..bbbbb..', '...b.b...'],
];
export const FLY_COLORS: PixelColors = { w: G[2], v: G[9], b: G[0], e: G[7] };
export const FLY_W = 9;
export const FLY_H = 7;

/** CATCH: the acorn, 9 × 11. */
export const ACORN: readonly string[] = [
  '....o....',
  '..ooooo..',
  '.occdcco.',
  'occdcdcco',
  'ooooooooo',
  '.onnnnno.',
  '.onhnnno.',
  '.onnnnno.',
  '..onnno..',
  '...ono...',
  '....o....',
];
export const ACORN_COLORS: PixelColors = { o: G[1], c: G[2], d: G[3], n: G[5], h: G[8] };

/** PICK: a berry, and the odd one out (darker, heart-shaped), 9 × 8. */
export const BERRY: readonly string[] = [
  '..ooooo..',
  '.onnnnno.',
  'onhnnnnno',
  'onhnnnnno',
  'onnnnnnno',
  'onnnnnnno',
  '.onnnnno.',
  '..ooooo..',
];
export const ODD_BERRY: readonly string[] = [
  '.ooo.ooo.',
  'odddodddo',
  'odhdddddo',
  'odddddddo',
  '.odddddo.',
  '..odddo..',
  '...odo...',
  '....o....',
];
export const BERRY_COLORS: PixelColors = { o: G[1], n: G[5], h: G[8], d: G[2] };

/** DODGE: the bee, flying left, wings up and down, 13 × 8. */
export const BEE: readonly (readonly string[])[] = [
  [
    '.....ww.ww...',
    '....wvvwvvw..',
    '.....wvvvw...',
    '..ooooooooo..',
    '.ossbbssbbso.',
    'osesbbssbbsso',
    '.ossbbssbbso.',
    '..ooooooooo..',
  ],
  [
    '.............',
    '.............',
    '....wwwwwww..',
    '..owvvvwvvwo.',
    '.ossbbssbbso.',
    'osesbbssbbsso',
    '.ossbbssbbso.',
    '..ooooooooo..',
  ],
];
export const BEE_COLORS: PixelColors = { w: G[2], v: G[9], o: G[1], s: G[7], b: G[1], e: G[0] };
export const BEE_W = 13;
export const BEE_H = 8;
