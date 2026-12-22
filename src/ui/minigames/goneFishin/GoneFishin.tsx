/**
 * Citro Tub on the GPS (77-new-hikers-citro-tub-and-sounds.md, section 6;
 * the game is Gone Fishin’s, 48 section 6.12, and keeps its id): a hook on a
 * rail over the tub, barrel staves and two hoops down both sides, ice cubes
 * bobbing at the surface, Citro bottles drifting by left to right with a tag
 * showing what's inside, and chests on the bottom. ← → (or the pointer)
 * slide the hook, Space (or a click) drops it; the first thing it touches is
 * hooked. Then hold and let go to keep the tension marker in the drifting
 * green zone while the catch bar fills; the bar waits a second before it
 * moves. Deeper bottles take longer and hold more.
 */
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { asset } from '../../../config/assets';
import { BALANCE } from '../../../config/balance';
import { goneFishinBot } from '../../../minigames/goneFishin/bot';
import {
  aimAt,
  caughtLine,
  hookDrawY,
  newGoneFishin,
  press,
  reelWaiting,
  release,
  result,
  steer,
  tick,
  type BottleCondition,
  type Holds,
} from '../../../minigames/goneFishin/logic';
import { g, RED } from '../../../minigames/greens';
import { resourcePool } from '../../../minigames/prizes/prizes';
import { current, playing, turnWord } from '../../../minigames/quick/turns';
import { ICON_PATHS } from '../../icons/paths';
import { useDemoBot, useDemoMode } from '../demo';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { toScene } from '../sceneCoords';
import { mgSfx } from '../sound';
import { Squares } from '../quick/TurnBar';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { GameShell, Scene } from '../shell/GameShell';
import { HikerFigure } from '../shell/HikerFigure';
import { PHONE } from './phoneGoneFishin';
import { usePhoneInput } from '../phone/usePhoneInput';

const GF = BALANCE.minigames.goneFishin;
const RAIL_Y = 32;
const BAR = { x: 302, top: 60, bottom: 168, w: 10 };
/** The tub's staves: how wide each side is, and where its top is. */
const STAVES = { w: 8, top: 26 };
/** The two hoops' heights down the staves. */
const HOOPS = [80, 148] as const;
/** The ice cubes along the surface. */
const ICE = [44, 92, 140, 188, 236, 278] as const;

/** Each bottle condition's icon (the condition's own, as on the party frames). */
const CONDITION_PATH: Readonly<Record<BottleCondition, string>> = {
  energized: ICON_PATHS.zap,
  inspired: ICON_PATHS.star,
  happy: ICON_PATHS.sparkles,
};

const ENDINGS: Readonly<Record<string, string>> = {
  empty: 'NOTHING ON THE HOOK',
  snapped: 'THE LINE SNAPPED!',
  slipped: 'IT SLIPPED OFF THE HOOK',
};

/** A green icon image, square, at (x, y). */
function Pic({ name, x, y, size }: { name: string; x: number; y: number; size: number }) {
  return (
    <image
      href={asset(`resources-green/${name}.png`)}
      x={x}
      y={y}
      width={size}
      height={size}
      style={{ imageRendering: 'pixelated' }}
    />
  );
}

/**
 * A bottle's tag: the resource's icon and ×n, the stat's icon and +n, or the
 * condition's icon in a ring and n (77-game-text).
 */
function Tag({ holds, x, y }: { holds: Holds; x: number; y: number }) {
  const words =
    holds.kind === 'resource'
      ? `×${holds.n}`
      : holds.kind === 'stat'
        ? `+${holds.n}`
        : `${holds.n}`;
  return (
    <g>
      <rect x={x} y={y} width={20} height={9} rx={1} fill={g(8)} stroke={g(1)} strokeWidth={0.75} />
      {holds.kind === 'condition' ? (
        <g>
          <circle cx={x + 5} cy={y + 4.5} r={3.4} fill="none" stroke={g(0)} strokeWidth={0.6} />
          <path
            d={CONDITION_PATH[holds.id]}
            transform={`translate(${x + 2.6} ${y + 2.1}) scale(${4.8 / 24})`}
            fill="none"
            stroke={g(0)}
            strokeWidth={2.6}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        </g>
      ) : (
        <Pic
          name={holds.kind === 'resource' ? holds.res : holds.stat}
          x={x + 1.5}
          y={y + 1}
          size={7}
        />
      )}
      <text x={x + 10} y={y + 6.6} fontSize={4.5} fill={g(0)} fontFamily="var(--font-pixel)">
        {words}
      </text>
    </g>
  );
}

/** A Citro bottle on its side, cap to the right, with its tag above. */
function Bottle({ holds, x, y }: { holds: Holds; x: number; y: number }) {
  return (
    <g>
      <rect
        x={x - 9}
        y={y - 3.5}
        width={14}
        height={7}
        rx={1.5}
        fill={g(8)}
        stroke={g(1)}
        strokeWidth={0.75}
      />
      <rect x={x - 6} y={y - 1.5} width={7} height={3} fill={g(4)} />
      <rect x={x + 5} y={y - 2} width={4} height={4} fill={g(2)} />
      <rect x={x + 9} y={y - 2.5} width={2} height={5} fill={g(1)} />
      <Tag holds={holds} x={x + 6} y={y - 14} />
    </g>
  );
}

function Chest({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <rect x={x - 8} y={y - 5} width={16} height={10} rx={1.5} fill={g(2)} />
      <rect x={x - 8} y={y - 5} width={16} height={3.5} rx={1.5} fill={g(3)} />
      <rect x={x - 1.5} y={y - 2.5} width={3} height={3} fill={g(8)} />
    </g>
  );
}

/** One side of the tub: its staves and the two hoops across them. */
function Staves({ x }: { x: number }) {
  const h = GF.bottom + 10 - STAVES.top;
  return (
    <g>
      <rect x={x} y={STAVES.top} width={STAVES.w} height={h} fill={g(3)} />
      <path d={`M${x + STAVES.w / 2} ${STAVES.top} v${h}`} stroke={g(1)} strokeWidth={0.6} />
      <rect x={x} y={STAVES.top} width={STAVES.w} height={2} fill={g(2)} />
      {HOOPS.map((y) => (
        <rect key={y} x={x - 1} y={y} width={STAVES.w + 2} height={3} fill={g(1)} />
      ))}
    </g>
  );
}

export function GoneFishin({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  usePhoneInput(PHONE);
  const tier = tierOf(settings);
  const [game, setGame] = useState(() =>
    newGoneFishin(
      {
        tier,
        pool: resourcePool(settings),
        plush: hikers.filter((h) => h.plush).map((h) => h.id),
        ...(typeof settings.casts === 'number' ? { casts: settings.casts } : {}),
      },
      hikers.map((h) => h.id),
      seed,
    ),
  );
  const sceneRef = useRef<HTMLDivElement>(null);
  const running = !still && !game.over;
  const demo = useDemoMode();
  useFixedLoop(running, setGame, tick);
  useReportOnce(game, still, onDone, result);
  const who = current(game.turns);
  const byId = (id: string) => hikers.find((h) => h.id === id)!;

  // Sounds as the cast goes: the splash, the bite, and how it ended.
  const was = useRef({ stage: game.stage, ending: game.ending });
  useEffect(() => {
    if (still) return;
    const before = was.current;
    if (before.stage === 'aim' && game.stage === 'drop') mgSfx('crossing.splash', { volume: 0.6 });
    if (before.stage === 'drop' && game.stage === 'reel') mgSfx('climb.grab');
    if (!before.ending && game.ending) {
      mgSfx(
        game.ending === 'caught' ? 'mg.point' : game.ending === 'empty' ? 'mg.miss' : 'mg.wrong',
      );
    }
    was.current = { stage: game.stage, ending: game.ending };
  }, [game.stage, game.ending, still]);

  const down = () => setGame((s) => press(s));
  const up = () => setGame((s) => release(s));
  const onMove = (e: ReactPointerEvent) => {
    if (!running || demo) return;
    const p = toScene(sceneRef.current, e.clientX, e.clientY);
    setGame((s) => aimAt(s, p.x));
  };
  useKeys(
    running,
    (k) => {
      if (k === 'ArrowLeft' || k === 'a') setGame((s) => steer(s, -1));
      else if (k === 'ArrowRight' || k === 'd') setGame((s) => steer(s, 1));
      else if (k === ' ') down();
      else return false;
      return true;
    },
    (k) => {
      if (k === 'ArrowLeft' || k === 'a' || k === 'ArrowRight' || k === 'd')
        setGame((s) => steer(s, 0));
      else if (k === ' ') up();
    },
  );
  useDemoBot(demo && running, game, goneFishinBot, (a) =>
    a === 'press' ? down() : a === 'release' ? up() : setGame((s) => aimAt(s, a.aim)),
  );

  const hookY = hookDrawY(game);
  const waiting = reelWaiting(game);
  const line =
    !playing(game.turns) || game.over
      ? ''
      : game.stage === 'aim'
        ? 'SLIDE THE HOOK, THEN DROP IT'
        : game.stage === 'drop'
          ? ''
          : game.stage === 'reel'
            ? waiting
              ? 'GET READY…'
              : 'KEEP IT IN THE GREEN'
            : game.ending === 'caught' && game.won
              ? caughtLine(game.won)
              : (ENDINGS[game.ending ?? ''] ?? '');
  const name = who ? byId(who).name.toUpperCase() : '';
  const barY = (v: number) => BAR.bottom - v * (BAR.bottom - BAR.top);
  const hiker = who ? byId(who) : hikers[0];
  // What hangs on the hook: the catch while reeling, and coming up if it was caught.
  const onHook =
    game.hooked && (game.stage === 'reel' || (game.stage === 'after' && game.ending === 'caught'))
      ? game.hooked
      : null;

  return (
    <GameShell
      ref={sceneRef}
      still={still}
      name="CITRO TUB"
      tier={tier}
      meter={
        game.stage === 'reel' && !waiting
          ? { label: 'CATCH', value: game.fill, live: true }
          : {
              label: `CASTS ${game.casts - game.castsLeft}/${game.casts}`,
              value: (game.casts - game.castsLeft) / game.casts,
            }
      }
      hint="SLIDE THE HOOK AND DROP IT. HOLD AND LET GO TO KEEP THE LINE IN THE GREEN."
      banner={!game.over && who && !playing(game.turns) ? `${name}, YOUR TURN` : null}
      hikers={hikers}
      word={(id) => (turnWord(game.turns, id) === 'PASSED' ? 'DONE' : turnWord(game.turns, id))}
      active={game.over ? undefined : who}
      extra={(id) =>
        id === who && !game.over ? (
          <Squares total={game.casts} lit={game.castsLeft} label="casts left" />
        ) : null
      }
      onPointerDown={(e) => {
        if (!running || demo) return;
        e.preventDefault();
        onMove(e);
        down();
      }}
      onPointerMove={onMove}
      onPointerUp={() => running && !demo && up()}
    >
      <Scene>
        {/* The sky, the water in the tub and its floor. */}
        <rect width={320} height={240} fill={g(8)} />
        <rect x={0} y={GF.surface} width={320} height={GF.bottom - GF.surface + 8} fill={g(6)} />
        <path
          d={`M0 ${GF.surface} ${Array.from({ length: 17 }, (_, k) => `Q${k * 20 + 5} ${GF.surface - 2.5 * Math.sin(game.time * 2 + k)} ${k * 20 + 10} ${GF.surface} T${k * 20 + 20} ${GF.surface}`).join(' ')}`}
          fill="none"
          stroke={g(4)}
          strokeWidth={1}
        />
        <rect x={0} y={GF.bottom + 2} width={320} height={8} fill={g(5)} />
        {/* The tub's sides. */}
        <Staves x={0} />
        <Staves x={320 - STAVES.w} />
        {/* Ice cubes bobbing at the surface. */}
        {ICE.map((x, k) => {
          const y = GF.surface - 4 + Math.sin(game.time * 1.6 + k * 1.3) * 1.2;
          return (
            <g key={x}>
              <rect
                x={x - 4.5}
                y={y}
                width={9}
                height={7}
                rx={1}
                fill={g(9)}
                stroke={g(3)}
                strokeWidth={0.6}
              />
              <rect x={x - 3} y={y + 1.5} width={2.5} height={1.5} fill={g(8)} />
            </g>
          );
        })}
        {/* The rim and the hiker. */}
        <rect x={0} y={GF.surface - 6} width={22} height={4} fill={g(3)} />
        {hiker && <HikerFigure hiker={hiker} x={10} y={GF.surface - 6} scale={1.6} />}
        {/* The chests on the bottom. */}
        {game.chests.map((c, k) => (c.taken ? null : <Chest key={k} x={c.x} y={GF.bottom} />))}
        {/* The bottles. */}
        {game.bottles.map((b) => (
          <Bottle
            key={b.id}
            holds={b.holds}
            x={b.x}
            y={GF.lanes[b.lane]! + Math.sin(game.time * 2.2 + b.id) * 1.2}
          />
        ))}
        {/* The rail, the trolley, the line and the hook. */}
        <path d={`M22 ${RAIL_Y} H${320 - STAVES.w - 4}`} stroke={g(2)} strokeWidth={2} />
        <rect x={game.hookX - 6} y={RAIL_Y - 4} width={12} height={7} rx={1.5} fill={g(1)} />
        <path d={`M${game.hookX} ${RAIL_Y + 3} V${hookY}`} stroke={g(1)} strokeWidth={0.6} />
        <path
          d={`M${game.hookX} ${hookY} v5 a3 3 0 1 1 -5 -2`}
          fill="none"
          stroke={g(0)}
          strokeWidth={1.2}
        />
        {onHook &&
          (onHook.kind === 'chest' ? (
            <Chest x={game.hookX} y={hookY + 10} />
          ) : (
            <Bottle holds={onHook.holds} x={game.hookX} y={hookY + 10} />
          ))}
        {/* The tension bar while reeling. */}
        {game.stage === 'reel' && (
          <>
            <rect
              x={BAR.x - BAR.w / 2}
              y={BAR.top}
              width={BAR.w}
              height={BAR.bottom - BAR.top}
              fill={g(8)}
              stroke={g(1)}
              strokeWidth={0.75}
            />
            <rect
              x={BAR.x - BAR.w / 2}
              y={barY(game.zone + game.zoneSize / 2)}
              width={BAR.w}
              height={game.zoneSize * (BAR.bottom - BAR.top)}
              fill={waiting ? g(5) : g(3)}
            />
            <rect
              x={BAR.x - BAR.w / 2 - 3}
              y={barY(game.marker) - 1.5}
              width={BAR.w + 6}
              height={3}
              fill={game.high > 0 || game.low > 0 ? RED : g(0)}
            />
            <text
              x={BAR.x}
              y={BAR.top - 4}
              fontSize={4}
              textAnchor="middle"
              fill={g(1)}
              fontFamily="var(--font-pixel)"
            >
              TENSION
            </text>
          </>
        )}
        <text
          x={160}
          y={GF.surface + 13}
          fontSize={6}
          textAnchor="middle"
          fill={game.ending === 'snapped' || game.ending === 'slipped' ? RED : g(1)}
          fontFamily="var(--font-pixel)"
        >
          {line}
        </text>
      </Scene>
    </GameShell>
  );
}
