/**
 * Water Filter (98-new-games.md, section 4): everyone's water got mixed up at
 * the creek. Pour until each hiker's canteen holds only their own.
 *
 * - **The table:** a canteen for each color (the hikers' in line order, then
 *   creek canteens to make up the tier's number), the spares, and from Tier
 *   III the filter cup. A water has to end in its own canteen.
 * - **A pour** moves the top layer, and any of the same water right under it,
 *   as many as fit: onto the same water, or into an empty canteen.
 * - **Muddy layers** hide whose they are. They pour one at a time, into the
 *   filter cup, where they come clean, or an empty spare.
 * - **Everyone passes** as soon as every hiker's canteen is done. Out of time,
 *   the ones that are done pass and the rest fail. Creek canteens don't count.
 * - **UNDO** and **RESTART** are free.
 * - **Tables** come from the bank (puzzles.ts, made by
 *   tools/water-filter/gen.mjs) with their quickest answers; run.ts keeps the
 *   clock and plays the answer after a fail.
 * - **Online** it's the same table on every screen, and a canteen someone's
 *   lifted is theirs until they pour or put it down.
 *
 * Pure and seeded.
 */
import { BALANCE } from '../../config/balance';
import {
  bankResult,
  canPlay,
  dealBoard,
  newBankRun,
  tickBank,
  type BankRules,
  type BankRun,
} from '../bank/run';
import { heldByOther, withHand, type Hands, type InHand } from '../hands';
import type { SharedRules } from '../shared';
import type { Tier } from '../types';
import { PUZZLES, type WaterPuzzle } from './puzzles';

const WF = BALANCE.minigames.waterFilter;

/** A canteen's water, from the bottom up: a letter a layer (`a` is the first color's), a capital for a muddy one. */
export type Water = string;

export interface Can {
  kind: 'hiker' | 'creek' | 'spare' | 'filter';
  /** How many layers it holds. */
  holds: number;
  water: Water;
}

export interface Pour {
  from: number;
  to: number;
  /** The layers poured, as they were. */
  water: Water;
}

export interface Lifted extends InHand {
  at: number;
}

export interface WaterFilterState extends BankRun {
  colors: number;
  /** The colors' canteens, the spares, the filter, then Prepare's extra spare. */
  cans: readonly Can[];
  extraSpares: number;
  /** How long the table has been up (s): everything below is in it. */
  age: number;
  /** Every pour so far, for UNDO. */
  did: readonly Pour[];
  /** The ones still pouring. (The layers have moved already.) */
  pours: readonly (Pour & { at: number })[];
  /** What each player has lifted (one device: seat 0). */
  hands: Hands<Lifted>;
  /** The last pour that couldn't be: which canteen clinked, and when. */
  clink: { can: number; at: number } | null;
  /** When each color's canteen was done (null: it isn't). */
  fullAt: readonly (number | null)[];
  /** When anyone last clicked a canteen, for the bot's pace. */
  tapAt: number;
}

export const muddy = (layer: string): boolean => layer !== '' && layer < 'a';
/** Which color a layer is (0 is the first), muddy or not. */
export const colorOf = (layer: string): number => layer.toLowerCase().charCodeAt(0) - 97;
const waterOf = (color: number): string => String.fromCharCode(97 + color);

/** How many colors there are: one for each hiker, and at least the tier's. */
export const colorsFor = (tier: Tier, hikers: number, asked = 0): number =>
  Math.min(WF.mostColors, Math.max(WF.tiers[tier].colors, hikers, asked));

export const waterSec = (tier: Tier, colors: number): number =>
  WF.tiers[tier].sec + WF.colorSec * (colors - WF.tiers[tier].colors);

export const bankFor = (tier: Tier, colors: number): readonly WaterPuzzle[] =>
  PUZZLES[tier][colors] ?? [];
export const puzzleOf = (s: Pick<WaterFilterState, 'tier' | 'colors' | 'board'>): WaterPuzzle =>
  bankFor(s.tier, s.colors)[s.board]!;
export const answerOf = (p: WaterPuzzle): [number, number][] =>
  p.answer.split(' ').map((step) => [Number(step[0]), Number(step[1])]);

function table(s: WaterFilterState): Can[] {
  const T = WF.tiers[s.tier];
  const spare: Can = { kind: 'spare', holds: T.spareHolds, water: '' };
  return [
    ...puzzleOf(s).cans.map((water, i): Can => ({
      kind: i < s.turns.order.length ? 'hiker' : 'creek',
      holds: T.layers,
      water,
    })),
    ...Array.from({ length: T.spares }, () => spare),
    ...(T.filter ? [{ kind: 'filter', holds: 1, water: '' } as const] : []),
    ...Array.from({ length: s.extraSpares }, () => spare),
  ];
}

/** Left to right on the table: the filter's always last. The number keys go by it. */
export const onTable = (s: Pick<WaterFilterState, 'cans'>): number[] => {
  const all = s.cans.map((_, i) => i);
  return [
    ...all.filter((i) => s.cans[i]!.kind !== 'filter'),
    ...all.filter((i) => s.cans[i]!.kind === 'filter'),
  ];
};

/** A color's canteen is full of its own water, and none of it muddy. */
export const isDone = (can: Can | undefined, color: number): boolean =>
  !!can && can.water.length === can.holds && [...can.water].every((x) => x === waterOf(color));

/** How many layers a pour would move: 0 if it can't be. */
export function pourSize(cans: readonly Can[], from: number, to: number): number {
  const [a, b] = [cans[from], cans[to]];
  if (!a?.water || !b || from === to) return 0;
  const room = b.holds - b.water.length;
  const top = a.water.at(-1)!;
  if (muddy(top)) return !b.water && (b.kind === 'filter' || b.kind === 'spare') ? 1 : 0;
  if (b.water && b.water.at(-1) !== top) return 0;
  let run = 1;
  while (a.water.at(-1 - run) === top) run++;
  return Math.min(run, room);
}

function pour(s: WaterFilterState, from: number, to: number): WaterFilterState {
  const n = pourSize(s.cans, from, to);
  if (!n) return s;
  const a = s.cans[from]!.water;
  const water = a.slice(a.length - n);
  const did: Pour = { from, to, water };
  return {
    ...s,
    cans: s.cans.map((can, i) =>
      i === from
        ? { ...can, water: a.slice(0, a.length - n) }
        : i === to
          ? { ...can, water: can.water + (can.kind === 'filter' ? water.toLowerCase() : water) }
          : can,
    ),
    did: [...s.did, did],
    // One that's touched again is done pouring.
    pours: [...settled(s, from, to), { ...did, at: s.age }],
  };
}

const settled = (s: WaterFilterState, ...cans: number[]) =>
  s.pours.filter((p) => !cans.includes(p.from) && !cans.includes(p.to));

/** A player clicks a canteen: lifts it, pours what they've lifted into it, or puts it down. */
export function clickCan(s0: WaterFilterState, can: number, seat = 0): WaterFilterState {
  if (!canPlay(s0) || !s0.cans[can] || heldByOther(s0.hands, can, seat)) return s0;
  const s = { ...s0, tapAt: s0.age };
  const from = s.hands[seat]?.id;
  if (from === undefined)
    return s.cans[can]!.water
      ? {
          ...s,
          pours: settled(s, can),
          hands: withHand(s.hands, seat, { id: can, at: s.age }),
        }
      : { ...s, clink: { can, at: s.age } };
  const down = { ...s, hands: withHand(s.hands, seat, null) };
  if (from === can) return down;
  return pourSize(s.cans, from, can)
    ? pour(down, from, can)
    : { ...down, clink: { can, at: s.age } };
}

export const putDown = (s: WaterFilterState, seat = 0): WaterFilterState =>
  s.hands[seat] ? { ...s, hands: withHand(s.hands, seat, null) } : s;

export const canUndo = (s: WaterFilterState): boolean => canPlay(s) && s.did.length > 0;
/** Takes back the last pour, just as it was: mud's mud again. */
export function undo(s: WaterFilterState): WaterFilterState {
  const last = s.did.at(-1);
  if (!last || !canPlay(s)) return s;
  const n = last.water.length;
  return {
    ...s,
    cans: s.cans.map((can, i) =>
      i === last.from
        ? { ...can, water: can.water + last.water }
        : i === last.to
          ? { ...can, water: can.water.slice(0, can.water.length - n) }
          : can,
    ),
    did: s.did.slice(0, -1),
    pours: settled(s, last.from, last.to),
  };
}

const fresh = (s: WaterFilterState): WaterFilterState => ({
  ...s,
  cans: table(s),
  did: [],
  pours: [],
  hands: {},
  clink: null,
  fullAt: Array.from({ length: s.colors }, () => null),
});
export const restart = (s: WaterFilterState): WaterFilterState => (canUndo(s) ? fresh(s) : s);

/** The hikers whose canteens are done. */
export const doneIds = (s: WaterFilterState): string[] =>
  s.turns.order.filter((_, i) => isDone(s.cans[i], i));

const RULES: BankRules<WaterFilterState> = {
  boards: (s) => bankFor(s.tier, s.colors).length,
  deal: (s) => fresh({ ...s, age: 0, tapAt: 0 }),
  play(s0, dt) {
    const age = s0.age + dt;
    const sec = s0.answer ? WF.answerPourSec : WF.pourSec;
    const pours = s0.pours.filter((p) => age - p.at < sec);
    const fullAt = s0.fullAt.map((at, i) =>
      isDone(s0.cans[i], i) && !pours.some((p) => p.to === i) ? (at ?? age) : null,
    );
    const same = pours.length === s0.pours.length && fullAt.every((at, i) => at === s0.fullAt[i]);
    return same ? { ...s0, age } : { ...s0, age, pours, fullAt };
  },
  solved: (s) => !s.pours.length && doneIds(s).length === s.turns.order.length,
  passers: doneIds,
  busy: (s) => s.pours.length > 0,
  steps: (s) => puzzleOf(s).moves,
  step: (s, k) => pour(s, ...answerOf(puzzleOf(s))[k]!),
};

export interface WaterFilterOptions {
  tier: Tier;
  /** The testing tab's COLORS: more creek canteens. */
  colors?: number;
  /** Prepare: MORE TIME's seconds, and A SPARE CANTEEN. */
  extraSec?: number;
  extraSpares?: number;
}

export function newWaterFilter(
  o: WaterFilterOptions,
  order: readonly string[],
  seed: number,
): WaterFilterState {
  const colors = colorsFor(o.tier, order.length, o.colors);
  const start: WaterFilterState = {
    ...newBankRun({
      tier: o.tier,
      order,
      seed,
      sec: waterSec(o.tier, colors) + (o.extraSec ?? 0),
      together: true,
    }),
    colors,
    cans: [],
    extraSpares: o.extraSpares ?? 0,
    age: 0,
    did: [],
    pours: [],
    hands: {},
    clink: null,
    fullAt: [],
    tapAt: 0,
  };
  return order.length ? dealBoard(start, RULES) : start;
}

export const tick = (s: WaterFilterState, dt: number): WaterFilterState => tickBank(s, dt, RULES);

export const result = bankResult;

// ── Online ──────────────────────────────────────────────────────────────────

export type WaterAct = { k: 'can'; can: number } | { k: 'down' } | { k: 'undo' } | { k: 'restart' };

export const WATER_FILTER_RULES: SharedRules<WaterFilterState, WaterAct> = {
  sec: 1 / 60,
  step(s0, dt) {
    const s = tick(s0, dt);
    // One that's been held up a while goes back down, so nobody keeps it.
    const idle = Object.entries(s.hands).filter(([, h]) => s.age - h.at > WF.holdSec);
    if (!idle.length) return s;
    return { ...s, hands: idle.reduce((h, [seat]) => withHand(h, Number(seat), null), s.hands) };
  },
  act: (s, a, seat) =>
    a.k === 'can'
      ? clickCan(s, a.can, seat)
      : a.k === 'down'
        ? putDown(s, seat)
        : a.k === 'undo'
          ? undo(s)
          : restart(s),
  over: (s) => s.over,
};
