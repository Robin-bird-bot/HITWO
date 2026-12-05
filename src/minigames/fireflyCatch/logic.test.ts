/**
 * Firefly Catch (docs/design/18-minigames-quick.md, section 2; an
 * opportunity since 48-hikers-games-and-gallery.md, section 6.13): several
 * fireflies at once; the ring drifts toward the pointer; plain fireflies give
 * Energy, colored ones resources, and a rare golden one an item that only
 * stays a moment; everyone keeps what they caught.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { wonAnything } from '../prizes/prizes';
import { TIERS } from '../types';
import { fireflyBot } from './bot';
import {
  aimAt,
  inRing,
  isDark,
  newFireflyCatch,
  prizeOf,
  result,
  steer,
  tap,
  tick,
  type Fly,
  type FireflyState,
} from './logic';

const F = BALANCE.minigames.fireflyCatch;
const PZ = BALANCE.minigames.prizes;
const BOX = F.box;
const POOL = ['wood', 'stone'];
const DT = 1 / 120;

const run = (s: FireflyState, sec: number) => {
  for (let k = 0; k < Math.round(sec / DT) && !s.over; k++) s = tick(s, DT);
  return s;
};
/** Only this firefly in the meadow, `d` units right of the ring's middle. */
const only = (s: FireflyState, d: number, fly: Partial<Fly> = {}): FireflyState => ({
  ...s,
  flies: [
    {
      id: 500,
      kind: 'plain',
      angle: 0,
      wobbleAt: 1e9,
      darkAt: 1e9,
      ...fly,
      x: s.ringAt.x + d,
      y: s.ringAt.y,
    },
  ],
});

describe('Firefly Catch', () => {
  it.each(TIERS)('Tier %i: the tier’s fireflies fly at once, inside the box', (tier) => {
    let s = newFireflyCatch({ tier, pool: POOL, timeSec: 30 }, ['finn'], tier * 13);
    expect(s.flies).toHaveLength(F.tiers[tier].count);
    for (let k = 0; k < 3000 && !s.over; k++) {
      s = tick(aimAt(s, (k * 7) % 320, (k * 3) % 240), DT);
      expect(s.flies).toHaveLength(F.tiers[tier].count);
      for (const f of s.flies) {
        expect(f.x).toBeGreaterThanOrEqual(BOX.left);
        expect(f.x).toBeLessThanOrEqual(BOX.right);
        expect(f.y).toBeGreaterThanOrEqual(BOX.top);
        expect(f.y).toBeLessThanOrEqual(BOX.bottom);
      }
      const r = s.ring / 2;
      expect(s.ringAt.x - r).toBeGreaterThanOrEqual(BOX.left - 1e-9);
      expect(s.ringAt.x + r).toBeLessThanOrEqual(BOX.right + 1e-9);
      expect(s.ringAt.y - r).toBeGreaterThanOrEqual(BOX.top - 1e-9);
      expect(s.ringAt.y + r).toBeLessThanOrEqual(BOX.bottom + 1e-9);
    }
  });

  it('the ring drifts toward the pointer instead of jumping to it', () => {
    let s = newFireflyCatch({ tier: 1, pool: POOL }, ['finn'], 1);
    const from = { ...s.ringAt };
    s = aimAt(s, from.x + 80, from.y);
    expect(s.ringAt).toEqual(from);
    s = run(s, 0.25);
    expect(s.ringAt.x - from.x).toBeCloseTo(F.tiers[1].follow * 0.25, 0);
    s = run(s, 2);
    expect(s.ringAt.x).toBeCloseTo(from.x + 80, 5);
    expect(s.ringAt.y).toBeCloseTo(from.y, 5);
    // The arrows move it too.
    s = run(steer(s, 0, 1), 0.2);
    expect(s.ringAt.y - from.y).toBeCloseTo(F.tiers[1].follow * 0.2, 0);
  });

  it.each(TIERS)('Tier %i: a catch needs a firefly’s center inside the ring', (tier) => {
    const s = newFireflyCatch({ tier, pool: POOL }, ['finn'], 4);
    const r = F.tiers[tier].ring / 2;
    const inside = tap(only(s, r - 0.5));
    expect(inside.caught).toBe(1);
    const outside = tap(only(s, r + 0.5));
    expect(outside.caught).toBe(0);
    expect(outside.lastMiss).toBeDefined();
    // From Tier II a miss costs 1 s.
    expect(s.timeLeft - outside.timeLeft).toBeCloseTo(F.tiers[tier].missSec);
  });

  it('plain fireflies give Energy, colored ones resources, the golden one an item', () => {
    const s = newFireflyCatch({ tier: 3, pool: POOL }, ['finn'], 5);
    let t = tap(only(s, 0));
    expect(t.wins.finn).toEqual({ energy: F.energy });
    t = tap(only(t, 0, { kind: 'colored', res: 'stone' }));
    expect(t.wins.finn?.resources).toEqual(Array(PZ.resources.small[3]).fill('stone'));
    t = tap(only(t, 0, { kind: 'golden', leaveAt: 1e9 }));
    expect(t.wins.finn?.items).toEqual(['any']);
    expect(prizeOf(s, { ...s.flies[0]!, kind: 'golden' })).toEqual({ kind: 'item', item: 'any' });
  });

  it('a caught firefly is replaced by a new one at least 60 units from the ring', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const s = newFireflyCatch({ tier: 3, pool: POOL, catches: 6 }, ['finn'], seed);
      for (const f of s.flies) {
        expect(Math.hypot(f.x - s.ringAt.x, f.y - s.ringAt.y)).toBeGreaterThanOrEqual(F.newAway);
      }
      const next = tap(only(s, 0));
      expect(next.caught).toBe(1);
      expect(next.flies).toHaveLength(F.tiers[3].count);
      for (const f of next.flies.filter((f) => f.id !== 500)) {
        expect(Math.hypot(f.x - next.ringAt.x, f.y - next.ringAt.y)).toBeGreaterThanOrEqual(
          F.newAway,
        );
      }
    }
  });

  it('the golden one is rare, there is only one at a time, and it flies off after a moment', () => {
    const golden = new Set<string>();
    let all = 0;
    for (let seed = 1; seed <= 60; seed++) {
      let s = newFireflyCatch({ tier: 1, pool: POOL, timeSec: 30 }, ['finn'], seed);
      for (let k = 0; k < 120 * 10; k++) {
        s = tick(s, DT);
        const g = s.flies.filter((f) => f.kind === 'golden');
        expect(g.length).toBeLessThanOrEqual(1);
        for (const f of g) golden.add(`${seed}:${f.id}`);
      }
      all += s.nextId;
    }
    expect(golden.size).toBeGreaterThan(0);
    expect(golden.size / all).toBeLessThan(0.2);
    // A golden one leaves after its moment, and a new firefly takes its place.
    let s = newFireflyCatch({ tier: 1, pool: POOL, timeSec: 30 }, ['finn'], 9);
    s = only(s, 100, { kind: 'golden', leaveAt: s.turnTime + F.goldenSec });
    s = run(s, F.goldenSec - 0.05);
    expect(s.flies.some((f) => f.id === 500)).toBe(true);
    s = run(s, 0.1);
    expect(s.flies.some((f) => f.id === 500)).toBe(false);
    expect(s.flies).toHaveLength(F.tiers[1].count);
  });

  it('from Tier III fireflies go dark now and then, and a dark one can still be caught', () => {
    expect(F.tiers[1].darkSec).toBe(0);
    let s = newFireflyCatch({ tier: 3, pool: POOL, timeSec: 30 }, ['finn'], 8);
    let dark: Fly | undefined;
    for (let k = 0; k < 120 * 5 && !dark; k++) {
      s = tick(s, DT);
      dark = s.flies.find((f) => isDark(s, f));
    }
    expect(dark).toBeDefined();
    const atRing = { ...s, flies: [{ ...dark!, x: s.ringAt.x, y: s.ringAt.y }] };
    expect(isDark(atRing, atRing.flies[0]!)).toBe(true);
    expect(inRing(atRing, atRing.flies[0]!)).toBe(true);
    expect(tap(atRing).caught).toBe(1);
    // Never dark at Tier II.
    let low = newFireflyCatch({ tier: 2, pool: POOL, timeSec: 30 }, ['finn'], 8);
    for (let k = 0; k < 120 * 5; k++) {
      low = tick(low, DT);
      expect(low.flies.some((f) => isDark(low, f))).toBe(false);
    }
  });

  it('a full jar ends the turn; so does the time; everyone keeps what they caught', () => {
    let s = newFireflyCatch({ tier: 1, pool: POOL }, ['finn', 'mom'], 3);
    for (let k = 0; k < F.tiers[1].catches; k++) s = tap(only(s, 0));
    expect(s.turns.done.finn).toBe(true);
    expect(s.record.finn).toBe(F.tiers[1].catches);
    // Mom never taps.
    s = run(s, 40);
    expect(s.over).toBe(true);
    expect(s.record.mom).toBe(0);
    const r = result(s);
    expect(r.safe).toEqual(['finn', 'mom']);
    expect(r.pays ?? {}).toEqual({});
    expect(r.wins?.finn?.energy).toBe(F.energy * F.tiers[1].catches);
    expect(wonAnything(r.wins?.mom)).toBe(false);
  });

  it('the Jar holds and Time settings override the tier', () => {
    const s = newFireflyCatch({ tier: 2, pool: POOL, catches: 5, timeSec: 9 }, ['finn'], 1);
    expect(s.catchesNeeded).toBe(5);
    expect(s.timeLeft).toBe(9);
  });

  it('the same seed and the same moves give the same game', () => {
    const play = () => {
      let s = newFireflyCatch({ tier: 4, pool: POOL }, ['finn'], 21);
      for (let k = 0; k < 600; k++) {
        if (k % 50 === 0) s = tap(s);
        s = tick(aimAt(s, 100 + (k % 90), 120), DT);
      }
      return s;
    };
    expect(play()).toEqual(play());
  });

  it('the bot catches fireflies and plays it through', () => {
    let s = newFireflyCatch({ tier: 2, pool: POOL }, ['finn', 'mom'], 6);
    const mem = {};
    const rng = seedRng(2);
    let t = 0;
    for (let k = 0; k < 120 * 80 && !s.over; k++) {
      t += DT;
      const a = fireflyBot(s, mem, rng, t);
      if (a === 'tap') s = tap(s);
      else if (a) s = aimAt(s, a.aim.x, a.aim.y);
      s = tick(s, DT);
    }
    expect(s.over).toBe(true);
    expect((s.record.finn ?? 0) + (s.record.mom ?? 0)).toBeGreaterThan(0);
  });
});
