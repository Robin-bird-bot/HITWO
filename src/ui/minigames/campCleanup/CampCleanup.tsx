/**
 * Camp Cleanup on the GPS (docs/design/21-minigames-dodge-camp.md, section 4;
 * mockups 30-camp-cleanup.png and 30b-camp-cleanup-crash.png), in scene
 * units (320 × 240): the campsite grid, the line of hikers and their bags,
 * the trash in each hiker's color, the obstacles, and a bottom bar with each
 * hiker's bags out of the quota.
 *
 * Turning: the arrow keys or WASD, a swipe, or a tap on a side of the head.
 * On a phone (60-phone-controls.md, section 8): a swipe on the game.
 *
 * Pass and play (72-pass-and-play.md, sections 7.3 and 7.4): the time bar is
 * cut into the players' parts; the part's hikers lead the bottom bar and the
 * other player's wait after them, dimmed. A player's hikers count
 * together: the words show the player's bags of their quota, and the squares
 * fill in line order.
 *
 * Online (88-minigames-online.md, section 2): every player steers a line of
 * their own hikers on a bigger board, scaled to fit. The others' are
 * see-through, under this player's; the marks and words are this player's.
 */
import { useRef, type ReactNode } from 'react';
import { asset } from '../../../config/assets';
import { BALANCE } from '../../../config/balance';
import {
  CAMP_CLEANUP_RULES,
  hasEnough,
  newCampCleanup,
  quotaOf,
  result,
  STEP,
  teamBags,
  teamOf,
  tick,
  viewOf,
  viewWith,
  type CampCleanupOptions,
  type CampCleanupState,
  type Dir,
} from '../../../minigames/campCleanup/logic';
import { TIER_LABELS, type MinigameSettings } from '../../../minigames/types';
import { useTinted } from '../dodge/tint';
import { useLaneInput } from '../lanes/useLaneInput';
import { usePhoneInput } from '../phone';
import { usePhoneHintLine, usePlayerTouch, way4 } from '../phone/playTouch';
import { CAMP_CLEANUP_PHONE } from './phoneCampCleanup';
import { Bar } from '../Bar';
import { PixelScreen } from '../PixelScreen';
import { pickOf, tierOf, type PuzzleRunProps } from '../puzzleProps';
import { useClockTicks, useFrameSounds, type FrameSound } from '../sound';
import { litKey, useLitArt } from '../tintArt';
import ui from '../gpsUi.module.css';
import hud from '../hud.module.css';
import q from '../quick/Quick.module.css';
import { TurnBar } from '../quick/TurnBar';
import { useFixedLoop, useReportOnce } from '../quick/useQuick';
import styles from './CampCleanup.module.css';
import { slowerShare } from '../../../minigames/popups/common';
import { prepNumber } from '../../../minigames/prepare';
import { campCleanupBot } from '../../../minigames/campCleanup/bot';
import { useDemoBot, useDemoMode } from '../demo';
import { inPart, partFirst, resumeRun } from '../../../minigames/coop';
import { useCoopOwners, useCoopWait } from '../coopPlay';
import { CoopTimerBar } from '../CoopTimerBar';
import { speedOf } from '../../../minigames/customMods';
import { SEE_THROUGH, useSeats } from '../onlinePlay';
import { useSeatBots, useShared } from '../useShared';
import { useFed } from '../fed';

const C = BALANCE.minigames.campCleanup;
const file = (f: string) => `minigames/camp-cleanup/${f}`;
const LIT = [
  'trash-can.png',
  'trash-bottle.png',
  'trash-wrapper.png',
  'trash-core.png',
  'bag.png',
].map(file);
const num = (v: unknown): number | 'auto' => (typeof v === 'number' ? v : 'auto');

/** The game's options from the testing tab's settings (and, later, Prepare). */
function campOptions(settings: MinigameSettings): CampCleanupOptions {
  const obstacles = pickOf(settings, 'obstacles');
  return {
    tier: tierOf(settings),
    timeSec: num(settings.time),
    quota: num(settings.bags),
    speed: num(settings.speed),
    obstacles: obstacles === 'on' || obstacles === 'off' ? obstacles : 'auto',
    // Prepare (20-challenge-popup.md, section 7).
    extraSec: prepNumber(settings, 'prep.extraSec'),
    slower: slowerShare(prepNumber(settings, 'prep.slower')),
    fewerBags: prepNumber(settings, 'prep.fewerBags'),
    fewerObstacles: prepNumber(settings, 'prep.fewerObstacles'),
  };
}

/**
 * The grid's top-left in scene units: smaller grids (higher tiers) sit in
 * the middle of the biggest one's space (26-fixes-and-wyatt-trees.md, section 2).
 */
const gridAt = (s: Pick<CampCleanupState, 'cols' | 'rows'>) => ({
  x: C.at.x + ((C.cols - s.cols) * C.cell) / 2,
  y: C.at.y + ((C.rows - s.rows) * C.cell) / 2,
});

/** The middle of that space: online the bigger board shrinks toward it to fit. */
const MIDDLE = { x: C.at.x + (C.cols * C.cell) / 2, y: C.at.y + (C.rows * C.cell) / 2 };

/** The little triangle pointing a way out of the head. */
const ARROW: Readonly<Record<Dir, string>> = {
  up: '0,4 2,0 4,4',
  down: '0,0 2,4 4,0',
  left: '4,0 0,2 4,4',
  right: '0,0 4,2 0,4',
};

export function CampCleanup({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const coopOwners = useCoopOwners();
  const seats = useSeats();
  const [all, setGame] = useFed<CampCleanupState>('all', () =>
    newCampCleanup(
      // Pass and play (72, section 7.3): the time split between the players.
      {
        ...campOptions(settings),
        ...(coopOwners ? { coop: coopOwners } : {}),
        ...(seats ? { seats } : {}),
      },
      hikers.map((h) => h.id),
      seed,
    ),
  );
  const shared = useShared(all, setGame, CAMP_CLEANUP_RULES, speedOf(settings));
  // The game as this player has it (one who's only looking on: as the first player does).
  const own = all.lines?.[shared.me] ? shared.me : Number(Object.keys(all.lines ?? {})[0] ?? 0);
  const game = viewOf(all, own);
  const others = Object.keys(all.lines ?? {})
    .filter((seat) => Number(seat) !== own)
    .map((seat) => viewOf(all, Number(seat)));
  // Pass and play: a new part stands still until the handoff's CONTINUE (and its 3-2-1).
  useCoopWait(game.coop, () => setGame((g) => (g.coop ? { ...g, coop: resumeRun(g.coop) } : g)));
  // Where a cell's top-left is in scene units.
  const at = gridAt(game);
  const cellX = (x: number) => at.x + x * C.cell;
  const cellY = (y: number) => at.y + y * C.cell;
  /** How much the board shrinks to fit. */
  const fit = (game.cell ?? C.cell) / C.cell;
  const sceneRef = useRef<HTMLDivElement>(null);
  const byId = (id: string) => hikers.find((h) => h.id === id)!;
  const colors = hikers.map((h) => h.color);
  const lit = useLitArt(LIT, colors);
  const people = useTinted(colors);
  const running = !still && !game.over && (!all.lines || own === shared.me);
  const demo = useDemoMode();
  useFixedLoop(running && !shared.on, setGame, tick);
  useReportOnce(all, still, onDone, result);

  // Sounds: a plastic crinkle for each pickup, a tumble when the line crashes.
  useFrameSounds(game, (a, b) => {
    const out: FrameSound[] = [];
    if (b.lastPickup && b.lastPickup.at !== a.lastPickup?.at) out.push('cleanup.pick');
    if (b.lastCrash && b.lastCrash.at !== a.lastCrash?.at) out.push('cleanup.crash');
    return out;
  });
  useClockTicks(game.timeLeft, running);

  const head = game.snake[0];
  const steer = (d: Dir) => shared.act({ turn: d });
  const input = useLaneInput({
    enabled: running && !demo,
    sceneRef,
    anchor: () =>
      head
        ? {
            x: MIDDLE.x + (cellX(head.x) + C.cell / 2 - MIDDLE.x) * fit,
            y: MIDDLE.y + (cellY(head.y) + C.cell / 2 - MIDDLE.y) * fit,
          }
        : { x: 160, y: 112 },
    onDir: steer,
  });

  // Phone mode: a swipe on the game turns the line.
  const phone = usePhoneInput(CAMP_CLEANUP_PHONE);
  const touch = usePlayerTouch(sceneRef, phone, running, {
    onSwipe: (way) => {
      const d = way4(way);
      if (d) steer(d);
    },
  });

  const litArt = (f: string, color: string) => lit[litKey(file(f), color)] ?? asset(file(f));
  const colorOf = (id: string) => byId(id)?.color ?? '#d3dfaf';
  // (Each hiker's bags are on their own player's line.)
  const done = (id: string) => hasEnough(viewWith(all, id), id);
  // Pass and play: the other player's hikers wait, dimmed, after the part's (72, section 7.3).
  const run = game.coop;
  const waiting = (id: string) => !inPart(run, id);
  // A hiker's own squares: a player's hikers fill theirs in line order (the last one takes any extra).
  const ownBags = (id: string) => {
    const line = viewWith(all, id);
    const team = teamOf(line, id);
    const k = team.indexOf(id);
    const n = teamBags(line, id) - k * game.quota;
    return Math.max(0, k < team.length - 1 ? Math.min(game.quota, n) : n);
  };

  // The crash: the line blinks, the bags that fell tumble and fade.
  const sinceCrash = game.lastCrash ? game.time - game.lastCrash.at : Infinity;
  const lostWord = game.lastCrash && sinceCrash < 1.4 ? game.lastCrash.lost.length : 0;
  // While waiting after a crash: arrows on every open way out of the head.
  const openWays =
    game.phase === 'wait' && head
      ? (Object.keys(STEP) as Dir[]).filter((d) => {
          const x = head.x + STEP[d].x;
          const y = head.y + STEP[d].y;
          if (x < 0 || y < 0 || x >= game.cols || y >= game.rows) return false;
          if (game.snake.some((g) => g.x === x && g.y === y)) return false;
          return !game.obstacles.some(
            (o) => x >= o.x && x < o.x + o.w && y >= o.y && y < o.y + o.h,
          );
        })
      : [];
  const ahead: Dir[] = game.phase === 'run' && head ? [game.queue[0] ?? game.dir] : openWays;
  const pickFresh =
    game.lastPickup && game.time - game.lastPickup.at < 0.6 ? game.lastPickup : null;

  // The hint names no key: the same words on a phone, in the left strip.
  const hintText =
    game.phase === 'crash' || game.phase === 'wait'
      ? 'CRASH! BAGS FELL OFF THE END. PICK A WAY.'
      : game.countdown !== null
        ? 'EVERYONE HAS ENOUGH. KEEP IT UP UNTIL THE COUNTDOWN ENDS.'
        : 'STEER THE LINE. GRAB TRASH IN YOUR COLOR: EACH ONE ADDS A BAG BEHIND.';
  const hint = usePhoneHintLine(phone, hintText, hintText);

  // The pop-up's demo: the bot turns through the same handler.
  useDemoBot(demo && running, game, campCleanupBot, steer);
  // Online, it also steers for someone who's gone.
  useSeatBots(shared, all, all.over, (g, seat, mem, rng) => {
    const d = g.lines?.[seat] ? campCleanupBot(viewOf(g, seat), mem, rng) : null;
    return d ? { turn: d } : null;
  });
  /** A line of hikers, blinking in a crash, and the bags that fell off it. */
  const lineArt = (line: CampCleanupState): ReactNode => {
    const since = line.lastCrash ? line.time - line.lastCrash.at : Infinity;
    const blinking = line.phase === 'crash' && Math.floor(since / 0.12) % 2 === 1;
    const tumble = Math.min(1, since / (C.crashSec + 0.4));
    return (
      <>
        {/* The line: the hikers in dark squares, then their bags. */}
        {!blinking &&
          line.snake.map((g, k) =>
            g.kind === 'hiker' ? (
              <span
                key={`s${k}`}
                className={styles.hikerCell}
                style={{ left: cellX(g.x) + 0.5, top: cellY(g.y) + 0.5 }}
              >
                <img
                  className={ui.sprite}
                  src={people[colorOf(g.owner)] ?? asset('minigames/dodge/person.png')}
                  alt=""
                  draggable={false}
                />
              </span>
            ) : (
              <img
                key={`s${k}`}
                className={`${ui.sprite} ${styles.cellThing}`}
                src={litArt('bag.png', colorOf(g.owner))}
                alt=""
                draggable={false}
                style={{ left: cellX(g.x) + 1, top: cellY(g.y) + 1 }}
              />
            ),
          )}

        {/* The bags that fell off in the last crash, tumbling and fading. */}
        {line.lastCrash &&
          tumble < 1 &&
          line.lastCrash.lost.map((g, k) => (
            <img
              key={`l${k}`}
              className={`${ui.sprite} ${styles.cellThing}`}
              src={litArt('bag.png', colorOf(g.owner))}
              alt=""
              draggable={false}
              style={{
                left: cellX(g.x) + 1 + (k % 2 ? 1 : -1) * tumble * 4,
                top: cellY(g.y) + 1 - Math.sin(tumble * Math.PI) * 5 + tumble * 3,
                opacity: 1 - tumble,
                transform: `rotate(${(k % 2 ? 1 : -1) * tumble * 120}deg)`,
              }}
            />
          ))}
      </>
    );
  };

  return (
    <PixelScreen measure={!still}>
      <div
        ref={sceneRef}
        className={`${q.play} ${styles.play}`}
        {...(phone.on
          ? touch
          : { onPointerDown: input.onPointerDown, onPointerUp: input.onPointerUp })}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div
          {...(fit === 1
            ? {}
            : {
                className: styles.fitted,
                style: {
                  transform: `scale(${fit})`,
                  transformOrigin: `${MIDDLE.x}px ${MIDDLE.y}px`,
                },
              })}
        >
          <Ground game={game} at={at} />

          {game.obstacles.map((o, k) => (
            <img
              key={`o${k}`}
              className={`${ui.sprite} ${styles.thing}`}
              src={asset(file(`obstacle-${o.kind}.png`))}
              alt=""
              draggable={false}
              style={{
                left: cellX(o.x),
                top: cellY(o.y),
                width: o.w * C.cell,
                height: o.h * C.cell,
              }}
            />
          ))}

          {game.trash.map((t) => (
            <span
              key={`t${t.owner}`}
              className={styles.cellThing}
              style={{ left: cellX(t.x) + 1, top: cellY(t.y) + 1 }}
            >
              <img
                className={ui.sprite}
                src={litArt(`trash-${t.kind}.png`, colorOf(t.owner))}
                alt=""
                draggable={false}
              />
              {/* Once that hiker has their quota, a check mark. */}
              {done(t.owner) && (
                <svg className={styles.check} viewBox="0 0 5 5">
                  <polyline points="0.8,2.6 2,3.8 4.2,1.2" />
                </svg>
              )}
            </span>
          ))}

          {others.map((g) => (
            <div key={g.order[0]} style={{ opacity: SEE_THROUGH }}>
              {lineArt(g)}
            </div>
          ))}
          {lineArt(game)}

          {/* The red mark where the head hit. */}
          {head && game.phase === 'crash' && (
            <span
              className={styles.hit}
              style={
                game.dir === 'left' || game.dir === 'right'
                  ? {
                      left: cellX(head.x) + (game.dir === 'right' ? C.cell : -1),
                      top: cellY(head.y) - 0.5,
                      width: 1,
                      height: C.cell + 1,
                    }
                  : {
                      left: cellX(head.x) - 0.5,
                      top: cellY(head.y) + (game.dir === 'down' ? C.cell : -1),
                      width: C.cell + 1,
                      height: 1,
                    }
              }
            />
          )}

          {/* Which way the head is going (or, after a crash, the open ways). */}
          {head &&
            !game.over &&
            (game.phase !== 'wait' || Math.floor(game.time / 0.25) % 2 === 0) &&
            ahead.map((d) => (
              <svg
                key={d}
                className={styles.arrow}
                viewBox="0 0 4 4"
                style={{
                  left: cellX(head.x) + C.cell / 2 - 2 + STEP[d].x * (C.cell * 0.5 + 3),
                  top: cellY(head.y) + C.cell / 2 - 2 + STEP[d].y * (C.cell * 0.5 + 3),
                }}
              >
                <polygon points={ARROW[d]} />
              </svg>
            ))}

          {lostWord > 0 && head && (
            <span
              className={q.word}
              style={{
                left: cellX(head.x) + C.cell / 2,
                top: Math.max(34, cellY(head.y) - 8),
                fontSize: 4.5 / fit,
              }}
            >
              −{lostWord} {lostWord === 1 ? 'BAG' : 'BAGS'}
            </span>
          )}
          {pickFresh && (
            <span
              className={q.word}
              style={{
                left: cellX(pickFresh.x) + C.cell / 2,
                top: cellY(pickFresh.y) - 3 - (game.time - pickFresh.at) * 8,
                color: colorOf(pickFresh.owner),
                fontSize: 4.5 / fit,
              }}
            >
              +1
            </span>
          )}
        </div>

        {/* Everyone has enough: the countdown to passing (mockup 58). */}
        {game.countdown !== null && !game.over && (
          <div className={`${ui.box} ${styles.countdown}`} role="status">
            <span>EVERYONE HAS ENOUGH</span>
            <span className={styles.countdownNumber}>{Math.ceil(game.countdown)}</span>
            <span className={styles.countdownWarn}>DON’T CRASH…</span>
          </div>
        )}

        {hint.inScene && <p className={`${ui.muted} ${q.hint} ${styles.hint}`}>{hint.text}</p>}

        {/* The top HUD: the time left. */}
        <div className={`${ui.box} ${hud.name}`}>CAMP CLEANUP</div>
        {run && run.parts.length > 1 ? (
          // Pass and play: cut into the players' parts, filling as it goes, no seconds (72, section 7.3).
          <div className={`${ui.box} ${hud.meter}`}>
            <span>{game.over ? 'DONE' : 'TIME'}</span>
            <CoopTimerBar run={run} at={game.timeSec - game.timeLeft} />
          </div>
        ) : (
          <div className={`${ui.box} ${hud.meter}`}>
            <span>{game.over ? 'DONE' : `TIME ${Math.ceil(game.timeLeft)}S`}</span>
            <Bar value={game.timeLeft / game.timeSec} live />
          </div>
        )}
        <div className={`${ui.box} ${hud.tier}`}>TIER {TIER_LABELS[game.tier]}</div>

        <TurnBar
          hikers={[...partFirst(run, game.order), ...others.flatMap((g) => g.order)].map(byId)}
          waiting={waiting}
          word={(id) => {
            if (game.over) return done(id) ? 'PASSED' : 'FAILED';
            const line = viewWith(all, id);
            return done(id) ? 'DONE' : `${teamBags(line, id)} OF ${quotaOf(line, id)}`;
          }}
          extra={(id) => {
            const n = ownBags(id);
            return (
              <span className={styles.bags} aria-label={`${n} of ${game.quota} bags`}>
                {Array.from(
                  { length: Math.max(game.quota, Math.min(n, game.quota + 3)) },
                  (_, k) => (
                    <span
                      key={k}
                      data-on={k < n || undefined}
                      data-extra={k >= game.quota || undefined}
                      style={k < n ? { background: colorOf(id) } : undefined}
                    />
                  ),
                )}
              </span>
            );
          }}
        />
      </div>
    </PixelScreen>
  );
}

/** The campsite's floor: the picture, or on a board bigger than it, the picture repeated (its checks meet every 2 cells). */
function Ground({ game, at }: { game: CampCleanupState; at: { x: number; y: number } }) {
  const box = {
    left: at.x,
    top: at.y,
    width: game.cols * C.cell,
    height: game.rows * C.cell,
  };
  const src = asset(file('ground.png'));
  if (game.cols <= C.cols && game.rows <= C.rows)
    return (
      <img
        className={`${ui.sprite} ${styles.ground}`}
        src={src}
        alt=""
        draggable={false}
        style={box}
      />
    );
  const across = (C.cols - (C.cols % 2)) * C.cell;
  return (
    <span
      className={styles.ground}
      style={{
        ...box,
        background: `url("${src}") 0 0 repeat-y, url("${src}") ${across}px 0 repeat-y`,
      }}
    />
  );
}
