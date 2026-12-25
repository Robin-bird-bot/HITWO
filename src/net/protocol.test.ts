/**
 * The messages (61-play-together-test.md, sections 5 and 10): good ones
 * pass, bad shapes and unknown `t` are dropped (never thrown), the version
 * check, and the joiner's color when it clashes.
 */
import { DEFAULT_SETUP, newSettings } from './roomSettings';
import { game } from '../engine/online/testing';
import { savedHikeOf } from './continueHike';
import { newSelect } from './selectRules';
import { describe, expect, it } from 'vitest';
import {
  fixJoinerColor,
  helloOf,
  parseMsg,
  PROTOCOL_VERSION,
  sameVersion,
  type Msg,
  type PlayerCard,
} from './protocol';

const wyatt: PlayerCard = { name: 'Wyatt', portrait: 'gdog', colorId: 'orange' };
const mom: PlayerCard = { name: 'Mom', portrait: 'coco', colorId: 'blue' };

/** Through JSON, as every link sends them. */
const wire = (v: unknown): unknown => JSON.parse(JSON.stringify(v));

describe('good messages', () => {
  const good: Msg[] = [
    helloOf(mom, ['blue', 'orange'], ['loki'], 'pass-mom'),
    { t: 'welcome', you: 1, cards: [wyatt, mom] },
    {
      t: 'lobby',
      you: 1,
      spots: [
        { card: wyatt, kind: null, ping: null },
        { card: mom, kind: 'relay', ping: 48 },
      ],
    },
    { t: 'select', n: 3, op: { op: 'color', colorId: 'teal' } },
    { t: 'selected', state: newSelect(['orange', 'blue', 'yellow']) },
    { t: 'selected', state: newSelect(['orange', 'blue'], [0, 1, 1, null]) },
    { t: 'settings', settings: newSettings(DEFAULT_SETUP, 2) },
    {
      t: 'settings',
      settings: { ...newSettings(DEFAULT_SETUP, 2), presets: ['Cozy'], preset: 0, level: 'custom' },
      news: { kind: 'preset', name: 'Cozy' },
    },
    {
      t: 'settings',
      settings: {
        ...newSettings({ ...DEFAULT_SETUP, saved: [savedHikeOf(game(), 2)!], hostPass: 'w' }, 2),
        resume: 2,
      },
      news: { kind: 'saved', level: 'medium', day: 1 },
    },
    { t: 'resumed', you: 1, cards: [wyatt, mom] },
    { t: 'color', colorId: 'teal' },
    { t: 'colorNo', seat: 0 },
    { t: 'pass', unlocked: ['loki'], colors: ['blue', 'teal'] },
    { t: 'lob', seq: 4, at: [{ x: 160.5, y: 200, f: -1, d: 'sit:2 roast' }] },
    {
      t: 'lob',
      seq: 5,
      at: [{ x: 160, y: 200, f: 1, d: '' }, null],
      camp: {
        cone: { x: 59, y: 125, vx: 0, vy: 0 },
        score: [2, 1],
        best: 5,
        left: [3, 3, 2, 0, 3, 3, 3],
        waited: 1.2,
      },
    },
    { t: 'kick', vx: 72, vy: 0 },
    { t: 'take', spot: 'rock' },
    { t: 'took', spot: 'rock', ok: true },
    { t: 'lobEvent', p: 1, e: { k: 'find', res: 'stone', n: 2 } },
    { t: 'lobEvent', p: 1, e: { k: 'give', to: 0, id: 'coffee' } },
    { t: 'give', to: 0, id: 'coffee', q: 4 },
    { t: 'pack', run: 1, id: 3, a: { do: 'take', reel: 2, hiker: 1 } },
    { t: 'packed', run: 1, n: 4, a: { do: 'vote' }, by: 1, id: 3 },
    { t: 'packed', run: 1, n: 5, a: { do: 'resources' }, by: 0 },
    { t: 'packNo', run: 1, id: 3 },
    { t: 'full' },
    { t: 'started' },
    { t: 'version', v: 1 },
    { t: 'start' },
    { t: 'back' },
    { t: 'pos', seq: 0, x: 160.5, y: 114, moving: true },
    { t: 'pos', seq: 12, x: -3, y: 0, moving: false },
    { t: 'pos', seq: 12, x: -3, y: 0, moving: false, p: 2 },
    { t: 'ping', id: 1700000000000 },
    { t: 'pong', id: 5 },
    { t: 'bye' },
  ];
  it('pass as they were sent', () => {
    for (const m of good) expect(parseMsg(wire(m)), m.t).toEqual(m);
  });

  it('a hello without its colors or unlocked hikers reads them as none', () => {
    expect(parseMsg({ t: 'hello', v: PROTOCOL_VERSION, card: mom })).toEqual({
      t: 'hello',
      v: PROTOCOL_VERSION,
      card: mom,
      colors: [],
      unlocked: [],
      pass: '',
    });
  });

  it('extra fields are left behind', () => {
    expect(parseMsg({ t: 'start', extra: 1 })).toEqual({ t: 'start' });
    expect(parseMsg({ t: 'welcome', you: 1, cards: [{ ...wyatt, hat: 'x' }, mom] })).toEqual({
      t: 'welcome',
      you: 1,
      cards: [wyatt, mom],
    });
  });
});

describe('bad shapes and unknown kinds', () => {
  const throwing = Object.defineProperty({}, 't', {
    get() {
      throw new Error('no');
    },
    enumerable: true,
  });
  const bad: unknown[] = [
    null,
    undefined,
    'hello',
    42,
    [],
    [{ t: 'start' }],
    {},
    { t: 7 },
    { t: 'nope' },
    { t: 'HELLO', v: 1, card: mom },
    { t: 'hello' },
    { t: 'hello', v: '1', card: mom },
    { t: 'hello', v: PROTOCOL_VERSION },
    { t: 'hello', v: PROTOCOL_VERSION, card: { name: 'Mom', portrait: 'coco' } },
    { t: 'hello', v: PROTOCOL_VERSION, card: mom, colors: 'blue' },
    { t: 'hello', v: PROTOCOL_VERSION, card: mom, colors: ['blue', 3] },
    { t: 'hello', v: PROTOCOL_VERSION, card: mom, unlocked: [1] },
    { t: 'welcome', cards: [wyatt, mom] },
    { t: 'welcome', you: 2, cards: [wyatt, mom] },
    { t: 'welcome', you: 1, cards: [wyatt, null] },
    { t: 'lobby', you: 0, spots: [{ card: null }] },
    { t: 'resumed', you: 2, cards: [wyatt, mom] },
    { t: 'resumed', cards: [wyatt, mom] },
    { t: 'select', op: { op: 'ready', on: true } },
    { t: 'select', n: 1, op: { op: 'ready' } },
    { t: 'select', n: 1, op: { op: 'mine', party: ['nobody', null, null, null], starts: {} } },
    { t: 'selected', state: { ...newSelect(['orange', 'blue']), owners: [0, 1, 2, 3] } },
    { t: 'version' },
    { t: 'settings', settings: { ...newSettings(DEFAULT_SETUP, 2), level: 'nightmare' } },
    { t: 'settings', settings: { ...newSettings(DEFAULT_SETUP, 2), boxes: [0, 0, 1] } },
    { t: 'lob', seq: 1 },
    { t: 'kick', vx: Number.NaN, vy: 0 },
    { t: 'take', spot: 'bell' },
    { t: 'lobEvent', p: 0, e: { k: 'find', res: 'gold', n: 1 } },
    { t: 'lobEvent', p: 0, e: { k: 'made', id: 'toString' } },
    { t: 'give', to: 1, id: 'coffee', q: 9 },
    { t: 'pos', seq: 1, x: 1, y: 2 },
    { t: 'pos', seq: -1, x: 1, y: 2, moving: true },
    { t: 'pos', seq: 1.5, x: 1, y: 2, moving: true },
    { t: 'pos', seq: 1, x: '1', y: 2, moving: true },
    { t: 'pos', seq: 1, x: Number.NaN, y: 2, moving: true },
    { t: 'pos', seq: 1, x: 1, y: Number.POSITIVE_INFINITY, moving: true },
    { t: 'pos', seq: 1, x: 1, y: 2, moving: 'yes' },
    { t: 'ping' },
    { t: 'pong', id: '3' },
    throwing,
  ];
  it('are dropped, never thrown', () => {
    bad.forEach((raw, i) => {
      expect(() => parseMsg(raw)).not.toThrow();
      expect(parseMsg(raw), `bad message ${i}`).toBeNull();
    });
  });
});

describe('the version', () => {
  it('is 16 (going on with a saved hike from the Trailhead), and only the same version matches', () => {
    expect(PROTOCOL_VERSION).toBe(16);
    expect(sameVersion(PROTOCOL_VERSION)).toBe(true);
    expect(sameVersion(PROTOCOL_VERSION + 1)).toBe(false);
    expect(sameVersion(0)).toBe(false);
  });

  it("another version's hello still reads, so the host can answer with its own", () => {
    const read = { t: 'hello', v: 1, card: null, colors: [], unlocked: [], pass: '' };
    expect(parseMsg({ t: 'hello', v: 1 })).toEqual(read);
    expect(parseMsg({ t: 'hello', v: 1, card: { name: 1 } })).toEqual(read);
  });

  it('a hello carries this version', () => {
    expect(helloOf(mom, ['blue'], ['loki'])).toEqual({
      t: 'hello',
      v: PROTOCOL_VERSION,
      card: mom,
      colors: ['blue'],
      unlocked: ['loki'],
      pass: '',
    });
  });
});

describe("a joiner's color", () => {
  it('stays when nobody in the room has it', () => {
    expect(fixJoinerColor(mom, ['orange'])).toEqual(mom);
  });

  it('becomes the first of the four defaults that is free', () => {
    const clash = { ...mom, colorId: 'orange' };
    expect(fixJoinerColor(clash, ['orange']).colorId).toBe('blue');
    expect(fixJoinerColor(clash, ['orange', 'blue']).colorId).toBe('yellow');
    expect(fixJoinerColor({ ...mom, colorId: 'pink' }, ['orange', 'blue', 'pink']).colorId).toBe(
      'yellow',
    );
  });
});
