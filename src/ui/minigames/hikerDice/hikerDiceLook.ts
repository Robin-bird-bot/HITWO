/**
 * Hiker Dice's new look (50-gallery-mode-fixes-and-new-looks.md, section 10;
 * mock-ups in docs/mockups/dec6/hiker-dice/): where things sit in the
 * 320 × 240 scene, the mock-ups' pixel icons and colors (`hd.py` in
 * `tools/art/dec6/`), and the words (50-game-text.md, "Hiker Dice (the new
 * look)"). The game's rules are unchanged (`minigames/hikerDice/logic.ts`).
 */
import { asset } from '../../../config/assets';
import { BALANCE } from '../../../config/balance';
import { RESOURCE_BY_ID } from '../../../content/resources';
import type { ResourceId } from '../../../engine/types';
import { g } from '../../../minigames/greens';
import {
  FACES,
  potIcons,
  type Face,
  type FaceState,
  type HikerDiceState,
  type PrizeFace,
} from '../../../minigames/hikerDice/logic';
import {
  MISTAKE_RED,
  MISTAKE_RED_DARK,
  MISTAKE_RED_LIGHT,
  WIPE_OUT_PURPLE as PUR,
} from '../../../minigames/palette';
import type { Prize } from '../../../minigames/prizes/prizes';
import type { Tier } from '../../../minigames/types';
import type { PixelColors } from '../shell/pixelSprites';

const HD = BALANCE.minigames.hikerDice;

/** The PNG layers, from `tools/art/dec6/layers_dice_cards.py`. */
export const ART = {
  bg: asset('minigames/hiker-dice/bg.png'),
  tray: asset('minigames/hiker-dice/tray.png'),
  die: {
    prize: asset('minigames/hiker-dice/die-prize.png'),
    red: asset('minigames/hiker-dice/die-red.png'),
    purple: asset('minigames/hiker-dice/die-purple.png'),
  },
  shadow: asset('minigames/hiker-dice/die-shadow.png'),
} as const;

/** Where the script crops each sprite: the same boxes, in scene units. */
export const TRAY_BOX = { x: 62, y: 142, w: 196, h: 36 } as const;
export const DIE_BOX = { x: 144, y: 104, w: 39, h: 39 } as const;
export const SHADOW_BOX = { x: 140, y: 139, w: 47, h: 11 } as const;

/** The row of faces (hd.py's `face_row`). */
export const ROW = { x0: 13, w: 46, h: 32, gap: 3, y: 24 } as const;
/** The die's front, 30 across (hd.py's `die`). */
export const DIE = { x: 144, y: 112, s: 30 } as const;
/** The hiker who threw it, at the mock-ups' (x, y). */
export const HIKER_AT = { x: 96, y: 110 } as const;
/** The ROLL panel (hd.py's `info_panel`). */
export const PANEL = { x: 212, y: 98, w: 62 } as const;
/** The pot tray (hd.py's `tray`). */
export const TRAY = { x: 62, y: 150, w: 196 } as const;

export type IconName = PrizeFace | 'x2' | 'bust' | 'wipe';

/** The mock-ups' pixel icons (hd.py's `ICON`): a outline, b fill, c shine. */
export const ICON: Readonly<Record<Exclude<IconName, 'x2'>, readonly string[]>> = {
  item: [
    '....aaaa....',
    '...a....a...',
    '.aaaaaaaaaa.',
    'abbbbbbbbbba',
    'abbbbbbbbbba',
    'abaaaaaaaaba',
    'abaccccccaba',
    'abaccaaccaba',
    'abaaaaaaaaba',
    'abbbbbbbbbba',
    'abbbbbbbbbba',
    '.aaaaaaaaaa.',
  ],
  energy: [
    '.......aaaa.',
    '......abbba.',
    '.....abbba..',
    '....abbba...',
    '...abbba....',
    '..abbbaaaaa.',
    '.abbbbbbbba.',
    '.aaaaabbba..',
    '.....abba...',
    '....abba....',
    '...abba.....',
    '..aba.......',
    '..aa........',
    '.a..........',
  ],
  appetite: [
    '.......aaaaa..',
    '.....aabbbbba.',
    '....abbbbbbbba',
    '...abcbbbbbbba',
    '...abccbbbbbba',
    '...abbbbbbbbba',
    '...abbbbbbbba.',
    '....abbbbbbaa.',
    '....aabbbaa...',
    '...acaaaa.....',
    '..aca.........',
    'aaca..........',
    'acca..........',
    '.aa...........',
  ],
  morale: [
    '..aaa...aaa..',
    '.abbba.abbba.',
    'abccbbabbbbba',
    'abcbbbbbbbbba',
    'abbbbbbbbbbba',
    '.abbbbbbbbba.',
    '..abbbbbbba..',
    '...abbbbba...',
    '....abbba....',
    '.....aba.....',
    '......a......',
  ],
  resource: [
    '....aa....',
    '....aa....',
    '...abba...',
    '..abccba..',
    '.abcbbcba.',
    '.acbccbca.',
    'abcbbbbcba',
    'acbccccbca',
    'abcbbbbcba',
    '.acbccbca.',
    '.abcbbcba.',
    '..abccba..',
    '...abba...',
    '....aa....',
  ],
  bust: [
    '...aaaaaa...',
    '.aabbbbbbaa.',
    'abbbbbbbbbba',
    'abbbbbbbbbba',
    'abaaabbaaaba',
    'abaaabbaaaba',
    'abbbbaabbbba',
    '.abbbaabbba.',
    '..abbbbbba..',
    '..ababbaba..',
    '..aaaaaaaa..',
  ],
  wipe: [
    'aaaaaaaaaaaaa',
    '.abbbbbbbbba.',
    '..aaaaaaaaa..',
    '...abbbbbba..',
    '....aaaaaa...',
    '....abbbba...',
    '.....aaaa....',
    '.....abba....',
    '......aa.....',
    '.....aa......',
    '....aa.......',
  ],
};

/** ×2's little cross (hd.py's `TIMES`), beside a big digit. */
export const TIMES: readonly string[] = ['a...a', '.a.a.', '..a..', '.a.a.', 'a...a'];

/** A face's picture: its prize, or the skull and the twister once it's red or purple. */
export const faceIcon = (face: Face, state: FaceState): IconName =>
  state === 'red' ? 'bust' : state === 'purple' ? 'wipe' : face === 'double' ? 'x2' : face;

export type BoxLook = 'prize' | 'lit' | 'red' | 'purple';

/** hd.py's `FACE_COL`: a box's fill and border, its icon's colors and its label's. */
export const BOX_LOOK: Readonly<
  Record<BoxLook, { box: PixelColors; icon: PixelColors; label: string }>
> = {
  prize: { box: { f: g(9), o: g(2) }, icon: { a: g(1), b: g(6), c: g(8) }, label: g(2) },
  lit: { box: { f: g(2), o: g(0) }, icon: { a: g(9), b: g(7), c: g(9) }, label: g(9) },
  red: {
    box: { f: MISTAKE_RED, o: MISTAKE_RED_DARK },
    icon: { a: MISTAKE_RED_DARK, b: MISTAKE_RED_LIGHT, c: MISTAKE_RED_LIGHT },
    label: MISTAKE_RED_LIGHT,
  },
  purple: {
    box: { f: PUR.mid, o: PUR.dark },
    icon: { a: PUR.dark, b: PUR.light, c: PUR.light },
    label: PUR.light,
  },
};

/** How a face's box looks: red and purple keep their colors; a prize face goes dark when it's lit. */
export const boxLook = (state: FaceState, lit: boolean): BoxLook =>
  state === 'prize' ? (lit ? 'lit' : 'prize') : state;

/** A face's label (50-game-text.md): ITEM, DOUBLE NEXT, +2 ENERGY, 2 RESOURCES, BUST, WIPE OUT. */
export function faceLabel(face: Face, state: FaceState, tier: Tier): string {
  if (state === 'red') return 'BUST';
  if (state === 'purple') return 'WIPE OUT';
  const n = HD.amounts[tier];
  switch (face) {
    case 'item':
      return 'ITEM';
    case 'double':
      return 'DOUBLE NEXT';
    case 'resource':
      return `${n} RESOURCE${n === 1 ? '' : 'S'}`;
    default:
      return `+${n} ${face.toUpperCase()}`;
  }
}

/** How many faces can lose: red and purple (RISK n/6 on the meter). */
export const riskCount = (s: Pick<HikerDiceState, 'faces'>): number =>
  s.faces.filter((f) => f !== 'prize').length;

/** RISK {n}/6. */
export const riskWord = (s: Pick<HikerDiceState, 'faces'>): string =>
  `RISK ${riskCount(s)}/${FACES.length}`;

/** The roll the panel names: the one tumbling, or the last to land (1 before the first). */
export const rollNumber = (s: Pick<HikerDiceState, 'rolls' | 'phase'>): number =>
  Math.max(1, s.rolls + (s.phase === 'rolling' ? 1 : 0));

/** Rolls since the last face turned red: the panel's lit pips. */
export const rollsTowardRed = (s: Pick<HikerDiceState, 'rolls' | 'rollsPerRed'>): number =>
  s.rolls % s.rollsPerRed;

/** NEXT RED IN {n}: rolls until another face turns red. */
export const nextRedIn = (s: Pick<HikerDiceState, 'rolls' | 'rollsPerRed'>): number =>
  s.rollsPerRed - rollsTowardRed(s);

/** The panel's pips, centered: one per roll before a red, smaller when there are many. */
export function panelPips(of: number): { xs: number[]; size: number } {
  const room = PANEL.w - 8;
  let size = 10;
  let gap = 4;
  if (of * (size + gap) - gap > room) {
    gap = 2;
    size = Math.min(8, Math.floor((room - gap * (of - 1)) / Math.max(1, of)));
  }
  const total = of * (size + gap) - gap;
  const x0 = PANEL.x + Math.floor((PANEL.w - total) / 2);
  return { xs: Array.from({ length: of }, (_, k) => x0 + k * (size + gap)), size };
}

/** The tray's slots (hd.py's `tray`): 38 wide and 44 apart, narrower when more won't fit; then the NEXT badge. */
export function traySlots(n: number, badge: boolean): { xs: number[]; w: number; badgeX: number } {
  const room = TRAY.w - 18 - (badge ? 42 : 0);
  const pitch = Math.min(44, Math.floor(room / Math.max(1, n)));
  const x0 = TRAY.x + 12;
  return {
    xs: Array.from({ length: n }, (_, k) => x0 + k * pitch),
    w: pitch - 6,
    badgeX: x0 + n * pitch + 2,
  };
}

const resourceName = (id: string) =>
  (RESOURCE_BY_ID.get(id as ResourceId)?.name ?? id).toUpperCase();

/** What just landed, in words: "+2 ENERGY", "+1 WOOD", "+2 ITEMS". */
export function landedWords(prizes: readonly Prize[]): string {
  const items = prizes.filter((p) => p.kind === 'item').length;
  if (items) return `+${items} ITEM${items === 1 ? '' : 'S'}`;
  const p = prizes[0];
  if (p?.kind === 'stat') return `+${p.n} ${p.stat.toUpperCase()}`;
  if (p?.kind === 'resources' && p.ids[0]) return `+${p.ids.length} ${resourceName(p.ids[0])}`;
  return '';
}

export type LineTone = 'prize' | 'bust' | 'wipe' | 'plain';

/**
 * The words over the die, and in the tray: "+2 ENERGY!"; "BUST!" with "FINN
 * LOSES THEIR WINNINGS." in the tray; "WIPE OUT!" with "EVERYONE LOSES THEIR
 * WINNINGS"; "FINN KEEPS THEIR WINNINGS."; ×2 or ×4 for the double.
 */
export function dieWords(
  s: HikerDiceState,
  name: string,
): { line: string; tone: LineTone; tray: string } {
  if (s.phase === 'wipe' || s.wiped) {
    return { line: 'WIPE OUT!', tone: 'wipe', tray: 'EVERYONE LOSES THEIR WINNINGS' };
  }
  if (s.over) return { line: '', tone: 'plain', tray: '' };
  switch (s.phase) {
    case 'bust':
      return { line: 'BUST!', tone: 'bust', tray: `${name} LOSES THEIR WINNINGS.` };
    case 'kept':
      return { line: `${name} KEEPS THEIR WINNINGS.`, tone: 'plain', tray: '' };
    case 'landed':
      return {
        line: s.last ? `${landedWords(s.last)}!` : `×${s.multiplier}`,
        tone: 'prize',
        tray: '',
      };
    default:
      return { line: '', tone: 'plain', tray: '' };
  }
}

/** Every prize face anyone has won so far (banked or in the pot), in the faces' order. */
export function wonFaces(s: Pick<HikerDiceState, 'wins' | 'pot'>): PrizeFace[] {
  const won = new Set<PrizeFace>();
  for (const w of [...Object.values(s.wins), s.pot]) for (const p of potIcons(w)) won.add(p.face);
  return FACES.filter((f): f is PrizeFace => f !== 'double' && won.has(f));
}

/** Where each lost prize flies on a wipe out (the mock-up's four, and Appetite's). */
export const FLY_TO: Readonly<Record<PrizeFace, { x: number; y: number }>> = {
  item: { x: 50, y: 124 },
  energy: { x: 82, y: 100 },
  appetite: { x: 34, y: 158 },
  resource: { x: 290, y: 156 },
  morale: { x: 292, y: 104 },
};

/** The die's face picture: the middle of its front. */
export const DIE_FACE = { x: DIE.x + Math.floor(DIE.s / 2), y: DIE.y + Math.floor(DIE.s / 2) };

/** How long the wipe out's shockwave takes to spread, and the prizes to fly (seconds). */
export const WIPE_SPREAD_SEC = 0.5;

const easeOut = (k: number) => 1 - (1 - k) ** 2;

/** How far the wipe out has spread: 0 to 1 (all the way at once with Reduced Motion). */
export const wipeSpread = (s: Pick<HikerDiceState, 'phaseTime'>, reduced: boolean): number =>
  reduced ? 1 : easeOut(Math.min(1, s.phaseTime / WIPE_SPREAD_SEC));
