/**
 * The light stops at walls (Dec 6, 50-gallery-mode-fixes-and-new-looks.md,
 * section 3.3): a ranger's flashlight, like the headlamp, never shows past a
 * wall, even where a wall ends beside a doorway.
 */
import { describe, expect, it } from 'vitest';
import { newAbandoned, RANGER_BEAM, rangerBeam, tick } from '../abandonedStation/logic';
import { clearLine, inPolygon, lampPolygon, ringPolygon, sightPolygon } from './sight';
import type { Plan } from './plan';

const BEAM = RANGER_BEAM;
type Pt = { x: number; y: number };

/** Whether a point is behind a wall from `from` by more than a hair (either side of it too). */
function deepBlocked(plan: Plan, from: Pt, at: Pt): boolean {
  const len = Math.hypot(at.x - from.x, at.y - from.y) || 1;
  const nx = (-(at.y - from.y) / len) * 0.01;
  const ny = ((at.x - from.x) / len) * 0.01;
  return [at, { x: at.x + nx, y: at.y + ny }, { x: at.x - nx, y: at.y - ny }].every(
    (z) => !clearLine(plan, from, z),
  );
}

/** Whether a point is in plain sight of `from` (either side of it too). */
function deepClear(plan: Plan, from: Pt, at: Pt): boolean {
  const len = Math.hypot(at.x - from.x, at.y - from.y) || 1;
  const nx = (-(at.y - from.y) / len) * 0.01;
  const ny = ((at.x - from.x) / len) * 0.01;
  return [at, { x: at.x + nx, y: at.y + ny }, { x: at.x - nx, y: at.y - ny }].every((z) =>
    clearLine(plan, from, z),
  );
}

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

  it("a ranger's beam shows only in the hiker's line of sight, never through a wall (53, section 10)", () => {
    let shown = 0;
    let cut = 0;
    let leaks = 0;
    let missing = 0;
    for (const seed of [1, 2, 3]) {
      let s = newAbandoned({ tier: 3, pool: ['wood'], rangers: 2 }, ['a'], seed);
      for (let f = 0; f < 90; f++) s = tick(s, 1 / 30);
      for (const room of s.plan.rooms) {
        // The hiker a little off the middle of each room.
        const pos = {
          x: (room.x0 + room.x1 + 1) / 2 + 0.37,
          y: (room.y0 + room.y1 + 1) / 2 + 0.21,
        };
        const sight = sightPolygon(s.plan, pos);
        for (const r of s.rangers) {
          const beam = rangerBeam(s.plan, r);
          for (let y = 0.13; y < s.plan.rows; y += 0.5) {
            for (let x = 0.29; x < s.plan.cols; x += 0.5) {
              const at = { x, y };
              if (!inPolygon(beam, at)) continue;
              const inSight = inPolygon(sight, at);
              if (inSight) shown++;
              else if (deepBlocked(s.plan, pos, at)) cut++;
              if (inSight && deepBlocked(s.plan, pos, at)) leaks++;
              if (!inSight && deepClear(s.plan, pos, at)) missing++;
            }
          }
        }
      }
    }
    // Some of the beams show, some are cut off by walls, and none shows behind one.
    expect(shown).toBeGreaterThan(100);
    expect(cut).toBeGreaterThan(100);
    expect(leaks).toBe(0);
    expect(missing).toBe(0);
  });
});
