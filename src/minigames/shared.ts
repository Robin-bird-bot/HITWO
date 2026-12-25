/**
 * One game on several devices (88-minigames-online.md, sections 2, 3 and 6).
 *
 * Every device runs the same game from the same seed, in small steps counted
 * from the moment it started. What a player does (an "act") shows on their own
 * screen at once, and goes to the host with the step they did it at. The host
 * puts every act in order and tells everyone. A device that hears of an act
 * from a moment ago goes back to that step and plays forward again, so
 * everyone ends up with the same game, and nothing a player controls lags.
 *
 * - **Who was first:** two players going for the same thing are told apart by
 *   when they pressed, not by whose message came first (`lateSec` at most:
 *   an act from longer ago counts from then).
 * - **Staying the same:** now and then the host says what its game comes to
 *   at a step nobody can change any more (`check`). A device whose copy comes
 *   to something else asks for the whole game (`world`), which is also how
 *   one that comes back gets in.
 *
 * Pure but for its own memory: no clock, no network and no DOM. The hook
 * (`useShared`) gives it the time and carries its messages.
 */
import { BALANCE } from '../config/balance';
import { hashText } from '../engine/rng';

const N = BALANCE.online.minigames;

export interface SharedRules<S, A> {
  /** One step, `sec` of the game's time. */
  step(s: S, dt: number): S;
  /** What a player (their seat) did. One that can't be done leaves the game as it was. */
  act(s: S, a: A, seat: number): S;
  /** How long a step is (s). */
  sec: number;
  over(s: S): boolean;
}

/** The same rules for a game that's only there when it's shared (on one device: null, and nothing happens). */
export const whenShared = <S, A>(rules: SharedRules<S, A>): SharedRules<S | null, A> => ({
  sec: rules.sec,
  step: (s, dt) => s && rules.step(s, dt),
  act: (s, a, seat) => s && rules.act(s, a, seat),
  over: (s) => !s || rules.over(s),
});

/** An act as its player's device sends it to the host. */
export interface SaidAct<A> {
  seat: number;
  /** That device's own count of its acts. */
  id: number;
  /** The step it was done at. */
  at: number;
  a: A;
}
/** An act with its place in the host's order. */
export interface DidAct<A> extends SaidAct<A> {
  n: number;
  /** The device that did it (the host acts for a player who's gone). */
  by: number;
}
/** What the host's game comes to before step `at`'s acts. */
export interface SharedCheck {
  at: number;
  sum: number;
}
/** The host's whole game before step `at`'s acts, and every act since. */
export interface SharedWorld<A> {
  at: number;
  /** The game, as `packGame` writes it. */
  game: string;
  acts: DidAct<A>[];
}

const INF = '\u221e';
/** A game as text. (JSON has no Infinity, which some games use for "never".) */
export const packGame = (s: unknown): string =>
  JSON.stringify(s, (_, v: unknown) => (v === Infinity ? INF : v === -Infinity ? `-${INF}` : v));
export const unpackGame = <S>(text: string): S =>
  JSON.parse(text, (_, v: unknown) =>
    v === INF ? Infinity : v === `-${INF}` ? -Infinity : v,
  ) as S;

export interface SharedSim<S, A> {
  /** The game now. */
  now(): S;
  /** How many steps it has made. */
  at(): number;
  /** Plays on to this step. */
  to(step: number): void;
  /** This device's player did something (or, on the host, one who's gone): the message to send. */
  act(a: A, seat: number): SaidAct<A> | DidAct<A>;
  /** The host: a player's act has come. What to tell everyone, or null if it isn't theirs to do. */
  take(said: SaidAct<A>, by: number): DidAct<A>;
  /** The others: the host's word on an act. */
  hear(did: DidAct<A>): void;
  /** What this copy comes to at a step nobody can change any more. */
  check(): SharedCheck;
  /** The others: whether this copy comes to the same. */
  agrees(check: SharedCheck): boolean;
  /** The host's whole game, for one that asks. */
  world(): SharedWorld<A>;
  /** The others: the host's game has come. */
  see(world: SharedWorld<A>): void;
}

export function createSim<S, A>({
  start,
  rules,
  me,
  host,
}: {
  start: S;
  rules: SharedRules<S, A>;
  me: number;
  host: boolean;
}): SharedSim<S, A> {
  const LATE = Math.round(N.lateActSec / rules.sec);
  const KEEP = Math.round(N.keepSec / rules.sec);
  let at = 0;
  let now = start;
  /** The game before each step's acts: `kept[i]` is step `from + i`. */
  let kept: S[] = [start];
  let from = 0;
  /** Acts with their order, and this device's own that the host hasn't answered. */
  let did: DidAct<A>[] = [];
  let mine: SaidAct<A>[] = [];
  let ids = 0;
  let count = 0;

  const settled = () => Math.max(from, at - LATE);
  const sumOf = (step: number) => hashText(packGame(kept[step - from]));
  const actsAt = (s: S, k: number): S => {
    let out = s;
    for (const d of did) if (d.at === k) out = rules.act(out, d.a, d.seat);
    for (const m of mine) if (m.at === k) out = rules.act(out, m.a, m.seat);
    return out;
  };
  /** Plays again from step `k`, with the acts as they're known now. */
  const again = (k: number) => {
    let i = Math.max(from, Math.min(at, k));
    let s = kept[i - from] as S;
    kept.length = i - from + 1;
    for (;;) {
      s = actsAt(s, i);
      if (i >= at) break;
      s = rules.step(s, rules.sec);
      i += 1;
      kept.push(s);
    }
    now = s;
  };
  const keep = (d: DidAct<A>) => {
    if (did.some((x) => x.n === d.n)) return;
    did.push(d);
    did.sort((a, b) => a.at - b.at || a.n - b.n);
  };
  const forget = () => {
    // In one go now and then: moving a long list every step is slow.
    if (kept.length <= KEEP * 1.5) return;
    const drop = kept.length - KEEP;
    kept = kept.slice(drop);
    from += drop;
    did = did.filter((d) => d.at >= from);
    mine = mine.filter((m) => m.at >= from);
  };
  const agree = (said: SaidAct<A>, by: number): DidAct<A> => {
    count += 1;
    // From a little while ago at most, and never from further ahead than that either.
    const step = Math.max(at - LATE, from, Math.min(at + LATE, said.at));
    const d: DidAct<A> = { ...said, at: step, n: count, by };
    keep(d);
    if (step <= at) again(step);
    return d;
  };

  return {
    now: () => now,
    at: () => at,
    to(step) {
      while (at < step) {
        const s = rules.step(now, rules.sec);
        at += 1;
        kept.push(s);
        now = actsAt(s, at);
      }
      forget();
    },
    act(a, seat) {
      ids += 1;
      const said: SaidAct<A> = { seat, id: ids, at, a };
      if (host) return agree(said, me);
      mine.push(said);
      now = rules.act(now, a, seat);
      return said;
    },
    take: agree,
    hear(d) {
      const own = d.by === me ? mine.find((m) => m.id === d.id) : undefined;
      if (own) mine = mine.filter((m) => m !== own);
      keep(d);
      const step = own ? Math.min(own.at, d.at) : d.at;
      if (step <= at) again(step);
    },
    check: () => ({ at: settled(), sum: sumOf(settled()) }),
    // (One this copy hasn't got to, or has already let go, can't be told apart: the next one will be.)
    agrees: (c) => c.at < from || c.at > at || sumOf(c.at) === c.sum,
    world() {
      const step = settled();
      return {
        at: step,
        game: packGame(kept[step - from]),
        acts: did.filter((d) => d.at >= step),
      };
    },
    see(world) {
      if (world.at < from) return;
      let news = false;
      for (const d of world.acts) {
        if (did.some((x) => x.n === d.n)) continue;
        news = true;
        if (d.by === me) mine = mine.filter((m) => m.id !== d.id);
        keep(d);
      }
      if (world.at > at) {
        // Behind (its page was hidden, or it has just come back): on from there.
        at = world.at;
        from = world.at;
        kept = [unpackGame<S>(world.game)];
        again(at);
        return;
      }
      const same = packGame(kept[world.at - from]) === world.game;
      if (same && !news) return;
      if (!same) kept[world.at - from] = unpackGame<S>(world.game);
      again(world.at);
    },
  };
}

/**
 * Everyone their own copy: each player's hikers play one of these in the same
 * world (the same seed and clock), so what one does never changes another's.
 */
export interface Parts<S> {
  /** Each player's copy, by seat (one device: 0). */
  parts: Readonly<Record<number, S>>;
}
export const partsOf = <S, A>(rules: SharedRules<S, A>): SharedRules<Parts<S>, A> => ({
  sec: rules.sec,
  // Once everyone's done it's the same object from then on: a screen waits on that to give the result.
  step: (p, dt) =>
    Object.values(p.parts).every(rules.over)
      ? p
      : {
          parts: Object.fromEntries(
            Object.entries(p.parts).map(([seat, s]) => [
              seat,
              rules.over(s) ? s : rules.step(s, dt),
            ]),
          ),
        },
  act: (p, a, seat) => {
    const was = p.parts[seat];
    if (was === undefined) return p;
    const now = rules.act(was, a, seat);
    return now === was ? p : { parts: { ...p.parts, [seat]: now } };
  },
  over: (p) => Object.values(p.parts).every(rules.over),
});
