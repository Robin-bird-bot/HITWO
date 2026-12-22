/**
 * Pass version 8 (77-new-hikers-citro-tub-and-sounds.md, section 11): the
 * luck game Citro Tub is gone and Gone Fishin' is called Citro Tub, so a pass
 * that met `citroTub` has met `goneFishin`.
 */
import { describe, expect, it } from 'vitest';
import { emptyPassList, makePass, normalizePass, PASS_VERSION, type TrailPass } from './passes';

const NOW = '2026-12-21T18:00:00.000Z';

function pass0(): TrailPass {
  const out = makePass(
    emptyPassList(),
    { name: 'Tester', color: 'blue', favorite: 'finn' },
    { now: NOW, rand: () => 0.5 },
  );
  if (!out.ok) throw new Error(out.error);
  return out.pass;
}

/** The pass as an older version saved it, with these games met. */
const withGames = (p: TrailPass, metGames: unknown[]) =>
  JSON.parse(JSON.stringify({ ...p, record: { ...p.record, metGames } })) as unknown;

describe('77 §11: pass version 8', () => {
  it('is version 8', () => {
    expect(PASS_VERSION).toBe(8);
  });

  it('a version-7 pass that met citroTub has met goneFishin, once', () => {
    const p = pass0();
    const read = normalizePass(withGames(p, ['citroTub', 'dodge', 'goneFishin']), 7)!;
    expect(read.record.metGames).toEqual(['goneFishin', 'dodge']);
    const only = normalizePass(withGames(p, ['citroTub', 'dodge']), 7)!;
    expect(only.record.metGames).toEqual(['goneFishin', 'dodge']);
  });

  it('a version-8 pass keeps its games as they are', () => {
    const p = pass0();
    const read = normalizePass(withGames(p, ['goneFishin', 'dodge']), 8)!;
    expect(read.record.metGames).toEqual(['goneFishin', 'dodge']);
  });
});
