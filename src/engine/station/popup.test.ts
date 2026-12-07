/**
 * The Merchant's pop-up (51-past-hikes-pop-up-shops-and-trail-signs.md,
 * sections 2.2 to 2.4 and 12): one per biome, opened away from the party,
 * [3] days up, [1] day gone, then somewhere else with another ranger.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { DIFFICULTY } from '../../config/difficulty';
import { ITEMS } from '../../content/items';
import { STATION_THEME_BY_ID, STATION_THEMES } from '../../content/stations';
import { startNewDay } from '../dayLoop';
import { tileDistance } from '../map';
import { createGame } from '../newGame';
import { deserialize, SAVE_VERSION, serialize } from '../save';
import { fixtureGame, fixtureHiker, run } from '../test/fixtures';
import type { GameState, TrailShop } from '../types';
import { rollPopup, startBiomePopup } from './popup';
import { poolOf } from './stock';

const P = BALANCE.station.popup;
const HIKERS = ['finn', 'mom', 'ellie'].map((id) => fixtureHiker(id));
const game = (seed: number) => createGame({ seed, hikers: HIKERS, startingResources: false });

const popupTile = (s: GameState) =>
  Object.values(s.section.tiles).find((t) => t.feature === 'merchant');
const offersOf = (shop: TrailShop | undefined) => (shop?.kind === 'merchant' ? shop.offers : []);

/** Mornings go by until this day. */
function toDay(s: GameState, day: number): void {
  while (s.day < day) startNewDay(s);
}

describe('51 §2.2: one per biome', () => {
  it('every level has it on but Black Diamond (54, section 2: no Merchant to count on)', () => {
    expect(DIFFICULTY.easy.merchantEachBiome).toBe(true);
    expect(DIFFICULTY.medium.merchantEachBiome).toBe(true);
    expect(DIFFICULTY.hard.merchantEachBiome).toBe(true);
    expect(DIFFICULTY.blackDiamond.merchantEachBiome).toBe(false);
  });

  it('every new hike’s first biome has one, on a middle tile with nothing else', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const s = game(seed);
      const p = s.section.popup!;
      expect(p).toBeDefined();
      const tile = s.section.tiles[p.tileId!]!;
      expect(tile.kind).toBe('normal');
      expect(tile.special).toBeNull();
      expect(tile.feature).toBe('merchant');
      expect(offersOf(tile.shop)).toHaveLength(P.items + P.extras);
      // Only one Merchant.
      expect(Object.values(s.section.tiles).filter((t) => t.feature === 'merchant')).toHaveLength(
        1,
      );
      expect(p).toMatchObject({ opened: 1, until: P.stayDays, count: 1 });
      expect(s.popupThemes).toEqual([p.themeId]);
    }
  });

  it(`opens [${P.minSteps}] or more steps from the party`, () => {
    for (let seed = 1; seed <= 30; seed++) {
      const s = game(seed);
      const at = s.section.popup!.tileId!;
      for (const h of s.hikers) {
        expect(tileDistance(s.section, h.tileId, at)).toBeGreaterThanOrEqual(P.minSteps);
      }
    }
  });

  it('comes from its own stream: the game’s main one is untouched', () => {
    const s = game(7);
    const before = structuredClone(s);
    delete before.section.popup;
    delete before.popupThemes;
    for (const t of Object.values(before.section.tiles)) {
      if (t.feature === 'merchant') {
        delete t.feature;
        delete t.shop;
      }
    }
    const again = structuredClone(before);
    startBiomePopup(again);
    expect(again.rng).toEqual(before.rng);
    expect(again.section.popup).toEqual(s.section.popup);
  });
});

describe('51 §2.3: it moves', () => {
  it(`stays [${P.stayDays}] days, is gone [${P.goneDays}], then pops up elsewhere with another ranger and fresh stock`, () => {
    for (let seed = 1; seed <= 12; seed++) {
      const s = game(seed);
      const first = structuredClone(s.section.popup!);
      const firstShop = structuredClone(popupTile(s)!.shop);
      toDay(s, P.stayDays);
      expect(s.section.popup?.tileId).toBe(first.tileId);
      // The morning after its last day: packed up, even with a hiker standing there.
      s.hikers[0]!.tileId = first.tileId!;
      toDay(s, P.stayDays + 1);
      expect(s.section.popup?.tileId).toBeNull();
      expect(popupTile(s)).toBeUndefined();
      expect(s.log.some((e) => e.kind === 'popupGone' && e.tileId === first.tileId)).toBe(true);
      // Back after a day gone, somewhere else.
      toDay(s, P.stayDays + 1 + P.goneDays);
      const next = s.section.popup!;
      expect(next.tileId).not.toBeNull();
      expect(next.tileId).not.toBe(first.tileId);
      expect(next.themeId).not.toBe(first.themeId);
      expect(next).toMatchObject({
        opened: P.stayDays + 1 + P.goneDays,
        until: P.stayDays + P.goneDays + P.stayDays,
        count: 2,
      });
      expect(popupTile(s)?.id).toBe(next.tileId);
      expect(popupTile(s)?.shop).not.toEqual(firstShop);
      expect(s.popupThemes).toEqual([first.themeId, next.themeId]);
      expect(s.log.at(-1)?.kind === 'popupNew' || s.log.some((e) => e.kind === 'popupNew')).toBe(
        true,
      );
    }
  });

  it('never opens on a hiker', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const s = game(seed);
      toDay(s, P.stayDays + 1);
      // Everyone spread out over the map.
      const ids = Object.values(s.section.tiles)
        .filter((t) => t.kind === 'normal')
        .map((t) => t.id);
      s.hikers.forEach((h, i) => (h.tileId = ids[i % ids.length]!));
      toDay(s, P.stayDays + 1 + P.goneDays);
      const at = s.section.popup?.tileId;
      expect(s.hikers.map((h) => h.tileId)).not.toContain(at);
    }
  });

  it('starts over in a new biome', () => {
    let s = game(3);
    toDay(s, 2);
    s = run(s, { type: 'debug', op: { kind: 'openStation', themeId: 'finn' } });
    s = run(s, { type: 'restAndGo' });
    const p = s.section.popup!;
    expect(p).toMatchObject({ opened: s.day, until: s.day + P.stayDays - 1, count: 1 });
    expect(s.section.tiles[p.tileId!]?.feature).toBe('merchant');
    expect(s.popupThemes).toHaveLength(2);
    expect(s.popupThemes![1]).not.toBe(s.popupThemes![0]);
  });

  it('logs both, in the words', () => {
    const s = game(5);
    toDay(s, P.stayDays + 1 + P.goneDays);
    const kinds = s.log.map((e) => e.kind);
    expect(kinds.filter((k) => k === 'popupNew')).toHaveLength(2);
    expect(kinds.filter((k) => k === 'popupGone')).toHaveLength(1);
  });
});

describe('51 §2.4: each ranger’s own pop-up', () => {
  it('every theme has a name, specialty, greeting and color', () => {
    for (const t of STATION_THEMES) {
      expect(t.popup.name.length).toBeGreaterThan(0);
      expect(t.popup.specialty).toBe(t.popup.specialty.toUpperCase());
      expect(t.popup.greet.length).toBeGreaterThan(0);
      expect(t.popup.color).toMatch(/^#[0-9A-F]{6}$/);
    }
    expect(STATION_THEME_BY_ID.finn.popup.name).toBe('Fancy Finn’s Pop-Up');
    expect(STATION_THEME_BY_ID.roccoResale.popup.color).toBe('#7A4E9E');
  });

  it(`[${P.items}] items from the ranger’s focus, then [${P.extras}] blueprint or bundle`, () => {
    for (let seed = 1; seed <= 6; seed++) {
      for (const theme of STATION_THEMES) {
        if ('usedOrLost' in theme.focus || 'any' in theme.focus) continue;
        const s = fixtureGame({ seed });
        const offers = offersOf(rollPopup(s, theme));
        const items = offers.filter((o) => o.kind === 'item');
        expect(items).toHaveLength(P.items);
        const pool = new Set(poolOf(theme, theme.focus).map((d) => d.id));
        for (const o of items) expect(pool.has(o.item.itemId), theme.id).toBe(true);
        const extras = offers.slice(P.items);
        expect(extras).toHaveLength(P.extras);
        for (const o of extras) expect(['blueprint', 'bundle']).toContain(o.kind);
      }
    }
  });

  it('Rocco’s Boutique stocks used or lost items first; the Resale sells face-down', () => {
    const s = fixtureGame({ seed: 2 });
    s.usedOrLost = { flannel: 2, trailMix: 1 };
    const boutique = offersOf(rollPopup(s, STATION_THEME_BY_ID.roccoBoutique));
    const ids = boutique.flatMap((o) => (o.kind === 'item' ? [o.item.itemId] : []));
    expect(ids.slice(0, 2).sort()).toEqual(['flannel', 'trailMix']);
    const resale = offersOf(rollPopup(fixtureGame({ seed: 2 }), STATION_THEME_BY_ID.roccoResale));
    for (const o of resale) {
      if (o.kind === 'item' || o.kind === 'blueprint') expect(o.hidden).toBe(true);
    }
  });

  it('every item has Quality 3 or more, and none is Tier V', () => {
    for (let seed = 1; seed <= 6; seed++) {
      for (const theme of STATION_THEMES) {
        for (const o of offersOf(rollPopup(fixtureGame({ seed }), theme))) {
          if (o.kind !== 'item') continue;
          const def = ITEMS[o.item.itemId]!;
          // Puked Nuggets are always Quality 1 (Chef Bear's joke).
          if (o.item.quality && !def.fixedQuality) expect(o.item.quality).toBeGreaterThanOrEqual(3);
          expect(def.tier).toBeLessThan(5);
        }
      }
    }
  });
});

describe('51 §2.3: saves', () => {
  it(`an old save’s Merchant becomes this biome’s pop-up, its stock kept (v44 → v${SAVE_VERSION})`, () => {
    const s = fixtureGame({ seed: 4 });
    s.section.tiles.L!.feature = 'merchant';
    const reached = run(s, { type: 'move', hikerId: 'ash', toTileId: 'L' });
    const stock = structuredClone(reached.section.tiles.L!.shop);
    const old = JSON.parse(serialize(reached));
    old.saveVersion = 44;
    delete old.section.popup;
    delete old.popupThemes;
    const loaded = deserialize(JSON.stringify(old));
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    const p = loaded.state.section.popup!;
    expect(p.tileId).toBe('L');
    expect(STATION_THEME_BY_ID[p.themeId]).toBeDefined();
    expect(loaded.state.section.tiles.L!.shop).toEqual(stock);
    expect(loaded.state.nextEventId).toBe(reached.nextEventId);
  });

  it('a biome without one gets one quietly', () => {
    const s = game(9);
    const old = JSON.parse(serialize(s));
    old.saveVersion = 44;
    delete old.section.popup;
    delete old.popupThemes;
    for (const t of Object.values(old.section.tiles) as Record<string, unknown>[]) {
      if (t.feature === 'merchant') {
        delete t.feature;
        delete t.shop;
      }
    }
    const loaded = deserialize(JSON.stringify(old));
    expect(loaded.ok && loaded.state.section.popup?.tileId).toBeTruthy();
    expect(loaded.ok && loaded.state.nextEventId).toBe(s.nextEventId);
  });

  it('an old Traveling Trader’s one trade becomes the first of its trades', () => {
    const s = fixtureGame({ seed: 4 });
    s.section.tiles.L!.feature = 'trader';
    const reached = run(s, { type: 'move', hikerId: 'ash', toTileId: 'L' });
    const old = JSON.parse(serialize(reached));
    old.saveVersion = 44;
    const trade = old.section.tiles.L.shop.trades[0];
    old.section.tiles.L.shop = {
      kind: 'trader',
      item: trade.item,
      wants: trade.wants,
      traded: { hikerId: 'ash', itemId: 'shovel' },
    };
    const loaded = deserialize(JSON.stringify(old));
    const shop = loaded.ok ? loaded.state.section.tiles.L?.shop : undefined;
    expect(shop).toEqual({
      kind: 'trader',
      trades: [
        { item: trade.item, wants: trade.wants, traded: { hikerId: 'ash', itemId: 'shovel' } },
      ],
    });
  });

  it('round-trips', () => {
    const s = game(11);
    toDay(s, P.stayDays + 1);
    const back = deserialize(serialize(s));
    expect(back.ok && back.state.section.popup).toEqual(s.section.popup);
    expect(back.ok && back.state.popupThemes).toEqual(s.popupThemes);
  });
});
