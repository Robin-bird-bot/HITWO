/**
 * Berry Patch with everyone in one patch (88-minigames-online.md, section
 * 3): a hiker out for each player, and the form of the game that can go to
 * the other devices. Apart from `logic.ts` so the bears can use them too.
 *
 * What's one player's own is in `pickers`, by seat: their hiker, where their
 * line has got to and the pot they carry. The patch, the bears, the counts
 * and the clock are everyone's.
 */
import { BALANCE } from '../../config/balance';
import { seatsIn } from '../online';
import { current, type Turns } from '../quick/turns';
import type { BerryPatchState } from './logic';
import { distances, xOf, yOf } from './mazes';

const BP = BALANCE.minigames.berryPatch;

type OwnFields =
  'hiker' | 'facing' | 'want' | 'still' | 'carrying' | 'goStart' | 'passedAt' | 'caughtAt';

type Own = Pick<BerryPatchState, OwnFields>;

export interface Picker extends Own {
  /** This player's hikers. */
  mine: readonly string[];
  /** Who of the line is out (as `Turns.at`), and what's left of their hand-off. */
  at: number;
  handoff: number;
}

const ownOf = (s: Own): Own => ({
  hiker: s.hiker,
  facing: s.facing,
  want: s.want,
  still: s.still,
  carrying: s.carrying,
  goStart: s.goStart,
  passedAt: s.passedAt,
  caughtAt: s.caughtAt,
});

/** The seats of the players in it, in order (none on one device). */
export const seatsOf = (s: BerryPatchState): number[] => Object.keys(s.pickers ?? {}).map(Number);

/** The game as one player has it: online, with their hiker out. */
export function viewOf(s: BerryPatchState, seat: number): BerryPatchState {
  const p = s.pickers?.[seat];
  if (!p) return s;
  return { ...s, ...ownOf(p), turns: { ...s.turns, at: p.at, handoff: p.handoff } };
}

/** What a player's own view came to, back in everyone's game. */
export function putBack(s: BerryPatchState, seat: number, v: BerryPatchState): BerryPatchState {
  const { at, handoff, done } = v.turns;
  const picker = { ...ownOf(v), mine: s.pickers![seat]!.mine, at, handoff };
  return {
    ...v,
    ...ownOf(s),
    turns: { ...s.turns, done },
    pickers: { ...s.pickers, [seat]: picker },
  };
}

/** The next of a player's hikers still in the pool after `at` (the line's length: nobody). */
export function nextOf(t: Turns, at: number, mine?: readonly string[]): number {
  let next = at;
  while (
    next < t.order.length &&
    (t.order[next]! in t.done || (mine && !mine.includes(t.order[next]!)))
  )
    next++;
  return next;
}

/** A hiker out for each player, side by side from the start. */
export function withPickers(
  s: BerryPatchState,
  seats: Readonly<Record<string, number>>,
): BerryPatchState {
  const m = s.maze;
  const away = distances(m, m.start);
  const near = [...away.keys()]
    .filter((k) => away[k]! >= 0)
    .sort((a, b) => away[a]! - away[b]! || a - b);
  const berries = new Set(s.berries);
  const picked = { ...s.picked };
  const pickers = Object.fromEntries(
    seatsIn(seats).map((seat, i) => {
      const mine = s.turns.order.filter((id) => seats[id] === seat);
      const tile = near[i] ?? m.start;
      // A berry they start on is picked (it counts for its color, as any).
      const id = s.owner.get(tile);
      if (id !== undefined && berries.delete(tile)) picked[id] = (picked[id] ?? 0) + 1;
      const hiker = { ...s.hiker, x: xOf(m, tile), y: yOf(m, tile) };
      return [seat, { ...ownOf(s), hiker, mine, at: nextOf(s.turns, 0, mine), handoff: 0 }];
    }),
  );
  return { ...s, berries, picked, pickers };
}

/**
 * Online: the first [3] s of a hiker's go, when the bears are out already:
 * they leave this hiker alone, as the den keeps them in on one device.
 */
export const isFresh = (v: BerryPatchState): boolean =>
  !!v.pickers && v.play - v.goStart < BP.denSec;

/** Whether a hiker is out now (or about to be): on one device the one playing, online any player's. */
export const isUp = (s: BerryPatchState, id: string): boolean =>
  s.pickers
    ? Object.values(s.pickers).some((p) => s.turns.order[p.at] === id)
    : current(s.turns) === id;

/** The game as it goes to the other devices (JSON has no sets or maps). */
export type PlainPatch = Omit<BerryPatchState, 'berries' | 'owner' | 'honey'> & {
  berries: readonly number[];
  owner: readonly (readonly [number, string])[];
  honey: readonly number[];
};
/** One device's game, or one that's shared. */
export type BerryGame = BerryPatchState | PlainPatch;

const isPlain = (s: BerryGame): s is PlainPatch => Array.isArray(s.berries);

/** The game to play and draw (on one device, the game itself). */
export const liveOf = (s: BerryGame): BerryPatchState =>
  isPlain(s)
    ? { ...s, berries: new Set(s.berries), owner: new Map(s.owner), honey: new Set(s.honey) }
    : s;

/** The game to send. */
export const plainOf = (s: BerryPatchState): PlainPatch => ({
  ...s,
  berries: [...s.berries],
  owner: [...s.owner],
  honey: [...s.honey],
});

/** Does something to a game in either form, and gives it back in the form it came in. */
export function inForm(s: BerryGame, what: (live: BerryPatchState) => BerryPatchState): BerryGame {
  if (!isPlain(s)) return what(s);
  const live = liveOf(s);
  const out = what(live);
  if (out === live) return s;
  // (What didn't change stays the same list: berries only ever go, one by one.)
  return {
    ...out,
    berries: out.berries.size === s.berries.length ? s.berries : [...out.berries],
    owner: out.owner === live.owner ? s.owner : [...out.owner],
    honey: [...out.honey],
  };
}
