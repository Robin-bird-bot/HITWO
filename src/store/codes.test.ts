/**
 * Codes typed into Settings on the menu: DEV unlocks everything on the pass
 * (every Locked hiker, every Gallery game, every poster).
 */
import { describe, expect, it } from 'vitest';
import { lockOf } from '../content/hikerLocks';
import { POSTER_KEYS } from '../content/posters';
import { ROSTER } from '../content/roster';
import { MINIGAMES_BY_CATEGORY } from '../minigames/catalog';
import { CARD_TILE_KEYS } from '../minigames/galleryTiles';
import { applyCode, codeOf, unlockEverything } from './codes';
import { createPassStore } from './passStore';
import { memoryStorage } from './test/memoryStorage';

const NOW = '2026-12-05T20:00:00.000Z';
let r = 0;
const rand = () => (r = (r * 9301 + 49297) % 233280) / 233280;

function twoPasses() {
  const storage = memoryStorage();
  const passes = createPassStore({ storage, now: () => NOW, rand });
  const a = passes.make({ name: 'Claude', color: 'blue', favorite: 'finn' });
  const b = passes.make({ name: 'Other', color: 'red', favorite: 'ellie' });
  if (!a.ok || !b.ok) throw new Error('make');
  const record = (id: string) => passes.getSnapshot().list.passes.find((p) => p.id === id)!.record;
  return { storage, passes, a: a.pass, b: b.pass, record };
}

describe('codes', () => {
  it('DEV, in any case and with spaces around it; anything else is no code', () => {
    expect(codeOf('DEV')).toBe('DEV');
    expect(codeOf('  dev ')).toBe('DEV');
    expect(codeOf('DEVV')).toBeNull();
    expect(codeOf('')).toBeNull();
  });

  it('DEV unlocks every Locked hiker, every game and every poster; WIP hikers stay WIP', () => {
    const { a } = twoPasses();
    const p = unlockEverything(a);
    const locked = ROSTER.filter((h) => lockOf(h.id, [], false) === 'locked').map((h) => h.id);
    expect(locked.length).toBeGreaterThan(0);
    for (const id of locked) expect(lockOf(id, p.record.unlocked, false)).toBe('open');
    for (const h of ROSTER.filter((x) => x.wip)) {
      expect(lockOf(h.id, p.record.unlocked, false)).toBe('wip');
    }
    for (const c of MINIGAMES_BY_CATEGORY) {
      for (const g of c.games) expect(p.record.metGames).toContain(g.id);
    }
    for (const key of POSTER_KEYS) expect(p.record.seenCards).toContain(key);
    // The Minigame Gallery's tiles too, posters or not (Trail Blocked!'s blocks).
    for (const key of CARD_TILE_KEYS) expect(p.record.seenCards).toContain(key);
    expect(p.record.seenCards).toContain('trail-blocked--chop');
  });

  it('typing it twice changes nothing more, and keeps what the pass had', () => {
    const { a } = twoPasses();
    const had = { ...a, record: { ...a.record, metGames: ['bee-attack'] } };
    const once = applyCode(had, 'DEV')!;
    const twice = applyCode(once, 'DEV')!;
    expect(twice.record).toEqual(once.record);
    expect(new Set(once.record.metGames).size).toBe(once.record.metGames.length);
  });

  it('through the store: saved on the pass it was typed on, and no other', () => {
    const { passes, a, b, record } = twoPasses();
    expect(passes.enterCode(a.id, 'nope')).toBe(false);
    expect(record(a.id).unlocked).toEqual([]);
    expect(passes.enterCode(a.id, 'dev')).toBe(true);
    expect(record(a.id).unlocked.length).toBeGreaterThan(0);
    expect(record(b.id).unlocked).toEqual([]);
    expect(record(b.id).metGames).toEqual([]);
  });
});
