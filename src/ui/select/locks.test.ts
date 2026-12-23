/**
 * Locked hikers, Character Keys and WIP (49-tutorial-gallery-and-rewards.md,
 * section 3; 55, section 12): the open ten, WIP worked out from the trees, a key only opens
 * Locked hikers, unlocks per pass, dev mode, and RANDOM picking only open
 * hikers; and Hiker Select drawing it.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { addKey } from '../../store/packs';
import { createPassStore } from '../../store/passStore';
import { memoryStorage } from '../../store/test/memoryStorage';
import { HikerSelect } from './HikerSelect';
import { canPlace, EMPTY_PARTY, fillRandom, members } from './selection';
import { canUnlock, lockOf, openHikerIds, readyHikerIds } from '../../content/hikerLocks';
import { ROSTER } from '../../content/roster';
import { TREES_BY_HIKER } from '../../content/trails/trees';
import { makeWip } from '../../content/wipHiker.testkit';

const names = (ids: readonly string[]) =>
  ids.map((id) => ROSTER.find((h) => h.id === id)!.name).sort();
const withLock = (l: string, unlocked: string[] = [], dev = false) =>
  ROSTER.filter((h) => lockOf(h.id, unlocked, dev) === l).map((h) => h.id);

describe('who’s locked (3.1)', () => {
  it('the ten starters are open from the start (55, section 12)', () => {
    expect(BALANCE.keys.openFromStart).toEqual([
      'mom',
      'wyatt',
      'finn',
      'ellie',
      'gdog',
      'grandpaWink',
      'cody',
      'grandpaSherman',
      'pearl',
      'brutus',
    ]);
    expect(names(withLock('open'))).toEqual(
      [
        ...['Ellie', 'Finn', 'Gdog', 'Grandpa Wink', 'Mom', 'Wyatt'],
        ...['Cody', 'Grandpa Sherman', 'Pearl', 'Brutus'],
      ].sort(),
    );
  });

  it('every other hiker with Skill Trails is Locked: the spec’s 18, the five of 55 (section 26), the four of 58, the two of 77, the four of 85', () => {
    expect(names(withLock('locked'))).toEqual(
      [
        ...['Duke', 'Scarlet', 'Hershal'],
        ...['Sinjon', 'Kai', 'Boss & Gracie', 'Loki', 'Coco', 'Catie', 'Melissa', 'Erin'],
        ...['Jackson', 'Anni', 'Ben', 'Madeline', 'Agility Finn', 'Nosework Ellie'],
        ...['Muffin', 'Mindy', 'Wywee', 'Graduate Mom', 'Pepper', 'Goldie'],
        // Dec 9 (58-hikers-unlocks-and-crafters.md, sections 1 to 4).
        ...['Nathan', 'Mitchell', 'Leah', 'Prepared Wink'],
        // Dec 21, part 2 (77-new-hikers-citro-tub-and-sounds.md, sections 1 and 2).
        ...['Showqueen Gdog', 'Modern Art Erin'],
        // Dec 22 (85-holiday-hikers-skill-trails.md, section 1).
        ...['Grammy Clause', 'Lelf', 'Redolph', 'Grinch'],
      ].sort(),
    );
  });

  it('WIP is worked out from the trees: every hiker without Skill Trails', () => {
    // Nobody since Dec 22 (85, section 1): the four holiday hikers were the last.
    expect(withLock('wip')).toEqual([]);
    expect(ROSTER.every((h) => TREES_BY_HIKER.has(h.id))).toBe(true);
    for (const id of ['grammyClause', 'lelf', 'grinch', 'redolf'])
      expect(lockOf(id, [], false), id).toBe('locked');
    expect(lockOf('no-such-hiker', [], true)).toBe('wip');
  });

  it('dev mode opens every Locked hiker, but WIP stay WIP', () => {
    expect(withLock('locked', [], true)).toEqual([]);
    expect(openHikerIds([], true)).toHaveLength(ROSTER.length);
    const undo = makeWip('lelf');
    expect(withLock('wip', [], true)).toEqual(['lelf']);
    expect(openHikerIds([], true)).toHaveLength(ROSTER.length - 1);
    undo();
  });

  it('a key only opens a Locked hiker', () => {
    expect(canUnlock('duke', [], false)).toBe(true);
    expect(canUnlock('mom', [], false)).toBe(false);
    expect(canUnlock('cody', [], false)).toBe(false);
    // Mitchell is Locked since Dec 9 (58), Lelf since Dec 22 (85).
    expect(canUnlock('lelf', [], false)).toBe(true);
    expect(canUnlock('mitchell', [], false)).toBe(true);
    expect(canUnlock('duke', ['duke'], false)).toBe(false);
    // A WIP hiker can't be unlocked, and an unlocked WIP id does nothing.
    const undo = makeWip('lelf');
    expect(canUnlock('lelf', [], false)).toBe(false);
    expect(lockOf('lelf', ['lelf'], false)).toBe('wip');
    undo();
    expect(lockOf('duke', ['duke'], false)).toBe('open');
  });

  it('a pass’s favorite can be any hiker who isn’t WIP', () => {
    expect(readyHikerIds()).toHaveLength(ROSTER.length);
    expect(readyHikerIds()).toContain('cody');
    expect(readyHikerIds()).toContain('mitchell');
    const undo = makeWip('lelf');
    expect(readyHikerIds()).not.toContain('lelf');
    undo();
  });
});

describe('unlocks are kept per pass (3.1)', () => {
  it('unlocking on one pass leaves the other locked, and it’s saved', () => {
    const storage = memoryStorage();
    let r = 0;
    const passes = createPassStore({
      storage,
      now: () => '2026-12-05T15:00:00.000Z',
      rand: () => (r = (r * 9301 + 49297) % 233280) / 233280,
    });
    const a = passes.make({ name: 'Wyatt', color: 'blue', favorite: 'finn' });
    const b = passes.make({ name: 'Mom', color: 'gold', favorite: 'mom' });
    if (!a.ok || !b.ok) throw new Error('pass');
    // The welcome gift buys a golden key; Duke takes 1.
    passes.spend(a.pass.id, { kind: 'gold', n: 50 }, (p) => addKey(p, 'gold'));
    expect(passes.unlockHiker(a.pass.id, 'duke', 'gold')).toBe(true);
    expect(passes.unlockHiker(a.pass.id, 'duke', 'gold')).toBe(true);
    const list = passes.getSnapshot().list.passes;
    expect(list.find((p) => p.id === a.pass.id)!.record.unlocked).toEqual(['duke']);
    expect(list.find((p) => p.id === a.pass.id)!.keys.gold).toBe(0);
    expect(list.find((p) => p.id === b.pass.id)!.record.unlocked).toEqual([]);
    // Read back from storage.
    const again = createPassStore({ storage, now: () => '', rand: () => 0.5 });
    const saved = again.getSnapshot().list.passes.find((p) => p.id === a.pass.id)!;
    expect(saved.record.unlocked).toEqual(['duke']);
  });
});

describe('picking (3.1)', () => {
  const isOpen = (id: string) => lockOf(id, ['duke'], false) === 'open';

  it('RANDOM picks only open hikers', () => {
    for (let i = 0; i < 40; i++) {
      let x = i / 40;
      const rand = () => (x = (x * 7.31 + 0.137) % 1);
      const party = members(fillRandom(EMPTY_PARTY, rand, isOpen));
      expect(party).toHaveLength(4);
      expect(party.every(isOpen)).toBe(true);
    }
  });

  it('a Locked or WIP hiker can’t go in a spot; an unlocked one can', () => {
    expect(canPlace(EMPTY_PARTY, 'scarlet', 0, isOpen)).toBe(false);
    expect(canPlace(EMPTY_PARTY, 'lelf', 0, isOpen)).toBe(false);
    expect(canPlace(EMPTY_PARTY, 'duke', 0, isOpen)).toBe(true);
    expect(canPlace(EMPTY_PARTY, 'mom', 0, isOpen)).toBe(true);
  });
});

describe('Hiker Select (3.2, 3.3)', () => {
  const screen = (unlocked: string[] = [], remembered?: { party: (string | null)[] }) =>
    renderToStaticMarkup(
      createElement(HikerSelect, {
        keys: { unlocked, dev: false, wallet: null, onUnlock: () => {} },
        ...(remembered ? { remembered: { party: remembered.party, starts: {} } } : {}),
        onStart: () => {},
        onBack: () => {},
      }),
    );

  it('KEYS ∞ beside RANDOM (and TEAM BUILDER, section 4.1)', () => {
    const html = screen();
    expect(html).toMatch(
      />RANDOM<\/button><button[^>]*>TEAM BUILDER<\/button><button[^>]*data-keys="true"[^>]*>.*KEYS<svg/,
    );
    expect(html).toContain('aria-label="Keys: infinite. Pick a locked hiker to unlock."');
  });

  it('Locked cards have a padlock and their tooltip; WIP cards a stamp and theirs', () => {
    const undo = makeWip('lelf');
    const html = screen();
    undo();
    expect(html).toContain('data-lock="locked"');
    expect(html).toContain('title="Locked. Use a key to unlock this hiker."');
    expect(html).toContain('data-lock="wip"');
    expect(html).toContain(
      'title="Work in progress: this hiker’s Skill Trails aren’t in the game yet."',
    );
    expect(html).toContain('>WIP</span>');
    expect(html).toContain('10 to pick from');
  });

  it('an unlocked hiker is open on that pass', () => {
    expect(screen(['duke'])).toContain('11 to pick from');
  });

  it('a remembered party keeps only hikers this pass can pick', () => {
    const html = screen([], { party: ['mom', 'duke', null, null] });
    expect(html).toContain('aria-label="Hiker 2: empty"');
    expect(html).not.toContain('aria-label="Hiker 1: empty"');
  });
});
