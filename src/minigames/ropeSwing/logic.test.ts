import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { POPUPS } from '../popups';
import { ropeSwingBot, tryJump } from './bot';
import {
  arc,
  arcShown,
  camTarget,
  FEET,
  landX,
  launch,
  newRopeSwing,
  power,
  press,
  release,
  result,
  ropeCount,
  ropeEnd,
  ropeGap,
  ropePoint,
  tick,
  type Rope,
  type RopeSwingState,
} from './logic';

const RW = BALANCE.minigames.ropeSwing;
const TIERS = [1, 2, 3, 4, 5] as const;

function playBot(s0: RopeSwingState, seed: number): RopeSwingState {
  let s = s0;
  const mem = {};
  const rng = seedRng(seed);
  for (let k = 0; k < 60 * 180 && !s.over; k++) {
    const move = ropeSwingBot(s, mem, rng);
    if (move === 'down') s = press(s);
    if (move === 'up') s = release(s);
    s = tick(s, 1 / 60);
  }
  return s;
}

/** A tap: pressed and let go at once (no power). */
const tap = (s: RopeSwingState) => release(press(s));

/** On rope `k` now, swinging with it. */
function hanging(s: RopeSwingState, k: number): RopeSwingState {
  const e = ropeEnd(s.ropes[k]!, s.time);
  return { ...s, stage: 'hang', rope: k, stageTime: 0, x: e.x, y: e.y };
}

describe('Rope Swing', () => {
  it('has the tier’s ropes, frayed ones only from Tier IV and never the first', () => {
    for (const tier of TIERS) {
      const s = newRopeSwing({ tier }, ['a'], tier);
      expect(s.ropes).toHaveLength(ropeCount(tier));
      expect(s.ropes.filter((r) => r.frayed)).toHaveLength(RW.tiers[tier].frayed);
      expect(s.ropes[0]!.frayed).toBe(false);
    }
  });

  it('the course is the tier’s screens long (2 to 4), with the ropes 1.5× as far apart, filling it (52, section 5)', () => {
    expect(RW.tiers[1].screens).toBe(2);
    expect(RW.tiers[5].screens).toBe(4);
    expect(ropeGap()).toBeCloseTo(RW.ropeGap * 1.5);
    let last = 0;
    for (const tier of TIERS) {
      const s = newRopeSwing({ tier }, ['a'], tier);
      expect(s.course).toBe(RW.tiers[tier].screens * RW.screen);
      for (let k = 1; k < s.ropes.length; k++)
        expect(s.ropes[k]!.x - s.ropes[k - 1]!.x).toBeCloseTo(ropeGap());
      // The landing ledge fits before the course's end; one more rope wouldn't.
      const land = s.ropes.at(-1)!.x + RW.landPast;
      expect(s.course - land).toBeGreaterThanOrEqual(RW.landRoom);
      expect(s.course - land - ropeGap()).toBeLessThan(RW.landRoom);
      // More ropes by tier.
      expect(s.ropes.length).toBeGreaterThanOrEqual(last);
      last = s.ropes.length;
    }
    expect(ropeCount(5)).toBeGreaterThan(ropeCount(1));
    // The testing tab's ropes: the course is as long as they need.
    const few = newRopeSwing({ tier: 1, ropes: 2 }, ['a'], 1);
    expect(few.ropes).toHaveLength(2);
    expect(few.course).toBe(RW.screen);
  });

  it('the power bar climbs and falls: one sweep up and down in the tier’s time (1.0 s to 0.7 s)', () => {
    expect(RW.sweepSec[1]).toBe(1.0);
    expect(RW.sweepSec[5]).toBe(0.7);
    for (const tier of TIERS) {
      const sweep = RW.sweepSec[tier];
      const at = (t: number) => power({ tier, chargeAt: 10, time: 10 + t });
      expect(at(0)).toBeCloseTo(0);
      expect(at(sweep / 4)).toBeCloseTo(0.5);
      expect(at(sweep / 2)).toBeCloseTo(1);
      expect(at((sweep * 3) / 4)).toBeCloseTo(0.5);
      expect(at(sweep)).toBeCloseTo(0);
      expect(at(sweep * 1.5)).toBeCloseTo(1);
    }
    // Not holding: no bar.
    expect(power({ tier: 1, chargeAt: null, time: 3 })).toBe(0);
  });

  it('holding starts the bar only on the ledge or a rope; letting go jumps', () => {
    let s = newRopeSwing({ tier: 1 }, ['a'], 5);
    expect(release(s)).toBe(s);
    s = press(s);
    expect(s.chargeAt).toBe(s.time);
    expect(press(s)).toBe(s);
    s = tick(s, 0.2);
    expect(s.stage).toBe('ledge');
    s = release(s);
    expect(s.stage).toBe('flight');
    expect(s.chargeAt).toBeNull();
    // In the air, a press doesn't start the bar…
    const air = press(s);
    expect(air.chargeAt).toBeNull();
    expect(air.held).toBe(true);
    // …and letting go there does nothing but let go.
    expect(release(air).stage).toBe('flight');
    expect(release(air).held).toBe(false);
  });

  it('a hold that started in the air starts the bar on the grab', () => {
    let s = newRopeSwing({ tier: 1 }, ['a'], 2);
    for (let k = 0; k < 600 && tryJump(s) !== 0; k++) s = tick(s, 1 / 60);
    s = tap(s);
    // Pressed mid-flight and kept held.
    for (let k = 0; k < 6; k++) s = tick(s, 1 / 60);
    s = press(s);
    expect(s.stage).toBe('flight');
    for (let k = 0; k < 120 && s.stage === 'flight'; k++) s = tick(s, 1 / 60);
    expect(s.stage).toBe('hang');
    s = tick(s, 1 / 60);
    expect(s.chargeAt).not.toBeNull();
    expect(power(tick(s, 0.2))).toBeGreaterThan(0);
    // Letting go now jumps off the rope.
    expect(release(s).stage).toBe('flight');
    // A hold from before the turn began starts the bar when it does.
    const early = press({ ...newRopeSwing({ tier: 1 }, ['a'], 2), stage: 'flight' as const });
    const back = tick({ ...early, stage: 'ledge' as const }, 1 / 60);
    expect(back.chargeAt).not.toBeNull();
  });

  it('a long jump past the landing ledge drops onto it: the course’s end is a wall', () => {
    const s0 = newRopeSwing({ tier: 1 }, ['a'], 3);
    const land = landX(s0);
    // Flying fast over the ledge, high above it.
    let s: RopeSwingState = {
      ...s0,
      stage: 'flight',
      x: land + 10,
      y: RW.ledgeY - FEET - 40,
      vx: 400,
      vy: -60,
    };
    for (let k = 0; k < 600 && s.stage === 'flight'; k++) {
      s = tick(s, 1 / 60);
      expect(s.x).toBeLessThanOrEqual(s.course - RW.farWall);
    }
    expect(s.stage).toBe('landed');
    // Every full-power let-go from the last rope that flies on over the ledge lands on it.
    let overs = 0;
    for (const tier of TIERS) {
      const base = newRopeSwing({ tier }, ['a'], tier);
      const last = base.ropes.length - 1;
      for (let t = 0; t < 2.5; t += 0.05) {
        const on = hanging({ ...base, time: t, wind: 0 }, last);
        let f = release({ ...on, chargeAt: t - RW.sweepSec[tier] / 2 });
        let over = false;
        for (let k = 0; k < 600 && f.stage === 'flight'; k++) {
          f = tick({ ...f, wind: 0, gustUntil: Infinity }, 1 / 60);
          if (f.vx > 0 && f.x >= landX(f) && f.y + FEET < RW.ledgeY) over = true;
        }
        if (over) expect(f.stage, `Tier ${tier} at ${t.toFixed(2)} s`).toBe('landed');
        if (over) overs++;
      }
    }
    expect(overs).toBeGreaterThan(20);
  });

  it('power adds to the launch, the way the hiker is going: off the ledge and off a rope', () => {
    const s = newRopeSwing({ tier: 1 }, ['a'], 6);
    const base = launch(s, 0);
    expect(base).toEqual({ vx: RW.jump.vx, vy: RW.jump.vy });
    const full = launch(s, 1);
    expect(Math.hypot(full.vx, full.vy) - Math.hypot(base.vx, base.vy)).toBeCloseTo(RW.boost);
    expect(full.vx / full.vy).toBeCloseTo(base.vx / base.vy);
    // On a rope swinging forward, power flies further forward.
    let r = hanging(s, 0);
    for (let k = 0; k < 300 && ropeEnd(r.ropes[0]!, r.time).vx < 40; k++)
      r = hanging(tick(r, 1 / 60), 0);
    const e = ropeEnd(r.ropes[0]!, r.time);
    const slow = launch(r, 0);
    const fast = launch(r, 1);
    expect(slow.vx).toBeCloseTo(e.vx * RW.letGoBoost);
    expect(fast.vx).toBeGreaterThan(slow.vx);
    expect(Math.hypot(fast.vx, fast.vy) - Math.hypot(slow.vx, slow.vy)).toBeCloseTo(RW.boost);
    // Letting go at the bar's top uses it all.
    const held = { ...r, chargeAt: r.time - RW.sweepSec[1] / 2 };
    const out = release(held);
    expect(out.vx).toBeCloseTo(fast.vx);
    expect(out.vy).toBeCloseTo(fast.vy);
  });

  it('a tap still jumps, with almost no power, as before', () => {
    const s = newRopeSwing({ tier: 1 }, ['a'], 7);
    const t = tap(s);
    expect(t.stage).toBe('flight');
    expect(t.vx).toBeCloseTo(RW.jump.vx);
    expect(t.vy).toBeCloseTo(RW.jump.vy);
    // A short tap (a twentieth of a second) adds only a little.
    const quick = release(tick(press(s), 0.05));
    expect(Math.hypot(quick.vx, quick.vy) - Math.hypot(RW.jump.vx, RW.jump.vy)).toBeLessThan(
      RW.boost * 0.15,
    );
  });

  it('the landing arc follows the bar’s power', () => {
    const s = newRopeSwing({ tier: 1 }, ['a'], 8);
    const none = arc(s);
    const full = arc({ ...s, chargeAt: s.time - RW.sweepSec[1] / 2 });
    expect(full[5]!.x).toBeGreaterThan(none[5]!.x);
  });

  it('the camera follows the hiker a third of the way in, and stops at the course’s ends', () => {
    const s = newRopeSwing({ tier: 3 }, ['a'], 9);
    expect(s.camX).toBe(0);
    // At the start: the left end.
    expect(camTarget(s)).toBe(0);
    // In the middle: the hiker a third of the way in.
    const mid = { ...s, x: s.course / 2 };
    expect(camTarget(mid)).toBeCloseTo(s.course / 2 - RW.screen / 3);
    // At the far end: it stops with the course's end at the screen's right.
    expect(camTarget({ ...s, x: s.course - 5 })).toBe(s.course - RW.screen);
    // It eases toward a hiker standing still, never past, and gets there.
    const target = camTarget(mid);
    const once = tick(mid, 1 / 60);
    expect(once.camX).toBeGreaterThan(0);
    expect(once.camX).toBeLessThan(target);
    let e: RopeSwingState = mid;
    for (let k = 0; k < 120; k++) e = tick(e, 1 / 60);
    expect(e.camX).toBeCloseTo(target, 0);
    // A swinging hiker: it keeps up (a little behind).
    let h = hanging({ ...e, camX: camTarget(hanging(e, 4)) }, 4);
    for (let k = 0; k < 120; k++) {
      h = tick(h, 1 / 60);
      expect(Math.abs(h.camX - camTarget(h))).toBeLessThan(RW.screen / 6);
    }
  });

  it('the next hiker starts with the camera at the start', () => {
    let s = newRopeSwing({ tier: 3 }, ['a', 'b'], 9);
    s = { ...s, stage: 'flight', x: s.course / 2, y: RW.riverY + 1, camX: s.course / 2 };
    for (let k = 0; k < 600 && s.turns.at === 0; k++) s = tick(s, 1 / 60);
    expect(s.turns.at).toBe(1);
    expect(s.camX).toBeLessThan(1);
  });

  it('jumping at a bad moment falls in: the hiker fails and goes back', () => {
    let s = newRopeSwing({ tier: 1 }, ['a'], 1);
    // Wait for a moment the jump misses, then jump.
    for (let k = 0; k < 600 && tryJump(s) !== 'fell'; k++) s = tick(s, 1 / 60);
    s = tap(s);
    for (let k = 0; k < 600 && !s.over; k++) s = tick(s, 1 / 60);
    expect(result(s).passing?.goBack).toEqual(['a']);
  });

  it('a rope end within reach is grabbed, and the hiker swings with it', () => {
    let s = newRopeSwing({ tier: 1 }, ['a'], 2);
    for (let k = 0; k < 600 && tryJump(s) !== 0; k++) s = tick(s, 1 / 60);
    s = tap(s);
    for (let k = 0; k < 120 && s.stage === 'flight'; k++) s = tick(s, 1 / 60);
    expect(s.stage).toBe('hang');
    s = tick(s, 0.2);
    const e = ropeEnd(s.ropes[0]!, s.time);
    expect(Math.hypot(e.x - s.x, e.y - s.y)).toBeLessThan(0.01);
  });

  it('the landing arc shows on every rope at Tier I, the first only at Tier II, never from Tier III', () => {
    const one = newRopeSwing({ tier: 1 }, ['a'], 3);
    expect(arcShown(one)).toBe(true);
    expect(arc(one).length).toBeGreaterThan(5);
    expect(arcShown(newRopeSwing({ tier: 3 }, ['a'], 3))).toBe(false);
  });

  it('a frayed rope snaps soon after it’s grabbed, and the power bar stops', () => {
    let s = newRopeSwing({ tier: 4 }, ['a'], 4);
    const k = s.ropes.findIndex((r) => r.frayed);
    s = press({ ...s, stage: 'hang', rope: k, stageTime: 0 });
    s = tick(s, RW.frayedSec + 0.01);
    expect(s.stage).toBe('flight');
    expect(s.snapped).toContain(k);
    expect(s.chargeAt).toBeNull();
  });

  it('the bot gets across at Tier I nine times in ten, and often at Tier V', () => {
    let across = 0;
    for (let seed = 1; seed <= 20; seed++)
      across += result(playBot(newRopeSwing({ tier: 1 }, ['a'], seed), seed)).safe.length;
    expect(across).toBeGreaterThanOrEqual(18);
    let hard = 0;
    for (let seed = 1; seed <= 20; seed++)
      hard += result(playBot(newRopeSwing({ tier: 5 }, ['a'], seed), seed)).safe.length;
    expect(hard).toBeGreaterThanOrEqual(8);
  });
});

describe('57 §3: grab anywhere, red tops', () => {
  /** A rope hanging still, straight down from x. */
  const still = (x: number, length = 70): Rope => ({
    x,
    length,
    periodSec: 2,
    swing: 0,
    phase: 0,
    frayed: false,
  });
  /** In flight with these ropes, the hands at a spot, moving so. */
  function flying(
    tier: 1 | 2 | 3 | 4 | 5,
    ropes: Rope[],
    at: { x: number; y: number },
    v = { vx: 0, vy: 0 },
  ): RopeSwingState {
    const s = newRopeSwing({ tier }, ['a'], 1);
    // Past the hand-off, no wind.
    const go = tick(s, 2);
    return { ...go, ropes, stage: 'flight', stageTime: 0, ...at, ...v, wind: 0, gustUntil: 99 };
  }
  const run = (s0: RopeSwingState, sec: number, until?: (s: RopeSwingState) => boolean) => {
    let s = s0;
    for (let k = 0; k < Math.round(sec * 60) && !(until?.(s) ?? false); k++) s = tick(s, 1 / 60);
    return s;
  };

  it('at Tier I, hands passing 6 from a rope’s middle grab it, and the hiker slides down to the knot', () => {
    const rope = still(200);
    const mid = ropePoint(rope, 0, 0.5);
    let s = flying(1, [rope], { x: mid.x - 6, y: mid.y - 10 }, { vx: 0, vy: 40 });
    s = tick(s, 1 / 60);
    expect(s.stage).toBe('slide');
    expect(s.rope).toBe(0);
    expect(s.grabT).toBeGreaterThan(0.3);
    expect(s.grabT).toBeLessThan(0.7);
    // Letting go does nothing while sliding.
    expect(release(press(s)).stage).toBe('slide');
    // Down to the knot at the slide's speed.
    const left = ((1 - s.grabT) * rope.length) / RW.slideSpeed;
    s = run(s, left + 0.1);
    expect(s.stage).toBe('hang');
    const e = ropeEnd(rope, s.time);
    expect(Math.hypot(e.x - s.x, e.y - s.y)).toBeLessThan(0.01);
  });

  it('the knot still grabs from its own reach (13)', () => {
    const rope = still(200);
    const e = ropeEnd(rope, 0);
    const s = tick(flying(1, [rope], { x: e.x + 12, y: e.y }), 1 / 60);
    expect(s.stage).toBe('hang');
    expect(s.grabT).toBe(1);
  });

  it('red tops from Tier III only: 0.35, 0.45, 0.55', () => {
    expect([1, 2, 3, 4, 5].map((t) => RW.tiers[t as 1].red)).toEqual([0, 0, 0.35, 0.45, 0.55]);
    // At Tier I, a grab near the top slides.
    const rope = still(200);
    const top = ropePoint(rope, 0, 0.2);
    const s = tick(flying(1, [rope], { x: top.x - 6, y: top.y }), 1 / 60);
    expect(s.stage).toBe('slide');
  });

  it('at Tier III, a grab at t 0.2 slips and the hiker falls; at t 0.6, slides', () => {
    const rope = still(200);
    const high = ropePoint(rope, 0, 0.2);
    let s = tick(flying(3, [rope], { x: high.x - 5, y: high.y }), 1 / 60);
    expect(s.stage).toBe('slip');
    expect(s.grabT).toBeCloseTo(0.2, 1);
    // It holds a moment, then drops from there with no push.
    s = run(s, RW.slipSec + 0.02, (x) => x.stage !== 'slip');
    expect(s.stage).toBe('flight');
    expect(s.slipped).toBe(true);
    expect(s.vx).toBe(0);
    s = run(s, 3, (x) => x.stage === 'fell');
    expect(s.stage).toBe('fell');
    expect(s.outcomes).toEqual({ a: 'fell' });
    const low = ropePoint(rope, 0, 0.6);
    const ok = tick(flying(3, [rope], { x: low.x - 5, y: low.y }), 1 / 60);
    expect(ok.stage).toBe('slide');
  });

  it('a slip that lands back on the start ledge can grab on the next jump', () => {
    // Coming down onto the start ledge after a red-top slip (a gust pushed them back).
    const rope = still(200);
    const at = { x: RW.startEdge - 10, y: RW.ledgeY - FEET - 2 };
    const s = tick({ ...flying(4, [rope], at, { vx: 0, vy: 120 }), slipped: true }, 1 / 60);
    expect(s.stage).toBe('ledge');
    expect(s.slipped).toBe(false);
  });

  it('a red-top grab can’t then grab another rope on the way down', () => {
    // The second rope hangs 6 to the right of where the first one's red top drops the hiker.
    const first = still(200);
    const second = still(206);
    const high = ropePoint(first, 0, 0.2);
    let s = tick(flying(4, [first, second], { x: high.x - 5, y: high.y }), 1 / 60);
    expect(s.stage).toBe('slip');
    expect(s.rope).toBe(0);
    s = run(s, 4, (x) => x.stage === 'fell');
    expect(s.stage).toBe('fell');
    expect(s.rope).toBe(0);
  });

  it('the bot aims below the red: its jumps never slip', () => {
    for (const tier of [3, 5] as const)
      for (let seed = 1; seed <= 6; seed++) {
        let s = newRopeSwing({ tier }, ['a'], seed);
        const mem = {};
        const rng = seedRng(seed);
        let slips = 0;
        for (let k = 0; k < 60 * 60 && !s.over; k++) {
          const move = ropeSwingBot(s, mem, rng);
          if (move === 'down') s = press(s);
          if (move === 'up') s = release(s);
          const was = s.stage;
          s = tick(s, 1 / 60);
          if (s.stage === 'slip' && was !== 'slip') slips++;
        }
        expect(slips, `tier ${tier} seed ${seed}`).toBe(0);
      }
  });

  it('the pop-up: grab anywhere at Tiers I–II; don’t grab the red from Tier III', () => {
    const lines = (tier: number) =>
      POPUPS.ropeSwing!.rules({ tier }).map((r) => [
        r.text.map((p) => p.text).join(''),
        r.when ?? '',
      ]);
    for (const tier of [1, 2])
      expect(lines(tier)).toContainEqual([
        'Grab a rope anywhere and you slide down to the knot.',
        'TIERS I AND II',
      ]);
    for (const tier of [3, 4, 5]) {
      expect(lines(tier)).toContainEqual([
        'Don’t grab the red: you’ll slip and fall.',
        'TIER III AND UP',
      ]);
      expect(lines(tier).some(([t]) => t!.includes('anywhere'))).toBe(false);
    }
    // The red part is the red phrase.
    const red = POPUPS.ropeSwing!.rules({ tier: 3 })[0]!.text.find((p) => p.red);
    expect(red?.text).toBe('Don’t grab the red:');
  });
});
