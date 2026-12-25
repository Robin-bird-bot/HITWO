/**
 * Picture Puzzle's bot, for a player who's gone in an online hike
 * (88-minigames-online.md, section 1): every so often it picks up a piece it
 * can reach, holds it a moment, and puts it in its own spot. Now and then it
 * tries another one. It leaves alone what's in anyone else's hand. At Tiers IV
 * and V it turns the piece upright in its hand first
 * (94-practice-postcards-and-version.md, section 3.5).
 *
 * `picturePuzzleDemo` plays the pop-up's demo the same way, with taps.
 */
import { BALANCE } from '../../config/balance';
import { nextFloat, pick } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { holderOf } from '../hands';
import {
  canGrab,
  handOf,
  pieceAt,
  pileNow,
  spotOf,
  type PicturePuzzleAct,
  type PicturePuzzleState,
  type Spot,
} from './logic';

const ONLINE = BALANCE.online.minigames;
const B = ONLINE.picturePuzzle;

const isHome = (s: PicturePuzzleState, id: number, picture: number, cell: number): boolean =>
  s.pieces[id]!.picture === picture && s.pieces[id]!.cell === cell;

/** Whether a piece could go in a cell now: it's empty, or what's in it is loose and in nobody's hand. */
function open(s: PicturePuzzleState, picture: number, cell: number): boolean {
  const there = s.grids[picture]?.[cell];
  if (there === undefined) return false;
  return there === null || (!s.locked[there] && holderOf(s.online!.hands, there) === null);
}

/** The pieces it could put in their own spots now: the piles' tops first, then the ones in a wrong cell. */
function ready(s: PicturePuzzleState, seat: number): number[] {
  const home = (id: number) => s.pieces[id]!;
  const fits = (id: number) =>
    canGrab(s, id, seat) && open(s, home(id).picture, home(id).cell) && !handOf(s, seat);
  const tops = s.piles.flatMap((_, k) => pileNow(s, k).at(-1) ?? []).filter(fits);
  if (tops.length) return tops;
  return s.grids
    .flatMap((g, picture) =>
      g.filter(
        (id, cell) => id !== null && (home(id).picture !== picture || home(id).cell !== cell),
      ),
    )
    .filter((id): id is number => id !== null && fits(id));
}

export function picturePuzzleBot(
  s: PicturePuzzleState,
  seat: number,
  mem: Record<string, unknown>,
  rng: RngState,
  time: number,
): PicturePuzzleAct | null {
  const next = (mem.next as number | undefined) ?? time + B.botSec;
  mem.next = next;
  if (s.phase !== 'play' || !s.online || time < next) return null;
  const hand = handOf(s, seat);
  if (hand && s.turned[hand.id]) {
    mem.next = time + B.botTurnSec;
    return { k: 'turn', id: hand.id };
  }
  const to = mem.to as { id: number; spot: Spot } | undefined;
  mem.to = undefined;
  if (hand) {
    mem.next = time + B.botSec;
    return { k: 'put', id: hand.id, to: to?.id === hand.id ? to.spot : null };
  }
  // One in its own cell that isn't upright only needs turning there.
  const askew = s.grids
    .flatMap((g, picture) =>
      g.filter((id, cell) => id !== null && isHome(s, id, picture, cell) && s.turned[id] !== 0),
    )
    .find((id): id is number => id !== null && canGrab(s, id, seat));
  if (askew !== undefined) {
    mem.next = time + B.botTurnSec;
    return { k: 'turn', id: askew };
  }
  const could = ready(s, seat);
  if (!could.length) return null;
  const id = pick(rng, could);
  let { picture, cell } = s.pieces[id]!;
  if (nextFloat(rng) >= B.botRight) {
    const empty = s.grids.flatMap((g, p) =>
      g.flatMap((x, c) => (x === null ? [{ picture: p, cell: c }] : [])),
    );
    if (empty.length) ({ picture, cell } = pick(rng, empty));
  }
  mem.to = { id, spot: { kind: 'cell', picture, cell } };
  mem.next = time + ONLINE.botHoldSec;
  return { k: 'grab', id };
}

/** What the demo's bot does: taps a piece, turns it, and taps where it goes. */
export type PicturePuzzleTap =
  { k: 'pick'; from: Spot } | { k: 'turn'; id: number } | { k: 'put'; from: Spot; to: Spot };

/** The pop-up's demo: a piece at a time off the piles, into its own spot (now and then another). */
export function picturePuzzleDemo(
  s: PicturePuzzleState,
  mem: Record<string, unknown>,
  rng: RngState,
  time: number,
): PicturePuzzleTap | null {
  const next = (mem.next as number | undefined) ?? time + B.botSec / 2;
  mem.next = next;
  if (s.phase !== 'play' || time < next) return null;
  const has = mem.has as { id: number; to: Spot } | undefined;
  const from = has && spotOf(s, has.id);
  if (has && from && pieceAt(s, from) === has.id) {
    if (s.turned[has.id]) {
      mem.next = time + B.botTurnSec;
      return { k: 'turn', id: has.id };
    }
    mem.has = undefined;
    mem.next = time + B.botSec / 2;
    return { k: 'put', from, to: has.to };
  }
  const tops = s.piles.flatMap((p) => p.at(-1) ?? []);
  const wrong = s.grids.flatMap((g, picture) =>
    g.filter((id, cell): id is number => id !== null && !isHome(s, id, picture, cell)),
  );
  // A piece in the wrong spot is put right before the next one.
  const id = wrong.length ? pick(rng, wrong) : tops.length ? pick(rng, tops) : null;
  if (id === null) return null;
  const { picture } = s.pieces[id]!;
  let { cell } = s.pieces[id]!;
  if (!wrong.length && nextFloat(rng) >= B.botRight) {
    const empty = s.grids[picture]!.flatMap((x, c) => (x === null ? [c] : []));
    if (empty.length) cell = pick(rng, empty);
  }
  mem.has = { id, to: { kind: 'cell', picture, cell } };
  mem.next = time + ONLINE.botHoldSec;
  return { k: 'pick', from: spotOf(s, id)! };
}
