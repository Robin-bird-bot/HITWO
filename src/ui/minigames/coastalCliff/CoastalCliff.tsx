/**
 * Coastal Cliff on the GPS (47-opportunities-and-new-challenges.md, section
 * 8.6; run then jump, 48-hikers-games-and-gallery.md, section 6.6): the
 * cliff top from the side, wider than the screen. It opens on the edge and
 * the goal zone, then pans back to the hikers.
 *
 * - **Run:** mash Space (or alternate A/D or ← →, or tap) to fill the speed
 *   bar; the camera follows the runner.
 * - **Jump:** near the rock the game slows down and the ↑ prompt shows, its
 *   ring closing on the rock. Press ↑ (or W, Enter, a tap) to jump; later is
 *   farther. Reach the rock without jumping and you trip.
 * - **Land:** short (or tripped) goes back; past the zone goes over the edge.
 */
import { useEffect, useRef, useState } from 'react';
import { BALANCE } from '../../../config/balance';
import { coastalCliffBot } from '../../../minigames/coastalCliff/bot';
import {
  jump,
  mash,
  newCoastalCliff,
  promptX,
  result,
  tick,
  zoneAt,
  type CoastalCliffState,
  type MashSide,
} from '../../../minigames/coastalCliff/logic';
import { g, RED } from '../../../minigames/greens';
import { current, playing, turnWord } from '../../../minigames/quick/turns';
import { useDemoBot, useDemoMode } from '../demo';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { mgSfx } from '../sound';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { GameShell, Scene } from '../shell/GameShell';
import { HikerFigure } from '../shell/HikerFigure';

const CC = BALANCE.minigames.coastalCliff;
const SEA_Y = 178;
const clampCam = (x: number) => Math.max(0, Math.min(CC.worldWidth - 320, x));

/** Mash keys: Space has no side; A/D and ← → count when the side changes. */
const MASH_KEYS: Readonly<Record<string, MashSide>> = {
  ' ': null,
  a: 'left',
  ArrowLeft: 'left',
  d: 'right',
  ArrowRight: 'right',
};
const JUMP_KEYS = new Set(['ArrowUp', 'w', 'Enter']);

/** The words when a hiker lands. */
const LANDED: Readonly<Record<string, string>> = {
  made: 'MADE IT!',
  short: 'TOO SHORT: BACK YOU GO',
  trip: 'TRIPPED ON THE ROCK: BACK YOU GO',
  over: 'OVER THE EDGE!',
};

export function CoastalCliff({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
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
  // The slow-down's whoosh and the trip's thud, once each.
  const heard = useRef<Pick<CoastalCliffState, 'stage' | 'landing'>>(game);
  useEffect(() => {
    const was = heard.current;
    heard.current = game;
    if (still) return;
    if (game.stage === 'prompt' && was.stage === 'run') mgSfx('dodge.whoosh', { volume: 0.6 });
    if (game.landing === 'trip' && was.landing !== 'trip') mgSfx('climb.fall');
  }, [game, still]);
  useReportOnce(game, still, onDone, result);
  const who = current(game.turns);
  const byId = (id: string) => hikers.find((h) => h.id === id)!;

  const press = (side: MashSide) => setGame((s) => mash(s, side));
  const leap = (via: 'key' | 'tap') => {
    const out = jump(game, via);
    if (out === game) return;
    mgSfx('bike.hop');
    setGame(out);
  };
  useKeys(running, (k) => {
    if (k in MASH_KEYS) {
      press(MASH_KEYS[k]!);
      return true;
    }
    if (JUMP_KEYS.has(k)) {
      leap('key');
      return true;
    }
    return false;
  });
  useDemoBot(demo && running, game, coastalCliffBot, (m) =>
    m === 'jump' ? leap('key') : press(null),
  );

  const st = game.stageTime;
  const g0 = CC.groundY;
  // The jumper: standing, running, flying, tripped or landed (over the edge: falling to the sea).
  const jumper = (() => {
    const stride = Math.floor(game.x / 9) % 2 ? 'walk1' : 'walk2';
    switch (game.stage) {
      case 'run':
      case 'prompt':
        return { x: game.x, y: g0, pose: stride, tilt: 0 } as const;
      case 'flight': {
        const k = st / CC.flightSec;
        const span = game.landX - game.takeoffX;
        return {
          x: game.takeoffX + span * k,
          y: g0 - Math.sin(Math.PI * k) * Math.max(30, span * 0.14),
          pose: 'walk1',
          tilt: 0,
        } as const;
      }
      case 'landed':
        if (game.landing === 'trip')
          return {
            x: CC.rockX + Math.min(1, st * 3) * 14,
            y: g0,
            pose: 'stand',
            tilt: Math.min(1, st * 4) * 80,
          } as const;
        if (game.landing === 'over')
          return {
            x: game.landX,
            y: Math.min(SEA_Y, g0 + st * st * 160),
            pose: 'stand',
            tilt: 0,
          } as const;
        return { x: game.landX, y: g0, pose: 'stand', tilt: 0 } as const;
      default:
        return { x: CC.startX, y: g0, pose: 'stand', tilt: 0 } as const;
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

  return (
    <GameShell
      ref={sceneRef}
      still={still}
      name="COASTAL CLIFF"
      tier={tier}
      meter={{ label: 'SPEED', value: game.speed, live: game.stage === 'run' }}
      hint={
        slow
          ? 'NOW! PRESS ↑ (OR TAP) TO JUMP. LATER GOES FARTHER, BUT DON’T TRIP ON THE ROCK.'
          : 'MASH SPACE (OR A/D, ← →, OR TAP) TO RUN. LAND IN THE GOAL ZONE: NOT SHORT, NOT OVER THE EDGE.'
      }
      banner={!game.over && who && !playing(game.turns) ? `${name}, YOUR TURN` : null}
      hikers={hikers}
      word={(id) =>
        game.outcomes[id] === 'over' && game.over ? 'OVER THE EDGE' : turnWord(game.turns, id)
      }
      active={game.over ? undefined : who}
      onPointerDown={(e) => {
        if (!running || demo) return;
        e.preventDefault();
        if (game.stage === 'prompt') leap('tap');
        else press(null);
      }}
    >
      <Scene>
        <rect width={320} height={240} fill={g(8)} />
        <g transform={`translate(${-cam} 0)`}>
          {/* The sea, a sea stack, the cliff top. */}
          <rect
            x={0}
            y={SEA_Y - 4 + Math.sin(game.time * 1.3) * 1.5}
            width={CC.worldWidth}
            height={40}
            fill={g(4)}
          />
          <path d={`M${CC.edgeX + 20} ${SEA_Y} l6 -70 h16 l6 70z`} fill={g(2)} />
          <path d={`M0 ${g0} H${CC.edgeX} l-8 ${SEA_Y - g0} H0z`} fill={g(3)} />
          <rect x={0} y={g0} width={CC.edgeX} height={4} fill={g(2)} />
          {/* The goal zone: a grassy shelf with two flags. */}
          <rect x={zone.from} y={g0 - 2} width={zone.to - zone.from} height={6} fill={g(6)} />
          {[zone.from, zone.to].map((x, k) => (
            <g key={k}>
              <line x1={x} y1={g0} x2={x} y2={g0 - 18} stroke={g(0)} strokeWidth={1} />
              <path d={`M${x} ${g0 - 18} l9 3 l-9 3z`} fill={g(0)} />
            </g>
          ))}
          {/* The wind flag. */}
          {game.wind !== 0 && (
            <g>
              <line
                x1={zone.from - 40}
                y1={g0}
                x2={zone.from - 40}
                y2={g0 - 30}
                stroke={g(1)}
                strokeWidth={1}
              />
              <path
                d={`M${zone.from - 40} ${g0 - 30} l${Math.sign(game.wind) * (6 + Math.abs(game.wind) / 2)} 3 l${-Math.sign(game.wind) * (6 + Math.abs(game.wind) / 2)} 3z`}
                fill={RED}
              />
            </g>
          )}
          {/* The rock at the end of the run-up. */}
          <path
            d={`M${CC.rockX} ${g0} l2 -6 l5 -3 l6 2 l3 7z`}
            fill={g(1)}
            stroke={g(0)}
            strokeWidth={0.5}
          />
          {/* The waiting hikers and the jumper. */}
          {waiting.map((h, k) => (
            <HikerFigure key={h.id} hiker={h} x={CC.startX - 14 - k * 14} y={g0} scale={1.6} />
          ))}
          {who && playing(game.turns) && (
            <g transform={`rotate(${jumper.tilt} ${jumper.x} ${jumper.y})`}>
              <HikerFigure
                hiker={byId(who)}
                x={jumper.x}
                y={jumper.y}
                pose={jumper.pose}
                scale={1.8}
              />
            </g>
          )}
          {/* The prompt: an ↑ key over the runner, its ring closing on the rock. */}
          {slow && (
            <g>
              <circle
                cx={game.x}
                cy={g0 - 44}
                r={9 + 14 * ring}
                fill="none"
                stroke={RED}
                strokeWidth={1.2}
              />
              <rect
                x={game.x - 8}
                y={g0 - 52}
                width={16}
                height={16}
                rx={2}
                fill={g(9)}
                stroke={g(0)}
                strokeWidth={1}
              />
              <text
                x={game.x}
                y={g0 - 40}
                fontSize={10}
                textAnchor="middle"
                fill={g(0)}
                fontFamily="var(--font-pixel)"
              >
                ↑
              </text>
            </g>
          )}
          {game.stage === 'landed' && game.landing === 'over' && st > 0.5 && (
            <ellipse
              cx={game.landX}
              cy={SEA_Y}
              rx={4 + st * 8}
              ry={1.5 + st}
              fill="none"
              stroke={g(9)}
              strokeWidth={1}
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
        {/* The speed bar. */}
        {showSpeed && (
          <g>
            <rect
              x={296}
              y={40}
              width={10}
              height={70}
              fill={g(6)}
              stroke={g(1)}
              strokeWidth={0.75}
            />
            <rect
              x={296}
              y={40 + 70 * (1 - game.speed)}
              width={10}
              height={70 * game.speed}
              fill={g(1)}
            />
            <text
              x={301}
              y={36}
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
          {landedWord}
        </text>
      </Scene>
    </GameShell>
  );
}
