/**
 * Opening hiker packs (55-medium-fixes-caps-and-the-shop.md, sections 13,
 * 14 and 23's Packs list), with a fixed seed.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import { RARITIES, rarityOf, type Rarity } from '../content/hikerLocks';
import { PACKS, PACK_IDS, RANDOM_PACKS, packType, type PackId } from '../content/packs';
import { nextFloat, seedRng } from '../engine/rng';
import {
  bestRarity,
  cardOf,
  drawHikers,
  drawPack,
  keepHikers,
  openBundle,
  pickBundle,
  pickByRarity,
  pickType,
  rewardFor,
  ripPack,
  rollRarity,
  shiftRarity,
} from './packOpening';
import { hasHiker, packPool, poolFor, soldOut, typeChoices } from './packs';
import { emptyPassList, makePass, normalizePass, type TrailPass } from './passes';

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
const pool = packPool(newPass());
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
    for (const pack of PACK_IDS.filter((p) => PACKS[p].type && !PACKS[p].choice)) {
      for (const seed of SEEDS) {
        const draw = drawPack(newPass(), pack, undefined, seeded(seed))!;
        const type = packType(draw.type)!;
        expect(type.kind).toBe(PACKS[pack].type);
        expect(draw.cards.every((id) => type.has(pool.find((h) => h.id === id)!))).toBe(true);
      }
    }
  });

  it('a Choice pack draws from the type picked when it was bought', () => {
    const offered = typeChoices(newPass(), 'class').find((c) => c.offered && c.total >= 3)!;
    for (const seed of SEEDS.slice(0, 20)) {
      const draw = drawPack(newPass(), 'choiceClass', offered.type.id, seeded(seed))!;
      expect(draw.type).toBe(offered.type.id);
      expect(draw.cards.every((id) => offered.type.has(pool.find((h) => h.id === id)!))).toBe(true);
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
    const members = pool.filter((h) => big.type.has(h)).map((h) => h.id);
    const cut = complete(pass, members.slice(2));
    for (const seed of SEEDS.slice(0, 10)) {
      const draw = drawPack(cut, 'choiceFamily', big.type.id, seeded(seed))!;
      expect([...draw.cards].sort()).toEqual(members.slice(0, 2).sort());
    }
  });

  it('no hiker twice in a pack', () => {
    for (const pack of PACK_IDS.filter((p) => PACKS[p].draws > 0))
      for (const seed of SEEDS) {
        const draw = drawPack(newPass(), pack, typeFor(pack), seeded(seed));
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
      for (const id of draw.cards) expect(pool.find((h) => h.id === id)?.variantOf).toBeTruthy();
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
      pool.map((h) => h.id),
    );
    for (const pack of PACK_IDS) expect(soldOut(done, pack)).toBe(true);
    expect(soldOut(done, 'goldKey')).toBe(false);
  });
});

/** A Choice pack's type for these tests: the first offered one. */
const typeFor = (pack: PackId): string | undefined => {
  const kind = PACKS[pack].type;
  return kind && PACKS[pack].choice
    ? typeChoices(newPass(), kind).find((c) => c.offered)?.type.id
    : undefined;
};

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
      pool.filter((h) => h.id !== keep).map((h) => h.id),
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

describe('55 §13.4: repeats', () => {
  /** A pass with a ripped Random Hiker pack holding `id` (and two others). */
  const ripped = (pass: TrailPass, id: string): TrailPass => {
    const others = pool
      .filter((h) => h.id !== id)
      .slice(0, 2)
      .map((h) => h.id);
    return { ...pass, unopened: [{ pack: 'randomHiker', draw: { cards: [id, ...others] } }] };
  };

  it('a chosen repeat counts once and pays its step’s reward (each rarity, each step)', () => {
    for (const rarity of RARITIES) {
      const hiker = ofRarity(rarity)[0];
      if (!hiker) continue;
      for (let step = 1; step <= 3; step++) {
        const pass = owning(newPass({ repeats: step > 1 ? { [hiker.id]: step - 1 } : {} }), [
          hiker.id,
        ]);
        const before = pass;
        const out = keepHikers(ripped(pass, hiker.id), 0, [hiker.id])!;
        const r = rewardFor(rarity, step);
        expect(out.pass.repeats[hiker.id]).toBe(step);
        expect(out.pass.caps.gold - before.caps.gold).toBe(r.gold ?? 0);
        expect(out.pass.caps.prism - before.caps.prism).toBe(r.prism ?? 0);
        expect(out.pass.keys.gold - before.keys.gold).toBe(r.keys ?? 0);
        expect(out.pass.capsEarned.gold - before.capsEarned.gold).toBe(r.gold ?? 0);
        expect(out.kept[0]).toMatchObject({ step, last: step === 3 });
        expect(out.pass.packsOpened).toBe(before.packsOpened + 1);
        expect(out.pass.unopened).toEqual([]);
      }
    }
  });

  it('pays as the table says', () => {
    expect(rewardFor('common', 1)).toEqual({ gold: 10 });
    expect(rewardFor('rare', 3)).toEqual({ keys: 1 });
    expect(rewardFor('epic', 3)).toEqual({ keys: 1, prism: 1 });
    expect(rewardFor('legendary', 2)).toEqual({ keys: 1 });
    expect(rewardFor('legendary', 3)).toEqual({ keys: 2, prism: 1 });
  });

  it('a repeat drawn but not chosen doesn’t count', () => {
    const [a, b] = pool;
    const pass = owning(newPass({ repeats: { [a!.id]: 1 } }), [a!.id]);
    const out = keepHikers(ripped(pass, a!.id), 0, [b!.id])!;
    expect(out.pass.repeats[a!.id]).toBe(1);
    expect(hasHiker(out.pass, b!.id)).toBe(true);
    expect(out.kept.map((c) => c.id)).toEqual([b!.id]);
  });

  it('a new hiker is unlocked, once', () => {
    const id = pool[0]!.id;
    const out = keepHikers(ripped(newPass(), id), 0, [id])!;
    expect(out.pass.record.unlocked).toEqual([id]);
    expect(out.kept[0]).toMatchObject({ have: false, step: 0, reward: null });
    expect(out.pass.caps).toEqual(newPass().caps);
  });

  it('the Mini Pack keeps both, and its repeat counts and pays', () => {
    const [a, b] = pool;
    const pass = owning(newPass(), [a!.id]);
    const withMini: TrailPass = {
      ...pass,
      unopened: [{ pack: 'mini', draw: { cards: [a!.id, b!.id] } }],
    };
    const out = keepHikers(withMini, 0, [])!;
    expect(out.kept.map((c) => c.id)).toEqual([a!.id, b!.id]);
    expect(out.pass.repeats[a!.id]).toBe(1);
    expect(hasHiker(out.pass, b!.id)).toBe(true);
  });

  it('cards say what choosing them does', () => {
    const id = pool[0]!.id;
    expect(cardOf(newPass(), id)).toMatchObject({ have: false, step: 0, last: false });
    const two = owning(newPass({ repeats: { [id]: 2 } }), [id]);
    expect(cardOf(two, id)).toMatchObject({ have: true, counted: 2, step: 3, last: true });
    const done = complete(newPass(), [id]);
    expect(cardOf(done, id)).toMatchObject({ have: true, step: 0, reward: null });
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
