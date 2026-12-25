/**
 * Every minigame has a phone scheme (60-phone-controls.md, section 8: "A test
 * checks that every minigame id in the catalog has a `PHONE` scheme"). There
 * is no central list: each scheme sits beside its game, so this reads the
 * games' source and finds each `PhoneScheme` object's `game: '<id>'`.
 */
import { describe, expect, it } from 'vitest';
import { COOP_GAMES, MINIGAMES } from '../../../minigames/catalog';

const SOURCES = import.meta.glob<string>('../**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
});

/** The ids of every `PhoneScheme` written in the games' source (tests and doc comments aside). */
function schemeIds(): Set<string> {
  const ids = new Set<string>();
  for (const [path, src] of Object.entries(SOURCES)) {
    if (path.includes('.test.')) continue;
    const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    for (const m of code.matchAll(/:\s*PhoneScheme\s*=\s*\{\s*game:\s*'([^']+)'/g)) ids.add(m[1]!);
  }
  return ids;
}

describe('every minigame on a phone (section 8)', () => {
  it('finds the schemes beside the games', () => {
    const ids = schemeIds();
    // Worked examples: Dodge, and both stations from one file.
    for (const id of ['dodge', 'creepyStation', 'abandonedStation', 'resourceMemory'])
      expect(ids.has(id)).toBe(true);
  });

  it('every catalog id has a PHONE scheme', () => {
    const ids = schemeIds();
    const missing = [...MINIGAMES, ...COOP_GAMES].map((m) => m.id).filter((id) => !ids.has(id));
    expect(missing).toEqual([]);
  });

  it('every scheme is a catalog id', () => {
    const known = new Set([...MINIGAMES, ...COOP_GAMES].map((m) => m.id));
    expect([...schemeIds()].filter((id) => !known.has(id))).toEqual([]);
  });
});
