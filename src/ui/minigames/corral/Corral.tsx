/**
 * Corral on the GPS (48-hikers-games-and-gallery.md, section 9.8): a meadow
 * from above. Roped-off ground turns to pasture; the rope being laid is a
 * dark line; the elk bounds about the open meadow. A d-pad on a phone.
 */
import { useEffect, useRef, useState } from 'react';
import { BALANCE } from '../../../config/balance';
import { corralBot } from '../../../minigames/corral/bot';
import {
  COLS,
  FENCE,
  hold,
  newCorral,
  result,
  ROPE,
  ROWS,
  share,
  tick,
  type Dir,
} from '../../../minigames/corral/logic';
import { g, RED } from '../../../minigames/greens';
import { current, playing, turnWord } from '../../../minigames/quick/turns';
import { useDemoBot, useDemoMode } from '../demo';
import ui from '../gpsUi.module.css';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { mgSfx } from '../sound';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { GameShell, Scene } from '../shell/GameShell';
import { HikerFigure } from '../shell/HikerFigure';

const CR = BALANCE.minigames.corral;
const CELL = 4;
const X0 = 160 - (COLS * CELL) / 2;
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
const coarse = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;

/** Runs of one kind of cell, row by row, as one path. */
function runs(cells: Uint8Array, kind: number): string {
  let d = '';
  for (let y = 0; y < ROWS; y++) {
    let x = 0;
    while (x < COLS) {
      if (cells[y * COLS + x] !== kind) {
        x++;
        continue;
      }
      const from = x;
      while (x < COLS && cells[y * COLS + x] === kind) x++;
      d += `M${X0 + from * CELL} ${Y0 + y * CELL}h${(x - from) * CELL}v${CELL}h-${(x - from) * CELL}z`;
    }
  }
  return d;
}

export function Corral({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const [phone] = useState(coarse);
  const [game, setGame] = useState(() =>
    newCorral(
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

  useKeys(
    running,
    (k) => {
      const d = KEY_DIR[k];
      if (d === undefined) return false;
      setGame((s) => hold(s, d));
      return true;
    },
    (k) => {
      if (KEY_DIR[k] !== undefined) setGame((s) => (s.held === KEY_DIR[k] ? hold(s, null) : s));
    },
  );
  useDemoBot(demo && running, game, corralBot, (d) => setGame((s) => hold(s, d)));

  const caught = game.caught.length;
  useEffect(() => {
    if (caught > 0) mgSfx('rope.join', { rate: 0.6 });
  }, [caught]);
  const claimed = game.claimed;
  useEffect(() => {
    if (claimed > 0) mgSfx('rope.join');
  }, [claimed]);

  const pad = (label: string, d: Dir, x: number, y: number) => (
    <button
      type="button"
      className={ui.button}
      disabled={demo || !running}
      onPointerDown={(e) => {
        e.stopPropagation();
        setGame((s) => hold(s, d));
      }}
      onPointerUp={() => setGame((s) => hold(s, null))}
      onPointerLeave={() => setGame((s) => (s.held === d ? hold(s, null) : s))}
      style={{ position: 'absolute', left: x, top: y, width: 18, height: 16, fontSize: 7 }}
    >
      {label}
    </button>
  );
  const name = who ? byId(who).name.toUpperCase() : '';
  const snapped = game.time - game.snapAt < 1.2;
  const e = game.elk;
  const ex = X0 + e.x * CELL;
  const ey = Y0 + e.y * CELL;
  const pct = Math.round(share(game) * 100);

  return (
    <GameShell
      ref={sceneRef}
      still={still}
      name="CORRAL"
      tier={tier}
      meter={{
        label: `ROPED OFF ${pct}% / ${Math.round(CR.tiers[tier].need * 100)}%`,
        value: Math.min(1, share(game) / CR.tiers[tier].need),
      }}
      hint="WALK THE FENCE, STEP OFF TO LAY ROPE, AND MEET THE FENCE AGAIN. KEEP IT FROM THE ELK."
      banner={
        snapped && !game.over
          ? 'THE ROPE SNAPPED!'
          : !game.over && who && !playing(game.turns)
            ? `${name}, YOUR TURN`
            : null
      }
      hikers={hikers}
      word={(id) => turnWord(game.turns, id)}
      active={game.over ? undefined : who}
      overlay={
        phone && running ? (
          <>
            {pad('↑', 0, 284, 150)}
            {pad('←', 3, 264, 168)}
            {pad('→', 1, 304, 168)}
            {pad('↓', 2, 284, 186)}
          </>
        ) : null
      }
    >
      <Scene>
        <rect width={320} height={240} fill={g(6)} />
        <rect x={X0} y={Y0} width={COLS * CELL} height={ROWS * CELL} fill={g(8)} />
        {Array.from({ length: 40 }, (_, k) => (
          <path
            key={k}
            d={`M${X0 + ((k * 61) % (COLS * CELL))} ${Y0 + ((k * 37) % (ROWS * CELL))} l1 -2 l1 2`}
            stroke={g(6)}
            strokeWidth={0.5}
            fill="none"
          />
        ))}
        <path d={runs(game.cells, FENCE)} fill={g(4)} />
        <path d={runs(game.cells, ROPE)} fill={g(0)} />
        {/* The elk. */}
        <g transform={`translate(${ex} ${ey})`}>
          <ellipse cx={0} cy={0} rx={6} ry={3.6} fill={g(2)} />
          <circle cx={e.vx >= 0 ? 6 : -6} cy={-2} r={2.4} fill={g(2)} />
          <path
            d={`M${e.vx >= 0 ? 6 : -6} -4 l-3 -5 m3 5 l3 -5 m-4.5 2.5 l-2 -1 m6.5 1 l2 -1`}
            stroke={g(1)}
            strokeWidth={0.8}
            fill="none"
          />
        </g>
        {game.foxes.map((f, k) => (
          <g key={k} transform={`translate(${X0 + (f.x + 0.5) * CELL} ${Y0 + (f.y + 0.5) * CELL})`}>
            <path d="M-3 2 l3 -5 l3 5z" fill={RED} />
            <path d="M3 2 q3 0 4 -3" stroke={RED} strokeWidth={1.2} fill="none" />
          </g>
        ))}
        {who && playing(game.turns) && (
          <HikerFigure
            hiker={byId(who)}
            x={X0 + (game.hiker.x + 0.5) * CELL}
            y={Y0 + (game.hiker.y + 1) * CELL}
            scale={0.75}
            pose="stand"
          />
        )}
        {game.over && (
          <text
            x={160}
            y={Y0 + ROWS * CELL + 14}
            fontSize={7}
            textAnchor="middle"
            fill={game.won ? g(1) : RED}
            fontFamily="var(--font-pixel)"
          >
            {game.won ? 'THE ELK IS CORRALLED!' : 'THE ELK RAN FREE'}
          </text>
        )}
      </Scene>
    </GameShell>
  );
}
