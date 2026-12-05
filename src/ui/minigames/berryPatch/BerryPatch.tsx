/**
 * Berry Patch on the GPS (48-hikers-games-and-gallery.md, section 9.5): a
 * hedge maze from above, berries along every path, honey pots in the
 * corners and the bears' den in the middle.
 */
import { useEffect, useRef, useState } from 'react';
import { BALANCE } from '../../../config/balance';
import { berryPatchBot } from '../../../minigames/berryPatch/bot';
import {
  eaten,
  newBerryPatch,
  posOf,
  result,
  steer,
  tick,
  type Dir,
} from '../../../minigames/berryPatch/logic';
import { isPath } from '../../../minigames/berryPatch/maze';
import { g, RED } from '../../../minigames/greens';
import { current, playing, turnWord } from '../../../minigames/quick/turns';
import { useDemoBot, useDemoMode } from '../demo';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { toScene } from '../sceneCoords';
import { mgSfx } from '../sound';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { GameShell, Scene } from '../shell/GameShell';
import { HikerFigure } from '../shell/HikerFigure';

const BP = BALANCE.minigames.berryPatch;
const CELL = 12;
const X0 = 160 - (BP.cols * CELL) / 2;
const Y0 = 30;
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

export function BerryPatch({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const [game, setGame] = useState(() =>
    newBerryPatch(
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

  useKeys(running, (k) => {
    const d = KEY_DIR[k];
    if (d === undefined) return false;
    setGame((s) => steer(s, d));
    return true;
  });
  useDemoBot(demo && running, game, berryPatchBot, (d) => setGame((s) => steer(s, d)));

  const ate = eaten(game);
  useEffect(() => {
    if (ate > 0) mgSfx('mg.point', { volume: 0.35 });
  }, [ate]);
  const pots = game.honey.size;
  useEffect(() => {
    if (pots < 4) mgSfx('mg.heartGained');
  }, [pots]);
  const caught = game.caught.length;
  useEffect(() => {
    if (caught > 0) mgSfx('bear.roar');
  }, [caught]);

  const m = game.maze;
  const name = who ? byId(who).name.toUpperCase() : '';
  const h = posOf(game.hiker);
  const scared = game.time < game.scaredUntil;
  const blink = scared && game.scaredUntil - game.time < 1.5 && Math.floor(game.time * 8) % 2 === 0;
  const walls: string[] = [];
  for (let y = 0; y < m.rows; y++)
    for (let x = 0; x < m.cols; x++)
      if (!isPath(m, x, y))
        walls.push(`M${X0 + x * CELL} ${Y0 + y * CELL}h${CELL}v${CELL}h-${CELL}z`);

  return (
    <GameShell
      ref={sceneRef}
      still={still}
      name="BERRY PATCH"
      tier={tier}
      meter={{
        label: `BERRIES ${eaten(game)}/${game.need}`,
        value: Math.min(1, eaten(game) / game.need),
      }}
      hint="ARROWS OR WASD TO WALK. HONEY SENDS THE BEARS RUNNING."
      banner={
        game.time - game.caughtAt < 1.2 && !game.over
          ? 'CAUGHT!'
          : !game.over && who && !playing(game.turns)
            ? `${name}, YOUR TURN`
            : null
      }
      hikers={hikers}
      word={(id) => turnWord(game.turns, id)}
      active={game.over ? undefined : who}
      onPointerDown={(e) => {
        if (!running || demo) return;
        e.preventDefault();
        const p = toScene(sceneRef.current, e.clientX, e.clientY);
        const dx = p.x - (X0 + (h.x + 0.5) * CELL);
        const dy = p.y - (Y0 + (h.y + 0.5) * CELL);
        setGame((s) =>
          steer(s, (Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0) as Dir),
        );
      }}
    >
      <Scene>
        <rect width={320} height={240} fill={g(7)} />
        <path d={walls.join('')} fill={g(3)} />
        {m.den.map(([x, y]) => (
          <rect
            key={`${x}-${y}`}
            x={X0 + x * CELL}
            y={Y0 + y * CELL}
            width={CELL}
            height={CELL}
            fill={g(5)}
          />
        ))}
        {[...game.berries].map((k) => {
          const x = X0 + ((k % m.cols) + 0.5) * CELL;
          const y = Y0 + (Math.floor(k / m.cols) + 0.5) * CELL;
          return <circle key={k} cx={x} cy={y} r={1.8} fill={g(1)} />;
        })}
        {[...game.honey].map((k) => {
          const x = X0 + ((k % m.cols) + 0.5) * CELL;
          const y = Y0 + (Math.floor(k / m.cols) + 0.5) * CELL;
          return (
            <g key={k}>
              <rect
                x={x - 3.5}
                y={y - 3}
                width={7}
                height={7}
                rx={2}
                fill={g(5)}
                stroke={g(1)}
                strokeWidth={0.7}
              />
              <rect x={x - 4} y={y - 4.5} width={8} height={2} fill={g(2)} />
            </g>
          );
        })}
        {game.bears.map((b, k) => {
          if (game.time < b.denUntil && game.time > 1) return null;
          const p = posOf(b);
          const x = X0 + (p.x + 0.5) * CELL;
          const y = Y0 + (p.y + 0.5) * CELL;
          const fill = scared ? (blink ? g(9) : g(5)) : g(0);
          return (
            <g key={k}>
              <circle cx={x - 3.6} cy={y - 4} r={2.2} fill={fill} />
              <circle cx={x + 3.6} cy={y - 4} r={2.2} fill={fill} />
              <circle cx={x} cy={y} r={5.2} fill={fill} />
              <circle cx={x - 1.8} cy={y - 1} r={0.9} fill={scared ? g(0) : g(9)} />
              <circle cx={x + 1.8} cy={y - 1} r={0.9} fill={scared ? g(0) : g(9)} />
              <ellipse cx={x} cy={y + 2} rx={1.8} ry={1.2} fill={scared ? g(1) : g(5)} />
            </g>
          );
        })}
        {who && playing(game.turns) && (
          <HikerFigure
            hiker={byId(who)}
            x={X0 + (h.x + 0.5) * CELL}
            y={Y0 + (h.y + 1) * CELL - 1}
            scale={0.8}
            pose={Math.floor(game.time * 8) % 2 ? 'walk1' : 'walk2'}
            flip={game.hiker.dir === 3}
          />
        )}
        {game.over && (
          <text
            x={160}
            y={Y0 + m.rows * CELL + 14}
            fontSize={7}
            textAnchor="middle"
            fill={game.won ? g(1) : RED}
            fontFamily="var(--font-pixel)"
          >
            {game.won ? 'THE PATCH IS PICKED!' : 'THE BEARS GOT EVERYONE'}
          </text>
        )}
      </Scene>
    </GameShell>
  );
}
