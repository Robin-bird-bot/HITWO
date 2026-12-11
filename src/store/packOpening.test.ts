/**
 * Opening hiker packs (55-medium-fixes-caps-and-the-shop.md, sections 13,
 * 14 and 23's Packs list; 56-custom-black-diamond-and-shop.md, sections 22,
 * 23 and 27: no Choice packs, and repeats paying as they turn; 59-injuries-
 * slots-and-black-diamond.md, section 11: a little as they turn, or cashed
 * in), with a fixed seed.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import { RARITIES, rarityOf, type Rarity } from '../content/hikerLocks';
import { PACKS, PACK_IDS, RANDOM_PACKS, packType, type PackId } from '../content/packs';
import { nextFloat, seedRng } from '../engine/rng';
import {
  bestRarity,
  canCashIn,
  cardOf,
  cashInRest,
  collectRepeat,
  drawHikers,
  drawnCards,
  drawPack,
  keepHikers,
  newCards,
  openBundle,
  pickBundle,
  pickByRarity,
  pickType,
  rewardFor,
  ripPack,
  rollRarity,
  shiftRarity,
  turnPayFor,
  type Reward,
} from './packOpening';
import { hasHiker, packPool, poolFor, soldOut, typeChoices } from './packs';
import { emptyPassList, makePass, normalizePass, PASS_VERSION, type TrailPass } from './passes';
import { earnUnlocks } from './unlocks';
import { cardUnlockId } from '../content/unlocks';

const NOW = '2026-12-08T10:00:00.000Z';

const seeded = (seed: number) => {
  const s = seedRng(seed);
  return () => nextFloat(s);
};

function newPass(over: Partial<TrailPass> = {}): TrailPass {
  const out = makePass(
    emptyPassList(),
    { name: 'Claude', color: 'blue', favorite: 'finn' },
    { now: NOW, rand: seeded(1) },
  );
  if (!out.ok) throw new Error(out.error);
  return { ...out.pass, ...over };
}

/** The pass with these hikers unlocked. */
const owning = (pass: TrailPass, ids: readonly string[]): TrailPass => ({
  ...pass,
  record: { ...pass.record, unlocked: [...pass.record.unlocked, ...ids] },
});

/** The pass with these hikers' repeats used up (out of the pool). */
const complete = (pass: TrailPass, ids: readonly string[]): TrailPass =>
  owning(
    { ...pass, repeats: { ...pass.repeats, ...Object.fromEntries(ids.map((id) => [id, 3])) } },
    ids,
  );

const SEEDS = Array.from({ length: 60 }, (_, i) => i + 1);
/**
 * The hikers a new pass doesn't have. The starters are in the packs too
 * (58-hikers-unlocks-and-crafters.md, section 14), always as repeats: see
 * `STARTERS` and the tests at the end.
 */
const everyone = packPool(newPass());
const pool = everyone.filter((h) => !BALANCE.keys.openFromStart.includes(h.id));
const STARTERS = BALANCE.keys.openFromStart;
const ofRarity = (r: Rarity) => pool.filter((h) => rarityOf(h.id) === r);

describe('55 §13.2: odds', () => {
  it('rolls each rarity about as often as its odds', () => {
    const rand = seeded(7);
    for (const odds of [BALANCE.packs.odds, BALANCE.packs.luckyOdds]) {
      const n = 20000;
      const seen: Record<Rarity, number> = { common: 0, rare: 0, epic: 0, legendary: 0 };
      for (let i = 0; i < n; i++) seen[rollRarity(odds, rand)]++;
      for (const r of RARITIES) expect(Math.abs((100 * seen[r]) / n - odds[r])).toBeLessThan(1.5);
    }
  });

  it('the Lucky Pack rolls about [8] % Legendary', () => {
    const rand = seeded(11);
    let legendary = 0;
    for (let i = 0; i < 10000; i++)
      if (rollRarity(BALANCE.packs.luckyOdds, rand) === 'legendary') legendary++;
    expect(legendary / 100).toBeGreaterThan(7);
    expect(legendary / 100).toBeLessThan(9);
  });

  it('an empty rarity gives its share to the next one down, then up', () => {
    const only =
      (...rs: Rarity[]) =>
      (r: Rarity) =>
        rs.includes(r);
    expect(shiftRarity('legendary', only('common', 'rare', 'epic'))).toBe('epic');
    expect(shiftRarity('legendary', only('common', 'rare'))).toBe('rare');
    expect(shiftRarity('epic', only('legendary'))).toBe('legendary');
    expect(shiftRarity('common', only('rare', 'legendary'))).toBe('rare');
    expect(shiftRarity('rare', only('common', 'epic'))).toBe('common');
    expect(shiftRarity('rare', only())).toBeNull();
  });

  it('a pack draws from the next rarity down when its roll is empty', () => {
    const epics = ofRarity('epic');
    const commons = ofRarity('common');
    expect(epics.length).toBeGreaterThan(0);
    const rand = seeded(3);
    // Every roll Legendary; with none of them here, they all come from Epic.
    const allLegendary = { common: 0, rare: 0, epic: 0, legendary: 100 };
    for (let i = 0; i < 50; i++) {
      const h = pickByRarity([...epics, ...commons], allLegendary, rand)!;
      expect(rarityOf(h.id)).toBe('epic');
    }
    // Every roll Common with no Commons: up to Rare.
    const rares = ofRarity('rare');
    const allCommon = { common: 100, rare: 0, epic: 0, legendary: 0 };
    for (let i = 0; i < 50; i++) {
      const h = pickByRarity([...rares, ...epics], allCommon, rand)!;
      expect(rarityOf(h.id)).toBe('rare');
    }
  });

  it('a pack’s best card is its rarest', () => {
    expect(bestRarity(['common', 'epic', 'rare'])).toBe('epic');
    expect(bestRarity([])).toBe('common');
  });
});

describe('55 §13.3: the rules', () => {
  it('every card in a typed pack shares the type', () => {
    for (const pack of PACK_IDS.filter((p) => PACKS[p].type)) {
      for (const seed of SEEDS) {
        const draw = drawPack(newPass(), pack, undefined, seeded(seed))!;
        const type = packType(draw.type)!;
        expect(type.kind).toBe(PACKS[pack].type);
        expect(draw.cards.every((id) => type.has(everyone.find((h) => h.id === id)!))).toBe(true);
      }
    }
  });

  it('a typed pack given its type (a retired Choice pack’s saved one) draws from it', () => {
    const offered = typeChoices(newPass(), 'class').find((c) => c.offered && c.total >= 3)!;
    for (const seed of SEEDS.slice(0, 20)) {
      const draw = drawPack(newPass(), 'randomClass', offered.type.id, seeded(seed))!;
      expect(draw.type).toBe(offered.type.id);
      expect(draw.cards.every((id) => offered.type.has(everyone.find((h) => h.id === id)!))).toBe(
        true,
      );
    }
  });

  it('random types are only offered ones, preferring ones with new hikers', () => {
    const pass = newPass();
    const families = typeChoices(pass, 'family').filter((c) => c.offered);
    expect(families.length).toBeGreaterThan(1);
    // Own every hiker of the first offered family: it stays offered, but has no one new.
    const owned = owning(
      pass,
      pool.filter((h) => families[0]!.type.has(h)).map((h) => h.id),
    );
    const fresh = typeChoices(owned, 'family').filter((c) => c.offered && c.fresh > 0);
    const picked = new Set(SEEDS.map((s) => pickType(owned, 'randomFamily', seeded(s))));
    expect(picked.has(families[0]!.type.id)).toBe(fresh.some((c) => c.type === families[0]!.type));
    for (const id of picked) expect(fresh.some((c) => c.type.id === id)).toBe(true);
    // With no new hikers anywhere, any offered type.
    const all = owning(
      pass,
      pool.map((h) => h.id),
    );
    const any = new Set(SEEDS.map((s) => pickType(all, 'randomFamily', seeded(s))));
    for (const id of any)
      expect(typeChoices(all, 'family').find((c) => c.type.id === id)?.offered).toBe(true);
  });

  it('a type under [2] is never offered or picked, and a small type’s pack holds all of it', () => {
    const pass = newPass();
    for (const kind of ['class', 'family', 'difficulty'] as const) {
      const under = typeChoices(pass, kind).filter((c) => c.total < BALANCE.packs.minType);
      for (const c of under) expect(c.offered).toBe(false);
      const randomPack = RANDOM_PACKS.find((p) => PACKS[p].type === kind)!;
      for (const seed of SEEDS)
        expect(under.some((c) => c.type.id === pickType(pass, randomPack, seeded(seed)))).toBe(
          false,
        );
    }
    // Cut a family down to 2: its pack holds both.
    const big = typeChoices(pass, 'family').find((c) => c.total >= 3)!;
    const members = everyone.filter((h) => big.type.has(h)).map((h) => h.id);
    const cut = complete(pass, members.slice(2));
    for (const seed of SEEDS.slice(0, 10)) {
      const draw = drawPack(cut, 'randomFamily', big.type.id, seeded(seed))!;
      expect([...draw.cards].sort()).toEqual(members.slice(0, 2).sort());
    }
  });

  it('no hiker twice in a pack', () => {
    for (const pack of PACK_IDS.filter((p) => PACKS[p].draws > 0))
      for (const seed of SEEDS) {
        const draw = drawPack(newPass(), pack, undefined, seeded(seed));
        if (!draw) continue;
        expect(new Set(draw.cards).size).toBe(draw.cards.length);
        expect(draw.cards.length).toBeLessThanOrEqual(PACKS[pack].draws);
      }
  });

  it('holds at least one new hiker while any are missing', () => {
    // Own all but one hiker in the pool: every Random Hiker and Mega Pack has them.
    const last = pool[pool.length - 1]!.id;
    const pass = owning(
      newPass(),
      pool.filter((h) => h.id !== last).map((h) => h.id),
    );
    for (const pack of ['randomHiker', 'mega', 'mini'] as PackId[])
      for (const seed of SEEDS)
        expect(drawHikers(pass, pack, undefined, seeded(seed))).toContain(last);
  });

  it('the Mega Pack draws 5, the Mini Pack 2, most packs 3', () => {
    const pass = newPass();
    expect(drawHikers(pass, 'mega', undefined, seeded(2))).toHaveLength(5);
    expect(drawHikers(pass, 'mini', undefined, seeded(2))).toHaveLength(2);
    expect(drawHikers(pass, 'randomHiker', undefined, seeded(2))).toHaveLength(3);
    expect(drawHikers(pass, 'lucky', undefined, seeded(2))).toHaveLength(3);
  });

  it('the Variant Pack draws only variants', () => {
    for (const seed of SEEDS) {
      const draw = drawPack(newPass(), 'variant', undefined, seeded(seed))!;
      for (const id of draw.cards)
        expect(everyone.find((h) => h.id === id)?.variantOf).toBeTruthy();
    }
  });

  it('the Lucky Pack never draws a hiker the pass has, and sells out with none left', () => {
    const some = pool.slice(0, Math.floor(pool.length / 2)).map((h) => h.id);
    const pass = owning(newPass(), some);
    for (const seed of SEEDS)
      for (const id of drawHikers(pass, 'lucky', undefined, seeded(seed)))
        expect(some).not.toContain(id);
    const all = owning(
      newPass(),
      pool.map((h) => h.id),
    );
    expect(soldOut(all, 'lucky')).toBe(true);
    expect(drawPack(all, 'lucky', undefined, seeded(1))).toBeNull();
    // ...with fewer than 3 left, it draws them all.
    const two = pool.slice(0, 2).map((h) => h.id);
    const nearly = owning(
      newPass(),
      pool.filter((h) => !two.includes(h.id)).map((h) => h.id),
    );
    expect([...drawHikers(nearly, 'lucky', undefined, seeded(4))].sort()).toEqual([...two].sort());
  });

  it('after the 3rd repeat a hiker is never drawn again', () => {
    const gone = pool[0]!.id;
    const pass = complete(newPass(), [gone]);
    expect(poolFor(pass, 'randomHiker').some((h) => h.id === gone)).toBe(false);
    for (const pack of ['randomHiker', 'mega', 'mini'] as PackId[])
      for (const seed of SEEDS)
        expect(drawHikers(pass, pack, undefined, seeded(seed))).not.toContain(gone);
  });

  it('an item with an empty pool sells out', () => {
    const done = complete(
      newPass(),
      everyone.map((h) => h.id),
    );
    for (const pack of PACK_IDS) expect(soldOut(done, pack)).toBe(true);
    expect(soldOut(done, 'goldKey')).toBe(false);
  });
});

describe('55 §13.1: bundles', () => {
  it('open into 2 or 3 of the four Random packs', () => {
    for (const seed of SEEDS) {
      const set = pickBundle(newPass(), 'boosterSet', seeded(seed));
      const box = pickBundle(newPass(), 'boosterBox', seeded(seed));
      expect(set).toHaveLength(2);
      expect(box).toHaveLength(3);
      for (const p of [...set, ...box]) expect(RANDOM_PACKS).toContain(p);
    }
  });

  it('never a sold-out one', () => {
    // One hiker left in the pool: the typed Random packs are sold out (no type has 2).
    const keep = pool[0]!.id;
    const pass = complete(
      newPass(),
      everyone.filter((h) => h.id !== keep).map((h) => h.id),
    );
    expect(soldOut(pass, 'randomClass')).toBe(true);
    for (const seed of SEEDS)
      expect(pickBundle(pass, 'boosterBox', seeded(seed))).toEqual([
        'randomHiker',
        'randomHiker',
        'randomHiker',
      ]);
  });
});

/** A reward as one sum of each currency. */
const add = (a: Reward, b: Reward): Required<Reward> => ({
  gold: (a.gold ?? 0) + (b.gold ?? 0),
  keys: (a.keys ?? 0) + (b.keys ?? 0),
  prism: (a.prism ?? 0) + (b.prism ?? 0),
});
/** What the pass gained between two moments. */
const gained = (before: TrailPass, after: TrailPass): Required<Reward> => ({
  gold: after.caps.gold - before.caps.gold,
  keys: after.keys.gold - before.keys.gold,
  prism: after.caps.prism - before.caps.prism,
});

describe('55 §13.4, 56 §23 and 59 §11: repeats pay a little as they turn', () => {
  /** A pass with a ripped pack (Random Hiker unless named) holding these hikers. */
  const rippedWith = (pass: TrailPass, ids: string[], pack: PackId = 'randomHiker'): TrailPass => ({
    ...pass,
    unopened: [{ pack, draw: { cards: ids } }],
  });
  /** A pass with a ripped Random Hiker pack holding `id` (and two others). */
  const ripped = (pass: TrailPass, id: string): TrailPass =>
    rippedWith(pass, [
      id,
      ...pool
        .filter((h) => h.id !== id)
        .slice(0, 2)
        .map((h) => h.id),
    ]);

  it('turning a repeat counts it and pays its turn pay at once (each rarity, each step)', () => {
    for (const rarity of RARITIES) {
      const hiker = ofRarity(rarity)[0];
      if (!hiker) continue;
      for (let step = 1; step <= 3; step++) {
        const before = owning(newPass({ repeats: step > 1 ? { [hiker.id]: step - 1 } : {} }), [
          hiker.id,
        ]);
        const out = collectRepeat(ripped(before, hiker.id), 0, hiker.id)!;
        const r = turnPayFor(rarity, step);
        expect(r.gold).toBe(BALANCE.packs.turnPay[rarity][step - 1]);
        expect(out.pass.repeats[hiker.id]).toBe(step);
        expect(gained(before, out.pass)).toEqual({ gold: r.gold, keys: 0, prism: 0 });
        expect(out.pass.capsEarned.gold - before.capsEarned.gold).toBe(r.gold);
        expect(out.card).toMatchObject({
          step,
          reward: r,
          cashIn: rewardFor(rarity, step),
          last: step === 3,
        });
        expect(out.card.cashed).toBeUndefined();
        expect(out.pass.unopened[0]?.draw?.counted).toEqual([hiker.id]);
        // The pack is still open: turning isn't keeping.
        expect(out.pass.packsOpened).toBe(before.packsOpened);
      }
    }
  });

  it('pays as the tables say', () => {
    expect(BALANCE.packs.turnPay).toEqual({
      common: [3, 5, 8],
      rare: [5, 7, 10],
      epic: [7, 10, 12],
      legendary: [8, 12, 15],
    });
    expect(turnPayFor('rare', 2)).toEqual({ gold: 7 });
    expect(rewardFor('common', 1)).toEqual({ gold: 10 });
    expect(rewardFor('rare', 3)).toEqual({ keys: 1 });
    expect(rewardFor('epic', 3)).toEqual({ keys: 1, prism: 1 });
    expect(rewardFor('legendary', 2)).toEqual({ keys: 1 });
    expect(rewardFor('legendary', 3)).toEqual({ keys: 2, prism: 1 });
  });

  it('turning it again (closing and reopening the pack) doesn’t pay again', () => {
    const id = ofRarity('common')[0]!.id;
    const pass = ripped(owning(newPass(), [id]), id);
    const once = collectRepeat(pass, 0, id)!;
    expect(collectRepeat(once.pass, 0, id)).toBeNull();
    // Closed and reloaded: the draw keeps what was paid, and ripping gives it back.
    const back = normalizePass(JSON.parse(JSON.stringify(once.pass)))!;
    expect(back.unopened[0]?.draw?.counted).toEqual([id]);
    expect(collectRepeat(back, 0, id)).toBeNull();
    const again = ripPack(back, 0, seeded(3))!;
    if (!('draw' in again)) throw new Error('no draw');
    expect(again.pass).toBe(back);
    // It comes back turned and paid, showing the step it paid.
    const [card] = drawnCards(back, again.draw);
    expect(card).toMatchObject({ id, have: true, step: 1, counted: 0, paid: true });
    expect(drawnCards(back, again.draw)[1]?.paid).toBeUndefined();
    expect(back.caps.gold - pass.caps.gold).toBe(turnPayFor('common', 1).gold);
  });

  it('two ripped packs with the same repeat each show the step they paid', () => {
    const id = ofRarity('common')[0]!.id;
    const others = pool.filter((h) => h.id !== id).map((h) => h.id);
    const base = owning(newPass(), [id]);
    const pass: TrailPass = {
      ...base,
      unopened: [
        { pack: 'randomHiker', draw: { cards: [id, others[0]!, others[1]!] } },
        { pack: 'randomHiker', draw: { cards: [id, others[2]!, others[3]!] } },
      ],
    };
    const a = collectRepeat(pass, 0, id)!;
    const b = collectRepeat(a.pass, 1, id)!;
    expect(b.pass.repeats[id]).toBe(2);
    const back = normalizePass(JSON.parse(JSON.stringify(b.pass)))!;
    const [inA] = drawnCards(back, back.unopened[0]!.draw!);
    const [inB] = drawnCards(back, back.unopened[1]!.draw!);
    expect(inA).toMatchObject({ step: 1, counted: 0, paid: true, last: false });
    expect(inB).toMatchObject({ step: 2, counted: 1, paid: true });
  });

  it('pays nothing for a new hiker, or a hiker not in the pack', () => {
    const [a, b] = pool;
    const pass = ripped(newPass(), a!.id);
    expect(collectRepeat(pass, 0, a!.id)).toBeNull();
    const stranger = pool.find((h) => !pass.unopened[0]!.draw!.cards.includes(h.id))!;
    expect(collectRepeat(owning(pass, [stranger.id]), 0, stranger.id)).toBeNull();
    expect(collectRepeat(pass, 3, b!.id)).toBeNull();
  });

  it('a pack of only repeats pays each a little as it turns, then cashes 1 in for its full pay', () => {
    const three = pool.slice(0, 3).map((h) => h.id);
    const start = rippedWith(owning(newPass(), three), three);
    let p = start;
    for (const id of three) p = collectRepeat(p, 0, id)!.pass;
    const turned = three.reduce<Reward>((n, id) => add(n, turnPayFor(rarityOf(id), 1)), {});
    expect(gained(start, p)).toEqual(add(turned, {}));
    for (const id of three) expect(p.repeats[id]).toBe(1);
    // Every one can be cashed in: one must be picked (CASH IN; its words are in opening.test.ts).
    expect(three.every((id) => canCashIn(p.unopened[0]!.draw!, id))).toBe(true);
    expect(keepHikers(p, 0, [])).toBeNull();
    const [cash] = three;
    const out = keepHikers(p, 0, [cash!])!;
    expect(out.kept).toEqual([]);
    expect(out.cashed?.card).toMatchObject({ id: cash, step: 1, cashed: true });
    expect(out.cashed?.paid).toEqual(cashInRest(rarityOf(cash!), 1));
    expect(out.pass.unopened).toEqual([]);
    expect(out.pass.packsOpened).toBe(start.packsOpened + 1);
    // The cashed-in one came to its full pay in all; the others kept their turn pay.
    const full = rewardFor(rarityOf(cash!), 1);
    const rest = three.slice(1).reduce<Reward>((n, id) => add(n, turnPayFor(rarityOf(id), 1)), {});
    expect(gained(start, out.pass)).toEqual(add(full, rest));
    // Cashing in doesn't count it again.
    expect(out.pass.repeats).toEqual(p.repeats);
  });

  it('a repeat can be cashed in instead of a new hiker, once it has turned', () => {
    const [a, b] = pool;
    const pass = rippedWith(owning(newPass({ repeats: { [a!.id]: 1 } }), [a!.id]), [a!.id, b!.id]);
    expect(newCards(pass, pass.unopened[0]!.draw!)).toEqual([b!.id]);
    // Not turned yet: it can't be (and nothing chosen isn't enough).
    expect(keepHikers(pass, 0, [a!.id])).toBeNull();
    expect(keepHikers(pass, 0, [])).toBeNull();
    // [a, b] with a not turned: b is the first that can be chosen.
    const took = keepHikers(pass, 0, [a!.id, b!.id])!;
    expect(took.kept.map((c) => c.id)).toEqual([b!.id]);
    expect(took.cashed).toBeNull();
    expect(took.pass.caps).toEqual(pass.caps);
    // Turned, then cashed in: no new hiker, the rest of its pay, and the step stays.
    const turned = collectRepeat(pass, 0, a!.id)!.pass;
    const out = keepHikers(turned, 0, [a!.id])!;
    expect(out.kept).toEqual([]);
    expect(hasHiker(out.pass, b!.id)).toBe(false);
    expect(out.pass.repeats[a!.id]).toBe(2);
    const r = rarityOf(a!.id);
    expect(gained(pass, out.pass)).toEqual(add(rewardFor(r, 2), {}));
    // Taking the new hiker instead keeps only the turn pay.
    const kept = keepHikers(turned, 0, [b!.id])!;
    expect(kept.cashed).toBeNull();
    expect(gained(pass, kept.pass)).toEqual(add(turnPayFor(r, 2), {}));
    expect(kept.pass.repeats[a!.id]).toBe(2);
  });

  it('cashing in comes to the full reward: keys and prismatic caps whole, golden caps less the turn pay', () => {
    for (const rarity of RARITIES) {
      for (let step = 1; step <= 3; step++) {
        const full = rewardFor(rarity, step);
        const rest = cashInRest(rarity, step);
        const turn = turnPayFor(rarity, step);
        expect(rest.keys ?? 0).toBe(full.keys ?? 0);
        expect(rest.prism ?? 0).toBe(full.prism ?? 0);
        expect((rest.gold ?? 0) + (turn.gold ?? 0)).toBe(Math.max(full.gold ?? 0, turn.gold ?? 0));
      }
    }
    expect(cashInRest('common', 2)).toEqual({ gold: 10 });
    // Rare's last: a golden key in full; the turn pay's golden caps are kept.
    expect(cashInRest('rare', 3)).toEqual({ keys: 1 });
  });

  it('counts once toward the Prismatic card, cashed in or not; the next repeat pays at the next step', () => {
    const hiker = ofRarity('common')[0]!;
    const id = hiker.id;
    let p = owning(newPass(), [id]);
    for (let step = 1; step <= 3; step++) {
      p = ripped(p, id);
      p = collectRepeat(p, 0, id)!.pass;
      // Cashed in the 1st and 3rd times, a new hiker taken the 2nd: it never counts again.
      const pick = step === 2 ? p.unopened[0]!.draw!.cards[1]! : id;
      p = keepHikers(p, 0, [pick])!.pass;
      expect(p.repeats[id]).toBe(step);
    }
    expect(earnUnlocks(p).unlocks).toContain(cardUnlockId('prism', id));
  });

  it('a repeat at 2 of 3 turns to 3 of 3, pays the last reward and leaves the pool', () => {
    const hiker = ofRarity('epic')[0]!;
    const pass = ripped(owning(newPass({ repeats: { [hiker.id]: 2 } }), [hiker.id]), hiker.id);
    expect(packPool(pass).some((h) => h.id === hiker.id)).toBe(true);
    const out = collectRepeat(pass, 0, hiker.id)!;
    const r = turnPayFor('epic', 3);
    expect(out.card).toMatchObject({ counted: 2, step: 3, last: true, reward: r });
    expect(out.pass.repeats[hiker.id]).toBe(3);
    expect(gained(pass, out.pass)).toEqual({ gold: r.gold, keys: 0, prism: 0 });
    expect(packPool(out.pass).some((h) => h.id === hiker.id)).toBe(false);
    // Shown again (reopened), it's the last repeat, paid.
    expect(drawnCards(out.pass, out.pass.unopened[0]!.draw!)[0]).toMatchObject({
      step: 3,
      last: true,
      paid: true,
    });
  });

  it('a new hiker is unlocked, once', () => {
    const id = pool[0]!.id;
    const out = keepHikers(ripped(newPass(), id), 0, [id])!;
    expect(out.pass.record.unlocked).toEqual([id]);
    expect(out.kept[0]).toMatchObject({ have: false, step: 0, reward: null });
    expect(out.pass.caps).toEqual(newPass().caps);
  });

  it('the Mini Pack keeps every new one, and cashes in each repeat in full as it turns', () => {
    const [a, b, c] = pool;
    const pass = rippedWith(owning(newPass(), [a!.id]), [a!.id, b!.id], 'mini');
    const turning = collectRepeat(pass, 0, a!.id)!;
    const full = rewardFor(rarityOf(a!.id), 1);
    expect(turning.card).toMatchObject({ step: 1, reward: full, cashed: true });
    expect(gained(pass, turning.pass)).toEqual(add(full, {}));
    const turned = turning.pass;
    expect(turned.unopened[0]!.draw!.cashed).toEqual([a!.id]);
    expect(canCashIn(turned.unopened[0]!.draw!, a!.id)).toBe(false);
    expect(drawnCards(turned, turned.unopened[0]!.draw!, true)[0]).toMatchObject({
      paid: true,
      cashed: true,
      reward: full,
    });
    const out = keepHikers(turned, 0, [])!;
    expect(out.kept.map((k) => k.id)).toEqual([b!.id]);
    expect(out.cashed).toBeNull();
    expect(out.pass.repeats[a!.id]).toBe(1);
    expect(out.pass.caps).toEqual(turned.caps);
    expect(hasHiker(out.pass, b!.id)).toBe(true);
    // Two repeats: both cashed in as they turn, nothing to keep (DONE).
    const twoStart = rippedWith(owning(newPass(), [a!.id, c!.id]), [a!.id, c!.id], 'mini');
    let two = collectRepeat(twoStart, 0, a!.id)!.pass;
    two = collectRepeat(two, 0, c!.id)!.pass;
    expect(gained(twoStart, two)).toEqual(
      add(rewardFor(rarityOf(a!.id), 1), rewardFor(rarityOf(c!.id), 1)),
    );
    const done = keepHikers(two, 0, [])!;
    expect(done.kept).toEqual([]);
    expect(done.pass.unopened).toEqual([]);
    expect(done.pass.caps).toEqual(two.caps);
  });

  it('a pack ripped before (pass version 4) paid its repeats in full: they can’t be cashed in', () => {
    const [a, b] = pool;
    const old = rippedWith(owning(newPass(), [a!.id]), [a!.id, b!.id]);
    const v4 = JSON.parse(JSON.stringify(old)) as TrailPass;
    v4.unopened[0]!.draw = { cards: [a!.id, b!.id], counted: [a!.id], paidSteps: { [a!.id]: 1 } };
    const back = normalizePass(v4, 4)!;
    expect(back.unopened[0]!.draw!.cashed).toEqual([a!.id]);
    expect(canCashIn(back.unopened[0]!.draw!, a!.id)).toBe(false);
    expect(drawnCards(back, back.unopened[0]!.draw!)[0]).toMatchObject({ cashed: true });
    // This version keeps what was cashed in, and only that.
    const now = normalizePass(JSON.parse(JSON.stringify(v4)), PASS_VERSION)!;
    expect(now.unopened[0]!.draw!.cashed).toBeUndefined();
    expect(canCashIn(now.unopened[0]!.draw!, a!.id)).toBe(true);
  });

  it('cards say what turning them does', () => {
    const id = pool[0]!.id;
    expect(cardOf(newPass(), id)).toMatchObject({ have: false, step: 0, last: false });
    const two = owning(newPass({ repeats: { [id]: 2 } }), [id]);
    expect(cardOf(two, id)).toMatchObject({ have: true, counted: 2, step: 3, last: true });
    const done = complete(newPass(), [id]);
    expect(cardOf(done, id)).toMatchObject({ have: true, step: 0, reward: null });
  });
});

describe('56 §22.2: Choice packs a pass already has', () => {
  const withTray = (unopened: unknown[]): unknown => ({
    ...JSON.parse(JSON.stringify(newPass())),
    unopened,
  });

  it('pays back an unopened Choice Class [45] golden caps, once, with a note', () => {
    const before = newPass();
    const back = normalizePass(
      withTray([{ pack: 'choiceClass', type: 'class:hardy' }, { pack: 'mega' }]),
    )!;
    expect(BALANCE.packs.choiceRefund).toBe(45);
    expect(back.caps.gold - before.caps.gold).toBe(45);
    expect(back.unopened).toEqual([{ pack: 'mega' }]);
    expect(back.notices).toEqual([{ kind: 'choicePacks', gold: 45 }]);
    // Read again (a reload): nothing more, and the note waits until it's shown.
    const again = normalizePass(JSON.parse(JSON.stringify(back)))!;
    expect(again.caps).toEqual(back.caps);
    expect(again.notices).toEqual(back.notices);
    // Two of them: 90.
    const two = normalizePass(withTray([{ pack: 'choiceFamily' }, { pack: 'choiceDifficulty' }]))!;
    expect(two.caps.gold - before.caps.gold).toBe(90);
    expect(two.notices).toEqual([{ kind: 'choicePacks', gold: 90 }]);
  });

  it('keeps a ripped one, its cards and type drawn, and it can still be finished', () => {
    const cls = typeChoices(newPass(), 'class').find((c) => c.offered && c.total >= 3)!;
    const cards = pool
      .filter((h) => cls.type.has(h))
      .slice(0, 3)
      .map((h) => h.id);
    const back = normalizePass(
      withTray([{ pack: 'choiceClass', type: cls.type.id, draw: { type: cls.type.id, cards } }]),
    )!;
    expect(back.caps).toEqual(newPass().caps);
    expect(back.notices).toBeUndefined();
    expect(back.unopened).toEqual([{ pack: 'randomClass', draw: { type: cls.type.id, cards } }]);
    const r = ripPack(back, 0, seeded(4))!;
    if (!('draw' in r)) throw new Error('no draw');
    expect(r.draw.cards).toEqual(cards);
    const out = keepHikers(r.pass, 0, [cards[1]!])!;
    expect(hasHiker(out.pass, cards[1]!)).toBe(true);
    expect(out.pass.unopened).toEqual([]);
  });
});

describe('55 §14: opening, and nothing lost', () => {
  it('a ripped pack keeps its cards: ripping again gives the same ones', () => {
    const pass = newPass({ unopened: [{ pack: 'randomHiker' }] });
    const first = ripPack(pass, 0, seeded(5))!;
    expect('draw' in first).toBe(true);
    if (!('draw' in first)) return;
    expect(first.pass.unopened[0]?.draw).toEqual(first.draw);
    const again = ripPack(first.pass, 0, seeded(99))!;
    expect(again).toEqual({ pass: first.pass, draw: first.draw });
  });

  it('a Random typed pack picks its type when it’s ripped', () => {
    const pass = newPass({ unopened: [{ pack: 'randomFamily' }] });
    const out = ripPack(pass, 0, seeded(8))!;
    if (!('draw' in out)) throw new Error('no draw');
    expect(packType(out.draw.type)?.kind).toBe('family');
    expect(out.pass.unopened[0]?.draw?.type).toBe(out.draw.type);
  });

  it('a bundle picks its packs once, then opens them one by one', () => {
    const pass = newPass({ unopened: [{ pack: 'boosterBox' }] });
    const opened = openBundle(pass, 0, seeded(6));
    const inside = opened.unopened[0]!.inside!;
    expect(inside).toHaveLength(3);
    expect(openBundle(opened, 0, seeded(60))).toBe(opened);
    const r = ripPack(opened, 0, seeded(6), 1)!;
    if (!('draw' in r)) throw new Error('no draw');
    expect(r.draw.pack).toBe(inside[1]);
    expect(r.pass.unopened[0]!.inside).toEqual([inside[0], inside[2]]);
    const kept = keepHikers(r.pass, 0, [r.draw.cards[0]!])!;
    expect(kept.pass.unopened[0]!.done).toEqual([{ pack: inside[1], kept: [r.draw.cards[0]] }]);
    expect(kept.pass.unopened[0]!.draw).toBeUndefined();
    // The last one: the bundle leaves the tray, but its view keeps it.
    let p = kept.pass;
    for (let k = 0; k < 2; k++) {
      const next = ripPack(p, 0, seeded(20 + k), 0)!;
      if (!('draw' in next)) throw new Error('no draw');
      const out = keepHikers(next.pass, 0, [next.draw.cards[0]!])!;
      p = out.pass;
      if (k === 1) {
        expect(out.bundle?.done).toHaveLength(3);
        expect(p.unopened).toEqual([]);
      }
    }
    expect(p.packsOpened).toBe(3);
  });

  it('a bundle’s unopened packs survive a reload', () => {
    const pass = newPass({ unopened: [{ pack: 'boosterBox' }] });
    const r = ripPack(openBundle(pass, 0, seeded(6)), 0, seeded(6), 0)!;
    if (!('draw' in r)) throw new Error('no draw');
    const kept = keepHikers(r.pass, 0, [r.draw.cards[0]!])!.pass;
    const mid = ripPack(kept, 0, seeded(7), 0)!.pass;
    expect(normalizePass(JSON.parse(JSON.stringify(mid)))).toEqual(mid);
    expect(mid.unopened[0]).toMatchObject({ inside: expect.any(Array), draw: expect.any(Object) });
  });

  it('a pack with no one left to give goes, with its golden caps back', () => {
    const all = owning(
      newPass({ unopened: [{ pack: 'lucky' }] }),
      pool.map((h) => h.id),
    );
    const out = ripPack(all, 0, seeded(1))!;
    expect(out).toMatchObject({ refund: BALANCE.packs.price.lucky.gold });
    expect(out.pass.unopened).toEqual([]);
    expect(out.pass.caps.gold - all.caps.gold).toBe(BALANCE.packs.price.lucky.gold);
    expect(out.pass.capsEarned).toEqual(all.capsEarned);
  });

  it('keeping needs a drawn card, and a ripped pack', () => {
    const pass = newPass({ unopened: [{ pack: 'randomHiker' }] });
    expect(keepHikers(pass, 0, [pool[0]!.id])).toBeNull();
    const r = ripPack(pass, 0, seeded(5))!;
    if (!('draw' in r)) throw new Error('no draw');
    const stranger = pool.find((h) => !r.draw.cards.includes(h.id))!.id;
    expect(keepHikers(r.pass, 0, [stranger])).toBeNull();
  });
});

describe('58 §14: the starters join the packs', () => {
  it('the ten starters are in the pool, Common, owned from the start', () => {
    expect(STARTERS).toHaveLength(10);
    expect(BALANCE.unlocks.starterRarity).toBe('common');
    const ids = everyone.map((h) => h.id);
    for (const id of STARTERS) {
      expect(ids).toContain(id);
      expect(rarityOf(id)).toBe('common');
      expect(hasHiker(newPass(), id)).toBe(true);
    }
  });

  it('a starter comes out of a pack as a repeat, and pays Common’s reward (a Mini Pack: in full)', () => {
    const pass = newPass({ unopened: [{ pack: 'mini', draw: { cards: ['wyatt', pool[0]!.id] } }] });
    expect(cardOf(pass, 'wyatt')).toMatchObject({ have: true, counted: 0, step: 1 });
    expect(newCards(pass, pass.unopened[0]!.draw!)).toEqual([pool[0]!.id]);
    const out = collectRepeat(pass, 0, 'wyatt')!;
    expect(out.card.reward).toEqual(rewardFor('common', 1));
    expect(out.pass.repeats.wyatt).toBe(1);
    expect(out.pass.caps.gold - pass.caps.gold).toBe(rewardFor('common', 1).gold);
  });

  it('a starter leaves the packs at their 3rd repeat', () => {
    const two = newPass({
      repeats: { mom: 2 },
      unopened: [{ pack: 'randomHiker', draw: { cards: ['mom'] } }],
    });
    expect(packPool(two).some((h) => h.id === 'mom')).toBe(true);
    const out = collectRepeat(two, 0, 'mom')!;
    expect(out.card).toMatchObject({ step: 3, last: true, reward: turnPayFor('common', 3) });
    expect(packPool(out.pass).some((h) => h.id === 'mom')).toBe(false);
  });

  it('“at least one you don’t have” and the Lucky Pack still count only hikers the pass doesn’t own', () => {
    for (const seed of SEEDS) {
      const draw = drawHikers(newPass(), 'randomHiker', undefined, seeded(seed));
      expect(draw.some((id) => !hasHiker(newPass(), id))).toBe(true);
      for (const id of drawHikers(newPass(), 'lucky', undefined, seeded(seed)))
        expect(STARTERS).not.toContain(id);
    }
    // Everyone else owned: the Lucky Pack is sold out, though the starters are still in the pool.
    const all = owning(
      newPass(),
      pool.map((h) => h.id),
    );
    expect(soldOut(all, 'lucky')).toBe(true);
    expect(soldOut(all, 'randomHiker')).toBe(false);
  });

  it('saved packs don’t change', () => {
    const saved = newPass({
      unopened: [{ pack: 'randomHiker', draw: { cards: [pool[0]!.id, pool[1]!.id, pool[2]!.id] } }],
    });
    const back = normalizePass(JSON.parse(JSON.stringify(saved)))!;
    expect(back.unopened).toEqual(saved.unopened);
  });
});
