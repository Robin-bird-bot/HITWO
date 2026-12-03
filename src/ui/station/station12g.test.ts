/**
 * The Ranger Station in Phase 12g (44-phase-12g.md, test 9): the shelf holds
 * the new stock, scrolls, has no Scout Report, and every icon fills its box.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { ITEMS } from '../../content/items';
import { RESOURCES } from '../../content/resources';
import { fixtureGame, run } from '../../engine/test/fixtures';
import type { GameState } from '../../engine/types';
import css from './Shelf.module.css?raw';
import { goodsBelow, goodsIn, shelfGoods, tabCounts } from './shelf';

const files = new Set(
  Object.keys(import.meta.glob('/public/assets/{items,resources}/trim/*.png')).map((p) =>
    p.replace('/public/assets/', ''),
  ),
);
const rule = (selector: string) => {
  const at = css.indexOf(`${selector} {`);
  return at < 0 ? '' : css.slice(at, css.indexOf('}', at) + 1);
};
const station = (seed = 5): GameState =>
  run(fixtureGame({ seed }), { type: 'debug', op: { kind: 'openStation' } });

describe('44 test 9: the station’s shelf', () => {
  it('holds the new stock: 6 bundles, 6 blueprints, and no Scout Report', () => {
    const goods = shelfGoods(station().station!);
    const counts = tabCounts(goods);
    expect(goodsIn(goods, 'resources')).toHaveLength(6);
    expect(goodsIn(goods, 'blueprints')).toHaveLength(6);
    expect(goods.some((g) => g.kind === 'special')).toBe(false);
    expect(counts.all).toBe(goods.length);
    expect(BALANCE.station.specials).toEqual({});
  });

  it('scrolls up and down: two rows of six in view, then “▼ SCROLL FOR N MORE”', () => {
    const { across, high } = BALANCE.ui.overhaul.station.shelf;
    expect([across, high]).toEqual([6, 2]);
    const n = shelfGoods(station().station!).length;
    expect(n).toBeGreaterThan(12);
    expect(goodsBelow(n, across, high, 0)).toBe(n - 12);
    expect(rule('.scroller')).toMatch(/overflow-y: auto/);
    expect(rule('.scroller')).toMatch(/scroll-snap-type: y proximity/);
    expect(rule('.scroller')).toMatch(/scrollbar-color: #e9b44c/);
  });

  it('every good’s icon is its trimmed copy, 66 × 66 contain (a blueprint’s 46)', () => {
    for (const g of shelfGoods(station().station!)) {
      if (g.hidden || !g.art) continue;
      expect(g.art, g.id).toMatch(/\/assets\/(items|resources)\/trim\//);
    }
    expect(rule('.art img')).toMatch(/width: 66px;\n {2}height: 66px;\n {2}object-fit: contain/);
    expect(rule('.blueprintIcon img')).toMatch(
      /width: 46px;\n {2}height: 46px;\n {2}object-fit: contain/,
    );
  });

  it('trim_icons.py wrote a copy of every item and resource icon', () => {
    for (const r of RESOURCES) expect(files.has(`resources/trim/${r.id}.png`), r.id).toBe(true);
    const arts = new Set(Object.values(ITEMS).flatMap((d) => (d.art ? [d.art] : [])));
    const missing = [...arts].filter((a) => !files.has(`items/trim/${a}.png`));
    // Items still on placeholder art have no file of their own.
    const originals = new Set(
      Object.keys(import.meta.glob('/public/assets/items/*.png')).map((p) =>
        p.replace('/public/assets/items/', '').replace('.png', ''),
      ),
    );
    expect(missing.filter((a) => originals.has(a))).toEqual([]);
  });
});
