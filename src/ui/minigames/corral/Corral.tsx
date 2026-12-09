/**
 * Corral on the GPS (48-hikers-games-and-gallery.md, section 9.8): a meadow
 * from above. Roped-off ground turns to pasture; the rope being laid is a
 * dark line; the elk bounds about the open meadow. A d-pad on a phone.
 *
 * The look (50-gallery-mode-fixes-and-new-looks.md, section 10): a fenced
 * meadow in the pines, trampled grass for the roped-off ground, the rope
 * with its stakes, a proper elk and fox, and the mock-ups' chunky hiker.
 *
 * After a catch (57-minigame-changes.md, section 5): `READY…` over the next
 * hiker while the foxes wait.
 */
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { BALANCE } from '../../../config/balance';
import { corralBot } from '../../../minigames/corral/bot';
import {
  COLS,
  hold,
  newCorral,
  result,
  ROWS,
  share,
  tick,
  type Dir,
} from '../../../minigames/corral/logic';
import { g, RED } from '../../../minigames/greens';
import { current, playing, turnWord } from '../../../minigames/quick/turns';
import { useDemoBot, useDemoMode } from '../demo';
import ui from '../gpsUi.module.css';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { mgSfx } from '../sound';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { GameShell, Scene } from '../shell/GameShell';
import { PixelLayer } from '../shell/PixelLayer';
import { PixelHiker, PixelSprite } from '../shell/PixelSprite';
import { chunkyByFeet, pxPath } from '../shell/pixelPlacement';
import {
  CELL,
  claimedEdge,
  CORRAL_ART,
  ELK,
  ELK_COLORS,
  FOX,
  FOX_COLORS,
  ropeLine,
  ROPE_COLORS,
  ROPER_SCALE,
  trampled,
  trampledRects,
  X0,
  Y0,
} from './corralArt';

const CR = BALANCE.minigames.corral;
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
const coarse = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;

export function Corral({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const [phone] = useState(coarse);
  const [game, setGame] = useState(() =>
    newCorral(
      { tier },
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

  useKeys(
    running,
    (k) => {
      const d = KEY_DIR[k];
      if (d === undefined) return false;
      setGame((s) => hold(s, d));
      return true;
    },
    (k) => {
      if (KEY_DIR[k] !== undefined) setGame((s) => (s.held === KEY_DIR[k] ? hold(s, null) : s));
    },
  );
  useDemoBot(demo && running, game, corralBot, (d) => setGame((s) => hold(s, d)));

  const caught = game.caught.length;
  useEffect(() => {
    if (caught > 0) mgSfx('rope.join', { rate: 0.6 });
  }, [caught]);
  const claimed = game.claimed;
  useEffect(() => {
    if (claimed > 0) mgSfx('rope.join');
  }, [claimed]);

  const pad = (label: string, d: Dir, x: number, y: number) => (
    <button
      type="button"
      className={ui.button}
      disabled={demo || !running}
      onPointerDown={(e) => {
        e.stopPropagation();
        setGame((s) => hold(s, d));
      }}
      onPointerUp={() => setGame((s) => hold(s, null))}
      onPointerLeave={() => setGame((s) => (s.held === d ? hold(s, null) : s))}
      style={{ position: 'absolute', left: x, top: y, width: 18, height: 16, fontSize: 7 }}
    >
      {label}
    </button>
  );
  const name = who ? byId(who).name.toUpperCase() : '';
  const snapped = game.time - game.snapAt < 1.2;
  const pct = Math.round(share(game) * 100);
  // The roped-off ground, trampled, with the old rope line round it.
  const ground = useMemo(() => {
    const t = trampled(game.cells);
    return { fill: pxPath(trampledRects(t)), edge: pxPath(claimedEdge(game.cells, t)) };
  }, [game.cells]);
  const rope = ropeLine(game.ropeFrom, game.rope);
  const trampledId = `corral-trampled-${useId().replace(/:/g, '')}`;
  // The elk faces where it's going (the sprite faces left).
  const e = game.elk;
  const elkX = Math.round(X0 + e.x * CELL - ELK[0]!.length / 2);
  const elkY = Math.round(Y0 + e.y * CELL - ELK.length / 2);
  const roper = game.hiker;
  const roperAt = chunkyByFeet(X0 + (roper.x + 0.5) * CELL, Y0 + (roper.y + 1) * CELL, ROPER_SCALE);

  return (
    <GameShell
      ref={sceneRef}
      still={still}
      name="CORRAL"
      tier={tier}
      meter={{
        label: `ROPED OFF ${pct}% / ${Math.round(CR.tiers[tier].need * 100)}%`,
        value: Math.min(1, share(game) / CR.tiers[tier].need),
      }}
      hint="WALK THE FENCE, STEP OFF TO LAY ROPE, AND MEET THE FENCE AGAIN. KEEP IT FROM THE ELK."
      banner={
        snapped && !game.over
          ? 'THE ROPE SNAPPED!'
          : !game.over && who && !playing(game.turns)
            ? `${name}, YOUR TURN`
            : null
      }
      hikers={hikers}
      word={(id) => turnWord(game.turns, id)}
      active={game.over ? undefined : who}
      overlay={
        phone && running ? (
          <>
            {pad('↑', 0, 284, 150)}
            {pad('←', 3, 264, 168)}
            {pad('→', 1, 304, 168)}
            {pad('↓', 2, 284, 186)}
          </>
        ) : null
      }
    >
      <Scene>
        <defs>
          {/* Trampled grass: the mock-up's dots, every other one shifted, on darker grass. */}
          <pattern
            id={trampledId}
            patternUnits="userSpaceOnUse"
            x={X0}
            y={Y0}
            width={CELL}
            height={CELL * 2}
          >
            <rect width={CELL} height={CELL * 2} fill={g(6)} />
            <rect x={2} y={0} width={1} height={1} fill={g(5)} />
            <rect x={0} y={CELL} width={1} height={1} fill={g(5)} />
          </pattern>
        </defs>
        {/* The woods and the meadow. */}
        <PixelLayer href={CORRAL_ART.background} width={320} height={240} />
        {/* The roped-off ground. */}
        <g shapeRendering="crispEdges">
          <path d={ground.fill} fill={`url(#${trampledId})`} />
          <path d={ground.edge} fill={g(2)} />
        </g>
        {/* The fence. */}
        <PixelLayer href={CORRAL_ART.fence} width={320} height={240} />
        {/* The rope being laid, staked where it turns. */}
        <g shapeRendering="crispEdges">
          <path d={pxPath(rope.shade)} fill={ROPE_COLORS.shade} />
          <path d={pxPath(rope.light)} fill={ROPE_COLORS.light} />
          <path d={pxPath(rope.dark)} fill={ROPE_COLORS.dark} />
          <path d={pxPath(rope.stakes)} fill={ROPE_COLORS.stake} />
        </g>
        {/* The elk. */}
        <PixelSprite art={ELK} colors={ELK_COLORS} x={elkX} y={elkY} flip={e.vx > 0} />
        {game.foxes.map((f, k) => (
          <PixelSprite
            key={k}
            art={FOX}
            colors={FOX_COLORS}
            x={X0 + (f.x + 0.5) * CELL - FOX[0]!.length / 2}
            y={Y0 + (f.y + 0.5) * CELL - FOX.length / 2}
            flip={f.dir === 1}
          />
        ))}
        {who && playing(game.turns) && (
          <PixelHiker hiker={byId(who)} x={roperAt.x} y={roperAt.y} scale={ROPER_SCALE} />
        )}
        {who && playing(game.turns) && game.grace > 0 && (
          <text
            data-corral-ready
            x={Math.max(X0 + 14, Math.min(X0 + COLS * CELL - 14, X0 + (roper.x + 0.5) * CELL))}
            y={Math.max(Y0 - 2, roperAt.y - 2)}
            fontSize={7}
            textAnchor="middle"
            fill={g(1)}
            stroke={g(9)}
            strokeWidth={2}
            paintOrder="stroke"
            fontFamily="var(--font-pixel)"
          >
            READY…
          </text>
        )}
        {game.over && (
          <text
            x={160}
            y={Y0 + ROWS * CELL + 14}
            fontSize={7}
            textAnchor="middle"
            fill={game.won ? g(1) : RED}
            fontFamily="var(--font-pixel)"
          >
            {game.won ? 'THE ELK IS CORRALLED!' : 'THE ELK RAN FREE'}
          </text>
        )}
      </Scene>
    </GameShell>
  );
}
