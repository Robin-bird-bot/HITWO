/**
 * Line-Off on the GPS (47-opportunities-and-new-challenges.md, section 8.3;
 * 48, section 6.3): the party's line (each hiker's cell in their color, then
 * the bags of what they've eaten) against a line of ants (a red one leading
 * black ones), on a bigger board than Camp Cleanup's, with crumbs, a sugar
 * cube, and rocks and a stick from Tier III. Arrows or WASD steer; a tap
 * steers toward where you tapped. On a phone (60-phone-controls.md, section
 * 8) a swipe steers. The meter weighs the two lines; the
 * clock is in it. The sprites are placeholders (tools/art/lineoff_placeholders.py).
 *
 * Pass and play (72-pass-and-play.md, section 7.3): the meter's bar is the
 * clock cut into the players' parts (the lengths stay in its words), the
 * current player's hikers lead the line, and the other player's wait after
 * them in the bottom bar.
 *
 * Online (88-minigames-online.md, section 2): every player steers a line of
 * their own hikers on a bigger board. The others' are see-through, and the
 * meter weighs this player's against the ants'.
 */
import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { asset } from '../../../config/assets';
import { BALANCE } from '../../../config/balance';
import { g, RED } from '../../../minigames/greens';
import { lineOffBot } from '../../../minigames/lineOff/bot';
import {
  boardOf,
  LINE_OFF_RULES,
  newLineOff,
  passed,
  result,
  tick,
  viewOf,
  type Cell,
  type Dir,
  type Line,
  type Obstacle,
} from '../../../minigames/lineOff/logic';
import type { Board } from '../../../minigames/biggerBoard';
import { useDemoBot, useDemoMode } from '../demo';
import { clock, tierOf, type PuzzleRunProps } from '../puzzleProps';
import { toScene } from '../sceneCoords';
import { mgSfx } from '../sound';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { GameShell, Scene } from '../shell/GameShell';
import { usePhoneInput } from '../phone';
import { usePlayerTouch, way4 } from '../phone/playTouch';
import { LINE_OFF_PHONE } from './phoneLineOff';
import { inPart, partFirst, resumeRun } from '../../../minigames/coop';
import { useCoopOwners, useCoopWait } from '../coopPlay';
import { CoopTimerBar } from '../CoopTimerBar';
import { speedOf } from '../../../minigames/customMods';
import { SEE_THROUGH, useSeats } from '../onlinePlay';
import { useSeatBots, useShared } from '../useShared';
import { useFed } from '../fed';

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
const art = (f: string) => asset(`minigames/line-off/${f}`);
const PIXEL = { imageRendering: 'pixelated' } as const;
/** The sprites face right; each way's turn. */
const TURN: Readonly<Record<Dir, number>> = { right: 0, down: 90, left: 180, up: -90 };
/** Which way a line's cell faces: toward the cell ahead of it (the head: the line's way). */
function facing(cells: readonly Cell[], k: number, dir: Dir): Dir {
  const ahead = cells[k - 1];
  const c = cells[k]!;
  if (!ahead) return dir;
  const dx = ahead[0] - c[0];
  const dy = ahead[1] - c[1];
  return Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
}
/** Behind a line's head, by the way it's going. */
const BACK: Readonly<Record<Dir, readonly [number, number]>> = {
  up: [0, 1],
  down: [0, -1],
  left: [1, 0],
  right: [-1, 0],
};
/** A crumb's look, the same every time for its cell. */
const crumbOf = (c: Cell) => 1 + ((c[0] * 7 + c[1] * 13) % 5);

export function LineOff({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const coopOwners = useCoopOwners();
  const seats = useSeats();
  const [all, setGame] = useFed('all', () =>
    newLineOff(
      {
        tier,
        ...(typeof settings.clock === 'number' ? { clockSec: settings.clock } : {}),
        // Pass and play (72, section 7.3): the clock split between the players.
        ...(coopOwners ? { coop: coopOwners } : {}),
        ...(seats ? { seats } : {}),
      },
      hikers.map((h) => h.id),
      seed,
    ),
  );
  const shared = useShared(all, setGame, LINE_OFF_RULES, speedOf(settings));
  // The game as this player has it (one who's only looking on: as the first player does).
  const own = all.players?.[shared.me] ? shared.me : Number(Object.keys(all.players ?? {})[0] ?? 0);
  const game = viewOf(all, own);
  const others = Object.entries(all.players ?? {}).flatMap(([seat, p]) =>
    Number(seat) === own ? [] : [p],
  );
  // Pass and play: a new part stands still until the handoff's CONTINUE (and its 3-2-1).
  useCoopWait(game.coop, () => setGame((g) => (g.coop ? { ...g, coop: resumeRun(g.coop) } : g)));
  const sceneRef = useRef<HTMLDivElement>(null);
  const running = !still && !game.over && (!all.players || own === shared.me);
  const demo = useDemoMode();
  useFixedLoop(running && !shared.on, setGame, tick);
  useReportOnce(all, still, onDone, result);

  // (Online, another player's eating and crashing make no sound here.)
  const last = game.events.filter((e) => e.seat === undefined || e.seat === own).at(-1);
  useEffect(() => {
    if (!running || !last) return;
    if (last.kind === 'eat' && last.who === 'party') mgSfx('cleanup.pick');
    if (last.kind === 'sugar') mgSfx('dodge.whoosh', { volume: last.who === 'party' ? 0.8 : 0.4 });
    if (last.kind === 'crash') mgSfx('cleanup.crash', { volume: last.who === 'party' ? 1 : 0.5 });
    // Only when a new event comes in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [last?.at]);

  const steer = (d: Dir) => shared.act({ turn: d });
  useKeys(running, (k) => {
    const d = KEYS[k];
    if (!d) return false;
    steer(d);
    return true;
  });
  // The board is drawn at one device's cell size, then (online) made to fit.
  const board = boardOf(game);
  const at = placeOf(board);
  const onDown = (e: ReactPointerEvent) => {
    if (!running || demo) return;
    const p = toScene(sceneRef.current, e.clientX, e.clientY);
    const h = game.party.cells[0]!;
    const dx = p.x - at.x - cx(h[0]) * at.k;
    const dy = p.y - at.y - cy(h[1]) * at.k;
    const d: Dir =
      Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
    steer(d);
  };
  useDemoBot(demo && running, game, lineOffBot, steer);
  // Online, it also steers for someone who's gone.
  useSeatBots(shared, all, all.over, (g, seat, mem, rng, time) => {
    const d = g.players?.[seat] ? lineOffBot(viewOf(g, seat), mem, rng, time) : null;
    return d ? { turn: d } : null;
  });
  // Phone mode: a swipe on the game steers.
  const phone = usePhoneInput(LINE_OFF_PHONE);
  const touch = usePlayerTouch(sceneRef, phone, running, {
    onSwipe: (way) => {
      const d = way4(way);
      if (d) steer(d);
    },
  });

  const p = game.party.cells.length;
  const a = game.ants.cells.length;
  // Pass and play: the current player's hikers lead the line and the bottom bar (72, section 7.3).
  const byId = (id: string) => hikers.find((h) => h.id === id)!;
  const lineup = partFirst(game.coop, game.order).map(byId);
  const split = game.coop && game.coop.parts.length > 1 ? game.coop : null;

  return (
    <GameShell
      ref={sceneRef}
      still={still}
      name="LINE-OFF"
      tier={tier}
      meter={
        split
          ? {
              // Pass and play: the bar is the clock, cut into the players' parts.
              label: `YOU ${p} · ANTS ${a}`,
              value: 0,
              body: <CoopTimerBar run={split} at={game.time} />,
            }
          : {
              label: `YOU ${p} · ANTS ${a} · ${clock(game.left)}`,
              value: p / (p + a),
              live: true,
            }
      }
      hint="EAT TO GROW. CRASHING COSTS LENGTH. BE LONGER THAN THE ANTS WHEN TIME RUNS OUT."
      banner={game.over ? (game.won ? 'LONGER THAN THE ANTS!' : 'THE ANTS WIN') : null}
      hikers={[...lineup, ...others.flatMap((p) => p.order.map(byId))]}
      word={(id) =>
        game.over
          ? passed(all, id)
            ? 'PASSED'
            : 'FAILED'
          : inPart(game.coop, id)
            ? 'IN LINE'
            : 'WAITING'
      }
      waiting={(id) => !game.over && !inPart(game.coop, id)}
      {...(phone.on ? touch : { onPointerDown: onDown })}
    >
      <Scene>
        <rect width={320} height={240} fill={g(8)} />
        <g {...(at.k === 1 ? {} : { transform: `translate(${at.x} ${at.y}) scale(${at.k})` })}>
          <rect
            x={LO.left - 1}
            y={LO.top - 1}
            width={board.cols * LO.cell + 2}
            height={board.rows * LO.cell + 2}
            fill={g(7)}
            stroke={g(2)}
            strokeWidth={1}
          />
          {/* Rocks and sticks (Tier III and up). */}
          {game.obstacles.map((o, k) => (
            <ObstacleSprite key={`o${k}`} o={o} />
          ))}
          {/* Food: crumbs, and the sugar cube. */}
          {game.food.map((f, k) => (
            <image
              key={`f${k}`}
              href={art(`crumb-${crumbOf(f)}.png`)}
              x={cx(f[0]) - 3.5}
              y={cy(f[1]) - 3.5}
              width={7}
              height={7}
              style={PIXEL}
            />
          ))}
          {game.sugar.map((f, k) => (
            <image
              key={`s${k}`}
              href={art('sugar.png')}
              x={cx(f[0]) - 3.5}
              y={cy(f[1]) - 3.5 - (Math.floor(game.time * 3) % 2 ? 0.5 : 0)}
              width={7}
              height={7}
              style={PIXEL}
            />
          ))}
          {/* The ants: a red one leading, then black ones, legs going. */}
          {game.ants.cells.map((c, k) => (
            <image
              key={`a${k}`}
              href={art(
                `ant-${k === 0 ? 'red' : 'black'}-${(Math.floor(game.time * 8) + k) % 2 ? 1 : 2}.png`,
              )}
              x={cx(c[0]) - 4.5}
              y={cy(c[1]) - 3.5}
              width={9}
              height={7}
              style={PIXEL}
              transform={`rotate(${TURN[facing(game.ants.cells, k, game.ants.dir)]} ${cx(c[0])} ${cy(c[1])})`}
            />
          ))}
          {/* A sugar rush: streaks behind the line's head. */}
          {[...others.map((p) => p.line), game.party, game.ants].map((l, k) => {
            if (game.time >= l.fastUntil) return null;
            const h = l.cells[0]!;
            const [bx, by] = BACK[l.dir];
            return (
              <path
                key={`z${k}`}
                d={[-2, 0, 2]
                  .map((o) => {
                    const x = cx(h[0]) + bx * 5 + (by ? o : 0);
                    const y = cy(h[1]) + by * 5 + (bx ? o : 0);
                    return `M${x} ${y} l${bx * 4} ${by * 4}`;
                  })
                  .join(' ')}
                stroke={g(9)}
                strokeWidth={0.7}
              />
            );
          })}
          {/* The party: hikers first, then bags (online, this player's over the others'). */}
          {others.map((p) => (
            <g key={p.order[0]} opacity={SEE_THROUGH}>
              <HikerLine line={p.line} colors={p.order.map((id) => byId(id).color)} />
            </g>
          ))}
          <HikerLine line={game.party} colors={lineup.map((h) => h.color)} />
          {game.events
            .filter((e) => e.kind === 'crash' && game.time - e.at < 0.8)
            .map((e, k) => (
              <text
                key={k}
                x={cx(e.x)}
                y={cy(e.y) - 6}
                fontSize={5 / at.k}
                textAnchor="middle"
                fill={RED}
                fontFamily="var(--font-pixel)"
              >
                {e.who === 'party' ? 'OOF!' : 'BONK'}
              </text>
            ))}
        </g>
      </Scene>
    </GameShell>
  );
}

/** Where the board goes: its cells' share of one device's, and in the middle of the same space. */
function placeOf({ cols, rows, cell }: Board): { x: number; y: number; k: number } {
  const k = cell / LO.cell;
  return {
    x: LO.left * (1 - k) + (LO.cols * LO.cell - cols * cell) / 2,
    y: LO.top * (1 - k) + (LO.rows * LO.cell - rows * cell) / 2,
    k,
  };
}

/** A line of hikers in their `colors`, then the bags of what they've eaten. */
function HikerLine({ line, colors }: { line: Line; colors: readonly string[] }) {
  return line.cells.map((c, k) =>
    k < colors.length ? (
      <g key={`p${k}`}>
        <circle
          cx={cx(c[0])}
          cy={cy(c[1])}
          r={3.6}
          fill={colors[k]}
          stroke={g(0)}
          strokeWidth={0.7}
        />
        {k === 0 && (
          <circle
            cx={cx(c[0]) + DIR_EYE[line.dir][0]}
            cy={cy(c[1]) + DIR_EYE[line.dir][1]}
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
    ),
  );
}

/** A rock (two cells across) or a stick (four in a row, across or upright). */
function ObstacleSprite({ o }: { o: Obstacle }) {
  const xs = o.cells.map((c) => c[0]);
  const ys = o.cells.map((c) => c[1]);
  const x = LO.left + Math.min(...xs) * LO.cell;
  const y = LO.top + Math.min(...ys) * LO.cell;
  const w = (Math.max(...xs) - Math.min(...xs) + 1) * LO.cell;
  const h = (Math.max(...ys) - Math.min(...ys) + 1) * LO.cell;
  if (o.kind === 'rock')
    return <image href={art('rock.png')} x={x} y={y} width={w} height={h} style={PIXEL} />;
  // The stick is drawn across; an upright one is turned about its middle.
  const mx = x + w / 2;
  const my = y + h / 2;
  return (
    <image
      href={art('stick.png')}
      x={mx - LO.cell * 2}
      y={my - LO.cell / 2}
      width={LO.cell * 4}
      height={LO.cell}
      style={PIXEL}
      {...(o.upright ? { transform: `rotate(90 ${mx} ${my})` } : {})}
    />
  );
}

const DIR_EYE: Readonly<Record<Dir, readonly [number, number]>> = {
  up: [0, -1.8],
  down: [0, 1.8],
  left: [-1.8, 0],
  right: [1.8, 0],
};
