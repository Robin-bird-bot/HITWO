/**
 * A hike on several devices at once (87-online-co-op.md, sections 5 and 8),
 * over links in memory: each device has its own session and game store.
 * Taps go round, the host refuses another player's hiker, a copy that drifts
 * is put right, and players (and the host) drop out and come back.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BALANCE } from '../config/balance';
import { fingerprint, roundKey } from '../engine/online';
import type { PlayerIndex } from '../engine/coop';
import { done, finishScavenge, game, plan, play } from '../engine/online/testing';
import { DEFAULT_PARTY } from '../content/roster';
import { createGame, type Action, type GameState } from '../engine';
import { run } from '../minigames/dodge/clock';
import { newDodge } from '../minigames/dodge/logic';
import {
  parseDodgePlace,
  placeOf,
  playTogether,
  type DodgePlace,
} from '../minigames/dodge/together';
import { passFailResult } from '../minigames/lineup';
import { createGameStore, type GameStore } from '../store/gameStore';
import { hikeRoom, type HikeRoom } from './hikeRoom';
import { stateParts } from './hikeSync';
import type { Msg, PlayerCard } from './protocol';
import { formatRoomCode, type RoomCode } from './roomCode';
import { createSession, type Links, type Session } from './session';
import { JoinFailure, memoryPair, type Transport } from './transport';

const O = BALANCE.online;
const NAMES = ['Ana', 'Bo', 'Cy', 'Di'];
const COLORS = ['orange', 'blue', 'yellow', 'purple'];

const card = (i: number): PlayerCard => ({
  name: NAMES[i]!,
  portrait: 'finn',
  colorId: COLORS[i]!,
});

beforeEach(() => void vi.useFakeTimers());
const open: { stop(): void }[] = [];
afterEach(() => {
  for (const x of open.splice(0)) x.stop();
  vi.useRealTimers();
});
const wait = (ms = 200) => vi.advanceTimersByTimeAsync(ms);

/** Rooms in memory, with every link kept so a test can cut one. */
function net() {
  const rooms = new Map<string, (t: Transport) => void>();
  const cuts: (() => void)[] = [];
  const links: Links = {
    host(code, on) {
      const key = formatRoomCode(code);
      rooms.set(key, on.join);
      return {
        close: () => void (rooms.get(key) === on.join && rooms.delete(key)),
        alive: () => rooms.get(key) === on.join,
      };
    },
    join: (code) => ({
      result: new Promise((resolve, reject) => {
        setTimeout(() => {
          const host = rooms.get(formatRoomCode(code));
          if (!host) return reject(new JoinFailure('noRoom'));
          const [a, b] = memoryPair();
          const [ha, jb] = [cuttable(a), cuttable(b)];
          cuts.push(() => (ha.cut(), jb.cut()));
          host(ha.t);
          resolve(jb.t);
        }, 10);
      }),
      cancel() {},
    }),
  };
  return { links, cuts };
}

/** A link that can go dead without a word, as a phone's does out of reach. */
function cuttable(t: Transport) {
  let dead = false;
  return {
    cut: () => void (dead = true),
    t: {
      get kind() {
        return t.kind;
      },
      send: (m: Msg) => void (!dead && t.send(m)),
      onMessage: (fn: (m: Msg) => void) => t.onMessage((m) => !dead && fn(m)),
      onClose: (fn: () => void) => t.onClose(() => !dead && fn()),
      close: () => t.close(),
    } satisfies Transport,
  };
}

interface Device {
  session: Session;
  store: GameStore;
  room: HikeRoom;
  refused: string[];
  resynced: number[];
  nudges: number;
}

/** A device in the app: its session, its game store and the room between them. */
function device(i: number, links: Links, pass = `pass-${NAMES[i]!.toLowerCase()}`): Device {
  const session = createSession({
    card: card(i),
    colors: COLORS,
    links,
    pass,
    random: () => 0.3,
  });
  const store = createGameStore({ storage: undefined });
  const d: Device = { session, store, refused: [], resynced: [], nudges: 0 } as unknown as Device;
  d.room = hikeRoom({
    session,
    store,
    news: {
      refused: (why) => d.refused.push(why),
      resynced: (seat) => d.resynced.push(seat),
      nudged: () => (d.nudges += 1),
    },
  });
  session.run();
  open.push({ stop: () => (d.room.stop(), session.stop()) });
  return d;
}

/** The hike's code once it's on, joined from this device. */
function join(d: Device, code: RoomCode) {
  d.session.act('join');
  d.session.type(formatRoomCode(code));
  d.session.act('submit');
}

/** Everyone in a room's lobby: the host first. */
async function lobby(players: number) {
  const n = net();
  const all = Array.from({ length: players }, (_, i) => device(i, n.links));
  const host = all[0]!;
  host.session.act('host');
  const code = host.session.get().code!;
  for (const d of all.slice(1)) {
    join(d, code);
    await wait(50);
  }
  return { ...n, all, host, code, one: all[1]! };
}

/** Everyone in a hike: the host first, then a joiner for each other player. */
async function hike(owners: readonly PlayerIndex[] = [0, 0, 1, 1], made?: GameState) {
  const { all, host, code, ...n } = await lobby(Math.max(...owners) + 1);
  host.session.act('startHike');
  host.session.select({ op: 'stage', stage: 'going' });
  await wait();
  const state = made ?? game(owners);
  state.coop!.room = formatRoomCode(code);
  // Somewhere there's something to scavenge.
  if (!made) for (const h of state.hikers) h.tileId = 'L';
  host.store.newGame(state);
  host.room.start();
  await wait();
  return { ...n, all, host, code };
}

const whole = (d: Device) => d.store.online.get()!;
const same = (...all: Device[]) => {
  const marks = all.map((d) => fingerprint(whole(d)));
  expect(new Set(marks).size).toBe(1);
};
const sit = (hikerId: string): Action => ({ type: 'sitByFire', hikerId });
const scavenge = (hikerId: string): Action => ({ type: 'scavenge', hikerId });

describe('87 section 5.2: how an action travels', () => {
  it('the hike starts on every device, each with its own player’s look at it', async () => {
    const { all } = await hike([0, 1, 2, 3]);
    expect(all.map((d) => d.session.get().screen)).toEqual(Array(4).fill('hike'));
    expect(all.map((d) => d.store.getState()!.coop!.as)).toEqual([0, 1, 2, 3]);
    same(...all);
  });

  it('a joiner’s tap goes to the host and comes back to everyone', async () => {
    const { all, one, host } = await hike([0, 1, 2]);
    let seen: string | undefined;
    const got = one.store.dispatch(scavenge('birch'), (_, after) => {
      seen = after.scavenge?.hikerId;
    });
    expect(got).toEqual({ ok: true, later: true });
    expect(one.store.getState()!.scavenge).toBeUndefined();
    await wait();
    // It's theirs alone, and it's the same hike everywhere.
    expect(seen).toBe('birch');
    expect(one.store.getState()!.scavenge!.hikerId).toBe('birch');
    expect(host.store.getState()!.scavenge).toBeUndefined();
    same(...all);
  });

  it('the host’s own tap is done at once', async () => {
    const { host, one } = await hike();
    let seen = false;
    expect(host.store.dispatch(scavenge('ash'), () => (seen = true))).toEqual({ ok: true });
    expect(seen).toBe(true);
    await wait();
    same(host, one);
  });

  it('another player’s hiker is refused, here and by the host', async () => {
    const { host, one } = await hike();
    const got = one.store.dispatch(scavenge('ash'));
    expect(got).toEqual({ ok: false, reason: 'That’s Ana’s hiker.' });
    // Even from a device that doesn't check.
    one.session.send(0, { t: 'act', id: 9, a: scavenge('ash') });
    one.session.send(0, { t: 'act', id: 10, a: { type: 'nonsense' } as unknown as Action });
    await wait();
    expect(whole(host).coop!.windows).toBeUndefined();
    same(host, one);
  });

  it('a tap the host has to refuse says why, on that device alone', async () => {
    const { host, one } = await hike();
    // Bo's tap is on its way as the host's END comes first... and the day moves on.
    host.store.dispatch({ type: 'done', player: 0 });
    one.store.dispatch({ type: 'done', player: 1 });
    one.store.dispatch({ type: 'undone', player: 1 });
    await wait();
    expect([host.refused, one.refused]).toEqual([[], []]);
    one.store.dispatch(scavenge('cedar'));
    one.store.dispatch(scavenge('dot'));
    await wait();
    expect(one.refused).toEqual(['Finish scavenging first.']);
    expect(host.refused).toEqual([]);
    same(host, one);
  });

  it('the same tap twice before the host answers counts once', async () => {
    const { host, one } = await hike();
    one.store.dispatch(scavenge('cedar'));
    one.store.dispatch(scavenge('cedar'));
    await wait();
    expect(one.refused).toEqual([]);
    same(host, one);
  });

  it('a DONE that comes too late is dropped, not taken for the next round', async () => {
    const { host, one } = await hike();
    const round = roundKey(whole(one));
    host.store.dispatch({ type: 'done', player: 0, round });
    one.store.dispatch({ type: 'done', player: 1, round });
    // The same press again, on its way before the new round is heard of.
    one.session.send(0, { t: 'act', id: 99, a: { type: 'done', player: 1, round } });
    await wait();
    expect(whole(host).phase).toBe('morning');
    expect(whole(host).coop).toMatchObject({ round: 1 });
    expect(whole(host).coop!.done).toEqual([]);
    same(host, one);
  });

  it('a copy that drifts is found by its fingerprint and put right', async () => {
    const { host, one } = await hike();
    // Bo's copy has something happen to it that the host's doesn't.
    one.store.online.apply(sit('cedar'), 1);
    expect(fingerprint(whole(one))).not.toBe(fingerprint(whole(host)));
    // Pressing DONE and taking it back, until a fingerprint goes out.
    for (let i = 0; i < O.fingerprintEvery; i++) {
      host.store.dispatch({ type: i % 2 ? 'undone' : 'done', player: 0 });
    }
    await wait();
    expect(host.resynced).toEqual([1]);
    same(host, one);
  });

  it('a copy that can’t follow asks for the hike', async () => {
    const { host, one } = await hike();
    one.store.online.apply(scavenge('cedar'), 1);
    host.store.dispatch(scavenge('ash'));
    one.session.send(0, { t: 'act', id: 50, a: scavenge('cedar') });
    await wait();
    same(host, one);
  });

  it('the whole hike goes in parts short enough to send', () => {
    const real = createGame({ seed: 5, hikers: DEFAULT_PARTY, difficulty: 'hard' });
    const parts = stateParts(real, 3);
    expect(parts.length).toBeGreaterThan(1);
    for (const p of parts) {
      expect(new TextEncoder().encode(JSON.stringify(p)).length).toBeLessThan(16_300);
    }
  });
});

describe('87 section 5.3: dropping out and coming back', () => {
  const away = (d: Device) => d.session.get().seats.map((x) => !!x.away);

  it('a player who drops comes back to the same hike, by themselves', async () => {
    const { all, one, host, cuts } = await hike([0, 1, 2]);
    cuts[0]!();
    await wait(BALANCE.together.lostAfterSec * 1000 + 1500);
    // Everyone knows; the hike goes on, and Bo's DONE waits.
    expect(away(host)).toEqual([false, true, false]);
    expect(away(all[2]!)).toEqual([false, true, false]);
    expect(away(one)[0]).toBe(true);
    expect(one.store.dispatch(scavenge('birch'))).toMatchObject({ ok: false });
    host.store.dispatch(scavenge('ash'));
    await wait((O.rejoinEverySec + 2) * 1000);
    expect(away(host)).toEqual([false, false, false]);
    expect(away(one)).toEqual([false, false, false]);
    expect(one.session.get().mySeat).toBe(1);
    same(...all);
  });

  it('a player who closed the page joins again with the code', async () => {
    const { host, one, code, links } = await hike();
    one.room.stop();
    one.session.stop();
    await wait();
    expect(away(host)).toEqual([false, true]);
    host.store.dispatch(scavenge('ash'));
    const again = device(1, links);
    join(again, code);
    await wait();
    expect(again.session.get().screen).toBe('hike');
    expect(again.store.getState()!.coop!.as).toBe(1);
    same(host, again);
  });

  it('nobody else gets their spot', async () => {
    const { host, one, code, links } = await hike();
    one.session.stop();
    await wait();
    const other = device(2, links);
    join(other, code);
    await wait();
    expect(other.session.get()).toMatchObject({ screen: 'joining', joinError: 'started' });
    expect(away(host)).toEqual([false, true]);
  });

  it('the host plays their hikers until they’re back', async () => {
    const { host, one, code, links } = await hike();
    one.session.stop();
    await wait();
    host.store.dispatch({ type: 'playFor', player: 1 });
    expect(whole(host).coop!.owner).toMatchObject({ cedar: 0, dot: 0 });
    const again = device(1, links);
    join(again, code);
    await wait();
    expect(whole(host).coop!.owner).toMatchObject({ cedar: 1, dot: 1 });
    expect(whole(again).coop!.out).toBeUndefined();
    same(host, again);
  });

  it('one who left for good doesn’t come back', async () => {
    const { host, one, code, links } = await hike();
    one.store.dispatch({ type: 'leaveHike', player: 1 });
    await wait();
    expect(whole(host).coop!.left).toEqual([1]);
    one.session.stop();
    await wait();
    const again = device(1, links);
    join(again, code);
    await wait();
    expect(again.session.get().joinError).toBe('started');
  });

  it('the host closes, opens the hike from its save, and the joiner is back by itself', async () => {
    const { host, one, links, code } = await hike();
    one.store.dispatch(scavenge('cedar'));
    await wait();
    const saved = JSON.parse(JSON.stringify(whole(host))) as GameState;
    host.room.stop();
    host.session.stop();
    await wait();
    // Bo's hike is still up, waiting.
    expect(one.session.get()).toMatchObject({ screen: 'hike', conn: null });
    expect(one.store.getState()!.scavenge!.hikerId).toBe('cedar');
    await wait(8000);
    const again = device(0, links);
    again.store.newGame(saved);
    again.session.reopen(
      code,
      saved.coop!.players.map((p, i) => ({ card: card(i), pass: p.passId })),
    );
    again.room.start();
    await wait((O.rejoinEverySec + 2) * 1000);
    expect(again.session.get().seats.map((x) => !!x.away)).toEqual([false, false]);
    expect(one.session.get().conn).not.toBeNull();
    same(again, one);
    // And it goes on.
    one.store.dispatch(
      { type: 'scavengeFlip', cards: [0] },
      (_, after) => void expect(after.scavenge!.cards[0]!.flipped).toBe(true),
    );
    await wait();
    same(again, one);
    expect(finishScavenge(whole(again), 1).coop!.windows).toBeUndefined();
  });
});

describe('87 section 5.4: a nudge', () => {
  it('reaches that player, and not again right away', async () => {
    const { host, all } = await hike([0, 1, 2]);
    expect(host.room.nudge(2, 1000)).toBe(true);
    expect(host.room.nudge(2, 5000)).toBe(false);
    expect(host.room.nudge(2, 1000 + O.nudgeEverySec * 1000)).toBe(true);
    await wait();
    expect(all.map((d) => d.nudges)).toEqual([0, 0, 2]);
  });
});

describe('88 section 1: a minigame, host-run', () => {
  /** Ash (Ana's) and Cedar (Bo's), with others in a bigger party, have landed on a challenge. */
  const landed = (cardId = 'bee-attack', owners: readonly PlayerIndex[] = [0, 0, 1, 1]) => {
    const s = game(owners, { seed: 3, challenges: true });
    s.section.tiles.L!.revealedCard = {
      cardId,
      tier: 1,
      scale: 1,
      shownTier: 1,
      hidden: true,
    };
    const ids = ['ash', 'birch', 'cedar', 'dot'];
    const firsts = [...new Set(owners)].map(
      (p) => [p, plan(ids[owners.indexOf(p)]!, 'L')] as const,
    );
    return play(
      s,
      ...firsts.map(([p, a]) => [p, a] as [PlayerIndex, Action]),
      ...firsts.map(([p]) => done(p)),
    );
  };
  const bees = () => landed();
  const won = (id: string) => passFailResult([id], () => true);
  /** Everyone's READY, and everyone's Line up is done. */
  const goes = async (...all: Device[]) => {
    for (const d of all) d.room.mg.send({ k: 'ready', on: true });
    await wait();
    for (const d of all) d.room.mg.send({ k: 'set' });
    await wait(50);
  };

  it('everyone has the same frame: READY, each player’s result, CONTINUE', async () => {
    const { host, one } = await hike([0, 0, 1, 1], bees());
    one.room.mg.send({ k: 'ready', on: true });
    await wait();
    expect(host.room.mg.get()?.ready).toEqual([1]);
    host.room.mg.send({ k: 'ready', on: true });
    await wait();
    expect(one.room.mg.get()?.turns?.map((t) => t.hikers)).toEqual([['ash'], ['cedar']]);
    // Out of turn is all right: a slow message is still that player's own result.
    host.room.mg.send({ k: 'result', turn: 0, result: won('ash') });
    one.room.mg.send({ k: 'result', turn: 1, result: won('cedar') });
    one.room.mg.send({ k: 'seen' });
    await wait();
    expect(host.room.mg.get()).toEqual(one.room.mg.get());
    expect(one.room.mg.get()?.results.every(Boolean)).toBe(true);
    expect(one.room.mg.get()?.seen).toEqual([1]);
  });

  it('a player who comes back gets it as it stands, and it goes with its challenge', async () => {
    const { host, one, code, links } = await hike([0, 0, 1, 1], bees());
    host.room.mg.send({ k: 'ready', on: true });
    await wait();
    one.session.stop();
    one.room.stop();
    await wait();
    const back = device(1, links);
    join(back, code);
    await wait(500);
    expect(back.room.mg.get()?.ready).toEqual([0]);
    host.store.dispatch({
      type: 'resolveMinigameChallenge',
      outcome: { passed: ['ash', 'cedar'] },
      spent: [],
    });
    await wait();
    expect(host.room.mg.get()).toBeNull();
  });

  it('starts at one moment everywhere, once everyone’s Line up is done', async () => {
    const { host, one } = await hike([0, 0, 1, 1], bees());
    host.room.mg.send({ k: 'ready', on: true });
    one.room.mg.send({ k: 'ready', on: true });
    await wait();
    host.room.mg.send({ k: 'set' });
    await wait();
    expect(host.room.mg.get()).toMatchObject({ mode: 'each', set: [0], goAt: null });
    one.room.mg.send({ k: 'set' });
    await wait(50);
    const [a, b] = [host.room.mg.get()!.goAt!, one.room.mg.get()!.goAt!];
    expect(a).toBeGreaterThan(Date.now());
    expect(Math.abs(a - b)).toBeLessThanOrEqual(50);
    // Later news of the game doesn't move it.
    host.room.mg.send({ k: 'result', turn: 0, result: won('ash') });
    await wait();
    expect(one.room.mg.get()!.results[0]).not.toBeNull();
    expect(one.room.mg.get()!.goAt).toBe(b);
  });

  it('what a player sends mid-game reaches everyone else, with whose it is', async () => {
    const { all, host, one } = await hike([0, 0, 1, 2], landed('bee-attack', [0, 0, 1, 2]));
    const two = all[2]!;
    await goes(...all);
    const heard: string[][] = all.map(() => []);
    all.forEach((d, i) =>
      d.room.mg.onLive((kind, data, seat) =>
        heard[i]!.push(`${seat} ${kind} ${JSON.stringify(data)}`),
      ),
    );
    one.room.mg.live('pos', { x: 1 });
    two.room.mg.live('marks', { dot: { mark: 'passed' } });
    host.room.mg.live('pos', { x: 0 });
    await wait();
    const [zero, first, second] = [
      '0 pos {"x":0}',
      '1 pos {"x":1}',
      '2 marks {"dot":{"mark":"passed"}}',
    ];
    expect(heard[0]!.sort()).toEqual([first, second]);
    expect(heard[1]!.sort()).toEqual([zero, second]);
    expect(heard[2]!.sort()).toEqual([zero, first]);
  });

  it('a player says they’re practicing before anyone’s READY (94, section 2.5)', async () => {
    const { all, host, one } = await hike([0, 0, 1, 2], landed('bee-attack', [0, 0, 1, 2]));
    const heard: string[][] = all.map(() => []);
    all.forEach((d, i) =>
      d.room.mg.onLive((kind, data, seat) =>
        heard[i]!.push(`${seat} ${kind} ${JSON.stringify(data)}`),
      ),
    );
    expect(host.room.mg.get()).toBeNull();
    one.room.mg.live('practice', { on: true });
    await wait();
    expect(heard).toEqual([['1 practice {"on":true}'], [], ['1 practice {"on":true}']]);
  });

  it('two devices play Dodge, and each sees the other’s hiker where they are', async () => {
    const { host, one } = await hike([0, 0, 1, 1], bees());
    await goes(host, one);
    let games = ['ash', 'cedar'].map((id, me) =>
      playTogether(newDodge({ animal: 'bees', tier: 1 }, [id], 7), { seed: 7, me, seats: [0, 1] }),
    );
    const places: (DodgePlace | null)[] = [null, null];
    [host, one].forEach((d, i) =>
      d.room.mg.onLive((kind, data) => {
        if (kind === 'pos') places[i] = parseDodgePlace(data);
      }),
    );
    // Ana goes left, and Bo up, for a second.
    for (let n = 0; n < 60; n++) {
      games = games.map((g, i) => run(g, 2, i ? { x: 0, y: -1 } : { x: -1, y: 0 }));
      if (n % 4 === 0)
        [host, one].forEach((d, i) => d.room.mg.live('pos', placeOf(games[i]!, n / 4)));
      await wait(1000 / 60);
    }
    [host, one].forEach((d, i) => d.room.mg.live('pos', placeOf(games[i]!, 99)));
    await wait();
    [0, 1].forEach((i) => {
      const them = games[1 - i]!;
      expect(places[i]!.x).toBeCloseTo(them.pos.x, 0);
      expect(places[i]!.y).toBeCloseTo(them.pos.y, 0);
    });
    // Each on their own spot, in the same moment of the same game.
    expect(places[0]!.y).toBeLessThan(places[1]!.y);
    expect(games[0]!.time).toBeCloseTo(games[1]!.time);
  });

  it('one who drops out as it starts isn’t waited for, and has it all when they’re back', async () => {
    const { host, one, code, links } = await hike([0, 0, 1, 1], landed('thin-ice'));
    host.room.mg.send({ k: 'ready', on: true });
    one.room.mg.send({ k: 'ready', on: true });
    await wait();
    expect(host.room.mg.get()?.mode).toBe('one');
    host.room.mg.send({ k: 'set' });
    await wait();
    expect(host.room.mg.get()?.goAt).toBeNull();
    one.session.stop();
    one.room.stop();
    await wait(BALANCE.together.lostAfterSec * 1000 + 1500);
    expect(host.room.mg.get()?.goAt).not.toBeNull();
    const back = device(1, links);
    join(back, code);
    await wait(500);
    // It started a while ago, on their clock too.
    expect(back.room.mg.get()?.goAt).toBeLessThan(Date.now());
    expect(back.room.mg.get()?.turns).toEqual(host.room.mg.get()?.turns);
  });
});

describe('88 section 8: the Gallery with friends', () => {
  const thinIce = { tile: 'thin-ice', settings: { tier: 2 } };
  const passed = (ids: readonly string[]) => passFailResult(ids, () => true);

  it('a game starts on every device, with each player’s own hikers', async () => {
    const { all, host, one } = await lobby(2);
    host.room.gallery.picks(['finn', 'ellie', 'wyatt']);
    // Someone who wants a hiker the host has gets their next one.
    one.room.gallery.picks(['ellie', 'mom', 'gdog']);
    await wait();
    host.room.gallery.play(thinIce);
    await wait();
    const [a, b] = all.map((d) => d.room.gallery.get());
    expect(a).toEqual(b);
    expect(a).toMatchObject({
      ...thinIce,
      players: [
        { name: 'Ana', colorId: 'orange' },
        { name: 'Bo', colorId: 'blue' },
      ],
    });
    const hikers = a!.turns.map((t) => t.hikers);
    expect(hikers.map((h) => h.length)).toEqual([2, 2]);
    expect(new Set(hikers.flat()).size).toBe(4);
    expect(hikers[0]![0]).toBe('finn');
    expect(['ellie', 'mom']).toContain(hikers[1]![0]);
  });

  it('a joiner can start one, and it’s played on one frame to the end', async () => {
    const { host, one } = await lobby(2);
    one.room.gallery.play({ tile: 'rock-climb', settings: { tier: 1 } });
    await wait();
    const game = host.room.gallery.get()!;
    expect(one.room.gallery.get()).toEqual(game);
    for (const d of [host, one]) d.room.mg.send({ k: 'ready', on: true });
    await wait();
    expect(one.room.mg.get()).toMatchObject({ id: game.id, turns: game.turns });
    for (const d of [host, one]) d.room.mg.send({ k: 'set' });
    await wait();
    expect(one.room.mg.get()!.goAt).not.toBeNull();
    game.turns.forEach((t, i) =>
      [host, one][i]!.room.mg.send({ k: 'result', turn: i, result: passed(t.hikers) }),
    );
    await wait();
    expect(host.room.mg.get()).toEqual({ ...one.room.mg.get(), goAt: host.room.mg.get()!.goAt });
    expect(one.room.mg.get()!.results.every(Boolean)).toBe(true);
    // The host's flow ends it once everyone has pressed CONTINUE.
    host.room.gallery.stop();
    await wait();
    expect([host, one].map((d) => d.room.gallery.get())).toEqual([null, null]);
    expect([host, one].map((d) => d.room.mg.get())).toEqual([null, null]);
  });

  it('anyone can stop it for everyone, and then start another', async () => {
    const { host, one } = await lobby(2);
    host.room.gallery.play(thinIce);
    await wait();
    const first = one.room.gallery.get()!.id;
    // Not over a game that's on.
    one.room.gallery.play(thinIce);
    await wait();
    expect(host.room.gallery.get()!.id).toBe(first);
    one.room.gallery.stop();
    await wait();
    expect(host.room.gallery.get()).toBeNull();
    one.room.gallery.play(thinIce);
    await wait();
    expect(one.room.gallery.get()!.id).not.toBe(first);
  });

  it('goes with a player who leaves, and with the host', async () => {
    const { all, host, one } = await lobby(3);
    host.room.gallery.play(thinIce);
    await wait();
    expect(all[2]!.room.gallery.get()!.turns.map((t) => t.hikers.length)).toEqual([2, 1, 1]);
    all[2]!.session.act('leave');
    await wait();
    expect([host, one].map((d) => d.room.gallery.get())).toEqual([null, null]);
    host.room.gallery.play(thinIce);
    await wait();
    expect(one.room.gallery.get()!.turns.map((t) => t.hikers.length)).toEqual([2, 2]);
    host.session.act('leave');
    await wait();
    expect(one.room.gallery.get()).toBeNull();
  });

  it('needs someone else in the lobby, and the host’s hike ends it', async () => {
    const { links } = net();
    const alone = device(0, links);
    alone.session.act('host');
    alone.room.gallery.play(thinIce);
    expect(alone.room.gallery.get()).toBeNull();
    const { host, one } = await lobby(2);
    host.room.gallery.play(thinIce);
    await wait();
    host.session.act('startHike');
    await wait();
    expect([host, one].map((d) => d.room.gallery.get())).toEqual([null, null]);
  });
});
