/**
 * Coastal Cliff on the GPS (47-opportunities-and-new-challenges.md, section
 * 8.6; run then jump, 48-hikers-games-and-gallery.md, section 6.6): the
 * cliff top from the side, wider than the screen. It opens on the edge and
 * the goal zone, then pans back to the hikers.
 *
 * - **Run** (50-gallery-mode-fixes-and-new-looks.md, section 8): press left
 *   and right in turn (A and D, ← and →, or ◀ RUN and RUN ▶ on a phone) to
 *   fill the speed bar. The same side twice slows you down and says SLOW
 *   DOWN! TAKE TURNS. The camera follows the runner.
 * - **Jump:** near the rock the game slows down and the ↑ prompt shows, its
 *   ring closing on the rock. Press W, Space or ↑, or click (JUMP in the
 *   right strip on a phone: 60-phone-controls.md, section 8) to jump; later
 *   is farther. Reach the rock without jumping and you
 *   trip.
 * - **Land:** short (or tripped) goes back; past the zone goes over the edge.
 *
 * The Dec 6 look (50-gallery-mode-fixes-and-new-looks.md, section 10; mock-up
 * `docs/mockups/dec6/coastal-cliff/running.png`): the Oregon coast panning
 * slower behind the layered cliff, the rock, the chunky hiker in their color,
 * the jump key's closing ring and the segmented speed gauge. The art is in
 * `art.ts`.
 */
import { useEffect, useRef, useState } from 'react';
import { BALANCE } from '../../../config/balance';
import { coastalCliffBot } from '../../../minigames/coastalCliff/bot';
import {
  jump,
  newCoastalCliff,
  promptX,
  result,
  stride,
  tick,
  tookSameSide,
  zoneAt,
  type CoastalCliffState,
  type RunSide,
} from '../../../minigames/coastalCliff/logic';
import { g, RED } from '../../../minigames/greens';
import { current, playing, turnWord } from '../../../minigames/quick/turns';
import { useReducedMotion } from '../../app/useReducedMotion';
import { useDemoBot, useDemoMode } from '../demo';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { mgSfx } from '../sound';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { usePhoneInput } from '../phone';
import { GameShell, Scene } from '../shell/GameShell';
import { COASTAL_CLIFF_PHONE } from './phoneCoastalCliff';
import { PixelHiker, PixelSprite } from '../shell/PixelSprite';
import { ellipseRows, ringRows, rrectRows } from '../shell/pixelShapes';
import {
  CLIFF,
  COAST,
  coastX,
  GAUGE,
  GAUGE_SEGMENTS,
  gaugeSegment,
  hikerAt,
  KEY_RING,
  keyAt,
  litSegments,
  PENNANT,
  ROCK,
  UP_ARROW,
} from './art';

const CC = BALANCE.minigames.coastalCliff;
const SEA_Y = 178;
const PIXELATED = { imageRendering: 'pixelated' } as const;
const clampCam = (x: number) => Math.max(0, Math.min(CC.worldWidth - 320, x));

/** Run keys: press left and right in turn. */
const RUN_KEYS: Readonly<Record<string, RunSide>> = {
  a: 'left',
  ArrowLeft: 'left',
  d: 'right',
  ArrowRight: 'right',
};
/** Jump keys (Enter too, as before). */
const JUMP_KEYS = new Set(['w', ' ', 'ArrowUp', 'Enter']);

/** The hint (`game:coastal:hint`); a phone's is the scheme's. */
const HINT =
  'PRESS ← → (OR A D) IN TURN TO RUN. W, SPACE OR ↑ TO JUMP. LATER GOES FARTHER, BUT DON’T TRIP ON THE ROCK.';
/** The same side twice (`game:coastal:same`). */
const SAME_SIDE_WORD = 'SLOW DOWN! TAKE TURNS.';

/** The words when a hiker lands. */
const LANDED: Readonly<Record<string, string>> = {
  made: 'MADE IT!',
  short: 'TOO SHORT: BACK YOU GO',
  trip: 'TRIPPED ON THE ROCK: BACK YOU GO',
  over: 'OVER THE EDGE!',
};

export function CoastalCliff({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const phone = usePhoneInput(COASTAL_CLIFF_PHONE);
  const [game, setGame] = useState(() =>
    newCoastalCliff(
      { tier, ...(typeof settings.zone === 'number' ? { zone: settings.zone } : {}) },
      hikers.map((h) => h.id),
      seed,
    ),
  );
  const sceneRef = useRef<HTMLDivElement>(null);
  const running = !still && !game.over;
  const demo = useDemoMode();
  useFixedLoop(running, setGame, tick);
  // The slow-down's whoosh, the trip's thud and the same side's buzz, once each.
  const heard = useRef<Pick<CoastalCliffState, 'stage' | 'landing' | 'sameAt'>>(game);
  useEffect(() => {
    const was = heard.current;
    heard.current = game;
    if (still) return;
    if (game.stage === 'prompt' && was.stage === 'run') mgSfx('dodge.whoosh', { volume: 0.6 });
    if (game.landing === 'trip' && was.landing !== 'trip') mgSfx('climb.fall');
    if (game.sameAt !== null && game.sameAt !== was.sameAt) mgSfx('mg.wrong', { volume: 0.5 });
  }, [game, still]);
  useReportOnce(game, still, onDone, result);
  const who = current(game.turns);
  const byId = (id: string) => hikers.find((h) => h.id === id)!;

  const press = (side: RunSide) => setGame((s) => stride(s, side));
  const leap = () => {
    const out = jump(game);
    if (out === game) return;
    mgSfx('bike.hop');
    setGame(out);
  };
  useKeys(running, (k) => {
    if (k in RUN_KEYS) {
      press(RUN_KEYS[k]!);
      return true;
    }
    if (JUMP_KEYS.has(k)) {
      leap();
      return true;
    }
    return false;
  });
  // The demo's bot lights the strip's button it pressed (a phone's pop-up).
  const [botPress, setBotPress] = useState<{ m: RunSide | 'jump'; at: number } | null>(null);
  useDemoBot(demo && running, game, coastalCliffBot, (m) => {
    setBotPress({ m, at: game.time });
    if (m === 'jump') leap();
    else press(m);
  });
  const botLit =
    demo && botPress && game.time - botPress.at < BALANCE.phone.reaction.mirrorSec
      ? botPress.m
      : null;
  useEffect(() => {
    phone.mirror('left', botLit === 'left');
    phone.mirror('right', botLit === 'right');
    phone.mirror('jump', botLit === 'jump');
  }, [phone, botLit]);

  const st = game.stageTime;
  const g0 = CC.groundY;
  // The jumper: standing, running, flying, tripped or landed (over the edge: falling to the sea).
  const jumper = (() => {
    const stride = Math.floor(game.x / 9) % 2 === 1;
    switch (game.stage) {
      case 'run':
      case 'prompt':
        return { x: game.x, y: g0, armUp: stride, tilt: 0 };
      case 'flight': {
        const k = st / CC.flightSec;
        const span = game.landX - game.takeoffX;
        return {
          x: game.takeoffX + span * k,
          y: g0 - Math.sin(Math.PI * k) * Math.max(30, span * 0.14),
          armUp: true,
          tilt: 0,
        };
      }
      case 'landed':
        if (game.landing === 'trip')
          return {
            x: CC.rockX + Math.min(1, st * 3) * 14,
            y: g0,
            armUp: false,
            tilt: Math.min(1, st * 4) * 80,
          };
        if (game.landing === 'over')
          return {
            x: game.landX,
            y: Math.min(SEA_Y, g0 + st * st * 160),
            armUp: true,
            tilt: 0,
          };
        return { x: game.landX, y: g0, armUp: game.landing === 'made', tilt: 0 };
      default:
        return { x: CC.startX, y: g0, armUp: false, tilt: 0 };
    }
  })();
  // The camera: the opening pan, then it follows the jumper.
  const cam = (() => {
    if (game.stage === 'intro') {
      const pan = Math.max(0, st - CC.introSec) / CC.panSec;
      const k = Math.min(1, pan);
      return clampCam(CC.worldWidth - 320) * (1 - k * k * (3 - 2 * k));
    }
    if (game.stage === 'ready')
      return game.turns.at > 0 ? clampCam(game.landX - 120) * Math.max(0, 1 - st / 0.6) : 0;
    return clampCam(jumper.x - 120);
  })();
  const zone = zoneAt(game, game.time);
  const name = who ? byId(who).name.toUpperCase() : '';
  const waiting = game.turns.order.slice(game.turns.at + 1).map((id) => byId(id));
  const landedWord = game.stage === 'landed' && game.landing ? LANDED[game.landing]! : '';
  const slow = game.stage === 'prompt';
  // The prompt's ring closes as the jumper reaches the rock.
  const ring = slow ? 1 - (game.x - promptX()) / CC.promptDist : 0;
  const showSpeed = game.stage === 'ready' || game.stage === 'run' || slow;
  const sameSide = game.stage === 'run' && tookSameSide(game);
  const reduced = useReducedMotion();
  const camX = Math.round(cam);
  const at = hikerAt(jumper.x, jumper.y);
  const striding = game.stage === 'run' || slow;
  const key = keyAt(at.x, at.y);
  const ringR = Math.round(KEY_RING.inner + KEY_RING.travel * Math.max(0, Math.min(1, ring)));
  const splash = Math.round(4 + st * 8);
  const lit = litSegments(game.speed);
  const windLen = Math.round(6 + Math.abs(game.wind) / 2);

  return (
    <GameShell
      ref={sceneRef}
      still={still}
      name="COASTAL CLIFF"
      tier={tier}
      meter={{ label: 'SPEED', value: game.speed, live: game.stage === 'run' }}
      hint={phone.on ? COASTAL_CLIFF_PHONE.hint : HINT}
      banner={!game.over && who && !playing(game.turns) ? `${name}, YOUR TURN` : null}
      hikers={hikers}
      word={(id) =>
        game.outcomes[id] === 'over' && game.over ? 'OVER THE EDGE' : turnWord(game.turns, id)
      }
      active={game.over ? undefined : who}
      onPointerDown={(e) => {
        // A click jumps; on a phone the strips' buttons do it all.
        if (!running || demo || phone.on) return;
        e.preventDefault();
        leap();
      }}
    >
      <Scene>
        {/* The coast, panning at half the camera's speed. */}
        <image
          href={COAST.href}
          x={coastX(cam)}
          width={COAST.w}
          height={COAST.h}
          style={PIXELATED}
        />
        <g transform={`translate(${-camX} 0)`}>
          {/* The cliff, the world's width, its edge at edgeX. */}
          <image href={CLIFF.href} y={CLIFF.y} width={CLIFF.w} height={CLIFF.h} style={PIXELATED} />
          <g shapeRendering="crispEdges">
            {/* The goal zone: lighter grass between two flags. */}
            <rect
              x={Math.round(zone.from)}
              y={g0 - 2}
              width={Math.round(zone.to) - Math.round(zone.from)}
              height={4}
              fill={g(7)}
            />
            {[zone.from, zone.to].map((x, k) => (
              <g key={k}>
                <rect x={Math.round(x)} y={g0 - 18} width={1} height={18} fill={g(1)} />
                <PixelSprite art={PENNANT} colors={{ a: g(1) }} x={Math.round(x) + 1} y={g0 - 18} />
              </g>
            ))}
            {/* The wind flag: its pennant streams the way the wind blows, longer for a stronger one. */}
            {game.wind !== 0 && (
              <g>
                <rect
                  x={Math.round(zone.from) - 40}
                  y={g0 - 30}
                  width={1}
                  height={30}
                  fill={g(1)}
                />
                {Array.from({ length: 7 }, (_, j) => {
                  const len = Math.max(1, Math.round(windLen * (1 - Math.abs(j - 3) / 4)));
                  const pole = Math.round(zone.from) - 40;
                  return (
                    <rect
                      key={j}
                      x={game.wind > 0 ? pole + 1 : pole - len}
                      y={g0 - 30 + j}
                      width={len}
                      height={1}
                      fill={g(2)}
                    />
                  );
                })}
              </g>
            )}
          </g>
          {/* The rock at the end of the run-up. */}
          <image
            href={ROCK.href}
            x={CC.rockX}
            y={ROCK.y}
            width={ROCK.w}
            height={ROCK.h}
            style={PIXELATED}
          />
          {/* The waiting hikers and the jumper. */}
          {waiting
            .map((h, k) => ({ h, k }))
            .reverse()
            .map(({ h, k }) => {
              const p = hikerAt(CC.startX - 14 - k * 14, g0);
              return <PixelHiker key={h.id} hiker={h} x={p.x} y={p.y} />;
            })}
          {who && playing(game.turns) && (
            <g>
              {/* Running: speed lines behind, dust off the heels (the mock-up's). */}
              {striding && game.speed > 0.25 && (
                <g shapeRendering="crispEdges">
                  {[0, 1, 2, 3].map((k) => (
                    <rect
                      key={`l${k}`}
                      x={at.x - 24 - k * 4}
                      y={at.y + 8 + k * 5}
                      width={14 - k * 2}
                      height={1}
                      fill={g(6)}
                    />
                  ))}
                  {(
                    [
                      [-4, 30],
                      [-8, 29],
                      [-11, 31],
                    ] as const
                  ).map(([dx, dy], k) => (
                    <rect
                      key={`d${k}`}
                      x={at.x + dx}
                      y={at.y + dy}
                      width={2}
                      height={2}
                      fill={g(7)}
                    />
                  ))}
                </g>
              )}
              <g
                transform={
                  jumper.tilt
                    ? `rotate(${reduced ? 80 : jumper.tilt} ${Math.round(jumper.x)} ${Math.round(jumper.y)})`
                    : undefined
                }
              >
                <PixelHiker hiker={byId(who)} x={at.x} y={at.y} armUp={jumper.armUp} />
              </g>
            </g>
          )}
          {/* The prompt: the jump key over the runner, its ring closing as they reach the rock. */}
          {slow && (
            <g>
              <PixelSprite
                art={ringRows(ringR)}
                colors={{ o: g(1) }}
                x={key.cx - ringR}
                y={key.cy - ringR}
              />
              <PixelSprite
                art={ringRows(KEY_RING.inner)}
                colors={{ o: g(5) }}
                x={key.cx - KEY_RING.inner}
                y={key.cy - KEY_RING.inner}
              />
              <PixelSprite
                art={rrectRows(14, 14, 3)}
                colors={{ f: g(9), o: g(1) }}
                x={key.cx - 7}
                y={key.cy - 7}
              />
              <PixelSprite art={UP_ARROW} colors={{ a: g(1) }} x={key.cx - 2} y={key.cy - 3} />
            </g>
          )}
          {game.stage === 'landed' && game.landing === 'over' && st > 0.5 && (
            <PixelSprite
              art={ellipseRows(2 * splash + 1, 2 * Math.round(1.5 + st) + 1, { fill: false })}
              colors={{ o: g(9) }}
              x={Math.round(game.landX) - splash}
              y={SEA_Y - Math.round(1.5 + st)}
            />
          )}
        </g>
        {/* Slowed down: the screen's edges darken. */}
        {slow && (
          <rect
            width={320}
            height={240}
            fill="none"
            stroke={g(1)}
            strokeOpacity={0.35}
            strokeWidth={18}
          />
        )}
        {/* The speed gauge (the mock-up's): ten segments, lit from the bottom. */}
        {showSpeed && (
          <g data-gauge={lit}>
            <image
              href={GAUGE.href}
              x={GAUGE.x}
              y={GAUGE.y}
              width={GAUGE.w}
              height={GAUGE.h}
              style={PIXELATED}
            />
            <g shapeRendering="crispEdges">
              {Array.from({ length: GAUGE_SEGMENTS }, (_, k) => {
                const b = gaugeSegment(k);
                return (
                  <rect
                    key={k}
                    x={b.x}
                    y={b.y}
                    width={b.w}
                    height={b.h}
                    fill={k < lit ? g(3) : g(7)}
                  />
                );
              })}
            </g>
            <text
              x={GAUGE.x + GAUGE.w / 2}
              y={33}
              fontSize={4}
              textAnchor="middle"
              fill={g(1)}
              fontFamily="var(--font-pixel)"
            >
              SPEED
            </text>
          </g>
        )}
        <text
          x={160}
          y={44}
          fontSize={6.5}
          textAnchor="middle"
          fill={game.landing === 'made' ? g(1) : RED}
          fontFamily="var(--font-pixel)"
        >
          {sameSide ? SAME_SIDE_WORD : landedWord}
        </text>
      </Scene>
    </GameShell>
  );
}
