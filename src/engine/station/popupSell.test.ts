/**
 * Dec 7 (53-dec-7-fixes-games-and-dodge-weather.md, sections 5 and 7): the
 * score's caps target is about 20 and counts the packing machine's caps, and
 * the Merchant's pop-up buys at the station's prices and sells new stock.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { OFFERED_ITEMS } from '../../content/items';
import { validateAction } from '../applyAction';
import { createGame } from '../newGame';
import { deserialize, SAVE_VERSION, serialize } from '../save';
import { scoreHike, type ScoreInputs } from '../score';
import { fixtureHiker, run } from '../test/fixtures';
import type { BlueprintOffer, BundleOffer, GameState, ItemOffer, TrailShop } from '../types';
import { saleCaps, sellPrice } from './prices';
import { makeShopItem } from './stock';

const P = BALANCE.station.popup;
const HIKERS = ['finn', 'mom', 'ellie'].map((id) => fixtureHiker(id));

/** A hike with Finn standing at the biome's pop-up, and caps in the purse. */
function atPopup(seed = 3, caps = 20): { s: GameState; tileId: string } {
  const s = createGame({ seed, hikers: HIKERS, startingResources: false });
  const tileId = s.section.popup!.tileId!;
  s.hikers[0]!.tileId = tileId;
  s.caps = caps;
  return { s, tileId };
}
const offers = (shop: TrailShop | undefined) => (shop?.kind === 'merchant' ? shop.offers : []);
const shopOf = (s: GameState, tileId: string) => offers(s.section.tiles[tileId]?.shop);
const what = (o: ItemOffer | BlueprintOffer | BundleOffer) =>
  o.kind === 'item'
    ? o.item.itemId
    : o.kind === 'blueprint'
      ? `bp:${o.itemId}`
      : `bundle:${o.resource}`;

describe('53 §5: the caps target', () => {
  const T: ScoreInputs = {
    attempts: 0,
    passes: 0,
    faced: 0,
    capsGained: 0,
    crafted: 0,
    partyLevel: 0,
    days: 0,
    injuries: 0,
    abandoned: 0,
  };
  const caps = (trailRows: number, capsGained: number) =>
    scoreHike(
      { ...T, capsGained },
      {
        trailRows,
        challengeShare: 0.5,
        partySize: 4,
        reachedSummit: true,
      },
    ).rows.find((r) => r.id === 'caps')!;

  it('P is 1.8 a row, at most 38 (25 on two biomes); P+ is 1.3 × P (55, section 5)', () => {
    expect(BALANCE.score.caps).toEqual({ perRow: 1.8, max: { 2: 25, 3: 38 }, plus: 1.3 });
    // 54, section 3.2: the ceiling scales with the biomes.
    const two = scoreHike(T, {
      trailRows: 14,
      challengeShare: 0.5,
      partySize: 4,
      reachedSummit: true,
      biomes: 2,
    }).rows.find((r) => r.id === 'caps')!;
    expect(two.shown).toBe('0 / 25');
    expect(caps(15, 0).shown).toBe('0 / 27');
    expect(caps(12, 0).shown).toBe('0 / 22');
    expect(caps(7, 0).shown).toBe('0 / 13');
    expect(caps(21, 0).shown).toBe('0 / 38');
    expect(caps(30, 0).shown).toBe('0 / 38');
    expect(caps(15, 26).letter).not.toBe('P');
    expect(caps(15, 27).letter).toBe('P');
    expect(caps(15, 34).letter).toBe('P');
    expect(caps(15, 35).letter).toBe('P+');
  });

  it('the packing machine’s caps count', () => {
    const s = createGame({
      seed: 5,
      hikers: HIKERS,
      packed: [
        { items: [], resources: [], caps: 4 },
        { items: [], resources: [], caps: 2 },
        { items: [], resources: [] },
      ],
    });
    expect(s.caps).toBe(6);
    expect(s.score?.capsGained).toBe(6);
  });
});

describe('53 §7: selling at the pop-up', () => {
  it('a hiker on its tile sells a bag item at the station’s price, with the same log', () => {
    const { s } = atPopup();
    const finn = s.hikers[0]!;
    const item = makeShopItem(s, OFFERED_ITEMS.find((d) => d.type === 'tool')!.id);
    finn.inventory.bag.push(item);
    const price = saleCaps(s, finn, sellPrice(item));
    const action = { type: 'sell', hikerId: finn.id, itemUid: item.uid } as const;
    expect(validateAction(s, action)).toBeNull();
    const after = run(s, action);
    expect(after.caps).toBe(s.caps + price);
    expect(after.hikers[0]!.inventory.bag.some((i) => i.uid === item.uid)).toBe(false);
    expect(after.log.at(-1)).toMatchObject({ kind: 'sold', hikerId: finn.id, caps: price });
    expect(after.score?.capsGained).toBe((s.score?.capsGained ?? 0) + price);
  });

  it('resources sell at ×1 there (no market), a stack at once', () => {
    const { s } = atPopup();
    s.hikers[0]!.inventory.resources = { metal: 3 };
    const after = run(s, { type: 'sell', hikerId: 'finn', resource: 'metal', count: 3 });
    expect(after.hikers[0]!.inventory.resources.metal).toBeUndefined();
    expect(after.caps).toBeGreaterThan(s.caps);
  });

  it('only on its tile; the Trader doesn’t buy', () => {
    const { s, tileId } = atPopup();
    s.hikers[1]!.inventory.resources = { metal: 2 };
    expect(validateAction(s, { type: 'sell', hikerId: 'mom', resource: 'metal', count: 2 })).toBe(
      'Mom isn’t at a station or a pop-up.',
    );
    const tile = s.section.tiles[tileId]!;
    tile.feature = 'trader';
    tile.shop = { kind: 'trader', trades: [] };
    s.hikers[1]!.tileId = tileId;
    expect(validateAction(s, { type: 'sell', hikerId: 'mom', resource: 'metal', count: 2 })).toBe(
      'The Traveling Trader doesn’t buy.',
    );
  });
});

describe('53 §7: new stock for caps', () => {
  it(`NEW STOCK costs [${P.restock.all}] and rolls every card again; sold ones come back`, () => {
    const { s, tileId } = atPopup();
    const before = shopOf(s, tileId);
    before[0]!.sold = true;
    const after = run(s, { type: 'restockPopup', tileId });
    const now = shopOf(after, tileId);
    expect(after.caps).toBe(s.caps - P.restock.all);
    expect(now).toHaveLength(P.items + P.extras);
    expect(now.some((o) => o.sold)).toBe(false);
    expect(now.map(what)).not.toEqual(before.map(what));
    expect(after.section.popup!.rolls).toBe(1);
    expect(after.log.at(-1)).toMatchObject({ kind: 'popupRestock', price: P.restock.all });
  });

  it(`a tag’s ↻ costs [${P.restock.one}] and swaps only that card for something new`, () => {
    const { s, tileId } = atPopup();
    const before = shopOf(s, tileId);
    const after = run(s, { type: 'rerollPopupCard', tileId, offerId: before[1]!.id });
    const now = shopOf(after, tileId);
    expect(after.caps).toBe(s.caps - P.restock.one);
    expect(what(now[1]!)).not.toBe(what(before[1]!));
    expect(now[1]!.id).toBe(before[1]!.id);
    expect([0, 2, 3].map((i) => what(now[i]!))).toEqual([0, 2, 3].map((i) => what(before[i]!)));
    // Not one already on the table.
    const items = now.filter((o) => o.kind === 'item').map(what);
    expect(new Set(items).size).toBe(items.length);
  });

  it('a free card (Thrifty) stays free when it’s swapped', () => {
    const { s, tileId } = atPopup();
    const card = shopOf(s, tileId).find((o) => o.kind === 'item')!;
    Object.assign(card, { price: 0, free: true });
    const after = run(s, { type: 'rerollPopupCard', tileId, offerId: card.id });
    const now = shopOf(after, tileId).find((o) => o.id === card.id)!;
    expect(now).toMatchObject({ price: 0, free: true });
  });

  it('Not enough caps; nobody there; no such card', () => {
    const { s, tileId } = atPopup(3, 2);
    expect(validateAction(s, { type: 'restockPopup', tileId })).toBe('Not enough caps.');
    s.caps = 0;
    const id = shopOf(s, tileId)[0]!.id;
    expect(validateAction(s, { type: 'rerollPopupCard', tileId, offerId: id })).toBe(
      'Not enough caps.',
    );
    s.caps = 20;
    expect(validateAction(s, { type: 'rerollPopupCard', tileId, offerId: 'nope' })).toBe(
      'The Merchant doesn’t have that.',
    );
    s.hikers[0]!.tileId = s.section.trailheadId;
    expect(validateAction(s, { type: 'restockPopup', tileId })).toBe('Nobody is at the pop-up.');
  });

  it('seeded: a reload gives the same rolls, and the game’s own stream is untouched', () => {
    const { s, tileId } = atPopup();
    const once = run(s, { type: 'restockPopup', tileId });
    const loaded = deserialize(serialize(s));
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    const again = run(loaded.state, { type: 'restockPopup', tileId });
    expect(shopOf(again, tileId)).toEqual(shopOf(once, tileId));
    expect(once.rng).toEqual(s.rng);
    // The next roll is a different one.
    const twice = run(once, { type: 'restockPopup', tileId });
    expect(shopOf(twice, tileId).map(what)).not.toEqual(shopOf(once, tileId).map(what));
  });

  it(`a v45 save loads (its pop-up has bought no new stock) and saves as v${SAVE_VERSION}`, () => {
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(46);
    const { s, tileId } = atPopup();
    const old = JSON.parse(serialize(s));
    old.saveVersion = 45;
    delete old.section.popup.rolls;
    const loaded = deserialize(JSON.stringify(old));
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    expect(loaded.state.saveVersion).toBe(SAVE_VERSION);
    expect(run(loaded.state, { type: 'restockPopup', tileId }).section.popup!.rolls).toBe(1);
  });
});
