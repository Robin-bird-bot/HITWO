import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { floorIsLavaBot } from './bot';
import {
  handOf,
  jump,
  ledgeX,
  newFloorIsLava,
  result,
  spikeHeight,
  spikesOut,
  steer,
  thrownAt,
  throwRock,
  throwToward,
  tick,
  type FloorIsLavaState,
  type Foe,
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
    else if (a && 'throw' in a) s = throwRock(s, a.throw);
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

describe('Floor Is Lava, Dec 6 evening: rocks to throw, and things to throw them at (52, section 6)', () => {
  const TH = FL.throwing;
  const FO = FL.foes;

  /** Climbing, past the hand-off, with the lava far below and no foes unless given. */
  function climbing(tier: 1 | 2 | 3 | 4 | 5, seed = 1, foes: Foe[] = []): FloorIsLavaState {
    let s = newFloorIsLava({ tier }, ['a'], seed);
    for (let i = 0; i < 600 && !playingNow(s); i++) s = tick(s, 1 / 120);
    return { ...s, foes, lava: s.y + 400, nextEmber: 99, nextCrow: 99, nextRock: 99 };
  }
  const bat = (x: number, y: number, health = 1): Foe => ({
    kind: 'bat',
    x,
    y,
    vx: 0,
    health,
    hitAt: -9,
  });

  it('the spec’s numbers: range 140, a 0.8 s cooldown, and the tier table', () => {
    expect(TH.range).toBe(140);
    expect(TH.cooldownSec).toBe(0.8);
    expect([2, 3, 4, 5].map((t) => FO.tiers[t as 2].bats)).toEqual([2, 3, 3, 4]);
    expect([2, 3, 4, 5].map((t) => FO.tiers[t as 2].emberSec)).toEqual([0, 12, 10, 8]);
    expect([2, 3, 4, 5].map((t) => FO.tiers[t as 2].crowSec)).toEqual([0, 0, 14, 10]);
    expect([2, 3, 4, 5].map((t) => FO.tiers[t as 2].health)).toEqual([1, 1, 2, 3]);
  });

  it('E throws a rock on an arc through the pointer when it’s in range', () => {
    const s = climbing(2);
    const hand = handOf(s);
    for (const aim of [
      { x: hand.x + 60, y: hand.y - 50 },
      { x: hand.x - 90, y: hand.y - 20 },
      { x: hand.x + 30, y: hand.y + 40 },
    ]) {
      const out = throwRock(s, aim);
      expect(out.thrown).toHaveLength(1);
      const r = out.thrown[0]!;
      const { sec } = throwToward(s, aim);
      const p = thrownAt(r, sec);
      expect(p.x).toBeCloseTo(aim.x, 5);
      expect(p.y).toBeCloseTo(aim.y, 5);
    }
  });

  it('out of range, it goes as far as a throw goes toward the pointer', () => {
    const s = climbing(2);
    const hand = handOf(s);
    const far = { x: hand.x + 300, y: hand.y - 400 };
    const t = throwToward(s, far);
    expect(Math.hypot(t.aim.x - hand.x, t.aim.y - hand.y)).toBeCloseTo(TH.range);
    // On the line toward the pointer.
    expect((t.aim.x - hand.x) / (t.aim.y - hand.y)).toBeCloseTo(300 / -400);
    const r = throwRock(s, far).thrown[0]!;
    const p = thrownAt(r, t.sec);
    expect(p.x).toBeCloseTo(t.aim.x, 5);
    expect(p.y).toBeCloseTo(t.aim.y, 5);
  });

  it('the cooldown: one rock every 0.8 s, as many as you like', () => {
    let s = climbing(2);
    const aim = { x: s.x + 40, y: s.y - 60 };
    s = throwRock(s, aim);
    expect(s.thrown).toHaveLength(1);
    expect(throwRock(s, aim)).toBe(s);
    s = tick(s, TH.cooldownSec - 0.05);
    expect(throwRock(s, aim)).toBe(s);
    s = tick(s, 0.06);
    s = throwRock(s, aim);
    expect(s.thrown.length).toBeGreaterThanOrEqual(1);
    expect(s.throwAt).toBeCloseTo(s.turnTime + TH.cooldownSec);
  });

  it('thrown rocks fall away and never hurt the hiker', () => {
    let s = climbing(2);
    // Straight up: it comes back down past the hiker.
    s = throwRock(s, { x: s.x, y: s.y - 100 });
    const before = { stage: s.stage, knock: s.knock };
    for (let i = 0; i < 120 * TH.fallSec + 10; i++) s = tick(s, 1 / 120);
    expect(s.thrown).toHaveLength(0);
    expect(s.stage).toBe(before.stage);
    expect(s.knock?.by).not.toBe('rock');
  });

  it('nothing from Tier I: no throwing, no bats, embers or crows', () => {
    let s = newFloorIsLava({ tier: 1 }, ['a'], 1);
    expect(s.foes).toHaveLength(0);
    for (let i = 0; i < 600 && !playingNow(s); i++) s = tick(s, 1 / 120);
    expect(throwRock(s, { x: s.x + 30, y: s.y - 30 })).toBe(s);
    s = { ...s, lava: s.y + 9999 };
    for (let i = 0; i < 120 * 30; i++) s = { ...tick(s, 1 / 120), lava: s.y + 9999 };
    expect(s.foes).toHaveLength(0);
  });

  it('bats by tier, with the tier’s health, at set heights up the climb (the same for the next hiker after a fail)', () => {
    for (const tier of [2, 3, 4, 5] as const) {
      const s = newFloorIsLava({ tier }, ['a', 'b'], 7);
      expect(s.foes.filter((f) => f.kind === 'bat')).toHaveLength(FO.tiers[tier].bats);
      for (const f of s.foes) {
        expect(f.health).toBe(FO.tiers[tier].health);
        expect(f.y).toBeGreaterThan(0);
        expect(f.y).toBeLessThan(s.height);
      }
      // Seeded: the same seed, the same bats.
      expect(newFloorIsLava({ tier }, ['a', 'b'], 7).foes).toEqual(s.foes);
    }
  });

  it('a bat flaps left and right at its height, between the walls', () => {
    const s0 = newFloorIsLava({ tier: 2 }, ['a'], 3);
    let s: FloorIsLavaState = { ...s0, y: -999, lava: 99999, on: 0 };
    const y = s.foes[0]!.y;
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = 0; i < 120 * 20; i++) {
      s = { ...tick(s, 1 / 120), y: -999, vy: 0, on: 0, lava: 99999 };
      const b = s.foes[0]!;
      expect(b.y).toBe(y);
      lo = Math.min(lo, b.x);
      hi = Math.max(hi, b.x);
    }
    expect(lo).toBeLessThanOrEqual(FL.left + FO.r + 1);
    expect(hi).toBeGreaterThanOrEqual(FL.left + FL.width - FO.r - 1);
  });

  it('embers float up from the lava from Tier III, crows dive from above from Tier IV, on their waits', () => {
    const count = (tier: 2 | 3 | 4 | 5, sec: number) => {
      let s = climbing(tier, 2);
      s = { ...s, foes: [], nextEmber: FO.tiers[tier].emberSec * FO.firstShare };
      s = { ...s, nextCrow: FO.tiers[tier].crowSec * FO.firstShare, turnTime: 0 };
      const seen = { ember: 0, crow: 0 };
      for (let i = 0; i < 120 * sec; i++) {
        const before = s.foes.length;
        s = { ...tick(s, 1 / 120), lava: s.y + 400, y: s.y, vy: 0, on: s.on };
        if (s.foes.length > before) seen[s.foes.at(-1)!.kind as 'ember' | 'crow'] += 1;
        // Keep them off the hiker.
        s = { ...s, touchedAt: s.turnTime };
      }
      return { seen, s };
    };
    expect(count(2, 30).seen).toEqual({ ember: 0, crow: 0 });
    // Tier III: at 6 s, then every 12 s: 6 and 18 in 20 s.
    expect(count(3, 20).seen).toEqual({ ember: 2, crow: 0 });
    // Tier V: embers at 4, 12, 20; crows at 5, 15.
    const five = count(5, 21);
    expect(five.seen).toEqual({ ember: 3, crow: 2 });
    for (const f of five.s.foes) expect(f.health).toBe(FO.tiers[5].health);
  });

  it('embers and crows head for the hiker', () => {
    const s = climbing(4, 1, [
      { kind: 'ember', x: 60, y: 0, vx: 0, health: 2, hitAt: -9 },
      { kind: 'crow', x: 250, y: 0, vx: 0, health: 2, hitAt: -9 },
    ]);
    const placed = {
      ...s,
      foes: s.foes.map((f) => ({ ...f, y: f.kind === 'ember' ? s.y + 80 : s.y - 120 })),
    };
    const next = tick(placed, 0.25);
    const d = (f: Foe) => Math.hypot(f.x - next.x, f.y - (next.y - FL.hikerH / 2));
    const d0 = (f: Foe) => Math.hypot(f.x - placed.x, f.y - (placed.y - FL.hikerH / 2));
    for (let k = 0; k < 2; k++) expect(d(next.foes[k]!)).toBeLessThan(d0(placed.foes[k]!));
  });

  it('a rock hit takes 1 health; at 0 the foe poofs away for good', () => {
    const s = climbing(4);
    const target = bat(s.x + 50, s.y - 60, 2);
    let t = throwRock({ ...s, foes: [target] }, { x: target.x, y: target.y });
    for (let i = 0; i < 240 && t.foes[0]?.health === 2; i++) t = tick(t, 1 / 120);
    expect(t.foes[0]!.health).toBe(1);
    expect(t.foes[0]!.hitAt).toBeCloseTo(t.turnTime, 1);
    expect(t.hits).toBe(1);
    expect(t.thrown).toHaveLength(0);
    // Again, after the cooldown: gone, with a poof.
    t = { ...t, throwAt: 0, foes: [{ ...t.foes[0]!, x: target.x, y: target.y }] };
    t = throwRock(t, { x: target.x, y: target.y });
    for (let i = 0; i < 240 && t.foes.length; i++) t = tick(t, 1 / 120);
    expect(t.foes).toHaveLength(0);
    expect(t.poofs).toHaveLength(1);
  });

  it('touching one knocks the hiker a few widths away, and costs nothing else', () => {
    const s = climbing(2);
    const x0 = s.x;
    let t = tick({ ...s, foes: [bat(s.x - 3, s.y - 6)] }, 1 / 120);
    expect(t.knock?.by).toBe('foe');
    expect(t.touchedAt).toBeCloseTo(t.turnTime);
    // Still there, still climbing.
    expect(t.foes).toHaveLength(1);
    expect(t.stage).toBe('climb');
    for (let i = 0; i < 120 * FL.rocks.knock.sec; i++) t = tick(t, 1 / 120);
    expect(t.x - x0).toBeGreaterThan(FL.rocks.knock.dist * 0.7);
    // Not knocked again at once.
    const again = tick({ ...t, foes: [bat(t.x, t.y - 6)], knock: null }, 1 / 120);
    expect(again.touchedAt).toBe(t.touchedAt);
  });

  it('the bot throws at the nearest foe in range, and still reaches the rim at Tier II', () => {
    const s = climbing(2, 1, [bat(0, 0)]);
    const near = { ...s, foes: [bat(s.x + 200, s.y - 30), bat(s.x + 40, s.y - 50)] };
    const a = floorIsLavaBot(near, {}, seedRng(1));
    expect(a && typeof a === 'object' && 'throw' in a).toBe(true);
    // Out of range: no throw.
    const far = { ...s, foes: [bat(s.x + 200, s.y - 200)] };
    const b = floorIsLavaBot(far, {}, seedRng(1));
    expect(b && typeof b === 'object' && 'throw' in b).toBe(false);
    let rim = 0;
    for (let seed = 1; seed <= 10; seed++)
      rim += result(playBot(newFloorIsLava({ tier: 2 }, ['a'], seed), seed)).safe.length;
    expect(rim).toBeGreaterThanOrEqual(9);
  });
});

describe('Floor Is Lava, after review (52, section 6)', () => {
  const TH = FL.throwing;
  const FO = FL.foes;
  function climbing(tier: 1 | 2 | 3 | 4 | 5, seed = 1, foes: Foe[] = []): FloorIsLavaState {
    let s = newFloorIsLava({ tier }, ['a'], seed);
    for (let i = 0; i < 600 && !playingNow(s); i++) s = tick(s, 1 / 120);
    return { ...s, foes, lava: s.y + 400, nextEmber: 99, nextCrow: 99, nextRock: 99 };
  }

  it('foes move whether or not the tier throws (a bat at Tier I still flaps)', () => {
    const s = climbing(1, 1, [
      { kind: 'bat', x: FL.left + 40, y: -999, vx: FO.bat.speed, health: 1, hitAt: -9 },
    ]);
    const next = tick(s, 0.25);
    expect(next.foes[0]!.x).toBeGreaterThan(FL.left + 40);
  });

  it('crows come from the rim, wherever the hiker is', () => {
    let s = climbing(5, 3);
    s = { ...s, nextCrow: 0 };
    s = tick(s, 1 / 120);
    const crow = s.foes.find((f) => f.kind === 'crow')!;
    expect(crow).toBeDefined();
    expect(crow.y).toBeLessThanOrEqual(FO.crow.top + 1);
    expect(s.y).toBeGreaterThan(FO.crow.top + 100);
  });

  it('after a touch the foes there rest, but an ember that comes during the rest floats up at once', () => {
    let s = climbing(3, 2);
    s = { ...s, touchedAt: s.turnTime, nextEmber: s.turnTime };
    s = tick(s, 1 / 120);
    const ember = s.foes.find((f) => f.kind === 'ember')!;
    const y0 = ember.y;
    const old = {
      kind: 'ember' as const,
      x: FL.left + 10,
      y: s.y + 60,
      vx: 0,
      health: 1,
      hitAt: -9,
    };
    s = { ...s, foes: [...s.foes, old] };
    s = tick(s, 0.1);
    expect(s.foes.find((f) => f.bornAt !== undefined)!.y).toBeLessThan(y0);
    // The one from before the touch is still resting.
    expect(s.foes.find((f) => f.bornAt === undefined)!.y).toBe(old.y);
  });

  it('a rock thrown at a wall drops down it, inside the walls', () => {
    let s = climbing(2, 1);
    s = throwRock(s, { x: FL.left - 200, y: s.y - 40 });
    expect(s.thrown).toHaveLength(1);
    let dropped = false;
    for (let i = 0; i < 240 && s.thrown.length; i++) {
      s = tick(s, 1 / 120);
      for (const r of s.thrown) {
        expect(r.x).toBeGreaterThanOrEqual(FL.left);
        if (r.vx === 0) dropped = true;
      }
    }
    expect(dropped).toBe(true);
  });

  it('the bats’ spread and the no-pointer throw live in balance.ts', () => {
    expect(FO.bat.jitter).toBe(0.5);
    const s = climbing(2, 1);
    const t = throwToward(s, null);
    expect(t.aim.y).toBeCloseTo(handOf(s).y - TH.range * TH.noAim);
  });
});

describe('Floor Is Lava: new ledges after a pass (57 §6)', () => {
  /** On the rim (or caught), then the hand-off, until the next hiker climbs. */
  function nextClimb(s0: FloorIsLavaState, how: 'rim' | 'caught'): FloorIsLavaState {
    let s: FloorIsLavaState = {
      ...s0,
      stage: how,
      stageTime: 0,
      outcomes: { ...s0.outcomes, [s0.turns.order[s0.turns.at]!]: how },
    };
    const at = s.turns.at;
    for (let k = 0; k < 120 * 10 && !(s.turns.at > at && playingNow(s)); k++) s = tick(s, 1 / 120);
    return s;
  }

  it('after a pass the next hiker climbs new ledges, with new bats', () => {
    for (const tier of [1, 3, 5] as const)
      for (let seed = 1; seed <= 5; seed++) {
        let s = newFloorIsLava({ tier }, ['a', 'b'], seed);
        for (let k = 0; k < 600 && !playingNow(s); k++) s = tick(s, 1 / 120);
        const next = nextClimb(s, 'rim');
        expect(next.turns.at).toBe(1);
        expect(next.ledges).not.toEqual(s.ledges);
        if (tier > 1) expect(next.batsAt).not.toEqual(s.batsAt);
        // Still from the base to the rim, each within a jump of the last.
        expect(next.ledges[0]!.y).toBe(next.height);
        expect(next.ledges.at(-1)!.y).toBe(0);
        for (let k = 1; k < next.ledges.length; k++)
          expect(next.ledges[k - 1]!.y - next.ledges[k]!.y).toBeLessThanOrEqual(
            FL.ledge.gapY[1] + 1e-9,
          );
      }
  });

  it('after a fail the next hiker climbs the same ledges', () => {
    for (const tier of [1, 3, 5] as const) {
      let s = newFloorIsLava({ tier }, ['a', 'b'], 3);
      for (let k = 0; k < 600 && !playingNow(s); k++) s = tick(s, 1 / 120);
      const next = nextClimb(s, 'caught');
      expect(next.turns.at).toBe(1);
      expect(next.ledges).toEqual(s.ledges);
      expect(next.batsAt).toEqual(s.batsAt);
    }
  });
});
