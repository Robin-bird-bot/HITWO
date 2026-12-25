/**
 * Slower Minigames reaches every game (56-custom-black-diamond-and-shop.md,
 * section 9.7): the play stage's clock, and a walk through the catalog that
 * checks each game's own code takes its time from it. Also that the games
 * reading Extra Heart's extra pass it in (the rest: `customMods.test.ts`).
 */
import { describe, expect, it } from 'vitest';
import { COOP_GAMES, MINIGAMES } from '../../minigames/catalog';
import {
  LIFE_LEVERS,
  READS_EXTRA_LIVES,
  SPEED_KEY,
  speedOf,
  withCustomMods,
} from '../../minigames/customMods';
import { frameSec, gameMs, STOPPED_MS } from './gameClock';
import {
  componentFiles,
  gameFiles,
  importsOf,
  SHARED,
  sourceOf,
  SOURCES,
} from './gameSources.testing';

/** The text of a call that opens at `start` (up to its closing parenthesis). */
function callText(src: string, start: number): string {
  let depth = 0;
  for (let k = src.indexOf('(', start); k < src.length; k++) {
    if (src[k] === '(') depth++;
    else if (src[k] === ')' && --depth === 0) return src.slice(start, k + 1);
  }
  return src.slice(start);
}

/** The `lines` lines above `index`, and its own line. */
function around(src: string, index: number, lines: number): string {
  const lineStart = src.lastIndexOf('\n', index - 1);
  let from = lineStart;
  for (let k = 0; k < lines && from > 0; k++) from = src.lastIndexOf('\n', from - 1);
  const lineEnd = src.indexOf('\n', index);
  return src.slice(Math.max(0, from), lineEnd < 0 ? src.length : lineEnd);
}

/**
 * The places in a file that read the real clock without the game's clock: a
 * wait (`setTimeout`, `setInterval`) whose milliseconds don't go through
 * `gameMs`, and a frame loop (`requestAnimationFrame`, `performance.now`,
 * `Date.now`) in a file that doesn't take the clock's speed. A
 * `// real time:` (or `// game time:`) note just above (a loop's: above
 * where it starts) says it's meant.
 */
function realClockUses(path: string): string[] {
  const src = sourceOf(path);
  const out: string[] = [];
  const takesSpeed = /useGameSpeedRef\(|frameSec\(/.test(src);
  // A wait's note is just above it; a frame loop's is above where it starts.
  const marked = (index: number, lines = 2) =>
    /\/\/ (real|game) time:/.test(around(src, index, lines));
  const lineOf = (index: number) => src.slice(0, index).split('\n').length;
  for (const m of src.matchAll(/\bset(Timeout|Interval)\(/g)) {
    if (callText(src, m.index).includes('gameMs(') || marked(m.index)) continue;
    out.push(`${path}:${lineOf(m.index)} ${m[0]}`);
  }
  for (const m of src.matchAll(/\brequestAnimationFrame\(|performance\.now\(\)|Date\.now\(\)/g)) {
    if (takesSpeed || marked(m.index, 8)) continue;
    out.push(`${path}:${lineOf(m.index)} ${m[0]}`);
  }
  return out;
}

/** How a game's files take the clock: the shared loops, or the clock itself. */
const TAKES_CLOCK =
  /\buseFixedLoop\(|\buseCountdown\(|\buseGameSpeedRef\(|\buseGameSpeed\(|\bgameMs\(/;

/**
 * Games with no clock of their own: nothing in them runs on time while a
 * hiker plays, so the speed has nothing to slow.
 */
const NO_CLOCK: Readonly<Record<string, string>> = {
  findPath: 'hikers pick tiles at their own pace: no clock',
};

describe('the game clock (56, section 9.7)', () => {
  it('runs a frame slower and a wait longer at the slow speed', () => {
    expect(frameSec(1000, 1)).toBe(1);
    expect(frameSec(1000, 0.8)).toBeCloseTo(0.8);
    expect(gameMs(800, 0.8)).toBeCloseTo(1000);
    // A missing or broken speed is the real clock.
    expect(frameSec(500, -1)).toBe(0.5);
    expect(frameSec(500, Number.NaN)).toBe(0.5);
    expect(gameMs(500, -1)).toBe(500);
    // 0 stops it: a phone held upright (60-phone-controls.md, section 3).
    expect(frameSec(500, 0)).toBe(0);
  });

  it('stops while the game counts in (speed 0, 59 section 4): no frame time, no wait ends', () => {
    expect(frameSec(1000, 0)).toBe(0);
    expect(gameMs(500, 0)).toBe(STOPPED_MS);
    // A timer that long is still a whole number of milliseconds a browser takes.
    expect(Number.isInteger(STOPPED_MS) && STOPPED_MS <= 2 ** 31 - 1).toBe(true);
  });

  it('carries Slower Minigames’ speed from the settings to the play stage', () => {
    const slow = withCustomMods('crossing', {}, ['finn'], { speed: 0.8 });
    expect(slow[SPEED_KEY]).toBe(0.8);
    expect(speedOf(slow)).toBe(0.8);
    expect(speedOf({})).toBe(1);
    // Not a slow-down: ignored.
    expect(speedOf({ [SPEED_KEY]: 1.5 })).toBe(1);
    expect(speedOf({ [SPEED_KEY]: 'fast' })).toBe(1);
  });

  it('the play stage gives every game the clock', () => {
    const stage = sourceOf('./PlayStage.tsx');
    expect(stage).toMatch(
      /<GameSpeed\.Provider value=\{counting \|\| upright \|\| still \? 0 : speedOf\(settings\)\}>/,
    );
    // The shared loops take it.
    expect(sourceOf('./quick/useQuick.ts')).toMatch(/frameSec\(now - last, speed\.current\)/);
    expect(sourceOf('./useCountdown.ts')).toMatch(/frameSec\(now - last, speed\.current\)/);
  });

  const components = componentFiles();
  const GAMES = [...MINIGAMES, ...COOP_GAMES];

  it('finds every game in the catalog', () => {
    const missing = GAMES.map((m) => m.id).filter((id) => !components.has(id));
    expect(missing).toEqual([]);
  });

  it.each(GAMES.map((m) => m.id))('%s runs on the game clock', (id) => {
    const files = gameFiles(components.get(id) ?? '');
    // Every wait and frame loop in the game's own files is on the game clock,
    // or marked as real time on purpose.
    expect(files.flatMap(realClockUses)).toEqual([]);
    if (id in NO_CLOCK) return;
    const takes = files.filter((f) => TAKES_CLOCK.test(sourceOf(f)));
    expect(takes, `${id} doesn't take the game clock`).not.toEqual([]);
  });

  // Extra Heart: the games with Prepare's lever read it; the rest take the
  // extra from their settings.
  it.each(Object.entries(LIFE_LEVERS).filter(([id]) => components.has(id)))(
    '%s reads the Prepare lever Extra Heart adds to',
    (id, lever) => {
      const files = gameFiles(components.get(id)!);
      expect(files.some((f) => sourceOf(f).includes(`'${lever.param}')`))).toBe(true);
    },
  );
  it.each(Object.keys(READS_EXTRA_LIVES).filter((id) => components.has(id)))(
    '%s passes Extra Heart’s extra to the game',
    (id) => {
      const files = gameFiles(components.get(id)!);
      expect(files.some((f) => sourceOf(f).includes('extraLivesOf(settings)'))).toBe(true);
    },
  );

  it('the shared pieces keep to the rule too', () => {
    const shared = Object.keys(SOURCES).filter(
      (p) => SHARED(p) && !p.includes('.test.') && p !== './gameClock.ts',
    );
    const games = new Set([...components.values()].flatMap(gameFiles));
    // Only the shared pieces the games themselves reach count.
    const reached = shared.filter((p) => [...games].some((g) => importsOf(g).includes(p)));
    expect(reached.flatMap(realClockUses)).toEqual([]);
  });
});
