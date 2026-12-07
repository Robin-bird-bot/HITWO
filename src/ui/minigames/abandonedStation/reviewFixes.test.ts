/**
 * Bountiful and Train! after the Dec 7 review (53-dec-7-fixes-games-and-dodge-weather.md,
 * sections 10 and 12): a ranger, and its beam, only while the ranger is in
 * the hiker's own light (Wyatt, Dec 7), BOO! still under reduced motion, the hiker's line of
 * sight kept while they stand still, and the phone Pad clear of the tracks.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { newAbandoned } from '../../../minigames/abandonedStation/logic';
import { POPUPS } from '../../../minigames/popups';
import { sightPolygon } from '../../../minigames/station/sight';
import trainSource from '../lanes/Train.tsx?raw';
import source from './AbandonedStation.tsx?raw';

describe('53 §10: the rangers and their beams', () => {
  it('only rangers in the hiker’s own light are drawn, beam and all (Wyatt, Dec 7)', () => {
    expect(source).toContain(
      'const seen = game.rangers.filter((r) => lit(game.plan, game.pos, game.facing, r.pos));',
    );
    expect(source).toContain('lights={seen.map((r) => ({');
    expect(source).toContain('{seen.map((r, k) => {');
    // Nothing else draws the rangers.
    expect(source).not.toContain('game.rangers.map(');
  });

  it('the rule line says so', () => {
    const rules = POPUPS.abandonedStation!.rules({ tier: 3 });
    expect(JSON.stringify(rules)).toContain(
      'Rangers patrol with flashlights. They show only in your light.',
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
