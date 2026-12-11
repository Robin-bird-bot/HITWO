/**
 * Gone Fishin’ on the GPS (48-hikers-games-and-gallery.md, section 6.12):
 * a hook on a rail over a river, resources floating by left to right and
 * chests on the bottom. ← → (or the pointer) slide the hook, Space (or a
 * click) drops it; the first thing it touches is hooked. Then hold and let
 * go to keep the tension marker in the drifting green zone while the catch
 * bar fills; the bar waits a second before it moves.
 */
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { asset } from '../../../config/assets';
import { BALANCE } from '../../../config/balance';
import { goneFishinBot } from '../../../minigames/goneFishin/bot';
import {
  aimAt,
  hookDrawY,
  newGoneFishin,
  press,
  reelWaiting,
  release,
  result,
  steer,
  tick,
  type Hooked,
} from '../../../minigames/goneFishin/logic';
import { g, RED } from '../../../minigames/greens';
import { prizeLabel, resourcePool } from '../../../minigames/prizes/prizes';
import { current, playing, turnWord } from '../../../minigames/quick/turns';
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
const BAR = { x: 306, top: 60, bottom: 168, w: 10 };

const ENDINGS: Readonly<Record<string, string>> = {
  empty: 'NOTHING ON THE HOOK',
  snapped: 'THE LINE SNAPPED!',
  slipped: 'IT SLIPPED OFF THE HOOK',
};

/** A resource bobbing in the water, or a chest. */
function Thing({ what, x, y }: { what: Hooked; x: number; y: number }) {
  if (what.kind === 'chest') return <Chest x={x} y={y} />;
  return (
    <g>
      <circle cx={x} cy={y} r={8} fill={g(7)} opacity={0.6} />
      <image
        href={asset(`resources-green/${what.res}.png`)}
        x={x - 6}
        y={y - 6}
        width={12}
        height={12}
        style={{ imageRendering: 'pixelated' }}
      />
      {what.n > 1 && (
        <text x={x + 9} y={y - 4} fontSize={4.5} fill={g(1)} fontFamily="var(--font-pixel)">
          ×{what.n}
        </text>
      )}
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

export function GoneFishin({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  usePhoneInput(PHONE);
  const tier = tierOf(settings);
  const [game, setGame] = useState(() =>
    newGoneFishin(
      {
        tier,
        pool: resourcePool(settings),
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
              ? `YOU GOT ${prizeLabel(game.won)}!`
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
      name="GONE FISHIN’"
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
        {/* The sky, the river and its bed. */}
        <rect width={320} height={240} fill={g(8)} />
        <rect x={0} y={GF.surface} width={320} height={GF.bottom - GF.surface + 8} fill={g(6)} />
        <path
          d={`M0 ${GF.surface} ${Array.from({ length: 17 }, (_, k) => `Q${k * 20 + 5} ${GF.surface - 2.5 * Math.sin(game.time * 2 + k)} ${k * 20 + 10} ${GF.surface} T${k * 20 + 20} ${GF.surface}`).join(' ')}`}
          fill="none"
          stroke={g(4)}
          strokeWidth={1}
        />
        {GF.lanes.map((y) => (
          <path
            key={y}
            d={`M0 ${y + 9} h320`}
            stroke={g(7)}
            strokeWidth={0.5}
            strokeDasharray="3 9"
          />
        ))}
        <rect x={0} y={GF.bottom + 2} width={320} height={8} fill={g(5)} />
        {/* The dock and the hiker. */}
        <rect x={0} y={GF.surface - 6} width={22} height={4} fill={g(3)} />
        {hiker && <HikerFigure hiker={hiker} x={10} y={GF.surface - 6} scale={1.6} />}
        {/* The chests on the bottom. */}
        {game.chests.map((c, k) => (c.taken ? null : <Chest key={k} x={c.x} y={GF.bottom} />))}
        {/* The floaters. */}
        {game.floaters.map((f) => (
          <Thing
            key={f.id}
            what={{
              kind: 'resource',
              res: f.res,
              n: BALANCE.minigames.prizes.resources.small[tier],
            }}
            x={f.x}
            y={GF.lanes[f.lane]! + Math.sin(game.time * 2.2 + f.id) * 1.2}
          />
        ))}
        {/* The rail, the trolley, the line and the hook. */}
        <path d={`M22 ${RAIL_Y} H306`} stroke={g(2)} strokeWidth={2} />
        <rect x={game.hookX - 6} y={RAIL_Y - 4} width={12} height={7} rx={1.5} fill={g(1)} />
        <path d={`M${game.hookX} ${RAIL_Y + 3} V${hookY}`} stroke={g(1)} strokeWidth={0.6} />
        <path
          d={`M${game.hookX} ${hookY} v5 a3 3 0 1 1 -5 -2`}
          fill="none"
          stroke={g(0)}
          strokeWidth={1.2}
        />
        {onHook && <Thing what={onHook} x={game.hookX} y={hookY + 10} />}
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
          y={GF.surface - 8}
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
