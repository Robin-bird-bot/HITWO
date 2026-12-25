/**
 * The packing screen online (87-online-co-op.md, section 3.2): two screens
 * on one packing, with a look that draws nothing and fake timers. What one
 * player does plays on both, whoever got there first is named, the
 * resources come by themselves, and both end up with the same packs.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { packRoom, type PackRoom } from '../../net/packRoom';
import type { PackMsg } from '../../net/packMsgs';
import { canTake, owed, targets, type Packed, type Seat } from '../../packing/logic';
import { newOnlinePacking } from '../../packing/online';
import type { SkinFx } from './machine';
import { OnlineDirector } from './onlineDirector';

vi.setConfig({ testTimeout: 60_000 });

const seat = (id: string): Seat => ({
  id,
  name: id,
  color: '#E2683C',
  start: [],
  bagSlots: 4,
  resourceRoom: 10,
});

/** A look with nothing on it: what it was asked to play, by name. */
function blankLook() {
  const played: string[] = [];
  const said = (name: string) => {
    played.push(name);
    return Promise.resolve();
  };
  const fx = {
    sounds: new Proxy({}, { get: () => () => {} }),
    words: new Proxy({}, { get: () => ['', ''] }),
    tickMs: 100,
    teaseMs: 200,
    lightGapMs: 0,
    ...Object.fromEntries(
      [
        'intro',
        'armed',
        'resumed',
        'lever',
        'noRespins',
        'spendRespin',
        'spinStart',
        'teaseStart',
        'reelStopped',
        'spinEnd',
        'win',
        'stamped',
        'upgraded',
        'gainRespin',
        'flyTo',
        'packed',
        'reelOn',
        'secondWind',
        'stepChange',
        'turn',
        'openingStart',
        'openBundle',
        'happyTrails',
      ].map((name) => [name, () => said(name)]),
    ),
  } as unknown as SkinFx;
  return { fx, played };
}

/** The host's screen and a joiner's, on one packing. `holding`: what's sent waits for `deliver`. */
function table(playerOf: number[], seed = 7) {
  const rooms: PackRoom[] = [];
  const post: (() => void)[] = [];
  const net = { holding: false };
  const send = (from: number) => (to: number, msg: PackMsg) => {
    const go = () => rooms[to]!.hear(JSON.parse(JSON.stringify(msg)) as PackMsg, from);
    if (net.holding) post.push(go);
    else go();
  };
  for (const me of [0, 1]) {
    rooms.push(
      packRoom({
        host: () => me === 0,
        mySeat: () => me,
        send: send(me),
        toAll: (msg) => send(me)(1, msg),
        left: () => {},
      }),
    );
  }
  rooms[0]!.start(
    newOnlinePacking({ seed, seats: playerOf.map((_, i) => seat(`h${i}`)), playerOf, players: 2 }),
  );
  const done: (Packed[] | null)[] = [null, null];
  const screen = (me: number) => {
    const look = blankLook();
    const d = new OnlineDirector(rooms[me]!, me);
    d.connect({
      fx: () => look.fx,
      slotRect: () => null,
      onDone: (packed) => void (done[me] = packed),
      takeForce: () => null,
    });
    d.start();
    return { d, look };
  };
  // In the order it was sent, what's sent meanwhile too (as a link does).
  const deliver = () => {
    for (let go = post.shift(); go; go = post.shift()) go();
    net.holding = false;
  };
  return { rooms, screen, done, net, deliver };
}

const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);

/** What this player would do next at their own machine. */
function press(d: OnlineDirector): void {
  const s = d.state;
  if (d.view.busy || !owed(s)) return;
  const reel = s.freeSpin ? -1 : s.reels.findIndex((_, i) => canTake(s, i));
  const hiker = targets(s)[0];
  if (reel >= 0 && hiker !== undefined) void d.takeTo(reel, hiker, null, null);
  else if (!s.online!.votes[s.me!]) d.pull();
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('two screens on one packing', () => {
  it.each([1, 2, 3])('go through all of it alike, to the hike (seed %i)', async (seed) => {
    const t = table([0, 0, 1, 1], seed);
    const [a, b] = [t.screen(0), t.screen(1)];
    await wait(3000);
    for (let guard = 0; guard < 400 && a.d.view.next !== 'hike'; guard++) {
      press(a.d);
      press(b.d);
      await wait(500);
    }
    expect(a.d.state.step).toBe('resources');
    // Only the host has the button.
    expect(a.d.view.next).toBe('hike');
    await wait(10_000);
    expect(b.d.view.next).toBeNull();
    b.d.next();
    await wait(1000);
    expect(t.done).toEqual([null, null]);
    a.d.next();
    await wait(20_000);
    expect(t.done[0]).not.toBeNull();
    expect(t.done[1]).toEqual(t.done[0]);
    expect(a.look.played).toContain('happyTrails');
    expect(b.look.played).toContain('happyTrails');
  });

  it('SCAN spins on both once both have pressed, and a press can be taken back', async () => {
    const t = table([0, 1]);
    const [a, b] = [t.screen(0), t.screen(1)];
    await wait(3000);
    expect(a.look.played).toContain('armed');
    a.d.pull();
    await wait(100);
    expect(b.d.state.online!.votes).toEqual([true, false]);
    a.d.pull();
    await wait(100);
    expect(b.d.state.online!.votes).toEqual([false, false]);
    a.d.pull();
    b.d.pull();
    await wait(100);
    expect([a.d.view.busy, b.d.view.busy]).toEqual([true, true]);
    await wait(15_000);
    expect(a.d.view.reels.map((r) => r.shown)).toEqual(b.d.view.reels.map((r) => r.shown));
    expect(a.d.view.reels.every((r) => r.shown)).toBe(true);
    expect([a.d.view.busy, b.d.view.busy]).toEqual([false, false]);
  });

  it('two hands on one screen: the first the host hears has it, and the other hears who', async () => {
    const t = table([0, 1]);
    const [a, b] = [t.screen(0), t.screen(1)];
    await wait(3000);
    a.d.pull();
    b.d.pull();
    await wait(15_000);
    t.net.holding = true;
    const theirs = b.d.takeTo(1, 1, null, null);
    const mine = a.d.takeTo(1, 0, null, null);
    t.deliver();
    await wait(2000);
    expect([await mine, await theirs]).toEqual([true, false]);
    expect(b.d.view.first?.player).toBe(0);
    expect(a.d.view.first).toBeNull();
    // It isn't stuck: they can take another.
    expect(b.d.view.busy).toBe(false);
    void b.d.takeTo(2, 1, null, null);
    await wait(2000);
    expect(a.d.state.packs[1]!.items).toHaveLength(1);
    expect(a.d.state.packs[0]!.items).toHaveLength(1);
  });

  it('a player who comes back finds the symbols that are there, and who took one', async () => {
    const t = table([0, 1]);
    const [a, b] = [t.screen(0), t.screen(1)];
    await wait(3000);
    a.d.pull();
    b.d.pull();
    await wait(15_000);
    void a.d.takeTo(1, 0, null, null);
    await wait(3000);
    b.d.stop();
    const again = t.screen(1);
    await wait(3000);
    expect(again.look.played).toContain('resumed');
    expect(again.look.played).not.toContain('armed');
    expect(again.d.view.reels.map((r) => [r.shown, r.lit, r.takenBy])).toEqual(
      a.d.view.reels.map((r) => [r.shown, r.lit, r.takenBy]),
    );
    expect(again.d.view.busy).toBe(false);
  });
});
