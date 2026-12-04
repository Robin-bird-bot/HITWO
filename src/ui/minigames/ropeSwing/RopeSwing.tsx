/**
 * Rope Swing on the GPS (47-opportunities-and-new-challenges.md, section
 * 8.1): a river gorge from the side, a long branch across the top with
 * ropes swinging from it. One button (click, tap or Space): jump, let go,
 * land. Tier I shows a dotted landing arc; wind blows leaves from Tier
 * III; frayed ropes (dashed) snap from Tier IV.
 */
import { useEffect, useRef, useState } from 'react';
import { BALANCE } from '../../../config/balance';
import { g, RED } from '../../../minigames/greens';
import { current, playing, turnWord } from '../../../minigames/quick/turns';
import { ropeSwingBot } from '../../../minigames/ropeSwing/bot';
import {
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
import { GameShell, Scene } from '../shell/GameShell';
import { HikerFigure } from '../shell/HikerFigure';

const RW = BALANCE.minigames.ropeSwing;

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

  const land = landX(game);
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
        <rect width={320} height={240} fill={g(8)} />
        {/* The river, the cliffs and the branch. */}
        <rect x={0} y={RW.riverY - 6} width={320} height={30} fill={g(4)} />
        {[0, 1, 2, 3, 4].map((k) => (
          <path
            key={k}
            d={`M${((k * 70 + game.time * 18) % 340) - 20} ${RW.riverY + 2 + (k % 2) * 5} h16`}
            stroke={g(6)}
            strokeWidth={1}
          />
        ))}
        <path d={`M0 ${RW.ledgeY} H${RW.startEdge} l-6 ${RW.riverY - RW.ledgeY} H0z`} fill={g(3)} />
        <path d={`M${land} ${RW.ledgeY} H320 V${RW.riverY} H${land + 6}z`} fill={g(3)} />
        <rect x={0} y={RW.ledgeY} width={RW.startEdge} height={3} fill={g(2)} />
        <rect x={land} y={RW.ledgeY} width={320 - land} height={3} fill={g(2)} />
        <path
          d={`M30 ${RW.anchorY - 4} Q160 ${RW.anchorY - 12} 300 ${RW.anchorY - 2}`}
          stroke={g(1)}
          strokeWidth={6}
          fill="none"
          strokeLinecap="round"
        />
        {/* The ropes. */}
        {game.ropes.map((r, k) => {
          if (game.snapped.includes(k)) {
            return (
              <line
                key={k}
                x1={r.x}
                y1={RW.anchorY}
                x2={r.x}
                y2={RW.anchorY + 12}
                stroke={g(2)}
                strokeWidth={1.5}
              />
            );
          }
          const e = ropeEnd(r, game.time);
          return (
            <g key={k}>
              <line
                x1={r.x}
                y1={RW.anchorY}
                x2={e.x}
                y2={e.y}
                stroke={g(2)}
                strokeWidth={1.5}
                strokeDasharray={r.frayed ? '4 2' : undefined}
              />
              <circle cx={e.x} cy={e.y} r={2} fill={r.frayed ? RED : g(1)} />
            </g>
          );
        })}
        {/* The landing arc. */}
        {dots.map((d, k) => (
          <circle
            key={k}
            cx={d.x}
            cy={d.y + FEET / 2}
            r={0.9}
            fill={g(1)}
            opacity={1 - k / dots.length}
          />
        ))}
        {/* Wind: leaves blowing. */}
        {leaves.map((k) => {
          const x = ((((k * 61 + game.time * game.wind * 2) % 340) + 340) % 340) - 10;
          return (
            <ellipse
              key={k}
              cx={x}
              cy={50 + k * 17 + Math.sin(game.time * 3 + k) * 4}
              rx={2}
              ry={1}
              fill={g(3)}
            />
          );
        })}
        {/* The hikers: waiting, across, and the one swinging. */}
        {waiting.map((id, k) => (
          <HikerFigure
            key={id}
            hiker={byId(id)}
            x={RW.startX - 8 - k * 7}
            y={RW.ledgeY}
            scale={1.3}
          />
        ))}
        {across.map((id, k) => (
          <HikerFigure
            key={id}
            hiker={byId(id)}
            x={Math.min(312, land + 14 + k * 9)}
            y={RW.ledgeY}
            scale={1.3}
          />
        ))}
        {who && playing(game.turns) && (
          <HikerFigure
            hiker={byId(who)}
            x={game.x}
            y={game.y + FEET}
            scale={1.4}
            pose={game.stage === 'flight' ? 'walk1' : 'stand'}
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
