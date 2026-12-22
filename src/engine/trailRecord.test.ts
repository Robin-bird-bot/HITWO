/**
 * The trail record (80-trail-recap-icon-costs-and-tier-v.md, sections 1.1 and
 * 1.7): what a hike keeps for its recap, and that nothing the map needs was
 * trimmed away.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import { STARTING_PARTY } from '../content/characters';
import { lineBetween } from './map';
import { isHikeOver } from './health';
import { createGame } from './newGame';
import { deserialize, serialize } from './save';
import { mapOf, sectionOfRecord } from './trailRecord';
import { fixtureGame, nextMorning, reachTheEnd, run } from './test/fixtures';
import type { Action, GameState } from './types';

const hike = (seed = 11, difficulty: 'medium' | 'blackDiamond' = 'medium'): GameState =>
  createGame({ seed, hikers: STARTING_PARTY, difficulty });

/** The first tile up from the trailhead that this hiker can walk to. */
function firstStep(s: GameState): { hikerId: string; toTileId: string; from: string } {
  const h = s.hikers[0]!;
  const line = s.section.lines.find((l) => l.a === h.tileId || l.b === h.tileId)!;
  return { hikerId: h.id, from: h.tileId, toTileId: line.a === h.tileId ? line.b : line.a };
}

describe('80 §1.1: the trail record', () => {
  it('a hike records its first section as it starts, with no moves', () => {
    const s = hike();
    expect(s.trail?.moves).toEqual([]);
    expect(s.trail?.sections).toHaveLength(1);
    expect(s.trail?.sections[0]).toEqual({
      index: 0,
      biome: s.section.biome,
      day: 1,
      map: mapOf(s.section),
    });
  });

  it('a move records who led, and a Move All who came along', () => {
    const s = hike();
    const step = firstStep(s);
    const moved = run(s, { type: 'move', hikerId: step.hikerId, toTileId: step.toTileId });
    expect(moved.trail?.moves).toEqual([
      { s: 0, day: 1, phase: 'morning', by: step.hikerId, from: step.from, to: step.toTileId },
    ]);
    const bring = [s.hikers[1]!.id, s.hikers[2]!.id];
    const all: Action = {
      type: 'moveAll',
      hikerId: step.hikerId,
      toTileId: step.toTileId,
      bring,
    };
    expect(run(s, all).trail?.moves).toEqual([
      {
        s: 0,
        day: 1,
        phase: 'morning',
        by: step.hikerId,
        from: step.from,
        to: step.toTileId,
        with: bring,
      },
    ]);
  });

  it('a hiker carried along is in `with`', () => {
    const s = fixtureGame();
    const [a, b] = s.hikers;
    a!.carrying = b!.id;
    b!.status = 'passedOut';
    b!.tileId = a!.tileId;
    const to = s.section.lines.find((l) => l.a === a!.tileId)!.b;
    const after = run(s, { type: 'move', hikerId: a!.id, toTileId: to });
    expect(after.trail?.moves.at(-1)).toMatchObject({ by: a!.id, with: [b!.id] });
  });

  it('the checkpoint fills in who walked and what was visited, and Rest & Go starts the next', () => {
    const at = reachTheEnd(hike());
    const rec = at.trail!.sections[0]!;
    const walked = at.section.lines.filter((l) => l.walkedBy);
    expect(rec.walked).toEqual(Object.fromEntries(walked.map((l) => [l.id, l.walkedBy])));
    expect(rec.visited).toEqual(
      Object.values(at.section.tiles)
        .filter((t) => t.visited)
        .map((t) => t.id),
    );
    const next = run(at, { type: 'restAndGo' });
    expect(next.trail!.sections.map((x) => x.index)).toEqual([0, 1]);
    expect(next.trail!.sections[1]).toMatchObject({
      index: 1,
      biome: next.section.biome,
      day: next.day,
    });
    expect(next.trail!.sections[1]!.map.tiles).toHaveLength(Object.keys(next.section.tiles).length);
    expect(next.trail!.sections[1]!.walked).toBeUndefined();
  });

  it('a hike that ends out on the trail fills in the section it ended on', () => {
    const s = hike();
    for (const h of s.hikers) h.status = 'passedOut';
    s.hikers[0]!.status = 'active';
    const step = firstStep(s);
    const moved = run(s, { type: 'move', hikerId: step.hikerId, toTileId: step.toTileId });
    expect(moved.trail!.sections[0]!.walked).toBeUndefined();
    const over = run(moved, {
      type: 'debug',
      op: { kind: 'setStats', hikerId: step.hikerId, stats: {}, injuries: 99 },
    });
    expect(isHikeOver(over)).toBe(true);
    const line = lineBetween(moved.section, step.from, step.toTileId)!;
    expect(over.trail!.sections[0]!.walked).toEqual({ [line.id]: step.hikerId });
    expect(over.trail!.sections[0]!.visited).toContain(step.toTileId);
  });

  it('Black Diamond keeps its areas’ bands, and Endless at most [8] sections with their moves', () => {
    let s = reachTheEnd(hike(11, 'blackDiamond'));
    expect(s.trail!.sections[0]!.bands?.map((b) => b.palette)).toEqual([
      'nightmare-ash',
      'nightmare-ember',
      'nightmare-blaze',
    ]);
    s.trail!.moves.push({
      s: 0,
      day: 1,
      phase: 'morning',
      by: s.hikers[0]!.id,
      from: 'a',
      to: 'b',
    });
    s = run(s, { type: 'keepGoing' });
    const keep = BALANCE.ui.recap.keepSections;
    for (let loop = 1; loop <= keep + 1; loop++) {
      s = nextMorning(s);
      // Nothing the night did (Frozen, an injury) keeps anyone from walking on.
      for (const h of s.hikers) Object.assign(h, { conditions: [], injuries: 0, status: 'active' });
      expect(s.trail!.sections.at(-1)!.index).toBe(loop);
      expect(s.trail!.sections.length).toBe(Math.min(keep, loop + 1));
      if (loop <= keep) s = reachTheEnd(s);
    }
    expect(s.trail!.sections[0]!.index).toBe(2);
    expect(s.trail!.sections.at(-1)!.bands).toEqual([{ fromRow: 0, palette: 'nightmare-blaze' }]);
    // The first section's move went with it.
    expect(s.trail!.moves.every((m) => m.s >= 2)).toBe(true);
  });
});

describe('80 §1.1: a recorded section draws as it did', () => {
  it('comes back with its tiles, lines, walkers and visited tiles', () => {
    const at = reachTheEnd(hike());
    const back = sectionOfRecord(at.trail!.sections[0]!);
    const { section } = at;
    expect(back.biome).toBe(section.biome);
    expect(back.lines.map((l) => [l.id, l.a, l.b, l.kind, l.walkedBy])).toEqual(
      section.lines.map((l) => [l.id, l.a, l.b, l.kind, l.walkedBy]),
    );
    for (const t of Object.values(section.tiles)) {
      expect(back.tiles[t.id]).toMatchObject({ row: t.row, col: t.col, kind: t.kind });
      expect(!!back.tiles[t.id]!.visited).toBe(!!t.visited);
    }
  });
});

describe('80 §1.1: save 71 to 72', () => {
  it('a hike in progress starts its record at its current section, with no moves', () => {
    const s = run(reachTheEnd(hike()), { type: 'restAndGo' });
    const old = JSON.parse(serialize(s)) as Record<string, unknown>;
    delete old.trail;
    old.saveVersion = 71;
    const loaded = deserialize(JSON.stringify(old));
    if (!loaded.ok) throw new Error(loaded.reason);
    expect(loaded.state.trail).toEqual({
      moves: [],
      sections: [{ index: 1, biome: s.section.biome, day: s.day, map: mapOf(s.section) }],
    });
  });
});
