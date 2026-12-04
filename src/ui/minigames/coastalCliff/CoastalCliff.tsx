/**
 * Coastal Cliff on the GPS (47-opportunities-and-new-challenges.md, section
 * 8.6): the cliff top from the side, wider than the screen. It opens on
 * the edge and the goal zone, then pans back to the hikers. Press (click,
 * tap or Space) to stop the power meter and make a running jump; the
 * camera follows. Short of the zone: back. Past it: over the edge.
 */
import { useRef, useState } from 'react';
import { BALANCE } from '../../../config/balance';
import { coastalCliffBot } from '../../../minigames/coastalCliff/bot';
import {
  jump,
  meterAt,
  newCoastalCliff,
  result,
  tick,
  zoneAt,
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
  useReportOnce(game, still, onDone, result);
  const who = current(game.turns);
  const byId = (id: string) => hikers.find((h) => h.id === id)!;

  const go = () => {
    const out = jump(game);
    if (out === game) return;
    mgSfx('bike.hop');
    setGame(out);
  };
  useKeys(running, (k) => (k === ' ' || k === 'Enter' ? (go(), true) : false));
  useDemoBot(demo && running, game, (s, mem, rng) => coastalCliffBot(s, mem, rng), go);

  const st = game.stageTime;
  const g0 = CC.groundY;
  // The jumper: standing, running, flying, or landed (over the edge: falling to the sea).
  const jumper = (() => {
    const start = CC.launchX;
    if (game.stage === 'run')
      return {
        x: start + (st / CC.runSec) * 20,
        y: g0,
        pose: Math.floor(st * 12) % 2 ? 'walk1' : 'walk2',
      } as const;
    if (game.stage === 'flight') {
      const k = st / CC.flightSec;
      const from = start + 20;
      return {
        x: from + (game.landX - from) * k,
        y: g0 - Math.sin(Math.PI * k) * 60,
        pose: 'walk1',
      } as const;
    }
    if (game.stage === 'landed') {
      if (game.landing === 'over')
        return { x: game.landX, y: Math.min(SEA_Y, g0 + st * st * 160), pose: 'stand' } as const;
      return { x: game.landX, y: g0, pose: 'stand' } as const;
    }
    return { x: start, y: g0, pose: 'stand' } as const;
  })();
  // The camera.
  const cam = (() => {
    if (game.stage === 'intro') {
      const pan = Math.max(0, st - CC.introSec) / CC.panSec;
      const k = Math.min(1, pan);
      return clampCam(CC.worldWidth - 320) * (1 - k * k * (3 - 2 * k));
    }
    if (game.stage === 'meter')
      return game.turns.at > 0 ? clampCam(game.landX - 120) * Math.max(0, 1 - st / 0.6) : 0;
    return clampCam(jumper.x - 120);
  })();
  const zone = zoneAt(game, game.time);
  const name = who ? byId(who).name.toUpperCase() : '';
  const power = game.stage === 'meter' ? meterAt(game) : game.power;
  const waiting = game.turns.order.slice(game.turns.at + 1).map((id) => byId(id));
  const landedWord =
    game.stage === 'landed'
      ? game.landing === 'made'
        ? 'MADE IT!'
        : game.landing === 'short'
          ? 'TOO SHORT: BACK YOU GO'
          : 'OVER THE EDGE!'
      : '';

  return (
    <GameShell
      ref={sceneRef}
      still={still}
      name="COASTAL CLIFF"
      tier={tier}
      meter={{ label: 'POWER', value: power, live: game.stage === 'meter' }}
      hint="PRESS TO JUMP. LAND IN THE GOAL ZONE: NOT SHORT, AND NOT OVER THE EDGE."
      banner={!game.over && who && !playing(game.turns) ? `${name}, YOUR TURN` : null}
      hikers={hikers}
      word={(id) =>
        game.outcomes[id] === 'over' && game.over ? 'OVER THE EDGE' : turnWord(game.turns, id)
      }
      active={game.over ? undefined : who}
      onPointerDown={(e) => {
        if (!running || demo) return;
        e.preventDefault();
        go();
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
          {/* The launch line, the waiting hikers and the jumper. */}
          <rect x={CC.launchX + 18} y={g0 - 1} width={2} height={5} fill={g(0)} />
          {waiting.map((h, k) => (
            <HikerFigure key={h.id} hiker={h} x={CC.launchX - 18 - k * 14} y={g0} scale={1.6} />
          ))}
          {who && playing(game.turns) && (
            <HikerFigure
              hiker={byId(who)}
              x={jumper.x}
              y={jumper.y}
              pose={jumper.pose}
              scale={1.8}
            />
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
        {/* The power meter. */}
        {game.stage === 'meter' && (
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
            <rect x={296} y={40 + 70 * (1 - power)} width={10} height={70 * power} fill={g(1)} />
            <text
              x={301}
              y={36}
              fontSize={4}
              textAnchor="middle"
              fill={g(1)}
              fontFamily="var(--font-pixel)"
            >
              POWER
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
