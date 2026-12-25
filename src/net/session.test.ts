/**
 * Play Together end to end on `memoryPair()` (61-play-together-test.md,
 * section 10), with fake timers: host and join reach the lobby with the
 * right cards; a clashing color moves; `start` opens the test on both and
 * `pos` arrives; `back` returns both; a fifth player gets `full`; another
 * version gets `version`; 5 s of silence is lost; the host's `bye` is "The
 * host left"; the joiner leaving empties their spot; joining fails or gives
 * up; and the pretend player.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BALANCE } from '../config/balance';
import { helloOf, PROTOCOL_VERSION, type Msg, type PlayerCard } from './protocol';
import { PRETEND_NAME, PRETEND_PORTRAIT, startPretend } from './pretend';
import { formatRoomCode, type RoomCode } from './roomCode';
import {
  canStartHike,
  createSession,
  initialSession,
  noHiker,
  posDue,
  reduce,
  shownSelect,
  type Links,
  type Session,
} from './session';
import { allReady, spotsOf } from './selectRules';
import { lockOf, readyHikerIds } from '../content/hikerLocks';
import { blockedBy } from '../content/roster';
import { TREES_BY_HIKER } from '../content/trails/trees';
import { testBox } from './testBox';
import {
  JoinFailure,
  memoryPair,
  type JoinFailReason,
  type LinkNews,
  type Transport,
} from './transport';

const T = BALANCE.together;

const WYATT: PlayerCard = { name: 'Wyatt', portrait: 'gdog', colorId: 'orange' };
const MOM: PlayerCard = { name: 'Mom', portrait: 'coco', colorId: 'blue' };
const SPOTS = ['orange', 'blue', 'yellow', 'purple'];

/** A seeded stream of numbers in [0, 1). */
function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/**
 * Rooms in memory: a host registers its code; a join finds it after a
 * moment and gets one end of a new memory pair (the host the other), or
 * fails with no room.
 */
function memoryNet(opts: { hang?: boolean } = {}) {
  const rooms = new Map<string, (t: Transport) => void>();
  const links: Links = {
    host(code, on) {
      const key = formatRoomCode(code);
      rooms.set(key, on.join);
      let open = true;
      return {
        close() {
          open = false;
          if (rooms.get(key) === on.join) rooms.delete(key);
        },
        alive: () => open,
      };
    },
    join(code) {
      const result = new Promise<Transport>((resolve, reject) => {
        if (opts.hang) return;
        setTimeout(() => {
          const host = rooms.get(formatRoomCode(code));
          if (!host) {
            reject(new JoinFailure('noRoom'));
            return;
          }
          const [a, b] = memoryPair();
          host(a);
          resolve(b);
        }, 20);
      });
      return { result, cancel() {} };
    },
  };
  /** A raw end in the room, for a joiner the test drives by hand. */
  const raw = (code: RoomCode): Transport => {
    const [a, b] = memoryPair();
    rooms.get(formatRoomCode(code))!(a);
    return b;
  };
  return { links, raw };
}

const sessions: Session[] = [];
function make(
  card: PlayerCard,
  links: Links,
  extra: { pretend?: () => Transport; unlocked?: readonly string[] } = {},
) {
  const s = createSession({
    card,
    colors: SPOTS,
    links,
    random: seeded(sessions.length + 3),
    pass: `p_${card.name}`,
    ...extra,
  });
  s.run();
  sessions.push(s);
  return s;
}

/** Lets timers and promises run. */
const wait = (ms = 100) => vi.advanceTimersByTimeAsync(ms);

/** A host with a room, and a joiner in its lobby. */
async function linkedPair(joinerCard: PlayerCard = MOM) {
  const net = memoryNet();
  const host = make(WYATT, net.links);
  host.act('host');
  const code = host.get().code!;
  const joiner = make(joinerCard, net.links);
  joiner.act('join');
  joiner.type(formatRoomCode(code).toLowerCase());
  joiner.act('submit');
  await wait();
  return { net, host, joiner, code };
}

/** A joiner on its way into a room. */
function joinRoom(card: PlayerCard, links: Links, code: RoomCode, unlocked?: readonly string[]) {
  const s = make(card, links, unlocked ? { unlocked } : {});
  s.act('join');
  s.type(formatRoomCode(code));
  s.act('submit');
  return s;
}

/** Wyatt hosting, and these players joined one after another. */
async function room(...who: string[]) {
  const net = memoryNet();
  const host = make(WYATT, net.links);
  host.act('host');
  const code = host.get().code!;
  const joiners: Session[] = [];
  for (const name of who) {
    joiners.push(joinRoom({ ...MOM, name }, net.links, code));
    await wait();
  }
  return { net, host, joiners, code };
}

/** Everyone in the room as this device has it, the host first. */
const names = (s: Session) => s.get().seats.map((x) => x.card.name);

/** Everything a raw end receives. */
function inbox(t: Transport): Msg[] {
  const got: Msg[] = [];
  t.onMessage((m) => got.push(m));
  return got;
}

const [A, B, C, D] = BALANCE.keys.openFromStart as [string, string, string, string];
/** A Locked hiker, and one nobody else is a version of. */
const LOCKED = readyHikerIds().find(
  (id) => lockOf(id, [], false) === 'locked' && !blockedBy([A, B, C], id),
)!;
const treeOf = (id: string) => TREES_BY_HIKER.get(id)!.trees[0]!.id;
/** This player's own spots, filled in order, with each hiker's first path. */
const mine = (s: Session, ...ids: string[]) => {
  const now = shownSelect(s.get())!;
  const party = [...now.party];
  spotsOf(now, s.get().mySeat).forEach((spot, i) => (party[spot] = ids[i] ?? null));
  const starts = Object.fromEntries(
    ids.filter((id) => TREES_BY_HIKER.has(id)).map((id) => [id, treeOf(id)]),
  );
  s.select({ op: 'mine', party, starts });
};

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  for (const s of sessions.splice(0)) s.stop();
  vi.useRealTimers();
});

describe('hosting and joining', () => {
  it('both reach the lobby with the right cards', async () => {
    const { host, joiner, code } = await linkedPair();
    expect(host.get()).toMatchObject({
      screen: 'lobby',
      role: 'host',
      code,
      me: WYATT,
      other: MOM,
    });
    expect(joiner.get()).toMatchObject({
      screen: 'lobby',
      role: 'joiner',
      code,
      me: MOM,
      other: WYATT,
    });
    expect(host.get().kind).toBe('local');
    expect(joiner.get().kind).toBe('local');
  });

  it("the joiner's color moves to the next free one when it's the host's", async () => {
    const { host, joiner } = await linkedPair({ ...MOM, colorId: 'orange' });
    expect(joiner.get().me.colorId).toBe('blue');
    expect(host.get().other?.colorId).toBe('blue');
    expect(host.get().me.colorId).toBe('orange');
  });

  it('JOIN does nothing until the box reads as a code', () => {
    const net = memoryNet();
    const joiner = make(MOM, net.links);
    joiner.act('join');
    joiner.type('MAPLE 4');
    joiner.act('submit');
    expect(joiner.get().screen).toBe('joining');
    joiner.type('MAPLE-42');
    joiner.act('submit');
    expect(joiner.get()).toMatchObject({ screen: 'connecting', code: { word: 'MAPLE', n: 42 } });
  });

  it('pings give a round trip on both sides', async () => {
    const { host, joiner } = await linkedPair();
    await wait(3000);
    expect(host.get().pings.length).toBeGreaterThan(0);
    expect(joiner.get().pings.length).toBeGreaterThan(0);
    expect(host.numbers().pingAvg).not.toBeNull();
    expect(host.numbers().lastAgoMs).toBeLessThan(T.lostAfterSec * 1000);
  });
});

describe('the test', () => {
  it('start opens it on both; pos arrives; back returns both to the lobby', async () => {
    const { host, joiner } = await linkedPair();
    host.act('start');
    expect(host.get().screen).toBe('test');
    await wait();
    expect(joiner.get().screen).toBe('test');

    const seen: { x: number; y: number }[] = [];
    joiner.onPos((p) => seen.push({ x: p.x, y: p.y }));
    host.sendPos(150, 100, true);
    host.sendPos(152, 101, true);
    await wait();
    expect(seen).toEqual([
      { x: 150, y: 100 },
      { x: 152, y: 101 },
    ]);
    const back: number[] = [];
    host.onPos((p) => back.push(p.seq));
    joiner.sendPos(1, 2, false);
    await wait();
    expect(back).toEqual([1]);

    // The host's LEAVE (or Esc) ends it for both.
    host.act('leave');
    expect(host.get().screen).toBe('lobby');
    await wait();
    expect(joiner.get().screen).toBe('lobby');
  });

  it('pos is only sent in the test, and only the joiner can be told to start', async () => {
    const { host, joiner } = await linkedPair();
    const seen: unknown[] = [];
    joiner.onPos((p) => seen.push(p));
    host.sendPos(1, 1, true);
    joiner.act('start');
    await wait();
    expect(seen).toEqual([]);
    expect(host.get().screen).toBe('lobby');
    expect(joiner.get().screen).toBe('lobby');
  });

  it("the joiner's LEAVE leaves the room: the host's lobby shows the spot empty", async () => {
    const { host, joiner } = await linkedPair();
    host.act('start');
    await wait();
    joiner.act('leave');
    expect(joiner.get().screen).toBe('pick');
    await wait();
    expect(host.get()).toMatchObject({ screen: 'lobby', other: null, conn: null });
  });
});

describe('a full room, and another version', () => {
  it('four players fit, and a fifth gets full', async () => {
    const { net, host, joiners, code } = await room('Mom', 'Ellie', 'Finn');
    const fifth = joinRoom({ ...MOM, name: 'Loki' }, net.links, code);
    await wait();
    expect(fifth.get()).toMatchObject({ screen: 'joining', joinError: 'full', conn: null });
    expect(names(host)).toEqual(['Wyatt', 'Mom', 'Ellie', 'Finn']);
    for (const j of joiners) expect(j.get().screen).toBe('lobby');
  });

  it('another version gets the version message, and stays out', async () => {
    const net = memoryNet();
    const host = make(WYATT, net.links);
    host.act('host');
    const end = net.raw(host.get().code!);
    const got = inbox(end);
    end.send({
      t: 'hello',
      v: PROTOCOL_VERSION + 1,
      card: null,
      colors: [],
      unlocked: [],
      pass: '',
    });
    await wait();
    expect(got).toEqual([{ t: 'version', v: PROTOCOL_VERSION }]);
    expect(host.get()).toMatchObject({ screen: 'hosting', other: null });
  });

  it('the joiner shows the version error with the code kept', () => {
    let s = initialSession(MOM, SPOTS);
    s = reduce(s, { type: 'join' }).state;
    s = reduce(s, { type: 'type', text: 'maple 42' }).state;
    s = reduce(s, { type: 'submit', now: 0 }).state;
    s = reduce(s, { type: 'connected', conn: 1 }).state;
    const step = reduce(s, { type: 'msg', conn: 1, msg: { t: 'version', v: 9 }, now: 10 });
    expect(step.state).toMatchObject({
      screen: 'joining',
      joinError: 'version',
      typed: 'maple 42',
    });
    expect(step.effects).toEqual([{ do: 'close', conn: 1 }]);
    // Typing again clears it.
    expect(reduce(step.state, { type: 'type', text: 'maple 4' }).state.joinError).toBeNull();
  });
});

describe('the Trailhead (section 2.3)', () => {
  it('the host waits there alone, and START HIKE needs someone else', () => {
    const host = make(WYATT, memoryNet().links);
    host.act('host');
    host.act('toTrailhead');
    expect(host.get()).toMatchObject({ screen: 'lobby', other: null });
    expect(host.get().board!.boxes).toEqual([0, 0, null, null]);
    host.act('startHike');
    expect(host.get().screen).toBe('lobby');
  });

  it('a joiner sees the host’s board as it stands, and each change with what it was', async () => {
    const { host, joiners } = await room('Mom');
    const mom = joiners[0]!;
    expect(mom.get().board).toEqual(host.get().board);
    host.board({ set: 'level', level: 'hard' });
    await wait();
    expect(mom.get().board!.level).toBe('hard');
    expect(mom.get().boardNews).toEqual({ n: 1, news: { kind: 'level', level: 'hard' } });
    // Only the host changes them.
    mom.board({ set: 'level', level: 'easy' });
    await wait();
    expect(host.get().board!.level).toBe('hard');
    expect(mom.get().board!.level).toBe('hard');
  });

  it('the boxes follow who comes and goes', async () => {
    const { host, joiners } = await room('Mom', 'Ellie');
    expect(host.get().board!.boxes).toEqual([0, 0, 1, 2]);
    joiners[0]!.act('leave');
    await wait();
    expect(host.get().board!.boxes).toEqual([0, 0, 1, 1]);
    expect(joiners[1]!.get().board!.boxes).toEqual([0, 0, 1, 1]);
    expect(joiners[1]!.get().mySeat).toBe(1);
  });

  it('a color from the tent shows everywhere; one that’s taken is refused, by whom', async () => {
    const { host, joiners } = await room('Mom', 'Ellie');
    const [mom, ellie] = joiners as [Session, Session];
    mom.color('teal');
    host.color('purple');
    await wait();
    for (const s of [host, mom, ellie]) {
      expect(
        s
          .get()
          .seats.map((x) => x.card.colorId)
          .slice(0, 2),
      ).toEqual(['purple', 'teal']);
    }
    expect(mom.get().me.colorId).toBe('teal');
    ellie.color('teal');
    expect(ellie.get().clash).toEqual({ n: 1, seat: 1 });
    // Two at once: the first to reach the host has it.
    mom.color('green');
    ellie.color('green');
    await wait();
    expect(host.get().seats[1]!.card.colorId).toBe('green');
    expect(host.get().seats[2]!.card.colorId).not.toBe('green');
    expect(ellie.get().clash).toEqual({ n: 2, seat: 1 });
  });

  it('a hiker from the Trading Post can be picked after', async () => {
    const { host, joiners } = await room('Mom');
    joiners[0]!.pass([LOCKED], ['blue', 'teal']);
    await wait();
    host.act('startHike');
    await wait();
    mine(joiners[0]!, LOCKED);
    await wait();
    expect(host.get().select!.party[2]).toBe(LOCKED);
  });

  it('the camp’s messages go to the camp, with whose they are, and only from the room', async () => {
    const { net, host, joiners, code } = await room('Mom');
    const got: [string, number][] = [];
    host.onCamp((m, seat) => got.push([m.t, seat]));
    joiners[0]!.send(0, { t: 'kick', vx: 1, vy: 0 });
    net.raw(code).send({ t: 'kick', vx: 9, vy: 0 });
    await wait();
    expect(got).toEqual([['kick', 1]]);
  });
});

describe('lost, and leaving', () => {
  it('5 s of silence is lost, over whatever was showing', async () => {
    const net = memoryNet();
    const host = make(WYATT, net.links);
    host.act('host');
    const end = net.raw(host.get().code!);
    end.send(helloOf(MOM, SPOTS));
    await wait();
    expect(host.get().screen).toBe('lobby');
    // The other end never answers again.
    await wait(T.lostAfterSec * 1000 - 1500);
    expect(host.get().screen).toBe('lobby');
    await wait(2000);
    // At the Trailhead the host waits there again (87, section 2.3).
    expect(host.get()).toMatchObject({ screen: 'lobby', conn: null, other: null });
    expect(names(host)).toEqual(['Wyatt']);

    // In the test it's over what was showing.
    const next = net.raw(host.get().code!);
    next.send(helloOf(MOM, SPOTS));
    await wait();
    host.act('start');
    await wait(T.lostAfterSec * 1000 + 600);
    expect(host.get()).toMatchObject({ screen: 'lost', lostOver: 'test', conn: null, other: MOM });

    // TRY AGAIN: the host waits again with the same code.
    const code = host.get().code;
    host.act('retry');
    expect(host.get()).toMatchObject({ screen: 'hosting', code, other: null });
  });

  it('the joiner loses a silent host in the test, and TRY AGAIN joins the same code', async () => {
    const net = memoryNet();
    const code: RoomCode = { word: 'MAPLE', n: 42 };
    // A host the test drives by hand.
    const ends: Transport[] = [];
    net.links.host(code, { join: (t) => ends.push(t), taken: () => {} });
    const joiner = make(MOM, net.links);
    joiner.act('join');
    joiner.type('MAPLE 42');
    joiner.act('submit');
    await wait();
    const hello = inbox(ends[0]!);
    await wait(0);
    ends[0]!.send({ t: 'welcome', you: 1, cards: [WYATT, MOM] });
    ends[0]!.send({ t: 'start' });
    await wait();
    expect(joiner.get()).toMatchObject({ screen: 'test', other: WYATT });
    // Then nothing: the host's computer went to sleep.
    await wait(T.lostAfterSec * 1000 + 1000);
    expect(joiner.get()).toMatchObject({ screen: 'lost', lostOver: 'test', other: WYATT });
    // Its pings went out unanswered.
    expect(hello.some((m) => m.t === 'ping')).toBe(true);

    joiner.act('retry');
    expect(joiner.get()).toMatchObject({ screen: 'connecting', code });
    await wait();
    expect(ends).toHaveLength(2);
  });

  it('a link that closes is lost too', async () => {
    const net = memoryNet();
    const host = make(WYATT, net.links);
    host.act('host');
    const end = net.raw(host.get().code!);
    end.send(helloOf(MOM, SPOTS));
    await wait();
    host.act('start');
    const kind = host.get().kind;
    end.close();
    await wait();
    expect(host.get()).toMatchObject({ screen: 'lost', lostOver: 'test' });
    // The frozen test under Lost keeps showing the link's last kind.
    expect(kind).not.toBeNull();
    expect(host.get().kind).toBe(kind);
  });

  it("the host's bye is The host left, and OK goes back to HOST or JOIN", async () => {
    const { host, joiner } = await linkedPair();
    host.act('leave');
    expect(host.get().screen).toBe('pick');
    await wait();
    expect(joiner.get()).toMatchObject({ screen: 'hostLeft', other: WYATT });
    joiner.act('leave');
    expect(joiner.get()).toMatchObject({ screen: 'pick', me: MOM, other: null });
  });

  it('the joiner leaving the lobby empties their spot, and a new joiner can take it', async () => {
    const { net, host, joiner, code } = await linkedPair();
    joiner.act('leave');
    await wait();
    expect(host.get()).toMatchObject({ screen: 'lobby', other: null });
    const next = make({ ...MOM, name: 'Ellie' }, net.links);
    next.act('join');
    next.type(formatRoomCode(code));
    next.act('submit');
    await wait();
    expect(host.get().other?.name).toBe('Ellie');
    expect(next.get().screen).toBe('lobby');
  });

  it('CANCEL while hosting closes the room', async () => {
    const net = memoryNet();
    const host = make(WYATT, net.links);
    host.act('host');
    const code = host.get().code!;
    host.act('leave');
    expect(host.get().screen).toBe('pick');
    const joiner = make(MOM, net.links);
    joiner.act('join');
    joiner.type(formatRoomCode(code));
    joiner.act('submit');
    await wait();
    expect(joiner.get().joinError).toBe('noRoom');
  });
});

describe('the room server (65-play-together-fix.md, section 3)', () => {
  it('the host hears it’s starting, ready or lost, and keeps its code', () => {
    const news: Required<LinkNews>[] = [];
    const links: Links = {
      host: (_code, on) => {
        news.push(on as unknown as Required<LinkNews>);
        return { close() {}, alive: () => true };
      },
      join: () => ({ result: new Promise(() => {}), cancel() {} }),
    };
    const host = make(WYATT, links);
    expect(host.get().room).toBeNull();
    host.act('host');
    const { code } = host.get();
    expect(host.get().room).toBe('starting');
    news[0]!.room('ready', null);
    expect(host.get().room).toBe('ready');
    news[0]!.room('retrying', 'socket-closed');
    expect(host.get()).toMatchObject({ room: 'retrying', roomError: 'socket-closed', code });
    news[0]!.room('ready', null);
    expect(host.get()).toMatchObject({ screen: 'hosting', room: 'ready', roomError: null, code });
    // Left: what that room says next is nothing to do with this screen.
    host.act('leave');
    news[0]!.room('retrying', null);
    news[0]!.details({ ice: 'closed' });
    expect(host.get()).toMatchObject({ screen: 'pick', room: null, details: { ice: null } });
  });
});

describe('joining fails', () => {
  it('with no room by that code', async () => {
    const net = memoryNet();
    const joiner = make(MOM, net.links);
    joiner.act('join');
    joiner.type('MAPLE 24');
    joiner.act('submit');
    expect(joiner.get().screen).toBe('connecting');
    await wait();
    expect(joiner.get()).toMatchObject({
      screen: 'joining',
      joinError: 'noRoom',
      typed: 'MAPLE 24',
    });
  });

  it('gives up after 20 s', async () => {
    expect(T.joinGiveUpSec).toBe(20);
    const net = memoryNet({ hang: true });
    const joiner = make(MOM, net.links);
    joiner.act('join');
    joiner.type('MAPLE 24');
    joiner.act('submit');
    await wait(T.joinGiveUpSec * 1000 - 1500);
    expect(joiner.get().screen).toBe('connecting');
    await wait(2000);
    expect(joiner.get()).toMatchObject({ screen: 'joining', joinError: 'unreachable' });
  });

  /** A joiner whose link says what the test tells it to. */
  function told() {
    const news: Required<LinkNews>[] = [];
    let fail: (why: JoinFailReason) => void = () => {};
    const links: Links = {
      host: () => ({ close() {}, alive: () => true }),
      join: (_code, on) => {
        news.push(on as Required<LinkNews>);
        return {
          result: new Promise<Transport>((_, reject) => {
            fail = (why) => reject(new JoinFailure(why));
          }),
          cancel() {},
        };
      },
    };
    const joiner = make(MOM, links);
    joiner.act('join');
    joiner.type('MAPLE 24');
    joiner.act('submit');
    return { joiner, news, fail: (why: JoinFailReason) => fail(why) };
  }

  it('tells its steps: finding, found, still connecting', async () => {
    const { joiner, news } = told();
    expect(joiner.get()).toMatchObject({ screen: 'connecting', joinStep: 'finding' });
    await wait(4000);
    expect(joiner.get().joinStep).toBe('finding');
    news[0]!.found();
    expect(joiner.get().joinStep).toBe('found');
    await wait(T.stillConnectingSec * 1000 - 1000);
    expect(joiner.get().joinStep).toBe('found');
    await wait(2000);
    expect(joiner.get().joinStep).toBe('still');
  });

  it('giving up after the room was found is no way between the two', async () => {
    const { joiner, news } = told();
    news[0]!.found();
    await wait(T.joinGiveUpSec * 1000 + 1500);
    expect(joiner.get()).toMatchObject({ screen: 'joining', joinError: 'noPath' });
  });

  it('serverDown and noPath reach the screen; trying again starts over', async () => {
    const { joiner, news, fail } = told();
    news[0]!.room('retrying', 'network');
    news[0]!.details({ relay: 'set', ice: 'failed' });
    fail('serverDown');
    await wait(0);
    expect(joiner.get()).toMatchObject({
      screen: 'joining',
      joinError: 'serverDown',
      typed: 'MAPLE 24',
      room: 'retrying',
      roomError: 'network',
      details: { relay: 'set', ice: 'failed' },
    });
    joiner.act('submit');
    expect(joiner.get()).toMatchObject({
      screen: 'connecting',
      joinError: null,
      joinStep: 'finding',
      room: null,
      details: { relay: null, ice: null, ways: null },
    });
    // The first try's news is old now.
    news[0]!.found();
    news[0]!.details({ ice: 'closed' });
    expect(joiner.get()).toMatchObject({ joinStep: 'finding', details: { ice: null } });
    news[1]!.found();
    fail('noPath');
    await wait(0);
    expect(joiner.get()).toMatchObject({ screen: 'joining', joinError: 'noPath' });
  });

  it('CANCEL while joining goes back to HOST or JOIN', async () => {
    const net = memoryNet({ hang: true });
    const joiner = make(MOM, net.links);
    joiner.act('join');
    joiner.type('MAPLE 24');
    joiner.act('submit');
    joiner.act('leave');
    expect(joiner.get().screen).toBe('pick');
    await wait(T.joinGiveUpSec * 1000 + 1000);
    expect(joiner.get().screen).toBe('pick');
  });
});

describe('the pretend player', () => {
  it('joins as Pretend with Finn and the next free color, straight to the lobby', async () => {
    const host = make(WYATT, memoryNet().links, {
      pretend: () => startPretend({ colors: ['blue', 'yellow', 'purple', 'orange'] }).transport,
    });
    host.act('pretend');
    await wait(200);
    expect(host.get()).toMatchObject({
      screen: 'lobby',
      pretend: true,
      other: { name: PRETEND_NAME, portrait: PRETEND_PORTRAIT, colorId: 'blue' },
    });
  });

  it('takes the next color when the first is the host’s', async () => {
    const host = make({ ...WYATT, colorId: 'blue' }, memoryNet().links, {
      pretend: () => startPretend({ colors: ['blue', 'yellow', 'purple', 'orange'] }).transport,
    });
    host.act('pretend');
    await wait(200);
    expect(host.get().other?.colorId).toBe('orange');
  });

  it('walks loops inside the box in the test, late and with a few dropped', async () => {
    const host = make(WYATT, memoryNet().links, {
      pretend: () => startPretend({ colors: ['blue'], random: seeded(11) }).transport,
    });
    host.act('pretend');
    await wait(200);
    const seen: { seq: number; x: number; y: number }[] = [];
    host.onPos((p) => seen.push(p));
    host.act('start');
    await wait(4000);
    const box = testBox();
    const sent = Math.max(...seen.map((p) => p.seq));
    // About 30 a second for 4 s, less the 5% dropped.
    expect(sent).toBeGreaterThan(100);
    expect(seen.length).toBeLessThan(sent);
    expect(seen.length).toBeGreaterThan(sent * 0.85);
    for (const p of seen) {
      expect(Math.abs(p.x - box.cx)).toBeLessThanOrEqual(box.w / 2);
      expect(Math.abs(p.y - box.cy)).toBeLessThanOrEqual(box.h / 2);
    }
    // It moves.
    expect(new Set(seen.map((p) => Math.round(p.x))).size).toBeGreaterThan(5);
    // And answers pings: the link stays up.
    expect(host.get().screen).toBe('test');
  });

  it('can go quiet, and then it is lost', async () => {
    const host = make(WYATT, memoryNet().links, {
      pretend: () => startPretend({ colors: ['blue'], quietAfterSec: 1 }).transport,
    });
    host.act('pretend');
    await wait(200);
    host.act('start');
    await wait(1000 + T.lostAfterSec * 1000 + 1500);
    expect(host.get()).toMatchObject({ screen: 'lost', lostOver: 'test' });
    // TRY AGAIN brings a new pretend player.
    host.act('retry');
    await wait(300);
    expect(host.get().screen).toBe('lobby');
  });
});

describe('sending pos', () => {
  it('is due 30 times a second moving and 4 standing still', () => {
    expect(posDue(0, 1000 / 30 - 1, true)).toBe(false);
    expect(posDue(0, 1000 / 30, true)).toBe(true);
    expect(posDue(0, 200, false)).toBe(false);
    expect(posDue(0, 250, false)).toBe(true);
  });
});

describe('up to four players (87-online-co-op.md, section 2)', () => {
  it('everyone has the same list: the cards, a color each and their own spot', async () => {
    const { host, joiners } = await room('Mom', 'Ellie', 'Finn');
    const all = [host, ...joiners];
    for (const s of all) expect(names(s)).toEqual(['Wyatt', 'Mom', 'Ellie', 'Finn']);
    expect(all.map((s) => s.get().mySeat)).toEqual([0, 1, 2, 3]);
    const colors = host.get().seats.map((x) => x.card.colorId);
    // Mom's blue is taken when Ellie and Finn bring it too: the next free ones.
    expect(colors).toEqual(['orange', 'blue', 'yellow', 'purple']);
    for (const s of joiners) expect(s.get().seats.map((x) => x.card.colorId)).toEqual(colors);
  });

  it('someone leaving the lobby moves the rest up', async () => {
    const { host, joiners } = await room('Mom', 'Ellie', 'Finn');
    joiners[0]!.act('leave');
    await wait();
    expect(names(host)).toEqual(['Wyatt', 'Ellie', 'Finn']);
    expect(names(joiners[2]!)).toEqual(['Wyatt', 'Ellie', 'Finn']);
    expect(joiners[1]!.get().mySeat).toBe(1);
    expect(joiners[2]!.get().mySeat).toBe(2);
  });

  it('START HIKE needs a second player', async () => {
    const { host } = await room();
    expect(canStartHike(host.get())).toBe(false);
    host.act('startHike');
    expect(host.get().screen).not.toBe('select');
  });
});

describe('Hiker Select, on every device (section 3)', () => {
  const setup = async (...who: string[]) => {
    const r = await room(...who);
    r.host.act('startHike');
    await wait();
    return r;
  };

  it('START HIKE opens it everywhere, the spots shared out', async () => {
    for (const [who, owners] of [
      [['Mom'], [0, 0, 1, 1]],
      [
        ['Mom', 'Ellie'],
        [0, 0, 1, 2],
      ],
      [
        ['Mom', 'Ellie', 'Finn'],
        [0, 1, 2, 3],
      ],
    ] as const) {
      const { host, joiners } = await setup(...who);
      for (const s of [host, ...joiners]) {
        expect(s.get().screen).toBe('select');
        expect(s.get().select!.owners).toEqual(owners);
      }
    }
  });

  it('the spots are the settings board’s boxes, and everyone needs one', async () => {
    const { host, joiners } = await room('Mom');
    // Hiker 2 to Mom, Hiker 4 empty.
    host.board({ set: 'box', box: 1 });
    host.board({ set: 'box', box: 3 });
    host.act('startHike');
    await wait();
    expect(joiners[0]!.get().select!.owners).toEqual([0, 1, 1, null]);
    host.act('toLobby');
    await wait();
    // Hiker 1 goes to Mom too: Wyatt has none, so it can't start.
    host.board({ set: 'box', box: 0 });
    host.act('startHike');
    expect(host.get().screen).toBe('lobby');
    expect(noHiker(host.get())).toEqual([0]);
  });

  it('a pick shows on every device, and the first to take a hiker keeps them', async () => {
    const { host, joiners } = await setup('Mom', 'Ellie');
    const [mom, ellie] = joiners as [Session, Session];
    mine(mom, A);
    await wait();
    mine(ellie, A);
    await wait();
    for (const s of [host, mom, ellie]) {
      expect(shownSelect(s.get())!.party).toEqual([null, null, A, null]);
    }
    mine(ellie, B);
    await wait();
    expect(host.get().select!.party).toEqual([null, null, A, B]);
  });

  it('refuses a hiker not on that player’s unlocked list, until they unlock them', async () => {
    const { host, joiners } = await setup('Mom');
    const mom = joiners[0]!;
    mine(mom, LOCKED);
    await wait();
    expect(host.get().select!.party[2]).toBeNull();
    expect(shownSelect(mom.get())!.party[2]).toBeNull();
    mom.select({ op: 'unlocked', ids: [LOCKED] });
    mine(mom, LOCKED);
    await wait();
    expect(host.get().select!.party[2]).toBe(LOCKED);
  });

  it('a joiner who brought them in their hello can pick them', async () => {
    const net = memoryNet();
    const host = make(WYATT, net.links);
    host.act('host');
    const mom = joinRoom(MOM, net.links, host.get().code!, [LOCKED]);
    await wait();
    host.act('startHike');
    await wait();
    mine(mom, LOCKED);
    await wait();
    expect(host.get().select!.party[2]).toBe(LOCKED);
  });

  it('READY from everyone, then the hike; changing hikers takes READY back', async () => {
    const { host, joiners } = await setup('Mom');
    const mom = joiners[0]!;
    mine(host, A);
    mom.select({ op: 'ready', on: true });
    await wait();
    // Nobody picked: not ready.
    expect(host.get().select!.ready[1]).toBe(false);
    mine(mom, B);
    mom.select({ op: 'ready', on: true });
    await wait();
    expect(allReady(host.get().select!)).toBe(true);
    mine(mom, C);
    await wait();
    expect(allReady(host.get().select!)).toBe(false);
    host.select({ op: 'stage', stage: 'going' });
    expect(host.get().select!.stage).toBe('hikers');
    mom.select({ op: 'ready', on: true });
    await wait();
    // Only the host goes on.
    mom.select({ op: 'stage', stage: 'going' });
    await wait();
    expect(host.get().select!.stage).toBe('hikers');
    host.select({ op: 'stage', stage: 'going' });
    await wait();
    expect(mom.get().select!.stage).toBe('going');
  });

  describe('back from packing', () => {
    /** Everyone ready, and the host has pressed START HIKE: they're packing. */
    const packing = async (...who: string[]) => {
      const r = await setup(...who);
      const all = [r.host, ...r.joiners];
      const ids = [A, B, C, D];
      const { owners } = r.host.get().select!;
      all.forEach((s, me) => mine(s, ...ids.filter((_, i) => owners[i] === me)));
      await wait();
      all.forEach((s) => s.select({ op: 'ready', on: true }));
      await wait();
      r.host.select({ op: 'stage', stage: 'going' });
      await wait();
      for (const s of all) expect(s.get().select!.stage).toBe('going');
      return r;
    };

    it('is Hiker Select for everyone, with the same hikers', async () => {
      const { host, joiners } = await packing('Mom');
      host.select({ op: 'stage', stage: 'hikers' });
      await wait();
      for (const s of [host, joiners[0]!]) {
        expect(s.get()).toMatchObject({ screen: 'select', select: { stage: 'hikers' } });
        expect(s.get().select!.party).toEqual([A, B, C, D]);
      }
    });

    it('a lost player keeps their spot while packing, and comes back to it with their pass', async () => {
      const { net, host, joiners, code } = await packing('Mom', 'Ellie');
      joiners[0]!.stop();
      await wait();
      expect(host.get().screen).toBe('select');
      expect(host.get().seats.map((x) => !!x.away)).toEqual([false, true, false]);
      // Someone else can't have it, and hears why.
      const other = joinRoom({ ...MOM, name: 'Finn' }, net.links, code);
      await wait();
      expect(other.get()).toMatchObject({ screen: 'joining', joinError: 'started' });
      expect(names(host)).toEqual(['Wyatt', 'Mom', 'Ellie']);
      const again = joinRoom(MOM, net.links, code);
      await wait();
      expect(again.get()).toMatchObject({ screen: 'select', mySeat: 1 });
      expect(again.get().select!.stage).toBe('going');
      expect(host.get().seats.some((x) => x.away)).toBe(false);
    });

    it('with someone lost, it’s the Trailhead for everyone who’s here, and the boxes follow', async () => {
      const { host, joiners } = await packing('Mom', 'Ellie');
      const ellie = joiners[1]!;
      joiners[0]!.stop();
      await wait();
      host.select({ op: 'stage', stage: 'hikers' });
      await wait();
      for (const s of [host, ellie]) {
        expect(s.get()).toMatchObject({ screen: 'lobby', select: null });
        expect(names(s)).toEqual(['Wyatt', 'Ellie']);
        expect(s.get().board!.boxes.every((x) => x === null || x < 2)).toBe(true);
      }
      expect(ellie.get().mySeat).toBe(1);
      expect(host.get().board!.boxes).toContain(1);
      // And the two of them can start again.
      host.act('startHike');
      await wait();
      expect(ellie.get().screen).toBe('select');
    });

    it('with everyone else lost, the host waits at the Trailhead alone', async () => {
      const { host, joiners } = await packing('Mom');
      joiners[0]!.stop();
      await wait();
      host.select({ op: 'stage', stage: 'hikers' });
      await wait();
      expect(host.get()).toMatchObject({ screen: 'lobby', select: null });
      expect(names(host)).toEqual(['Wyatt']);
    });
  });

  it('the pretend player picks its hikers and gets ready', async () => {
    const host = make(WYATT, memoryNet().links, {
      pretend: () => startPretend({ colors: ['blue'], random: seeded(5) }).transport,
    });
    host.act('pretend');
    await wait(300);
    host.act('startHike');
    await wait(300);
    // It took the first two it could: they're its own.
    mine(host, C, D);
    await wait(2000);
    const s = host.get().select!;
    expect(s.party.every(Boolean)).toBe(true);
    expect(allReady(s)).toBe(true);
  });
});
