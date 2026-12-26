/** Trades between players (97-co-op-changes.md, section 5): the book, and offers and answers over the room. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlayerIndex } from '../engine/coop';
import { game } from '../engine/online/testing';
import type { GameState, TradeSide } from '../engine/types';
import { parseMsg } from './protocol';
import { closeDevices, hike, wait, whole, type Device } from './testing';
import {
  CLOSED,
  isOpenSwap,
  otherPlayer,
  parseTradeMsg,
  swapOf,
  tradeWith,
  withOffer,
  withoutOffer,
  withoutPlayers,
  type TradeNews,
  type TradeOffer,
} from './trades';

const side = (items: string[] = [], resources: TradeSide['resources'] = {}): TradeSide => ({
  items,
  resources,
});
const offer = (o: Partial<TradeOffer> = {}): TradeOffer => ({
  id: 'x',
  from: 0,
  to: 1,
  fromHiker: 'ash',
  toHiker: 'cedar',
  gives: side(['a1'], { wood: 3 }),
  gets: side(['c1']),
  ...o,
});

describe('the book', () => {
  it('has one trade for each pair of players', () => {
    const a = offer();
    const b = offer({ id: 'y', to: 2, toHiker: 'dot' });
    const book = withOffer(withOffer([], a), b);
    expect(book).toEqual([a, b]);
    expect(tradeWith(book, 1, 0)).toBe(a);
    expect(tradeWith(book, 1, 2)).toBeUndefined();
    expect(otherPlayer(a, 1)).toBe(0);
    expect(withoutOffer(book, 'x')).toEqual([b]);
    expect(withoutPlayers(book, [2])).toEqual([a]);
    expect(withoutPlayers(book, [3])).toBe(book);
  });

  it('a counter-offer takes the place of the one it changes, from the player it waited for', () => {
    const a = offer();
    const back = offer({ from: 1, to: 0, fromHiker: 'cedar', toHiker: 'ash', changed: true });
    expect(withOffer([a], back)).toEqual([back]);
    // Not from the one who sent it.
    expect(withOffer([a], offer({ gives: side(['a2']) }))).toEqual([a]);
  });

  it('two who ask at the same moment: the lower seat’s stands, whichever comes first', () => {
    const ana = offer({ id: 'ana' });
    const bo = offer({ id: 'bo', from: 1, to: 0, fromHiker: 'cedar', toHiker: 'ash' });
    expect(withOffer([ana], bo)).toEqual([ana]);
    expect(withOffer([bo], ana)).toEqual([ana]);
  });

  it('ACCEPT is the same swap from either side, and only as it was offered', () => {
    const o = offer();
    const yes = swapOf(o, 1);
    expect(yes).toMatchObject({ hikerId: 'cedar', withId: 'ash', gives: o.gets, gets: o.gives });
    expect(swapOf(o, 0)).toMatchObject({ hikerId: 'ash', withId: 'cedar', gives: o.gives });
    expect(isOpenSwap([o], yes, 1)).toBe(true);
    expect(isOpenSwap([o], swapOf(o, 0), 0)).toBe(false);
    expect(isOpenSwap([], yes, 1)).toBe(false);
    expect(isOpenSwap([o], { ...yes, gets: side(['a1'], { wood: 4 }) }, 1)).toBe(false);
  });
});

describe('the messages', () => {
  it('go over a link as they are, and anything else is dropped', () => {
    for (const msg of [
      { t: 'tradeOffer', offer: offer() },
      { t: 'tradeOffer', offer: offer({ changed: true }) },
      { t: 'tradeReply', id: 'x', by: 1, end: 'declined' },
    ] as const)
      expect(parseMsg(JSON.parse(JSON.stringify(msg)))).toEqual(msg);
    for (const bad of [
      { t: 'tradeOffer' },
      { t: 'tradeOffer', offer: { ...offer(), gives: { items: [3], resources: {} } } },
      { t: 'tradeOffer', offer: offer({ gives: side([], { wood: -1 }) }) },
      { t: 'tradeOffer', offer: { ...offer(), to: 9 } },
      { t: 'tradeReply', id: 'x', by: 1, end: 'maybe' },
    ])
      expect(parseTradeMsg(bad)).toBeNull();
  });
});

describe('over the room', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    closeDevices();
    vi.useRealTimers();
  });

  const OWNERS: PlayerIndex[] = [0, 0, 1, 2];
  const made = (): GameState => {
    const s = game(OWNERS);
    const bag = (id: string, uid: string, itemId: string) =>
      void (s.hikers.find((h) => h.id === id)!.inventory.bag = [{ uid, itemId }]);
    bag('ash', 'a1', 'binoculars');
    bag('cedar', 'c1', 'bandages');
    bag('dot', 'd1', 'binoculars');
    s.hikers[0]!.inventory.resources = { wood: 3 };
    return s;
  };
  const room = async () => {
    const it = await hike(OWNERS, made());
    const news = it.all.map((d) => {
      const list: TradeNews[] = [];
      d.room.trades.onNews((n) => void list.push(n));
      return list;
    });
    return { ...it, news };
  };
  const bagOf = (d: Device, id: string) =>
    whole(d)
      .hikers.find((h) => h.id === id)!
      .inventory.bag.map((i) => i.uid);
  /** Between the two joiners, Bo and Cy. */
  const boToCy = offer({
    from: 1,
    to: 2,
    fromHiker: 'cedar',
    toHiker: 'dot',
    gives: side(['c1']),
    gets: side(['d1']),
  });

  it('an offer goes to the one it’s for, and ACCEPT swaps on every device', async () => {
    const { all, news } = await room();
    expect(all[1]!.room.trades.offer(boToCy)).toBe(true);
    await wait();
    expect(all.map((d) => d.room.trades.get().length)).toEqual([0, 1, 1]);
    expect(news[2]).toEqual([{ news: 'offered', offer: boToCy }]);
    expect(all[2]!.store.dispatch(swapOf(boToCy, 2))).toEqual({ ok: true, later: true });
    await wait();
    for (const d of all) {
      expect(bagOf(d, 'cedar')).toEqual(['d1']);
      expect(bagOf(d, 'dot')).toEqual(['c1']);
      expect(d.room.trades.get()).toEqual([]);
    }
    expect(news[1]!.at(-1)).toEqual({ news: 'traded', offer: boToCy });
    expect(news[2]!.at(-1)).toEqual({ news: 'traded', offer: boToCy });
    // Nobody else hears of it.
    expect(news[0]).toEqual([]);
  });

  it('CHANGE IT comes back to the first player as an offer', async () => {
    const { host, one, news } = await room();
    expect(host.room.trades.offer(offer())).toBe(true);
    await wait();
    const back = offer({
      from: 1,
      to: 0,
      fromHiker: 'cedar',
      toHiker: 'ash',
      gives: side(['c1']),
      gets: side(['a1']),
      changed: true,
    });
    expect(one.room.trades.offer(back)).toBe(true);
    await wait();
    expect(news[0]!.at(-1)).toEqual({ news: 'offered', offer: back });
    expect(host.room.trades.get()).toEqual([back]);
    // The first offer can't be accepted any more; the new one can.
    expect(one.store.dispatch(swapOf(offer(), 1))).toEqual({ ok: true, later: true });
    await wait();
    expect(one.refused).toEqual([CLOSED]);
    expect(host.store.dispatch(swapOf(back, 0))).toEqual({ ok: true });
    await wait();
    expect(bagOf(one, 'ash')).toEqual(['c1']);
  });

  it('DECLINE and CANCEL close it for both', async () => {
    const { all, news } = await room();
    all[1]!.room.trades.offer(boToCy);
    await wait();
    all[2]!.room.trades.end('x', 'declined');
    await wait();
    expect(all.map((d) => d.room.trades.get())).toEqual([[], [], []]);
    expect(news[1]!.at(-1)).toEqual({ news: 'ended', offer: boToCy, end: 'declined', by: 2 });
    all[1]!.room.trades.offer({ ...boToCy, id: 'y' });
    await wait();
    all[1]!.room.trades.end('y', 'takenBack');
    // Cy's yes was on its way already: the host has heard it was taken back.
    all[2]!.store.dispatch(swapOf({ ...boToCy, id: 'y' }, 2));
    await wait();
    expect(news[2]!.at(-1)).toMatchObject({ news: 'ended', end: 'takenBack', by: 1 });
    expect(all[2]!.refused).toEqual([CLOSED]);
    expect(bagOf(all[0]!, 'dot')).toEqual(['d1']);
  });

  it('one at a time for each pair of players', async () => {
    const { all } = await room();
    expect(all[1]!.room.trades.offer(boToCy)).toBe(true);
    expect(all[1]!.room.trades.offer({ ...boToCy, id: 'y' })).toBe(false);
    await wait();
    const cy = offer({ id: 'z', from: 2, to: 1, fromHiker: 'dot', toHiker: 'cedar' });
    expect(all[2]!.room.trades.offer(cy)).toBe(false);
    // With someone else, it's another pair.
    expect(all[1]!.room.trades.offer({ ...boToCy, id: 'w', to: 0, toHiker: 'ash' })).toBe(true);
  });

  it('a gone player’s close, and nobody else’s', async () => {
    const { all, host, cuts } = await room();
    all[1]!.room.trades.offer(boToCy);
    host.room.trades.offer(offer());
    await wait();
    expect(all[1]!.room.trades.get()).toHaveLength(2);
    cuts[1]!();
    await wait(20_000);
    expect(all[1]!.room.trades.get().map((o) => o.id)).toEqual(['x']);
    expect(all[1]!.room.trades.get()[0]!.from).toBe(0);
    expect(host.room.trades.get()).toHaveLength(1);
  });
});
