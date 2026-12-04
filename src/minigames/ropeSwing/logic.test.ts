import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { ropeSwingBot, tryJump } from './bot';
import {
  arc,
  arcShown,
  newRopeSwing,
  press,
  result,
  ropeEnd,
  tick,
  type RopeSwingState,
} from './logic';

const RW = BALANCE.minigames.ropeSwing;

function playBot(s0: RopeSwingState, seed: number): RopeSwingState {
  let s = s0;
  const mem = {};
  const rng = seedRng(seed);
  for (let k = 0; k < 60 * 120 && !s.over; k++) {
    if (ropeSwingBot(s, mem, rng)) s = press(s);
    s = tick(s, 1 / 60);
  }
  return s;
}

describe('Rope Swing', () => {
  it('has the tier’s ropes, frayed ones only from Tier IV and never the first', () => {
    for (const tier of [1, 2, 3, 4, 5] as const) {
      const s = newRopeSwing({ tier }, ['a'], tier);
      expect(s.ropes).toHaveLength(RW.tiers[tier].ropes);
      expect(s.ropes.filter((r) => r.frayed)).toHaveLength(RW.tiers[tier].frayed);
      expect(s.ropes[0]!.frayed).toBe(false);
    }
  });

  it('jumping at a bad moment falls in: the hiker fails and goes back', () => {
    let s = newRopeSwing({ tier: 1 }, ['a'], 1);
    // Wait for a moment the jump misses, then jump.
    for (let k = 0; k < 600 && tryJump(s) !== 'fell'; k++) s = tick(s, 1 / 60);
    s = press(s);
    for (let k = 0; k < 600 && !s.over; k++) s = tick(s, 1 / 60);
    expect(result(s).passing?.goBack).toEqual(['a']);
  });

  it('a rope end within reach is grabbed, and the hiker swings with it', () => {
    let s = newRopeSwing({ tier: 1 }, ['a'], 2);
    for (let k = 0; k < 600 && tryJump(s) !== 0; k++) s = tick(s, 1 / 60);
    s = press(s);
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

  it('a frayed rope snaps soon after it’s grabbed', () => {
    let s = newRopeSwing({ tier: 4 }, ['a'], 4);
    const k = s.ropes.findIndex((r) => r.frayed);
    s = { ...s, stage: 'hang', rope: k, stageTime: 0 };
    s = tick(s, RW.frayedSec + 0.01);
    expect(s.stage).toBe('flight');
    expect(s.snapped).toContain(k);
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
