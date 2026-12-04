import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { floorIsLavaBot } from './bot';
import { jump, newFloorIsLava, result, steer, tick, type FloorIsLavaState } from './logic';

const FL = BALANCE.minigames.floorIsLava;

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

  it('crumbling ledges from Tier II, moving ones from Tier IV', () => {
    expect(newFloorIsLava({ tier: 1 }, ['a'], 4).ledges.some((l) => l.crumbles || l.moves)).toBe(
      false,
    );
    expect(newFloorIsLava({ tier: 2 }, ['a'], 4).ledges.some((l) => l.crumbles)).toBe(true);
    expect(newFloorIsLava({ tier: 5 }, ['a'], 4).ledges.some((l) => l.moves)).toBe(true);
  });

  it('the bot reaches the rim at Tier I nine times in ten', () => {
    let rim = 0;
    for (let seed = 1; seed <= 20; seed++)
      rim += result(playBot(newFloorIsLava({ tier: 1 }, ['a'], seed), seed)).safe.length;
    expect(rim).toBeGreaterThanOrEqual(18);
  });
});
