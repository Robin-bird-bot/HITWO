/**
 * Picture Puzzle's bot, for a player who's gone in an online hike
 * (88-minigames-online.md, section 1): every so often it picks up a piece it
 * can reach, holds it a moment, and puts it in its own spot. Now and then it
 * tries another one. It leaves alone what's in anyone else's hand.
 */
import { BALANCE } from '../../config/balance';
import { nextFloat, pick } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { holderOf } from '../hands';
import {
  canGrab,
  handOf,
  pileNow,
  type PicturePuzzleAct,
  type PicturePuzzleState,
  type Spot,
} from './logic';

const ONLINE = BALANCE.online.minigames;
const B = ONLINE.picturePuzzle;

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
  const to = mem.to as { id: number; spot: Spot } | undefined;
  mem.to = undefined;
  if (hand) {
    mem.next = time + B.botSec;
    return { k: 'put', id: hand.id, to: to?.id === hand.id ? to.spot : null };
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
