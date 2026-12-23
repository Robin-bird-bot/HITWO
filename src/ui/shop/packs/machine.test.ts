/**
 * The vending machine and keys (55-medium-fixes-caps-and-the-shop.md,
 * sections 11, 12 and 23; 56-custom-black-diamond-and-shop.md, sections 22
 * and 27): each slot's item and price (12 in 4 columns, no Choice packs),
 * picking by click, keypad and arrows, the confirm, buying through the pass
 * store, the tray kept across a reload, and what each Locked hiker takes in
 * keys.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { keyCost, rarityOf } from '../../../content/hikerLocks';
import {
  MACHINE,
  PACKS,
  RANDOM_PACKS,
  keyOf,
  slotCode,
  type ItemId,
  type PackId,
} from '../../../content/packs';
import { ROSTER } from '../../../content/roster';
import {
  addKey,
  addUnopened,
  holdsAll,
  machinePrice,
  packPool,
  poolFor,
  soldOut,
  typeChoices,
  unlockWithKeys,
} from '../../../store/packs';
import { BUY, CLEAR_KEY } from './machineWords';
import { emptyPassList, makePass, type TrailPass } from '../../../store/passes';
import { createPassStore } from '../../../store/passStore';
import { costsOf } from '../../../store/shop';
import { memoryStorage } from '../../../store/test/memoryStorage';
import { BuyConfirm } from '../BuyConfirm';
import { ShopContext, type Purchase } from '../shopContext';
import { shopApiFor } from '../test/shopApi';
import { MachineScreen } from './MachineScreen';
import { arrow, buyBlock, itemAt, press, type Keypad } from './machineNav';
import { drawLine, kindLine, thingName } from './machineWords';
import { VendingMachine } from './VendingMachine';
import { triMarks } from '../../../test/tri';

const NOW = '2026-12-08T15:00:00.000Z';
const INPUT = { name: 'Claude', color: 'blue', favorite: 'finn' } as const;

function newPass(over: Partial<TrailPass> = {}): TrailPass {
  const made = makePass(emptyPassList(), INPUT, { now: NOW, rand: () => 0.3 });
  if (!made.ok) throw new Error('no pass');
  return { ...made.pass, ...over };
}

const inShop = (pass: TrailPass, node: ReturnType<typeof createElement>, asking?: Purchase) =>
  renderToStaticMarkup(
    createElement(
      ShopContext.Provider,
      { value: shopApiFor(pass, { asking: asking ?? null }) },
      node,
    ),
  );

/** Every hiker packs can hold has used up their repeats. */
const allRepeated = (): Record<string, number> =>
  Object.fromEntries(ROSTER.map((h) => [h.id, BALANCE.packs.repeats]));

describe('56 §22.1: what’s in the machine', () => {
  const TABLE: [string, ItemId, number | null, number | null][] = [
    ['A1', 'randomHiker', 30, null],
    ['A2', 'randomClass', 30, null],
    ['A3', 'randomFamily', 30, null],
    ['A4', 'randomDifficulty', 30, null],
    ['B1', 'variant', 75, 6],
    ['B2', 'mega', 40, null],
    ['B3', 'mini', 45, null],
    ['B4', 'lucky', 45, null],
    ['C1', 'boosterSet', 55, null],
    ['C2', 'boosterBox', 80, 6],
    ['C3', 'goldKey', 50, null],
    ['C4', 'prismKey', null, 8],
  ];

  it('has each slot’s item and price', () => {
    for (const [code, item, gold, prism] of TABLE) {
      const row = code.charCodeAt(0) - 65;
      const col = Number(code[1]) - 1;
      expect(slotCode(row, col)).toBe(code);
      expect(itemAt(MACHINE, { row, col })).toBe(item);
      const costs = costsOf(machinePrice(item));
      expect(costs.find((c) => c.kind === 'gold')?.n ?? null).toBe(gold);
      expect(costs.find((c) => c.kind === 'prism')?.n ?? null).toBe(prism);
    }
    expect(MACHINE.flat()).toHaveLength(12);
    expect(MACHINE.map((row) => row.length)).toEqual([4, 4, 4]);
  });

  it('has no Choice packs any more (56 §22)', () => {
    for (const id of ['choiceClass', 'choiceFamily', 'choiceDifficulty']) {
      expect(id in PACKS).toBe(false);
      expect(id in BALANCE.packs.price).toBe(false);
      expect(MACHINE.flat()).not.toContain(id);
    }
    expect(Object.keys(PACKS)).toHaveLength(10);
  });

  it('shows every slot with its code and price tag, and the tray says PUSH', () => {
    const html = inShop(newPass(), createElement(VendingMachine));
    for (const [code, item] of TABLE) {
      expect(html).toContain(`data-slot="${code}"`);
      expect(html).toContain(`data-item="${item}"`);
    }
    expect(html.match(/data-slot=/g)).toHaveLength(12);
    // Four columns of 190 px slots, 2 px apart (vending-v3.html).
    expect(BALANCE.ui.shop.machine.slotPx).toBe(190);
    expect(html).toMatch(/left:4px;width:190px[^"]*"[^>]*data-slot="A1"/);
    expect(html).toMatch(/left:580px;width:190px[^"]*"[^>]*data-slot="A4"/);
    // The keypad: A B C ◀ over 1 2 3 4.
    const keys = [...html.matchAll(/data-pad="([^"]+)"/g)].map((m) => m[1]);
    expect(keys).toEqual(['A', 'B', 'C', 'clear', '1', '2', '3', '4']);
    // The clear key shows the game's left triangle (63, section 5.1).
    expect(triMarks(html)).toMatch(/data-pad="clear"[^>]*>◀</);
    expect(html).toContain('--cols:4');
    expect(html).not.toContain('PICK A');
    expect(html).toContain('TRADING POST');
    expect(html).toContain('HOW IT WORKS');
    expect(html).toContain('PUSH');
    expect(html).not.toContain('SOLD OUT');
    // A1 is picked first: its screen, and the A and 1 keys lit.
    expect(html).toContain('data-machine-screen="randomHiker"');
    expect(html).toMatch(/data-on="true"[^>]*data-pad="A"/);
    expect(html).toMatch(/data-on="true"[^>]*data-pad="1"/);
  });

  it('says what each item is on the screen', () => {
    expect(kindLine('A1', 'randomHiker')).toBe('A1 · PACK');
    expect(kindLine('C1', 'boosterSet')).toBe('C1 · SET');
    expect(kindLine('C2', 'boosterBox')).toBe('C2 · BOX');
    expect(kindLine('C3', 'goldKey')).toBe('C3 · KEY');
    expect(drawLine('randomHiker')).toBe('DRAW 3 · CHOOSE 1');
    expect(drawLine('mega')).toBe('DRAW 5 · CHOOSE 1');
    expect(drawLine('mini')).toBe('DRAW 2 · CHOOSE 2');
    expect(drawLine('boosterSet')).toBe('2 RANDOM PACKS');
    expect(drawLine('boosterBox')).toBe('3 RANDOM PACKS');
    expect(drawLine('prismKey')).toBeNull();
  });

  it('shows a pack’s odds, the Lucky Pack’s luckier ones, a bundle’s four packs and a key’s count', () => {
    const pass = newPass({ keys: { gold: 2, prism: 0 } });
    const screen = (item: ItemId) =>
      inShop(pass, createElement(MachineScreen, { item, code: 'X1', isSoldOut: false }));
    const random = screen('randomHiker');
    expect(random).toMatch(/data-odds="legendary"[^]*?3%/);
    expect(random).not.toContain('LUCKIER');
    const lucky = screen('lucky');
    expect(lucky).toMatch(/data-odds="legendary"[^]*?8%/);
    expect(lucky).toContain('▲ LUCKIER THAN OTHER PACKS');
    const box = screen('boosterBox');
    expect(box).toContain('EACH ONE IS A');
    for (const p of RANDOM_PACKS) expect(box).toContain(`data-pack-art="${p}"`);
    expect(screen('goldKey')).toContain('You have 2.');
    // The Mega Pack is the pack for finishing hikers (56 §23.1).
    expect(screen('mega')).toContain('Draw 5. Every repeat pays. Choose 1 new hiker.');
    // A Random typed pack shows its odds, never a type picker.
    const family = screen('randomFamily');
    expect(family).toContain('data-odds');
    expect(family).not.toContain('radiogroup');
  });
});

describe('55 §11.3: picking', () => {
  const at = (row: number, col: number): Keypad => ({ pick: { row, col }, letter: null });

  it('moves with the arrow keys and stays inside the machine', () => {
    expect(arrow(MACHINE, { row: 0, col: 0 }, 'ArrowRight')).toEqual({ row: 0, col: 1 });
    expect(arrow(MACHINE, { row: 0, col: 0 }, 'ArrowDown')).toEqual({ row: 1, col: 0 });
    expect(arrow(MACHINE, { row: 0, col: 0 }, 'ArrowUp')).toEqual({ row: 0, col: 0 });
    expect(arrow(MACHINE, { row: 2, col: 3 }, 'ArrowRight')).toEqual({ row: 2, col: 3 });
    expect(arrow(MACHINE, { row: 2, col: 3 }, 'ArrowDown')).toEqual({ row: 2, col: 3 });
    expect(arrow(MACHINE, { row: 1, col: 2 }, 'x')).toEqual({ row: 1, col: 2 });
  });

  it('picks by a slot’s code on the keypad; ◀ clears the letter', () => {
    const c = press(MACHINE, at(0, 0), 'C');
    expect(c).toEqual({ pick: { row: 0, col: 0 }, letter: 2 });
    expect(press(MACHINE, c, '1')).toEqual(at(2, 0));
    expect(press(MACHINE, c, CLEAR_KEY)).toEqual(at(0, 0));
    // Lower case from the keyboard, and Backspace.
    expect(press(MACHINE, press(MACHINE, at(0, 0), 'b'), '4')).toEqual(at(1, 3));
    expect(press(MACHINE, c, 'Backspace').letter).toBeNull();
    // A number alone picks in the picked row; nothing past the row or the machine.
    expect(press(MACHINE, at(1, 0), '4')).toEqual(at(1, 3));
    expect(press(MACHINE, at(1, 0), '5')).toEqual(at(1, 0));
    expect(press(MACHINE, at(1, 0), 'D')).toEqual(at(1, 0));
  });

  it('keeps BUY grey only for a sold-out item (no type to pick any more)', () => {
    expect(buyBlock(false)).toBeNull();
    expect(buyBlock(true)).toBe('soldOut');
    const html = inShop(newPass(), createElement(VendingMachine));
    expect(html).not.toMatch(/disabled=""[^>]*data-machine-buy/);
    expect(html).toContain(`>${BUY}<`);
  });
});

describe('55 §10.4 and §11.3: the confirm', () => {
  it('names the thing', () => {
    expect(thingName('randomHiker')).toBe('a Random Hiker pack');
    expect(thingName('randomFamily')).toBe('a Random Family pack');
    expect(thingName('variant')).toBe('a Variant Pack');
    expect(thingName('mega')).toBe('a Mega Pack');
    expect(thingName('boosterSet')).toBe('a Booster Set');
    expect(thingName('boosterBox')).toBe('a Booster Box');
    expect(thingName('goldKey')).toBe('a Golden Key');
    expect(thingName('prismKey')).toBe('a Prismatic Key');
  });

  it('asks with one price, or both for the two-price items, greyed (never NEED) when short', () => {
    const one = renderToStaticMarkup(
      createElement(BuyConfirm, {
        purchase: { thing: thingName('lucky'), price: machinePrice('lucky') },
        caps: { gold: 100, prism: 0 },
        onBuy: () => undefined,
        onCancel: () => undefined,
      }),
    );
    expect(one).toContain('Buy a Lucky Pack for 45 golden caps?');
    expect(one).toContain('>BUY<');
    const two = renderToStaticMarkup(
      createElement(BuyConfirm, {
        purchase: { thing: thingName('boosterBox'), price: machinePrice('boosterBox') },
        caps: { gold: 62, prism: 9 },
        onBuy: () => undefined,
        onCancel: () => undefined,
      }),
    );
    expect(two).toContain('Buy a Booster Box?');
    expect(two).not.toContain('NEED');
    expect(two).toContain('BUY WITH 80 GOLDEN CAPS');
    expect(two).toContain('BUY WITH 6 PRISMATIC CAPS');
    expect(two.match(/disabled=""/g)).toHaveLength(1);
  });

  it('asks on the machine’s screen, not over the whole Trading Post', () => {
    const asking: Purchase = {
      thing: thingName('goldKey'),
      price: machinePrice('goldKey'),
      inPlace: true,
      key: 'gold',
    };
    const html = inShop(
      newPass(),
      createElement(MachineScreen, { item: 'goldKey', code: 'C3', isSoldOut: false }),
      asking,
    );
    expect(html).toMatch(/data-machine-screen[^]*data-buy-confirm/);
    expect(html).toContain('Buy a Golden Key for 50 golden caps?');
  });
});

describe('55 §11.3: buying', () => {
  const store = (caps = { gold: 100, prism: 5 }) => {
    const storage = memoryStorage();
    const s = createPassStore({ storage, now: () => NOW, rand: () => 0.3 });
    const made = s.make(INPUT);
    if (!made.ok) throw new Error('pass');
    const id = made.pass.id;
    // Set the caps (a free spend that gives them).
    s.spend(id, { kind: 'gold', n: 1 }, (p) => ({ ...p, caps }));
    const pass = () => s.getSnapshot().list.passes.find((p) => p.id === id)!;
    return { storage, s, id, pass };
  };

  it('spends the right caps and puts the pack in the tray', () => {
    const { s, id, pass } = store();
    expect(s.spend(id, { kind: 'gold', n: 45 }, (p) => addUnopened(p, 'lucky'))).toBe(true);
    expect(pass().caps).toEqual({ gold: 55, prism: 5 });
    expect(pass().unopened).toEqual([{ pack: 'lucky' }]);
  });

  it('refuses without enough, and nothing changes', () => {
    const { s, id, pass } = store({ gold: 20, prism: 1 });
    const before = pass();
    expect(s.spend(id, { kind: 'gold', n: 80 }, (p) => addUnopened(p, 'boosterBox'))).toBe(false);
    expect(s.spend(id, { kind: 'prism', n: 6 }, (p) => addUnopened(p, 'boosterBox'))).toBe(false);
    expect(pass()).toEqual(before);
  });

  it('pays prismatic caps when that price is picked', () => {
    const { s, id, pass } = store({ gold: 0, prism: 10 });
    expect(s.spend(id, { kind: 'prism', n: 6 }, (p) => addUnopened(p, 'variant'))).toBe(true);
    expect(pass().caps).toEqual({ gold: 0, prism: 4 });
  });

  it('puts a bought key in pass.keys', () => {
    const { s, id, pass } = store();
    expect(s.spend(id, { kind: 'gold', n: 50 }, (p) => addKey(p, 'gold'))).toBe(true);
    expect(s.spend(id, { kind: 'prism', n: 5 }, (p) => addKey(p, 'prism'))).toBe(true);
    expect(pass().keys).toEqual({ gold: 1, prism: 1 });
    expect(pass().unopened).toEqual([]);
  });

  it('keeps a pack left in the tray across a reload, and shows it with CLICK TO OPEN', () => {
    const { storage, s, id } = store();
    s.spend(id, { kind: 'gold', n: 30 }, (p) => addUnopened(p, 'randomHiker'));
    s.spend(id, { kind: 'gold', n: 40 }, (p) => addUnopened(p, 'mega'));
    const again = createPassStore({ storage, now: () => NOW, rand: () => 0.3 });
    const back = again.getSnapshot().list.passes.find((p) => p.id === id)!;
    expect(back.unopened).toEqual([{ pack: 'randomHiker' }, { pack: 'mega' }]);
    const html = inShop(back, createElement(VendingMachine));
    expect(html).toContain('data-tray="2"');
    expect(html).toContain('data-tray-pack="randomHiker"');
    expect(html).toContain('data-tray-pack="mega"');
    expect(html).toContain('CLICK TO OPEN');
    expect(html).not.toContain('>PUSH<');
  });
});

describe('55 §11.2 and §13.4: sold out', () => {
  it('never sells out keys; sells out an item with no hikers left to give', () => {
    const fresh = newPass();
    for (const item of MACHINE.flat()) expect(soldOut(fresh, item)).toBe(false);
    const done = newPass({ repeats: allRepeated() });
    for (const item of MACHINE.flat()) expect(soldOut(done, item)).toBe(!keyOf(item));
    const html = inShop(done, createElement(VendingMachine));
    expect(html.match(/data-sold-out="true"/g)).toHaveLength(10);
    expect(html).toContain('SOLD OUT');
  });

  it('sells out the Variant Pack with the last variant, and the bundles only with every Random pack', () => {
    const variants = ROSTER.filter((h) => h.variantOf).map((h) => [h.id, BALANCE.packs.repeats]);
    const pass = newPass({ repeats: Object.fromEntries(variants) });
    expect(soldOut(pass, 'variant')).toBe(true);
    expect(soldOut(pass, 'randomHiker')).toBe(false);
    expect(soldOut(pass, 'boosterBox')).toBe(false);
  });

  it('sells out the Lucky Pack when the pass has every hiker it could draw', () => {
    const all = ROSTER.filter((h) => !h.wip).map((h) => h.id);
    const pass = newPass();
    const full = { ...pass, record: { ...pass.record, unlocked: all } };
    expect(soldOut(full, 'lucky')).toBe(true);
    expect(soldOut(full, 'randomHiker')).toBe(false);
  });

  it('offers a type only with at least 2 hikers, and a small type’s pack holds all of it', () => {
    const pass = newPass();
    for (const c of typeChoices(pass, 'family'))
      expect(c.offered).toBe(c.total >= BALANCE.packs.minType);
    const holiday = typeChoices(pass, 'family').find((c) => c.type.id === 'family:holiday')!;
    // The Holiday Pack has its four since Dec 22 (85, section 1).
    expect(holiday.total).toBe(4);
    expect(holiday.offered).toBe(true);
    // Leave two Leichtys in the pool: the pack draws those two.
    const leichtys = poolFor(pass, 'randomFamily', 'family:leichty').map((h) => h.id);
    const used = Object.fromEntries(leichtys.slice(2).map((id) => [id, BALANCE.packs.repeats]));
    const small = newPass({ repeats: used });
    expect(holdsAll(small, 'randomFamily', 'family:leichty')).toBe(2);
    expect(holdsAll(pass, 'randomFamily', 'family:leichty')).toBeNull();
  });

  it('counts a type’s new hikers apart from the ones the pass has', () => {
    const pass = newPass();
    const before = typeChoices(pass, 'family').find((c) => c.type.id === 'family:leichty')!;
    const got = { ...pass, record: { ...pass.record, unlocked: ['bossGracie'] } };
    const after = typeChoices(got, 'family').find((c) => c.type.id === 'family:leichty')!;
    expect(after.total).toBe(before.total);
    expect(after.fresh).toBe(before.fresh - 1);
    // New hikers' faces come first.
    expect(after.faces).not.toContain('bossGracie');
  });

  it('never puts WIP hikers in the pool; the ten starters are in it (58, section 14)', () => {
    const pool = packPool(newPass()).map((h) => h.id);
    for (const id of BALANCE.keys.openFromStart) expect(pool).toContain(id);
    for (const h of ROSTER.filter((x) => x.wip)) expect(pool).not.toContain(h.id);
    expect(BALANCE.keys.openFromStart).toHaveLength(10);
  });

  it('holds the spec’s 23 with Part C, the 4 of 58, the 2 of 77, the 4 of 85 and the ten starters as Common: 17 Common, 12 Rare, 8 Epic and 6 Legendary (13.3)', () => {
    const pool = packPool(newPass());
    const count = (r: string) => pool.filter((h) => rarityOf(h.id) === r).length;
    // Dec 9 (58): Nathan, Mitchell and Leah Rare, Prepared Wink Epic, as 55 §12's table
    // says; the ten starters join as Common (58, section 14).
    // Dec 21 (77): Showqueen Gdog and Modern Art Erin, variants, so Epic.
    // Dec 22 (85): the holiday hikers, 4 keys each (55, section 12), so Legendary.
    expect(pool).toHaveLength(33 + 10);
    expect([count('common'), count('rare'), count('epic'), count('legendary')]).toEqual([
      7 + 10,
      12,
      8,
      6,
    ]);
  });
});

describe('55 §12: keys', () => {
  it('takes each hiker’s cost from the table', () => {
    const TABLE: Record<number, string[]> = {
      1: ['duke', 'scarlet', 'hershal', 'sinjon', 'kai', 'coco', 'muffin'],
      // Dec 9 (58): "when their trees come" (55 §12), Mitchell, Nathan and Leah 2, Prepared Wink 3.
      2: [
        ...['erin', 'jackson', 'anni', 'catie', 'madeline', 'melissa', 'loki', 'ben', 'mindy'],
        ...['mitchell', 'nathan', 'leah'],
      ],
      3: ['bossGracie', 'agilityFinn', 'noseworkEllie', 'graduateMom', 'wywee', 'preparedWink'],
      4: ['pepper', 'goldie', 'grammyClause', 'lelf', 'grinch', 'redolf'],
    };
    for (const [n, ids] of Object.entries(TABLE))
      for (const id of ids) expect([id, keyCost(id)]).toEqual([id, Number(n)]);
    expect(rarityOf('duke')).toBe('common');
    expect(rarityOf('erin')).toBe('rare');
    expect(rarityOf('bossGracie')).toBe('epic');
    expect(rarityOf('goldie')).toBe('legendary');
  });

  it('gives variants 3, Holiday hikers 4 and anyone else the default', () => {
    for (const h of ROSTER.filter((x) => x.variantOf && !x.households.includes('holiday')))
      expect([h.id, keyCost(h.id)]).toEqual([h.id, BALANCE.keys.variant]);
    for (const h of ROSTER.filter((x) => x.households.includes('holiday')))
      expect([h.id, keyCost(h.id)]).toEqual([h.id, BALANCE.keys.holiday]);
    expect(BALANCE.keys.variant).toBe(3);
    expect(BALANCE.keys.holiday).toBe(4);
    expect(keyCost('someoneNew')).toBe(BALANCE.keys.fallback);
    expect(BALANCE.keys.fallback).toBe(2);
  });

  it('unlocks with golden keys, refusing when short; a prismatic key unlocks anyone', () => {
    const pass = newPass({ keys: { gold: 3, prism: 1 } });
    expect(
      unlockWithKeys(newPass({ keys: { gold: 2, prism: 0 } }), 'bossGracie', 'gold'),
    ).toBeNull();
    const boss = unlockWithKeys(pass, 'bossGracie', 'gold')!;
    expect(boss.keys).toEqual({ gold: 0, prism: 1 });
    expect(boss.record.unlocked).toContain('bossGracie');
    // The rarest take one prismatic key.
    const pepper = unlockWithKeys(boss, 'pepper', 'prism')!;
    expect(pepper.keys).toEqual({ gold: 0, prism: 0 });
    expect(pepper.record.unlocked).toEqual(['bossGracie', 'pepper']);
    // Already open costs nothing.
    expect(unlockWithKeys(pepper, 'bossGracie', 'gold')).toBe(pepper);
  });

  it('spends them through the pass store and keeps them', () => {
    const storage = memoryStorage();
    const s = createPassStore({ storage, now: () => NOW, rand: () => 0.3 });
    const made = s.make(INPUT);
    if (!made.ok) throw new Error('pass');
    const id = made.pass.id;
    s.spend(id, { kind: 'gold', n: 1 }, (p) => ({ ...p, keys: { gold: 3, prism: 0 } }));
    expect(s.unlockHiker(id, 'pepper', 'gold')).toBe(false);
    expect(s.unlockHiker(id, 'bossGracie', 'gold')).toBe(true);
    const back = createPassStore({ storage, now: () => NOW, rand: () => 0.3 })
      .getSnapshot()
      .list.passes.find((p) => p.id === id)!;
    expect(back.keys.gold).toBe(0);
    expect(back.record.unlocked).toEqual(['bossGracie']);
  });

  it('prices keys: a golden key for golden caps, a prismatic key for prismatic caps', () => {
    expect(costsOf(machinePrice('goldKey'))).toEqual([{ kind: 'gold', n: 50 }]);
    expect(costsOf(machinePrice('prismKey'))).toEqual([{ kind: 'prism', n: 8 }]);
  });
});

describe('55 §11.4–11.5: the pack art', () => {
  it('draws every pack from Wyatt’s art, masked and overlaid; the Box is a picture and keys hang on cards', () => {
    const html = inShop(newPass(), createElement(VendingMachine));
    for (const id of Object.keys(PACKS) as PackId[]) {
      if (id === 'boosterBox') continue;
      // The shelves draw the half-size files (71-phone-select-and-audit.md, section 2).
      expect(html).toContain(`shop/packs/half/art/${PACKS[id].art}.png`);
    }
    expect(html).toContain('shop/packs/half/art/booster-box.png');
    expect(html).toContain('shop/packs/half/pack-mask.png');
    expect(html).toContain('shop/packs/half/pack-overlay.png');
    expect(html).not.toMatch(/shop\/packs\/art\//);
    expect(html).not.toContain('data-stand-in');
    expect(html).toContain('GOLDEN KEY');
    expect(html).toContain('PRISMATIC KEY');
  });

  it('keeps every pack’s art in public/, and the Choice packs’ pictures are gone (56 §22.1)', () => {
    const files = Object.keys(import.meta.glob('/public/assets/shop/packs/art/*.png')).map((f) =>
      f.replace('/public/assets/shop/packs/art/', ''),
    );
    for (const p of Object.values(PACKS)) expect(files).toContain(`${p.art}.png`);
    // And each has its half-size copy, as do the mask and the overlay (71, section 2).
    const half = Object.keys(import.meta.glob('/public/assets/shop/packs/half/**/*.png')).map((f) =>
      f.replace('/public/assets/shop/packs/half/', ''),
    );
    for (const p of Object.values(PACKS)) expect(half).toContain(`art/${p.art}.png`);
    expect(half).toEqual(expect.arrayContaining(['pack-mask.png', 'pack-overlay.png']));
    for (const gone of ['class.png', 'family.png', 'difficulty.png'])
      expect(files).not.toContain(gone);
  });
});
