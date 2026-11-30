import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { fixtureGame, hiker, place } from '../../engine/test/fixtures';
import { campTile, flicker, lanternHolders, nightPools } from './nightPools';
import { run } from '../../engine/test/fixtures';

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

  it('one lantern per tile: the first there, or the leader of a group, holds it (Phase 12c)', () => {
    const s = fixtureGame();
    place(s, 'ash', 'L');
    place(s, 'birch', 'L');
    place(s, 'cedar', 'L');
    place(s, 'dot', 'R');
    // Cedar walks to M first; then Ash leads Birch there.
    let g = run(s, { type: 'move', hikerId: 'cedar', toTileId: 'M' });
    g = run(g, { type: 'moveAll', hikerId: 'ash', toTileId: 'M', bring: ['birch'] });
    const holders = lanternHolders(g.hikers, g.log);
    expect(holders.get('M')).toBe('cedar');
    expect(holders.get('R')).toBe('dot');
    const lanterns = nightPools(g.hikers, (id) => centers[id], { holders }).filter(
      (p) => p.kind === 'lantern',
    );
    expect(lanterns.map((p) => p.key).sort()).toEqual(['cedar', 'dot']);
  });

  it('a group led onto an empty tile: the leader holds the lantern', () => {
    const s = fixtureGame();
    place(s, 'ash', 'L');
    place(s, 'birch', 'L');
    const g = run(s, { type: 'moveAll', hikerId: 'birch', toTileId: 'M', bring: ['ash'] });
    expect(lanternHolders(g.hikers, g.log).get('M')).toBe('birch');
  });

  it('headlamps: a beam for every hiker on the map, and no lanterns', () => {
    const s = fixtureGame();
    const pools = nightPools(s.hikers, (id) => centers[id] ?? { x: 0, y: 0 }, { headlamps: true });
    expect(pools.filter((p) => p.kind === 'lantern')).toEqual([]);
    expect(pools.filter((p) => p.kind === 'beam')).toHaveLength(
      s.hikers.filter((h) => h.status === 'active').length,
    );
    expect(pools.every((p) => p.kind !== 'beam' || p.r === N.beamPx)).toBe(true);
  });
});
