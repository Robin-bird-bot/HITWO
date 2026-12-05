/**
 * Pinecone Plinko (docs/design/47-opportunities-and-new-challenges.md,
 * section 6.4): drop pinecones down a tree trunk full of knots into a row
 * of slots. An opportunity.
 *
 * - One hiker at a time, in line order, with the tier's drops each.
 * - **Aiming:** slide the cone along the chute at the top (the middle
 *   five columns), then drop it.
 * - **The fall:** at each row of knots the cone bounces half a column left
 *   or right (seeded), and stops at the walls. So the middle slots are
 *   common and **the edge slots are rare**.
 * - **The board's prizes:** three small ones (a small prize, a cap or
 *   nothing), four medium ones and two big ones (an item half the time;
 *   from Tier III a Tier III item [25%] of those).
 * - **From Tier IV** a bumper slides along one row and knocks the cone
 *   outward.
 *
 * Dec 5 (48-hikers-games-and-gallery.md, section 6.11):
 * - **The slots show their prizes** (a resource ×n, a stat, caps, "!" for
 *   an item). Each resource prize is one kind, so its slot can show it.
 * - **Prizes move:** placed at random for each hiker, but the two big ones
 *   (the rarest) never in the middle 3 slots.
 * - **One drop per hiker** (`drops`).
 *
 * Pure and seeded.
 */
import { BALANCE } from '../../config/balance';
import { nextFloat, pick, seedRng, shuffle, weightedPick } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { addPrize, winsResult, type Prize, type PrizeSize } from '../prizes/prizes';
import {
  allDone,
  current,
  endTurn,
  newTurns,
  playing,
  tickTurns,
  type Turns,
} from '../quick/turns';
import type { MinigameResult, Tier, Win } from '../types';

const PP = BALANCE.minigames.pineconePlinko;
const PZ = BALANCE.minigames.prizes;

/** A slot on the board: its prize, and how big it is (the slot's shade). */
export interface SlotPrize {
  size: PrizeSize;
  prize: Prize;
}

export interface Drop {
  /** The cone's column after each row (index 0: where it was dropped). */
  path: number[];
  slot: number;
  prize: Prize;
  /** When it was dropped (game time). */
  at: number;
}

export interface PlinkoState {
  tier: Tier;
  pool: readonly string[];
  turns: Turns;
  drops: number;
  dropsLeft: number;
  /** Where the cone is aimed (a column, within the chute). */
  aim: number;
  falling: Drop | null;
  /** This turn's drops that have landed, for the screen. */
  landed: Drop[];
  /** This hiker's board: each slot's prize, left to right. */
  board: SlotPrize[];
  wins: Record<string, Win>;
  time: number;
  over: boolean;
  rng: RngState;
}

/** The chute: the columns a cone can be dropped from. */
export const CHUTE = { min: 2, max: PP.slots - 3 } as const;
const MID = (PP.slots - 1) / 2;

/** Where the bumper is (a column) at a time, from Tier IV; null below. */
export function bumperAt(tier: Tier, time: number): number | null {
  if (tier < PP.bumperFrom) return null;
  const k = (Math.sin((time / PP.bumperSec) * Math.PI * 2) + 1) / 2;
  return 1 + k * (PP.slots - 3);
}
export const BUMPER_ROW = Math.floor(PP.rows / 2);

/** The middle three slots: the rarest prizes never go here. */
export const isMiddle = (slot: number): boolean => Math.abs(slot - MID) <= 1;

/**
 * A prize on the ladder (47, section 5.3), one resource kind so its slot can
 * show it: the place's resource ×n by size and tier, or at the tier's chance
 * a stat (Morale for small, Energy or Appetite for medium and big). Always
 * the same draws.
 */
export function slotPrize(
  rng: RngState,
  size: PrizeSize,
  tier: Tier,
  pool: readonly string[],
): Prize {
  const asStat = nextFloat(rng) < PZ.statChance[tier];
  const energy = nextFloat(rng) < 0.5;
  const id = pick(rng, pool);
  if (!asStat)
    return { kind: 'resources', ids: Array.from({ length: PZ.resources[size][tier] }, () => id) };
  if (size === 'small') return { kind: 'stat', stat: 'morale', n: PZ.morale[tier] };
  return { kind: 'stat', stat: energy ? 'energy' : 'appetite', n: PZ.stat[size][tier] };
}

/** One of the board's prizes of a size: small ones can be a cap or nothing; big ones an item half the time. */
function boardPrize(rng: RngState, size: PrizeSize, tier: Tier, pool: readonly string[]): Prize {
  const prize = slotPrize(rng, size, tier, pool);
  const itemRoll = nextFloat(rng);
  const tier3Roll = nextFloat(rng);
  const middle = weightedPick<'prize' | 'cap' | 'nothing'>(rng, [
    { item: 'prize', weight: 50 },
    { item: 'cap', weight: 25 },
    { item: 'nothing', weight: 25 },
  ]);
  if (size === 'small')
    return middle === 'prize'
      ? prize
      : middle === 'cap'
        ? { kind: 'caps', n: 1 }
        : { kind: 'nothing' };
  if (size === 'medium') return prize;
  if (itemRoll < 0.5)
    return { kind: 'item', item: tier >= 3 && tier3Roll < PP.tier3Edge ? 'tier3' : 'any' };
  return prize;
}

/**
 * A hiker's board: the prizes (three small, four medium, two big), placed
 * at random, but the big ones never in the middle 3.
 */
export function rollBoard(rng: RngState, tier: Tier, pool: readonly string[]): SlotPrize[] {
  const sizes: PrizeSize[] = Array.from({ length: PP.slots }, (_, k) =>
    k < PP.bigSlots ? 'big' : k < PP.bigSlots + PP.mediumSlots ? 'medium' : 'small',
  );
  const prizes = sizes.map((size) => ({ size, prize: boardPrize(rng, size, tier, pool) }));
  const slots = Array.from({ length: PP.slots }, (_, k) => k);
  const outer = shuffle(
    rng,
    slots.filter((k) => !isMiddle(k)),
  );
  const board: (SlotPrize | undefined)[] = Array.from({ length: PP.slots });
  // The big ones first, into outer slots; the rest anywhere that's left.
  const big = prizes.filter((p) => p.size === 'big');
  big.forEach((p, i) => (board[outer[i]!] = p));
  const rest = shuffle(
    rng,
    prizes.filter((p) => p.size !== 'big'),
  );
  for (const k of slots) if (!board[k]) board[k] = rest.shift();
  return board.map((p) => p ?? { size: 'small', prize: { kind: 'nothing' } });
}

function startTurn(s: PlinkoState): PlinkoState {
  const rng: RngState = [...s.rng];
  const board = rollBoard(rng, s.tier, s.pool);
  return { ...s, rng, board, dropsLeft: s.drops, aim: MID, falling: null, landed: [] };
}

export function newPlinko(
  options: { tier: Tier; pool: readonly string[]; drops?: number },
  order: readonly string[],
  seed: number,
): PlinkoState {
  const drops = options.drops ?? PP.drops[options.tier];
  return startTurn({
    tier: options.tier,
    pool: options.pool,
    turns: newTurns(order),
    drops,
    dropsLeft: drops,
    aim: MID,
    falling: null,
    landed: [],
    board: [],
    wins: {},
    time: 0,
    over: order.length === 0,
    rng: seedRng(seed),
  });
}

/** Slides the aim (a column; kept in the chute). */
export const aimAt = (s: PlinkoState, column: number): PlinkoState =>
  s.over || s.falling ? s : { ...s, aim: Math.max(CHUTE.min, Math.min(CHUTE.max, column)) };

/** Drops a cone from the aim: its whole fall is worked out now. */
export function drop(s: PlinkoState): PlinkoState {
  if (s.over || !playing(s.turns) || s.falling || s.dropsLeft <= 0) return s;
  const rng: RngState = [...s.rng];
  let col = Math.round(s.aim);
  const path = [col];
  for (let row = 0; row < PP.rows; row++) {
    const bumper = row === BUMPER_ROW ? bumperAt(s.tier, s.time + (row + 1) * PP.rowSec) : null;
    const step = nextFloat(rng) < 0.5 ? -0.5 : 0.5;
    const knocked = bumper !== null && Math.abs(col - bumper) < 0.75;
    col = knocked ? col + (col < MID ? -1 : 1) : col + step;
    col = Math.max(0, Math.min(PP.slots - 1, col));
    path.push(col);
  }
  const slot = Math.round(path.at(-1)!);
  path[path.length - 1] = slot;
  const prize = s.board[slot]?.prize ?? { kind: 'nothing' };
  return { ...s, rng, dropsLeft: s.dropsLeft - 1, falling: { path, slot, prize, at: s.time } };
}

/** Where a falling cone is drawn: a column and a row (fractional), `t` seconds after it dropped. */
export function conePlace(d: Drop, t: number): { col: number; row: number } {
  const k = Math.min(d.path.length - 1, t / PP.rowSec);
  const i = Math.floor(k);
  const f = k - i;
  const a = d.path[i]!;
  const b = d.path[Math.min(d.path.length - 1, i + 1)]!;
  return { col: a + (b - a) * f, row: k };
}

export const fallSec = (): number => PP.rows * PP.rowSec + 0.2;

export function tick(s0: PlinkoState, dt: number): PlinkoState {
  if (s0.over) return s0;
  const s: PlinkoState = { ...s0, time: s0.time + dt, turns: tickTurns(s0.turns, dt) };
  if (!playing(s.turns) || !s.falling || s.time - s.falling.at < fallSec()) return s;
  const id = current(s.turns)!;
  const d = s.falling;
  const next: PlinkoState = {
    ...s,
    falling: null,
    landed: [...s.landed, d],
    wins: { ...s.wins, [id]: addPrize(s.wins[id] ?? {}, d.prize) },
  };
  if (next.dropsLeft > 0) return next;
  const turns = endTurn(next.turns, true);
  if (allDone(turns)) return { ...next, turns, over: true };
  return startTurn({ ...next, turns });
}

export const result = (s: PlinkoState): MinigameResult => winsResult(s.turns.order, s.wins);
