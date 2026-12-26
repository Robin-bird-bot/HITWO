/** Who's watching a practice (97-co-op-changes.md, section 4.2). */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { createWatchers, parseWatchSaid, type WatchSaid } from './practiceWatch';

const said = (on: boolean, all = false): WatchSaid => ({
  id: 'x',
  to: 0,
  on,
  ...(all ? { all: true } : {}),
});

describe('who’s watching', () => {
  it('is nobody until someone says so, and nobody again once they stop', () => {
    const who = createWatchers();
    expect(who.seats(0)).toEqual([]);
    expect(who.needAll()).toBe(false);
    who.hear(2, said(true), 0);
    who.hear(1, said(true), 0);
    expect(who.seats(10)).toEqual([1, 2]);
    who.hear(2, said(false), 20);
    expect(who.seats(30)).toEqual([1]);
  });

  it('gives all of it to one who’s new, or who missed some, once', () => {
    const who = createWatchers();
    who.hear(1, said(true), 0);
    expect(who.needAll()).toBe(true);
    expect(who.needAll()).toBe(false);
    who.hear(1, said(true), 100);
    expect(who.needAll()).toBe(false);
    who.hear(1, said(true, true), 200);
    expect(who.needAll()).toBe(true);
  });

  it('forgets one whose link is gone', () => {
    const who = createWatchers();
    who.hear(1, said(true), 0);
    const gone = BALANCE.online.minigames.watchPractice.goneSec * 1000;
    expect(who.seats(gone)).toEqual([1]);
    expect(who.seats(gone + 1)).toEqual([]);
  });

  it('reads only what’s a message', () => {
    expect(parseWatchSaid({ id: 'x', to: 1, on: true, all: true })).toEqual({
      id: 'x',
      to: 1,
      on: true,
      all: true,
    });
    for (const v of [null, 1, {}, { id: 'x', to: '1', on: true }, { id: 'x', to: 1 }])
      expect(parseWatchSaid(v)).toBeNull();
  });
});
