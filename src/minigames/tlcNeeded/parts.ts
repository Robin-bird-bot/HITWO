/**
 * TLC Needed's TrailMate (docs/design/98-new-games.md, section 6.2 and 6.3):
 * what a part looks like, and how the seed makes a TrailMate. What's right for
 * each is the manual's (`manual.ts`). Pure.
 */
import { BALANCE } from '../../config/balance';
import { int, pick, shuffle } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import type { Tier } from '../types';

const TN = BALANCE.minigames.tlcNeeded;

/** The parts in the bays, in the manual's order. The crank is outside them. */
export const PART_IDS = ['wires', 'keys', 'power', 'north', 'dial', 'light'] as const;
export type PartId = (typeof PART_IDS)[number];

/** Three across and two down. */
export const BAYS = { w: 3, h: 2, n: 6 } as const;

export const WIRE_COLORS = ['red', 'dark', 'pale', 'striped'] as const;
export type Wire = (typeof WIRE_COLORS)[number];

/** The keypad's six columns of signs, as the manual prints them (98-game-text.md, 6.2). */
export const COLUMNS = [
  ['tent', 'pine', 'moon', 'acorn', 'wave', 'flag', 'owl'],
  ['arrow', 'tent', 'sun', 'bear', 'lantern', 'fish', 'pine'],
  ['paw', 'fire', 'moon', 'feather', 'bridge', 'arrow', 'deer'],
  ['peak', 'leaf', 'sun', 'axe', 'canoe', 'paw', 'owl'],
  ['cairn', 'fish', 'star', 'fire', 'snowflake', 'leaf', 'boot'],
  ['mushroom', 'berry', 'bear', 'star', 'wave', 'boot', 'deer'],
] as const;
export type Sign = (typeof COLUMNS)[number][number];
export const SIGNS: readonly Sign[] = [...new Set<Sign>(COLUMNS.flat())];

/** The compass's little sign: where each starts (degrees). */
export const HEADINGS = {
  N: 0,
  NE: 45,
  E: 90,
  SE: 135,
  S: 180,
  SW: 225,
  W: 270,
  NW: 315,
} as const;
export type Heading = keyof typeof HEADINGS;
export const HEADING_IDS = Object.keys(HEADINGS) as Heading[];

/** The dial: 3.00 to 3.95, 0.05 a step. In hundredths, so it's always whole. */
export const DIAL = { from: 300, step: 5, steps: 20 } as const;
/** The twelve squiggles' numbers, in the manual's order (hundredths). */
export const SQUIGGLES = [305, 315, 320, 330, 335, 345, 350, 360, 365, 375, 385, 390] as const;

/** The light's words: each one's number is its place in the list, from 1. */
export const WORDS = [
  'CAMP',
  'TENT',
  'FIRE',
  'FERN',
  'PINE',
  'BEAR',
  'MOSS',
  'CREEK',
  'RIDGE',
  'TRAIL',
  'SMORE',
  'LODGE',
  'CANOE',
  'CABIN',
  'BERRY',
  'STONE',
] as const;

interface PartBase {
  fixed: boolean;
}
export interface Wires extends PartBase {
  id: 'wires';
  wires: Wire[];
  /** The ones cut so far. */
  cut: number[];
}
export interface Keys extends PartBase {
  id: 'keys';
  signs: Sign[];
  /** The keys pressed so far, in order. */
  pressed: number[];
}
export interface Power extends PartBase {
  id: 'power';
  cells: { letter: string; up: boolean }[];
}
export interface North extends PartBase {
  id: 'north';
  sign: Heading;
  /** Where the bezel is (degrees). */
  at: number;
}
export interface Dial extends PartBase {
  id: 'dial';
  /** Which squiggle is on the screen. */
  squiggle: number;
  /** Where the dial is (steps from 3.00). */
  at: number;
}
export interface Light extends PartBase {
  id: 'light';
  /** Which word it blinks (its place in the list, from 0). */
  word: number;
  /** The number to send. */
  at: number;
}
export type Part = Wires | Keys | Power | North | Dial | Light;
export type PartOf<K extends PartId> = Extract<Part, { id: K }>;

/** What the manual's rules look at: every part, wherever it is, and the serial number. */
export interface TrailMate {
  serial: string;
  /** Six bays, left to right and then down. One with no part has a blank cover. */
  bays: (Part | null)[];
}

export const partOf = <K extends PartId>(
  tm: Pick<TrailMate, 'bays'>,
  id: K,
): PartOf<K> | undefined => tm.bays.find((p): p is PartOf<K> => p?.id === id);

/** The parts a tier can have. */
export const partsFor = (tier: Tier): readonly PartId[] => TN.tiers[tier].from;

const DIGITS = '0123456789';
/** No I or O: they look like 1 and 0 on the plate. */
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

/** `4K-7T2`: a digit and a letter, a dash, then a digit, a letter and a digit. */
export function makeSerial(rng: RngState): string {
  const d = () => DIGITS[int(rng, 0, 9)]!;
  const l = () => LETTERS[int(rng, 0, LETTERS.length - 1)]!;
  return `${d()}${l()}-${d()}${l()}${d()}`;
}
export const firstDigit = (serial: string): number => Number(serial[0]);
export const lastDigit = (serial: string): number => Number(serial[serial.length - 1]);

const make: { [K in PartId]: (rng: RngState, tier: Tier, serial: string) => PartOf<K> } = {
  wires: (rng, tier) => ({
    id: 'wires',
    fixed: false,
    wires: Array.from({ length: int(rng, ...TN.tiers[tier].wires) }, () => pick(rng, WIRE_COLORS)),
    cut: [],
  }),
  keys: (rng) => ({
    id: 'keys',
    fixed: false,
    signs: shuffle<Sign>(rng, pick(rng, COLUMNS)).slice(0, 4),
    pressed: [],
  }),
  power: (rng, tier, serial) => {
    const n = int(rng, ...TN.tiers[tier].cells);
    // Letters that matter come up more often than one in five would: vowels, and the serial's own.
    const special = [...'AEIOU', ...serial.replace(/[^A-Z]/g, '')];
    const letters: string[] = [];
    while (letters.length < n) {
      const l = int(rng, 0, 1) ? pick(rng, special) : pick(rng, [...LETTERS]);
      if (!letters.includes(l)) letters.push(l);
    }
    return {
      id: 'power',
      fixed: false,
      cells: letters.map((letter) => ({ letter, up: int(rng, 0, 1) === 1 })),
    };
  },
  north: (rng) => ({ id: 'north', fixed: false, sign: pick(rng, HEADING_IDS), at: 0 }),
  dial: (rng) => ({
    id: 'dial',
    fixed: false,
    squiggle: int(rng, 0, SQUIGGLES.length - 1),
    at: 0,
  }),
  light: (rng) => ({ id: 'light', fixed: false, word: int(rng, 0, WORDS.length - 1), at: 1 }),
};

/**
 * A TrailMate for this tier. With two fixers (`sides`), the parts are dealt to
 * the left and the right bays by turns, so both have some to fix.
 */
export function makeTrailMate(
  rng: RngState,
  tier: Tier,
  count: number,
  sides: readonly (readonly number[])[] = [[0, 1, 2, 3, 4, 5]],
): TrailMate {
  const serial = makeSerial(rng);
  const from = partsFor(tier);
  const ids = shuffle(rng, from).slice(0, Math.max(1, Math.min(count, from.length)));
  const free = shuffle(rng, sides).map((side) => shuffle(rng, side));
  const bays: (Part | null)[] = Array.from({ length: BAYS.n }, () => null);
  ids.forEach((id, i) => {
    bays[free[i % free.length]!.pop()!] = make[id](rng, tier, serial);
  });
  return { serial, bays };
}
