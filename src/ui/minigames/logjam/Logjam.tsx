/**
 * Logjam on the GPS (48-hikers-games-and-gallery.md, section 9.9): a
 * stretch of river seen from above, jammed with logs; the canoe's way out
 * is the gap in the right bank. Drag a log along its length to slide it.
 *
 * After a fail (83-movement-crossroads-and-logjam.md, section 3): STILL
 * JAMMED, then the jam's answer plays under HERE'S HOW IT GOES.
 */
import { useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { useReducedMotion } from '../../app/useReducedMotion';
import { BALANCE } from '../../../config/balance';
import { g } from '../../../minigames/greens';
import { logjamBot } from '../../../minigames/logjam/bot';
import {
  answerLogs,
  answerMove,
  EXIT_ROW,
  newLogjam,
  OUT,
  result,
  room,
  select,
  SIZE,
  slide,
  tick,
  type Log,
} from '../../../minigames/logjam/logic';
import { current, playing, turnWord } from '../../../minigames/quick/turns';
import { useDemoBot, useDemoMode } from '../demo';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { toScene } from '../sceneCoords';
import { mgSfx } from '../sound';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { GameShell, Scene } from '../shell/GameShell';
import { PHONE } from './phoneLogjam';
import { usePhoneInput } from '../phone/usePhoneInput';
import ui from '../gpsUi.module.css';
import styles from './Logjam.module.css';
import { useFed } from '../fed';

const LJ = BALANCE.minigames.logjam;
const CELL = 24;
const X0 = 160 - (SIZE * CELL) / 2;
const Y0 = 32;

function LogShape({
  log,
  dx,
  dy,
  selected,
  canoe,
  done,
}: {
  log: Log;
  dx: number;
  dy: number;
  selected: boolean;
  canoe: boolean;
  done: boolean;
}) {
  const x = X0 + log.c * CELL + dx + 2;
  const y = Y0 + log.r * CELL + dy + 2;
  const w = (log.h ? log.len * CELL : CELL) - 4;
  const h = (log.h ? CELL : log.len * CELL) - 4;
  if (canoe) {
    const exit = done ? OUT * CELL : 0;
    return (
      <g transform={`translate(${x + exit} ${y})`}>
        <path
          d={`M0 ${h / 2} Q${w * 0.2} 1 ${w / 2} 1 Q${w * 0.8} 1 ${w} ${h / 2} Q${w * 0.8} ${h - 1} ${w / 2} ${h - 1} Q${w * 0.2} ${h - 1} 0 ${h / 2}z`}
          fill={g(1)}
          stroke={selected ? g(9) : g(0)}
          strokeWidth={selected ? 1.6 : 0.8}
        />
        <path
          d={`M${w * 0.18} ${h / 2} Q${w / 2} 5 ${w * 0.82} ${h / 2} Q${w / 2} ${h - 5} ${w * 0.18} ${h / 2}z`}
          fill={g(6)}
        />
        <path d={`M${w * 0.5} 4 v${h - 8}`} stroke={g(2)} strokeWidth={1.4} />
      </g>
    );
  }
  const r = Math.min(w, h) / 2;
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={r}
        fill={g(3)}
        stroke={selected ? g(9) : g(1)}
        strokeWidth={selected ? 1.6 : 0.8}
      />
      {log.h ? (
        <>
          <path
            d={`M${x + 6} ${y + h * 0.35} h${w - 12} M${x + 10} ${y + h * 0.65} h${w - 20}`}
            stroke={g(2)}
            strokeWidth={0.7}
          />
          <circle
            cx={x + w - r}
            cy={y + h / 2}
            r={r - 2}
            fill={g(6)}
            stroke={g(2)}
            strokeWidth={0.6}
          />
          <circle
            cx={x + w - r}
            cy={y + h / 2}
            r={(r - 2) / 2}
            fill="none"
            stroke={g(3)}
            strokeWidth={0.5}
          />
        </>
      ) : (
        <>
          <path
            d={`M${x + w * 0.35} ${y + 6} v${h - 12} M${x + w * 0.65} ${y + 10} v${h - 20}`}
            stroke={g(2)}
            strokeWidth={0.7}
          />
          <circle
            cx={x + w / 2}
            cy={y + h - r}
            r={r - 2}
            fill={g(6)}
            stroke={g(2)}
            strokeWidth={0.6}
          />
          <circle
            cx={x + w / 2}
            cy={y + h - r}
            r={(r - 2) / 2}
            fill="none"
            stroke={g(3)}
            strokeWidth={0.5}
          />
        </>
      )}
    </g>
  );
}

export function Logjam({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  usePhoneInput(PHONE);
  const tier = tierOf(settings);
  const [game, setGame] = useFed('game', () =>
    newLogjam(
      { tier },
      hikers.map((h) => h.id),
      seed,
    ),
  );
  const [drag, setDrag] = useFed<{
    i: number;
    from: number;
    delta: number;
    /** Whose finger (or mouse) it is, and in which hiker's turn. */
    finger: number;
    turn: number;
  } | null>('drag', null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const running = !still && !game.over;
  const demo = useDemoMode();
  useFixedLoop(running, setGame, tick);
  useReportOnce(game, still, onDone, result);
  const who = current(game.turns);
  const byId = (id: string) => hikers.find((h) => h.id === id)!;

  const move = (i: number, delta: number) => {
    const out = slide(game, i, delta);
    if (out === game) return;
    mgSfx(out.done ? 'mg.passed' : 'rope.drag', { volume: 0.7 });
    setGame(out);
  };
  useKeys(running, (k, e) => {
    if (k === 'Tab') {
      setGame((s) => select(s, s.selected + (e.shiftKey ? -1 : 1)));
      return true;
    }
    const l = game.logs[game.selected];
    if (!l) return false;
    const d = l.h
      ? k === 'ArrowLeft' || k === 'a'
        ? -1
        : k === 'ArrowRight' || k === 'd'
          ? 1
          : 0
      : k === 'ArrowUp' || k === 'w'
        ? -1
        : k === 'ArrowDown' || k === 's'
          ? 1
          : 0;
    if (!d) return false;
    move(game.selected, d);
    return true;
  });
  useDemoBot(demo && running, game, logjamBot, (m) => move(m.log, m.delta));

  const cellAt = (e: ReactPointerEvent) => {
    const p = toScene(sceneRef.current, e.clientX, e.clientY);
    return { x: (p.x - X0) / CELL, y: (p.y - Y0) / CELL };
  };
  const name = who ? byId(who).name.toUpperCase() : '';
  const passed = !!who && !!game.passed[who];
  // The log in hand, until the hiker's turn is done.
  const held = drag && drag.turn === game.turns.at && !game.done ? drag : null;
  // After a fail: the answer, this far in.
  const sec = game.answer ? game.time - game.answer.since : null;
  const steps = game.puzzle.solution.length;
  const step = sec === null ? 0 : answerMove(game, sec);
  const logs = sec === null ? game.logs : answerLogs(game, sec, !reduced);

  return (
    <GameShell
      ref={sceneRef}
      still={still}
      name="LOGJAM"
      tier={tier}
      meter={
        sec === null
          ? {
              label: `${Math.max(0, Math.ceil(game.clock))}S · MOVES ${game.moves}`,
              value: game.clock / LJ.tiers[tier].sec,
            }
          : { label: `ANSWER · MOVE ${step}/${steps}`, value: step / steps }
      }
      hint="DRAG A LOG ALONG ITS LENGTH. FREE THE CANOE OUT OF THE GAP ON THE RIGHT."
      banner={!game.over && who && !playing(game.turns) ? `${name}, YOUR TURN` : null}
      hikers={hikers}
      word={(id) => turnWord(game.turns, id)}
      active={game.over ? undefined : who}
      onPointerDown={(e) => {
        if (!running || demo || game.done || !playing(game.turns)) return;
        // One finger slides (a second one does nothing).
        if (held && held.finger !== e.pointerId) return;
        const c = cellAt(e);
        const i = game.logs.findIndex((l) =>
          l.h
            ? Math.floor(c.y) === l.r && c.x >= l.c && c.x < l.c + l.len
            : Math.floor(c.x) === l.c && c.y >= l.r && c.y < l.r + l.len,
        );
        if (i < 0) return;
        e.preventDefault();
        // The frame keeps the pointer, so a log let go outside the game still lands.
        e.currentTarget.setPointerCapture?.(e.pointerId);
        setGame((s) => select(s, i));
        setDrag({
          i,
          from: game.logs[i]!.h ? c.x : c.y,
          delta: 0,
          finger: e.pointerId,
          turn: game.turns.at,
        });
      }}
      onPointerMove={(e) => {
        if (held?.finger !== e.pointerId) return;
        const c = cellAt(e);
        const l = game.logs[held.i]!;
        const [back, fwd] = room(game.logs, held.i);
        setDrag({ ...held, delta: Math.max(back, Math.min(fwd, (l.h ? c.x : c.y) - held.from)) });
      }}
      onPointerUp={(e) => {
        if (drag?.finger !== e.pointerId) return;
        if (held) move(held.i, Math.round(held.delta));
        setDrag(null);
      }}
      onPointerCancel={(e) => {
        if (drag?.finger === e.pointerId) setDrag(null);
      }}
      overlay={
        <>
          {sec !== null && <div className={`${ui.box} ${styles.answer}`}>HERE’S HOW IT GOES</div>}
          {game.done && who && sec === null && (
            <div
              className={`${ui.box} ${styles.result}`}
              data-result={passed ? 'freed' : 'jammed'}
              role="status"
            >
              {passed ? `FREED IN ${game.moves} MOVES!` : 'STILL JAMMED'}
            </div>
          )}
        </>
      }
    >
      <Scene>
        <rect width={320} height={240} fill={g(4)} />
        {/* Banks, the water and the way out. */}
        <rect
          x={X0 - 10}
          y={Y0 - 10}
          width={SIZE * CELL + 20}
          height={SIZE * CELL + 20}
          rx={6}
          fill={g(3)}
        />
        <rect x={X0} y={Y0} width={SIZE * CELL} height={SIZE * CELL} fill={g(6)} />
        <rect
          x={X0 + SIZE * CELL - 1}
          y={Y0 + EXIT_ROW * CELL}
          width={60}
          height={CELL}
          fill={g(6)}
        />
        {Array.from({ length: 12 }, (_, k) => (
          <path
            key={k}
            d={`M${X0 + ((k * 37 + game.time * 6) % (SIZE * CELL - 10))} ${Y0 + 8 + ((k * 29) % (SIZE * CELL - 16))} h6`}
            stroke={g(8)}
            strokeWidth={0.6}
          />
        ))}
        <text
          x={X0 + SIZE * CELL + 30}
          y={Y0 + EXIT_ROW * CELL - 4}
          fontSize={5}
          textAnchor="middle"
          fill={g(1)}
          fontFamily="var(--font-pixel)"
        >
          WAY OUT →
        </text>
        {logs.map((l, i) => {
          const d = held?.i === i ? held.delta * CELL : 0;
          return (
            <LogShape
              key={l.ch}
              log={l}
              dx={l.h ? d : 0}
              dy={l.h ? 0 : d}
              selected={i === game.selected && !demo && playing(game.turns) && sec === null}
              canoe={l.ch === 'A'}
              done={game.done && passed}
            />
          );
        })}
      </Scene>
    </GameShell>
  );
}
