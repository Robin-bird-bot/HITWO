/**
 * The Merchant's pop-up buys and sells new stock (53-dec-7-fixes-games-and-dodge-weather.md,
 * section 7; the words in 53-game-text.md): the crate, NEW STOCK, each tag's
 * ↻, the packs of the hikers on its tile, and each ranger's new-stock line.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { STATION_THEMES } from '../../content/stations';
import type { GameState } from '../../engine';
import { createGame } from '../../engine/newGame';
import { fixtureHiker } from '../../engine/test/fixtures';
import { sellDrop } from '../drag/dropRules';
import {
  POPUP_CRATE,
  POPUP_POOR,
  popupRerollTip,
  popupRestockLabel,
  popupSoldWords,
} from './popupLook';
import { TrailShopWindow } from './TrailShopWindow';

const HIKERS = ['finn', 'mom', 'ellie'].map((id) => fixtureHiker(id));

/** A hike with Finn at the pop-up, holding 2 Metal. */
function atPopup(): { s: GameState; tileId: string } {
  const s = createGame({ seed: 3, hikers: HIKERS, startingResources: false });
  const tileId = s.section.popup!.tileId!;
  s.hikers[0]!.tileId = tileId;
  s.hikers[0]!.inventory.resources = { metal: 2 };
  return { s, tileId };
}
const html = (s: GameState, tileId: string) =>
  renderToStaticMarkup(
    createElement(TrailShopWindow, { state: s, tileId, onDispatch: () => true, onClose: () => {} }),
  );

describe('53 §7: the words', () => {
  it('are the doc’s', () => {
    expect(POPUP_CRATE).toBe('DROP HERE TO SELL');
    expect(popupSoldWords(3)).toBe('SOLD FOR 3 CAPS');
    expect(popupRestockLabel(BALANCE.station.popup.restock.all)).toBe('NEW STOCK · 3 CAPS');
    expect(popupRerollTip(BALANCE.station.popup.restock.one)).toBe(
      'Swap this one for something new: 1 cap.',
    );
    expect(POPUP_POOR).toBe('Not enough caps.');
  });

  it('every ranger has a new-stock line in their voice', () => {
    for (const t of STATION_THEMES) {
      expect(t.popup.restock.length).toBeGreaterThan(10);
      expect(t.popup.restock).not.toBe(t.popup.greet);
    }
  });
});

describe('53 §7: the pop-up window', () => {
  it('has the crate, NEW STOCK, a ↻ on each tag, and the packs of the hikers on its tile', () => {
    const { s, tileId } = atPopup();
    const out = html(s, tileId);
    expect(out).toContain(POPUP_CRATE);
    expect(out).toContain('data-drop-id="popupSell"');
    expect(out).toContain('NEW STOCK · 3 CAPS');
    const shop = s.section.tiles[tileId]!.shop!;
    const cards = shop.kind === 'merchant' ? shop.offers.length : 0;
    expect(out.split('title="Swap this one for something new: 1 cap."').length - 1).toBe(cards);
    expect(out).toContain('aria-label="Packs"');
    expect(out).toContain('aria-label="Finn’s pack"');
    expect(out).not.toContain('aria-label="Mom’s pack"');
    expect(out).toContain('data-packs=""');
  });

  it('a pack thing dropped on the crate sells, for a hiker on its tile only', () => {
    const { s } = atPopup();
    const metal = { kind: 'resource', hikerId: 'finn', resource: 'metal', stack: 2 } as const;
    expect(sellDrop(s, metal)).toEqual({ hikerId: 'finn', resource: 'metal', count: 1 });
    expect(sellDrop(s, { ...metal, all: true })).toEqual({
      hikerId: 'finn',
      resource: 'metal',
      count: 2,
    });
    s.hikers[0]!.tileId = s.section.trailheadId;
    expect(sellDrop(s, metal)).toBeNull();
  });
});
