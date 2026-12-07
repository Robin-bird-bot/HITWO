/**
 * Bountiful and Train! after the Dec 7 review (53-dec-7-fixes-games-and-dodge-weather.md,
 * sections 10 and 12): a ranger only in the hiker's own light, and its beam
 * wherever the hiker can see it (Wyatt, Dec 7), BOO! still under reduced motion, the hiker's line of
 * sight kept while they stand still, and the phone Pad clear of the tracks.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { newAbandoned } from '../../../minigames/abandonedStation/logic';
import { POPUPS } from '../../../minigames/popups';
import { inPolygon, sightPolygon } from '../../../minigames/station/sight';
import trainSource from '../lanes/Train.tsx?raw';
import sceneSource from '../station/StationScene.tsx?raw';
import source from './AbandonedStation.tsx?raw';

describe('53 §10: the rangers and their beams', () => {
  it('only rangers in the hiker’s own light are drawn (Wyatt, Dec 7)', () => {
    expect(source).toContain(
      'const seen = game.rangers.filter((r) => lit(game.plan, game.pos, game.facing, r.pos));',
    );
    expect(source).toContain('{seen.map((r, k) => {');
  });

  it('every ranger’s beam shows where the hiker can see it, even with the ranger in the dark', () => {
    // All the beams go to the scene, which clips them to the hiker's line of sight.
    expect(source).toContain('lights={game.rangers.map((r) => ({');
    expect(sceneSource).toContain('const sight = lights.length ? sightPolygon(plan, pos) : null;');
    expect(sceneSource).toContain('clipPath={`url(#${sightClip})`}');
  });

  it('the line of sight is cut by walls: some open floor is in sight, some is hidden', () => {
    const plan = newAbandoned({ tier: 3, pool: ['wood'] }, ['a'], 4).plan;
    const open = (x: number, y: number) => !plan.walls[y * plan.cols + x];
    const cells: { x: number; y: number }[] = [];
    for (let y = 0; y < plan.rows; y++)
      for (let x = 0; x < plan.cols; x++) if (open(x, y)) cells.push({ x: x + 0.5, y: y + 0.5 });
    const here = cells[0]!;
    const sight = sightPolygon(plan, here);
    const seen = cells.filter((c) => inPolygon(sight, c));
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.length).toBeLessThan(cells.length);
  });

  it('the rule line says so', () => {
    const rules = POPUPS.abandonedStation!.rules({ tier: 3 });
    expect(JSON.stringify(rules)).toContain(
      'Rangers patrol with flashlights. Watch for their beams: you see a ranger only in your light.',
    );
  });

  it('BOO!’s puff and ghost stay put under reduced motion (they only fade)', () => {
    expect(source).toContain('const u = reduced ? 0 : t;');
  });

  it('the line of sight is worked out once while the hiker stands still', () => {
    const s = newAbandoned({ tier: 3, pool: ['wood'] }, ['a'], 4);
    const here = { x: s.pos.x, y: s.pos.y };
    const a = sightPolygon(s.plan, here);
    expect(sightPolygon(s.plan, { ...here })).toBe(a);
    expect(sightPolygon(s.plan, { x: here.x + 0.5, y: here.y })).not.toBe(a);
  });
});

describe('53 §12: Train!’s Pad on a phone', () => {
  it('sits below the bottom track’s trains at five tracks, where the keys’ hint was', () => {
    const T = BALANCE.minigames.train;
    const most = Math.max(...Object.values(T.tiers).map((t) => t.tracks));
    const bottom = 112 + ((most - 1) * T.trackGap) / 2;
    // A train's cars reach 6 units under the rails' line (top − 22, 28 tall).
    const y = Number(/const PAD_Y = (\d+);/.exec(trainSource)?.[1]);
    expect(y).toBeGreaterThanOrEqual(bottom + 6);
    expect(trainSource.match(/<Pad\b/g)).toHaveLength(4);
    expect(trainSource.match(/y=\{PAD_Y\}/g)).toHaveLength(4);
    expect(trainSource).toContain('hidden={phone || undefined}');
  });
});
