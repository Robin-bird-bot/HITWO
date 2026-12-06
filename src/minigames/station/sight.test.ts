/**
 * The light stops at walls (Dec 6, 50-gallery-mode-fixes-and-new-looks.md,
 * section 3.3): a ranger's flashlight, like the headlamp, never shows past a
 * wall, even where a wall ends beside a doorway.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { newAbandoned, tick } from '../abandonedStation/logic';
import { clearLine, lampPolygon, ringPolygon } from './sight';
import type { Plan } from './plan';

const AS = BALANCE.minigames.abandonedStation;
const BEAM = { reach: AS.ranger.sight, deg: AS.ranger.coneDeg, rays: 24 };
type Pt = { x: number; y: number };

/**
 * Points on the light's edges, between each two neighbouring rays, that are
 * behind a wall from where the light starts. A point counts only when it's
 * behind the wall by more than a hair (0.002 cells either side: some doorways
 * are seen only as a sliver).
 */
function behindWalls(plan: Plan, from: Pt, edge: readonly Pt[]): Pt[] {
  const out: Pt[] = [];
  const blocked = (z: Pt) => !clearLine(plan, from, z);
  for (let k = 0; k + 1 < edge.length; k++) {
    const a = edge[k]!;
    const b = edge[k + 1]!;
    for (const t of [0.25, 0.5, 0.75]) {
      const p = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
      const q = { x: p.x + (from.x - p.x) * 0.02, y: p.y + (from.y - p.y) * 0.02 };
      const len = Math.hypot(q.x - from.x, q.y - from.y) || 1;
      const nx = (-(q.y - from.y) / len) * 0.002;
      const ny = ((q.x - from.x) / len) * 0.002;
      if (
        blocked(q) &&
        blocked({ x: q.x + nx, y: q.y + ny }) &&
        blocked({ x: q.x - nx, y: q.y - ny })
      )
        out.push(q);
    }
  }
  return out;
}

describe('light and walls', () => {
  it("the rangers' flashlights stop at walls, beside doorways too", () => {
    let leaks = 0;
    let looked = 0;
    for (const seed of [1, 2, 3]) {
      let s = newAbandoned({ tier: 3, pool: ['wood'], rangers: 2 }, ['a'], seed);
      for (let f = 0; f < 600 && !s.over; f++) {
        s = tick(s, 1 / 30);
        for (const r of s.rangers) {
          looked++;
          leaks += behindWalls(
            s.plan,
            r.pos,
            lampPolygon(s.plan, r.pos, r.facing, BEAM).slice(1),
          ).length;
        }
      }
    }
    expect(looked).toBeGreaterThan(1000);
    expect(leaks).toBe(0);
  });

  it('the headlamp and its ring stop at walls as well', () => {
    const s = newAbandoned({ tier: 3, pool: ['wood'], rangers: 0 }, ['a'], 4);
    for (let y = 1; y < s.plan.rows - 1; y += 2) {
      for (let x = 1; x < s.plan.cols - 1; x += 3) {
        const pos = { x: x + 0.5, y: y + 0.5 };
        if (!clearLine(s.plan, pos, pos)) continue;
        for (const facing of [0, 1, 2, 3, 4, 5]) {
          expect(behindWalls(s.plan, pos, lampPolygon(s.plan, pos, facing).slice(1))).toEqual([]);
        }
        expect(behindWalls(s.plan, pos, ringPolygon(s.plan, pos))).toEqual([]);
      }
    }
  });
});
