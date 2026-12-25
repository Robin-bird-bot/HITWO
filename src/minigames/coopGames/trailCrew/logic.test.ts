/** Trail Crew's rules (89-co-op-games.md, sections 5.1 and 5.2). */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import type { Tier } from '../../types';
import type { Way } from '../walk';
import { readLayout, type Layout } from './layouts';
import {
  blocksLeft,
  crewIn,
  crewSec,
  CREW_RULES,
  isClear,
  newCrew,
  type CrewAct,
  type CrewState,
} from './logic';

const TC = BALANCE.coopGames.trailCrew;
const { act, step, sec } = CREW_RULES;
const [UP, RIGHT, DOWN, LEFT] = [0, 1, 2, 3] as const;

const game = (layout: Layout, tier: Tier = 1, players = 2): CrewState =>
  crewIn(readLayout(layout, players), tier, crewSec(tier));
const wait = (s: CrewState, forSec: number): CrewState => {
  for (let t = 0; t < forSec; t += sec) s = step(s, sec);
  return s;
};
const go = (s: CrewState, place: number, way: Way, tiles = 1): CrewState => {
  s = act(s, { k: 'go', ways: [way] }, place);
  s = wait(s, (tiles - 0.5) * TC.stepSec);
  return wait(act(s, { k: 'go', ways: [] }, place), TC.stepSec);
};
const press = (s: CrewState, place: number, k: 'use' | 'swap' = 'use'): CrewState =>
  wait(act(s, { k } as CrewAct, place), TC.swingSec + sec);
const at = (s: CrewState, i: number) => [s.blocks[i]!.x, s.blocks[i]!.y];

describe('the crew', () => {
  it('starts with an axe, a pickaxe, a bucket and a whistle, by place in line', () => {
    const tools = (n: number) => newCrew(1, n, 3).hikers.map((h) => h.tool);
    expect(tools(2)).toEqual(['axe', 'pickaxe']);
    expect(tools(4)).toEqual(['axe', 'pickaxe', 'bucket', 'whistle']);
  });

  it('walks tile by tile, and turns to face what it can’t walk into', () => {
    let s = go(game(['######', '#1..L#', '#2...#', '######']), 0, RIGHT, 2);
    expect(s.hikers[0]).toMatchObject({ x: 3, y: 1, face: RIGHT });
    s = go(s, 0, RIGHT);
    expect(s.hikers[0]).toMatchObject({ x: 3, y: 1, face: RIGHT });
    expect(go(s, 0, UP).hikers[0]).toMatchObject({ x: 3, y: 1, face: UP });
  });
});

describe('the tools', () => {
  it('an axe cuts a log in one swing, and nothing else', () => {
    const s = go(game(['#####', '#1L2#', '#R..#', '#####']), 0, RIGHT);
    const cut = press(s, 0);
    expect(cut.blocks[0]!.layers).toEqual([]);
    expect(blocksLeft(cut)).toBe(1);
    const tried = press(go(s, 0, DOWN), 0);
    expect(tried.blocks[1]!.layers).toEqual(['rock']);
    expect(tried.cant).toMatchObject({ place: 0, block: 1 });
  });

  it('a rock takes more hits at higher tiers, and a puddle two scoops', () => {
    for (const tier of [1, 3, 5] as const) {
      let s = go(game(['####', '#2R#', '#1P#', '####'], tier), 1, RIGHT);
      const hits = TC.tiers[tier].rockHits;
      for (let k = 1; k <= hits; k++) {
        expect(s.blocks[0]!.layers).toHaveLength(1);
        s = press(s, 1);
      }
      expect(s.blocks[0]!.layers).toHaveLength(0);
    }
    let s = go(game(['#####', '#3P.#', '#12.#', '#####'], 1, 3), 2, RIGHT);
    s = press(s, 2);
    expect(s.blocks[0]).toMatchObject({ layers: ['puddle'], hits: 1 });
    expect(press(s, 2).blocks[0]!.layers).toEqual([]);
  });

  it('swings no faster than it can, and a press waits for a hiker to stop', () => {
    let s = go(game(['####', '#2R#', '#1.#', '####'], 5), 1, RIGHT);
    for (let k = 0; k < 6; k++) s = act(s, { k: 'use' }, 1);
    expect(s.blocks[0]!.hits).toBe(1);
    // Pressed on the way to the log.
    s = act(game(['######', '#1..L#', '#2...#', '######']), { k: 'go', ways: [RIGHT] }, 0);
    s = wait(s, TC.stepSec * 1.5);
    expect(s.hikers[0]!.t).toBeLessThan(1);
    s = wait(act(s, { k: 'use' }, 0), TC.stepSec);
    expect(s.blocks[0]!.layers).toEqual([]);
  });

  it('two in one take two tools, the top one first', () => {
    let s = go(game(['#####', '#1l2#', '#....#'.slice(0, 5), '#####'], 4), 1, LEFT);
    s = press(s, 1);
    expect(s.blocks[0]!.layers).toEqual(['log', 'rock']);
    s = press(go(s, 0, RIGHT), 0);
    expect(s.blocks[0]!.layers).toEqual(['rock']);
    for (let k = 0; k < TC.tiers[4].rockHits; k++) s = press(s, 1);
    expect(s.blocks[0]!.layers).toEqual([]);
    expect(readLayout(['###', '#q#', '###'], 2).blocks[0]!.layers).toEqual(['puddle', 'rock']);
  });

  it('are swapped with the one on a stump beside them', () => {
    let s = go(game(['#####', '#1b.#', '#2.R#', '#####'], 3), 0, RIGHT);
    s = press(s, 0, 'swap');
    expect([s.hikers[0]!.tool, s.stumps[0]!.tool]).toEqual(['bucket', 'axe']);
    expect(press(s, 1, 'swap')).toMatchObject({ stumps: [{ tool: 'axe' }] });
    // It needn't be faced.
    expect(press(go(s, 0, UP), 0, 'swap').hikers[0]!.tool).toBe('axe');
  });

  it('a gate opens for its own hiker, whatever they hold, and stays open', () => {
    let s = game(['######', '#1.X2#', '#R...#', '######']);
    s = go(go(s, 0, RIGHT), 0, RIGHT);
    s = press(s, 0);
    expect(s.blocks[0]!.layers).toEqual(['gate']);
    expect(s.cant).toMatchObject({ place: 0, block: 0 });
    s = press(go(s, 1, LEFT), 1);
    expect(s.blocks[0]!.layers).toEqual([]);
    expect(go(s, 0, RIGHT).hikers[0]).toMatchObject({ x: 3, y: 1 });
  });
});

describe('logs from Tier IV', () => {
  const lane = ['########', '#1.L...#', '########', '#2....R#', '########'];
  it('roll a tile away when chopped from the side, till there’s no room', () => {
    // In a way with brush above and below, a log stands across it.
    const layout = lane.map((r) => r.replace('L', 'I'));
    let s = go(go(game(layout, 4), 0, RIGHT), 0, RIGHT);
    s = press(s, 0);
    expect(at(s, 0)).toEqual([4, 1]);
    expect(s.blocks[0]!.layers).toEqual(['log']);
    s = press(go(s, 0, RIGHT), 0);
    s = press(go(s, 0, RIGHT), 0);
    expect(at(s, 0)).toEqual([6, 1]);
    expect(press(go(s, 0, RIGHT), 0).blocks[0]!.layers).toEqual([]);
  });

  it('are cut from an end, with someone behind them, or below Tier IV', () => {
    const cut = (layout: Layout, tier: Tier) =>
      press(go(go(game(layout, tier), 0, RIGHT), 0, RIGHT), 0).blocks[0]!.layers;
    expect(cut(lane, 4)).toEqual([]);
    const side = lane.map((r) => r.replace('L', 'I'));
    expect(cut(side, 4)).toEqual(['log']);
    expect(cut(side, 3)).toEqual([]);
    expect(cut(['########', '#1.I2..#', '#......#', '########'], 4)).toEqual([]);
  });
});

describe('critters', () => {
  const four = (layout: Layout, tier: Tier = 1) => game(layout, tier, 4);
  it('run from the whistle to where the way splits', () => {
    let s = four(['#########', '#4C.....#', '####.####', '#123..R.#', '#########']);
    s = wait(press(go(s, 3, RIGHT), 3), 1);
    expect(at(s, 0)).toEqual([4, 1]);
    expect(isClear(s.blocks[0]!)).toBe(true);
    expect(blocksLeft(s)).toBe(1);
    // It's still in the way there.
    expect(go(s, 3, RIGHT, 4).hikers[3]).toMatchObject({ x: 3, y: 1 });
  });

  it('follow a corridor’s turns to its end, and cross a room', () => {
    let s = four(['#######', '#4C...#', '#####.#', '#123#.#', '#.R.#.#', '#######']);
    s = wait(press(go(s, 3, RIGHT), 3), 2);
    expect(at(s, 0)).toEqual([5, 4]);
    s = four(['########', '#4C....#', '###....#', '#123..R#', '########']);
    s = wait(press(go(s, 3, RIGHT), 3), 2);
    expect(at(s, 0)).toEqual([6, 1]);
  });

  it('dart past whoever corners them', () => {
    let s = four(['#######', '#...4C#', '#######', '#123.R#', '#######']);
    s = wait(press(go(s, 3, RIGHT), 3), 2);
    expect(at(s, 0)).toEqual([1, 1]);
  });

  it('stop at someone in their way', () => {
    let s = four(['########', '#4C..1.#', '########', '#23...R#', '########']);
    s = wait(press(go(s, 3, RIGHT), 3), 2);
    expect(at(s, 0)).toEqual([4, 1]);
  });

  it('come back to their spot at Tier V, unless someone’s standing on it', () => {
    const back = TC.tiers[5].critterBackSec;
    const layout = ['#########', '#4C.....#', '####.####', '#123..R.#', '#########'];
    const gone = wait(press(go(four(layout, 5), 3, RIGHT), 3), 1);
    expect(blocksLeft(gone)).toBe(1);
    expect(blocksLeft(wait(gone, back - 3))).toBe(1);
    const home = wait(gone, back + 1);
    expect(at(home, 0)).toEqual([2, 1]);
    expect(blocksLeft(home)).toBe(2);
    expect(blocksLeft(wait(go(gone, 3, RIGHT), back + 3))).toBe(1);
    expect(blocksLeft(wait(press(go(four(layout, 4), 3, RIGHT), 3), back + 3))).toBe(1);
  });

  it('aren’t there when nobody can have a whistle', () => {
    const layout = ['#######', '#12C34#', '#######'];
    expect(readLayout(layout, 3).blocks).toEqual([]);
    expect(readLayout(layout, 4).blocks).toHaveLength(1);
    expect(readLayout(['#######', '#12Cw.#', '#######'], 2).blocks).toHaveLength(1);
  });
});

describe('the end', () => {
  it('is won as the last block goes', () => {
    let s = go(game(['#####', '#1L.#', '#2R.#', '#####']), 0, RIGHT);
    s = press(s, 0);
    expect(s.end).toBeNull();
    s = press(go(s, 1, RIGHT), 1);
    expect(s).toMatchObject({ end: { won: true }, over: true });
  });

  it('is lost when time runs out, and what’s left shows for a moment', () => {
    const s = wait({ ...game(['#####', '#1L2#', '#####']), left: 1 }, 1.1);
    expect(s).toMatchObject({ end: { won: false }, over: false });
    expect(wait(s, TC.answerSec).over).toBe(true);
    expect(act(s, { k: 'use' }, 0)).toBe(s);
  });

  it('Prepare’s seconds go on the clock', () => {
    expect(crewSec(2, { 'prep.extraSec': 20 })).toBe(TC.tiers[2].sec + 20);
  });
});
