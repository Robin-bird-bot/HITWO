/**
 * The messages (61-play-together-test.md, sections 5 and 10): good ones
 * pass, bad shapes and unknown `t` are dropped (never thrown), the version
 * check, and the joiner's color when it clashes.
 */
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
    helloOf(mom, ['blue', 'orange']),
    { t: 'welcome', host: wyatt, joiner: mom },
    { t: 'full' },
    { t: 'version', v: 1 },
    { t: 'start' },
    { t: 'back' },
    { t: 'pos', seq: 0, x: 160.5, y: 114, moving: true },
    { t: 'pos', seq: 12, x: -3, y: 0, moving: false },
    { t: 'ping', id: 1700000000000 },
    { t: 'pong', id: 5 },
    { t: 'bye' },
  ];
  it('pass as they were sent', () => {
    for (const m of good) expect(parseMsg(wire(m)), m.t).toEqual(m);
  });

  it('a hello without its colors reads them as none', () => {
    expect(parseMsg({ t: 'hello', v: PROTOCOL_VERSION, card: mom })).toEqual({
      t: 'hello',
      v: PROTOCOL_VERSION,
      card: mom,
      colors: [],
    });
  });

  it('extra fields are left behind', () => {
    expect(parseMsg({ t: 'start', extra: 1 })).toEqual({ t: 'start' });
    expect(parseMsg({ t: 'welcome', host: { ...wyatt, hat: 'x' }, joiner: mom })).toEqual({
      t: 'welcome',
      host: wyatt,
      joiner: mom,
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
    { t: 'welcome', host: wyatt },
    { t: 'welcome', host: wyatt, joiner: null },
    { t: 'version' },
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
  it('is 1, and only the same version matches', () => {
    expect(PROTOCOL_VERSION).toBe(1);
    expect(sameVersion(PROTOCOL_VERSION)).toBe(true);
    expect(sameVersion(PROTOCOL_VERSION + 1)).toBe(false);
    expect(sameVersion(0)).toBe(false);
  });

  it("another version's hello still reads, so the host can answer with its own", () => {
    expect(parseMsg({ t: 'hello', v: 2 })).toEqual({ t: 'hello', v: 2, card: null, colors: [] });
    expect(parseMsg({ t: 'hello', v: 2, card: { name: 1 } })).toEqual({
      t: 'hello',
      v: 2,
      card: null,
      colors: [],
    });
  });

  it('a hello carries this version', () => {
    expect(helloOf(mom, ['blue'])).toEqual({
      t: 'hello',
      v: PROTOCOL_VERSION,
      card: mom,
      colors: ['blue'],
    });
  });
});

describe("the joiner's color", () => {
  it('stays when it differs from the host', () => {
    expect(fixJoinerColor(mom, ['blue', 'orange'], 'orange')).toEqual(mom);
  });

  it("moves to their second spot's color when it's the host's", () => {
    const clash = { ...mom, colorId: 'orange' };
    expect(fixJoinerColor(clash, ['orange', 'pink', 'blue'], 'orange').colorId).toBe('pink');
  });

  it('else the first other color in their list that is free', () => {
    const clash = { ...mom, colorId: 'orange' };
    expect(fixJoinerColor(clash, ['orange'], 'orange').colorId).toBe('orange');
    expect(fixJoinerColor(clash, ['orange', 'orange', 'teal'], 'orange').colorId).toBe('teal');
    expect(fixJoinerColor(clash, [], 'orange')).toEqual(clash);
  });
});
