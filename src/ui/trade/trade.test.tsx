/** The trade window (97-co-op-changes.md, section 5.2 and 5.3): what it holds, and how it reads from each side. */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { fixtureGame, hiker, place } from '../../engine/test/fixtures';
import type { GameState, HikerId } from '../../engine';
import {
  draftOf,
  draftWhy,
  newDraft,
  offerOf,
  put,
  sentOf,
  takeOut,
  tradeReach,
  tradersFor,
  trimmed,
  withHiker,
  type TradeDraft,
} from './draft';
import { TradeButton } from './TradeButton';
import { TradeWaysContext } from './tradeWays';
import { TradeWindow } from './TradeWindow';
import type { TradeView } from './useTrades';
import { endedLine, whyLine } from './tradeWords';

/** Ash and Birch are Wyatt's; Cedar (with them) and Dot (a tile off) are Mom's. */
function coop(): GameState {
  const s = fixtureGame({ coop: { order: 'normal', owners: [0, 0, 1, 1] } });
  s.coop!.players.forEach((p, i) => (p.name = i ? 'Mom' : 'Wyatt'));
  place(s, 'dot', 'L');
  hiker(s, 'ash').inventory.resources = { wood: 6 };
  hiker(s, 'ash').inventory.bag = [{ uid: 'a', itemId: 'binoculars' }];
  hiker(s, 'cedar').inventory.bag = [{ uid: 'c', itemId: 'bandages' }];
  hiker(s, 'cedar').inventory.resources = { meat: 3 };
  return s;
}
const made = (s: GameState, more: Parameters<typeof newDraft>[3] = {}): TradeDraft =>
  newDraft(s, 'x', 'cedar', more)!;

describe('a trade being put together', () => {
  it('is with the hiker picked, for the one selected if they’re in reach', () => {
    const s = coop();
    expect(made(s)).toMatchObject({ me: 0, them: 1, myHiker: 'ash', theirHiker: 'cedar' });
    expect(made(s, { mine: 'birch' }).myHiker).toBe('birch');
    place(s, 'birch', 'L');
    expect(made(s, { mine: 'birch' }).myHiker).toBe('ash');
    expect(tradersFor(s, 'ash', 1).map((h) => h.id)).toEqual(['cedar']);
  });

  it('reach: yours has none, theirs is ok or far', () => {
    const s = coop();
    expect((['ash', 'cedar', 'dot'] as HikerId[]).map((id) => tradeReach(s, id))).toEqual([
      'no',
      'ok',
      'far',
    ]);
    expect(newDraft(s, 'x', 'dot')).toBeNull();
    expect(tradeReach(fixtureGame(), 'cedar')).toBe('no');
  });

  it('what was dragged is asked for already', () => {
    expect(made(coop(), { thing: { resource: 'meat', n: 2 } }).get).toEqual({
      items: [],
      resources: { meat: 2 },
    });
  });

  it('things go in and come out, and another hiker starts that side again', () => {
    const s = coop();
    let d = put(put(made(s), 'give', { resource: 'wood', n: 3 }), 'get', { item: 'c' });
    expect(draftWhy(s, d)).toBeNull();
    d = put(d, 'get', { item: 'c' });
    expect(d.get.items).toEqual(['c']);
    expect(takeOut(d, 'get', 'c').get.items).toEqual([]);
    expect(put(d, 'give', { resource: 'wood', n: 0 }).give.resources).toEqual({});
    expect(withHiker(d, 'give', 'birch')).toMatchObject({
      myHiker: 'birch',
      give: { items: [], resources: {} },
      get: d.get,
    });
  });

  it('a full bag is refused before it’s sent, by name', () => {
    const s = coop();
    const slots = 40;
    hiker(s, 'ash').inventory.bag = Array.from({ length: slots }, (_, i) => ({
      uid: `f${i}`,
      itemId: 'bandages',
    }));
    const why = draftWhy(s, put(made(s), 'get', { item: 'c' }))!;
    expect(whyLine(why)).toBe('ASH’S BAG IS FULL');
    expect(whyLine(draftWhy(s, made(s))!)).toBe('Pick at least one thing');
  });

  it('loses what has left a pack since', () => {
    const s = coop();
    const d = put(put(made(s), 'give', { resource: 'wood', n: 5 }), 'get', { item: 'c' });
    expect(trimmed(s, d)).toBe(d);
    hiker(s, 'ash').inventory.resources = { wood: 2 };
    hiker(s, 'cedar').inventory.bag = [];
    expect(trimmed(s, d)).toMatchObject({
      give: { resources: { wood: 2 } },
      get: { items: [] },
    });
  });

  it('turned round for the other player, and back again', () => {
    const d = put(made(coop()), 'give', { resource: 'wood', n: 3 });
    const offer = offerOf(d, false);
    expect(sentOf(offer)).toEqual(d);
    const theirs = draftOf(offer);
    expect(theirs).toMatchObject({ me: 1, myHiker: 'cedar', get: { resources: { wood: 3 } } });
    expect(draftOf(offerOf(theirs, true))).toEqual(d);
  });
});

describe('the window', () => {
  const trades = {
    edit: vi.fn(),
    send: vi.fn(),
    accept: vi.fn(),
    decline: vi.fn(),
    change: vi.fn(),
    cancel: vi.fn(),
    close: vi.fn(),
  };
  const words = (view: TradeView, passPlay = false) =>
    renderToStaticMarkup(
      <TradeWindow state={coop()} view={view} trades={trades} passPlay={passPlay} />,
    )
      .replace(/<[^>]+>/g, '|')
      .replace(/\|+/g, '|');
  const draft = () =>
    put(put(put(made(coop()), 'give', { resource: 'wood', n: 3 }), 'get', { item: 'c' }), 'get', {
      resource: 'meat',
      n: 2,
    });

  it('a new trade: what I’d like on the left, what I’ll give on the right', () => {
    const w = words({ reading: 'new', draft: draft(), changed: false });
    expect(w).toContain('|TRADE · SAME TILE|Trade with Mom|ASH|CEDAR|I’D LIKE|');
    expect(w).toContain('|CEDAR’S BAG|TAKE 1|');
    expect(w).toContain('|TAKE 2|');
    expect(w).toContain('|FROM MOM’S CEDAR|');
    expect(w).toContain('|I’LL GIVE|');
    expect(w).toContain('|GIVE 3|');
    expect(w).toContain('|TO MOM’S CEDAR|');
    expect(w).toMatch(/\|CANCEL\|SEND REQUEST\|$/);
  });

  it('nothing picked yet', () => {
    const w = words({ reading: 'new', draft: made(coop()), changed: false });
    expect(w.match(/Nothing yet\. Drag or click things in\./g)).toHaveLength(2);
    expect(w).toContain('Mom can accept it, decline it or change it.');
  });

  it('the other player’s answer is the same window turned round', () => {
    const view: TradeView = {
      reading: 'reply',
      draft: draftOf(offerOf(draft(), false)),
      changed: false,
    };
    const w = words(view);
    expect(w).toContain('|WYATT SENT A TRADE|Trade from Wyatt|ASH|CEDAR|WYATT WOULD LIKE|');
    expect(w).toContain('|WANTS 1|');
    expect(w).toContain('|FROM YOUR CEDAR|');
    expect(w).toContain('|AND GIVES|');
    expect(w).toContain('|GIVES 3|');
    expect(w).toContain('|TO YOUR CEDAR|');
    expect(w).toContain('|DECLINE|CHANGE IT|ACCEPT|');
    expect(words({ ...view, changed: true })).toContain('|WYATT CHANGED IT|');
    // Pass and play says whose answer it is.
    expect(words(view, true)).toContain('|MOM, YOUR ANSWER|');
  });

  it('changing it: the same places, from this player’s side', () => {
    const w = words({
      reading: 'change',
      draft: draftOf(offerOf(draft(), false)),
      changed: false,
    });
    expect(w).toMatch(/I’LL GIVE\|.*GIVE 1.*TO WYATT’S ASH.*I’D LIKE\|.*TAKE 3.*FROM WYATT’S ASH/);
    expect(w).toMatch(/\|CANCEL\|SEND BACK\|$/);
  });

  it('sent, and waiting', () => {
    const w = words({ reading: 'sent', draft: draft(), changed: false });
    expect(w).toContain('|SENT · WAITING FOR MOM|');
    expect(w).toContain('|CANCEL|✕|');
    expect(w).not.toContain('SEND');
    expect(words({ reading: 'sent', draft: made(coop()), changed: false })).toContain('|Nothing|');
  });
});

describe('TRADE on their details', () => {
  const button = (reach: 'no' | 'far' | 'ok' | null) =>
    renderToStaticMarkup(
      <TradeWaysContext.Provider value={reach && { reach: () => reach, open() {} }}>
        <TradeButton hikerId="cedar" />
      </TradeWaysContext.Provider>,
    );
  it('shows on another player’s hiker, greyed out of reach', () => {
    expect(button('ok')).toContain('TRADE');
    expect(button('far')).toMatch(/disabled.*TOO FAR TO TRADE/);
    expect(button('no')).toBe('');
    expect(button(null)).toBe('');
  });
});

it('what closed a trade, by whose doing', () => {
  expect(endedLine('declined', false, 'Mom')).toBe('MOM DECLINED');
  expect(endedLine('takenBack', false, 'Finn')).toBe('FINN TOOK IT BACK');
  expect(endedLine('declined', true, 'Mom')).toBeNull();
  expect(endedLine('cant', true, 'Mom')).toBe('THAT TRADE CAN’T HAPPEN NOW');
});
