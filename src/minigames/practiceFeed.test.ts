/** What goes from a practice to whoever watches it (97-co-op-changes.md, section 4.2). */
import { describe, expect, it } from 'vitest';
import {
  createFeedIn,
  createFeedOut,
  feedText,
  newsOf,
  parseFeedPart,
  readFeed,
  withNews,
  type FeedOpen,
  type FeedPart,
} from './practiceFeed';

const open: FeedOpen = { seed: 7, settings: { tier: 2 }, hikers: ['finn', 'ellie'] };
const map = (o: Record<string, unknown>) => new Map(Object.entries(o));
/** As it goes over a link. */
const sent = (parts: readonly FeedPart[]) =>
  parts.map((p) => parseFeedPart(JSON.parse(JSON.stringify(p)))!);

describe('news', () => {
  const trees = [1, 2, 3];
  const was = map({ game: { time: 1, trees, last: 'a' }, aim: null });

  it('has only the parts of the game that changed', () => {
    const now = map({ game: { time: 2, trees, last: undefined }, aim: null });
    expect(newsOf(was, now)).toEqual({ pieces: { game: { k: { time: [2] }, x: ['last'] } } });
    const seen = withNews(was, newsOf(was, now)!);
    expect(seen.get('game')).toEqual({ time: 2, trees });
    // What didn't change is the same object: nothing under it draws again.
    expect((seen.get('game') as { trees: unknown }).trees).toBe(trees);
  });

  it('is nothing when nothing changed, and says what’s gone', () => {
    expect(newsOf(was, new Map(was))).toBeNull();
    const now = new Map(was);
    now.delete('aim');
    expect(newsOf(was, now)).toEqual({ pieces: {}, gone: ['aim'] });
    expect(withNews(was, newsOf(was, now)!).has('aim')).toBe(false);
  });

  it('goes down to the one thing in a list that changed', () => {
    const bees = [
      { x: 1, y: 1 },
      { x: 2, y: 2 },
      { x: 3, y: 3 },
    ];
    const a = map({ game: { bees, left: [1, 2, 3] } });
    const moved = [bees[0]!, { x: 2.5, y: 2 }, { ...bees[2]! }];
    const news = newsOf(a, map({ game: { bees: moved, left: [1, 2] } }))!;
    expect(news).toEqual({
      pieces: { game: { k: { bees: { i: { 1: { k: { x: [2.5] } } } }, left: { i: {}, n: 2 } } } },
    });
    const seen = withNews(a, news).get('game') as { bees: unknown[]; left: number[] };
    expect(seen).toEqual({ bees: moved, left: [1, 2] });
    expect(seen.bees[0]).toBe(bees[0]);
    // Longer, or with the first one gone: right either way.
    for (const left of [[1, 2, 3, 4], [2, 3], [], [undefined, 2, 3]]) {
      const now = map({ game: { bees, left } });
      expect(withNews(a, readFeed(feedText(newsOf(a, now)!))!).get('game')).toEqual({ bees, left });
    }
  });

  it('keeps what JSON has no way to say', () => {
    const v = {
      far: [Infinity, -Infinity, NaN],
      holes: [undefined, 1],
      met: new Set(['finn']),
      by: new Map([['finn', { x: 1.5 }]]),
      cells: new Uint8Array([0, 3]),
      x: 0.123456789,
      id: 4294967295,
    };
    const [back] = readFeed(feedText({ pieces: { game: [{ v }] } }))!.pieces.game as [
      { v: typeof v },
    ];
    expect(back.v.far).toEqual(v.far);
    expect(back.v.holes.length).toBe(2);
    expect(back.v.holes[0]).toBeUndefined();
    expect(back.v.met).toEqual(v.met);
    expect(back.v.by).toEqual(v.by);
    expect(back.v.cells).toEqual(v.cells);
    expect(back.v.x).toBe(0.1235);
    expect(back.v.id).toBe(v.id);
    expect(readFeed('{"pieces":')).toBeNull();
    expect(readFeed('[]')).toBeNull();
  });
});

describe('a feed', () => {
  const pair = () => {
    const out = createFeedOut(1, open);
    const seen = createFeedIn();
    const go = (all = false) => sent(out.tell(all)).forEach((p) => seen.hear(p));
    return { out, seen, go };
  };

  it('shows the practice once all of it has come, and then as it changes', () => {
    const { out, seen, go } = pair();
    out.put('game', { time: 0, field: 'x'.repeat(20_000) });
    expect(seen.behind()).toBe(true);
    expect(seen.run()).toBeNull();
    expect(out.tell(true).length).toBeGreaterThan(1);
    go(true);
    expect(seen.run()).toEqual({ run: 1, open });
    expect(seen.behind()).toBe(false);
    const run = seen.run();
    let heard = 0;
    seen.subscribe(() => heard++);
    out.put('game', { ...(seen.get('game') as object), time: 1 });
    go();
    expect((seen.get('game') as { time: number }).time).toBe(1);
    // The same practice still: it isn't put up again.
    expect(seen.run()).toBe(run);
    go();
    expect(heard).toBe(1);
  });

  it('knows when it missed some, and is right again once all of it comes', () => {
    const { out, seen, go } = pair();
    out.put('game', { a: 1, b: 1 });
    go(true);
    out.put('game', { a: 2, b: 1 });
    out.tell(false); // Lost on the way.
    out.put('game', { a: 2, b: 2 });
    go();
    expect(seen.behind()).toBe(true);
    expect(seen.get('game')).toEqual({ a: 1, b: 1 });
    go(true);
    expect(seen.behind()).toBe(false);
    expect(seen.get('game')).toEqual({ a: 2, b: 2 });
  });

  it('knows when a part of one is missing', () => {
    const { out, seen } = pair();
    out.put('game', { field: 'x'.repeat(20_000) });
    const [first, , last] = sent(out.tell(true));
    seen.hear(first!);
    seen.hear(last!);
    expect(seen.run()).toBeNull();
    expect(seen.behind()).toBe(true);
  });

  it('a RESTART is another practice, with nothing left of the one before', () => {
    const { out, seen, go } = pair();
    out.put('game', { time: 9 });
    out.put('drag', { x: 1 });
    go(true);
    const again = createFeedOut(2, { ...open, seed: 8 });
    again.put('game', { time: 0 });
    for (const p of sent(again.tell(true))) seen.hear(p);
    expect(seen.run()).toEqual({ run: 2, open: { ...open, seed: 8 } });
    expect(seen.get('game')).toEqual({ time: 0 });
    expect(seen.get('drag')).toBeUndefined();
    // Something late from the first is no part of it.
    out.put('game', { time: 10 });
    go();
    expect(seen.get('game')).toEqual({ time: 0 });
  });

  it('says nothing once its screen is gone: the last of it stays up', () => {
    const { out, seen, go } = pair();
    out.put('game', { time: 9 });
    go(true);
    out.drop('game');
    expect(out.tell(false)).toEqual([]);
    expect(out.tell(true)).toEqual([]);
    expect(seen.get('game')).toEqual({ time: 9 });
  });

  it('a message that isn’t one is dropped', () => {
    for (const v of [
      null,
      3,
      {},
      { run: 1, n: 0, i: 0, of: 1 },
      { run: -1, n: 0, i: 0, of: 1, part: '' },
    ])
      expect(parseFeedPart(v)).toBeNull();
  });
});
