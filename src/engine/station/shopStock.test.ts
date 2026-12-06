/**
 * Shop stock (51-past-hikes-pop-up-shops-and-trail-signs.md, section 5):
 * every shop item at Quality 3 or higher, and a few items above the biome's
 * tier (one over its main tier, never Tier V).
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { ITEMS } from '../../content/items';
import { STATION_THEMES } from '../../content/stations';
import { hasQuality } from '../items/quality';
import { fixtureGame, run } from '../test/fixtures';
import type { GameState, TrailShop } from '../types';
import { rollPopup } from './popup';
import { aboveTier, biomeTier, isAboveTier, openStation, pickFrom, poolOf } from './stock';
import type { StationThemeId } from './types';

/** Everyone checked in at the end of this biome (0 is the first), the station open. */
function station(themeId: StationThemeId, seed: number, sectionIndex = 0): GameState {
  const s = fixtureGame({ seed });
  s.sectionIndex = sectionIndex;
  s.debugNextTheme = themeId;
  s.station = openStation(s);
  return s;
}

/** A Merchant on L in this biome, and Ash standing there. */
function merchant(seed: number, sectionIndex = 0) {
  const s = fixtureGame({ seed });
  s.sectionIndex = sectionIndex;
  s.section.tiles.L!.feature = 'merchant';
  const after = run(s, { type: 'move', hikerId: 'ash', toTileId: 'L' });
  const shop = after.section.tiles.L?.shop as Extract<TrailShop, { kind: 'merchant' }>;
  return { state: after, offers: shop.offers };
}

const tierOf = (itemId: string) => ITEMS[itemId]?.tier ?? 0;
/** Themes whose shelves the party's log doesn't fill (the Boutique does, when it has one). */
const THEMES = STATION_THEMES.map((t) => t.id);

describe('51 §5: Quality 3 or higher in every shop', () => {
  it('the odds are the plain curve’s top three', () => {
    expect(BALANCE.station.qualityOdds).toEqual([0, 0, 57, 29, 14]);
  });

  it('every station item, Merchant item and Trader item has Quality 3 to 5', () => {
    for (let seed = 1; seed <= 12; seed++) {
      for (const theme of THEMES) {
        for (const o of station(theme, seed, seed % 3).station!.items) {
          // Puked Nuggets are always Quality 1 (Chef Bear's joke).
          if (!o.item.quality || ITEMS[o.item.itemId]?.fixedQuality) continue;
          expect(o.item.quality).toBeGreaterThanOrEqual(3);
        }
      }
      for (const o of merchant(seed, seed % 3).offers) {
        if (o.kind === 'item' && o.item.quality) expect(o.item.quality).toBeGreaterThanOrEqual(3);
      }
      const s = fixtureGame({ seed });
      s.section.tiles.L!.feature = 'trader';
      const t = run(s, { type: 'move', hikerId: 'ash', toTileId: 'L' }).section.tiles.L?.shop;
      for (const trade of t?.kind === 'trader' ? t.trades : []) {
        if (trade.item.quality) expect(trade.item.quality).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('trinkets and shelters roll it too', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      for (const o of station('finn', seed, seed % 3).station!.items) {
        const def = ITEMS[o.item.itemId]!;
        if (!hasQuality(def) || (def.type !== 'trinket' && def.type !== 'shelter')) continue;
        seen.add(def.type);
        expect(o.item.quality).toBeGreaterThanOrEqual(3);
      }
    }
    expect(seen.size).toBeGreaterThan(0);
  });
});

describe('51 §5: above the biome’s tier', () => {
  it('one over the biome’s main tier: Biome 1 → II, Biome 2 → III, Biome 3 → IV, never V', () => {
    const at = (sectionIndex: number) => ({ sectionIndex });
    expect([0, 1, 2].map((i) => biomeTier(at(i)))).toEqual([1, 2, 3]);
    expect([0, 1, 2, 5].map((i) => aboveTier(at(i)))).toEqual([2, 3, 4, 4]);
  });

  it(`a station has at least [${BALANCE.station.aboveTier.station}] items above the biome’s tier`, () => {
    for (let seed = 1; seed <= 10; seed++) {
      for (const theme of THEMES) {
        if (theme === 'roccoBoutique') continue; // Its slots are the party's log first.
        for (const sectionIndex of [0, 1, 2]) {
          const s = station(theme, seed, sectionIndex);
          const above = s.station!.items.filter((o) => isAboveTier(s, o.item.itemId));
          expect(
            above.length,
            `${theme} seed ${seed} biome ${sectionIndex + 1}`,
          ).toBeGreaterThanOrEqual(BALANCE.station.aboveTier.station);
          for (const o of s.station!.items) expect(tierOf(o.item.itemId)).toBeLessThanOrEqual(4);
        }
      }
    }
  });

  it('they come from the focus first', () => {
    // Fancy Finn's focus is clothes: the first slots are above-tier clothes.
    const s = station('finn', 3, 0);
    const first = s.station!.items.slice(0, BALANCE.station.aboveTier.station);
    for (const o of first) {
      if (ITEMS[o.item.itemId]!.type === 'trinket') continue;
      expect(ITEMS[o.item.itemId]!.type).toBe('clothes');
      expect(tierOf(o.item.itemId)).toBe(2);
    }
  });

  it(`a pop-up has at least [${BALANCE.station.aboveTier.popup}] of its items above the biome’s tier, when its focus has them`, () => {
    let full = 0;
    let tries = 0;
    for (let seed = 1; seed <= 12; seed++) {
      for (const theme of STATION_THEMES) {
        for (const sectionIndex of [0, 1, 2]) {
          const s = fixtureGame({ seed });
          s.sectionIndex = sectionIndex;
          const shop = rollPopup(s, theme);
          if (shop.kind !== 'merchant') throw new Error('not a pop-up');
          const items = shop.offers.flatMap((o) => (o.kind === 'item' ? [o.item.itemId] : []));
          const above = items.filter((id) => isAboveTier(s, id)).length;
          // Its focus (anything, at the Boutique) may have fewer above the tier: then it rolls as usual.
          const focus = 'usedOrLost' in theme.focus ? { any: true as const } : theme.focus;
          const can = poolOf(theme, focus).filter(
            (d) => d.tier > biomeTier(s) && d.tier <= aboveTier(s),
          ).length;
          const want = Math.min(items.length, can, BALANCE.station.aboveTier.popup);
          expect(above, `${theme.id} biome ${sectionIndex + 1}`).toBeGreaterThanOrEqual(want);
          tries++;
          if (above >= BALANCE.station.aboveTier.popup) full++;
        }
      }
    }
    // Most pop-ups reach it.
    expect(full / tries).toBeGreaterThan(0.7);
  });

  it('Biome 3 sells Tier IV, and never Tier V', () => {
    let fours = 0;
    for (let seed = 1; seed <= 10; seed++) {
      for (const theme of THEMES) {
        for (const o of station(theme, seed, 2).station!.items) {
          const tier = tierOf(o.item.itemId);
          expect(tier).toBeLessThan(5);
          if (tier === 4) fours++;
        }
      }
    }
    expect(fours).toBeGreaterThan(0);
  });

  it('a pool with nothing above the tier rolls as usual', () => {
    const s = fixtureGame({ seed: 1 });
    const low = Object.values(ITEMS).filter((d) => d.tier === 1 && d.type === 'food');
    const id = pickFrom(s, low, [], new Set(), true);
    expect(id && tierOf(id)).toBe(1);
  });
});
