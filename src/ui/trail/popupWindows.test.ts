/**
 * The pop-up and Traveling Trader windows and their tile icons
 * (51-past-hikes-pop-up-shops-and-trail-signs.md, sections 2 to 4; words in
 * 51-game-text.md): the days tag, the chips, the Trader's words, the icon row's
 * sizes and tooltips, the windows' words, face-down goods turning over, and
 * the debug panel's Pop-up here.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { known } from '../../audio/testManifest';
import { STATION_THEME_BY_ID } from '../../content/stations';
import type { Action, GameState, PopupState, Tile } from '../../engine';
import { createGame } from '../../engine/newGame';
import { fixtureGame, fixtureHiker, run } from '../../engine/test/fixtures';
import { MapTile } from '../map/MapTile';
import MAP_CSS from '../map/MapView.module.css?raw';
import WINDOW_CSS from './TrailShopWindow.module.css?raw';
import {
  daysTag,
  giveWords,
  goodsOn,
  popupGoods,
  popupTabs,
  shade,
  shopButtonTip,
  shopIconOf,
  shopIcons,
  signSize,
  signSub,
  tradedWords,
  traderSign,
  TRADER_EMPTY,
  wantsWords,
  type Merchant,
  type Trader,
} from './popupLook';
import { TrailShopWindow } from './TrailShopWindow';

const to = (tileId: string): Action => ({ type: 'move', hikerId: 'ash', toTileId: tileId });
const HIKERS = ['finn', 'mom', 'ellie'].map((id) => fixtureHiker(id));

/** A new hike: its first biome's pop-up, and that tile. */
function hike(seed = 5): { s: GameState; tile: Tile; popup: PopupState } {
  const s = createGame({ seed, hikers: HIKERS, startingResources: false });
  const popup = s.section.popup!;
  return { s, tile: s.section.tiles[popup.tileId!]!, popup };
}

/** Ash on L with a Traveling Trader. */
function trader(seed = 4): GameState {
  const s = fixtureGame({ seed });
  s.section.tiles.L!.feature = 'trader';
  return run(s, to('L'));
}

/** Ash on L with this ranger's pop-up (the debug panel's Pop-up here). */
function popupHere(themeId: 'roccoResale' | 'finn', seed = 4): GameState {
  return run(fixtureGame({ seed }), to('L'), {
    type: 'debug',
    op: { kind: 'popupHere', themeId },
  });
}

const merchantOf = (tile: Tile) => tile.shop as Merchant;
const traderOf = (s: GameState) => s.section.tiles.L!.shop as Trader;

describe('51 §2.1: the pop-up’s words', () => {
  it('the sign’s small line and the days tag, then its last day', () => {
    const { s, popup } = hike();
    const theme = STATION_THEME_BY_ID[popup.themeId]!;
    expect(signSub(theme)).toBe(`TRAIL POP-UP · ${theme.popup.specialty}`);
    expect(daysTag(popup.until - 1, popup)).toEqual({
      big: `HERE THROUGH DAY ${popup.until}`,
      small: 'THEN IT PACKS UP',
    });
    expect(daysTag(popup.until, popup)).toEqual({
      big: 'LAST DAY HERE',
      small: 'PACKS UP TONIGHT',
    });
    expect(s.day).toBeLessThan(popup.until);
  });

  it('the footer’s chips: ALL first, then only the kinds it has, each filtering to it', () => {
    for (let seed = 1; seed <= 8; seed++) {
      const { tile } = hike(seed);
      const goods = popupGoods(merchantOf(tile), 1);
      const tabs = popupTabs(goods);
      expect(tabs[0]).toEqual({ tab: 'all', text: `ALL ${goods.length}` });
      const order = ['items', 'blueprints', 'bundles'];
      const rest = tabs.slice(1).map((t) => t.tab);
      expect(rest).toEqual(order.filter((t) => rest.includes(t as never)));
      for (const { tab, text } of tabs) {
        const shown = goodsOn(goods, tab);
        expect(shown.length).toBeGreaterThan(0);
        expect(text).toMatch(new RegExp(` ${shown.length}$`));
      }
    }
  });

  it('long names step down so they fit on the plank', () => {
    expect(signSize('Chef’s Pop-Up')).toBe('l');
    expect(signSize('Fancy Finn’s Pop-Up')).toBe('m');
    expect(signSize('Bearnes and Nobles Book Cart')).toBe('s');
  });
});

describe('51 §3: the Trader’s words', () => {
  it('the sign, what each trade wants, and the buttons', () => {
    const shop = traderOf(trader());
    expect(traderSign(shop)).toEqual([
      'TRAVELING TRADER',
      'SWAPS ONLY · NO CAPS',
      `${shop.trades.length} TRADES TODAY`,
    ]);
    const words = shop.trades.map((t) => wantsWords(t));
    for (const [i, t] of shop.trades.entries()) {
      expect(words[i]!.what).toBe(`ANY 1 ${t.wants.toUpperCase()}`);
      expect(words[i]!.from).toBe(t.wants === 'clothes' ? 'BAG OR WORN' : 'FROM A BAG');
    }
    expect(giveWords('Work Boots', 'Minesweeper')).toBe('GIVE WORK BOOTS FOR MINESWEEPER');
    expect(tradedWords('Test Leader')).toBe('TEST LEADER TRADED');
  });
});

describe('51 §4: the tile icons', () => {
  it('the Merchant’s icon has the ranger’s awning color and names the pop-up, the ranger and the day', () => {
    const { s, tile, popup } = hike();
    const theme = STATION_THEME_BY_ID[popup.themeId]!;
    const look = shopIconOf(s.section, tile)!;
    expect(look).toMatchObject({ kind: 'merchant', band: theme.popup.color });
    expect(look.ink).toBe(shade(theme.popup.color));
    expect(look.tip).toBe(`Merchant: ${theme.popup.name}`);
    expect(look.tip2).toBe(
      `${theme.shopkeeper.name.toUpperCase()} · HERE THROUGH DAY ${popup.until}`,
    );
    // The turn panel's button says the same.
    expect(shopButtonTip(s, tile)).toBe(`Visit the ${look.tip} · ${look.tip2} (free)`);
  });

  it('the Trader’s icon counts the trades left, then greys when it’s traded out', () => {
    const s = trader();
    const tile = s.section.tiles.L!;
    const shop = traderOf(s);
    expect(shopIconOf(s.section, tile)).toMatchObject({
      kind: 'trader',
      tip: 'Traveling Trader',
      tip2: `3 OF 3 TRADES LEFT`,
    });
    const made = { hikerId: 'ash', itemId: 'trailMix' };
    shop.trades[0]!.traded = made;
    expect(shopIconOf(s.section, tile)?.tip2).toBe('2 OF 3 TRADES LEFT');
    for (const t of shop.trades) t.traded = made;
    expect(shopIconOf(s.section, tile)).toMatchObject({
      tip2: TRADER_EMPTY.toUpperCase(),
      empty: true,
    });
  });

  it('a tile without a shop has no icons', () => {
    const s = fixtureGame({ seed: 4 });
    expect(shopIcons(s.section, s.section.tiles.L!)).toHaveLength(0);
  });

  const tileHtml = (tile: Tile, props: Record<string, unknown>) =>
    renderToStaticMarkup(
      createElement(MapTile, { tile, at: { x: 0, y: 0 }, look: 'revealed', ...props }),
    );

  it('one icon is 44 px, and three or more in a row step down to 34 px', () => {
    const { s, tile } = hike();
    const look = shopIconOf(s.section, tile)!;
    const one = tileHtml(tile, { shops: [look] });
    expect(one).toMatch(/width:44px;height:44px/);
    expect(one).not.toContain('data-small');
    expect(one).toContain(`data-tip="Merchant: `);
    // A special plus a Merchant plus a Trader: three in the row.
    const t = trader();
    const three = tileHtml(
      { ...tile, special: 'mystery' },
      { shops: [look, shopIconOf(t.section, t.section.tiles.L!)!] },
    );
    expect(three).toContain('data-small');
    expect(three).toMatch(/width:34px;height:34px/);
    expect(three).not.toMatch(/width:44px/);
    // The row's gaps: 6 px, or 4 px when small.
    expect(MAP_CSS).toMatch(/\.iconRow\s*\{[^}]*gap:\s*6px/);
    expect(MAP_CSS).toMatch(/\.special\[data-small\][^{]*\{[^}]*gap:\s*4px/);
  });

  it('the icon opens its window only when a hiker of this turn stands there', () => {
    const { s, tile } = hike();
    const look = shopIconOf(s.section, tile)!;
    expect(tileHtml(tile, { shops: [look] })).not.toMatch(/<button[^>]*Open it/);
    expect(tileHtml(tile, { shops: [look], onShop: () => {} })).toContain(
      `aria-label="${look.tip}. Open it"`,
    );
  });

  it('the new pop-up’s ring pings, and stays still under reduced motion', () => {
    expect(MAP_CSS).toMatch(/\.markRing\[data-mark='popup'\][^{]*\{[^}]*animation:[^;]*popupPing/);
    const reduced = MAP_CSS.split('@media (prefers-reduced-motion: reduce)').slice(1).join('');
    expect(reduced).toMatch(/\.markRing\[data-mark='popup'\]/);
  });
});

describe('51 §2.1 and §3: the windows', () => {
  const windowHtml = (state: GameState, tileId: string) =>
    renderToStaticMarkup(
      createElement(TrailShopWindow, { state, tileId, onDispatch: () => true, onClose: () => {} }),
    );

  it('the pop-up: its sign, days tag, ranger, chips and footer', () => {
    const { s, tile, popup } = hike();
    const theme = STATION_THEME_BY_ID[popup.themeId]!;
    const html = windowHtml(s, tile.id);
    expect(html).toContain(`aria-label="${theme.popup.name}"`);
    expect(html).toContain(signSub(theme));
    expect(html).toContain(`HERE THROUGH DAY ${popup.until}`);
    expect(html).toContain('THEN IT PACKS UP');
    expect(html).toContain(theme.popup.greet);
    expect(html).toContain('Click a tag to buy. Anyone on this tile can shop here.');
    expect(html).toMatch(/>ALL \d+</);
    expect(html).toContain('PARTY CAPS');
  });

  it('the Trader: three trade cards, PICK WHAT TO GIVE, and the stamp on a made trade', () => {
    const s = trader();
    const html = windowHtml(s, 'L');
    expect(html).toContain('aria-label="Traveling Trader"');
    for (const n of [1, 2, 3]) expect(html).toContain(`TRADE ${n}`);
    expect(html.match(/PICK WHAT TO GIVE/g)).toHaveLength(3);
    expect(html).toContain('Each trade happens once.');
    traderOf(s).trades[1]!.traded = { hikerId: 'ash', itemId: 'trailMix' };
    const after = windowHtml(s, 'L');
    expect(after.match(/PICK WHAT TO GIVE/g)).toHaveLength(2);
    expect(after).toContain('>TRADED<');
  });

  it('91 §3: Allen stands at his stall by name, with his own picture and voice', () => {
    const html = windowHtml(trader(), 'L');
    expect(html).toContain('>ALLEN<');
    expect(html).toMatch(/<img[^>]*trader-allen\.png"[^>]*alt="Allen, the Traveling Trader"/);
    expect(known('talk.trader')).toBe(true);
    expect(TRADER_EMPTY).toBe('Allen’s all traded out.');
  });

  it('Allen stands behind the blanket, not over the third card', () => {
    const z = (cls: string) =>
      Number(new RegExp(`\\.${cls}\\s*\\{[^}]*z-index:\\s*(\\d+)`).exec(WINDOW_CSS)?.[1] ?? 0);
    expect(z('trader')).toBe(1);
    expect(z('blanketArea')).toBeGreaterThan(z('trader'));
    expect(z('table')).toBeGreaterThan(z('trader'));
  });
});

describe('51 §2.4: Rocco’s Random Pop-Up', () => {
  it('a face-down good turns over once it’s bought', () => {
    const s = popupHere('roccoResale');
    s.caps = 200;
    const shop = s.section.tiles.L!.shop as Merchant;
    const hidden = shop.offers.filter((o) => o.hidden);
    expect(hidden.length).toBeGreaterThan(0);
    let after = s;
    for (const o of hidden) {
      after = run(after, { type: 'merchantBuy', hikerId: 'ash', offerId: o.id });
    }
    const offers = (after.section.tiles.L!.shop as Merchant).offers;
    for (const o of hidden) {
      const bought = offers.find((x) => x.id === o.id)!;
      expect(bought.sold).toBe(true);
      expect(bought.hidden).toBeUndefined();
    }
    const bought = after.log.filter((e) => e.kind === 'bought');
    expect(bought).toHaveLength(hidden.length);
    for (const e of bought) expect(e).toMatchObject({ mystery: true });
  });

  it('sells its resource bundles too', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const s = popupHere('finn', seed);
      s.caps = 200;
      const shop = s.section.tiles.L!.shop as Merchant;
      for (const o of shop.offers.filter((x) => x.kind === 'bundle')) {
        const after = run(s, { type: 'merchantBuy', hikerId: 'ash', offerId: o.id });
        expect(
          (after.section.tiles.L!.shop as Merchant).offers.find((x) => x.id === o.id)?.sold,
        ).toBe(true);
      }
    }
  });
});

describe('the debug panel’s Pop-up here', () => {
  it('moves the pop-up to the first hiker’s tile with that ranger, and logs it', () => {
    const s = popupHere('roccoResale');
    expect(s.section.popup).toMatchObject({ tileId: 'L', themeId: 'roccoResale' });
    expect(s.section.tiles.L).toMatchObject({ feature: 'merchant' });
    expect((s.section.tiles.L!.shop as Merchant).offers.length).toBeGreaterThan(0);
    const merchants = Object.values(s.section.tiles).filter((t) => t.feature === 'merchant');
    expect(merchants).toHaveLength(1);
    expect(s.log.some((e) => e.kind === 'popupNew')).toBe(true);
  });
});
