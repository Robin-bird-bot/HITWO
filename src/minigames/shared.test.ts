import { describe, expect, it } from 'vitest';
import { int, seedRng } from '../engine/rng';
import type { RngState } from '../engine/types';
import { sharedTable } from '../test/sharedTable';
import { createSim, packGame, partsOf, unpackGame, type SharedRules } from './shared';

/** A little game: dots move, coins drop from the seed, and a coin goes to whoever takes it first. */
interface Dots {
  t: number;
  rng: RngState;
  dots: { x: number; v: number }[];
  coins: { id: number; by: number | null }[];
  never: number;
}
type Do = { k: 'go'; v: number } | { k: 'take'; id: number };
const rules: SharedRules<Dots, Do> = {
  sec: 1 / 60,
  over: () => false,
  step(s, dt) {
    const rng = [...s.rng] as RngState;
    const t = s.t + 1;
    return {
      ...s,
      t,
      rng,
      dots: s.dots.map((d) => ({ ...d, x: d.x + d.v * dt * (0.9 + int(rng, 0, 2) / 10) })),
      coins: t % 40 ? s.coins : [...s.coins, { id: t / 40, by: null }],
    };
  },
  act(s, a, seat) {
    if (a.k === 'go')
      return { ...s, dots: s.dots.map((d, i) => (i === seat ? { ...d, v: a.v } : d)) };
    const c = s.coins.find((x) => x.id === a.id);
    if (!c || c.by !== null) return s;
    return { ...s, coins: s.coins.map((x) => (x === c ? { ...x, by: seat } : x)) };
  },
};
const fresh = (seats: number): Dots => ({
  t: 0,
  rng: seedRng(5),
  dots: Array.from({ length: seats }, () => ({ x: 0, v: 0 })),
  coins: [],
  never: Infinity,
});

/** Everyone's in the little game, with these trips to the host. */
const table = (trips: readonly number[]) => sharedTable(fresh(trips.length), rules, trips);

describe('one game on several devices', () => {
  it('ends the same everywhere, whatever everyone does and however slow the link', () => {
    const t = table([0, 3, 9, 14]);
    const rng = seedRng(11);
    for (let k = 0; k < 400; k++) {
      const seat = int(rng, 0, 3);
      if (int(rng, 0, 3) === 0) t.act(seat, { k: 'go', v: int(rng, -40, 40) });
      if (int(rng, 0, 5) === 0) t.act(seat, { k: 'take', id: int(rng, 1, 12) });
      t.run(1);
    }
    t.run(40);
    const [host, ...rest] = t.sims;
    expect(host!.now().coins.some((c) => c.by !== null)).toBe(true);
    for (const s of rest) expect(s.now()).toEqual(host!.now());
  });

  it('shows what a player does on their own screen at once', () => {
    const t = table([0, 12]);
    t.run(45);
    t.act(1, { k: 'take', id: 1 });
    expect(t.sims[1]!.now().coins[0]!.by).toBe(1);
    expect(t.sims[0]!.now().coins[0]!.by).toBeNull();
  });

  it('gives a target to whoever pressed first, not whose message came first', () => {
    // The joiner presses, then the host does before the joiner's message is in.
    const t = table([0, 10]);
    t.run(45);
    t.act(1, { k: 'take', id: 1 });
    t.run(4);
    t.act(0, { k: 'take', id: 1 });
    expect(t.sims[0]!.now().coins[0]!.by).toBe(0);
    t.run(30);
    expect(t.sims.map((s) => s.now().coins[0]!.by)).toEqual([1, 1]);
    // And the other way round.
    t.run(10);
    t.act(0, { k: 'take', id: 2 });
    t.run(2);
    t.act(1, { k: 'take', id: 2 });
    t.run(30);
    expect(t.sims.map((s) => s.now().coins[1]!.by)).toEqual([0, 0]);
  });

  it('counts an act from long ago from a little while ago', () => {
    const host = createSim({ start: fresh(2), rules, me: 0, host: true });
    host.to(200);
    const did = host.take({ seat: 1, id: 1, at: 20, a: { k: 'go', v: 10 } }, 1);
    expect(did.at).toBeGreaterThan(170);
    expect(did.at).toBeLessThan(200);
  });

  it('puts a drifted device, and one that has just come back, right again', () => {
    const t = table([0, 5]);
    t.run(30);
    t.act(1, { k: 'go', v: 30 });
    t.run(60);
    const back = createSim({ start: fresh(2), rules, me: 1, host: false });
    back.see(t.sims[0]!.world());
    back.to(t.sims[0]!.at());
    expect(back.now()).toEqual(t.sims[0]!.now());
    // A copy that went another way.
    const off = createSim({ start: { ...fresh(2), rng: seedRng(99) }, rules, me: 1, host: false });
    off.to(t.sims[0]!.at());
    expect(off.now()).not.toEqual(t.sims[0]!.now());
    // It hears it's off, and asks for the host's.
    expect(off.agrees(t.sims[0]!.check())).toBe(false);
    expect(t.sims[1]!.agrees(t.sims[0]!.check())).toBe(true);
    off.see(t.sims[0]!.world());
    expect(off.agrees(t.sims[0]!.check())).toBe(true);
    expect(off.now()).toEqual(t.sims[0]!.now());
  });

  it('keeps only the last moments of a long game', () => {
    const t = table([0, 5]);
    for (let k = 0; k < 40; k++) {
      t.act(k % 2, { k: 'go', v: k });
      t.run(60);
    }
    expect(t.sims[1]!.now()).toEqual(t.sims[0]!.now());
    expect(t.sims[0]!.world().acts.length).toBeLessThan(3);
  });

  it('gives everyone their own copy in the same world', () => {
    const both = partsOf({ ...rules, over: (s: Dots) => s.t >= 100 });
    let p = { parts: { 0: fresh(3), 2: fresh(3) } };
    p = both.act(p, { k: 'go', v: 10 }, 2) as typeof p;
    // Someone who isn't in it can't do anything.
    expect(both.act(p, { k: 'go', v: 10 }, 1)).toBe(p);
    for (let k = 0; k < 80; k++) p = both.step(p, 1 / 60) as typeof p;
    expect(p.parts[2].dots[2]!.x).toBeGreaterThan(5);
    expect(p.parts[0].dots.every((d) => d.x === 0)).toBe(true);
    expect(p.parts[0].coins).toEqual(p.parts[2].coins);
    expect(both.over(p)).toBe(false);
    for (let k = 0; k < 40; k++) p = both.step(p, 1 / 60) as typeof p;
    expect(both.over(p)).toBe(true);
    expect(p.parts[0].t).toBe(100);
    // From then on it's the same one: a screen's wait before the results isn't started over.
    expect(both.step(p, 1 / 60)).toBe(p);
  });

  it('writes a game with nevers in it', () => {
    const s = { a: Infinity, b: [-Infinity, 2], c: '∞ed' };
    expect(unpackGame(packGame(s))).toEqual(s);
  });
});
