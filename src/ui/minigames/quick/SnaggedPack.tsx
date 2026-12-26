/**
 * Snagged Pack on the GPS (docs/design/30-quick-minigames.md, section 4;
 * mockup 63-snagged-pack-ropes.png), in scene units (320 × 240): the board
 * in the middle (square cells on a dark panel), pairs of colored sockets,
 * and the ropes drawn thick in their colors. PAIRS on the right ("PAIRS
 * 2/5"); the hiker's clock in the top bar.
 *
 * The harder rules (Dec 8, 57-minigame-changes.md, section 9; mock-up
 * snagged-pack-rules.png): cream rings and colored diamonds on cells, MAX
 * and MIN tags on both of a pair's sockets, and (from Tier III) the empty cells a
 * shade darker with `EMPTY CELLS: n` under the board. A missed spot pulses
 * and a MIN rope joined too short has a red tag; once every pair is joined,
 * the line under the board says what's still wrong.
 *
 * Dec 9 (58-hikers-unlocks-and-crafters.md, section 21): every cell needs a
 * rope from Tier III. After a fail, the hiker's ropes fade and the board's
 * answer draws in rope by rope under `HERE'S HOW IT GOES`, then the next
 * hiker's board comes.
 */
import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { useReducedMotion } from '../../app/useReducedMotion';
import { BALANCE } from '../../../config/balance';
import { g } from '../../../minigames/greens';
import { MISTAKE_RED } from '../../../minigames/palette';
import { prepNumber } from '../../../minigames/prepare';
import { current, playing, turnWord } from '../../../minigames/quick/turns';
import { snaggedPackBot, type SnaggedMove } from '../../../minigames/snaggedPack/bot';
import { xy, type Pair, type Spot } from '../../../minigames/snaggedPack/boards';
import {
  answerDrawn,
  atMax,
  clearRope,
  dragTo,
  emptyCells,
  grab,
  joinedCount,
  newSnaggedPack,
  pairOf,
  problem,
  pulsing,
  release,
  result,
  ropeAt,
  showHint,
  socketAt,
  tagWrong,
  tick,
  type SnagProblem,
  type SnaggedState,
} from '../../../minigames/snaggedPack/logic';
import { TIER_LABELS } from '../../../minigames/types';
import { Bar } from '../Bar';
import { useDemoBot, useDemoMode } from '../demo';
import { PixelScreen } from '../PixelScreen';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { toScene } from '../sceneCoords';
import { useMinigameColors } from '../useMinigameColor';
import { useClockTicks, useFrameSounds, type FrameSound } from '../sound';
import ui from '../gpsUi.module.css';
import hud from '../hud.module.css';
import q from './Quick.module.css';
import styles from './SnaggedPack.module.css';
import { Squares, TurnBar } from './TurnBar';
import { useFixedLoop, useReportOnce } from './useQuick';
import { BOARD, cellNear, pairsMoved, phoneBoard, PHONE, type Board } from './phoneSnaggedPack';
import { usePieceTouch } from '../phone/pieces';
import { usePhoneHint, usePhoneInput } from '../phone/usePhoneInput';
import { useFed } from '../fed';

/** The rope colors: the party's four, then four more, all easy to tell apart. */
const ROPES: readonly { color: string; name: string }[] = [
  { color: '#E2683C', name: 'ORANGE' },
  { color: '#4A8FD4', name: 'BLUE' },
  { color: '#EBC04A', name: 'YELLOW' },
  { color: '#A06CC9', name: 'PURPLE' },
  { color: '#6FBF5A', name: 'GREEN' },
  { color: '#3FB8B0', name: 'TEAL' },
  { color: '#E58FB5', name: 'PINK' },
  { color: '#F4F8DC', name: 'WHITE' },
];
const rope = (c: number) => ROPES[c % ROPES.length]!;

/** The rings' and diamonds' cream, and the tags' (the mock-up's). */
const CREAM = '#FFF4DC';
/** A MAX rope that can't grow: its tag goes gold. */
const GOLD = '#E9B44C';

/** Player-facing words (56-game-text.md, Part E; 58-game-text.md, "Snagged Pack"). */
const WORDS = {
  answer: 'HERE’S HOW IT GOES',
  max: (n: number) => `MAX ${n}`,
  min: (n: number) => `MIN ${n}`,
  emptyCells: (n: number) => `EMPTY CELLS: ${n}`,
  problem(p: SnagProblem): string {
    switch (p.kind) {
      case 'ring':
        return 'A RING NEEDS A ROPE';
      case 'diamond':
        return `THE ${rope(p.color).name} ROPE MUST GO THROUGH ITS DIAMOND`;
      case 'short':
        return `THE ${rope(p.color).name} ROPE IS TOO SHORT`;
      case 'empty':
        // Claude's call: one cell reads as one.
        return p.cells === 1 ? '1 CELL IS EMPTY' : `${p.cells} CELLS ARE EMPTY`;
    }
  },
};

/** A cell's box on the board (today's on a computer; bigger on a phone, phoneSnaggedPack.ts). */
function cellBox(s: SnaggedState, cell: number, B: Board = BOARD) {
  const pitch = (B.size - B.pad * 2) / s.size;
  const { x, y } = xy(s.size, cell);
  return {
    x: B.left + B.pad + pitch * x,
    y: B.top + B.pad + pitch * y,
    pitch,
    cx: B.left + B.pad + pitch * (x + 0.5),
    cy: B.top + B.pad + pitch * (y + 0.5),
  };
}

const line = (s: SnaggedState, cells: readonly number[], B: Board = BOARD) =>
  cells.map((c) => `${cellBox(s, c, B).cx},${cellBox(s, c, B).cy}`).join(' ');

/** A path drawn `f` of the way along (0–1): the cells it has passed, and a point between the last two. */
function partLine(s: SnaggedState, cells: readonly number[], f: number, B: Board = BOARD): string {
  const along = Math.max(0, Math.min(1, f)) * (cells.length - 1);
  const whole = Math.floor(along);
  const pts = cells.slice(0, whole + 1).map((c) => cellBox(s, c, B));
  const from = cells[whole];
  const to = cells[whole + 1];
  if (from !== undefined && to !== undefined && along > whole) {
    const a = cellBox(s, from, B);
    const b = cellBox(s, to, B);
    const k = along - whole;
    pts.push({ ...b, cx: a.cx + (b.cx - a.cx) * k, cy: a.cy + (b.cy - a.cy) * k });
  }
  return pts.map((b) => `${b.cx},${b.cy}`).join(' ');
}

/** A ring (a cream circle) or a diamond (its color, a cream heart); pulsing, a red edge too. */
function SpotMark({ s, spot, board }: { s: SnaggedState; spot: Spot; board: Board }) {
  const b = cellBox(s, spot.cell, board);
  const miss = pulsing(s, spot);
  const cls = miss ? styles.pulse : undefined;
  if (spot.color === null) {
    const r = b.pitch * 0.17;
    return (
      <g className={cls} data-spot="ring" data-miss={miss || undefined}>
        {miss && (
          <circle
            cx={b.cx}
            cy={b.cy}
            r={r * 1.6}
            fill="none"
            stroke={MISTAKE_RED}
            strokeWidth={0.8}
          />
        )}
        <circle cx={b.cx} cy={b.cy} r={r} fill="none" stroke={CREAM} strokeWidth={b.pitch * 0.07} />
      </g>
    );
  }
  const r = b.pitch * 0.24;
  const diamond = (k: number) =>
    `${b.cx},${b.cy - k} ${b.cx + k},${b.cy} ${b.cx},${b.cy + k} ${b.cx - k},${b.cy}`;
  return (
    <g className={cls} data-spot="diamond" data-miss={miss || undefined}>
      <polygon points={diamond(r + b.pitch * 0.05)} fill={miss ? MISTAKE_RED : g(0)} />
      <polygon points={diamond(r)} fill={rope(spot.color).color} />
      <polygon points={diamond(r * 0.4)} fill={CREAM} />
    </g>
  );
}

/** A MAX or MIN tag by a socket: up and to the right (to the left on the right half). */
function Tag({
  s,
  pair,
  cell,
  board,
}: {
  s: SnaggedState;
  pair: Pair;
  cell: number;
  board: Board;
}) {
  const n = pair.max ?? pair.min;
  if (n === undefined) return null;
  const b = cellBox(s, cell, board);
  const text = pair.max !== undefined ? WORDS.max(n) : WORDS.min(n);
  const font = b.pitch * 0.24;
  const w = (text.length * 0.62 + 0.9) * font;
  const h = font * 1.45;
  const right = xy(s.size, cell).x < s.size / 2;
  const x = right ? b.cx + b.pitch * 0.12 : b.cx - b.pitch * 0.12 - w;
  const y = b.cy - b.pitch * 0.5;
  const wrong = tagWrong(s, pair.color);
  const full = !wrong && pair.max !== undefined && s.drag === pair.color && atMax(s, pair.color);
  return (
    <g data-tag={pair.max !== undefined ? 'max' : 'min'} data-wrong={wrong || undefined}>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={h * 0.25}
        fill={wrong ? MISTAKE_RED : full ? GOLD : CREAM}
        stroke={g(0)}
        strokeWidth={0.6}
      />
      <text
        x={x + w / 2}
        y={y + h * 0.74}
        className={styles.tag}
        fontSize={font}
        textAnchor="middle"
        fill={wrong ? CREAM : g(1)}
      >
        {text}
      </text>
    </g>
  );
}

const HINT =
  'DRAG A ROPE FROM A SOCKET TO ITS MATCH. ROPES CAN’T CROSS. EACH HIKER UNTANGLES THEIR OWN PACK.';

export function SnaggedPack({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  usePhoneInput(PHONE);
  // On a phone (64-touch-reworks.md, section 11): a bigger board, and a ring round the finger.
  const pieceTouch = usePieceTouch();
  const hintInStrip = usePhoneHint(HINT);
  const tier = tierOf(settings);
  const [game, setGame] = useFed('game', () =>
    newSnaggedPack(
      {
        tier,
        clockSec: typeof settings.clock === 'number' ? settings.clock : 'auto',
        extraSec: prepNumber(settings, 'prep.extraSec'),
        sorted: prepNumber(settings, 'prep.sorted'),
        hints: prepNumber(settings, 'prep.hint'),
        fewer: prepNumber(settings, 'prep.fewer'),
      },
      hikers.map((h) => h.id),
      seed,
    ),
  );
  const sceneRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const byId = (id: string) => hikers.find((h) => h.id === id)!;
  // Each hiker's color this frame, for their square (58, section 19).
  const colorNow = useMinigameColors(hikers);
  const running = !still && !game.over;
  const demo = useDemoMode();
  useFixedLoop(running, setGame, tick);
  useReportOnce(game, still, onDone, result);

  const act = (m: SnaggedMove) =>
    setGame((s) =>
      m.kind === 'grab'
        ? grab(s, m.cell)
        : m.kind === 'drag'
          ? dragTo(s, m.cell)
          : m.kind === 'release'
            ? release(s)
            : clearRope(s, m.color),
    );
  useDemoBot(demo && running, game, snaggedPackBot, act);

  // A soft rub for each cell a rope is dragged through, and a snug click when it joins.
  useFrameSounds(game, (a, b) => {
    const out: FrameSound[] = [];
    const len = (s: SnaggedState) => (s.drag === null ? 0 : (s.ropes[s.drag]?.length ?? 0));
    if (b.drag !== null && b.drag === a.drag && len(b) > len(a)) out.push('rope.drag');
    if (b.lastJoin && b.lastJoin !== a.lastJoin) out.push('rope.join');
    return out;
  });
  useClockTicks(game.timeLeft, running);

  // The board: bigger on a phone (and its demo), today's on a computer.
  const B = pieceTouch.look ? phoneBoard(game.size, pieceTouch.unitPx, game.fill) : BOARD;
  const below = B.top + B.size;
  const moved = pieceTouch.look && pairsMoved(B);
  /** The cell under a scene point: on a phone, a point just off the board takes the nearest edge cell. */
  const cellAt = (p: { x: number; y: number }) => cellNear(B, game.size, p, pieceTouch.reach);
  // On a phone, the cell under the finger, for its ring.
  const [fingerCell, setFingerCell] = useState<number | null>(null);

  // A LUCKY CHARM's hint waits for a socket to be tapped.
  const [hintArmed, setHintArmed] = useState(false);
  const press = useRef<{
    cell: number;
    moved: boolean;
    onRope: number | null;
    finger: number;
  } | null>(null);
  const onDown = (e: ReactPointerEvent) => {
    if (!running || demo || !playing(game.turns) || game.answer) return;
    // One finger draws (a second one does nothing).
    if (press.current) return;
    e.preventDefault();
    (e.target as Element).setPointerCapture?.(e.pointerId);
    const cell = cellAt(toScene(sceneRef.current, e.clientX, e.clientY));
    if (cell === null) return;
    const socket = socketAt(game, cell);
    if (hintArmed && socket) {
      setHintArmed(false);
      setGame((s) => showHint(s, socket.color));
      return;
    }
    press.current = {
      cell,
      moved: false,
      onRope: socket ? null : ropeAt(game, cell),
      finger: e.pointerId,
    };
    if (pieceTouch.on) setFingerCell(cell);
    setGame((s) => grab(s, cell));
  };
  const onMove = (e: ReactPointerEvent) => {
    const pr = press.current;
    if (!pr || pr.finger !== e.pointerId) return;
    const cell = cellAt(toScene(sceneRef.current, e.clientX, e.clientY));
    if (cell === null || cell === pr.cell) return;
    pr.cell = cell;
    pr.moved = true;
    if (pieceTouch.on) setFingerCell(cell);
    setGame((s) => dragTo(s, cell));
  };
  const onUp = (e: ReactPointerEvent) => {
    const pr = press.current;
    if (pr && pr.finger !== e.pointerId) return;
    press.current = null;
    setFingerCell(null);
    if (!pr) return;
    // A tap on a rope clears it.
    const tapped = !pr.moved && pr.onRope !== null ? pr.onRope : null;
    setGame((s) => (tapped !== null ? clearRope(release(s), tapped) : release(s)));
  };

  const who = current(game.turns);
  // After a fail, the answer shows (58, section 21): how far each pair's rope has drawn in
  // (under reduced motion, each rope comes whole, in turn).
  const drawnNow = game.answer ? answerDrawn(game, game.time - game.answer.since) : null;
  const drawn =
    drawnNow && reduced
      ? Object.fromEntries(Object.entries(drawnNow).map(([c, f]) => [c, f > 0 ? 1 : 0]))
      : drawnNow;
  const onTurn = playing(game.turns) && !drawn;
  const onBoard = playing(game.turns);
  const word = (id: string) => {
    const w = turnWord(game.turns, id);
    return w === 'NOW' ? 'UNTANGLING' : w;
  };
  const dragging = game.drag !== null ? rope(game.drag) : null;
  const cells = Array.from({ length: game.size * game.size }, (_, k) => k);
  const hint = game.hint ? pairOf(game, game.hint.color) : undefined;
  const thick = cellBox(game, 0, B).pitch * 0.32;
  // Every cell needed (from Tier III): the empty cells a shade darker, and how many under the board.
  const empty = (c: number) =>
    game.fill && onTurn && ropeAt(game, c) === null && !socketAt(game, c);
  const wrong = onTurn && !dragging ? problem(game) : null;

  return (
    <PixelScreen ref={sceneRef} measure={!still}>
      <div
        className={q.play}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onContextMenu={(e) => e.preventDefault()}
      >
        <svg className={styles.board} viewBox="0 0 320 240" aria-hidden="true">
          <rect
            x={B.left}
            y={B.top}
            width={B.size}
            height={B.size}
            rx={3}
            fill={g(1)}
            stroke={g(0)}
            strokeWidth={1}
          />
          {cells.map((c) => {
            const b = cellBox(game, c, B);
            return (
              <rect
                key={c}
                x={b.x + 1}
                y={b.y + 1}
                width={b.pitch - 2}
                height={b.pitch - 2}
                rx={1.5}
                fill={empty(c) ? g(6) : g(7)}
              />
            );
          })}
          {onBoard && (
            <>
              {Object.entries(game.ropes).map(([c, r]) => (
                <polyline
                  key={c}
                  points={line(game, r, B)}
                  className={`${styles.rope} ${drawn ? styles.faded : ''}`}
                  stroke={rope(Number(c)).color}
                  strokeWidth={thick}
                />
              ))}
              {drawn &&
                game.board.pairs.map((p) =>
                  (drawn[p.color] ?? 0) > 0 ? (
                    <polyline
                      key={`answer-${p.color}`}
                      data-answer={p.color}
                      points={partLine(game, p.path, drawn[p.color]!, B)}
                      className={styles.rope}
                      stroke={rope(p.color).color}
                      strokeWidth={thick}
                    />
                  ) : null,
                )}
              {hint && (
                <polyline
                  points={line(game, hint.path, B)}
                  className={styles.hint}
                  stroke={rope(hint.color).color}
                  strokeWidth={thick * 0.5}
                />
              )}
              {game.board.spots.map((spot) => (
                <SpotMark key={spot.cell} s={game} spot={spot} board={B} />
              ))}
              {game.board.pairs.flatMap((p) =>
                [p.a, p.b].map((cell) => {
                  const b = cellBox(game, cell, B);
                  return (
                    <g key={cell}>
                      <circle
                        cx={b.cx}
                        cy={b.cy}
                        r={b.pitch * 0.34}
                        fill={rope(p.color).color}
                        stroke={g(0)}
                        strokeWidth={0.8}
                      />
                      <circle cx={b.cx} cy={b.cy} r={b.pitch * 0.13} fill={g(0)} />
                    </g>
                  );
                }),
              )}
              {game.board.pairs.flatMap((p) =>
                [p.a, p.b].map((cell) => (
                  <Tag key={cell} s={game} pair={p} cell={cell} board={B} />
                )),
              )}
              {/* On a phone: a ring 1.5× a cell round the cell under the finger. */}
              {fingerCell !== null &&
                (() => {
                  const b = cellBox(game, fingerCell, B);
                  return (
                    <circle
                      data-finger-ring=""
                      className={styles.fingerRing}
                      cx={b.cx}
                      cy={b.cy}
                      r={(b.pitch * BALANCE.phone.touch.pieces.snaggedPack.ringCells) / 2}
                    />
                  );
                })()}
            </>
          )}
        </svg>

        <div className={`${ui.box} ${styles.pairs}`} data-moved={moved || undefined}>
          PAIRS {joinedCount(game)}/{game.board.pairs.length}
        </div>
        {drawn && (
          <span className={`${ui.box} ${styles.answer}`} role="status">
            {WORDS.answer}
          </span>
        )}
        {game.hints > 0 && onTurn && (
          <button
            type="button"
            className={`${ui.button} ${styles.hintButton}`}
            data-moved={moved || undefined}
            disabled={game.hintsLeft <= 0 || hintArmed || demo}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => setHintArmed(true)}
          >
            {hintArmed ? 'TAP A SOCKET' : `HINT (${game.hintsLeft})`}
          </button>
        )}

        {game.fill && onTurn && (
          <span
            className={`${ui.text} ${styles.empty}`}
            style={pieceTouch.look ? { top: below + 2 } : undefined}
          >
            {WORDS.emptyCells(emptyCells(game))}
          </span>
        )}
        {dragging && (
          <span
            className={`${ui.text} ${styles.note}`}
            data-low={game.fill || undefined}
            style={pieceTouch.look ? { top: below + (game.fill ? 6.5 : 2) } : undefined}
          >
            DRAGGING {dragging.name}: NO CROSSING OTHER ROPES
          </span>
        )}
        {wrong && (
          <span
            className={`${ui.text} ${styles.note} ${styles.wrong}`}
            data-low={game.fill || undefined}
            style={pieceTouch.look ? { top: below + (game.fill ? 6.5 : 2) } : undefined}
            role="status"
          >
            {WORDS.problem(wrong)}
          </span>
        )}
        {!onBoard && !game.over && who && (
          <span className={`${ui.box} ${q.handoff}`}>
            {byId(who).name.toUpperCase()}, YOUR TURN
          </span>
        )}
        {!hintInStrip && <p className={`${ui.muted} ${q.hint}`}>{HINT}</p>}

        <div className={`${ui.box} ${hud.name}`}>SNAGGED PACK</div>
        <div className={`${ui.box} ${hud.meter}`}>
          <span>
            {who && !game.over
              ? `${byId(who).name.toUpperCase()} ${Math.ceil(game.timeLeft)}S`
              : 'TIME'}
          </span>
          <Bar value={game.timeLeft / game.clockSec} live />
        </div>
        <div className={`${ui.box} ${hud.tier}`}>TIER {TIER_LABELS[tier]}</div>

        <TurnBar
          hikers={hikers}
          word={word}
          active={game.over ? undefined : who}
          extra={(id) => (
            <Squares
              total={1}
              lit={game.turns.done[id] ? 1 : 0}
              label={game.turns.done[id] ? 'untangled' : 'not yet'}
              color={colorNow[id]}
            />
          )}
        />
      </div>
    </PixelScreen>
  );
}
