/**
 * Pass version 7 (76-daily-paths-geocache-and-gallery.md, section 11): hats
 * are gone with no refund, the Art gallery's lists start empty, and the
 * daily's path picks and the codes used are read leniently.
 */
import { describe, expect, it } from 'vitest';
import { emptyPassList, makePass, normalizePass, PASS_VERSION, type TrailPass } from './passes';

const NOW = '2026-12-21T15:00:00.000Z';

function pass0(): TrailPass {
  const out = makePass(
    emptyPassList(),
    { name: 'Wyatt', color: 'blue', favorite: 'finn' },
    { now: NOW, rand: () => 0.5 },
  );
  if (!out.ok) throw new Error(out.error);
  return out.pass;
}

/** The pass as an older version saved it. */
const saved = (p: TrailPass, more: Record<string, unknown>) => ({
  ...(JSON.parse(JSON.stringify(p)) as Record<string, unknown>),
  ...more,
});

describe('76 §11: pass version 7', () => {
  it('is version 7 or later (8 since 77, section 11)', () => {
    expect(PASS_VERSION).toBeGreaterThanOrEqual(7);
  });

  it('a version-6 pass loses its hats and hat cosmetics, with no caps back', () => {
    const p = pass0();
    const old = saved(p, {
      cosmetics: ['hat:pirate', 'flag:jollyRoger', 'hat:crown'],
      style: { ...p.style, hats: { finn: { head: 'hat:pirate' } } },
    });
    const read = normalizePass(old, 6)!;
    expect(read.cosmetics).toEqual(['flag:jollyRoger']);
    expect(read.style).not.toHaveProperty('hats');
    expect(read.caps).toEqual(p.caps);
    expect(read.notices).toBeUndefined();
  });

  it('an older pass has seen no items and met no rangers (Claude’s call, 5.6)', () => {
    const p = pass0();
    const record = { ...p.record } as Record<string, unknown>;
    delete record.seenItems;
    delete record.metRangers;
    const read = normalizePass(saved(p, { record }), 6)!;
    expect(read.record.seenItems).toEqual([]);
    expect(read.record.metRangers).toEqual([]);
  });

  it('reads the new lists leniently: strings only, none twice', () => {
    const p = pass0();
    const read = normalizePass(
      saved(p, {
        record: { ...p.record, seenItems: ['jerky', 4, 'jerky', 'compass'], metRangers: 'finn' },
        codesUsed: ['SYLLABUS', 'SYLLABUS', null],
        daily: { paths: { day: '2026-12-22', picks: { coco: 'coco-support', ellie: 3 } } },
      }),
    )!;
    expect(read.record.seenItems).toEqual(['jerky', 'compass']);
    expect(read.record.metRangers).toEqual([]);
    expect(read.codesUsed).toEqual(['SYLLABUS']);
    expect(read.daily).toEqual({ paths: { day: '2026-12-22', picks: { coco: 'coco-support' } } });
  });

  it('drops path picks without a day, and no codes used means none kept', () => {
    const p = pass0();
    const read = normalizePass(
      saved(p, { codesUsed: [], daily: { paths: { day: 'today', picks: {} } } }),
    )!;
    expect(read).not.toHaveProperty('codesUsed');
    expect(read).not.toHaveProperty('daily');
  });
});
