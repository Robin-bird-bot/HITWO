/**
 * Test helpers for a hike on several devices at once (87-online-co-op.md,
 * sections 5 and 8), over links in memory: each device has its own session and
 * game store. They need fake timers (`vi.useFakeTimers()`), and `closeDevices`
 * after each test.
 */
import { vi } from 'vitest';
import type { PlayerIndex } from '../engine/coop';
import { game } from '../engine/online/testing';
import type { GameState } from '../engine';
import { createGameStore, type GameStore } from '../store/gameStore';
import { hikeRoom, type HikeRoom } from './hikeRoom';
import type { Msg, PlayerCard } from './protocol';
import { formatRoomCode, type RoomCode } from './roomCode';
import type { BoardSetup } from './roomSettings';
import { createSession, type Links, type Session } from './session';
import { JoinFailure, memoryPair, type Transport } from './transport';

export const NAMES = ['Ana', 'Bo', 'Cy', 'Di'];
export const COLORS = ['orange', 'blue', 'yellow', 'purple'];

export const card = (i: number): PlayerCard => ({
  name: NAMES[i]!,
  portrait: 'finn',
  colorId: COLORS[i]!,
});

const open: { stop(): void }[] = [];
/** Every device made so far leaves. */
export function closeDevices(): void {
  for (const x of open.splice(0)) x.stop();
}

export const wait = (ms = 200) => vi.advanceTimersByTimeAsync(ms);

/** Rooms in memory, with every link kept so a test can cut one. */
export function net() {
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
export function cuttable(t: Transport) {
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

export interface Device {
  session: Session;
  store: GameStore;
  room: HikeRoom;
  refused: string[];
  resynced: number[];
  nudges: number;
}

/** A device in the app: its session, its game store and the room between them. */
export function device(
  i: number,
  links: Links,
  pass = `pass-${NAMES[i]!.toLowerCase()}`,
  setup?: BoardSetup,
): Device {
  const session = createSession({
    card: card(i),
    colors: COLORS,
    links,
    pass,
    ...(setup ? { setup } : {}),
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
export function join(d: Device, code: RoomCode) {
  d.session.act('join');
  d.session.type(formatRoomCode(code));
  d.session.act('submit');
}

/** Everyone in a room's lobby: the host first. */
export async function lobby(players: number) {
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
export async function hike(owners: readonly PlayerIndex[] = [0, 0, 1, 1], made?: GameState) {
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

export const whole = (d: Device) => d.store.online.get()!;
