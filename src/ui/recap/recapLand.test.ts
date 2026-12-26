/**
 * The recap's maps (97-co-op-changes.md, section 2): drawn ahead of it, from
 * the same requests as the recap's own, and never blank for want of the
 * tiles the party visited.
 */
import { describe, expect, it, vi } from 'vitest';
import { MAP_STYLE } from '../../config/mapStyle';
import { STARTING_PARTY } from '../../content/characters';
import { createGame, sectionOfRecord, type GameState } from '../../engine';
import { beforeTheEnd, reachTheEnd } from '../../engine/test/fixtures';
import { playHike } from '../../playthrough/hike';
import { planOf } from '../../playthrough/plan';
import { recapRules } from '../../playthrough/rules';
import { recapLand, recapLands, recapSoon } from './recapLand';
import { recapPlan } from './recapPlan';

vi.mock('../map/illustrated/device', () => ({ landCellUnits: () => 2, landScale: () => 2 }));

const hike = (): GameState => createGame({ seed: 5, hikers: STARTING_PARTY, difficulty: 'hard' });

/** The last state of a hike the bot plays, for this kind. */
function lastOf(kind: 'pass' | 'serpentine' | 'medium', from: number): GameState {
  let last: GameState | undefined;
  playHike(from, planOf(from, kind), (_b, _a, after) => (last = after));
  return last!;
}

describe('97 §2: the recap’s maps', () => {
  it('are asked for as the recap asks, from the section’s start to the hike’s end', () => {
    const start = hike();
    const early = recapLands(start.trail!, start.seed);
    const s = lastOf('pass', 11);
    const lands = recapLands(s.trail!, s.seed);
    const party = s.hikers.map((h) => ({ id: h.id, name: h.name, color: '#000' }));
    const plan = recapPlan(s.trail!, party, { seed: s.seed, biomes: 3, day: s.day });
    expect(lands.map((l) => l.key)).toEqual(
      plan.cards.slice(0, lands.length).map((c) => recapLand(c, s.seed).key),
    );
    // Walking the section doesn't change its map, so an early land is still the right one.
    expect(recapLands(reachTheEnd(start).trail!, start.seed)[0]!.key).toBe(early[0]!.key);
    // One is always free to draw the maps past them.
    expect(MAP_STYLE.sideLand.keep - lands.length).toBeGreaterThanOrEqual(1);
  });

  it('start as the party nears the last checkpoint, or the hike ends', () => {
    const s = hike();
    expect(recapSoon(s, false)).toBe(false);
    // Near the end of the first biome: not yet.
    beforeTheEnd(s);
    const last = { ...s, sectionIndex: s.sectionIndex + 9 };
    expect(recapSoon({ ...s, sectionIndex: 0 }, false)).toBe(false);
    expect(recapSoon(last, false)).toBe(true);
    // A phone waits until the hike is over.
    expect(recapSoon(last, true)).toBe(false);
    expect(recapSoon({ ...last, summit: true }, true)).toBe(true);
    const old = { ...last, summit: true as const };
    delete old.trail;
    expect(recapSoon(old, false)).toBe(false);
  });

  it('have every tile the party visited, in pass and play too', () => {
    for (const kind of ['medium', 'pass', 'serpentine'] as const) {
      const s = lastOf(kind, 11);
      expect(recapRules(s)).toEqual([]);
      for (const rec of s.trail!.sections) {
        const drawn = Object.values(sectionOfRecord(rec).tiles).filter((t) => t.visited);
        expect(drawn.length).toBeGreaterThan(1);
      }
    }
    const s = lastOf('pass', 11);
    s.trail!.sections[0]!.visited = [];
    expect(recapRules(s)[0]).toContain('missing');
  });
});
