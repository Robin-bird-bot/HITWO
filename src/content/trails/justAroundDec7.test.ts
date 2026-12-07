/**
 * Dec 7 (53-dec-7-fixes-games-and-dodge-weather.md, section 19): Grandpa
 * Wink's Just Around the Next Corner, at each level. Morale for moving onto a
 * tile 2 or fewer steps from the checkpoint (Wink at level 1, every hiker at
 * level 2), and Wink's Luck while he's on one (level 3).
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { craftSetup } from '../../engine/items/craft';
import { scavengeSetup } from '../../engine/scavenge/setup';
import { hiker, place, run, trailGame } from '../../engine/test/fixtures';
import { learnStep } from '../../engine/trails';
import type { Action, GameState } from '../../engine/types';
import TEXT from '../../../docs/design/53-game-text.md?raw';
import { atLevel, levelCount, stepLevelOf, STEPS } from './trees';

const JA = BALANCE.trails.justAroundTheNextCorner;
const STEP = 'wink-leader-t3';

/**
 * Wink and Finn on the fixture trail, with one more tile, F, below the
 * trailhead: F is 3 steps from the checkpoint C, T is 2, and L, M and R are 1.
 * Wink has Just Around the Next Corner at this level (0: not learned).
 */
function game(level: number): GameState {
  const s = trailGame([['grandpaWink', 'wink-leader'], 'finn']);
  s.section.tiles.F = { id: 'F', row: 0, col: 3, kind: 'normal', special: null, nodes: [] };
  s.section.lines.push({ id: 'T-F', a: 'T', b: 'F', kind: 'normal' });
  const wink = hiker(s, 'grandpaWink');
  if (level > 0) learnStep(s, wink, 'wink-leader-t2');
  while (stepLevelOf(wink, STEP) < level) learnStep(s, wink, STEP);
  expect(stepLevelOf(wink, STEP)).toBe(level);
  for (const id of ['grandpaWink', 'finn']) {
    place(s, id, 'T', { morale: 3, appetite: 10, energy: 10 });
  }
  return s;
}

/** Morale each hiker gains from these actions, with the step at this level, less without it. */
function fromStep(
  level: number,
  setup: (s: GameState) => void,
  ...actions: Action[]
): Record<'grandpaWink' | 'finn', number> {
  const gained = (lv: number) => {
    const s = game(lv);
    setup(s);
    const before = {
      wink: hiker(s, 'grandpaWink').stats.morale,
      finn: hiker(s, 'finn').stats.morale,
    };
    const after = run(s, ...actions);
    return {
      wink: hiker(after, 'grandpaWink').stats.morale - before.wink,
      finn: hiker(after, 'finn').stats.morale - before.finn,
    };
  };
  const on = gained(level);
  const off = gained(0);
  return { grandpaWink: on.wink - off.wink, finn: on.finn - off.finn };
}

const move = (hikerId: string, toTileId: string): Action => ({ type: 'move', hikerId, toTileId });

describe('Just Around the Next Corner (Wink, 53-dec-7 section 19)', () => {
  it('replaces the old step: the words doc’s text, written out at every level', () => {
    const step = STEPS.get(STEP)!.step;
    expect(step.name).toBe('Just Around the Next Corner');
    expect(levelCount(step)).toBe(3);
    const one = `+${JA.morale} Morale when Grandpa Wink moves onto a tile ${JA.steps} or fewer steps from the checkpoint.`;
    const all = `Every hiker who moves onto one gains +${JA.morale} Morale too.`;
    const luck = `+${JA.luck} Luck while he’s on one.`;
    expect([1, 2, 3].map((l) => atLevel(step, l).text)).toEqual([
      one,
      `${one} ${all}`,
      `${one} ${all} ${luck}`,
    ]);
    expect(atLevel(step, 2).changed).toEqual([all]);
    expect(atLevel(step, 3).changed).toEqual([luck]);
    // The same words as the doc (its apostrophes are straight).
    const row = TEXT.split('\n').find((l) => l.includes('`step:wink-leader-3`'))!;
    expect(row.replace(/'/g, '’')).toContain(one);
    expect(row.replace(/'/g, '’')).toContain(
      `Level 2: every hiker who moves onto one gains +${JA.morale} Morale too.`,
    );
    expect(row.replace(/'/g, '’')).toContain(`Level 3: ${luck}`);
    expect(step.text).not.toMatch(/Appetite/);
  });

  it('level 1: +1 Morale for Wink moving onto a tile 2 or fewer steps away; none farther', () => {
    // T (2 away) → L (1 away): near.
    expect(fromStep(1, () => {}, move('grandpaWink', 'L'))).toEqual({ grandpaWink: 1, finn: 0 });
    // T → F (3 away): not near.
    expect(fromStep(1, () => {}, move('grandpaWink', 'F'))).toEqual({ grandpaWink: 0, finn: 0 });
    // F → T (2 away): near, the edge of the zone.
    expect(fromStep(1, (s) => place(s, 'grandpaWink', 'F'), move('grandpaWink', 'T'))).toEqual({
      grandpaWink: 1,
      finn: 0,
    });
    // Anyone else's move doesn't count at level 1.
    expect(fromStep(1, () => {}, move('finn', 'L'))).toEqual({ grandpaWink: 0, finn: 0 });
  });

  it('level 1: brought along by someone else’s Move All counts too, once', () => {
    const moveAll: Action = {
      type: 'moveAll',
      hikerId: 'finn',
      toTileId: 'L',
      bring: ['grandpaWink'],
    };
    expect(fromStep(1, () => {}, moveAll)).toEqual({ grandpaWink: 1, finn: 0 });
  });

  it('level 2: every hiker who moves onto such a tile gains +1 Morale, wherever Wink is', () => {
    expect(fromStep(2, () => {}, move('finn', 'L'))).toEqual({ grandpaWink: 0, finn: 1 });
    expect(fromStep(2, () => {}, move('finn', 'F'))).toEqual({ grandpaWink: 0, finn: 0 });
    // Wink far away on F still cheers Finn on.
    expect(fromStep(2, (s) => place(s, 'grandpaWink', 'F'), move('finn', 'L'))).toEqual({
      grandpaWink: 0,
      finn: 1,
    });
    // Wink's own move: +1, once.
    expect(fromStep(2, () => {}, move('grandpaWink', 'L'))).toEqual({ grandpaWink: 1, finn: 0 });
    // His Move All: +1 each.
    const moveAll: Action = {
      type: 'moveAll',
      hikerId: 'grandpaWink',
      toTileId: 'M',
      bring: ['finn'],
    };
    expect(fromStep(2, () => {}, moveAll)).toEqual({ grandpaWink: 1, finn: 1 });
  });

  it('level 3: +1 Luck for Wink only while he’s on such a tile', () => {
    const luck = (level: number, tileId: string) => {
      const s = game(level);
      place(s, 'grandpaWink', tileId);
      place(s, 'finn', tileId);
      const wink = hiker(s, 'grandpaWink');
      return {
        scavenge: scavengeSetup(s, wink).luck,
        craft: craftSetup(s, wink, 'tool').luck,
        finn: scavengeSetup(s, hiker(s, 'finn')).luck,
      };
    };
    for (const tile of ['T', 'L', 'C']) {
      const at3 = luck(3, tile);
      const at2 = luck(2, tile);
      expect(at3.scavenge, tile).toBe(at2.scavenge + JA.luck);
      expect(at3.craft, tile).toBe(at2.craft + JA.luck);
      expect(at3.finn, tile).toBe(at2.finn);
    }
    // Off the zone: nothing.
    expect(luck(3, 'F')).toEqual(luck(2, 'F'));
    // And level 3 keeps level 2's Morale for everyone.
    expect(fromStep(3, () => {}, move('finn', 'L'))).toEqual({ grandpaWink: 0, finn: 1 });
  });
});
