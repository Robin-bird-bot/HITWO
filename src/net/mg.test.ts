/** A minigame online, as the host keeps it (88-minigames-online.md, section 1). */
import { describe, expect, it } from 'vitest';
import type { Fill } from '../minigames/prepare';
import { passFailResult } from '../minigames/lineup';
import {
  allIn,
  allSeen,
  camerasSeat,
  goDue,
  mgStep,
  newFrame,
  notSet,
  parseMgFrame,
  parseMgOp,
  roleOf,
  started,
  turnNow,
  type MgFrame,
  type MgHike,
  type MgOp,
} from './mg';

const hike: MgHike = {
  id: 'L:bees:4',
  mode: 'queue',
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

describe('everyone at once, and everyone in one game', () => {
  const both: [number, MgOp][] = [
    [0, { k: 'ready', on: true }],
    [1, { k: 'ready', on: true }],
  ];
  const each = { ...hike, mode: 'each' as const };
  const one = { ...hike, mode: 'one' as const };
  const step = (h: MgHike) => (f: MgFrame, by: number, op: MgOp) => mgStep(f, op, by, h);

  it('starts once every player’s game is up and their Line up is done', () => {
    const on = run(newFrame(hike.id, 'each'), ...both);
    expect(notSet(on, each)).toEqual([0, 1]);
    expect(goDue(on, each)).toBe(false);
    const set = step(each)(step(each)(on, 0, { k: 'set' }), 1, { k: 'set' });
    expect(goDue(set, each)).toBe(true);
    // Once it's been told when, that's it.
    expect(goDue({ ...set, goAt: 5 }, each)).toBe(false);
    // A player whose link is lost isn't waited for.
    expect(goDue(step(each)(on, 0, { k: 'set' }), { ...each, away: [1] })).toBe(true);
    // Nor does one with nobody in it count.
    expect(step(each)(on, 2, { k: 'set' })).toBe(on);
  });

  it('at once: a result from each player, in any order', () => {
    const on = run(newFrame(hike.id, 'each'), ...both);
    expect(on.results).toEqual([null, null]);
    const f = step(each)(on, 1, { k: 'result', turn: 1, result: won('cedar') });
    expect(allIn(f)).toBe(false);
    expect(allIn(step(each)(f, 0, { k: 'result', turn: 0, result: won('ash') }))).toBe(true);
  });

  it('one game: a shared line where each player moves their own hikers', () => {
    const on = run(newFrame(hike.id, 'one'), ...both);
    expect(on.line).toEqual(['ash', 'birch', 'cedar']);
    const set = step(one)(on, 0, { k: 'set' });
    const moved = step(one)(set, 1, { k: 'place', hiker: 'cedar', to: 0 });
    expect(moved.line).toEqual(['cedar', 'ash', 'birch']);
    // The line they were set for has changed, so it asks again.
    expect(moved.set).toEqual([]);
    expect(step(one)(set, 1, { k: 'place', hiker: 'ash', to: 2 })).toBe(set);
    expect(step(one)(set, 1, { k: 'place', hiker: 'cedar', to: 2 })).toBe(set);
    // Nothing moves once it's told to start.
    const going = { ...set, goAt: 5 };
    expect(step(one)(going, 1, { k: 'place', hiker: 'cedar', to: 0 })).toBe(going);
  });

  it('a co-op game: a player takes a place in line, and whoever had it takes theirs', () => {
    const on = run(newFrame(hike.id, 'one'), ...both);
    const set = step(one)(on, 0, { k: 'set' });
    const swapped = step(one)(set, 1, { k: 'job', to: 0 });
    expect(swapped.line).toEqual(['cedar', 'ash', 'birch']);
    expect(swapped.set).toEqual([]);
    // There are two players, so there's no third place; and their own changes nothing.
    expect(step(one)(set, 1, { k: 'job', to: 2 })).toBe(set);
    expect(step(one)(set, 1, { k: 'job', to: 1 })).toBe(set);
    expect(step(one)({ ...set, goAt: 5 }, 1, { k: 'job', to: 0 })).toMatchObject({ line: on.line });
    expect(parseMgOp({ k: 'job', to: 1 })).toEqual({ k: 'job', to: 1 });
    expect(parseMgOp({ k: 'job', to: 'first' })).toBeNull();
  });

  it('who goes in: everyone in the station, and one on the cameras at most', () => {
    const on = run(newFrame(hike.id, 'one'), ...both);
    expect(camerasSeat(on.roles)).toBeNull();
    expect(roleOf(on.roles, 1)).toBe('station');
    const set = step(one)(on, 0, { k: 'set' });
    const cams: MgOp = { k: 'role', role: 'cameras' };
    const mom = step(one)(set, 1, cams);
    expect(camerasSeat(mom.roles)).toBe(1);
    // What they were set for has changed, so it asks again.
    expect(mom.set).toEqual([]);
    // A second one's refused, until the first is back in the station.
    expect(step(one)(mom, 0, cams)).toBe(mom);
    const back = step(one)(mom, 1, { k: 'role', role: 'station' });
    expect(camerasSeat(step(one)(back, 0, cams).roles)).toBe(0);
    // Nobody else's to pick, nothing once it's told to start, and not before Line up.
    expect(step(one)(mom, 2, cams)).toBe(mom);
    expect(step(one)({ ...set, goAt: 5 }, 1, cams)).toMatchObject({ roles: {} });
    const early = newFrame(hike.id, 'one');
    expect(step(one)(early, 1, cams)).toBe(early);
    // With one player in it, someone has to go in.
    const alone = { ...on, turns: [on.turns![0]!] };
    expect(step(one)(alone, 0, cams)).toBe(alone);
  });

  it('the picks reach every device', () => {
    const on = run(newFrame(hike.id, 'one'), ...both);
    const mom = step(one)(on, 1, { k: 'role', role: 'cameras' });
    const heard = parseMgFrame(JSON.parse(JSON.stringify(mom)));
    expect(heard && camerasSeat(heard.roles)).toBe(1);
    expect(parseMgFrame({ ...mom, roles: { 1: 'roof' } })).toBeNull();
    expect(parseMgOp({ k: 'role', role: 'cameras' })).toEqual({ k: 'role', role: 'cameras' });
    expect(parseMgOp({ k: 'role', role: 'roof' })).toBeNull();
  });

  it('one game: one result, from the host’s copy', () => {
    const on = run(newFrame(hike.id, 'one'), ...both);
    expect(on.results).toEqual([null]);
    const all = won('ash', 'birch', 'cedar');
    expect(step(one)(on, 1, { k: 'result', turn: 0, result: all })).toBe(on);
    expect(allIn(step(one)(on, 0, { k: 'result', turn: 0, result: all }))).toBe(true);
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
