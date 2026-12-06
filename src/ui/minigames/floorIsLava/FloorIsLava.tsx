/**
 * Floor Is Lava on the GPS (47-opportunities-and-new-challenges.md, section
 * 8.7; 48, section 6.1): inside a cinder cone, ledges up to the rim, lava
 * rising from below, spiked ledges and erupting rocks higher up.
 * The camera follows the climber. ← → (or A, D) to run, Space, W or ↑ to
 * jump; on a phone, the buttons at the bottom.
 *
 * The look (50-gallery-mode-fixes-and-new-looks.md, section 10): a rock
 * shaft, rock ledges with their marks, the rim and the sky, Wyatt's magma
 * rising and sparks off it, and the mock-ups' chunky hiker.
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
import { MagmaPattern } from '../shell/MagmaPattern';
import { PixelHiker, PixelSprite } from '../shell/PixelSprite';
import { PixelLayer } from '../shell/PixelLayer';
import { chunkyByFeet, pxPath } from '../shell/pixelPlacement';
import { useReducedMotion } from '../../app/useReducedMotion';
import {
  CLIMBER_SCALE,
  crackMarks,
  HEAT,
  jumpTrail,
  LAVA_ART,
  LAVA_ROCK,
  LAVA_ROCK_COLORS,
  LEDGE_COLORS,
  RIM,
  rockLedge,
  SHAFT,
  slideMarks,
  sparks,
  spikeTeeth,
} from './lavaArt';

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
 * A spiked ledge's spikes: pixel teeth `up` (0 to 1) of the way out, red once
 * they're out (they bounce whoever touches them). In, the holes show as
 * notches so the ledge reads as spiked.
 */
function Spikes({ x, y, w, up }: { x: number; y: number; w: number; up: number }) {
  const { teeth, holes } = spikeTeeth(x, y, w, up, FL.spike.h);
  return (
    <g shapeRendering="crispEdges">
      {holes.length > 0 && <path d={pxPath(holes)} fill={g(2)} />}
      {teeth.length > 0 && <path d={pxPath(teeth)} fill={up >= 1 ? RED : g(2)} />}
    </g>
  );
}

/** A ledge in the mock-ups' rock, with its mark: cracks (crumbling), arrows (sliding) or spikes. */
function RockLedge({
  x,
  y,
  w,
  crumbles,
  moves,
  spikes,
}: {
  x: number;
  y: number;
  w: number;
  crumbles: boolean;
  moves: boolean;
  spikes: number | null;
}) {
  return (
    <g shapeRendering="crispEdges">
      {rockLedge(x, y, w, FL.ledge.h).map((rects, k) => (
        <path key={k} d={pxPath(rects)} fill={LEDGE_COLORS[k]} />
      ))}
      {crumbles && <path d={pxPath(crackMarks(x, y, w))} fill={g(1)} />}
      {moves && <path d={pxPath(slideMarks(x, y, w))} fill={g(8)} />}
      {spikes !== null && <Spikes x={x} y={y} w={w} up={spikes} />}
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
  const ids = useId().replace(/:/g, '');
  const magmaId = `lava-magma-${ids}`;
  const shaftClip = `lava-shaft-${ids}`;
  const reduced = useReducedMotion();
  const magmaShift = reduced || still ? 0 : Math.floor(game.time * 2);

  // The camera moves a whole unit at a time, so the pixel art stays crisp.
  const cam = Math.round(Math.max(-30, Math.min(game.height + 40 - VIEW, game.y - 110)));
  const sy = (y: number) => y - cam + TOP;
  const name = who ? byId(who).name.toUpperCase() : '';
  const climbed = 1 - Math.max(0, game.y) / game.height;
  const word = game.stage === 'rim' ? 'MADE THE RIM!' : game.stage === 'caught' ? 'TOO HOT!' : '';
  // The lava's wavy top, as points across the shaft.
  const surfaceAt = (dy: number) =>
    Array.from(
      { length: 17 },
      (_, k) => `L${k * 20} ${sy(game.lava) + dy + Math.sin(game.time * 4 + k) * 2}`,
    ).join(' ');
  const surface = surfaceAt(0);
  const rimY = sy(0);
  const lavaY = Math.round(sy(game.lava));
  // The shaft's tiles on screen: world y k × SHAFT.h, from the one over the top edge down.
  const firstTile = Math.floor((cam - TOP) / SHAFT.h);
  const climbing = who !== undefined && playing(game.turns);
  const flip = game.knock ? game.knock.vx > 0 : game.vx < -5;
  const feetY = Math.round(sy(game.y));
  const climber = chunkyByFeet(game.x, feetY, CLIMBER_SCALE, flip);
  const inAir = game.on < 0 && game.stage === 'climb';
  // An arm up in the air, and at the rim.
  const armUp = inAir || game.stage === 'rim';
  const trail = climbing && inAir && !reduced ? jumpTrail(game.x, feetY - 8, game.vx, game.vy) : [];
  const spark = sparks(still ? 0 : game.time, lavaY, FL.left, FL.width);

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
          <clipPath id={shaftClip}>
            <rect x={FL.left} y={0} width={FL.width} height={240} />
          </clipPath>
        </defs>
        {/* The rock shaft (back wall and side walls), repeating as the camera climbs. */}
        {[0, 1, 2].map((k) => (
          <PixelLayer
            key={firstTile + k}
            href={LAVA_ART.shaft}
            y={sy((firstTile + k) * SHAFT.h)}
            width={SHAFT.w}
            height={SHAFT.h}
          />
        ))}
        {/* The sky over the rim, its grass and the flag. */}
        {rimY > -2 && (
          <PixelLayer
            href={LAVA_ART.rim}
            x={RIM.x}
            y={rimY - RIM.line}
            width={RIM.w}
            height={RIM.h}
          />
        )}
        {/* The heat on the wall over the lava. */}
        <PixelLayer
          href={LAVA_ART.heat}
          x={HEAT.x}
          y={lavaY - HEAT.up}
          width={HEAT.w}
          height={HEAT.h}
        />
        {/* The ledges. */}
        {game.ledges.map((l, k) => {
          if (!ledgeThere(game, k)) return null;
          const x = Math.round(ledgeX(l, game.turnTime));
          const w = Math.round(ledgeX(l, game.turnTime) + l.w) - x;
          const y = Math.round(sy(l.y));
          if (y < -8 || y > 240) return null;
          // The rim is the sky's edge, with its name under the flag.
          if (k === game.ledges.length - 1) {
            return (
              <text
                key={k}
                x={160}
                y={y - 2}
                fontSize={6}
                textAnchor="middle"
                fill={g(1)}
                fontFamily="var(--font-pixel)"
              >
                THE RIM
              </text>
            );
          }
          const shaking =
            game.crumbling[k] !== undefined ? Math.round(Math.sin(game.turnTime * 80)) : 0;
          // A ledge that came back fades in (50, section 4).
          const since = game.back[k] === undefined ? Infinity : game.turnTime - game.back[k]!;
          const fade = Math.min(1, since / FL.crumbleFadeSec);
          return (
            <g
              key={k}
              transform={shaking ? `translate(${shaking} 0)` : undefined}
              opacity={fade < 1 ? fade : undefined}
            >
              <RockLedge
                x={x}
                y={y}
                w={w}
                crumbles={l.crumbles}
                moves={l.moves}
                spikes={l.spikes ? spikeHeight(l, game.turnTime) : null}
              />
            </g>
          );
        })}
        {/* The climber, with a trail when they jump. */}
        {trail.length > 0 && <path d={pxPath(trail)} fill={g(9)} shapeRendering="crispEdges" />}
        {climbing && (
          <PixelHiker
            hiker={byId(who)}
            x={climber.x}
            y={climber.y}
            scale={CLIMBER_SCALE}
            armUp={armUp}
            flip={flip}
          />
        )}
        {/* Erupting rocks: dark, with hot cracks. */}
        {game.rocks.map((r, k) => (
          <PixelSprite
            key={k}
            art={LAVA_ROCK}
            colors={LAVA_ROCK_COLORS}
            x={Math.round(r.x) - 4}
            y={Math.round(sy(r.y)) - 4}
          />
        ))}
        {/* The lava and its bursts, between the shaft's walls. */}
        <g clipPath={`url(#${shaftClip})`}>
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
        </g>
        {/* Sparks off the lava. */}
        {!reduced && (
          <g shapeRendering="crispEdges">
            <path d={pxPath(spark.orange)} fill={MAGMA.orange} />
            <path d={pxPath(spark.yellow)} fill={MAGMA.yellow} />
          </g>
        )}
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
