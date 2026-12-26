/**
 * The count-in (59-injuries-slots-and-black-diamond.md, section 4): which
 * games count in; 3, 2, 1, GO! and their sounds; the line under the number;
 * and the play stage holding the game still with no input while it counts.
 * (The sounds playing with the numbers: `countInSounds.test.ts`.)
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { BALANCE } from '../../config/balance';
import { MINIGAMES, MINIGAME_BY_ID, defaultSettings } from '../../minigames/catalog';
import {
  COUNT_IN_SEC,
  COUNT_STEPS,
  countInLine,
  countStepAt,
  countsIn,
} from '../../minigames/countIn';
import { minigameHiker } from '../../minigames/hikers';
import { POPUPS } from '../../minigames/popups';

// Each game in the play stage is a probe that shows its clock and whether it's counted in.
vi.mock('./runners', async () => {
  const { createElement: h } = await import('react');
  const clock = await import('./gameClock');
  function Probe() {
    return h(
      'i',
      { 'data-probe': '' },
      `speed=${clock.useGameSpeed()} counting=${clock.useCountingIn()}`,
    );
  }
  return { PUZZLES: new Proxy({}, { get: () => Probe }) };
});
const { PlayStage } = await import('./PlayStage');

const C = BALANCE.minigames.countIn;
const SOURCES = import.meta.glob<string>('./**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
});

describe('which games count in (59, section 4)', () => {
  const counted = MINIGAMES.filter(countsIn).map((m) => m.id);
  const ofCategory = (c: string) => MINIGAMES.filter((m) => m.category === c).map((m) => m.id);

  it('every move game, every reaction game but Size-Match, Fallen Branch and the search games', () => {
    expect(ofCategory('move')).toHaveLength(17);
    for (const id of ofCategory('move')) expect(counted).toContain(id);
    const reaction = ofCategory('reaction').filter((id) => id !== 'sizeUp');
    expect(reaction).toHaveLength(13);
    for (const id of reaction) expect(counted).toContain(id);
    expect(counted).not.toContain('sizeUp');
    expect(counted).toContain('fallenBranch');
    // Leaf Search, Spooky Ghost!, Abandoned Ranger Station and Find the Object.
    const search = ofCategory('search');
    expect(search.map((id) => MINIGAME_BY_ID.get(id)!.name).sort()).toEqual([
      'Abandoned Ranger Station',
      'Find the Object',
      'Leaf Search',
      'Spooky Ghost!',
    ]);
    for (const id of search) expect(counted).toContain(id);
  });

  it('the real-time opportunities, by name; no puzzle, memory or luck game, nor the other opportunities', () => {
    const names = (ids: readonly string[]) => ids.map((id) => MINIGAME_BY_ID.get(id)!.name);
    const opportunities = MINIGAMES.filter((m) => m.category === 'opportunity' && countsIn(m)).map(
      (m) => m.id,
    );
    expect(names(opportunities).sort()).toEqual([
      'Bountiful Ranger Station',
      'Cairn Stacker',
      'Campfire Sing-Along',
      'Citro Tub',
      'Cocoa Counter',
      'Firefly Catch',
    ]);
    // But TLC Needed: everyone's on one battery (98-new-games.md, section 6).
    expect(ofCategory('puzzle').filter((id) => counted.includes(id))).toEqual(['tlcNeeded']);
    for (const c of ['memory', 'luck']) {
      expect(MINIGAMES.filter((m) => m.category === c && countsIn(m))).toEqual([]);
    }
    expect(counted).toHaveLength(17 + 13 + 1 + 4 + 6 + 1);
  });

  it('the games everyone plays at once say so in their pop-up; the one-at-a-time games don’t count in at once', () => {
    for (const m of MINIGAMES.filter(countsIn)) {
      const chips = POPUPS[m.id]!.chips(defaultSettings(m));
      if (m.atOnce) {
        expect(
          chips.some((c) => /ALL TOGETHER|WHOLE PARTY|^TOGETHER$/.test(c)),
          m.id,
        ).toBe(true);
      }
      if (chips.some((c) => /ONE AT A TIME|TAKE TURNS|EACH/.test(c))) {
        expect(m.atOnce, m.id).toBeFalsy();
      }
    }
    // Only a game that counts in says how it starts.
    expect(MINIGAMES.filter((m) => m.atOnce && !countsIn(m))).toEqual([]);
  });
});

describe('3, 2, 1, GO! (59, section 4)', () => {
  it('a number each [0.6 s] with mg.count, then GO! [0.4 s] with mg.go', () => {
    expect(COUNT_STEPS.map((s) => s.word)).toEqual(['3', '2', '1', 'GO!']);
    expect(COUNT_STEPS.map((s) => s.sound)).toEqual(['mg.count', 'mg.count', 'mg.count', 'mg.go']);
    expect(COUNT_STEPS.map((s) => s.at)).toEqual([
      0,
      C.numberSec,
      2 * C.numberSec,
      3 * C.numberSec,
    ]);
    expect(COUNT_STEPS.map((s) => s.sec)).toEqual([C.numberSec, C.numberSec, C.numberSec, C.goSec]);
    expect(COUNT_IN_SEC).toBeCloseTo(3 * C.numberSec + C.goSec);
    expect(C).toMatchObject({ fontPx: 75, popFrom: 1.4, popSec: 0.15, numberSec: 0.6, goSec: 0.4 });
  });

  it('which step shows when, and nothing once GO! is gone', () => {
    expect(countStepAt(0)).toBe(0);
    expect(countStepAt(C.numberSec - 0.01)).toBe(0);
    expect(countStepAt(C.numberSec)).toBe(1);
    expect(countStepAt(3 * C.numberSec + 0.01)).toBe(3);
    expect(countStepAt(COUNT_IN_SEC)).toBeNull();
  });

  it('under it: who goes first, or everyone at once; nothing for a hiker alone', () => {
    const party = [{ name: 'Finn' }, { name: 'Mom' }];
    expect(countInLine({}, party)).toBe('FINN GOES FIRST');
    expect(countInLine({ atOnce: true }, party)).toBe('EVERYONE AT ONCE');
    expect(countInLine({}, [{ name: 'Finn' }])).toBeNull();
    expect(countInLine({ atOnce: true }, [{ name: 'Finn' }])).toBeNull();
  });
});

describe('the play stage while it counts in (59, section 4)', () => {
  const hikers = ['finn', 'mom'].map((id) => minigameHiker(id));
  const stage = (id: string) => {
    const info = MINIGAME_BY_ID.get(id)!;
    return renderToStaticMarkup(
      createElement(PlayStage, {
        info,
        settings: { ...defaultSettings(info), hikers: ['finn', 'mom'] },
        hikers,
        seed: 1,
        onDone: () => {},
      }),
    );
  };

  it('a game that counts in comes up still (speed 0), its keys off, a layer taking the pointer, and 3 showing', () => {
    // Spooky Ghost! has no Line up, so the game is up at once.
    const html = stage('spookyGhost');
    expect(html).toContain('speed=0 counting=true');
    expect(html).toContain('data-count-in');
    expect(html).toMatch(/>3<\/span>/);
    expect(html).toContain('EVERYONE AT ONCE');
    expect(html).toContain(`font-size:${C.fontPx}px`);
  });

  it('a game without it starts at once, on its own clock', () => {
    const html = stage('trailMap');
    expect(html).toContain('speed=1 counting=false');
    expect(html).not.toContain('data-count-in');
  });

  it('the count-in plays the beeps; a game without it plays only GO as it starts', () => {
    const src = SOURCES['./PlayStage.tsx']!;
    expect(src).toMatch(/if \(step === 'game' && !countIn && begun\) mgSfx\('mg\.go'\)/);
    expect(src).not.toContain("mgSfx('mg.count'");
    expect(SOURCES['./CountIn.tsx']).toMatch(/mgSfx\(now\.sound\)/);
  });

  it('every game that counts in ignores keys while it counts', () => {
    // A key listener of a game's own (not the shared useKeys) checks the count-in.
    const own = Object.entries(SOURCES).filter(
      ([path, src]) =>
        !path.includes('.test.') &&
        path !== './quick/useQuick.ts' &&
        /addEventListener\('key(down|up)'/.test(src) &&
        path.split('/').length > 2,
    );
    const counted = new Set(MINIGAMES.filter(countsIn).map((m) => m.id));
    const runners = SOURCES['./runners.tsx']!;
    let checked = 0;
    for (const [path, src] of own) {
      // The component that file belongs to, by the runner's imports.
      const dir = path.split('/')[1]!;
      const users = [...runners.matchAll(/^\s+(\w+): (\w+),$/gm)].filter(([, , comp]) =>
        new RegExp(`import \\{ ${comp} \\} from '\\./${dir}/`).test(runners),
      );
      if (!users.some(([, id]) => counted.has(id!))) continue;
      expect(src, path).toMatch(/useCountingIn\(\)/);
      checked += 1;
    }
    // Dodge, Sleeping Bear, Trail Blocks and the lane games' input.
    expect(checked).toBeGreaterThanOrEqual(4);
    expect(SOURCES['./quick/useQuick.ts']).toMatch(
      /if \(!enabled \|\| demo \|\| counting\) return;/,
    );
  });
});
