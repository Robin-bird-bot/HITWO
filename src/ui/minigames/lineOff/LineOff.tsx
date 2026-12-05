/**
 * Line-Off on the GPS (47-opportunities-and-new-challenges.md, section 8.3):
 * the party's line (each hiker's cell in their color, then the bags of
 * what they've eaten) against a line of ants, on a bigger board than Camp
 * Cleanup's. Arrows or WASD steer; a tap steers toward where you tapped.
 * The meter weighs the two lines; the clock is in it.
 */
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { BALANCE } from '../../../config/balance';
import { g, RED } from '../../../minigames/greens';
import { lineOffBot } from '../../../minigames/lineOff/bot';
import { newLineOff, result, tick, turn, type Dir } from '../../../minigames/lineOff/logic';
import { useDemoBot, useDemoMode } from '../demo';
import { clock, tierOf, type PuzzleRunProps } from '../puzzleProps';
import { toScene } from '../sceneCoords';
import { mgSfx } from '../sound';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { GameShell, Scene } from '../shell/GameShell';

const LO = BALANCE.minigames.lineOff;
const KEYS: Readonly<Record<string, Dir>> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  w: 'up',
  s: 'down',
  a: 'left',
  d: 'right',
};
const cx = (x: number) => LO.left + x * LO.cell + LO.cell / 2;
const cy = (y: number) => LO.top + y * LO.cell + LO.cell / 2;

export function LineOff({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const [game, setGame] = useState(() =>
    newLineOff(
      { tier, ...(typeof settings.clock === 'number' ? { clockSec: settings.clock } : {}) },
      hikers.map((h) => h.id),
      seed,
    ),
  );
  const sceneRef = useRef<HTMLDivElement>(null);
  const running = !still && !game.over;
  const demo = useDemoMode();
  useFixedLoop(running, setGame, tick);
  useReportOnce(game, still, onDone, result);

  const last = game.events.at(-1);
  useEffect(() => {
    if (!running || !last) return;
    if (last.kind === 'eat' && last.who === 'party') mgSfx('cleanup.pick');
    if (last.kind === 'crash') mgSfx('cleanup.crash', { volume: last.who === 'party' ? 1 : 0.5 });
    // Only when a new event comes in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [last?.at]);

  useKeys(running, (k) => {
    const d = KEYS[k];
    if (!d) return false;
    setGame((s) => turn(s, d));
    return true;
  });
  const onDown = (e: ReactPointerEvent) => {
    if (!running || demo) return;
    const p = toScene(sceneRef.current, e.clientX, e.clientY);
    const h = game.party.cells[0]!;
    const dx = p.x - cx(h[0]);
    const dy = p.y - cy(h[1]);
    const d: Dir =
      Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
    setGame((s) => turn(s, d));
  };
  useDemoBot(demo && running, game, lineOffBot, (d) => setGame((s) => turn(s, d)));

  const p = game.party.cells.length;
  const a = game.ants.cells.length;
  const hikerAt = (k: number) => hikers[k];

  return (
    <GameShell
      ref={sceneRef}
      still={still}
      name="LINE-OFF"
      tier={tier}
      meter={{
        label: `YOU ${p} · ANTS ${a} · ${clock(game.left)}`,
        value: p / (p + a),
        live: true,
      }}
      hint="EAT TO GROW. CRASHING COSTS LENGTH. BE LONGER THAN THE ANTS WHEN TIME RUNS OUT."
      banner={game.over ? (game.won ? 'LONGER THAN THE ANTS!' : 'THE ANTS WIN') : null}
      hikers={hikers}
      word={() => (game.over ? (game.won ? 'PASSED' : 'FAILED') : 'IN LINE')}
      onPointerDown={onDown}
    >
      <Scene>
        <rect width={320} height={240} fill={g(8)} />
        <rect
          x={LO.left - 1}
          y={LO.top - 1}
          width={LO.cols * LO.cell + 2}
          height={LO.rows * LO.cell + 2}
          fill={g(7)}
          stroke={g(2)}
          strokeWidth={1}
        />
        {/* Food. */}
        {game.food.map((f, k) => (
          <g key={k}>
            <circle cx={cx(f[0]) - 1.2} cy={cy(f[1]) + 0.8} r={1.8} fill={g(1)} />
            <circle cx={cx(f[0]) + 1.4} cy={cy(f[1]) + 0.4} r={1.8} fill={g(1)} />
            <circle cx={cx(f[0])} cy={cy(f[1]) - 1.4} r={1.8} fill={g(2)} />
          </g>
        ))}
        {/* The ants. */}
        {game.ants.cells.map((c, k) => (
          <g key={`a${k}`}>
            <path
              d={`M${cx(c[0]) - 3.5} ${cy(c[1]) - 2} l7 4 M${cx(c[0]) - 3.5} ${cy(c[1]) + 2} l7 -4`}
              stroke={g(2)}
              strokeWidth={0.6}
            />
            <ellipse cx={cx(c[0])} cy={cy(c[1])} rx={2.8} ry={2.4} fill={k === 0 ? RED : g(1)} />
          </g>
        ))}
        {/* The party: hikers first, then bags. */}
        {game.party.cells.map((c, k) => {
          const h = k < game.order.length ? hikerAt(k) : undefined;
          return h ? (
            <g key={`p${k}`}>
              <circle
                cx={cx(c[0])}
                cy={cy(c[1])}
                r={3.6}
                fill={h.color}
                stroke={g(0)}
                strokeWidth={0.7}
              />
              {k === 0 && (
                <circle
                  cx={cx(c[0]) + DIR_EYE[game.party.dir][0]}
                  cy={cy(c[1]) + DIR_EYE[game.party.dir][1]}
                  r={0.9}
                  fill={g(0)}
                />
              )}
            </g>
          ) : (
            <rect
              key={`p${k}`}
              x={cx(c[0]) - 3}
              y={cy(c[1]) - 3}
              width={6}
              height={6}
              rx={1.5}
              fill={g(3)}
              stroke={g(1)}
              strokeWidth={0.5}
            />
          );
        })}
        {game.events
          .filter((e) => e.kind === 'crash' && game.time - e.at < 0.8)
          .map((e, k) => (
            <text
              key={k}
              x={cx(e.x)}
              y={cy(e.y) - 6}
              fontSize={5}
              textAnchor="middle"
              fill={RED}
              fontFamily="var(--font-pixel)"
            >
              {e.who === 'party' ? 'OOF!' : 'BONK'}
            </text>
          ))}
      </Scene>
    </GameShell>
  );
}

const DIR_EYE: Readonly<Record<Dir, readonly [number, number]>> = {
  up: [0, -1.8],
  down: [0, 1.8],
  left: [-1.8, 0],
  right: [1.8, 0],
};
