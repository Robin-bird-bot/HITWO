/** Crossing with everyone at once (docs/design/88-minigames-online.md, section 2). */
import { describe, expect, it } from 'vitest';
import { playShared } from '../../test/sharedTable';
import { mergeResults } from '../mergeResults';
import { partsOf } from '../shared';
import { CROSSING_RULES, newCrossing, result, type CrossingState } from './logic';

const both = partsOf(CROSSING_RULES);
const start = (version: 'road' | 'river' | 'critter') => {
  const of = (ids: string[]) => newCrossing({ version, tier: 3 }, ids, 21);
  return { parts: { 0: of(['ana']), 1: of(['bo', 'cy']), 2: of(['di']) } };
};
const lanes = (s: CrossingState) => s.lanes.map((l) => l.things.map((t) => t.x));

describe('Crossing together', () => {
  it.each(['road', 'river', 'critter'] as const)('%s: everyone’s in the same lanes', (version) => {
    const ends = playShared(
      start(version),
      both,
      (_, seat, mem, ___, time) => {
        // (Only one player hops, so the other two are still there at the end.)
        if (seat !== 1 || time < ((mem.next as number | undefined) ?? 0)) return null;
        mem.next = time + 0.35;
        return { hop: 'up' as const };
      },
      { sec: 6 },
    );
    for (const e of ends) {
      expect(e).toEqual(ends[0]);
      const going = Object.values(e.parts).filter((p) => !p.over);
      expect(going.length).toBeGreaterThan(1);
      for (const p of going) expect(lanes(p)).toEqual(lanes(going[0]!));
    }
  });

  it('one player’s hits are only theirs, and everyone’s results come together', () => {
    const [end] = playShared(
      start('road'),
      both,
      (_, seat, mem, ___, time) => {
        if (seat === 2 || time < ((mem.next as number | undefined) ?? 0)) return null;
        mem.next = time + 0.35;
        return { hop: 'up' as const };
      },
      { sec: 300 },
    );
    expect(both.over(end!)).toBe(true);
    // The one who never moved ran out of time, and lives.
    expect(end!.parts[2]!.status.di).toBe('out');
    const all = mergeResults(Object.values(end!.parts).map(result));
    expect([...all.safe, ...all.hit.map((h) => h.hikerId)].sort()).toEqual([
      'ana',
      'bo',
      'cy',
      'di',
    ]);
  });
});
