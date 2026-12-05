/**
 * Cocoa Counter on the GPS (48-hikers-games-and-gallery.md, section 9.3): a
 * warming hut. Counters run from the door on the left to the cocoa pot on
 * the right; the hiker serves from the pot end. Mugs steam as they slide.
 */
import { useEffect, useRef, useState } from 'react';
import { BALANCE } from '../../../config/balance';
import { cocoaCounterBot, type CocoaAction } from '../../../minigames/cocoaCounter/bot';
import {
  DOOR,
  goTo,
  move,
  newCocoaCounter,
  POT,
  result,
  serve,
  tick,
  winFor,
} from '../../../minigames/cocoaCounter/logic';
import { g, RED } from '../../../minigames/greens';
import { winText } from '../../../minigames/prizes/prizes';
import { current, playing, turnWord } from '../../../minigames/quick/turns';
import { useDemoBot, useDemoMode } from '../demo';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { toScene } from '../sceneCoords';
import { mgSfx } from '../sound';
import { Squares } from '../quick/TurnBar';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { GameShell, Scene } from '../shell/GameShell';
import { HikerFigure } from '../shell/HikerFigure';

const CC = BALANCE.minigames.cocoaCounter;
const TOP = 50;

/** A cold customer: a bundled-up hiker or a critter, bobbing as they walk. */
function Customer({
  x,
  y,
  kind,
  state,
  t,
}: {
  x: number;
  y: number;
  kind: number;
  state: string;
  t: number;
}) {
  const bob = state === 'drink' ? 0 : Math.abs(Math.sin(t * 9)) * 1.5;
  if (kind === 3)
    return (
      <g transform={`translate(${x} ${y - bob})`}>
        <ellipse cx={0} cy={-6} rx={7} ry={5} fill={g(3)} />
        <circle cx={6} cy={-9} r={3.4} fill={g(3)} />
        <circle cx={7.5} cy={-9.5} r={0.8} fill={g(9)} />
        <path d="M-7 -5 q-5 -2 -6 -8" stroke={g(3)} strokeWidth={2.5} fill="none" />
      </g>
    );
  const coat = [g(2), g(4), g(1)][kind] ?? g(2);
  return (
    <g transform={`translate(${x} ${y - bob})`}>
      <rect x={-5} y={-16} width={10} height={14} rx={3} fill={coat} />
      <circle cx={0} cy={-19} r={4} fill={g(7)} />
      <path d="M-4.5 -21 q4.5 -6 9 0z" fill={g(1)} />
      <path d="M-5 -15 h10" stroke={RED} strokeWidth={1.6} opacity={0.8} />
      {state === 'drink' && (
        <rect x={4} y={-14} width={4} height={4} fill={g(9)} stroke={g(1)} strokeWidth={0.5} />
      )}
    </g>
  );
}

function MugShape({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={-3} y={-6} width={6} height={6} rx={1} fill={g(9)} stroke={g(1)} strokeWidth={0.6} />
      <path d="M3 -5 q2.5 1.5 0 3.5" stroke={g(1)} strokeWidth={0.6} fill="none" />
      <path d="M-1 -8 q1 -2 0 -3 M1.5 -8 q1 -2 0 -3" stroke={g(6)} strokeWidth={0.6} fill="none" />
    </g>
  );
}

export function CocoaCounter({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const [game, setGame] = useState(() =>
    newCocoaCounter(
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
  const gap = (190 - TOP) / game.counters;
  const counterY = (i: number) => TOP + 22 + i * gap;

  const act = (a: CocoaAction) => {
    const out = a === 'up' ? move(game, -1) : a === 'down' ? move(game, 1) : serve(game);
    if (out === game) return;
    if (a === 'serve') mgSfx('raft.bump');
    setGame(out);
  };
  useKeys(running, (k) => {
    if (k === 'ArrowUp' || k === 'w') act('up');
    else if (k === 'ArrowDown' || k === 's') act('down');
    else if (k === ' ' || k === 'ArrowLeft' || k === 'a') act('serve');
    else return false;
    return true;
  });
  useDemoBot(demo && running, game, cocoaCounterBot, act);

  useEffect(() => {
    if (game.served > 0) mgSfx('item.drink');
  }, [game.served]);
  useEffect(() => {
    if (game.misses.length > 0) mgSfx('mg.miss');
  }, [game.misses.length]);

  const hiker = who ? byId(who) : hikers[0];
  const name = who ? byId(who).name.toUpperCase() : '';
  const won = winFor(game.served, tier);

  return (
    <GameShell
      ref={sceneRef}
      still={still}
      name="COCOA COUNTER"
      tier={tier}
      meter={{
        label: `SERVED ${game.served} · ${Math.max(0, Math.ceil(game.clock))}S`,
        value: Math.min(1, game.served / CC.served.big),
      }}
      hint="↑ ↓ TO CHANGE COUNTERS, SPACE TO SLIDE A MUG. DON'T LET ANYONE GET COLD."
      banner={!game.over && who && !playing(game.turns) ? `${name}, YOUR TURN` : null}
      hikers={hikers}
      word={(id) => turnWord(game.turns, id)}
      active={game.over ? undefined : who}
      extra={(id) =>
        id === who && !game.over ? (
          <Squares total={CC.misses} lit={CC.misses - game.misses.length} label="Misses left" />
        ) : null
      }
      onPointerDown={(e) => {
        if (!running || demo) return;
        e.preventDefault();
        const p = toScene(sceneRef.current, e.clientX, e.clientY);
        const counter = Math.round((p.y - TOP - 22) / gap);
        const out = serve(goTo(game, counter));
        if (out !== game) mgSfx('raft.bump');
        setGame(out);
      }}
    >
      <Scene>
        <rect width={320} height={240} fill={g(7)} />
        {/* The hut: log walls, a window of falling snow, the door. */}
        {[0, 1, 2, 3, 4, 5].map((k) => (
          <path key={k} d={`M0 ${16 + k * 9} h320`} stroke={g(6)} strokeWidth={0.8} />
        ))}
        <rect x={120} y={14} width={60} height={26} fill={g(8)} stroke={g(2)} strokeWidth={1.2} />
        {[0, 1, 2, 3, 4, 5].map((k) => (
          <circle
            key={k}
            cx={126 + ((k * 23 + game.time * 8) % 50)}
            cy={18 + ((k * 7 + game.time * 14) % 20)}
            r={0.9}
            fill={g(9)}
          />
        ))}
        <rect
          x={4}
          y={TOP}
          width={DOOR - 10}
          height={190 - TOP}
          fill={g(4)}
          stroke={g(2)}
          strokeWidth={1}
        />
        {/* The pot. */}
        <rect x={POT + 18} y={TOP + 8} width={26} height={150} fill={g(5)} />
        <ellipse cx={POT + 31} cy={TOP + 4} rx={13} ry={5} fill={g(2)} />
        <path
          d={`M${POT + 24} ${TOP - 4} q2 -6 0 -10 M${POT + 34} ${TOP - 4} q2 -6 0 -10`}
          stroke={g(5)}
          strokeWidth={1}
          fill="none"
        />
        {Array.from({ length: game.counters }, (_, i) => {
          const y = counterY(i);
          return (
            <g key={i}>
              <rect
                x={DOOR - 4}
                y={y}
                width={POT - DOOR + 12}
                height={6}
                fill={g(3)}
                stroke={g(1)}
                strokeWidth={0.8}
              />
              <rect x={DOOR - 4} y={y + 6} width={POT - DOOR + 12} height={4} fill={g(2)} />
            </g>
          );
        })}
        {game.customers.map((c) => (
          <Customer
            key={c.id}
            x={c.x}
            y={counterY(c.counter)}
            kind={c.kind}
            state={c.state}
            t={c.t}
          />
        ))}
        {game.mugs.map((m) => (
          <MugShape key={m.id} x={m.x} y={counterY(m.counter)} />
        ))}
        {game.misses.map((m, k) => {
          const age = game.time - m.at;
          if (age > 0.9) return null;
          return (
            <text
              key={k}
              x={m.x}
              y={counterY(m.counter) - 22 - age * 10}
              fontSize={6}
              textAnchor="middle"
              fill={RED}
              fontFamily="var(--font-pixel)"
            >
              {m.why === 'cold' ? 'BRRR!' : 'CRASH!'}
            </text>
          );
        })}
        {hiker && playing(game.turns) && (
          <HikerFigure
            hiker={hiker}
            x={POT + 8}
            y={counterY(game.at) + 4}
            scale={1.6}
            flip
            pose="stand"
          />
        )}
        {game.shiftOver && (
          <text
            x={160}
            y={TOP - 6}
            fontSize={6}
            textAnchor="middle"
            fill={g(1)}
            fontFamily="var(--font-pixel)"
          >
            {game.served} SERVED{winText(won) ? `: ${winText(won)}` : ''}
          </text>
        )}
      </Scene>
    </GameShell>
  );
}
