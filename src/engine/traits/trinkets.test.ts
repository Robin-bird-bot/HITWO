import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { ITEMS, isOffered } from '../../content/items';
import { itemText } from '../items/text';
import { gainXp, partyOf } from '../xp';
import { validateAction } from '../applyAction';
import { fullMana, makeItem } from '../items/make';
import { scavengeSetup } from '../scavenge/setup';
import type { HikerSetup } from '../newGame';
import { END, fixtureGame, fixtureHiker, hiker, run } from '../test/fixtures';
import type { Action, Family, GameState, SlotType } from '../types';
import { xpForLevel } from '../xp';

interface Who {
  slots: { type: SlotType; traitId?: string | null; setting?: { x: string } }[];
  family?: Family;
}

/** Ash and Birch on the trailhead with these slots. */
function game(ash: Who, birch: Who = { slots: [{ type: 'T', traitId: 'leader' }] }, seed = 1) {
  const setup = (id: string, w: Who): HikerSetup => ({
    ...fixtureHiker(id),
    family: w.family ?? 'human',
    slots: w.slots.map((s) => ({
      type: s.type,
      traitId: s.traitId ?? null,
      ...(s.setting ? { setting: s.setting } : {}),
    })),
  });
  return fixtureGame({ seed, hikers: [setup('ash', ash), setup('birch', birch)] });
}
/** Gives Ash the trinket and returns the action that uses it. */
function trinket(s: GameState, itemId: string, extra: Partial<Action> = {}): Action {
  const item = makeItem(s, itemId);
  hiker(s, 'ash').inventory.bag.push(item);
  return {
    type: 'useItem',
    hikerId: 'ash',
    itemUid: item.uid,
    targetId: 'ash',
    ...extra,
  } as Action;
}

describe('Diploma', () => {
  it('a big share of a level’s XP, and the level waits for camp', () => {
    const step = xpForLevel(1) - xpForLevel(0);
    const { min, max } = BALANCE.items.diplomaXp;
    for (let seed = 1; seed <= 10; seed++) {
      const s = game({ slots: [{ type: 'W' }] }, undefined, seed);
      const after = run(s, trinket(s, 'diploma'));
      const xp = hiker(after, 'ash').xp;
      expect(xp).toBeGreaterThanOrEqual(Math.ceil(step * min));
      expect(xp).toBeLessThanOrEqual(Math.ceil(step * max));
      expect(hiker(after, 'ash').inventory.bag).toHaveLength(0);
    }
  });
});

describe('retired trinkets (Phase 10.7: no more giving or swapping traits)', () => {
  it.each(['cherishedPhoto', 'familyPhoto', 'oldPhoto', 'instructionManual'])(
    '%s: never offered; one already in a pack does nothing and reads “Retired”',
    (id) => {
      expect(ITEMS[id]?.retired).toBe(true);
      expect(isOffered(ITEMS[id])).toBe(false);
      expect(itemText(ITEMS[id]!)).toBe('Retired.');
      const s = game({ slots: [{ type: 'W' }] });
      expect(validateAction(s, trinket(s, id, { choice: 'T' }))).toBe(
        `The ${ITEMS[id]?.name} is retired: it doesn’t do anything now.`,
      );
    },
  );
});

describe('trinkets with Mana (37-item-tiers.md, section 5)', () => {
  const carry = (s: GameState, id: string) => {
    const item = makeItem(s, id, { quality: 3 });
    hiker(s, 'ash').inventory.bag.push(item);
    return item;
  };
  const mana = (id: string) => fullMana(ITEMS[id]!, 3);

  it('Field Notebook: XP from scavenging is doubled, and it doesn’t wear per use', () => {
    const s = game({ slots: [] });
    const book = carry(s, 'fieldNotebook');
    expect(book.durability).toBe(mana('fieldNotebook'));
    expect(gainXp(s, hiker(s, 'ash'), 2, 'scavenge', 'test')).toBe(4);
    expect(gainXp(s, hiker(s, 'ash'), 2, 'challenge', 'test')).toBe(2);
    expect(book.durability).toBe(mana('fieldNotebook'));
  });

  it('Mana drops 1 at each day’s camp step, and the trinket goes at 0', () => {
    let s = game({ slots: [] });
    const badge = carry(s, 'meritBadge');
    expect(gainXp(s, hiker(s, 'ash'), 2, 'challenge', 'test')).toBe(
      2 + BALANCE.items.meritBadge.xp,
    );
    // Not by phase: only at camp.
    s = run(s, END);
    expect(hiker(s, 'ash').inventory.bag[0]?.durability).toBe(mana('meritBadge'));
    s = run(s, END, END);
    const worn = hiker(s, 'ash').inventory.bag.find((i) => i.uid === badge.uid);
    expect(worn?.durability).toBe(mana('meritBadge') - 1);
    worn!.durability = 1;
    s = run(s, END, END, END);
    expect(hiker(s, 'ash').inventory.bag).toHaveLength(0);
  });

  it('Mana comes from tier and Quality; one-use and permanent trinkets have none', () => {
    const s = game({ slots: [] });
    expect(makeItem(s, 'luckyClover', { quality: 1 }).durability).toBe(4);
    expect(makeItem(s, 'luckyClover', { quality: 5 }).durability).toBe(7);
    for (const id of ['diploma', 'associatesDegree', 'mysteriousPen', 'wallet', 'energySerum']) {
      expect(makeItem(s, id).durability, id).toBeUndefined();
    }
  });

  it('Lucky Clover: +1 Luck while carried; Fitbit: XP for each move', () => {
    let s = game({ slots: [] });
    const before = scavengeSetup(s, hiker(s, 'ash')).luck;
    carry(s, 'luckyClover');
    expect(scavengeSetup(s, hiker(s, 'ash')).luck).toBe(before + 1);
    carry(s, 'fitbit');
    const xp = partyOf(s).xp;
    s = run(s, { type: 'move', hikerId: 'ash', toTileId: 'L' });
    expect(partyOf(s).xp).toBeGreaterThan(xp);
  });

  it('both Phase 10.7 trinkets are Tier I now, and offered', () => {
    for (const id of ['fieldNotebook', 'meritBadge']) {
      expect(ITEMS[id]?.tier).toBe(1);
      expect(isOffered(ITEMS[id])).toBe(true);
    }
  });
});

describe('skill points and the Mysterious Pen (37-item-tiers.md)', () => {
  const use = (s: GameState, id: string): GameState => {
    const item = makeItem(s, id);
    hiker(s, 'ash').inventory.bag.push(item);
    return run(s, { type: 'useItem', hikerId: 'ash', itemUid: item.uid, targetId: 'ash' });
  };

  it('Book for Dummies: +1 skill point; YouTube Tutorial: 1 to 5', () => {
    let s = game({ slots: [] });
    const points = partyOf(s).points;
    s = use(s, 'bookForDummies');
    expect(partyOf(s).points).toBe(points + 1);
    s = use(s, 'youtubeTutorial');
    expect(partyOf(s).points).toBeGreaterThanOrEqual(points + 2);
    expect(partyOf(s).points).toBeLessThanOrEqual(points + 6);
  });

  it('Associate’s Degree: 20–40% of a level', () => {
    let s = game({ slots: [] });
    const xp = partyOf(s).xp;
    s = use(s, 'associatesDegree');
    const step = xpForLevel(partyOf(s).level + 1) - xpForLevel(partyOf(s).level);
    expect(partyOf(s).xp - xp).toBeGreaterThanOrEqual(Math.floor(step * 0.2));
    expect(partyOf(s).xp - xp).toBeLessThanOrEqual(Math.ceil(step * 0.4) + 1);
  });
});

describe('a Diploma', () => {
  it('fills most of the way to the party’s next level (Phase 10.7)', () => {
    let s = game({ slots: [{ type: 'W' }] });
    s = run(s, trinket(s, 'diploma'));
    const xp = s.party?.xp ?? 0;
    const { min, max } = BALANCE.items.diplomaXp;
    expect(xp).toBeGreaterThanOrEqual(Math.ceil(xpForLevel(1) * min));
    expect(xp).toBeLessThanOrEqual(Math.ceil(xpForLevel(1) * max));
    expect(hiker(s, 'ash').pendingLevels).toBeUndefined();
    expect(s.traitPick).toBeUndefined();
  });
});
