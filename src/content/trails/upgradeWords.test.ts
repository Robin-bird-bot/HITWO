/**
 * Upgrade words follow what the hiker has learned (58-hikers-unlocks-and-
 * crafters.md, section 11): no tree file writes a step's words from a step
 * below at its top level, and every highlight is in its words, once, whatever
 * levels the hiker has.
 */
import { describe, expect, it } from 'vitest';
import { atLevel, LEVEL_ONE, levelCount, STEPS, type LevelOf } from './trees';

/** The tree files' source: trees.ts, every treesDec*.ts, and the shared Nose for Trouble path. */
const SOURCES = Object.fromEntries(
  Object.entries(
    import.meta.glob(['./trees*.ts', './noseForTrouble.ts', '!./*.test.ts'], {
      query: '?raw',
      import: 'default',
      eager: true,
    }) as Record<string, string>,
  ).map(([path, text]) => [path.replace('./', ''), text]),
);
const TREE_FILES = Object.keys(SOURCES);

/**
 * Trees still written from a top level, because another branch of the Dec 9
 * update rewrites them (58, sections 6 to 9). Drop each one here when it's
 * rewritten; the list should end up empty.
 */
const NOT_YET: Readonly<Record<string, readonly string[]>> = {
  // Madeline's Therapist (58, section 6).
  'madeline-support': ['THERAPY_TOP', 'SHORTEN_TOP'],
  // Wyatt's Game Sight (section 7): written inline, no constant.
  'wyatt-scout': [],
  // Grandpa Wink's Packer: Prepper, Tinkerer, Prepper II (section 8).
  'wink-packer': ['prepperTop'],
  // Erin's Support: Chatter, Chatter II, Instructor (section 9): no constant.
  'erin-support': [],
};

/** A top-level constant's name: `THERAPY_TOP` or `prepperTop`. */
const TOP_NAME = /\b(?:[A-Z][A-Z0-9_]*_TOP|[a-z][A-Za-z0-9]*Top)\b/g;

/** Every step at its last level. */
const TOP: LevelOf = (id) => {
  const s = STEPS.get(id)?.step;
  return s ? levelCount(s) : 1;
};
/** Every step at its second level, where it has one. */
const SECOND: LevelOf = (id) => Math.min(2, TOP(id));

const count = (text: string, part: string) => text.split(part).length - 1;

describe('upgrade words follow what the hiker has learned (58, section 11)', () => {
  it('finds the tree files', () => {
    expect(TREE_FILES).toEqual(expect.arrayContaining(['trees.ts', 'treesDec7.ts']));
  });

  it('no tree file reads a top-level constant (but the trees another branch rewrites)', () => {
    const allowed = new Set(Object.values(NOT_YET).flat());
    const seen = new Set<string>();
    for (const file of TREE_FILES) {
      const source = SOURCES[file] ?? '';
      const names = [...source.matchAll(TOP_NAME)].map((m) => m[0]);
      names.forEach((n) => seen.add(n));
      expect(
        names.filter((n) => !allowed.has(n)),
        file,
      ).toEqual([]);
    }
    // The scan sees them: each name still allowed is still there (drop it from NOT_YET when it goes).
    for (const name of allowed) expect(seen.has(name), name).toBe(true);
  });

  it('every step’s words read whatever levels the hiker has: no gaps, each highlight once', () => {
    for (const { step } of STEPS.values()) {
      for (let l = 1; l <= levelCount(step); l++) {
        for (const [name, lvOf] of [
          ['Level 1', LEVEL_ONE],
          ['Level 2', SECOND],
          ['top', TOP],
        ] as const) {
          const w = atLevel(step, l, lvOf);
          const where = `${step.id} level ${l}, others at ${name}`;
          const parts = [w.text, w.on, w.off].filter((t): t is string => !!t);
          expect(parts.length, where).toBeGreaterThan(0);
          for (const t of parts) expect(t, where).not.toMatch(/undefined|NaN|\[|\]/);
          for (const c of w.changed ?? []) {
            const part = c.replace(/^(on|off): /, '');
            const hits = parts.map((t) => count(t, part));
            expect(Math.max(...hits), `${where}: “${part}”`).toBe(1);
          }
        }
      }
    }
  });

  it('an upgrade reads the step below at the hiker’s level, not its top', () => {
    // Experienced Smith says Tier II at the Quality Artisan Smith has reached.
    const smith = STEPS.get('wink-smith-t2')!.step;
    expect(atLevel(smith, 1).text).toBe(
      'Wink can craft Tier II tools at Quality 2 or less, and Tier III tools at Quality 2 or less.',
    );
    expect(atLevel(smith, 1, (id) => (id === 'wink-smith-t1' ? 3 : 1)).text).toBe(
      'Wink can craft Tier II tools at any Quality, and Tier III tools at Quality 2 or less.',
    );
  });
});
