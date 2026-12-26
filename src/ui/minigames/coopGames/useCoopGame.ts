/**
 * What every co-op game's screen runs on (89-co-op-games.md, section 2): the
 * game kept in step on every device, this player's place in it, bots for the
 * places nobody plays, and one result for everyone.
 *
 * On one device (the testing tab, `#debug-minigame`) the player is the first
 * hiker picked, wherever Line up put them, and bots play the rest. In the
 * pop-up's demo, bots play every place.
 */
import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { seedRng } from '../../../engine/rng';
import {
  bySeat,
  placesOf,
  type CoopBot,
  type CoopMemory,
  type CoopPlace,
  type CoopRules,
} from '../../../minigames/coopGames/frame';
import { speedOf } from '../../../minigames/customMods';
import { passFailResult } from '../../../minigames/lineup';
import { useDemoMode } from '../demo';
import { useCountingIn } from '../gameClock';
import { useOnlinePlay } from '../onlinePlay';
import type { PuzzleRunProps } from '../puzzleProps';
import { useFixedLoop, useReportOnce } from '../quick/useQuick';
import { useHeldAct, useShared, type Shared } from '../useShared';
import { CoopSeats } from './coopSeats';
import { useFed } from '../fed';

export interface CoopGame<S, A> {
  game: S;
  /** Everyone, by place in line. */
  places: readonly CoopPlace[];
  /** This player's place. One who isn't in it sees the first player's view. */
  me: number;
  /** This player can do things now: in it, not a demo or a still, and it isn't over. */
  live: boolean;
  act(a: A): void;
  /** For something held or pointed: sent as it changes, at most so often (`useHeldAct`). */
  hold(a: A, now?: boolean): void;
  demo: boolean;
  /** Whose demo mode's marks to draw: what a bot in this player's place just did. */
  onBot(fn: ((a: A) => void) | null): void;
}

export function useCoopGame<S extends { over: boolean }, A>({
  hikers,
  settings,
  seed,
  still = false,
  onDone,
  make,
  rules,
  bot,
  passed,
  alone = false,
}: Pick<PuzzleRunProps, 'hikers' | 'settings' | 'seed' | 'still' | 'onDone'> & {
  /** The game for this many players: the same on every device. */
  make(players: number, seed: number): S;
  rules: CoopRules<S, A>;
  bot: CoopBot<S, A>;
  passed(s: S): boolean;
  /** On one device, one player has all of it (`playedAlone`). */
  alone?: boolean;
}): CoopGame<S, A> {
  const play = useOnlinePlay();
  const told = useContext(CoopSeats);
  // Who plays what never changes mid-game.
  const [places] = useState(() =>
    placesOf(hikers, play?.mode === 'one' ? play.players : told, alone),
  );
  const [both] = useState(() =>
    bySeat(
      rules,
      places.map((p) => p.seat),
    ),
  );
  const [game, setGame] = useFed('game', () => make(places.length, seed));
  const shared = useShared(game, setGame, both, speedOf(settings));
  const demo = useDemoMode();
  const counting = useCountingIn();

  const [you] = useState(() => {
    const first = Array.isArray(settings.hikers) ? settings.hikers[0] : undefined;
    return Math.max(
      0,
      places.findIndex((p) => p.hiker.id === first),
    );
  });
  const mine = shared.on ? places.findIndex((p) => p.seat === shared.me) : you;
  const me = Math.max(0, mine);
  const { over } = game;
  const live = mine >= 0 && !still && !demo && !over && !counting;

  const { act: tell, on } = shared;
  const seat = places[me]!.seat;
  // As this player: online the shared copy knows who they are.
  const asMe = useMemo<Shared<A>>(
    () => ({ ...shared, act: (a, s = on ? undefined : seat) => tell(a, s) }),
    [shared, tell, on, seat],
  );
  const held = useHeldAct(asMe);
  const liveRef = useRef(live);
  useEffect(() => {
    liveRef.current = live;
  });
  const said = useMemo(
    () => ({
      act: (a: A) => {
        if (liveRef.current) asMe.act(a);
      },
      hold: (a: A, now?: boolean) => {
        if (liveRef.current) held(a, now);
      },
    }),
    [asMe, held],
  );

  useFixedLoop(!still && !over && !on, setGame, rules.step);
  useReportOnce(game, still, onDone, (s) =>
    passFailResult(
      hikers.map((h) => h.id),
      () => passed(s),
    ),
  );

  // ── The bots ──
  const botPlaces = places
    .map((p, i) => ({ seat: p.seat, i }))
    .filter(({ seat: s, i }) =>
      demo ? !on || s === shared.me || shared.drives(s) : i !== me && shared.drives(s),
    )
    .map(({ i }) => i)
    .join();
  const watcher = useRef<((a: A) => void) | null>(null);
  const now = useRef({ game, bot, tell, me });
  useEffect(() => {
    now.current = { game, bot, tell, me };
  });
  const botsOn = !still && !over && !counting && botPlaces !== '';
  useEffect(() => {
    if (!botsOn) return;
    const bots = botPlaces.split(',').map((i) => ({
      place: Number(i),
      seat: places[Number(i)]!.seat,
      mem: {} as CoopMemory,
      rng: seedRng((seed ^ (Number(i) * 7919 + 1)) >>> 0),
    }));
    // real time: the bot paces itself, as in every pop-up's demo.
    const start = performance.now();
    // real time: the bot's own pace.
    let frame = requestAnimationFrame(function loop(t) {
      const { game: g, bot: b, tell: say, me: mine } = now.current;
      for (const x of bots) {
        const a = b(g, x.place, x.mem, x.rng, Math.max(0, (t - start) / 1000));
        if (a === null || a === undefined) continue;
        say(a, x.seat);
        if (x.place === mine) watcher.current?.(a);
      }
      // real time: as above.
      frame = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(frame);
  }, [botsOn, botPlaces, places, seed]);
  const [onBot] = useState(() => (fn: ((a: A) => void) | null) => {
    watcher.current = fn;
  });

  return { game, places, me, live, act: said.act, hold: said.hold, demo, onBot };
}
