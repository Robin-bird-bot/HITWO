/**
 * Crossroads (docs/design/19-minigames-signs-trails.md, sections 3 and 7):
 * no arrow is followed by its opposite; pressing the way you came is
 * ignored; a fail shows the right steps in that hiker's color, and the next
 * hiker starts at step 1.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { CROSSROADS } from '../catalog';
import { TIERS } from '../types';
import {
  choose,
  current,
  makeArrows,
  missedLine,
  newArrowsOf,
  newCrossroads,
  OPPOSITE,
  ready,
  result,
  tick,
  type CrossroadsState,
  type Dir,
} from './logic';

const C = BALANCE.minigames.crossroads;
const Q = BALANCE.minigames.quick;
const STEP = C.walkOutSec + C.walkInSec + 0.01;

/** Walks the right way for `n` steps. */
function walk(s0: CrossroadsState, n: number): CrossroadsState {
  let s = s0;
  for (let k = 0; k < n; k++) {
    s = choose(s, s.arrows[s.step]!);
    s = tick(s, STEP);
  }
  return s;
}

/** Walks the whole way, and on to the next hiker. */
function made(s0: CrossroadsState): CrossroadsState {
  const s = walk(s0.phase === 'study' ? ready(s0) : s0, s0.count);
  expect(s.phase).toBe('made');
  return tick(s, C.madeSec + 0.01);
}

/** A wrong turn at the first crossing. */
function miss(s0: CrossroadsState): CrossroadsState {
  const s = s0.phase === 'study' ? ready(s0) : s0;
  return choose(s, s.arrows[0] === 'up' ? 'left' : 'up');
}

describe('Crossroads', () => {
  it.each(TIERS)(
    'Tier %i: the tier’s arrows; never down first; never an arrow followed by its opposite',
    (tier) => {
      for (let seed = 1; seed <= 50; seed++) {
        const a = makeArrows(seedRng(seed), C.arrows[tier]);
        expect(a).toHaveLength(C.arrows[tier]);
        expect(a[0]).not.toBe('down');
        for (let k = 1; k < a.length; k++) expect(a[k]).not.toBe(OPPOSITE[a[k - 1]!]);
      }
    },
  );

  it('READY starts the walk at step 1; the way you came is ignored with a bump', () => {
    let s = newCrossroads({ tier: 2 }, ['finn'], 3);
    expect(s.phase).toBe('study');
    s = ready(s);
    expect(s.phase).toBe('walk');
    const bumped = choose(s, 'down');
    expect(bumped.step).toBe(0);
    expect(bumped.phase).toBe('walk');
    expect(bumped.bump?.dir).toBe('down');
    s = walk(s, 1);
    expect(s.step).toBe(1);
    expect(s.cameFrom).toBe(OPPOSITE[s.arrows[0]!]);
    expect(choose(s, s.cameFrom).bump).toBeDefined();
  });

  it('walking every step makes it; the next hiker gets new arrows and starts at step 1', () => {
    let s = ready(newCrossroads({ tier: 1 }, ['finn', 'mom'], 4));
    const arrows = s.arrows;
    s = made(s);
    expect(s.status.finn).toBe('passed');
    expect(current(s)).toBe('mom');
    expect(s.phase).toBe('study');
    expect(s.arrows).toHaveLength(arrows.length);
    expect(s.arrows).not.toEqual(arrows);
    expect(s.fresh).toBe(true);
    expect(s.step).toBe(0);
    expect(s.missed).toBeUndefined();
  });

  it('a wrong turn fails the hiker; the arrow screen shows the steps they got right and where they went wrong', () => {
    let s = ready(newCrossroads({ tier: 3 }, ['finn', 'mom'], 8));
    s = walk(s, 2);
    const way = s.arrows[2]!;
    const wrong = (['up', 'right', 'down', 'left'] as Dir[]).find(
      (d) => d !== way && d !== s.cameFrom,
    )!;
    s = choose(s, wrong);
    expect(s.status.finn).toBe('failed');
    expect(s.phase).toBe('study');
    expect(current(s)).toBe('mom');
    expect(s.missed).toEqual({ by: 'finn', right: 2, went: wrong, way });
    expect(missedLine(s.missed!, 'Finn')).toBe(
      `FINN WENT ${wrong.toUpperCase()} AT STEP 3. THE WAY WAS ${way.toUpperCase()}.`,
    );
    // Mom starts from step 1.
    s = ready(s);
    expect(s.step).toBe(0);
    s = walk(s, s.count);
    s = tick(s, C.madeSec + 0.01);
    s = tick(s, 0.01);
    expect(s.over).toBe(true);
    expect(result(s)).toMatchObject({ safe: ['mom'], pays: { finn: { energy: Q.failEnergy } } });
  });

  it('New arrows: after a pass (the default), after every hiker, or never', () => {
    const party = ['finn', 'mom', 'ellie'];
    for (let seed = 1; seed <= 60; seed++) {
      const start = newCrossroads({ tier: 1 }, party, seed);
      expect(start.newArrows).toBe('pass');
      expect(start.fresh).toBe(false);
      // A pass always changes them, never to the same ones; a fail keeps them.
      const passed = made(start);
      expect(passed.arrows).not.toEqual(start.arrows);
      expect(passed.arrows).toHaveLength(start.count);
      expect(passed.arrows[0]).not.toBe('down');
      const failed = miss(start);
      expect(failed.arrows).toEqual(start.arrows);
      expect(failed.fresh).toBe(false);
      // NEW ARROWS shows for one hiker: after the next one fails, it's gone.
      expect(miss(passed)).toMatchObject({ arrows: passed.arrows, fresh: false });
    }
    const every = newCrossroads({ tier: 3, newArrows: 'every' }, party, 2);
    expect(miss(every).arrows).not.toEqual(every.arrows);
    expect(made(every).arrows).not.toEqual(every.arrows);
    const never = newCrossroads({ tier: 3, newArrows: 'never' }, party, 2);
    expect(made(never).arrows).toEqual(never.arrows);
    expect(miss(never).arrows).toEqual(never.arrows);
    expect(made(never).fresh).toBe(false);
  });

  it('the same seed draws the same new arrows; a trail marker stays on its step', () => {
    const run = () => made(newCrossroads({ tier: 5, markers: 2 }, ['finn', 'mom'], 9));
    expect(run().arrows).toEqual(run().arrows);
    expect(run().marked).toEqual(newCrossroads({ tier: 5, markers: 2 }, ['finn'], 9).marked);
  });

  it('the setting: After a pass by default, and the old On and Off keep their meaning', () => {
    const setting = CROSSROADS.settings.find((x) => x.id === 'newArrows');
    expect(setting).toMatchObject({
      label: 'New arrows',
      default: 'pass',
      options: [
        { id: 'pass', label: 'After a pass' },
        { id: 'on', label: 'Every hiker' },
        { id: 'off', label: 'Never' },
      ],
    });
    expect(['pass', 'on', 'off', ''].map(newArrowsOf)).toEqual(['pass', 'every', 'never', 'pass']);
  });

  it('Study time and Time per turn', () => {
    // Study time: the walk starts by itself.
    const study = tick(newCrossroads({ tier: 1, studySec: 5 }, ['finn'], 1), 5.01);
    expect(study.phase).toBe('walk');
    // Time per turn: running out is a wrong turn.
    const slow = tick(ready(newCrossroads({ tier: 1, turnSec: 3 }, ['finn'], 1)), 3.01);
    expect(slow.status.finn).toBe('failed');
    expect(slow.missed?.went).toBeNull();
  });
});
