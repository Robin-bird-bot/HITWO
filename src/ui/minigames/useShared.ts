/**
 * A game every player is in at once, on their own devices
 * (88-minigames-online.md, sections 2, 3 and 6): this device's copy of it
 * (`src/minigames/shared.ts`), kept in step with the others'.
 *
 * A game gives its rules once (`SharedRules`: a step, and what a player can
 * do) and does everything through `act`. On one device `act` is just that;
 * online it goes to the host too, and `on` says the copy keeps its own time,
 * so the game's own loop stays off.
 */
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import {
  joinWorld,
  parseCheck,
  parseDid,
  parseSaid,
  splitWorld,
  type WorldPart,
} from '../../minigames/online';
import {
  createSim,
  partsOf,
  type DidAct,
  type Parts,
  type SaidAct,
  type SharedRules,
  type SharedSim,
} from '../../minigames/shared';
import type { BotMemory } from './demo';
import { useOnlinePlay, type OnlinePlayContext } from './onlinePlay';
import { useFed } from './fed';

const N = BALANCE.online.minigames;
/** The most of the game played at once, for a device that fell behind (s). */
const CATCH_UP_SEC = 2;

export interface Shared<A> {
  /** Several devices are in it: the game's own clock stays off. */
  on: boolean;
  /** This player's seat (0 on one device). */
  me: number;
  /** This device keeps the game: things nobody presses for (a wait that's over) are its to do. */
  host: boolean;
  /** Does something, as this player (or, on the host, as one who's gone). */
  act(a: A, seat?: number): void;
  /** Whether this device plays for a seat: its own, or on the host one whose player is gone. */
  drives(seat: number): boolean;
}

export function useShared<S, A>(
  game: S,
  setGame: Dispatch<SetStateAction<S>>,
  rules: SharedRules<S, A>,
  /** The game's speed (a Custom hike's Slower Minigames): the same for everyone. */
  speed = 1,
): Shared<A> {
  const context = useOnlinePlay();
  const play = context?.mode === 'one' ? context : null;
  const on = !!play;
  const me = play?.me ?? 0;
  const host = play?.host ?? true;
  const [start] = useState(game);
  const [late] = useState(() => !!play?.late);
  const sim = useRef<SharedSim<S, A> | null>(null);
  const { send, hear, runsAt } = play ?? {};

  useEffect(() => {
    if (!on || !send || !hear || runsAt === undefined) return;
    const mine = createSim({ start, rules, me, host });
    // One that came late has nothing right until the host's game arrives.
    let ready = !late || host;
    sim.current = ready ? mine : null;
    let shown: S | null = null;
    const show = () => {
      const now = mine.now();
      if (!ready || now === shown) return;
      shown = now;
      setGame(now);
    };
    const stepsNow = () =>
      // real time: every device counts its steps from the one moment it all started.
      Math.max(0, Math.floor((((Date.now() - runsAt) / 1000) * speed) / rules.sec));
    const most = Math.round(CATCH_UP_SEC / rules.sec);
    let asked = 0;
    const ask = () => {
      // real time: messages between devices.
      if (host || Date.now() - asked < 1000) return;
      asked = Date.now();
      send('hello', {});
    };
    const goOn = () => {
      if (!ready) {
        ask();
        return;
      }
      const to = stepsNow();
      // Far behind (its page was hidden): the host's game is quicker than playing it all.
      if (to - mine.at() > most) ask();
      mine.to(Math.min(to, mine.at() + most));
      show();
    };
    const tellWorld = () => {
      for (const part of splitWorld(mine.world())) send('world', part);
    };
    let parts: WorldPart[] = [];
    const off = hear((kind, data, seat) => {
      if (host) {
        if (kind === 'hello') tellWorld();
        const said = kind === 'act' ? parseSaid(data) : null;
        // A player only ever acts for themselves.
        if (!said || said.seat !== seat) return;
        send('did', mine.take(said as SaidAct<A>, seat));
        show();
        return;
      }
      if (seat !== 0) return;
      if (kind === 'check') {
        const check = ready ? parseCheck(data) : null;
        if (check && !mine.agrees(check)) ask();
      } else if (kind === 'did') {
        const did = ready ? parseDid(data) : null;
        if (did) mine.hear(did as DidAct<A>);
        show();
      } else if (kind === 'world') {
        const got = joinWorld(parts, data);
        parts = got.parts;
        if (!got.world) return;
        mine.see(got.world as Parameters<typeof mine.see>[0]);
        ready = true;
        sim.current = mine;
        show();
      }
    });
    // real time: how far the game should be comes from `stepsNow`.
    let frame = requestAnimationFrame(function loop() {
      goOn();
      // real time: as above.
      frame = requestAnimationFrame(loop);
    });
    // real time: a page that's hidden draws no frames, and the game goes on for the others.
    const back = window.setInterval(goOn, 250);
    // real time: messages between devices.
    const checks = host
      ? window.setInterval(() => send('check', mine.check()), N.checkEverySec * 1000)
      : 0;
    return () => {
      off();
      cancelAnimationFrame(frame);
      window.clearInterval(back);
      window.clearInterval(checks);
      sim.current = null;
    };
  }, [on, send, hear, runsAt, start, rules, me, host, late, speed, setGame]);

  const act = useCallback(
    (a: A, seat: number = me) => {
      if (!on) {
        setGame((g) => rules.act(g, a, seat));
        return;
      }
      const mine = sim.current;
      // real time: nobody can do anything before it starts for everyone.
      if (!mine || !send || Date.now() < (runsAt ?? 0)) return;
      send(host ? 'did' : 'act', mine.act(a, seat));
      setGame(mine.now());
    },
    [on, me, host, send, runsAt, rules, setGame],
  );
  const drives = useCallback(
    (seat: number) => !on || seat === me || botSeats(play).includes(seat),
    [on, me, play],
  );
  return useMemo(() => ({ on, me, host, act, drives }), [on, me, host, act, drives]);
}

/** The seats this device plays for, besides its own: on the host, whose players have been gone a while. */
const botSeats = (play: OnlinePlayContext | null | undefined): number[] =>
  play?.host
    ? play.players.flatMap((p) =>
        p.seat !== play.me && p.hikers.some((id) => play.plays(id)) ? [p.seat] : [],
      )
    : [];

/**
 * For something held or pointed (a stick's way, a rake's place): `say` it as
 * often as it changes, and it's done at most `heldPerSec` times a second, the
 * last one always. One that's the same as before isn't done again. On one
 * device every change is done at once.
 */
export function useHeldAct<A>(shared: Shared<A>): (a: A, now?: boolean) => void {
  const { on, act } = shared;
  const last = useRef('');
  const next = useRef<{ a: A | null; timer: number; at: number }>({ a: null, timer: 0, at: 0 });
  useEffect(() => {
    const held = next.current;
    return () => window.clearTimeout(held.timer);
  }, []);
  return useCallback(
    (a: A, now = false) => {
      const key = JSON.stringify(a);
      if (key === last.current) return;
      last.current = key;
      if (!on) {
        act(a);
        return;
      }
      const held = next.current;
      const go = () => {
        window.clearTimeout(held.timer);
        held.timer = 0;
        // real time: messages between devices.
        held.at = performance.now();
        const what = held.a;
        held.a = null;
        if (what !== null) act(what);
      };
      held.a = a;
      // real time: messages between devices.
      const wait = held.at + 1000 / N.heldPerSec - performance.now();
      if (now || wait <= 0) go();
      // real time: messages between devices.
      else if (!held.timer) held.timer = window.setTimeout(go, wait);
    },
    [on, act],
  );
}

/** What a game's bot does now for one seat, or null. As `DemoBot`, for one player's hikers. */
export type SeatBot<S, A> = (
  game: S,
  seat: number,
  mem: BotMemory,
  rng: RngState,
  time: number,
) => A | null;

/** On the host: the game's bot plays for everyone who's gone (section 1). */
export function useSeatBots<S, A>(
  shared: Shared<A>,
  game: S,
  over: boolean,
  bot: SeatBot<S, A>,
): void {
  const play = useOnlinePlay();
  const key = shared.on ? botSeats(play).join() : '';
  const now = useRef({ game, bot, act: shared.act });
  useEffect(() => {
    now.current = { game, bot, act: shared.act };
  });
  useEffect(() => {
    if (!key || over) return;
    const bots = key.split(',').map((s) => ({
      seat: Number(s),
      mem: {} as BotMemory,
      rng: seedRng(Number(s) * 7919 + 1),
    }));
    // real time: the bot paces itself, as in the pop-up's demo.
    const start = performance.now();
    // real time: the bot's own pace.
    let frame = requestAnimationFrame(function loop(t) {
      for (const b of bots) {
        const a = now.current.bot(now.current.game, b.seat, b.mem, b.rng, (t - start) / 1000);
        if (a !== null && a !== undefined) now.current.act(a, b.seat);
      }
      // real time: as above.
      frame = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(frame);
  }, [key, over]);
}

/** A game where each player runs their own hikers in the same world (`Parts`). */
export interface PartsGame<S, A> {
  /** This player's copy (on one device, the game). One with no hikers in it watches the first player's. */
  game: S;
  setGame: Dispatch<SetStateAction<S>>;
  /** Whether this player is in it. */
  playing: boolean;
  /** The other players' copies, in seat order. */
  peers: readonly { seat: number; game: S }[];
  /** Every copy, in seat order: for the panel and the result. */
  all: readonly S[];
  /** Everyone's done. */
  over: boolean;
  shared: Shared<A>;
}

/**
 * Everyone their own copy: `make` starts one for a player's hikers (all of
 * them on one device), who's the `index`th player of `of`. Drawing the others' hikers in it is the game's to do.
 */
export function useParts<S, A>(
  make: (ids: readonly string[], index: number, of: number) => S,
  ids: readonly string[],
  rules: SharedRules<S, A>,
  speed = 1,
): PartsGame<S, A> {
  const play = useOnlinePlay();
  const [both] = useState(() => partsOf(rules));
  const [all, setAll] = useFed<Parts<S>>('all', () => ({
    parts:
      play?.mode === 'one'
        ? Object.fromEntries(
            play.players.map((p, i, all) => [
              p.seat,
              make(
                ids.filter((id) => p.hikers.includes(id)),
                i,
                all.length,
              ),
            ]),
          )
        : { 0: make(ids, 0, 1) },
  }));
  const shared = useShared(all, setAll, both, speed);
  const { me } = shared;
  const setGame = useCallback<Dispatch<SetStateAction<S>>>(
    (next) =>
      setAll((p) => {
        const was = p.parts[me];
        if (was === undefined) return p;
        const now = typeof next === 'function' ? (next as (s: S) => S)(was) : next;
        return now === was ? p : { parts: { ...p.parts, [me]: now } };
      }),
    [me, setAll],
  );
  return useMemo(() => {
    const seats = Object.keys(all.parts).map(Number);
    const playing = seats.includes(me);
    const shown = playing ? me : seats[0]!;
    return {
      game: all.parts[shown]!,
      setGame,
      playing,
      peers: seats.flatMap((seat) => (seat === shown ? [] : [{ seat, game: all.parts[seat]! }])),
      all: seats.map((seat) => all.parts[seat]!),
      over: both.over(all),
      shared,
    };
  }, [all, me, setGame, both, shared]);
}
