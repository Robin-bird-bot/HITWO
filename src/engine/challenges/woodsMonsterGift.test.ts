/**
 * The Woods Monster's gift (84-woods-monster-entrance-gift-and-song.md,
 * section 4): with Abundance high he takes an opportunity's place and holds
 * out three tomes, and the whole party gets the one they pick.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { CARDS, OPPORTUNITIES } from '../../content/challenges';
import { WOODS_MONSTER_GIFT_ID } from '../../content/minigameChallenges';
import { ITEMS } from '../../content/items';
import { deserialize, serialize } from '../save';
import { validateAction } from '../applyAction';
import { fixtureGame, hiker, place, run } from '../test/fixtures';
import type { GameState, MonsterGift } from '../types';
import { playable } from './pick';
import { revealTile } from './reveal';
import { monsterRoll } from './woodsMonster';
import { drawGifts, GIFT_COUNT, giftHelps } from './woodsMonsterGift';

const WM = BALANCE.woodsMonster;

/** A seed whose roll on L is under the least his gift can be. */
const LUCKY = (() => {
  for (let seed = 1; seed < 50000; seed++)
    if (monsterRoll({ seed, sectionIndex: 0 }, 'L') < WM.gift.chance[0]) return seed;
  throw new Error('no seed');
})();

/** Ash and Birch land on L, an opportunity nobody has seen, with Abundance high. */
function meet(change: (s: GameState) => void = () => {}, cardId = 'nap-time', seed = LUCKY) {
  const s = fixtureGame({ seed, challenges: true });
  s.abundance = 18;
  s.section.tiles.L!.revealedCard = { cardId, ...playable(2), hidden: true };
  for (const id of ['ash', 'birch']) {
    place(s, id, 'L', { energy: 4, appetite: 5, morale: 6 });
    hiker(s, id).cameFrom = 'T';
  }
  change(s);
  revealTile(s, 'L', ['ash', 'birch']);
  return s;
}
const active = (s: GameState) => s.hikers.filter((h) => h.status === 'active');
/** The gift he's made to hold in his first tome, then taken. */
function take(s: GameState, gift: MonsterGift): GameState {
  s.challenge = { ...s.challenge!, gifts: [gift] };
  return run(s, { type: 'takeMonsterGift', pick: 0 });
}

describe('84 section 1: which opportunities he takes', () => {
  it('any he can, keeping the card he took, with three tomes', () => {
    const s = meet();
    expect(s.challenge).toMatchObject({
      cardId: WOODS_MONSTER_GIFT_ID,
      replaced: { cardId: 'nap-time' },
    });
    expect(s.challenge!.gifts).toHaveLength(GIFT_COUNT);
    expect(s.woodsMonsterDay).toBe(s.day);
  });

  it('never Hot Springs, a card the party has seen, or a Mystery, extreme or Choice space', () => {
    const soaks = OPPORTUNITIES.filter((c) => c.kind === 'opportunity' && c.soaks);
    expect(soaks.length).toBeGreaterThan(0);
    for (const c of soaks) expect(meet(undefined, c.id).challenge?.cardId, c.id).toBe(c.id);
    const not = (change: (s: GameState) => void) =>
      expect(meet(change).challenge?.cardId).not.toBe(WOODS_MONSTER_GIFT_ID);
    not((s) => delete s.section.tiles.L!.revealedCard!.hidden);
    not((s) => (s.section.goggles = { until: 0, cause: 'Goggle Maps' }));
    not((s) => (s.section.tiles.L!.special = 'mystery'));
    not((s) => (s.section.tiles.L!.special = 'extreme'));
    not((s) => {
      s.section.tiles.L!.special = 'choice';
      s.section.tiles.L!.revealedCard!.alternative = 'mysterious-berries';
    });
    // An Opportunity space is his to take.
    expect(meet((s) => (s.section.tiles.L!.special = 'opportunity')).challenge?.cardId).toBe(
      WOODS_MONSTER_GIFT_ID,
    );
  });

  it('never with Abundance under 16', () => {
    expect(meet((s) => (s.abundance = 15)).challenge?.cardId).toBe('nap-time');
  });
});

describe('84 section 4.2: his three tomes', () => {
  const same = (a: MonsterGift, b: MonsterGift) => JSON.stringify(a) === JSON.stringify(b);

  it('are three different gifts, none that would do nothing', () => {
    for (let seed = 1; seed <= 120; seed++) {
      const s = fixtureGame({ seed, challenges: true });
      if (seed % 3 === 0) hiker(s, 'ash').injuries = 1;
      if (seed % 2 === 0) hiker(s, 'birch').stats.energy = 3;
      const gifts = drawGifts(s, 'L');
      expect(gifts).toHaveLength(3);
      gifts.forEach((g, i) => {
        expect(giftHelps(s, g), JSON.stringify(g)).toBe(true);
        expect(gifts.some((o, j) => j !== i && same(o, g))).toBe(false);
      });
    }
  });

  it('everyone full and nobody hurt: no tome that fills or heals', () => {
    const s = fixtureGame({ seed: 4, challenges: true });
    for (const h of s.hikers) h.stats = { energy: 10, appetite: 10, morale: 10 };
    for (const kind of ['appetite', 'energy', 'morale', 'heal'] as const)
      expect(giftHelps(s, { kind })).toBe(false);
    const gifts = drawGifts(s, 'L');
    expect(gifts).toHaveLength(3);
    expect(gifts.every((g) => g.kind === 'condition' || g.kind === 'item')).toBe(true);
  });

  it('a reload deals the same three', () => {
    const s = meet();
    const back = deserialize(serialize(s));
    if (!back.ok) throw new Error(back.reason);
    expect(back.state.challenge!.gifts).toEqual(s.challenge!.gifts);
    expect(meet().challenge!.gifts).toEqual(s.challenge!.gifts);
  });
});

describe('84 section 4.3: the whole party gets it', () => {
  it('a stat to full, for every active hiker wherever they are', () => {
    for (const kind of ['appetite', 'energy', 'morale'] as const) {
      const s = take(
        meet((g) => g.hikers.forEach((h) => (h.stats[kind] = 3))),
        { kind },
      );
      expect(active(s).length).toBeGreaterThan(2);
      for (const h of active(s)) expect(h.stats[kind], `${h.id} ${kind}`).toBe(10);
      expect(s.challenge).toBeUndefined();
    }
  });

  it('an injury healed each', () => {
    const s = take(
      meet((g) => g.hikers.forEach((h, i) => (h.injuries = i % 3))),
      { kind: 'heal' },
    );
    expect(s.hikers.map((h) => h.injuries)).toEqual(
      s.hikers.map((_, i) => Math.max(0, (i % 3) - 1)),
    );
  });

  it('a good condition for [3] days', () => {
    expect(WM.gifts.conditionDays).toBe(3);
    for (const condition of WM.gifts.conditions) {
      const s = take(meet(), { kind: 'condition', condition });
      for (const h of active(s))
        expect(h.conditions.find((c) => c.id === condition)).toMatchObject({
          remaining: 3,
          unit: 'days',
        });
    }
  });

  it('a Tier IV item each', () => {
    const before = meet();
    const had = new Map(before.hikers.map((h) => [h.id, h.inventory.bag.length]));
    const s = take(before, { kind: 'item' });
    for (const h of active(s)) {
      expect(h.inventory.bag.length, h.id).toBe(had.get(h.id)! + 1);
      expect(ITEMS[h.inventory.bag.at(-1)!.itemId]!.tier).toBe(4);
    }
  });

  it('is in the log, and a tome that isn’t there is refused', () => {
    const s = meet();
    expect(validateAction(s, { type: 'takeMonsterGift', pick: 3 })).toMatch(/one of his gifts/);
    const got = s.challenge!.gifts![1]!;
    const after = run(s, { type: 'takeMonsterGift', pick: 1 });
    expect(after.log.find((e) => e.kind === 'monsterGift')).toMatchObject({
      gift: got,
      hikerIds: active(s).map((h) => h.id),
    });
    expect(validateAction(after, { type: 'takeMonsterGift', pick: 0 })).toBeTruthy();
    expect(CARDS[WOODS_MONSTER_GIFT_ID]?.kind).toBe('opportunity');
  });
});
