/**
 * Berry Patch on the GPS (53-dec-7-fixes-games-and-dodge-weather.md, section
 * 13; mock-up `docs/mockups/dec7/berry-patch.png`): a hedge maze from above.
 * Round hedge bushes with berries peeking out, the dirt path with white
 * berries along it, tall grass, the creek and its log bridge, the hollow-log
 * den in the middle, honey pots, and four bears each drawn its own way.
 *
 * Dec 8 (57-minigame-changes.md, section 4; mock-up
 * `docs/mockups/dec8/berry-patch-colors.png`): each berry in its hiker's
 * color, the party's clock on top (`TIME 1:24`, its bar emptying), and each
 * hiker's count in their row (`NOW · 9 OF 14`).
 *
 * Dec 9 (58-hikers-unlocks-and-crafters.md, section 22; 58-game-text.md,
 * "Berry Patch"): any berry counts for the hiker of its color. A hiker
 * filled by someone else's picking gets `PASSED!` over their row (and the
 * pass chime); berries whose hiker left the pool blink into their new
 * colors.
 *
 * Arrows or WASD walk (held); E or Space drops the honey. On a phone
 * (60-phone-controls.md, section 8): the WALK stick (four ways) and HONEY
 * in the strips. MOVE: SWIPE (64-touch-reworks.md, section 7): a swipe
 * anywhere keeps walking that way, a tap stops at the next tile.
 *
 * Online (88-minigames-online.md, section 3) each player has a hiker out in
 * the one patch, the others' see-through. A hiker the bears leave alone at
 * the start of a go is drawn as one hidden in the grass is.
 */
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
  type SetStateAction,
} from 'react';
import { berryPatchBot, berrySeatBot } from '../../../minigames/berryPatch/bot';
import {
  BERRY_PATCH_RULES,
  clockFor,
  clockText,
  goal,
  hidden,
  newBerryPatch,
  optionsFrom,
  pickedBy,
  posOf,
  result,
  rowOf,
  tick,
  timeUp,
  type Bear,
  type BearKind,
  type BerryMove,
  type BerryPatchState,
  type BerryRow,
  type Dir,
} from '../../../minigames/berryPatch/logic';
import {
  isFresh,
  liveOf,
  plainOf,
  seatsOf,
  viewOf,
  type BerryGame,
} from '../../../minigames/berryPatch/pickers';
import { speedOf } from '../../../minigames/customMods';
import type { MinigameHiker } from '../../../minigames/types';
import { BALANCE } from '../../../config/balance';
import { groundAt, xOf, yOf, type Maze } from '../../../minigames/berryPatch/mazes';
import { g } from '../../../minigames/greens';
import { current, playing } from '../../../minigames/quick/turns';
import { useReducedMotion } from '../../app/useReducedMotion';
import styles from './BerryPatch.module.css';
import { useDemoBot, useDemoMode } from '../demo';
import { useCoopTeamOwners } from '../coopPlay';
import { SEE_THROUGH, useSeats } from '../onlinePlay';
import { useSeatBots, useShared } from '../useShared';
import type { PuzzleRunProps } from '../puzzleProps';
import { mgSfx } from '../sound';
import { wentUp } from '../wentUp';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { GameShell, Scene } from '../shell/GameShell';
import { HikerFigure } from '../shell/HikerFigure';
import { usePhoneInput } from '../phone';
import type { Way } from '../phone/gestures';
import { DIR_WAY } from '../phone/markShapes';
import { usePlayerTouch } from '../phone/playTouch';
import { hintFor } from '../phone/scheme';
import { BERRY_PATCH_PHONE, berryEarly, DIR_VECTOR, swipeMove } from './phoneBerryPatch';
import { NO_TURN, type EarlyTurn } from '../phone/earlyTurn';
import { useMinigameColors } from '../useMinigameColor';
import { useFed } from '../fed';

const CELL = 12;
const Y0 = 30;
/** 53-game-text.md, "Berry Patch"; Dec 8: 56-game-text.md, Part E; Dec 9: 58-game-text.md. */
const WORDS = {
  name: 'BERRY PATCH',
  time: (sec: number) => `TIME ${clockText(sec)}`,
  hint: 'ARROWS OR WASD · ANY BERRY COUNTS FOR ITS COLOR · E DROPS THE HONEY · STAND STILL IN TALL GRASS',
  passedPop: 'PASSED!',
  nom: 'NOM',
  full: 'BASKET FULL!',
  caught: 'CAUGHT!',
  timeUp: "TIME'S UP!",
  won: 'THE PATCH IS PICKED!',
  // From the Dec 5 game: everyone caught.
  lost: 'THE BEARS GOT EVERYONE',
};

/** Each hiker's row: how their part stands (and their count, while they're in the pool). */
const ROW: Readonly<Record<BerryRow, string>> = {
  now: 'NOW',
  waiting: 'WAITING',
  passed: 'PASSED',
  caught: 'CAUGHT',
  outOfTime: 'OUT OF TIME',
};

/** A banner shows this long after a hiker's go ends. */
const BANNER_SEC = 1.2;

const BP = BALANCE.minigames.berryPatch;
const RC = BP.recolor;

const KEY_DIR: Readonly<Record<string, Dir>> = {
  ArrowUp: 0,
  w: 0,
  ArrowRight: 1,
  d: 1,
  ArrowDown: 2,
  s: 2,
  ArrowLeft: 3,
  a: 3,
};

/** A steady 0–1 number for a tile (which bushes show berries). */
const hash = (k: number, salt = 0): number =>
  (((k + 1) * 2654435761 + salt * 40503) >>> 0) / 4294967296;

export function BerryPatch({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  // Pass and play (72, section 7.4): a player's hikers count together.
  const coopOwners = useCoopTeamOwners();
  const seats = useSeats();
  const [sent, setSent] = useFed<BerryGame>('sent', () => {
    const s = newBerryPatch(
      {
        ...optionsFrom(settings),
        ...(coopOwners ? { coop: coopOwners } : {}),
        ...(seats ? { seats } : {}),
      },
      hikers.map((h) => h.id),
      seed,
    );
    return seats ? plainOf(s) : s;
  });
  const shared = useShared(sent, setSent, BERRY_PATCH_RULES, speedOf(settings));
  const { act } = shared;
  // One device's game goes on here; a shared one only through `act`.
  const setGame = useCallback(
    (next: SetStateAction<BerryPatchState>) => {
      setSent((was) => (typeof next === 'function' ? next(liveOf(was)) : next));
    },
    [setSent],
  );
  // Online: the patch with this player's own hiker. (One with no hikers in it watches the first player's.)
  const all = useMemo(() => liveOf(sent), [sent]);
  const inIt = !all.pickers || !!all.pickers[shared.me];
  const shownSeat = inIt ? shared.me : seatsOf(all)[0]!;
  const game = useMemo(() => viewOf(all, shownSeat), [all, shownSeat]);
  const running = !still && !game.over && inIt;
  /** Holds a way, or lets go. */
  const walk = useCallback((way: Dir | null) => act(way ?? 'stop'), [act]);
  const demo = useDemoMode();
  const reduced = useReducedMotion();
  const who = current(game.turns);
  const byId = (id: string) => hikers.find((h) => h.id === id)!;
  // Phone mode: the WALK stick and HONEY hold this game's keys.
  const phone = usePhoneInput(BERRY_PATCH_PHONE, who ? { active: byId(who) } : {});
  // MOVE: SWIPE (64-touch-reworks.md, section 7): swipes and taps anywhere, the strips too.
  const swipe = phone.on && phone.choice === 'swipe';
  const swiped = (way: Way | 'tap') => {
    const a = swipeMove(way);
    if (a !== null) act(a);
  };
  const sceneRef = useRef<HTMLDivElement>(null);
  const touch = usePlayerTouch(
    sceneRef,
    phone,
    running && swipe,
    {
      onSwipe: swiped,
      onTap: () => swiped('tap'),
    },
    4,
    true,
  );

  // The ways held, the last pressed last: the hiker walks the last one.
  const held = useRef<Dir[]>([]);
  // On a phone a turn pushed a moment early still counts (63-phone-patch.md,
  // section 9.4): the way held goes through `berryEarly`, each frame and as
  // it changes. A swipe holds its way in the game itself.
  const early = phone.on && !demo && !swipe;
  const turn = useRef<EarlyTurn>(NO_TURN);
  const give = (s: BerryPatchState): BerryPatchState => {
    const e = berryEarly(s, turn.current, held.current.at(-1) ?? null);
    turn.current = e.turn;
    return e.state;
  };
  useFixedLoop(
    !still && !all.over && !shared.on,
    setGame,
    early ? (s, dt) => tick(give(s), dt) : tick,
  );
  // (Online the same as the game moves on, and only a change is sent.)
  const giveOnline = () => {
    const next = give(game);
    if (next !== game) walk(next.want);
  };
  useEffect(() => {
    if (shared.on && early && running) giveOnline();
  });
  useReportOnce(all, still, onDone, result);
  useSeatBots(shared, all, all.over, berrySeatBot);
  const hold = (d: Dir, on: boolean) => {
    held.current = [...held.current.filter((x) => x !== d), ...(on ? [d] : [])];
    if (!early) walk(held.current.at(-1) ?? null);
    else if (shared.on) giveOnline();
    else setGame(give);
  };
  const drop = () => act('drop');
  useKeys(
    running,
    (k) => {
      const d = KEY_DIR[k];
      if (d !== undefined) {
        hold(d, true);
        return true;
      }
      if (k === 'e' || k === ' ') {
        drop();
        return true;
      }
      return false;
    },
    (k) => {
      const d = KEY_DIR[k];
      if (d !== undefined) hold(d, false);
    },
  );
  // A key held while the window loses focus never comes up: forget them all.
  useEffect(() => {
    const blur = () => {
      held.current = [];
      walk(null);
    };
    window.addEventListener('blur', blur);
    return () => window.removeEventListener('blur', blur);
  }, [walk]);
  // SWIPE's demo (64-touch-reworks.md, section 13): a swipe arrow from the hiker as the bot
  // turns, and a tap ring as it stops.
  const demoWay = useRef<BerryMove | null>(null);
  useDemoBot(demo && running, game, berryPatchBot, (a: BerryMove) => {
    act(a);
    // On a phone the demo moves the WALK stick's knob as the bot walks.
    if (a !== 'drop') phone.mirror('walk', a === 'stop' ? { x: 0, y: 0 } : DIR_VECTOR[a]!);
    if (swipe && a !== 'drop' && a !== demoWay.current) {
      const h = posOf(game.hiker);
      const x = 160 - (game.maze.cols * CELL) / 2 + (h.x + 0.5) * CELL;
      const y = Y0 + (h.y + 0.5) * CELL;
      phone.mark(a === 'stop' ? { kind: 'tap', x, y } : { kind: 'swipe', x, y, way: DIR_WAY[a]! });
    }
    if (a !== 'drop') demoWay.current = a;
  });

  // Counts sound only when they go up, never in a still (76, section 6).
  const pickedNow = Object.values(game.picked).reduce((a, b) => a + b, 0);
  const pickedHeard = useRef(pickedNow);
  useEffect(() => {
    if (wentUp(pickedHeard.current, pickedNow, still)) mgSfx('mg.point', { volume: 0.35 });
    pickedHeard.current = pickedNow;
  }, [pickedNow, still]);
  // A pass (theirs, or from someone else's picking) chimes in the bottom bar as the row turns PASSED.
  const passedCount = game.passed.length;
  const outOfTime = timeUp(game);
  useEffect(() => {
    if (outOfTime && !still) mgSfx('mg.timeUp');
  }, [outOfTime, still]);
  const carrying = game.carrying >= 0;
  useEffect(() => {
    if (carrying && !still) mgSfx('mg.heartGained');
  }, [carrying, still]);
  const lures = game.lures.length;
  const lureCount = useRef(lures);
  useEffect(() => {
    if (lures > lureCount.current) mgSfx('berryPatch.honeyDrop');
    lureCount.current = lures;
  }, [lures]);
  const noms = game.noms;
  const nomsHeard = useRef(noms);
  useEffect(() => {
    if (wentUp(nomsHeard.current, noms, still)) mgSfx('berryPatch.nom', { volume: 0.7 });
    nomsHeard.current = noms;
  }, [noms, still]);
  const caught = game.caught.length;
  const caughtHeard = useRef(caught);
  useEffect(() => {
    if (wentUp(caughtHeard.current, caught, still)) mgSfx('bear.roar');
    caughtHeard.current = caught;
  }, [caught, still]);
  // After a go ends (caught or a full basket) the next hiker starts over: a way still held keeps walking.
  // (Online also as it starts for everyone: nothing counts before.)
  const goes = caught + passedCount;
  const started = shared.on && all.time > 0;
  useEffect(() => {
    const way = held.current.at(-1);
    if ((goes > 0 || started) && way !== undefined) walk(way);
  }, [goes, started, walk]);

  const m = game.maze;
  const X0 = 160 - (m.cols * CELL) / 2;
  const name = who ? byId(who).name.toUpperCase() : '';
  const field = useMemo(() => <Field maze={m} x0={X0} />, [m, X0]);
  // Each berry in its hiker's color this frame: an animated party color moves (58, section 19).
  const colorNow = useMinigameColors(hikers);
  const colorOf = (id: string | undefined) => (id !== undefined ? colorNow[id] : undefined) ?? g(9);
  const startClock = clockFor(game.tier, game.turns.order.length);
  const word = (id: string) => {
    const row = rowOf(game, id);
    if (row !== 'now' && row !== 'waiting') return ROW[row];
    return `${ROW[row]} · ${Math.min(pickedBy(game, id), goal(game, id))} OF ${goal(game, id)}`;
  };
  // PASSED! over the row of a hiker someone else's picking filled, for a moment.
  const popped = (id: string) =>
    game.filled.some((f) => f.id === id && game.time - f.at < RC.passedPopSec) ? (
      <span className={styles.popAnchor}>
        <span className={styles.passedPop}>{WORDS.passedPop}</span>
      </span>
    ) : null;
  // Berries changing color as their hiker left the pool: they blink from the old color.
  const blinking = new Map<number, { from: string; at: number }>();
  for (const r of game.recolors)
    if (game.time - r.at < RC.blinkSec) for (const t of r.tiles) blinking.set(t, r);
  const berryColor = (k: number) => {
    const b = blinking.get(k);
    const old = b && !reduced && Math.floor((game.time - b.at) / RC.blinkFlipSec) % 2 === 0;
    return colorOf(old ? b.from : game.owner.get(k));
  };
  // A go that just ended (CAUGHT!, BASKET FULL!), then the hand-off; at the end, how it went.
  const recent = (at: number) => game.time - at < BANNER_SEC;
  const justEnded = recent(game.caughtAt)
    ? WORDS.caught
    : recent(game.passedAt)
      ? WORDS.full
      : null;
  const banner = game.won
    ? WORDS.won
    : timeUp(game)
      ? WORDS.timeUp
      : game.over && game.passed.length === 0
        ? WORDS.lost
        : (justEnded ?? (!game.over && who && !playing(game.turns) ? `${name}, YOUR TURN` : null));

  return (
    <GameShell
      ref={sceneRef}
      still={still}
      name={WORDS.name}
      tier={game.tier}
      meter={{
        label: WORDS.time(game.clock),
        value: game.clock / Math.max(1, startClock),
        live: !still && !game.over,
      }}
      hint={phone.on ? hintFor(BERRY_PATCH_PHONE, phone.choice) : WORDS.hint}
      banner={banner}
      hikers={hikers}
      word={word}
      active={game.over ? undefined : who}
      extra={popped}
      {...touch}
    >
      <Scene>
        <rect width={320} height={240} fill={g(6)} />
        <g>
          {field}
          <Creek maze={m} x0={X0} time={reduced ? 0 : game.time} />
          {[...game.berries].map((k) => (
            <circle
              key={k}
              cx={X0 + (xOf(m, k) + 0.5) * CELL}
              cy={Y0 + (yOf(m, k) + 0.5) * CELL}
              r={BP.berryR}
              fill={berryColor(k)}
              stroke={g(1)}
              strokeWidth={0.6}
            />
          ))}
          {[...game.honey].map((k) => (
            <HoneyPot key={k} x={X0 + (xOf(m, k) + 0.5) * CELL} y={Y0 + (yOf(m, k) + 0.5) * CELL} />
          ))}
          {game.lures.map((l) => (
            <Lure
              key={`${l.tile}-${l.from}`}
              x={X0 + (xOf(m, l.tile) + 0.5) * CELL}
              y={Y0 + (yOf(m, l.tile) + 0.5) * CELL}
            />
          ))}
          <Bears game={game} x0={X0} />
          {seatsOf(all)
            .filter((seat) => seat !== shownSeat)
            .map((seat) => (
              <g key={seat} opacity={SEE_THROUGH}>
                <Walker game={viewOf(all, seat)} hikers={hikers} x0={X0} reduced={reduced} />
              </g>
            ))}
          <Walker game={game} hikers={hikers} x0={X0} reduced={reduced} />
          <NomBubbles game={game} x0={X0} />
        </g>
      </Scene>
    </GameShell>
  );
}

/** The hiker who's out: walking, with the pot they carry, behind the tall grass they stand in. */
function Walker({
  game,
  hikers,
  x0,
  reduced,
}: {
  game: BerryPatchState;
  hikers: readonly MinigameHiker[];
  x0: number;
  reduced: boolean;
}) {
  const who = current(game.turns);
  const hiker = hikers.find((h) => h.id === who);
  if (!hiker || !playing(game.turns)) return null;
  const h = posOf(game.hiker);
  const hx = x0 + (h.x + 0.5) * CELL;
  const hy = Y0 + (h.y + 0.5) * CELL;
  // Tall grass in front of a hiker standing in it.
  const [gx, gy] = [Math.round(h.x), Math.round(h.y)];
  const safe = hidden(game) || (game.goStart > 0 && isFresh(game));
  return (
    <g>
      <HikerFigure
        hiker={hiker}
        x={hx}
        y={hy + CELL / 2 - 1}
        scale={0.8}
        pose={
          game.hiker.dir === null
            ? 'stand'
            : reduced || Math.floor(game.time * 8) % 2
              ? 'walk1'
              : 'walk2'
        }
        flip={game.hiker.dir === 3}
        opacity={safe ? 0.45 : 1}
      />
      {game.carrying >= 0 && <HoneyPot x={hx + 5} y={hy - 2} size={0.6} />}
      {groundAt(game.maze, gx, gy) === 'grass' && (
        <Blades x={x0 + gx * CELL} y={Y0 + gy * CELL} front />
      )}
    </g>
  );
}

// ── The patch (drawn once a maze) ────────────────────────────────────────────

/** The ground: the dirt path, round hedge bushes, tall grass, the bridges and the den's hollow log. */
function Field({ maze: m, x0 }: { maze: Maze; x0: number }) {
  const out: ReactNode[] = [];
  for (let k = 0; k < m.ground.length; k++) {
    const x = x0 + xOf(m, k) * CELL;
    const y = Y0 + yOf(m, k) * CELL;
    const ground = m.ground[k];
    if (ground === 'hedge') out.push(<Bush key={k} x={x} y={y} tile={k} />);
    else if (ground === 'grass') out.push(<Blades key={k} x={x} y={y} />);
    else if (ground === 'bridge') {
      const acrossX = groundAt(m, xOf(m, k), yOf(m, k) - 1) === 'creek';
      out.push(<Bridge key={k} x={x} y={y} acrossX={acrossX} />);
    }
  }
  return (
    <g shapeRendering="geometricPrecision">
      <rect width={320} height={240} fill={g(6)} />
      {out}
      <Den maze={m} x0={x0} />
    </g>
  );
}

/** A round hedge bush; some have berries peeking out. */
function Bush({ x, y, tile }: { x: number; y: number; tile: number }) {
  const berries = hash(tile) < 0.4 ? (hash(tile, 1) < 0.5 ? 1 : 2) : 0;
  return (
    <g>
      <rect
        x={x + 0.4}
        y={y + 0.4}
        width={CELL - 0.8}
        height={CELL - 0.8}
        rx={4}
        fill={g(2)}
        stroke={g(1)}
        strokeWidth={0.8}
      />
      <ellipse cx={x + 4.5} cy={y + 3.5} rx={2.6} ry={1.9} fill={g(3)} />
      {Array.from({ length: berries }, (_, i) => (
        <circle
          key={i}
          cx={x + 4 + hash(tile, 2 + i) * 5}
          cy={y + 5 + hash(tile, 4 + i) * 4}
          r={0.9}
          fill={g(9)}
        />
      ))}
    </g>
  );
}

/** Tall grass: blades on a darker patch (or just the blades, over a hiker standing in it). */
function Blades({ x, y, front = false }: { x: number; y: number; front?: boolean }) {
  const blades = [0, 1, 2, 3].map(
    (i) =>
      `M${x + 1.5 + i * 3} ${y + CELL}L${x + 2.5 + i * 3} ${y + (front ? 6 : 3) + (i % 2) * 2}`,
  );
  return (
    <g>
      {!front && <rect x={x} y={y} width={CELL} height={CELL} fill={g(5)} />}
      <path d={blades.join('')} stroke={g(3)} strokeWidth={1} fill="none" />
    </g>
  );
}

/** A log bridge over the creek: planks across the way it's walked. */
function Bridge({ x, y, acrossX }: { x: number; y: number; acrossX: boolean }) {
  const lines = [1, 2, 3].map((i) =>
    acrossX ? `M${x + i * 3} ${y + 2}v8` : `M${x + 2} ${y + i * 3}h8`,
  );
  return (
    <g>
      <rect x={x} y={y} width={CELL} height={CELL} fill={g(4)} />
      <rect
        x={acrossX ? x : x + 2}
        y={acrossX ? y + 2 : y}
        width={acrossX ? CELL : 8}
        height={acrossX ? 8 : CELL}
        fill={g(3)}
        stroke={g(1)}
        strokeWidth={0.6}
      />
      <path d={lines.join('')} stroke={g(2)} strokeWidth={0.8} />
    </g>
  );
}

/** The den: a hollow log lying across the middle, open at the end the bears come out of. */
function Den({ maze: m, x0 }: { maze: Maze; x0: number }) {
  const xs = m.den.map((k) => xOf(m, k));
  const left = x0 + Math.min(...xs) * CELL;
  const width = (Math.max(...xs) - Math.min(...xs) + 1) * CELL;
  const y = Y0 + yOf(m, m.den[0]!) * CELL;
  const doorLeft = xOf(m, m.door) < Math.min(...xs);
  const holeX = doorLeft ? left + 3.5 : left + width - 3.5;
  const endX = doorLeft ? left + width - 3 : left + 3;
  return (
    <g>
      <rect
        x={left - 1}
        y={y + 1}
        width={width + 2}
        height={CELL - 2}
        rx={4.5}
        fill={g(3)}
        stroke={g(1)}
        strokeWidth={0.8}
      />
      <path
        d={`M${left + 6} ${y + 4}h${width - 14}M${left + 9} ${y + 8}h${width - 16}`}
        stroke={g(2)}
        strokeWidth={0.8}
      />
      <ellipse
        cx={endX}
        cy={y + CELL / 2}
        rx={2.2}
        ry={4}
        fill={g(5)}
        stroke={g(2)}
        strokeWidth={0.6}
      />
      <ellipse cx={holeX} cy={y + CELL / 2} rx={3} ry={4.2} fill={g(4)} />
      <ellipse cx={holeX} cy={y + CELL / 2} rx={2.1} ry={3.3} fill={g(0)} />
    </g>
  );
}

/** The creek, its ripples drifting downstream. */
function Creek({ maze: m, x0, time }: { maze: Maze; x0: number; time: number }) {
  const drift = Math.floor(time * 4);
  const tiles: ReactNode[] = [];
  m.ground.forEach((ground, k) => {
    if (ground !== 'creek') return;
    const x = x0 + xOf(m, k) * CELL;
    const y = Y0 + yOf(m, k) * CELL;
    const r = yOf(m, k) + xOf(m, k);
    tiles.push(
      <g key={k}>
        <rect x={x} y={y} width={CELL} height={CELL} fill={g(4)} />
        {[0, 4, 8].map((i) => (
          <rect
            key={i}
            x={x + i}
            y={y + ((i * 3 + r + drift) % CELL)}
            width={3}
            height={1}
            fill={g(7)}
          />
        ))}
      </g>,
    );
  });
  return <g>{tiles}</g>;
}

/** A honey pot. */
function HoneyPot({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <ellipse cx={0} cy={0.6} rx={4} ry={4.4} fill={g(8)} stroke={g(1)} strokeWidth={0.8} />
      <rect x={-3} y={-4.6} width={6} height={2} rx={0.6} fill={g(2)} />
      <rect x={-1.6} y={0} width={3.2} height={2} fill={g(5)} />
    </g>
  );
}

/** A honey pot dropped as a lure: tipped over in a puddle of honey. */
function Lure({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <ellipse cx={x + 1} cy={y + 2.5} rx={5.5} ry={2.5} fill={g(8)} opacity={0.8} />
      <g transform={`rotate(70 ${x} ${y})`}>
        <HoneyPot x={x} y={y} size={0.8} />
      </g>
    </g>
  );
}

// ── The bears ────────────────────────────────────────────────────────────────

/** Each bear its own way: size, color, a pale snout, the mask. */
const LOOK: Readonly<Record<BearKind, { size: number; body: number; snout: number }>> = {
  big: { size: 1, body: 1, snout: 3 },
  cub: { size: 0.72, body: 2, snout: 5 },
  grizzly: { size: 1.15, body: 0, snout: 7 },
  black: { size: 0.95, body: 1, snout: 4 },
};

function BearSprite({
  kind,
  x,
  y,
  size = 1,
}: {
  kind: BearKind;
  x: number;
  y: number;
  size?: number;
}) {
  const look = LOOK[kind];
  const body = g(look.body);
  return (
    <g transform={`translate(${x} ${y}) scale(${look.size * size})`}>
      {kind === 'grizzly' && <ellipse cx={0} cy={-4.8} rx={3.4} ry={1.8} fill={body} />}
      <circle cx={-3.8} cy={-4.2} r={2.2} fill={body} stroke={g(0)} strokeWidth={0.5} />
      <circle cx={3.8} cy={-4.2} r={2.2} fill={body} stroke={g(0)} strokeWidth={0.5} />
      <circle cx={-3.8} cy={-4.2} r={0.9} fill={g(4)} />
      <circle cx={3.8} cy={-4.2} r={0.9} fill={g(4)} />
      <ellipse cx={0} cy={0} rx={5.3} ry={5} fill={body} stroke={g(0)} strokeWidth={0.6} />
      {kind === 'black' && <rect x={-4.3} y={-2.3} width={8.6} height={2.6} rx={1.2} fill={g(6)} />}
      <circle
        cx={-1.9}
        cy={-1}
        r={kind === 'cub' ? 1.1 : 0.85}
        fill={kind === 'black' ? g(0) : g(9)}
      />
      <circle
        cx={1.9}
        cy={-1}
        r={kind === 'cub' ? 1.1 : 0.85}
        fill={kind === 'black' ? g(0) : g(9)}
      />
      <ellipse
        cx={0}
        cy={2}
        rx={kind === 'grizzly' ? 2.6 : 2}
        ry={kind === 'grizzly' ? 1.7 : 1.3}
        fill={g(look.snout)}
      />
      <ellipse cx={0} cy={1.4} rx={0.9} ry={0.6} fill={g(0)} />
    </g>
  );
}

/** Where each bear is drawn: waiting ones sit along the log; ones at the same lure gather round it. */
function bearSpots(
  game: BerryPatchState,
  x0: number,
): { bear: Bear; x: number; y: number; size: number }[] {
  const m = game.maze;
  const waiting = game.bears.filter((b) => !b.out && b.dir === null);
  const xs = m.den.map((k) => xOf(m, k));
  const logMid = x0 + ((Math.min(...xs) + Math.max(...xs)) / 2 + 0.5) * CELL;
  const logY = Y0 + (yOf(m, m.den[0]!) + 0.5) * CELL;
  return game.bears.map((b) => {
    const wait = waiting.indexOf(b);
    if (wait >= 0)
      return { bear: b, x: logMid + (wait - (waiting.length - 1) / 2) * 8, y: logY - 1, size: 0.8 };
    const p = posOf(b);
    let x = x0 + (p.x + 0.5) * CELL;
    let y = Y0 + (p.y + 0.5) * CELL;
    if (b.eating === 'lure') {
      // In a ring round the pot (left and right for two, the corners for four), the pot showing.
      const group = game.bears.filter((o) => o.eating === 'lure' && o.x === b.x && o.y === b.y);
      const a = Math.PI / 2 + ((group.indexOf(b) + 0.5) / group.length) * Math.PI * 2;
      x += Math.cos(a) * 9;
      y += Math.sin(a) * 7;
      return { bear: b, x, y, size: 0.8 };
    }
    return { bear: b, x, y, size: 1 };
  });
}

function Bears({ game, x0 }: { game: BerryPatchState; x0: number }) {
  return (
    <g>
      {bearSpots(game, x0).map(({ bear, x, y, size }, i) => (
        <BearSprite key={i} kind={bear.kind} x={x} y={y} size={size} />
      ))}
    </g>
  );
}

/** NOM over every bear eating (berries or honey). */
function NomBubbles({ game, x0 }: { game: BerryPatchState; x0: number }) {
  const eating = bearSpots(game, x0).filter(({ bear }) => bear.eating !== null);
  // One bubble a lure, however many bears share it.
  const shown = eating.filter(
    ({ bear }, i) =>
      bear.eating === 'berries' ||
      eating.findIndex(
        (o) => o.bear.eating === 'lure' && o.bear.x === bear.x && o.bear.y === bear.y,
      ) === i,
  );
  return (
    <g>
      {shown.map(({ bear }, i) => {
        const x = x0 + (bear.x + 0.5) * CELL;
        const y = Y0 + (bear.y + 0.5) * CELL - (bear.eating === 'lure' ? 18 : 11);
        return (
          <g key={i}>
            <rect
              x={x - 9}
              y={y - 5}
              width={18}
              height={8}
              rx={2}
              fill={g(9)}
              stroke={g(2)}
              strokeWidth={0.6}
            />
            <text
              x={x}
              y={y + 1.3}
              fontSize={5}
              textAnchor="middle"
              fill={g(1)}
              fontFamily="var(--font-pixel)"
            >
              {WORDS.nom}
            </text>
          </g>
        );
      })}
    </g>
  );
}
