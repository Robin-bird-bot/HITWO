import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { fixtureGame, hiker, place } from '../../engine/test/fixtures';
import { campTile, flicker, nightPools } from './nightPools';

const N = BALANCE.ui.overhaul.night;
const centers: Record<string, { x: number; y: number }> = {
  L: { x: 100, y: 100 },
  R: { x: 500, y: 100 },
  T: { x: 300, y: 400 },
  M: { x: 300, y: 250 },
};

describe('night on the map (36-phase-12b.md, section 4)', () => {
  it('gives each hiker on the map a lantern beside their token, and the party’s tile a fire', () => {
    const s = fixtureGame();
    place(s, 'ash', 'L');
    place(s, 'birch', 'L');
    place(s, 'cedar', 'R');
    hiker(s, 'dot').status = 'abandoned';
    const pools = nightPools(s.hikers, (id) => centers[id]);
    const lanterns = pools.filter((p) => p.kind === 'lantern');
    expect(lanterns.map((p) => p.key).sort()).toEqual(['ash', 'birch', 'cedar']);
    expect(lanterns.every((p) => p.r === N.lanternPx)).toBe(true);
    // Two on L sit apart, beside their tokens.
    const [a, b] = lanterns.filter((p) => p.key !== 'cedar');
    expect(a!.x).not.toBe(b!.x);
    const fire = pools.filter((p) => p.kind === 'fire');
    expect(fire).toEqual([{ key: 'fire', x: 100, y: 100, r: N.firePx, strength: 1, kind: 'fire' }]);
    expect(campTile(s.hikers)).toBe('L');
  });

  it('lights a fire wherever someone sits by it, as well as the camp’s (Phase 12c)', () => {
    const s = fixtureGame();
    place(s, 'ash', 'L');
    place(s, 'birch', 'L');
    place(s, 'cedar', 'R');
    place(s, 'dot', 'R');
    hiker(s, 'cedar').byFire = true;
    const fires = nightPools(s.hikers, (id) => centers[id])
      .filter((p) => p.kind === 'fire')
      .map((p) => [p.x, p.y]);
    expect(fires).toHaveLength(2);
    expect(fires).toContainEqual([500, 100]);
  });

  it('dims a sleeping hiker’s lantern', () => {
    const s = fixtureGame();
    hiker(s, 'ash').slept = true;
    const pools = nightPools(s.hikers, (id) => centers[id] ?? { x: 0, y: 0 });
    expect(pools.find((p) => p.key === 'ash')?.strength).toBe(N.sleepingDim);
    expect(pools.find((p) => p.key === 'birch')?.strength).toBe(1);
  });

  it('flickers within ±4 px', () => {
    for (let t = 0; t < 20; t += 0.37) {
      expect(Math.abs(flicker(t, 3))).toBeLessThanOrEqual(N.flickerPx);
    }
  });
});
