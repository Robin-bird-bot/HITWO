/**
 * The shelf's tier corners (51-past-hikes-pop-up-shops-and-trail-signs.md,
 * section 5): every item's tag says TIER {n}; above the biome's tier it's
 * gold with ↑ and the tooltip "Above this biome’s tier."
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ITEMS } from '../../content/items';
import { biomeTier, type GameState } from '../../engine';
import { fixtureGame, run } from '../../engine/test/fixtures';
import { Counter } from './Counter';
import { ABOVE_TIP, shelfGoods, tierCorner } from './shelf';
import CSS from './Shelf.module.css?raw';

const station = (seed = 5): GameState =>
  run(fixtureGame({ seed }), { type: 'debug', op: { kind: 'openStation', themeId: 'finn' } });

describe('51 §5: the tier on each tag', () => {
  it('the words: TIER II, and TIER III ↑ above the biome’s tier', () => {
    expect(tierCorner(2)).toBe('TIER II');
    expect(tierCorner(3, true)).toBe('TIER III ↑');
    expect(ABOVE_TIP).toBe('Above this biome’s tier.');
  });

  it('items over the biome’s main tier are marked above; the rest just say their tier', () => {
    const s = station();
    const goods = shelfGoods(s.station!, biomeTier(s)).filter((g) => g.kind === 'item');
    expect(goods.some((g) => g.above)).toBe(true);
    for (const g of goods) {
      const tier = ITEMS[s.station!.items.find((o) => o.id === g.id)!.item.itemId]!.tier;
      expect(g.tier).toBe(tier);
      expect(!!g.above).toBe(tier > biomeTier(s));
    }
    // Resources, blueprints and the special have no corner.
    expect(shelfGoods(s.station!, 1).filter((g) => g.kind !== 'item' && g.tier)).toEqual([]);
  });

  it('the shelf draws the corners, gold with the tooltip only when above', () => {
    const s = station();
    const html = renderToStaticMarkup(
      createElement(Counter, {
        state: s,
        flipped: null,
        onPick: () => {},
        sellDrop: { accepts: () => false, onDrop: () => {} },
      }),
    );
    const corners = [...html.matchAll(/<span class="[^"]*tier[^"]*"([^>]*)>([^<]*)<\/span>/g)];
    expect(corners.length).toBe(s.station!.items.length);
    for (const [, attrs, words] of corners) {
      const above = words!.endsWith('↑');
      expect(attrs!.includes('data-above')).toBe(above);
      expect(attrs!.includes(`title="${ABOVE_TIP}"`)).toBe(above);
    }
    expect(corners.some(([, , w]) => w!.endsWith('↑'))).toBe(true);
    expect(CSS).toMatch(
      /\.tier\[data-above\] \{\s*background: linear-gradient\(#f4cf72, #e0a23a\);/,
    );
  });
});
