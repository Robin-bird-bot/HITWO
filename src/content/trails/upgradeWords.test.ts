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

/** The effects files' source: what each step does (73-wise-and-the-night-reel.md, section 2). */
const EFFECT_SOURCES = Object.fromEntries(
  Object.entries(
    import.meta.glob(['./effects*.ts', '!./*.test.ts'], {
      query: '?raw',
      import: 'default',
      eager: true,
    }) as Record<string, string>,
  ).map(([path, text]) => [path.replace('./', ''), text]),
);

/**
 * Trees still written from a top level. Empty: the Dec 9 tree changes
 * (58, sections 6 to 9) rewrote the last of them.
 */
const NOT_YET: Readonly<Record<string, readonly string[]>> = {};

/** A top-level constant's name: `THERAPY_TOP`, `GD_FULL` or `prepperTop`. */
const TOP_NAME = /\b(?:[A-Z][A-Z0-9_]*_(?:TOP|FULL)|[a-z][A-Za-z0-9]*Top)\b/g;
/** A BALANCE array read at its end, as a step's last level (`shield[shield.length - 1]`). */
const LAST_OF = /\[[A-Za-z0-9_.]+\.length - 1\]/g;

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

  // 73, section 2: Guard Dog II, Pillow II and Artist II read the step below at its top level.
  it('no effects file reads a step at its last level (a top-level name or an array’s end)', () => {
    expect(Object.keys(EFFECT_SOURCES)).toEqual(expect.arrayContaining(['effects.ts']));
    for (const [file, source] of Object.entries(EFFECT_SOURCES)) {
      const hits = [...source.matchAll(TOP_NAME), ...source.matchAll(LAST_OF)].map((m) => m[0]);
      expect(hits, file).toEqual([]);
    }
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
