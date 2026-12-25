/**
 * Codes typed into Settings on the menu: DEV unlocks everything on the pass
 * (every Locked hiker, every Gallery game, every poster); SYLLABUS gives
 * golden caps once a pass (76-daily-paths-geocache-and-gallery.md, section 10),
 * and so does XMAS; ROSEBUD gives them every time (Wyatt, Dec 25).
 */
import { describe, expect, it } from 'vitest';
import { lockOf } from '../content/hikerLocks';
import { POSTER_KEYS } from '../content/posters';
import { ROSTER } from '../content/roster';
import { MINIGAMES_BY_CATEGORY } from '../minigames/catalog';
import { CARD_TILE_KEYS } from '../minigames/galleryTiles';
import { BALANCE } from '../config/balance';
import { applyCode, codeLine, CODES, codeOf, unlockEverything } from './codes';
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
    const once = applyCode(had, 'DEV').pass;
    const twice = applyCode(once, 'DEV').pass;
    expect(twice.record).toEqual(once.record);
    expect(new Set(once.record.metGames).size).toBe(once.record.metGames.length);
  });

  it('through the store: saved on the pass it was typed on, and no other', () => {
    const { passes, a, b, record } = twoPasses();
    expect(passes.enterCode(a.id, 'nope')).toBe('no');
    expect(record(a.id).unlocked).toEqual([]);
    expect(passes.enterCode(a.id, 'dev')).toBe('unlocked');
    expect(record(a.id).unlocked.length).toBeGreaterThan(0);
    expect(record(b.id).unlocked).toEqual([]);
    expect(record(b.id).metGames).toEqual([]);
  });

  it('SYLLABUS: 20 golden caps, once a pass', () => {
    expect(CODES).toEqual(['DEV', 'SYLLABUS', 'XMAS', 'ROSEBUD']);
    expect(codeOf(' syllabus ')).toBe('SYLLABUS');
    expect(BALANCE.codes.syllabus).toBe(20);
    const { a } = twoPasses();
    const first = applyCode(a, 'SYLLABUS');
    expect(first.said).toBe('caps');
    expect(first.pass.caps.gold).toBe(a.caps.gold + 20);
    expect(first.pass.codesUsed).toEqual(['SYLLABUS']);
    // Not caps earned by playing (Claude's call).
    expect(first.pass.capsEarned).toEqual(a.capsEarned);
    const again = applyCode(first.pass, 'syllabus');
    expect(again).toEqual({ pass: first.pass, said: 'used' });
    expect(applyCode(a, 'nope')).toEqual({ pass: a, said: 'no' });
  });

  it('XMAS: 200 golden caps, once a pass, whatever else was used', () => {
    const { a } = twoPasses();
    const had = applyCode(a, 'SYLLABUS').pass;
    const first = applyCode(had, 'Xmas');
    expect(first.said).toBe('caps');
    expect(first.pass.caps.gold).toBe(had.caps.gold + 200);
    expect(first.pass.codesUsed).toEqual(['SYLLABUS', 'XMAS']);
    expect(applyCode(first.pass, 'XMAS')).toEqual({ pass: first.pass, said: 'used' });
  });

  it('ROSEBUD: 50 golden caps every time, never used up', () => {
    const { a } = twoPasses();
    let p = a;
    for (let i = 1; i <= 3; i++) {
      const next = applyCode(p, 'Rosebud');
      expect(next.said).toBe('caps');
      p = next.pass;
      expect(p.caps.gold).toBe(a.caps.gold + 50 * i);
    }
    expect(p.codesUsed).toEqual(a.codesUsed);
    expect(p.capsEarned).toEqual(a.capsEarned);
  });

  it('Settings’ lines (76-game-text.md)', () => {
    expect(codeLine('unlocked', 'dev')).toBe('Code accepted. Everything on this pass is unlocked.');
    expect(codeLine('caps', ' syllabus ')).toBe('Code accepted. +20 golden caps.');
    expect(codeLine('caps', 'XMAS')).toBe('Code accepted. +200 golden caps.');
    expect(codeLine('caps', 'rosebud')).toBe('Code accepted. +50 golden caps.');
    expect(codeLine('used', 'xmas')).toBe('That code was already used on this pass.');
    expect(codeLine('no', 'nope')).toBe('That code doesn’t work.');
  });

  it('SYLLABUS through the store: the menu’s caps go up once, on that pass only', () => {
    const { passes, a, b } = twoPasses();
    const caps = (id: string) => passes.getSnapshot().list.passes.find((p) => p.id === id)!.caps;
    const had = caps(a.id).gold;
    expect(passes.enterCode(a.id, 'SYLLABUS')).toBe('caps');
    expect(caps(a.id).gold).toBe(had + 20);
    expect(passes.enterCode(a.id, 'SYLLABUS')).toBe('used');
    expect(caps(a.id).gold).toBe(had + 20);
    expect(caps(b.id).gold).toBe(had);
    expect(passes.enterCode(b.id, 'SYLLABUS')).toBe('caps');
  });

  it('ROSEBUD through the store: the menu’s caps go up each time', () => {
    const { passes, a } = twoPasses();
    const gold = () => passes.getSnapshot().list.passes.find((p) => p.id === a.id)!.caps.gold;
    const had = gold();
    for (let i = 0; i < 3; i++) expect(passes.enterCode(a.id, 'rosebud')).toBe('caps');
    expect(gold()).toBe(had + 150);
  });
});
