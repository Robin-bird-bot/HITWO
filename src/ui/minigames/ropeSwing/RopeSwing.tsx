/**
 * Rope Swing on the GPS (47-opportunities-and-new-challenges.md, section
 * 8.1): a river gorge from the side, a long branch across the top with
 * ropes swinging from it. Tier I shows a dotted landing arc; wind blows
 * leaves from Tier III; frayed ropes (dashed) snap from Tier IV.
 *
 * The look (50-gallery-mode-fixes-and-new-looks.md, section 10): a leafy
 * branch, braided ropes with knots, layered cliffs and a river gorge, and the
 * mock-ups' chunky hikers.
 *
 * The longer course (52-gallery-dodge-biome-games-and-muffin.md, section 5):
 * the camera follows the hiker across it, a strip under the HUD shows the
 * ropes and the hiker's spot, and holding (Space, a click, or on a phone a
 * finger anywhere or the strip's HOLD: 60-phone-controls.md, section 8.9)
 * powers up a jump on the bar beside the hiker; letting go jumps.
 *
 * Grab anywhere, red tops (57-minigame-changes.md, section 3): a grab above
 * the knot slides down to it with a zip; from Tier III the ropes' tops are
 * red, and grabbing there jerks the rope and drops the hiker (SLIPPED!).
 */
import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { BALANCE } from '../../../config/balance';
import { g, RED } from '../../../minigames/greens';
import { current, playing, turnWord } from '../../../minigames/quick/turns';
import { ropeSwingBot, type RopeSwingMove } from '../../../minigames/ropeSwing/bot';
import { ghostHands, ghostOf } from '../../../minigames/ropeSwing/ghost';
import {
  angleOf,
  arc,
  arcShown,
  FEET,
  landX,
  newRopeSwing,
  power,
  press,
  redShare,
  release,
  result,
  ropeEnd,
  tick,
} from '../../../minigames/ropeSwing/logic';
import { useDemoBot, useDemoMode } from '../demo';
import { Ghosts } from '../Ghosts';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { mgSfx } from '../sound';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { useReducedMotion } from '../../app/useReducedMotion';
import { usePhoneInput } from '../phone';
import { useHoldAnywhere } from '../phone/playTouch';
import { ROPE_SWING_PHONE } from './phoneRopeSwing';
import { GameShell, Scene } from '../shell/GameShell';
import { PixelLayer } from '../shell/PixelLayer';
import { PixelHiker, PixelSprite } from '../shell/PixelSprite';
import { chunkyByFeet, chunkyByHand, pxPath, type Px } from '../shell/pixelPlacement';
import {
  braid,
  BRAID,
  FAR_CLIFF,
  FAR_PARALLAX,
  KNOT,
  KNOT_COLORS,
  LAYER_W,
  LEAF,
  LEAF_COLORS,
  NEAR_CLIFF,
  POWER_BAR,
  type BraidPx,
  powerFill,
  RED_BRAID,
  ROPE_ART,
  STRIP,
  stripX,
  SWINGER_SCALE,
  swingTrail,
} from './ropeArt';
import { useFed } from '../fed';

const RW = BALANCE.minigames.ropeSwing;

/** A braided rope's pixels: its shadow, then its light and dark turns; its red top in reds. */
function Braid({ dark, light, shade, red }: BraidPx & { red: BraidPx }) {
  return (
    <g shapeRendering="crispEdges">
      <path d={pxPath(shade)} fill={BRAID.shade} />
      <path d={pxPath(light)} fill={BRAID.light} />
      <path d={pxPath(dark)} fill={BRAID.dark} />
      {red.shade.length > 0 && (
        <>
          <path d={pxPath(red.shade)} fill={RED_BRAID.shade} />
          <path d={pxPath(red.light)} fill={RED_BRAID.light} />
          <path d={pxPath(red.dark)} fill={RED_BRAID.dark} />
        </>
      )}
    </g>
  );
}

/** The power bar beside the hiker: a frame, the fill, and a marker at its level. */
function PowerBar({ x, y, value }: { x: number; y: number; value: number }) {
  const fill = powerFill(value);
  const level = y + fill.y;
  return (
    <g shapeRendering="crispEdges">
      <rect x={x} y={y} width={POWER_BAR.w} height={POWER_BAR.h} fill={g(1)} />
      <rect x={x + 1} y={y + 1} width={POWER_BAR.w - 2} height={POWER_BAR.h - 2} fill={g(9)} />
      {fill.h > 0 && (
        <rect x={x + 1} y={level} width={POWER_BAR.w - 2} height={fill.h} fill={g(2)} />
      )}
      <path
        d={`M${x + POWER_BAR.w + 1} ${level} l3 -2 v4 z`}
        fill={g(1)}
        shapeRendering="crispEdges"
      />
    </g>
  );
}

export function RopeSwing({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const [game, setGame] = useFed('game', () =>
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
    // A grab above the knot zips down to it; a red top slips off.
    if (stage === 'slide' || stage === 'slip') mgSfx('rope.slide', { rate: RW.slideRate });
    if (stage === 'hang') mgSfx('rope.join');
    if (stage === 'fell') mgSfx('crossing.splash');
    if (stage === 'landed') mgSfx('climb.grab');
  }, [stage, running]);
  useReportOnce(game, still, onDone, result);
  const who = current(game.turns);
  const byId = (id: string) => hikers.find((h) => h.id === id)!;

  // Hold to power up, let go to jump (a tap jumps with almost no power).
  // One hop sound per jump, though a let-go can arrive twice (the button's
  // pointer-up and pointer-leave) before the screen catches up.
  const hopFor = useRef<number | null>(null);
  const down = () => setGame((s) => press(s));
  const up = () => {
    const jumps = game.stage !== 'flight' && release(game).stage === 'flight';
    if (jumps && hopFor.current !== game.chargeAt) {
      hopFor.current = game.chargeAt;
      mgSfx('bike.hop', { volume: 0.7 });
    }
    setGame((s) => release(s));
  };
  const act = (m: RopeSwingMove) => (m === 'down' ? down() : up());
  useKeys(
    running,
    (k) => (k === ' ' || k === 'Enter' ? (down(), true) : false),
    (k) => {
      if (k === ' ' || k === 'Enter') up();
    },
  );
  useDemoBot(demo && running, game, (s, mem, rng) => ropeSwingBot(s, mem, rng), act);
  // Phone mode (section 8.9): a finger anywhere or HOLD is the same hold.
  const phone = usePhoneInput(ROPE_SWING_PHONE);
  const holdAnywhere = useHoldAnywhere(phone, 'hold', running, (on) => (on ? down() : up()));

  const reduced = useReducedMotion();
  const land = Math.round(landX(game));
  const dots = arcShown(game) ? arc(game) : [];
  const name = who ? byId(who).name.toUpperCase() : '';
  const order = game.turns.order;
  const across = order.filter((id) => game.outcomes[id] === 'across' && id !== who);
  const waiting = order.slice(game.turns.at + 1);
  const leaves = game.wind !== 0 ? [0, 1, 2, 3, 4, 5] : [];
  const slipping = game.stage === 'slip' || (game.slipped && game.stage === 'flight');
  const word =
    game.stage === 'landed'
      ? 'ACROSS!'
      : game.stage === 'fell'
        ? 'SPLASH!'
        : slipping
          ? 'SLIPPED!'
          : game.snapped.length && game.stage === 'flight'
            ? 'SNAP!'
            : '';
  // The camera, a whole unit at a time so the pixel art stays crisp.
  const cam = Math.round(game.camX);
  const course = game.course;
  // The far layer's tiles, moving slower (or with the camera, with Reduced Motion).
  const farCam = Math.round(cam * (reduced ? 1 : FAR_PARALLAX));
  const farFirst = Math.floor(farCam / LAYER_W);
  const gorgeTiles = Array.from({ length: Math.ceil(course / LAYER_W) }, (_, k) => k * LAYER_W);
  // The one swinging: their raised hand on the logic's point, feet FEET below.
  // Grabbing a red top, the rope jerks them (still with Reduced Motion).
  const jerk = game.stage === 'slip' && !reduced ? Math.round(Math.sin(game.stageTime * 70)) : 0;
  const swinger = chunkyByHand(game.x + jerk, game.y, SWINGER_SCALE);
  const armUp = game.stage !== 'ledge' && game.stage !== 'landed';
  const red = redShare(tier);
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
  const flow: Px[] = reduced
    ? []
    : Array.from({ length: Math.ceil(course / 70) + 1 }, (_, k) => ({
        x: Math.round(((k * 70 + game.time * 18) % (course + 20)) - 20),
        y: RW.riverY - 4 + (k % 2) * 4,
        w: 6,
      }));
  const swinging = who !== undefined && playing(game.turns);
  const charging = swinging && game.chargeAt !== null;
  // The demo lights HOLD while the bot powers up.
  const botHolding = demo && charging;
  useEffect(() => {
    phone.mirror('hold', botHolding);
  }, [phone, botHolding]);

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
      hint={phone.on ? ROPE_SWING_PHONE.hint : 'HOLD SPACE TO POWER UP · LET GO TO JUMP'}
      banner={!game.over && who && !playing(game.turns) ? `${name}, YOUR TURN` : null}
      hikers={hikers}
      word={(id) => turnWord(game.turns, id)}
      active={game.over ? undefined : who}
      {...(phone.on
        ? holdAnywhere
        : {
            onPointerDown: (e: ReactPointerEvent) => {
              if (!running || demo) return;
              e.preventDefault();
              // Letting go anywhere jumps, even off the screen.
              (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
              down();
            },
            onPointerUp: () => {
              if (!running || demo) return;
              up();
            },
          })}
    >
      <Scene>
        {/* The sky, the mountains and the pines, tiling with a slow parallax. */}
        {[0, 1].map((k) => (
          <PixelLayer
            key={farFirst + k}
            href={ROPE_ART.far}
            x={(farFirst + k) * LAYER_W - farCam}
            width={LAYER_W}
            height={240}
          />
        ))}
        {/* The course, under the camera. */}
        <g transform={`translate(${-cam} 0)`}>
          {/* The river and the branch, tiling across the course. */}
          {gorgeTiles.map((x) =>
            x + LAYER_W < cam || x > cam + LAYER_W ? null : (
              <PixelLayer key={x} href={ROPE_ART.gorge} x={x} width={LAYER_W} height={240} />
            ),
          )}
          {flow.length > 0 && <path d={pxPath(flow)} fill={g(9)} shapeRendering="crispEdges" />}
          {/* The start ledge's cliff and the landing ledge's. */}
          <PixelLayer
            href={ROPE_ART.nearCliff}
            y={NEAR_CLIFF.top}
            width={NEAR_CLIFF.w}
            height={NEAR_CLIFF.h}
          />
          <PixelLayer
            href={ROPE_ART.farCliff}
            x={land}
            y={FAR_CLIFF.top}
            width={FAR_CLIFF.w}
            height={FAR_CLIFF.h}
          />
          {/* The ropes: braided, with a knot at the end (not the one in the hiker's hands). */}
          {game.ropes.map((r, k) => {
            // The red top's share of the stub left by a snapped rope.
            if (game.snapped.includes(k))
              return (
                <Braid
                  key={k}
                  {...braid(r.x, RW.anchorY, r.x, RW.anchorY + 12, true, (red * r.length) / 12)}
                />
              );
            const e = ropeEnd(r, game.time);
            return (
              <g key={k}>
                <Braid {...braid(r.x, RW.anchorY, e.x, e.y, r.frayed, red)} />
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
          {/* The landing arc, with the bar's power now. */}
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
            const p = chunkyByFeet(
              Math.min(course - 8, land + 14 + k * 9),
              RW.ledgeY,
              SWINGER_SCALE,
            );
            return <PixelHiker key={id} hiker={byId(id)} x={p.x} y={p.y} scale={SWINGER_SCALE} />;
          })}
          {/* Online, the others on the same ropes. */}
          <Ghosts
            mine={ghostOf(game)}
            nameAt={(o) => {
              const p = ghostHands(game, o);
              return { x: p.x, y: p.y - 5 };
            }}
            draw={(o, c) => {
              const p = ghostHands(game, o);
              const at = chunkyByHand(p.x, p.y, SWINGER_SCALE);
              return (
                <PixelHiker
                  hiker={{ color: c }}
                  x={at.x}
                  y={at.y}
                  scale={SWINGER_SCALE}
                  armUp={!!o.up}
                />
              );
            }}
          />
          {trail.length > 0 && <path d={pxPath(trail)} fill={g(9)} shapeRendering="crispEdges" />}
          {swinging && (
            <PixelHiker
              hiker={byId(who)}
              x={swinger.x}
              y={swinger.y}
              scale={SWINGER_SCALE}
              armUp={armUp}
            />
          )}
          {/* The power bar, while holding. */}
          {charging && (
            <PowerBar
              x={Math.round(game.x) + POWER_BAR.gap}
              y={Math.round(game.y) - POWER_BAR.up}
              value={power(game)}
            />
          )}
        </g>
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
        {/* The course strip: the ropes as dots, and the hiker's spot. */}
        <g shapeRendering="crispEdges">
          <rect x={STRIP.x} y={STRIP.y} width={STRIP.w} height={STRIP.h} fill={g(1)} />
          <rect
            x={STRIP.x + 1}
            y={STRIP.y + 1}
            width={STRIP.w - 2}
            height={STRIP.h - 2}
            fill={g(9)}
          />
          {game.ropes.map((r, k) => (
            <rect
              key={k}
              x={Math.round(stripX(r.x, course)) - 1}
              y={STRIP.y + STRIP.h / 2 - 1}
              width={2}
              height={2}
              fill={game.snapped.includes(k) ? g(5) : g(1)}
            />
          ))}
          {swinging && (
            <rect
              x={Math.round(stripX(game.x, course)) - 1}
              y={STRIP.y + 2}
              width={3}
              height={STRIP.h - 4}
              fill={byId(who).color}
            />
          )}
        </g>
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
