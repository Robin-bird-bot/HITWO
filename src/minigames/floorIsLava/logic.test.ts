import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { floorIsLavaBot } from './bot';
import {
  jump,
  ledgeX,
  newFloorIsLava,
  result,
  spikeHeight,
  spikesOut,
  steer,
  tick,
  type FloorIsLavaState,
} from './logic';

const FL = BALANCE.minigames.floorIsLava;

/** Past the hand-off: the climb is on. */
const playingNow = (s: FloorIsLavaState) => s.stage === 'climb' && s.turnTime > 0;

function playBot(s0: FloorIsLavaState, seed: number): FloorIsLavaState {
  let s = s0;
  const mem = {};
  const rng = seedRng(seed);
  for (let k = 0; k < 120 * 200 && !s.over; k++) {
    const a = floorIsLavaBot(s, mem, rng);
    if (a === 'jump') s = jump(s);
    else if (a) s = steer(s, a.dir);
    s = tick(s, 1 / 120);
  }
  return s;
}

describe('Floor Is Lava', () => {
  it('ledges from the base to the rim, each within a jump of the last', () => {
    const s = newFloorIsLava({ tier: 3 }, ['a'], 1);
    const ys = s.ledges.map((l) => l.y);
    expect(ys[0]).toBe(s.height);
    expect(ys.at(-1)).toBe(0);
    const reach = (FL.jumpV * FL.jumpV) / (2 * FL.gravity);
    for (let k = 1; k < ys.length; k++) expect(ys[k - 1]! - ys[k]!).toBeLessThan(reach);
  });

  it('the hiker stands on the base; a jump leaves it; landing on a ledge stops the fall', () => {
    let s = newFloorIsLava({ tier: 1 }, ['a'], 2);
    s = tick(s, 0.1);
    expect(s.on).toBe(0);
    s = tick(jump(s), 0.05);
    expect(s.on).toBe(-1);
    for (let k = 0; k < 200 && s.on < 0; k++) s = tick(s, 1 / 120);
    expect(s.on).toBeGreaterThanOrEqual(0);
  });

  it('standing still, the lava catches you: back you go', () => {
    let s = newFloorIsLava({ tier: 1 }, ['a'], 3);
    for (let k = 0; k < 120 * 30 && !s.over; k++) s = tick(s, 1 / 120);
    expect(s.outcomes.a).toBe('caught');
    expect(result(s).passing?.goBack).toEqual(['a']);
  });

  it('crumbling ledges from Tier II, moving ones higher up', () => {
    expect(newFloorIsLava({ tier: 1 }, ['a'], 4).ledges.some((l) => l.crumbles || l.moves)).toBe(
      false,
    );
    expect(newFloorIsLava({ tier: 2 }, ['a'], 4).ledges.some((l) => l.crumbles)).toBe(true);
    expect(newFloorIsLava({ tier: 5 }, ['a'], 4).ledges.some((l) => l.moves)).toBe(true);
  });

  it('a crumbled ledge comes back after a while, but not onto the climber (50, section 4)', () => {
    let s0 = newFloorIsLava({ tier: 2 }, ['a'], 4);
    for (let i = 0; i < 600 && !playingNow(s0); i++) s0 = tick(s0, 1 / 120);
    const k = s0.ledges.findIndex((l, i) => i > 0 && l.crumbles && !l.moves);
    expect(k).toBeGreaterThan(0);
    const l = s0.ledges[k]!;
    const due = s0.turnTime + FL.crumbleSec + FL.crumbleBackSec;
    const crumbled = { ...s0, turnTime: due, crumbling: { [k]: s0.turnTime } };
    // The climber is down on the ground, far from it: it comes back.
    const back = tick(crumbled, 1 / 120);
    expect(back.crumbling[k]).toBeUndefined();
    expect(back.back[k]).toBeCloseTo(due + 1 / 120);
    // Not while the climber is in its spot.
    const inSpot = tick({ ...crumbled, on: -1, x: l.x + l.w / 2, y: l.y + 4, vy: 0 }, 1 / 120);
    expect(inSpot.crumbling[k]).toBe(s0.turnTime);
    // Not before its time.
    const early = tick({ ...crumbled, turnTime: due - 0.5 }, 1 / 120);
    expect(early.crumbling[k]).toBe(s0.turnTime);
  });

  it('the bot reaches the rim at Tier I nine times in ten', () => {
    let rim = 0;
    for (let seed = 1; seed <= 20; seed++)
      rim += result(playBot(newFloorIsLava({ tier: 1 }, ['a'], seed), seed)).safe.length;
    expect(rim).toBeGreaterThanOrEqual(18);
  });
});

describe('Floor Is Lava, Dec 5 (48, section 6.1)', () => {
  /** A climb with a spiked ledge (the first seed from `seed` that has one). */
  const spiked = (tier: 3 | 4 | 5, seed: number) => {
    for (let n = seed; ; n++) {
      const s = newFloorIsLava({ tier }, ['a'], n);
      const k = s.ledges.findIndex((l) => l.spikes);
      if (k >= 0) return { s, k };
    }
  };

  it('sliding ledges from Tier III; spiked ones from Tier III; none below', () => {
    for (let seed = 1; seed <= 5; seed++) {
      const low = newFloorIsLava({ tier: 2 }, ['a'], seed).ledges;
      expect(low.some((l) => l.moves || l.spikes)).toBe(false);
    }
    const three = [1, 2, 3, 4, 5].flatMap(
      (seed) => newFloorIsLava({ tier: 3 }, ['a'], seed).ledges,
    );
    expect(three.some((l) => l.moves)).toBe(true);
    expect(three.some((l) => l.spikes)).toBe(true);
    // A ledge is one kind at most.
    for (const l of three)
      expect([l.crumbles, l.moves, l.spikes].filter(Boolean).length).toBeLessThan(2);
  });

  it('the spikes pop out and back in on the cycle, out half of it, tips showing first', () => {
    const { s, k } = spiked(4, 1);
    const l = s.ledges[k]!;
    let out = 0;
    let tips = false;
    const steps = 1200;
    for (let i = 0; i < steps; i++) {
      const t = (i / steps) * FL.spike.cycleSec;
      if (spikesOut(l, t)) out += 1;
      const h = spikeHeight(l, t);
      if (!spikesOut(l, t) && h > 0) tips = true;
      expect(spikesOut(l, t + FL.spike.cycleSec)).toBe(spikesOut(l, t));
    }
    expect(out / steps).toBeCloseTo(FL.spike.outShare, 2);
    expect(tips).toBe(true);
  });

  it('standing on spikes that pop out bounces the hiker up and off, away from the middle', () => {
    const { s: s0, k } = spiked(4, 2);
    const l = s0.ledges[k]!;
    // Stand on it, right of its middle, at a moment its spikes are out.
    let t = 0;
    while (!spikesOut(l, t + 0.01)) t += 0.01;
    let s: FloorIsLavaState = {
      ...s0,
      on: k,
      x: ledgeX(l, t) + l.w * 0.75,
      y: l.y,
      turnTime: t,
      lava: l.y + 200,
    };
    s = tick(s, 0.01);
    expect(s.on).toBe(-1);
    expect(s.vy).toBeLessThan(0);
    expect(s.vx).toBeGreaterThan(0);
    expect(s.knock?.by).toBe('spike');
    expect(s.knock?.clearX).toBeGreaterThan(ledgeX(l, t) + l.w);
    // No control while knocked: holding left doesn't turn it round.
    s = tick(steer(s, -1), 0.05);
    expect(s.vx).toBeGreaterThan(0);
    // Jump doesn't work while knocked either.
    const before = s.vy;
    s = tick(jump(s), 1 / 120);
    expect(s.vy).toBeGreaterThan(before);
  });

  it('spikes that are in are safe to stand on', () => {
    const { s: s0, k } = spiked(4, 3);
    const l = s0.ledges[k]!;
    let t = 0;
    while (spikesOut(l, t) || spikesOut(l, t + 0.05)) t += 0.01;
    let s: FloorIsLavaState = {
      ...s0,
      on: k,
      x: ledgeX(l, t) + l.w / 2,
      y: l.y,
      turnTime: t,
      lava: l.y + 200,
    };
    s = tick(s, 0.02);
    expect(s.on).toBe(k);
    expect(s.knock).toBeNull();
  });

  it('rocks erupt from Tier IV only, rise slowly and fall back into the lava', () => {
    let s = newFloorIsLava({ tier: 3 }, ['a'], 4);
    for (let i = 0; i < 120 * 6; i++) s = tick(s, 1 / 120);
    expect(s.rocks).toHaveLength(0);
    s = newFloorIsLava({ tier: 4 }, ['a'], 4);
    // Park the hiker high out of reach so nothing hits.
    s = { ...s, y: -999 };
    let seen = 0;
    let top = Infinity;
    for (let i = 0; i < 120 * 8; i++) {
      s = { ...tick(s, 1 / 120), y: -999, on: 0, vy: 0 };
      seen = Math.max(seen, s.rocks.length);
      for (const r of s.rocks) top = Math.min(top, r.y - s.lava);
    }
    expect(seen).toBeGreaterThan(0);
    // They rise about a jump or two above the lava, no more.
    expect(-top).toBeGreaterThan(60);
    expect(-top).toBeLessThan(160);
  });

  it('a rock that hits knocks the hiker a few widths away, without catching them', () => {
    let s = newFloorIsLava({ tier: 4 }, ['a'], 5);
    s = tick(s, 0.05);
    const x0 = s.x;
    s = { ...s, rocks: [{ x: s.x - 3, y: s.y - 4, vx: 0, vy: -10 }], nextRock: 99 };
    s = tick(s, 1 / 120);
    expect(s.knock?.by).toBe('rock');
    expect(s.rocks).toHaveLength(0);
    for (let i = 0; i < 120 * 0.3; i++) s = tick(s, 1 / 120);
    expect(s.x - x0).toBeGreaterThan(FL.rocks.knock.dist * 0.7);
    expect(s.stage).toBe('climb');
  });

  it('once clear of the spiked ledge, the hiker can steer again', () => {
    const { s: s0, k } = spiked(4, 2);
    const l = s0.ledges[k]!;
    let t = 0;
    while (!spikesOut(l, t + 0.01)) t += 0.01;
    let s: FloorIsLavaState = {
      ...s0,
      on: k,
      x: ledgeX(l, t) + l.w * 0.75,
      y: l.y,
      turnTime: t,
      lava: l.y + 400,
    };
    s = tick(steer(s, -1), 0.01);
    for (let i = 0; i < 120 && s.knock; i++) s = tick(s, 1 / 120);
    expect(s.knock).toBeNull();
    expect(s.x).toBeGreaterThan(ledgeX(l, s.turnTime) + l.w);
    // Holding left now slows it and turns it back.
    for (let i = 0; i < 30; i++) s = tick(s, 1 / 120);
    expect(s.vx).toBeLessThan(0);
  });

  it('the bot still reaches the rim at Tier III and IV most of the time', () => {
    for (const tier of [3, 4] as const) {
      let rim = 0;
      for (let seed = 1; seed <= 10; seed++)
        rim += result(playBot(newFloorIsLava({ tier }, ['a'], seed), seed)).safe.length;
      expect(rim, `Tier ${tier}`).toBeGreaterThanOrEqual(7);
    }
  });
});
