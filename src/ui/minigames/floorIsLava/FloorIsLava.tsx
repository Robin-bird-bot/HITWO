/**
 * Floor Is Lava on the GPS (47-opportunities-and-new-challenges.md, section
 * 8.7; 48, section 6.1): inside a cinder cone, ledges up to the rim, lava
 * rising from below, spiked ledges and erupting rocks higher up.
 * The camera follows the climber. ← → (or A, D) to run, Space, W or ↑ to
 * jump; on a phone, the buttons at the bottom.
 */
import { useEffect, useId, useRef, useState } from 'react';
import { BALANCE } from '../../../config/balance';
import { floorIsLavaBot } from '../../../minigames/floorIsLava/bot';
import {
  jump,
  ledgeThere,
  ledgeX,
  newFloorIsLava,
  result,
  spikeHeight,
  steer,
  tick,
} from '../../../minigames/floorIsLava/logic';
import { g, RED } from '../../../minigames/greens';
import { MAGMA } from '../../../minigames/palette';
import { current, playing, turnWord } from '../../../minigames/quick/turns';
import { useDemoBot, useDemoMode } from '../demo';
import ui from '../gpsUi.module.css';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { mgSfx } from '../sound';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { GameShell, Scene } from '../shell/GameShell';
import { HikerFigure } from '../shell/HikerFigure';
import { MagmaPattern } from '../shell/MagmaPattern';
import { useReducedMotion } from '../../app/useReducedMotion';

const FL = BALANCE.minigames.floorIsLava;
const TOP = 22;
const VIEW = 172;

const coarse = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;

/** An on-screen button for a phone: held (◀ ▶) or tapped (JUMP). */
function Pad({
  label,
  x,
  onDown,
  onUp,
}: {
  label: string;
  x: number;
  onDown(): void;
  onUp?(): void;
}) {
  return (
    <button
      type="button"
      className={ui.button}
      onPointerDown={(e) => {
        e.stopPropagation();
        onDown();
      }}
      onPointerUp={onUp}
      onPointerLeave={onUp}
      style={{
        position: 'absolute',
        left: x,
        top: 172,
        width: 34,
        height: 18,
        fontSize: 7,
        opacity: 0.85,
      }}
    >
      {label}
    </button>
  );
}

/**
 * A spiked ledge's spikes: a row of teeth `up` (0 to 1) of the way out. In,
 * the holes show as notches so the ledge reads as spiked.
 */
function Spikes({ x, y, w, up }: { x: number; y: number; w: number; up: number }) {
  const n = Math.max(3, Math.floor((w - 4) / 6));
  const step = (w - 4) / n;
  const h = FL.spike.h * up;
  return (
    <g>
      {Array.from({ length: n }, (_, i) => {
        const cx = x + 2 + step * (i + 0.5);
        return h > 0.2 ? (
          <path
            key={i}
            d={`M${cx - 2.2} ${y} L${cx} ${y - h} L${cx + 2.2} ${y}z`}
            fill={up >= 1 ? RED : g(2)}
          />
        ) : (
          <rect key={i} x={cx - 1} y={y} width={2} height={1} fill={g(6)} />
        );
      })}
    </g>
  );
}

export function FloorIsLava({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const [phone] = useState(coarse);
  const [game, setGame] = useState(() =>
    newFloorIsLava(
      { tier, ...(typeof settings.height === 'number' ? { height: settings.height } : {}) },
      hikers.map((h) => h.id),
      seed,
    ),
  );
  const sceneRef = useRef<HTMLDivElement>(null);
  const held = useRef({ left: false, right: false });
  const running = !still && !game.over;
  const demo = useDemoMode();
  useFixedLoop(running, setGame, tick);
  useReportOnce(game, still, onDone, result);
  const who = current(game.turns);
  const byId = (id: string) => hikers.find((h) => h.id === id)!;

  const update = () =>
    setGame((s) => steer(s, (held.current.right ? 1 : 0) - (held.current.left ? 1 : 0)));
  function hold(side: 'left' | 'right', on: boolean) {
    held.current[side] = on;
    update();
  }
  const hop = () => {
    if (game.stage !== 'climb') return;
    if (game.on >= 0) mgSfx('crossing.hop', { volume: 0.6 });
    setGame((s) => jump(s));
  };
  useKeys(
    running,
    (k) => {
      if (k === 'ArrowLeft' || k === 'a') held.current.left = true;
      else if (k === 'ArrowRight' || k === 'd') held.current.right = true;
      else if (k === ' ' || k === 'w' || k === 'ArrowUp') {
        hop();
        return true;
      } else return false;
      update();
      return true;
    },
    (k) => {
      if (k === 'ArrowLeft' || k === 'a') held.current.left = false;
      else if (k === 'ArrowRight' || k === 'd') held.current.right = false;
      else return;
      update();
    },
  );
  // A bounce off spikes, or a rock's hit.
  const knockAt = game.knock?.at;
  const knockBy = game.knock?.by;
  useEffect(() => {
    if (still || knockAt === undefined) return;
    mgSfx(knockBy === 'rock' ? 'rocks.impact' : 'whackoon.bonk', { volume: 0.7 });
  }, [still, knockAt, knockBy]);
  useDemoBot(
    demo && running,
    game,
    (s, mem, rng) => floorIsLavaBot(s, mem, rng),
    (a) => (a === 'jump' ? setGame((s) => jump(s)) : setGame((s) => steer(s, a.dir))),
  );

  // Wyatt's magma (50, section 9): drifts a pixel at a time, still with Reduced Motion.
  const magmaId = `lava-magma-${useId().replace(/:/g, '')}`;
  const reduced = useReducedMotion();
  const magmaShift = reduced || still ? 0 : Math.floor(game.time * 2);

  const cam = Math.max(-30, Math.min(game.height + 40 - VIEW, game.y - 110));
  const sy = (y: number) => y - cam + TOP;
  const name = who ? byId(who).name.toUpperCase() : '';
  const climbed = 1 - Math.max(0, game.y) / game.height;
  const word = game.stage === 'rim' ? 'MADE THE RIM!' : game.stage === 'caught' ? 'TOO HOT!' : '';
  const moving = Math.abs(game.vx) > 10 && game.on >= 0;
  // The lava's wavy top, as points across the shaft.
  const surfaceAt = (dy: number) =>
    Array.from(
      { length: 17 },
      (_, k) => `L${k * 20} ${sy(game.lava) + dy + Math.sin(game.time * 4 + k) * 2}`,
    ).join(' ');
  const surface = surfaceAt(0);

  return (
    <GameShell
      ref={sceneRef}
      still={still}
      name="FLOOR IS LAVA"
      tier={tier}
      meter={{ label: 'TO THE RIM', value: climbed, live: true }}
      hint={
        phone
          ? 'RUN AND JUMP UP TO THE RIM BEFORE THE LAVA CATCHES YOU.'
          : '← → TO RUN, SPACE TO JUMP. REACH THE RIM BEFORE THE LAVA CATCHES YOU.'
      }
      banner={!game.over && who && !playing(game.turns) ? `${name}, YOUR TURN` : null}
      hikers={hikers}
      word={(id) => turnWord(game.turns, id)}
      active={game.over ? undefined : who}
      overlay={
        phone && running ? (
          <>
            <Pad
              label="◀"
              x={8}
              onDown={() => hold('left', true)}
              onUp={() => hold('left', false)}
            />
            <Pad
              label="▶"
              x={46}
              onDown={() => hold('right', true)}
              onUp={() => hold('right', false)}
            />
            <Pad label="JUMP" x={278} onDown={hop} />
          </>
        ) : null
      }
    >
      <Scene>
        <defs>
          <MagmaPattern id={magmaId} shift={magmaShift} />
        </defs>
        <rect width={320} height={240} fill={g(6)} />
        {/* The cone's walls, darker going up. */}
        <rect x={0} y={0} width={FL.left} height={240} fill={g(2)} />
        <rect
          x={FL.left + FL.width}
          y={0}
          width={320 - FL.left - FL.width}
          height={240}
          fill={g(2)}
        />
        {Array.from({ length: 8 }, (_, k) => {
          const y = sy(Math.floor(cam / 40) * 40 + k * 40);
          return (
            <path
              key={k}
              d={`M${FL.left} ${y} l8 6 M${FL.left + FL.width} ${y + 20} l-8 6`}
              stroke={g(4)}
              strokeWidth={1}
            />
          );
        })}
        {/* The sky over the rim. */}
        {sy(0) > TOP && <rect x={0} y={0} width={320} height={sy(0)} fill={g(8)} />}
        {/* The ledges. */}
        {game.ledges.map((l, k) => {
          if (!ledgeThere(game, k)) return null;
          const x = ledgeX(l, game.turnTime);
          const y = sy(l.y);
          if (y < 0 || y > 240) return null;
          const shaking = game.crumbling[k] !== undefined ? Math.sin(game.turnTime * 80) * 0.8 : 0;
          const rim = k === game.ledges.length - 1;
          // A ledge that came back fades in (50, section 4).
          const since = game.back[k] === undefined ? Infinity : game.turnTime - game.back[k]!;
          const fade = Math.min(1, since / FL.crumbleFadeSec);
          return (
            <g key={k} transform={`translate(${shaking} 0)`} opacity={fade < 1 ? fade : undefined}>
              <rect
                x={x}
                y={y}
                width={l.w}
                height={rim ? 10 : FL.ledge.h}
                rx={1.5}
                fill={rim ? g(3) : g(1)}
              />
              {l.crumbles && (
                <path
                  d={`M${x + l.w * 0.3} ${y} l3 5 M${x + l.w * 0.65} ${y} l-2 5`}
                  stroke={g(6)}
                  strokeWidth={0.8}
                />
              )}
              {l.moves && (
                <path
                  d={`M${x + 4} ${y + 3} l3 -2 v4z M${x + l.w - 4} ${y + 3} l-3 -2 v4z`}
                  fill={g(6)}
                />
              )}
              {l.spikes && <Spikes x={x} y={y} w={l.w} up={spikeHeight(l, game.turnTime)} />}
              {rim && (
                <text
                  x={160}
                  y={y - 4}
                  fontSize={6}
                  textAnchor="middle"
                  fill={g(1)}
                  fontFamily="var(--font-pixel)"
                >
                  THE RIM
                </text>
              )}
            </g>
          );
        })}
        {/* The climber. */}
        {who && playing(game.turns) && (
          <HikerFigure
            hiker={byId(who)}
            x={game.x}
            y={sy(game.y)}
            scale={1.3}
            pose={moving ? (Math.floor(game.turnTime * 10) % 2 ? 'walk1' : 'walk2') : 'stand'}
            flip={game.knock ? game.knock.vx > 0 : game.vx < -5}
          />
        )}
        {/* Erupting rocks: dark, glowing red. */}
        {game.rocks.map((r, k) => (
          <circle
            key={k}
            cx={r.x}
            cy={sy(r.y)}
            r={FL.rocks.r}
            fill={g(1)}
            stroke={RED}
            strokeWidth={1}
          />
        ))}
        {/* The lava and its bursts. */}
        {game.bursts.map((b, k) => {
          const age = game.turnTime - b.at;
          if (age > FL.burst.sec) return null;
          const up = Math.sin((age / FL.burst.sec) * Math.PI) * FL.burst.up;
          return (
            <ellipse
              key={k}
              cx={b.x}
              cy={sy(game.lava - up / 2)}
              rx={5}
              ry={up / 2 + 2}
              fill={MAGMA.orange}
              stroke={MAGMA.yellow}
              strokeWidth={1}
            />
          );
        })}
        {/* The lava: the magma tile under an orange skin with a yellow edge, as in the mock-up. */}
        <path d={`M0 ${sy(game.lava)} ${surface} L320 240 L0 240z`} fill={`url(#${magmaId})`} />
        <path
          d={`M0 ${sy(game.lava)} ${surface}`}
          fill="none"
          stroke={MAGMA.orange}
          strokeWidth={3}
          strokeLinejoin="round"
        />
        <path
          d={`M0 ${sy(game.lava) - 1.5} ${surfaceAt(-1.5)}`}
          fill="none"
          stroke={MAGMA.yellow}
          strokeWidth={1}
        />
        <text
          x={160}
          y={70}
          fontSize={7}
          textAnchor="middle"
          fill={game.stage === 'rim' ? g(0) : RED}
          fontFamily="var(--font-pixel)"
        >
          {word}
        </text>
      </Scene>
    </GameShell>
  );
}
