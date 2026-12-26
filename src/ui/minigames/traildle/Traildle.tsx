/**
 * Traildle on the GPS (docs/design/11-minigames-puzzles.md, section 2;
 * docs/mockups/minigames/puzzles/2-traildle.png), in scene units (320 × 240).
 *
 * - **Top:** the pair, the guess count, and the timer on Tiers II and III.
 * - **Boards:** one per hiker in the pair, listing past guesses as small
 *   signs with their marks (solid dark: right spot; dashed light: wrong
 *   spot; grey crossed out: not in the code). A solved board shows FOUND.
 * - **The guess:** wooden signs with an up arrow above and a down arrow below.
 * - **The digit strip:** 0 to 9, split in half with two boards, showing
 *   what's known about each digit; Enter and Back.
 *
 * Input, all together: the arrows; typing or tapping a key (fills the
 * selected sign and moves on); a digit typed while pointing at a sign;
 * clicking a sign; ← →; Backspace; Enter.
 *
 * On a phone (63-phone-patch.md, section 13) each sign's ▲, ▼ and digit are
 * [1.5×] bigger, a tap on a sign's top half is ▲ and on its bottom half ▼,
 * and the digit strip moves down under the signs (`guessPlaces`).
 *
 * Online (88-minigames-online.md, section 6) every player has their own signs
 * to guess with, and the count is of their own guesses.
 */
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { mgSfx, useClockTicks } from '../sound';
import { asset } from '../../../config/assets';
import { g } from '../../../minigames/greens';
import {
  canSubmit,
  digitKnowledge,
  guessesLeft,
  newTraildle,
  result,
  tick,
  TRAILDLE_RULES,
  type Board,
  type Knowledge,
  type Mark,
} from '../../../minigames/traildle/logic';
import { HikerToken } from '../HikerToken';
import { PixelScreen } from '../PixelScreen';
import { clock, pickOf, tierOf, type PuzzleRunProps } from '../puzzleProps';
import ui from '../gpsUi.module.css';
import { BOARD, boardLayout, followRow, guessPlaces, signHalf } from './layout';
import { toScene } from '../sceneCoords';
import styles from './Traildle.module.css';
import { prepNumber } from '../../../minigames/prepare';
import { useDemoMode } from '../demo';
import { frameSec, useGameSpeedRef } from '../gameClock';
import { speedOf } from '../../../minigames/customMods';
import { waitingFor } from '../../online/onlineWords';
import { useOnlinePlay, useSeats } from '../onlinePlay';
import { useShared } from '../useShared';
import { PHONE } from './phoneTraildle';
import { usePhoneInput } from '../phone/usePhoneInput';
import { fromScreen, fromScreenBox } from '../../app/fromScreen';
import { useFed } from '../fed';

const art = (f: string) => asset(`minigames/traildle/${f}`);

const KEY_FILL: Record<Knowledge, string> = {
  unknown: g(7),
  absent: g(5),
  present: g(9),
  right: g(1),
};

const possessive = (name: string) => `${name.toUpperCase()}${name.endsWith('s') ? '’' : '’S'} CODE`;

export function Traildle({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const phone = usePhoneInput(PHONE);
  const demo = useDemoMode();
  const signsSetting = pickOf(settings, 'signs');
  const timer = pickOf(settings, 'timer');
  const seats = useSeats();
  const [game, setGame] = useFed('game', () =>
    newTraildle(
      {
        tier: tierOf(settings),
        signs: signsSetting === 'auto' ? 'auto' : Number(signsSetting),
        timer: timer === 'on' || timer === 'off' ? timer : 'auto',
        extraGuesses: prepNumber(settings, 'prep.guesses'),
        knockOne: prepNumber(settings, 'prep.knock') > 0,
        ...(seats ? { seats: [...new Set(Object.values(seats))].sort((a, b) => a - b) } : {}),
      },
      hikers.map((h) => h.id),
      seed,
    ),
  );
  const shared = useShared(game, setGame, TRAILDLE_RULES, speedOf(settings));
  const online = useOnlinePlay();
  const [cur, setCur] = useFed<(number | null)[]>('cur', () => Array(game.signs).fill(null));
  const [sel, setSel] = useFed('sel', 0);
  const [hover, setHover] = useFed<number | null>('hover', null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const byId = (id: string) => hikers.find((h) => h.id === id)!;
  const ticking = game.phase === 'playing' && !still && !shared.on;
  const left = guessesLeft(game, shared.me);
  // Online, a player with no guesses left looks on.
  const playing = game.phase === 'playing' && !still && left > 0;
  const timed = game.timeLeft !== null;
  useClockTicks(game.timeLeft, game.phase === 'playing' && !still);

  // The pair's clock, on the game's clock (Slower Minigames slows it; 56, section 9.7).
  const speed = useGameSpeedRef();
  useEffect(() => {
    if (!ticking || !timed) return;
    let last = performance.now();
    // real time: it looks at the clock 4 times a second; the seconds it adds are the game's.
    const id = window.setInterval(() => {
      const now = performance.now();
      const dt = frameSec(now - last, speed.current);
      setGame((g0) => tick(g0, dt));
      last = now;
    }, 250);
    return () => window.clearInterval(id);
  }, [ticking, timed, speed, setGame]);

  const put = (i: number, digit: number | null, moveOn: boolean) => {
    setCur((c) => c.map((d, k) => (k === i ? digit : d)));
    if (moveOn) setSel(Math.min(game.signs - 1, i + 1));
  };
  const nudge = (i: number, by: 1 | -1) => {
    setSel(i);
    setCur((c) => c.map((d, k) => (k === i ? (d === null ? 0 : (d + by + 10) % 10) : d)));
  };
  const typeDigit = (digit: number) => {
    const i = hover ?? sel;
    mgSfx('traildle.key');
    put(i, digit, true);
  };
  const back = () => {
    mgSfx('traildle.key');
    if (cur[sel] !== null) put(sel, null, false);
    else if (sel > 0) {
      setSel(sel - 1);
      put(sel - 1, null, false);
    }
  };
  const enter = () => {
    if (!playing || !canSubmit(game, cur)) return;
    shared.act({ k: 'guess', guess: cur });
    setCur(Array(game.signs).fill(null));
    setSel(0);
  };
  const goOn = () => shared.act({ k: 'next' });
  // A new pair: new signs, all blank.
  const [pair, setPair] = useFed('pair', game.pairIndex);
  if (pair !== game.pairIndex) {
    setPair(game.pairIndex);
    setCur(Array(game.signs).fill(null));
    setSel(0);
  }
  const reported = useRef(false);
  useEffect(() => {
    if (game.phase !== 'over' || still || reported.current) return;
    reported.current = true;
    onDone(result(game));
  }, [game, still, onDone]);
  // Online: whoever's gone gives the rest of their guesses to the others.
  const give = Object.keys(game.shares ?? {})
    .map(Number)
    .find((s) => s !== shared.me && shared.drives(s) && guessesLeft(game, s) > 0);
  const { act } = shared;
  useEffect(() => {
    if (give !== undefined && game.phase === 'playing') act({ k: 'give' }, give);
  }, [give, game.phase, act]);

  // The keyboard: digits, ← →, Backspace, Enter.
  useEffect(() => {
    if (demo) return;
    if (still) return;
    const onKey = (e: KeyboardEvent) => {
      if (game.phase === 'pairDone' && e.key === 'Enter') {
        e.preventDefault();
        goOn();
        return;
      }
      if (!playing) return;
      if (/^[0-9]$/.test(e.key)) typeDigit(Number(e.key));
      else if (e.key === 'ArrowLeft') setSel(Math.max(0, sel - 1));
      else if (e.key === 'ArrowRight') setSel(Math.min(game.signs - 1, sel + 1));
      else if (e.key === 'ArrowUp') nudge(sel, 1);
      else if (e.key === 'ArrowDown') nudge(sel, -1);
      else if (e.key === 'Backspace') back();
      else if (e.key === 'Enter') enter();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const two = game.boards.length > 1;
  const knowledge = game.boards.map(digitKnowledge);
  const mine = game.shares?.[shared.me];
  const allowed = mine?.of ?? game.guessesAllowed;
  const guessNo = Math.min((mine?.used ?? game.guessCount) + 1, allowed);
  // Online, once this player's guesses are gone: who still has some.
  const others =
    game.shares && !playing && game.phase === 'playing'
      ? online!.players.filter((p) => guessesLeft(game, p.seat) > 0).map((p) => p.name)
      : [];
  // On a phone the signs are bigger and the digit strip moves under them (63, section 13).
  const places = guessPlaces(game.signs, phone.on);
  const big = places.big;

  return (
    <PixelScreen measure={!still} ref={sceneRef}>
      <div className={`${ui.box} ${styles.top}`} style={{ left: 6, width: 64 }}>
        PAIR {game.pairIndex + 1}/{game.pairs.length}
      </div>
      <div className={`${ui.box} ${styles.top}`} style={{ left: 112, width: 95 }}>
        GUESS {guessNo} OF {allowed}
      </div>
      {game.timeLeft !== null && (
        <div
          className={`${ui.box} ${styles.top}`}
          data-low={(game.timeLeft <= 10 && playing) || undefined}
          style={{ left: 250, width: 64 }}
        >
          {clock(game.timeLeft)}
        </div>
      )}

      {game.boards.map((b, i) => (
        <BoardView
          key={b.hikerId}
          board={b}
          hiker={byId(b.hikerId)}
          place={two ? BOARD.two[i]! : BOARD.one}
          signs={game.signs}
          rows={game.guessesAllowed}
          reveal={game.phase !== 'playing'}
        />
      ))}

      {/* The guess: big signs, an arrow above and below each. */}
      {cur.map((d, i) => {
        const x = big.left + i * big.pitch;
        return (
          <div
            key={i}
            className={styles.signSlot}
            style={
              { left: x, top: places.slotTop, width: big.w, '--big': big.scale } as CSSProperties
            }
          >
            <button
              type="button"
              className={styles.arrow}
              aria-label={`Sign ${i + 1} up`}
              onClick={() => nudge(i, 1)}
              disabled={!playing}
            >
              <img className={ui.sprite} src={art('arrow-up.png')} alt="" draggable={false} />
            </button>
            <button
              type="button"
              className={styles.sign}
              data-selected={(playing && sel === i) || undefined}
              aria-label={`Sign ${i + 1}: ${d ?? 'blank'}`}
              onClick={(e) =>
                // On a phone, the sign's top half is ▲ and its bottom half ▼ (63, section 13).
                phone.on
                  ? nudge(i, signHalf(toScene(sceneRef.current, e.clientX, e.clientY).y, places))
                  : setSel(i)
              }
              onPointerEnter={() => setHover(i)}
              onPointerLeave={() => setHover((h) => (h === i ? null : h))}
              disabled={!playing}
            >
              <img className={ui.sprite} src={art('sign.png')} alt="" draggable={false} />
              <span className={styles.signDigit}>{d ?? ''}</span>
            </button>
            <button
              type="button"
              className={styles.arrow}
              aria-label={`Sign ${i + 1} down`}
              onClick={() => nudge(i, -1)}
              disabled={!playing}
            >
              <img className={ui.sprite} src={art('arrow-down.png')} alt="" draggable={false} />
            </button>
          </div>
        );
      })}

      {/* The digit strip: what's known about each digit, split for two boards. */}
      {Array.from({ length: 10 }, (_, digit) => {
        const left = KEY_FILL[knowledge[0]?.[digit] ?? 'unknown'];
        const right = two ? KEY_FILL[knowledge[1]?.[digit] ?? 'unknown'] : left;
        const dark = (k?: Knowledge) => k === 'right' || k === 'absent';
        return (
          <button
            key={digit}
            type="button"
            className={styles.key}
            style={
              {
                left: 22 + digit * 25,
                top: places.stripTop,
                background: `linear-gradient(to right, ${left} 50%, ${right} 50%)`,
                color:
                  dark(knowledge[0]?.[digit]) && (!two || dark(knowledge[1]?.[digit]))
                    ? g(9)
                    : g(1),
              } as CSSProperties
            }
            onClick={() => typeDigit(digit)}
            disabled={!playing}
            aria-label={`${digit}`}
          >
            {digit}
          </button>
        );
      })}
      <button
        type="button"
        className={`${ui.button} ${styles.side}`}
        style={{ top: places.enterTop }}
        onClick={enter}
        disabled={!playing || !canSubmit(game, cur)}
      >
        ENTER
      </button>
      <button
        type="button"
        className={`${ui.button} ${styles.side}`}
        style={{ top: places.backTop }}
        onClick={back}
        disabled={!playing}
      >
        ‹ BACK
      </button>
      <p className={`${ui.muted} ${styles.legend}`} style={{ top: places.legendTop }}>
        {others.length ? waitingFor(others) : 'Tap a digit, type, or use the arrows. Enter checks.'}
      </p>
      <p
        className={`${ui.muted} ${styles.legend} ${styles.small}`}
        style={{ top: places.smallTop }}
      >
        Solid = right spot · Dashed = wrong spot · Crossed = not in code
      </p>

      {game.phase === 'pairDone' && (
        <div className={styles.done} role="status">
          <div className={`${ui.box} ${styles.doneCard}`}>
            {game.boards.map((b) => (
              <span key={b.hikerId} className={styles.doneRow}>
                <HikerToken hiker={byId(b.hikerId)} size={10} state={b.solved ? 'safe' : 'out'} />
                {byId(b.hikerId).name}: {b.solved ? 'FOUND' : `NOT FOUND (${b.code.join('')})`}
              </span>
            ))}
            <button
              type="button"
              className={`${ui.button} ${styles.next}`}
              onClick={goOn}
              autoFocus
            >
              {game.pairIndex + 1 < game.pairs.length ? 'NEXT PAIR' : 'SEE RESULTS'}
            </button>
          </div>
        </div>
      )}
    </PixelScreen>
  );
}

/**
 * One hiker's board: their name, past guesses with marks, and empty rows for
 * the guesses left. The signs and rows are sized from the board's space; if
 * rows would get too small, the board scrolls (wheel, drag, or ▲ ▼), always
 * following the newest guess.
 */
function BoardView({
  board,
  hiker,
  place,
  signs,
  rows,
  reveal,
}: {
  board: Board;
  hiker: { id: string; name: string; color: string; art: string };
  place: { left: number; width: number };
  signs: number;
  rows: number;
  reveal: boolean;
}) {
  const fit = boardLayout(signs, rows, place.width);
  const used = board.rows.length;
  const follow = followRow(used, rows, fit.visibleRows);
  // A scroll the player made holds until the next guess.
  const [scrolled, setScrolled] = useState<{ at: number; first: number } | null>(null);
  const first = fit.scroll && scrolled?.at === used ? scrolled.first : follow;
  const maxFirst = rows - fit.visibleRows;
  const scrollTo = (n: number) =>
    setScrolled({ at: used, first: Math.max(0, Math.min(maxFirst, n)) });
  const drag = useRef<{ y: number; first: number } | null>(null);
  return (
    <div
      className={styles.board}
      style={{ left: place.left, width: place.width }}
      data-solved={board.solved || undefined}
    >
      <span className={styles.boardHead}>
        <HikerToken hiker={hiker} size={10} state={board.solved ? 'safe' : 'waiting'} />
        <span className={ui.text} style={{ fontSize: 4.5 }}>
          {possessive(hiker.name)}
        </span>
      </span>
      <div
        className={styles.rows}
        style={{ top: BOARD.header, height: fit.visibleRows * fit.rowH }}
        onWheel={fit.scroll ? (e) => scrollTo(first + Math.sign(e.deltaY)) : undefined}
        onPointerDown={
          fit.scroll
            ? (e) => (drag.current = { y: fromScreen(e.clientX, e.clientY).y, first })
            : undefined
        }
        onPointerMove={
          fit.scroll
            ? (e) => {
                if (!drag.current) return;
                const r = fromScreenBox((e.currentTarget as HTMLElement).getBoundingClientRect());
                const perRow = r.height / fit.visibleRows;
                const y = fromScreen(e.clientX, e.clientY).y;
                scrollTo(drag.current.first - Math.round((y - drag.current.y) / perRow));
              }
            : undefined
        }
        onPointerUp={() => (drag.current = null)}
        onPointerLeave={() => (drag.current = null)}
      >
        {Array.from({ length: rows }, (_, r) => {
          const row = board.rows[r];
          if (r < first || r >= first + fit.visibleRows) return null;
          return Array.from({ length: signs }, (_, c) => {
            const mark: Mark | undefined = row?.marks[c];
            return (
              <span
                key={`${r},${c}`}
                className={styles.cell}
                data-mark={mark ?? (row ? undefined : 'empty')}
                style={{
                  left: fit.x0 + c * fit.pitchX,
                  top: (r - first) * fit.rowH,
                  width: fit.cellW,
                  height: fit.cellH,
                  fontSize: Math.min(fit.cellW, fit.cellH) * 0.6,
                }}
              >
                {row ? row.guess[c] : ''}
              </span>
            );
          });
        })}
      </div>
      {fit.scroll && first > 0 && (
        <span className={`${ui.muted} ${styles.more}`}>▲ {first} MORE</span>
      )}
      {fit.scroll && (
        <span className={styles.scrollButtons}>
          <button
            type="button"
            aria-label="Scroll up"
            onClick={() => scrollTo(first - 1)}
            disabled={first <= 0}
          >
            ▲
          </button>
          <button
            type="button"
            aria-label="Scroll down"
            onClick={() => scrollTo(first + 1)}
            disabled={first >= maxFirst}
          >
            ▼
          </button>
        </span>
      )}
      {board.solved && <span className={`${ui.box} ${styles.found}`}>FOUND</span>}
      {reveal && !board.solved && (
        <span className={`${ui.box} ${styles.found}`} data-missed="">
          {board.code.join('')}
        </span>
      )}
    </div>
  );
}
