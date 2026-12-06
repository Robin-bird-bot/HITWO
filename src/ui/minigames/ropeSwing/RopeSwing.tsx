/**
 * Rope Swing on the GPS (47-opportunities-and-new-challenges.md, section
 * 8.1): a river gorge from the side, a long branch across the top with
 * ropes swinging from it. One button (click, tap or Space): jump, let go,
 * land. Tier I shows a dotted landing arc; wind blows leaves from Tier
 * III; frayed ropes (dashed) snap from Tier IV.
 *
 * The look (50-gallery-mode-fixes-and-new-looks.md, section 10): a leafy
 * branch, braided ropes with knots, layered cliffs and a river gorge, and the
 * mock-ups' chunky hikers.
 */
import { useEffect, useRef, useState } from 'react';
import { BALANCE } from '../../../config/balance';
import { g, RED } from '../../../minigames/greens';
import { current, playing, turnWord } from '../../../minigames/quick/turns';
import { ropeSwingBot } from '../../../minigames/ropeSwing/bot';
import {
  angleOf,
  arc,
  arcShown,
  FEET,
  landX,
  newRopeSwing,
  press,
  result,
  ropeEnd,
  tick,
} from '../../../minigames/ropeSwing/logic';
import { useDemoBot, useDemoMode } from '../demo';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { mgSfx } from '../sound';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { useReducedMotion } from '../../app/useReducedMotion';
import { GameShell, Scene } from '../shell/GameShell';
import { PixelLayer } from '../shell/PixelLayer';
import { PixelHiker, PixelSprite } from '../shell/PixelSprite';
import { chunkyByFeet, chunkyByHand, pxPath, type Px } from '../shell/pixelPlacement';
import {
  braid,
  BRAID,
  FAR_CLIFF,
  KNOT,
  KNOT_COLORS,
  LEAF,
  LEAF_COLORS,
  ROPE_ART,
  SWINGER_SCALE,
  swingTrail,
} from './ropeArt';

const RW = BALANCE.minigames.ropeSwing;

/** A braided rope's pixels: its shadow, then its light and dark turns. */
function Braid({ dark, light, shade }: { dark: Px[]; light: Px[]; shade: Px[] }) {
  return (
    <g shapeRendering="crispEdges">
      <path d={pxPath(shade)} fill={BRAID.shade} />
      <path d={pxPath(light)} fill={BRAID.light} />
      <path d={pxPath(dark)} fill={BRAID.dark} />
    </g>
  );
}

export function RopeSwing({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const [game, setGame] = useState(() =>
    newRopeSwing(
      { tier, ...(typeof settings.ropes === 'number' ? { ropes: settings.ropes } : {}) },
      hikers.map((h) => h.id),
      seed,
    ),
  );
  const sceneRef = useRef<HTMLDivElement>(null);
  const running = !still && !game.over;
  const demo = useDemoMode();
  useFixedLoop(running, setGame, tick);
  // Grabs, splashes and landings.
  const stage = game.stage;
  useEffect(() => {
    if (!running) return;
    if (stage === 'hang') mgSfx('rope.join');
    if (stage === 'fell') mgSfx('crossing.splash');
    if (stage === 'landed') mgSfx('climb.grab');
  }, [stage, running]);
  useReportOnce(game, still, onDone, result);
  const who = current(game.turns);
  const byId = (id: string) => hikers.find((h) => h.id === id)!;

  const go = () => {
    const out = press(game);
    if (out === game) return;
    mgSfx('bike.hop', { volume: 0.7 });
    setGame(out);
  };
  useKeys(running, (k) => (k === ' ' || k === 'Enter' ? (go(), true) : false));
  useDemoBot(demo && running, game, (s, mem, rng) => ropeSwingBot(s, mem, rng), go);

  const reduced = useReducedMotion();
  const land = Math.round(landX(game));
  const dots = arcShown(game) ? arc(game) : [];
  const name = who ? byId(who).name.toUpperCase() : '';
  const order = game.turns.order;
  const across = order.filter((id) => game.outcomes[id] === 'across' && id !== who);
  const waiting = order.slice(game.turns.at + 1);
  const leaves = game.wind !== 0 ? [0, 1, 2, 3, 4, 5] : [];
  const word =
    game.stage === 'landed'
      ? 'ACROSS!'
      : game.stage === 'fell'
        ? 'SPLASH!'
        : game.snapped.length && game.stage === 'flight'
          ? 'SNAP!'
          : '';
  // The one swinging: their raised hand on the logic's point, feet FEET below.
  const swinger = chunkyByHand(game.x, game.y, SWINGER_SCALE);
  const armUp = game.stage === 'flight' || game.stage === 'hang' || game.stage === 'fell';
  const held = game.stage === 'hang' ? game.ropes[game.rope] : undefined;
  const trail =
    held && !reduced
      ? swingTrail(
          held.x,
          RW.anchorY,
          held.length,
          angleOf(held, game.time),
          ropeEnd(held, game.time).vx,
        )
      : [];
  const flow = reduced ? [] : [0, 1, 2, 3, 4];

  return (
    <GameShell
      ref={sceneRef}
      still={still}
      name="ROPE SWING"
      tier={tier}
      meter={{
        label: `ACROSS ${Object.values(game.outcomes).filter((o) => o === 'across').length}/${order.length}`,
        value:
          Object.values(game.outcomes).filter((o) => o === 'across').length /
          Math.max(1, order.length),
      }}
      hint="PRESS TO JUMP. PRESS AGAIN TO LET GO. LET GO ON THE FORWARD SWING TO FLY FAR."
      banner={!game.over && who && !playing(game.turns) ? `${name}, YOUR TURN` : null}
      hikers={hikers}
      word={(id) => turnWord(game.turns, id)}
      active={game.over ? undefined : who}
      onPointerDown={(e) => {
        if (!running || demo) return;
        e.preventDefault();
        go();
      }}
    >
      <Scene>
        {/* The gorge, the river, the start ledge's cliff and the branch. */}
        <PixelLayer href={ROPE_ART.background} width={320} height={240} />
        {flow.length > 0 && (
          <path
            d={pxPath(
              flow.map((k) => ({
                x: Math.round(((k * 70 + game.time * 18) % 340) - 20),
                y: RW.riverY - 4 + (k % 2) * 4,
                w: 6,
              })),
            )}
            fill={g(9)}
            shapeRendering="crispEdges"
          />
        )}
        {/* The landing ledge's cliff. */}
        <PixelLayer
          href={ROPE_ART.farCliff}
          x={land}
          y={FAR_CLIFF.top}
          width={FAR_CLIFF.w}
          height={FAR_CLIFF.h}
        />
        {/* The ropes: braided, with a knot at the end (not the one in the hiker's hands). */}
        {game.ropes.map((r, k) => {
          if (game.snapped.includes(k))
            return <Braid key={k} {...braid(r.x, RW.anchorY, r.x, RW.anchorY + 12, true)} />;
          const e = ropeEnd(r, game.time);
          return (
            <g key={k}>
              <Braid {...braid(r.x, RW.anchorY, e.x, e.y, r.frayed)} />
              {held !== r && (
                <PixelSprite
                  art={KNOT}
                  colors={KNOT_COLORS}
                  x={Math.round(e.x) - 3}
                  y={Math.round(e.y)}
                />
              )}
            </g>
          );
        })}
        {/* The landing arc. */}
        {dots.map((d, k) => (
          <rect
            key={k}
            x={Math.round(d.x)}
            y={Math.round(d.y + FEET / 2)}
            width={1}
            height={1}
            fill={g(1)}
            opacity={1 - k / dots.length}
          />
        ))}
        {/* Wind: leaves blowing. */}
        {leaves.map((k) => {
          const x = ((((k * 61 + game.time * game.wind * 2) % 340) + 340) % 340) - 10;
          return (
            <PixelSprite
              key={k}
              art={LEAF}
              colors={LEAF_COLORS}
              x={Math.round(x) - 1}
              y={Math.round(50 + k * 17 + Math.sin(game.time * 3 + k) * 4) - 1}
            />
          );
        })}
        {/* The hikers: waiting, across, and the one swinging (with the swing's trail). */}
        {/* The queue, the next one up in front. */}
        {waiting
          .map((id, k) => ({
            id,
            p: chunkyByFeet(RW.startX - 8 - k * 6, RW.ledgeY, SWINGER_SCALE),
          }))
          .reverse()
          .map(({ id, p }) => (
            <PixelHiker key={id} hiker={byId(id)} x={p.x} y={p.y} scale={SWINGER_SCALE} />
          ))}
        {across.map((id, k) => {
          const p = chunkyByFeet(Math.min(312, land + 14 + k * 9), RW.ledgeY, SWINGER_SCALE);
          return <PixelHiker key={id} hiker={byId(id)} x={p.x} y={p.y} scale={SWINGER_SCALE} />;
        })}
        {trail.length > 0 && <path d={pxPath(trail)} fill={g(9)} shapeRendering="crispEdges" />}
        {who && playing(game.turns) && (
          <PixelHiker
            hiker={byId(who)}
            x={swinger.x}
            y={swinger.y}
            scale={SWINGER_SCALE}
            armUp={armUp}
          />
        )}
        <text
          x={160}
          y={70}
          fontSize={7}
          textAnchor="middle"
          fill={game.stage === 'landed' ? g(1) : RED}
          fontFamily="var(--font-pixel)"
        >
          {word}
        </text>
      </Scene>
    </GameShell>
  );
}
