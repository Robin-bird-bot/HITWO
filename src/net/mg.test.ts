/** A minigame online, as the host keeps it (88-minigames-online.md, section 1). */
import { describe, expect, it } from 'vitest';
import type { Fill } from '../minigames/prepare';
import { passFailResult } from '../minigames/lineup';
import {
  allIn,
  allSeen,
  mgStep,
  newFrame,
  parseMgFrame,
  parseMgOp,
  started,
  turnNow,
  type MgFrame,
  type MgHike,
  type MgOp,
} from './mg';

const hike: MgHike = {
  id: 'L:bees:4',
  turns: [
    { seat: 0, hikers: ['ash', 'birch'] },
    { seat: 1, hikers: ['cedar'] },
  ],
  here: [0, 1, 2],
};
const fill = (hiker: string): Fill => ({
  hiker,
  thing: { kind: 'resource', id: 'fur' } as Fill['thing'],
  effect: 'extra',
});
const run = (f: MgFrame, ...ops: [number, MgOp][]) =>
  ops.reduce((x, [by, op]) => mgStep(x, op, by, hike), f);
const won = (...ids: string[]) => passFailResult(ids, () => true);

describe('Prepare', () => {
  it('each player fills slots with their own hikers’ things only', () => {
    const f = run(newFrame(hike.id), [0, { k: 'fill', slot: 'a#0', fill: fill('ash') }]);
    expect(f.fills['a#0']?.hiker).toBe('ash');
    expect(run(f, [1, { k: 'fill', slot: 'a#1', fill: fill('ash') }])).toBe(f);
    // Nor can they empty or take over another player's.
    expect(run(f, [1, { k: 'fill', slot: 'a#0', fill: null }])).toBe(f);
    expect(run(f, [1, { k: 'fill', slot: 'a#0', fill: fill('cedar') }])).toBe(f);
    expect(run(f, [0, { k: 'fill', slot: 'a#0', fill: null }]).fills).toEqual({});
  });

  it('starts when everyone who plays is READY; a change to Prepare asks again', () => {
    let f = run(newFrame(hike.id), [0, { k: 'ready', on: true }]);
    expect(f.turns).toBeNull();
    f = run(f, [1, { k: 'fill', slot: 'a#0', fill: fill('cedar') }]);
    expect(f.ready).toEqual([]);
    // A player with nobody in it has nothing to press.
    expect(run(f, [2, { k: 'ready', on: true }])).toBe(f);
    f = run(f, [0, { k: 'ready', on: true }], [1, { k: 'ready', on: true }]);
    expect(f.turns).toEqual(hike.turns);
    expect(turnNow(f)).toBe(0);
  });

  it('starts without a player whose hikers went to the host', () => {
    const f = run(newFrame(hike.id), [0, { k: 'ready', on: true }]);
    const alone = { ...hike, turns: [{ seat: 0, hikers: ['ash', 'birch', 'cedar'] }], here: [0] };
    expect(started(f, alone).turns).toEqual(alone.turns);
  });
});

describe('playing', () => {
  const on = run(newFrame(hike.id), [0, { k: 'ready', on: true }], [1, { k: 'ready', on: true }]);

  it('takes each turn’s result from its own player, or from the host’s bot', () => {
    expect(run(on, [1, { k: 'result', turn: 0, result: won('ash') }])).toBe(on);
    const one = run(on, [0, { k: 'result', turn: 0, result: won('ash', 'birch') }]);
    expect(turnNow(one)).toBe(1);
    expect(allIn(one)).toBe(false);
    const bot = run(one, [0, { k: 'result', turn: 1, result: won('cedar'), late: true }]);
    expect(allIn(bot)).toBe(true);
    expect(bot.late).toEqual([1]);
    // Once it's in, a late one doesn't change it.
    expect(run(bot, [1, { k: 'result', turn: 1, result: won() }])).toBe(bot);
  });

  it('waits for CONTINUE from everyone here, players without a hiker in it too', () => {
    let f = run(
      on,
      [0, { k: 'result', turn: 0, result: won('ash', 'birch') }],
      [1, { k: 'result', turn: 1, result: won('cedar') }],
      [0, { k: 'seen' }],
      [1, { k: 'seen' }],
    );
    expect(allSeen(f, hike)).toBe(false);
    f = run(f, [2, { k: 'seen' }]);
    expect(allSeen(f, hike)).toBe(true);
    expect(allSeen({ ...f, seen: [0, 1] }, { ...hike, here: [0, 1] })).toBe(true);
  });
});

describe('the messages', () => {
  it('reads what it sends, and drops anything else', () => {
    const ops: MgOp[] = [
      { k: 'fill', slot: 'a#0', fill: fill('ash') },
      { k: 'fill', slot: 'a#0', fill: null },
      { k: 'ready', on: true },
      { k: 'result', turn: 1, result: won('cedar') },
      { k: 'seen' },
    ];
    for (const op of ops) expect(parseMgOp(JSON.parse(JSON.stringify(op)))).toEqual(op);
    const f = run(newFrame(hike.id), [0, { k: 'ready', on: true }]);
    expect(parseMgFrame(JSON.parse(JSON.stringify(f)))).toEqual(f);
    for (const bad of [
      null,
      3,
      { k: 'win' },
      { k: 'fill', slot: 1, fill: null },
      { k: 'result' },
    ]) {
      expect(parseMgOp(bad)).toBeNull();
    }
    expect(parseMgFrame({ id: 'x' })).toBeNull();
  });
});
