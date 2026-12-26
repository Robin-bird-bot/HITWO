/**
 * Fallen Branch on the GPS (docs/design/30-quick-minigames.md, section 3; as
 * a team since 59-injuries-slots-and-black-diamond.md, section 6; mock-up
 * docs/mockups/dec10/fallen-branch-team.png), in scene units (320 × 240):
 *
 * - The log being sawn, end-on in the middle: rings, its knots, the bark
 *   ringed in its hiker's color under a `{NAME}'S LOG` tag; the saw across it
 *   and the cut growing down from the top. The next log waits on the right
 *   (`NEXT: {NAME}`); a cut log rolls off to the left as the next rolls in.
 * - TEMPO above runs from TOO SLOW to TOO FAST, the right tempo lit, and the
 *   needle gliding to the rhythm with a short trail. Past the fast end, a
 *   hatched red cap where the saw BINDS.
 * - A and D either side (◀ and ▶ on a phone); the one to press next is lit. The time bar on top
 *   is the party's one clock.
 *
 * On a phone (60-phone-controls.md, section 8.8): ◀ SAW and SAW ▶ in the
 * strips (they press A and D), or a swipe back and forth anywhere: each
 * change of direction is a stroke (`sawSwipe`).
 *
 * Online (88-minigames-online.md, section 2) two players share a saw: each
 * has a handle in their color, and any press or swipe is their own pull. A
 * second saw (3 or 4 players) works on a small see-through copy on the left.
 */
import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { BALANCE } from '../../../config/balance';
import { speedOf } from '../../../minigames/customMods';
import { fallenBranchBot, fallenBranchSeatBot } from '../../../minigames/fallenBranch/bot';
import {
  FALLEN_BRANCH_RULES,
  knotNow,
  newFallenBranch,
  nextUp,
  result,
  sawOf,
  sawyer,
  tempoTarget,
  tick,
  viewOf,
  zoneNow,
  type FallenBranchState,
  type Saw,
  type SawKey,
} from '../../../minigames/fallenBranch/logic';
import { g } from '../../../minigames/greens';
import { prepNumber } from '../../../minigames/prepare';
import { TIER_LABELS } from '../../../minigames/types';
import { useReducedMotion } from '../../app/useReducedMotion';
import { Bar } from '../Bar';
import { useDemoBot, useDemoMode } from '../demo';
import { useCountingIn } from '../gameClock';
import { SEE_THROUGH, useOnlinePlay, useSeats } from '../onlinePlay';
import { usePhoneInput } from '../phone';
import { usePhoneHintLine } from '../phone/playTouch';
import { PixelScreen } from '../PixelScreen';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { toScene } from '../sceneCoords';
import { useClockTicks, useFrameSounds, type FrameSound } from '../sound';
import { useMinigameColors } from '../useMinigameColor';
import { useSeatBots, useShared } from '../useShared';
import ui from '../gpsUi.module.css';
import hud from '../hud.module.css';
import styles from './FallenBranch.module.css';
import { Tri } from '../../icons/Tri';
import {
  FALLEN_BRANCH_PHONE,
  FALLEN_BRANCH_PHONES,
  sawSwipe,
  sawSwipeAt,
  type SawSwipe,
} from './phoneQuick';
import q from './Quick.module.css';
import { TurnBar } from './TurnBar';
import { useFixedLoop, useKeys, useReportOnce } from './useQuick';
import { useFed } from '../fed';

const FB = BALANCE.minigames.fallenBranch;

/** Where the logs sit: the one being sawn, the next one, and the last one cut. */
const NOW = { x: 146, y: 142, r: 44 };
const NEXT = { x: 276, y: 150, r: 20 };
const GONE = { x: 34, y: 168, r: 17 };
/** Online: the other saw's log. */
const OTHER = { x: 38, y: 104, r: 16 };
/** Off the screen: where the next-but-one rolls in from, and an old cut log rolls off to. */
const IN = { x: 350, y: 150, r: 20 };
const OUT = { x: -30, y: 168, r: 17 };
const TOP = NOW.y - NOW.r + 3;
const DEPTH = NOW.r * 2 - 6;
/** The saw: a handle each side of the log, this far out from its middle. */
const SAW = {
  left: 82,
  right: 84,
}; /** The needle's trail: marks where it was this long ago, each no farther than `step` × its place. */
const TRAIL = { agoSec: [0.015, 0.03, 0.045], step: 0.025 } as const;

/** Where a tempo sits on the TEMPO bar: 0 at TOO SLOW, 1 at TOO FAST. */
const along = (sec: number) =>
  Math.max(
    0,
    Math.min(1, (FB.tempoBar.slowest - sec) / (FB.tempoBar.slowest - FB.tempoBar.fastest)),
  );

/** The needle's recent places, behind it as it glides (none while it's still). */
function trailOf(needle: number, target: number): number[] {
  const gap = needle - target;
  if (Math.abs(gap) < 0.002) return [];
  const rate = target < needle ? FB.glide.toFast : FB.glide.toSlow;
  return TRAIL.agoSec.map((ago, k) => {
    const back = Math.min(Math.abs(gap) * rate * ago, TRAIL.step * (k + 1));
    return needle + Math.sign(gap) * back;
  });
}

interface Spot {
  x: number;
  y: number;
  r: number;
}

const ease = (t: number) => 1 - (1 - t) * (1 - t);
const between = (a: Spot, b: Spot, t: number): Spot => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
  r: a.r + (b.r - a.r) * t,
});

/** A log end-on: bark ringed in its hiker's color, its rings, and a cut right through once it's done. */
function Log({ at, color, through }: { at: Spot; color: string; through?: boolean }) {
  const { x, y, r } = at;
  return (
    <g>
      <circle cx={x} cy={y} r={r + 4 * (r / NOW.r)} fill={g(1)} />
      <circle
        cx={x}
        cy={y}
        r={r + 3 * (r / NOW.r)}
        fill="none"
        stroke={color}
        strokeWidth={Math.max(1.2, 2.4 * (r / NOW.r))}
      />
      <circle cx={x} cy={y} r={r} fill={g(6)} />
      {[0.82, 0.61, 0.43, 0.25, 0.11].map((k) => (
        <circle key={k} cx={x} cy={y} r={r * k} fill="none" stroke={g(4)} strokeWidth={0.5} />
      ))}
      {through && (
        <rect
          x={x - (2 * r) / NOW.r}
          y={y - r}
          width={(4 * r) / NOW.r}
          height={2 * r}
          fill={g(8)}
        />
      )}
    </g>
  );
}

/** Online: the other saw at work, small and see-through, a handle in each of its players' colors. */
function OtherSaw({
  game,
  saw,
  colorOf,
  playerColor,
}: {
  game: FallenBranchState;
  saw: Saw;
  colorOf(id: string | undefined): string;
  playerColor(seat: number): string;
}) {
  const { x, y, r } = OTHER;
  const done = saw.log >= saw.order.length;
  const at = y - r + (done ? 0 : saw.cut) * r * 2;
  const push = saw.lastKey === 'a' ? -3 : saw.lastKey === 'd' ? 3 : 0;
  const ends = Object.keys(saw.pulls).map((seat) => playerColor(Number(seat)));
  return (
    <g opacity={SEE_THROUGH} data-bound={game.time < saw.boundUntil || undefined}>
      <Log at={OTHER} color={colorOf(saw.order[saw.log] ?? saw.order.at(-1))} through={done} />
      {!done && (
        <>
          <rect x={x - 1} y={y - r} width={2} height={at - y + r} fill={g(8)} />
          <rect
            x={x - 26 + push}
            y={at - 1}
            width={52}
            height={2}
            fill={g(8)}
            stroke={g(1)}
            strokeWidth={0.5}
          />
          <rect x={x - 30 + push} y={at - 4} width={5} height={8} rx={1} fill={ends[0]} />
          <rect x={x + 25 + push} y={at - 4} width={5} height={8} rx={1} fill={ends.at(-1)} />
        </>
      )}
    </g>
  );
}

export function FallenBranch({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const seats = useSeats();
  const players = useOnlinePlay()?.players;
  const [all, setGame] = useFed('all', () =>
    newFallenBranch(
      {
        tier,
        clockSec: typeof settings.clock === 'number' ? settings.clock : 'auto',
        extraSec: prepNumber(settings, 'prep.extraSec'),
        sharpen: prepNumber(settings, 'prep.sharpen'),
        wax: prepNumber(settings, 'prep.wax'),
        knife: prepNumber(settings, 'prep.knife'),
        ...(seats ? { seats } : {}),
      },
      hikers.map((h) => h.id),
      seed,
    ),
  );
  const sceneRef = useRef<HTMLDivElement>(null);
  const colors = useMinigameColors(hikers);
  const reduced = useReducedMotion();
  const colorOf = (id: string | undefined) => (id ? (colors[id] ?? g(4)) : g(4));
  const demo = useDemoMode();
  const shared = useShared(all, setGame, FALLEN_BRANCH_RULES, speedOf(settings));
  // Online: this player's saw, as if it were the only one. (One with no hikers in it watches the first.)
  const own = sawOf(all, shared.me);
  const shown = own ?? all.saws?.[0];
  const game = shown ? viewOf(all, shown) : all;
  const pulls = own?.pulls[shared.me] ?? 'both';
  const running = !still && !game.over && (!all.saws || !!own);
  useFixedLoop(!still && !all.over && !shared.on, setGame, tick);
  useReportOnce(all, still, onDone, result);

  const saw = (key: SawKey) => shared.act({ key });
  useKeys(running && !demo, (key) => {
    if (key === 'a' || key === 'ArrowLeft') saw('a');
    else if (key === 'd' || key === 'ArrowRight') saw('d');
    else return false;
    return true;
  });
  useDemoBot(demo && running, game, fallenBranchBot, (k) => saw(k));
  // Online, it also saws for someone who's gone.
  useSeatBots(shared, all, all.over, (s, seat, mem, rng, time) => {
    const key = fallenBranchSeatBot(s, seat, mem, rng, time);
    return key && { key };
  });

  // A rasp for each stroke (A pushes, D pulls), a clunk when it binds, a creak at a
  // knot, and a crack and a thud as each log falls.
  useFrameSounds(game, (a, b) => {
    const out: FrameSound[] = [];
    const [was, now] = [a.lastStroke, b.lastStroke];
    if (now && (now.at !== was?.at || now.kind !== was.kind)) {
      const k = now.kind;
      if (k === 'bind') out.push('saw.bind');
      else if (k !== 'start' && k !== 'slip') {
        out.push(['saw.stroke', { version: b.lastKey === 'd' ? 1 : 0 }]);
      }
    }
    if (a.log === b.log && (b.knots[b.log] ?? []).some((k) => a.cut < k.at && b.cut >= k.at)) {
      out.push('saw.knot');
    }
    if (b.log > a.log) out.push('saw.through');
    return out;
  });
  useClockTicks(all.timeLeft, !still && !all.over);

  // Swiping back and forth (or tapping a half): each change of direction is a stroke.
  const counting = useCountingIn();
  const swipe = useRef<(SawSwipe & { x: number }) | null>(null);
  const onDown = (e: ReactPointerEvent) => {
    if (!running || demo || counting) return;
    e.preventDefault();
    (e.target as Element).setPointerCapture?.(e.pointerId);
    const { x } = toScene(sceneRef.current, e.clientX, e.clientY);
    swipe.current = { ...sawSwipeAt(x), x };
  };
  const onMove = (e: ReactPointerEvent) => {
    const sw = swipe.current;
    if (!sw) return;
    const { x } = toScene(sceneRef.current, e.clientX, e.clientY);
    const out = sawSwipe(sw, x);
    swipe.current = { ...out.swipe, x: sw.x };
    // (At a saw for two, only a swipe their own way is a pull.)
    if (out.stroke && (pulls === 'both' || out.stroke === pulls)) saw(out.stroke);
  };
  const onUp = () => {
    const sw = swipe.current;
    swipe.current = null;
    if (sw && !sw.moved && running && !demo) saw(sw.x < 160 ? 'a' : 'd');
  };

  // A phone: the strips' buttons press A and D; the demo's bot lights the one it pressed.
  const phone = usePhoneInput(FALLEN_BRANCH_PHONES[pulls]);
  const hint = usePhoneHintLine(
    phone,
    pulls === 'both'
      ? "ALTERNATE A AND D IN TIME. ONE CLOCK: CUT EVERYONE'S LOG."
      : `PRESS ${pulls.toUpperCase()} IN TIME, IN TURN WITH THE OTHER HANDLE. CUT EVERYONE'S LOG.`,
    pulls === 'both'
      ? FALLEN_BRANCH_PHONE.hint!
      : "SWIPE OR PRESS SAW, IN TURN WITH THE OTHER HANDLE. CUT EVERYONE'S LOG.",
  );
  const botKey =
    demo && game.lastStroke && game.time - game.lastStroke.at < BALANCE.phone.reaction.mirrorSec
      ? game.lastKey
      : null;
  useEffect(() => {
    phone.mirror('left', botKey === 'a');
    phone.mirror('right', botKey === 'd');
  }, [phone, botKey]);

  const who = sawyer(game);
  const after = nextUp(game);
  const done = game.log > 0 ? game.order[game.log - 1] : undefined;
  const before = game.log > 1 ? game.order[game.log - 2] : undefined;
  const [lo, hi] = zoneNow(game);
  const next: SawKey = game.lastKey === 'a' ? 'd' : 'a';
  const bound = game.time < game.boundUntil;
  const recent = game.lastStroke && game.time - game.lastStroke.at < 0.6 ? game.lastStroke : null;
  const cutY = TOP + (who ? game.cut : 0) * DEPTH;
  const sawX = game.lastKey === 'a' ? -10 : game.lastKey === 'd' ? 10 : 0;
  // The roll: the cut log goes left as the next comes to the middle (none with reduced motion).
  const rolling = !reduced && !game.over && game.time < game.rollUntil;
  const roll = rolling ? ease(1 - (game.rollUntil - game.time) / FB.rollSec) : 1;
  // Every log cut: the last one stays in the middle, cut through.
  const finished = game.over && game.passed;
  const nowAt = rolling ? between(NEXT, NOW, roll) : NOW;
  const nextAt = rolling ? between(IN, NEXT, roll) : NEXT;
  const doneAt = finished ? NOW : rolling ? between(NOW, GONE, roll) : GONE;
  const beforeAt = finished ? GONE : rolling ? between(GONE, OUT, roll) : null;
  const knots = who ? (game.knots[game.log] ?? []) : [];
  const trail = reduced ? [] : trailOf(game.needle, tempoTarget(game));

  /** The saw a hiker's log is on. */
  const on = (id: string) => all.saws?.find((w) => w.order.includes(id)) ?? game;
  const word = (id: string) => {
    const { order, log, cut } = on(id);
    const k = order.indexOf(id);
    if (k < log) return 'CUT';
    if (all.over) return 'NOT CUT';
    if (k === log) return `SAWING ${Math.floor(cut * 100 + 1e-9)}%`;
    return 'NEXT';
  };
  const outcome = (id: string) =>
    on(id).order.indexOf(id) < on(id).log ? 'passed' : all.over ? 'failed' : null;
  // At a saw for two: each end in its player's color, the other player's see-through.
  const playerColor = (seat: number) => players?.find((p) => p.seat === seat)?.color ?? g(4);
  const endOf = (key: SawKey) => {
    const seat = Object.entries(shown?.pulls ?? {}).find(([, k]) => k === key)?.[0];
    if (seat === undefined) return {};
    const mine = Number(seat) === shared.me;
    return {
      handle: { background: playerColor(Number(seat)), ...(mine ? {} : { opacity: SEE_THROUGH }) },
      key: mine ? {} : { opacity: SEE_THROUGH },
    };
  };
  const ends = { a: endOf('a'), d: endOf('d') };
  const others = all.saws?.filter((w) => w !== shown) ?? [];
  // Sawdust from the last few cuts.
  const dust = recent?.kind === 'cut' && !rolling ? game.time - recent.at : null;
  const name = (id: string) => hikers.find((h) => h.id === id)?.name.toUpperCase() ?? '';

  return (
    <PixelScreen ref={sceneRef} measure={!still}>
      <div
        className={q.play}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onContextMenu={(e) => e.preventDefault()}
      >
        <svg className={styles.scene} viewBox="0 0 320 240" aria-hidden="true">
          {others.map((w) => (
            <OtherSaw
              key={w.order[0]}
              game={all}
              saw={w}
              colorOf={colorOf}
              playerColor={playerColor}
            />
          ))}
          {before && beforeAt && <Log at={beforeAt} color={colorOf(before)} through />}
          {done && <Log at={doneAt} color={colorOf(done)} through />}
          {after && <Log at={nextAt} color={colorOf(after)} />}
          {who && (
            <>
              <Log at={nowAt} color={colorOf(who)} />
              {!rolling &&
                knots.map((k) => (
                  <ellipse
                    key={k.at}
                    cx={NOW.x - 2}
                    cy={TOP + (k.at + k.span / 2) * DEPTH}
                    rx={8}
                    ry={(k.span * DEPTH) / 2}
                    fill={g(3)}
                    stroke={g(2)}
                    strokeWidth={0.6}
                  />
                ))}
              {/* The cut, down from the top. */}
              {!rolling && (
                <rect x={NOW.x - 2} y={TOP - 2} width={4} height={cutY - TOP + 2} fill={g(8)} />
              )}
            </>
          )}
          {dust !== null &&
            [-14, -6, 4, 12].map((dx, k) => (
              <rect
                key={dx}
                x={NOW.x + dx + Math.sin(k * 7) * 2}
                y={cutY + 6 + dust * (30 + k * 8)}
                width={2}
                height={2}
                fill={g(9)}
              />
            ))}
        </svg>

        {/* The saw across the log, a handle at each end; it shakes when it binds. */}
        {who && (
          <span
            className={styles.saw}
            data-bound={bound || undefined}
            style={{
              left: NOW.x - SAW.left,
              width: SAW.left + SAW.right,
              top: cutY - 6,
              transform: `translateX(${sawX}px)`,
            }}
          >
            <span className={styles.handle} style={ends.a.handle} />
            <span className={styles.blade} />
            <span className={styles.handle} style={ends.d.handle} />
          </span>
        )}

        {who && (
          <span
            className={styles.tag}
            style={{ left: NOW.x, background: colorOf(who) }}
          >{`${name(who)}'S LOG`}</span>
        )}
        {after && !rolling && (
          <span className={styles.next} style={{ left: NEXT.x }}>
            {`NEXT: ${name(after)}`}
          </span>
        )}

        {/* TEMPO: too slow on the left, too fast on the right, the right tempo lit, BINDS past the end. */}
        <div className={`${ui.box} ${styles.tempo}`} data-bound={bound || undefined}>
          <span className={styles.title}>TEMPO</span>
          <span className={styles.track}>
            <span
              className={styles.zone}
              style={{
                left: `${along(hi) * 100}%`,
                width: `${(along(lo) - along(hi)) * 100}%`,
              }}
            />
            {trail.map((t, k) => (
              <span
                key={k}
                className={styles.ghost}
                style={{ left: `${along(t) * 100}%`, opacity: 0.5 - k * 0.15 }}
              />
            ))}
            <span className={styles.marker} style={{ left: `${along(game.needle) * 100}%` }} />
          </span>
          <span className={styles.cap} />
          <span className={styles.slow}>TOO SLOW</span>
          <span className={styles.fast}>TOO FAST</span>
          <span className={styles.binds}>BINDS</span>
        </div>

        <span
          className={styles.keyA}
          data-next={(running && next === 'a') || undefined}
          style={ends.a.key}
        >
          {phone.on ? <Tri dir="left" /> : 'A'}
        </span>
        <span
          className={styles.keyD}
          data-next={(running && next === 'd') || undefined}
          style={ends.d.key}
        >
          {phone.on ? <Tri dir="right" /> : 'D'}
        </span>

        {knotNow(game) && !game.over && (
          <span className={`${ui.text} ${styles.note}`}>A KNOT AHEAD: SLOW DOWN</span>
        )}
        {recent &&
          (recent.kind === 'bind' ||
            recent.kind === 'slow' ||
            recent.kind === 'fast' ||
            recent.kind === 'slip') && (
            <span className={q.word} style={{ left: NOW.x, top: NOW.y - NOW.r - 10 }}>
              {recent.kind === 'bind'
                ? 'BINDS'
                : recent.kind === 'slow'
                  ? 'TOO SLOW'
                  : recent.kind === 'fast'
                    ? 'TOO FAST'
                    : 'SLIP'}
            </span>
          )}

        {hint.inScene && <p className={`${ui.muted} ${q.hint}`}>{hint.text}</p>}

        <div className={`${ui.box} ${hud.name}`}>FALLEN BRANCH</div>
        <div className={`${ui.box} ${hud.meter}`}>
          <span>{`TIME ${Math.ceil(game.timeLeft)}S`}</span>
          <Bar value={game.timeLeft / Math.max(0.001, game.clockSec)} live />
        </div>
        <div className={`${ui.box} ${hud.tier}`}>TIER {TIER_LABELS[tier]}</div>

        <TurnBar
          hikers={hikers}
          word={word}
          outcome={outcome}
          active={all.over ? undefined : who}
        />
      </div>
    </PixelScreen>
  );
}
