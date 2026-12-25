/**
 * Packing online (87-online-co-op.md, section 3.2): the split picks, whose
 * hikers are whose, the scan everyone presses for, the resource machines at
 * once, and the host packing for a player who's gone.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import {
  bundlesDone,
  handover,
  itemsDone,
  picksLeftFor,
  type KitPicks,
  type PackingState,
  type Reel,
  type ReelSymbol,
  type Seat,
} from './logic';
import {
  bundlesLeft,
  canVote,
  newOnlinePacking,
  packApply,
  packSteps,
  scanWaitsFor,
  seenBy,
  sharesOf,
  stillPicking,
  targetsFor,
  type PackAction,
} from './online';

const P = BALANCE.packing;
const EASY: KitPicks = { add: 1, max: null, level: 'Easy' };
const BLACK_DIAMOND: KitPicks = { add: 0, max: 3, level: 'Black Diamond' };

const seat = (id: string, more: Partial<Seat> = {}): Seat => ({
  id,
  name: id,
  color: '#E2683C',
  start: [],
  bagSlots: 4,
  resourceRoom: 10,
  ...more,
});
const seats = (n: number, more: Record<number, Partial<Seat>> = {}): Seat[] =>
  Array.from({ length: n }, (_, i) => seat(`h${i}`, more[i]));

const share = (
  playerOf: number[],
  { kit, more }: { kit?: KitPicks; more?: Record<number, Partial<Seat>> } = {},
) =>
  sharesOf(
    { seats: seats(playerOf.length, more), ...(kit ? { kit } : {}) },
    playerOf,
    Math.max(...playerOf) + 1,
  );

const start = (playerOf = [0, 0, 1, 1], seed = 7, kit?: KitPicks): PackingState =>
  newOnlinePacking({
    seed,
    seats: seats(playerOf.length),
    playerOf,
    players: Math.max(...playerOf) + 1,
    ...(kit ? { kit } : {}),
  });

/** Each of these in turn, every one of which must do something. */
const play = (s: PackingState, ...acts: [PackAction, number][]): PackingState =>
  acts.reduce((at, [a, by]) => {
    const steps = packSteps(at, a, by);
    expect(steps.length, `${JSON.stringify(a)} by ${by}`).toBeGreaterThan(0);
    return steps.at(-1)!.state;
  }, s);
const vote: PackAction = { do: 'vote' };
const taking = (reel: number, hiker: number): PackAction => ({ do: 'take', reel, hiker });

const tool = (tier: 1 | 2 | 3 = 1): ReelSymbol => ({
  kind: 'item',
  itemId: 'axe',
  type: 'tool',
  tier,
});
const lit = (value: ReelSymbol): Reel => ({ value, lit: true, locked: false, takenBy: null });

describe('the split picks', () => {
  it('goes as evenly as it can, earlier players first', () => {
    expect(share([0, 0, 1, 1])).toEqual([3, 3]);
    expect(share([0, 0, 1, 2])).toEqual([2, 2, 2]);
    expect(share([0, 1, 2, 3])).toEqual([2, 2, 1, 1]);
    // Three hikers: 5 picks.
    expect(share([0, 0, 1])).toEqual([3, 2]);
  });

  it('is in party order, whoever is the host', () => {
    expect(share([1, 0, 0])).toEqual([2, 3]);
    expect(share([3, 2, 1, 0])).toEqual([1, 1, 2, 2]);
  });

  it('gives Packed Toolbox’s picks to the player whose hiker brought it', () => {
    expect(share([0, 0, 1, 1], { more: { 2: { extraPicks: 2 } } })).toEqual([3, 5]);
    expect(share([0, 1, 2, 3], { more: { 3: { extraPicks: 2 } } })).toEqual([2, 2, 1, 3]);
  });

  it('splits Easy’s extra item with the rest', () => {
    expect(share([0, 0, 1, 1], { kit: EASY })).toEqual([4, 3]);
    expect(share([0, 1, 2, 3], { kit: EASY })).toEqual([2, 2, 2, 1]);
  });

  it('can have a most each, and the party packs that many fewer', () => {
    const of = (playerOf: number[], most: number | null) =>
      sharesOf({ seats: seats(playerOf.length) }, playerOf, Math.max(...playerOf) + 1, most);
    expect(BALANCE.online.maxPicksEach).toBeNull();
    expect(of([0, 0, 1, 1], 2)).toEqual([2, 2]);
    expect(of([0, 1, 2, 3], 2)).toEqual([2, 2, 1, 1]);
    expect(of([0, 0, 1, 1], null)).toEqual([3, 3]);
  });

  it('splits Black Diamond’s 3 the same way: a fourth player gets none', () => {
    expect(share([0, 0, 1, 1], { kit: BLACK_DIAMOND })).toEqual([2, 1]);
    expect(share([0, 0, 1, 2], { kit: BLACK_DIAMOND })).toEqual([1, 1, 1]);
    expect(share([0, 1, 2, 3], { kit: BLACK_DIAMOND })).toEqual([1, 1, 1, 0]);
    // Packed Toolbox counts toward the 3, as it does alone.
    const more = { 3: { extraPicks: 2 } };
    expect(share([0, 1, 2, 3], { kit: BLACK_DIAMOND, more })).toEqual([1, 1, 1, 0]);
  });

  it('passes on what a player’s bags can’t hold', () => {
    const full = { start: ['a', 'b', 'c'] };
    // One slot free between Mom's two hikers' bags: two of her three go to Wyatt.
    const more = { 2: full, 3: { start: ['a', 'b', 'c', 'd'] } };
    expect(share([0, 0, 1, 1], { more })).toEqual([5, 1]);
    // On to the next player with room, and never more than there's room for.
    expect(share([0, 1, 2], { more: { 0: full } })).toEqual([1, 3, 1]);
    expect(share([0, 1], { more: { 0: full, 1: full } })).toEqual([1, 1]);
  });
});

describe('the items machine', () => {
  it('scans once everyone has pressed, free the first time', () => {
    const s = start();
    expect(s.freeSpin).toBe(true);
    expect(packSteps(s, vote, 0).map((x) => x.kind)).toEqual(['vote']);
    const one = play(s, [vote, 0]);
    expect(one.reels.every((r) => r.value === null)).toBe(true);
    expect(scanWaitsFor(one)).toEqual([1]);
    const steps = packSteps(one, vote, 1);
    expect(steps.map((x) => x.kind)).toEqual(['vote', 'spin']);
    const spun = steps[1]!.state;
    expect(spun.reels.every((r) => r.value !== null)).toBe(true);
    expect(spun.respins).toBeGreaterThanOrEqual(P.itemRespins);
    expect(spun.online?.votes).toEqual([false, false]);
  });

  it('takes a press back', () => {
    const s = play(start(), [vote, 0], [{ do: 'unvote' }, 0]);
    expect(s.online?.votes).toEqual([false, false]);
    expect(packSteps(play(s, [vote, 1]), vote, 0).at(-1)?.kind).toBe('spin');
    expect(packSteps(start(), { do: 'unvote' }, 0)).toEqual([]);
  });

  it('is for your own hikers only', () => {
    const s = play(start(), [vote, 0], [vote, 1]);
    expect(targetsFor(s, 0)).toEqual([0, 1]);
    expect(targetsFor(s, 1)).toEqual([2, 3]);
    expect(packSteps(s, taking(0, 2), 0)).toEqual([]);
    const took = play(s, [taking(0, 2), 1]);
    expect(took.packs[2]?.items).toHaveLength(1);
    expect(picksLeftFor(took, 1)).toBe(2);
    expect(picksLeftFor(took, 0)).toBe(3);
  });

  it('gives a reel to the first who asks: the second keeps their pick', () => {
    const s = play(start(), [vote, 0], [vote, 1], [taking(3, 2), 1]);
    expect(packSteps(s, taking(3, 0), 0)).toEqual([]);
    expect(picksLeftFor(s, 0)).toBe(3);
    expect(s.reels[3]?.takenBy).toBe(2);
  });

  it('doesn’t wait for a player whose picks are in', () => {
    // Wyatt has 3 picks and Mom 3: he takes all of his.
    const s = play(
      start(),
      [vote, 0],
      [vote, 1],
      [taking(0, 0), 0],
      [taking(1, 0), 0],
      [taking(2, 1), 0],
    );
    expect(stillPicking(s)).toEqual([1]);
    expect(canVote(s, 0)).toBe(false);
    expect(packSteps(s, vote, 0)).toEqual([]);
    expect(packSteps(s, vote, 1).map((x) => x.kind)).toEqual(['vote', 'spin']);
  });

  it('scans when the last pick of the one it waited for is taken', () => {
    const s = play(start(), [vote, 0], [vote, 1], [taking(0, 0), 0], [taking(1, 0), 0], [vote, 1]);
    expect(scanWaitsFor(s)).toEqual([0]);
    expect(packSteps(s, taking(2, 1), 0).map((x) => x.kind)).toEqual(['take', 'spin']);
  });

  it('spends the party’s cells, and stops when they’re gone', () => {
    let s = play(start(), [vote, 0], [vote, 1]);
    for (let guard = 0; guard < 40 && s.respins > 0; guard++) {
      const had = s.respins;
      s = play(s, [vote, 0], [vote, 1]);
      expect(s.last?.paid).toBe(true);
      expect(s.respins).toBeGreaterThanOrEqual(had - 1);
      // A row pays a scan back: without any luck they run out.
      s = { ...s, respins: had - 1 };
    }
    expect(canVote(s, 0)).toBe(false);
    expect(packSteps(s, vote, 0)).toEqual([]);
  });

  it('locks the rest for everyone after a jackpot’s first take', () => {
    const s: PackingState = {
      ...play(start(), [vote, 0], [vote, 1]),
      reels: Array.from({ length: 5 }, () => lit(tool(3))),
      jackpotOpen: true,
    };
    const took = play(s, [taking(1, 3), 1]);
    expect(took.reels.filter((r) => r.lit).every((r) => r.locked)).toBe(true);
    expect(packSteps(took, taking(0, 0), 0)).toEqual([]);
  });

  it('has a Second Wind that everyone presses for', () => {
    const base = play(start(), [vote, 0], [vote, 1], [vote, 1]);
    const s: PackingState = {
      ...base,
      reels: base.reels.map((r, i) => (i ? { ...r, lit: false } : lit(tool()))),
    };
    const dark = play(s, [taking(0, 0), 0]);
    expect(dark.freeSpin).toBe(true);
    // Mom's old press was for another scan.
    expect(dark.online?.votes).toEqual([false, false]);
    expect(packSteps(dark, vote, 0).map((x) => x.kind)).toEqual(['vote']);
  });
});

/** Everyone's items in, any way at all. */
function packItems(s0: PackingState): PackingState {
  let s = s0;
  for (let guard = 0; guard < 200 && !itemsDone(s); guard++) {
    const p = stillPicking(s)[0]!;
    const seen = seenBy(s, p);
    const reel = seen.reels.findIndex((r) => r.lit && !r.locked && r.value);
    if (reel >= 0) s = play(s, [taking(reel, targetsFor(s, p)[0]!), p]);
    else s = scanWaitsFor(s).reduce((at, x) => play(at, [vote, x]), s);
  }
  expect(itemsDone(s)).toBe(true);
  return s;
}

describe('the resource machines', () => {
  const ready = (playerOf?: number[], seed?: number) =>
    play(packItems(start(playerOf, seed)), [{ do: 'resources' }, 0]);
  const scan: PackAction = { do: 'scan' };

  it('open when the host says, once every item is in', () => {
    expect(packSteps(start(), { do: 'resources' }, 0)).toEqual([]);
    expect(packSteps(packItems(start()), { do: 'resources' }, 1)).toEqual([]);
    const s = ready();
    expect(s.step).toBe('resources');
    expect(seenBy(s, 0).turn).toBe(0);
    expect(seenBy(s, 1).turn).toBe(2);
    for (const p of [0, 1]) {
      expect(seenBy(s, p).reels).toHaveLength(P.bundleReels);
      expect(seenBy(s, p).respins).toBe(P.bundleRespins);
      expect(seenBy(s, p).freeSpin).toBe(true);
    }
  });

  it('go at once, and one player’s scans never change another’s screens', () => {
    const s = ready();
    const alone = seenBy(play(s, [scan, 1]), 1).reels;
    const after = seenBy(play(s, [scan, 0], [scan, 0], [scan, 1]), 1).reels;
    expect(after).toEqual(alone);
    expect(seenBy(play(s, [scan, 0]), 0).reels).not.toEqual(alone);
  });

  it('go hiker by hiker, each with their own rescans', () => {
    let s = play(ready(), [scan, 1], [scan, 1]);
    expect(seenBy(s, 0).respins).toBe(P.bundleRespins);
    expect(bundlesLeft(s, 1)).toEqual({ hiker: 2, taken: 0 });
    s = play(s, [taking(0, 2), 1]);
    expect(bundlesLeft(s, 1)).toEqual({ hiker: 2, taken: 1 });
    // Not for her other hiker yet, nor for his.
    expect(packSteps(s, taking(1, 3), 1)).toEqual([]);
    expect(packSteps(s, taking(1, 0), 1)).toEqual([]);
    s = play(s, [taking(1, 2), 1]);
    expect(seenBy(s, 1).turn).toBe(3);
    expect(seenBy(s, 1).respins).toBe(P.bundleRespins);
    s = play(s, [scan, 1], [taking(0, 3), 1], [taking(1, 3), 1]);
    expect(bundlesLeft(s, 1)).toBeNull();
    expect(packSteps(s, scan, 1)).toEqual([]);
    expect(bundlesDone(s)).toBe(false);
    expect(packSteps(s, { do: 'finish' }, 0)).toEqual([]);
  });

  it('take turns that aren’t side by side in the party', () => {
    let s = play(ready([0, 1, 0]), [scan, 0], [taking(0, 0), 0], [taking(1, 0), 0]);
    expect(seenBy(s, 0).turn).toBe(2);
    s = play(s, [scan, 0], [taking(0, 2), 0], [taking(1, 2), 0], [scan, 1]);
    s = play(s, [taking(0, 1), 1], [taking(2, 1), 1]);
    expect(bundlesDone(s)).toBe(true);
    // The host starts the hike.
    expect(packSteps(s, { do: 'finish' }, 1)).toEqual([]);
    expect(play(s, [{ do: 'finish' }, 0]).step).toBe('done');
    expect(handover(s).every((x) => x.resources.length + x.caps >= P.bundlesEach)).toBe(true);
  });
});

describe('a player who’s gone', () => {
  it('leaves the host their hikers and their picks', () => {
    const s = play(start(), [vote, 0], [vote, 1], [taking(0, 2), 1], [vote, 0]);
    // Only Mom was left to press, so the scan goes now.
    const steps = packSteps(s, { do: 'hand', player: 1 }, 0);
    expect(steps.map((x) => x.kind)).toEqual(['hand', 'spin']);
    const now = steps.at(-1)!.state;
    expect(picksLeftFor(now, 0)).toBe(5);
    expect(picksLeftFor(now, 1)).toBe(0);
    expect(targetsFor(now, 0)).toEqual([0, 1, 2, 3]);
    expect(targetsFor(now, 1)).toEqual([]);
    // Only the host can do it, and only once.
    expect(packSteps(s, { do: 'hand', player: 1 }, 1)).toEqual([]);
    expect(packSteps(now, { do: 'hand', player: 1 }, 0)).toEqual([]);
    expect(packSteps(s, { do: 'leave' }, 1)[0]?.state.online?.playerOf).toEqual([0, 0, 0, 0]);
    expect(packSteps(s, { do: 'leave' }, 0)).toEqual([]);
  });

  it('leaves the host their bundles to take, even when the host was done', () => {
    let s = play(packItems(start([0, 1])), [{ do: 'resources' }, 0]);
    s = play(s, [{ do: 'scan' }, 0], [taking(0, 0), 0], [taking(1, 0), 0]);
    s = play(s, [{ do: 'scan' }, 1], [taking(2, 1), 1]);
    expect(bundlesLeft(s, 0)).toBeNull();
    s = play(s, [{ do: 'leave' }, 1]);
    expect(bundlesLeft(s, 0)).toEqual({ hiker: 1, taken: 1 });
    expect(bundlesLeft(s, 1)).toBeNull();
    s = play(s, [{ do: 'scan' }, 0], [taking(0, 1), 0]);
    expect(bundlesDone(s)).toBe(true);
  });
});

describe('every copy', () => {
  it('comes out the same from the same actions', () => {
    const acts: [PackAction, number][] = [
      [vote, 1],
      [vote, 0],
      [taking(4, 2), 1],
      [taking(4, 0), 0],
      [taking(0, 1), 0],
      [vote, 0],
      [vote, 1],
      [taking(1, 3), 1],
    ];
    const run = () => acts.reduce((s, [a, by]) => packApply(s, a, by), start([0, 0, 1, 1], 99));
    expect(run()).toEqual(run());
    // It goes over the link as it is.
    expect(JSON.parse(JSON.stringify(run()))).toEqual(run());
  });
});
