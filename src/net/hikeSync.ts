/**
 * The hike on every device (87-online-co-op.md, section 5.2). The host checks
 * each tap, puts them in one order and tells everyone; each device applies
 * them in that order to its own copy. The rules are pure and seeded, so the
 * copies stay the same. Now and then each sends a fingerprint of its copy, and
 * one that doesn't match the host's gets the whole hike again.
 *
 * Nothing here knows about links or screens: `send` goes to a seat, and the
 * copy is the game store's.
 */
import { BALANCE } from '../config/balance';
import { deserialize, serialize, type Action, type GameState } from '../engine';
import { fingerprint } from '../engine/online';
import type { PlayerIndex } from '../engine/coop';
import type { Msg } from './protocol';

const O = BALANCE.online;

/** The hike as this player saw it before and after an action. */
export type Then = (before: GameState, after: GameState) => void;

/** This device's copy of the hike. */
export interface HikeCopy {
  get(): GameState | null;
  /** Why this player can't, or null. */
  check(action: Action, by: PlayerIndex): string | null;
  /** Applies it (it throws if it can't), giving this device's view before and after. */
  apply(action: Action, by: PlayerIndex): { before: GameState; after: GameState };
  /** The host's copy in place of this one. */
  replace(state: GameState): void;
}

/** A tap this device can't even check (a broken message, say). */
const CANT = 'That can’t be done right now.';

const checked = (copy: HikeCopy, action: Action, by: PlayerIndex): string | null => {
  try {
    return copy.check(action, by);
  } catch {
    return CANT;
  }
};

/** The whole hike as messages short enough to send. */
export function stateParts(state: GameState, n: number): Msg[] {
  const text = serialize(state);
  const of = Math.max(1, Math.ceil(text.length / O.partChars));
  return Array.from({ length: of }, (_, i) => ({
    t: 'state',
    n,
    i,
    of,
    part: text.slice(i * O.partChars, (i + 1) * O.partChars),
  }));
}

export interface HikeSync {
  /** A tap on this device: why it can't be done, or null. `then` runs once it has happened here. */
  act(action: Action, then?: Then): string | null;
  /** A message about the hike, from this seat. */
  hear(msg: Msg, seat: number): void;
}

export interface HostSync extends HikeSync {
  /** The whole hike to a joiner: it's starting, or they're back. */
  sendState(seat: number): void;
  /** How many actions there have been in this room. */
  count(): number;
}

export function hostSync({
  copy,
  send,
  toAll,
  onResync,
}: {
  copy: HikeCopy;
  send(seat: number, msg: Msg): void;
  toAll(msg: Msg): void;
  /** A copy had drifted, and got the hike again (debug only). */
  onResync?(seat: number): void;
}): HostSync {
  let n = 0;
  /** The last few fingerprints, by action. */
  const marks = new Map<number, string>();

  const mark = (at: number) => {
    const state = copy.get();
    if (!state) return;
    marks.set(at, fingerprint(state));
    for (const old of [...marks.keys()].slice(0, -5)) marks.delete(old);
  };
  const apply = (action: Action, by: PlayerIndex, id?: number) => {
    const step = copy.apply(action, by);
    n += 1;
    toAll({ t: 'applied', n, a: action, by, ...(id === undefined ? {} : { id }) });
    if (n % O.fingerprintEvery === 0) mark(n);
    return step;
  };
  const sendState = (seat: number) => {
    const state = copy.get();
    if (state) for (const msg of stateParts(state, n)) send(seat, msg);
  };

  return {
    act(action, then) {
      const why = checked(copy, action, 0);
      if (why) return why;
      const { before, after } = apply(action, 0);
      then?.(before, after);
      return null;
    },
    hear(msg, seat) {
      if (msg.t === 'act') {
        const by = seat as PlayerIndex;
        let why = checked(copy, msg.a, by);
        if (!why) {
          try {
            apply(msg.a, by, msg.id);
            return;
          } catch {
            why = CANT;
          }
        }
        send(seat, { t: 'refused', id: msg.id, why });
      } else if (msg.t === 'fp') {
        const mine = marks.get(msg.n);
        // Too long ago to say; the next one will.
        if (msg.h && (mine === undefined || mine === msg.h)) return;
        if (msg.h) onResync?.(seat);
        sendState(seat);
      }
    },
    sendState,
    count: () => n,
  };
}

export interface JoinerSync extends HikeSync {
  /** The link is gone: taps on their way won't be heard of. */
  lost(): void;
}

export function joinerSync({
  me,
  copy,
  send,
  onRefused,
  onState,
}: {
  me: PlayerIndex;
  copy: HikeCopy;
  /** To the host. */
  send(msg: Msg): void;
  /** The host said no to a tap: why. */
  onRefused(why: string, action: Action): void;
  /** The whole hike came (the first one starts it). */
  onState?(): void;
}): JoinerSync {
  /** The last action this copy has; null before the hike comes. */
  let n: number | null = null;
  let nextId = 1;
  /** Taps the host hasn't answered: the same one twice only counts once. */
  const waiting = new Map<number, { key: string; action: Action; then?: Then }>();
  /** Actions that came while this copy waits for the whole hike. */
  let early: Extract<Msg, { t: 'applied' }>[] = [];
  let asked = false;
  let parts: { n: number; got: (string | undefined)[] } | null = null;

  const askAgain = () => {
    if (asked) return;
    asked = true;
    send({ t: 'fp', n: n ?? 0, h: '' });
  };
  const applied = (msg: Extract<Msg, { t: 'applied' }>) => {
    if (n === null || asked) {
      early.push(msg);
      return;
    }
    if (msg.n <= n) {
      // The whole hike had it already: what follows this tap still runs.
      const now = copy.get();
      if (now) settled(msg, { before: now, after: now });
      return;
    }
    if (msg.n > n + 1) {
      early.push(msg);
      askAgain();
      return;
    }
    let step: { before: GameState; after: GameState };
    try {
      step = copy.apply(msg.a, msg.by as PlayerIndex);
    } catch {
      // This copy isn't the host's any more.
      askAgain();
      return;
    }
    n = msg.n;
    if (n % O.fingerprintEvery === 0) {
      const state = copy.get();
      if (state) send({ t: 'fp', n, h: fingerprint(state) });
    }
    settled(msg, step);
  };
  /** A tap of this player's happened: what follows it runs. */
  const settled = (
    msg: Extract<Msg, { t: 'applied' }>,
    step: { before: GameState; after: GameState },
  ) => {
    if (msg.by !== me || msg.id === undefined) return;
    const mine = waiting.get(msg.id);
    waiting.delete(msg.id);
    mine?.then?.(step.before, step.after);
  };
  const whole = (at: number, text: string) => {
    const loaded = deserialize(text);
    if (!loaded.ok) return;
    n = at;
    asked = false;
    copy.replace(loaded.state);
    onState?.();
    const after = early;
    early = [];
    for (const msg of after) applied(msg);
  };

  return {
    act(action, then) {
      if (n === null) return CANT;
      const why = checked(copy, action, me);
      if (why) return why;
      const key = JSON.stringify(action);
      // Pressed twice before the host answered.
      if ([...waiting.values()].some((w) => w.key === key)) return null;
      const id = nextId++;
      waiting.set(id, { key, action, ...(then ? { then } : {}) });
      send({ t: 'act', id, a: action });
      return null;
    },
    hear(msg) {
      if (msg.t === 'applied') applied(msg);
      else if (msg.t === 'refused') {
        const mine = waiting.get(msg.id);
        waiting.delete(msg.id);
        if (mine) onRefused(msg.why, mine.action);
      } else if (msg.t === 'state') {
        if (!parts || parts.n !== msg.n || parts.got.length !== msg.of || msg.i === 0) {
          parts = { n: msg.n, got: Array.from({ length: msg.of }) };
        }
        parts.got[msg.i] = msg.part;
        if (parts.got.some((x) => x === undefined)) return;
        const text = parts.got.join('');
        parts = null;
        whole(msg.n, text);
      }
    },
    lost() {
      waiting.clear();
      parts = null;
      early = [];
      asked = false;
    },
  };
}
