/** Leaf Raker with everyone at once (docs/design/88-minigames-online.md, section 2): one yard, a rake for each player. */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { playShared, sharedTable } from '../../test/sharedTable';
import { packGame, unpackGame } from '../shared';
import { leafRakerSeatBot } from './bot';
import {
  goalOf,
  headOf,
  LEAF_RAKER_RULES as RULES,
  leavesEach,
  made,
  newLeafRaker,
  partyCount,
  result,
  secFor,
  TARP_MIDDLE,
  viewOf,
  type Leaf,
  type LeafRakerState,
  type OwnRake,
} from './logic';

const LR = BALANCE.minigames.leafRaker;
const ONLINE = BALANCE.online.minigames.leafRaker;
const ORDER = ['ana', 'bo', 'cy', 'di'];
const SEATS = { ana: 0, bo: 0, cy: 1, di: 2 };
const game = (tier: 1 | 3 = 1, seed = 4) => newLeafRaker({ tier, seats: SEATS }, ORDER, seed);
const run = (s0: LeafRakerState, sec: number) => {
  let s = s0;
  for (let k = 0; k < sec / RULES.sec && !s.over; k++) s = RULES.step(s, RULES.sec);
  return s;
};
const put = (s: LeafRakerState, seat: number, more: Partial<OwnRake>): LeafRakerState => ({
  ...s,
  rakes: { ...s.rakes, [seat]: { ...s.rakes![seat]!, ...more } },
});
const leaf = (x: number, y: number, more: Partial<Leaf> = {}): Leaf => ({
  id: 99,
  x,
  y,
  vx: 0,
  vy: 0,
  kind: game().leaves[0]!.kind,
  shade: 7,
  flip: false,
  owner: null,
  ...more,
});
/** Puts the first `n` of a hiker's leaves in the tarp's middle. */
const onTarpNow = (s: LeafRakerState, owner: string, n: number): LeafRakerState => {
  let left = n;
  return {
    ...s,
    leaves: s.leaves.map((l) =>
      l.owner === owner && left-- > 0 ? { ...l, x: TARP_MIDDLE.x, y: TARP_MIDDLE.y } : l,
    ),
  };
};

describe('Leaf Raker together', () => {
  it('everyone’s leaves are out, with more plain ones for each player after the first', () => {
    const s = game();
    const of = (id: string | null) => s.leaves.filter((l) => l.owner === id).length;
    for (const id of ORDER) expect(of(id)).toBe(leavesEach(s.goal));
    expect(of(null)).toBe(Math.round(LR.tiers[1].plain * (1 + ONLINE.morePlain * 2)));
    expect(s.sec).toBe(secFor(4));
  });

  it('each player’s first hiker holds a rake, side by side', () => {
    const s = game();
    expect(s.holders).toEqual({ 0: 'ana', 1: 'cy', 2: 'di' });
    const xs = [0, 1, 2].map((seat) => s.rakes![seat]!.x);
    expect(xs).toEqual([-1, 0, 1].map((k) => LR.start.x + k * ONLINE.apart));
  });

  it('a player only ever moves their own rake', () => {
    const s = game();
    const next = run(
      RULES.act(RULES.act(s, { walk: [-1, 0] }, 1), { aim: { x: 160, y: 20 } }, 2),
      0.5,
    );
    expect(next.rakes![0]).toMatchObject({ x: s.rakes![0]!.x, angle: s.rakes![0]!.angle });
    expect(next.rakes![1]!.x).toBeCloseTo(s.rakes![1]!.x - LR.walk * 0.5, 0);
    expect(next.rakes![2]!.angle).toBeCloseTo(-Math.PI / 2, 2);
    // DRAG: toward the finger, and still when it lets go.
    const dragged = run(RULES.act(s, { drag: { x: 40, y: 116 } }, 0), 0.5);
    expect(dragged.rakes![0]!.x).toBeLessThan(s.rakes![0]!.x - 20);
    expect(RULES.act(dragged, { drag: null }, 0).rakes![0]!.drag).toBeNull();
    // Nobody without a rake can do anything.
    expect(RULES.act(s, { walk: [1, 0] }, 7)).toBe(s);
  });

  it('two rakes both move leaves in the same moment', () => {
    let s = game();
    s = put(put(s, 0, { x: 60, y: 150, angle: 0 }), 1, { x: 200, y: 150, angle: Math.PI });
    const at = [headOf(viewOf(s, 0)).cx + 7, headOf(viewOf(s, 1)).cx - 7];
    s = { ...s, leaves: [leaf(at[0]!, 150), leaf(at[1]!, 150, { id: 100 })] };
    s = RULES.act(RULES.act(s, { walk: [1, 0] }, 0), { walk: [-1, 0] }, 1);
    s = run(s, 0.4);
    expect(s.leaves[0]!.x).toBeGreaterThan(at[0]! + 20);
    expect(s.leaves[1]!.x).toBeLessThan(at[1]! - 20);
    expect(s.rakes![0]!.catchAt).not.toBeNull();
    expect(s.rakes![2]!.catchAt).toBeNull();
  });

  it('a leaf in a gust drifts as far as with one rake', () => {
    const drift = (s: LeafRakerState) =>
      run({ ...s, leaves: [leaf(60, 100, { vx: 60 })] }, 1).leaves[0]!.x;
    expect(drift(game())).toBeCloseTo(drift(newLeafRaker({ tier: 1 }, ORDER, 4)), 6);
  });

  it('a gust leaves alone what’s against anyone’s rake', () => {
    let s = put(game(3), 2, { x: 60, y: 150, angle: 0 });
    const h = headOf(viewOf(s, 2));
    s = { ...s, leaves: [leaf(h.cx + 7, h.cy), leaf(120, 60, { id: 100 })] };
    s = run(s, s.lawn.gusts[0]!.at + 0.05);
    expect(s.lastGust).not.toBeNull();
    expect(s.leaves[0]!.vx).toBe(0);
    expect(Math.hypot(s.leaves[1]!.vx, s.leaves[1]!.vy)).toBeGreaterThan(0);
  });

  it('a player’s hikers count together, and pass or fail together', () => {
    let s = game();
    expect([goalOf(s, 'ana'), goalOf(s, 'cy')]).toEqual([2 * s.goal, s.goal]);
    // All of Ana's and Bo's leaves between them, one too few of Cy's, and enough of Di's.
    s = onTarpNow(onTarpNow(s, 'ana', s.goal + 1), 'bo', s.goal - 1);
    s = onTarpNow(onTarpNow(s, 'cy', s.goal - 1), 'di', s.goal);
    expect(partyCount(s)).toBe(4 * s.goal - 1);
    s = run({ ...s, timeLeft: 0.01 }, 5);
    expect(s).toMatchObject({ over: true, outcome: 'short' });
    expect(ORDER.map((id) => made(s, id))).toEqual([true, true, false, true]);
    expect(result(s).safe).toEqual(['ana', 'bo', 'di']);
  });

  it('ends once every player has enough', () => {
    let s = game();
    for (const id of ORDER) s = onTarpNow(s, id, s.goal);
    s = run(s, 0.1);
    expect(s).toMatchObject({ stage: 'done', outcome: 'made' });
    // Then nobody's rake moves any more.
    expect(RULES.act(s, { walk: [1, 0] }, 0)).toBe(s);
  });

  it('is the same game after a trip to another device', () => {
    const s = run(RULES.act(game(3), { walk: [1, 1] }, 1), 6);
    expect(unpackGame(packGame(s))).toEqual(s);
  });

  it('two rakes sent late still make one game', () => {
    const t = sharedTable(game(), RULES, [0, 9, 20]);
    t.run(30);
    t.act(1, { walk: [1, 0] });
    t.act(2, { aim: { x: 30, y: 200 } });
    t.run(12);
    t.act(1, { walk: [0, 0] });
    t.run(60);
    const [host, ...others] = t.sims.map((s) => s.now());
    for (const o of others) expect(o).toEqual(host);
    expect(host!.rakes![1]!.x).toBeGreaterThan(game().rakes![1]!.x + 5);
  });

  it('bots rake a whole yard on three devices, the same on each', () => {
    const [host, ...others] = playShared(game(), RULES, leafRakerSeatBot, { sec: 90 });
    expect(host!.over).toBe(true);
    for (const o of others) expect(o).toEqual(host);
    expect(result(host!).safe).toEqual(ORDER);
  });
});
