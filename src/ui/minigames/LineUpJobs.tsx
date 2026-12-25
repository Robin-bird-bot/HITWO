/**
 * Line up in a co-op game with jobs (89-co-op-games.md, section 2;
 * docs/mockups/dec24/89-supply.png): a row for each player, top to bottom,
 * with what that place in line does. Moving a hiker higher or lower swaps
 * the two players' jobs:
 * - drag a row to another place;
 * - or tap a row, then another;
 * - or ↑ ↓ on the picked row.
 * Then Go (or Enter). Online each player moves only their own row, everyone
 * sees it, and it starts once they've all pressed Go.
 *
 * A player's second hiker rides along: small, beside the one who plays.
 */
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { BALANCE } from '../../config/balance';
import type { CoopPlace } from '../../minigames/coopGames/frame';
import { fromScreen } from '../app/fromScreen';
import { HikerToken } from './HikerToken';
import { PixelScreen } from './PixelScreen';
import { toScene } from './sceneCoords';
import ui from './gpsUi.module.css';
import lineUp from './LineUp.module.css';
import styles from './LineUpJobs.module.css';

const ROW = { left: 24, top: 52, w: 272, h: 32, gap: 5 };
const PITCH = ROW.h + ROW.gap;
const DRAG_PX = BALANCE.minigames.lineUp.dragStartPx;

/** Line up's line, over the jobs (87-89-game-text.md, 89). */
export const JOBS_LINE = 'Move a hiker higher or lower to swap jobs.';

interface Held {
  seat: number;
  pointerId: number;
  sx: number;
  sy: number;
  y: number;
  moving: boolean;
}

export function LineUpJobs({
  places,
  jobs,
  mine,
  waiting = null,
  onSwap,
  onGo,
}: {
  /** Everyone, by place in line. */
  places: readonly CoopPlace[];
  /** What each place does. */
  jobs: readonly string[];
  /** Online: this player's seat, whose row they can move. On one device every row moves. */
  mine?: number;
  /** This player has pressed Go: what the button says while it waits for the others. */
  waiting?: string | null;
  /** The player in this seat takes this place, and whoever's there takes theirs. */
  onSwap(seat: number, to: number): void;
  onGo(): void;
}) {
  const sceneRef = useRef<HTMLDivElement>(null);
  const [held, setHeld] = useState<Held | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const n = places.length;
  const at = (seat: number) => places.findIndex((p) => p.seat === seat);
  const canMove = (seat: number) => mine === undefined || mine === seat;
  const slotOf = (y: number) =>
    Math.max(0, Math.min(n - 1, Math.round((y - ROW.top - ROW.h / 2) / PITCH)));

  // While a row is pressed: it follows the pointer once it moves far enough, and lands in its place.
  useEffect(() => {
    if (!held) return;
    const move = (e: PointerEvent) => {
      if (e.pointerId !== held.pointerId) return;
      const to = fromScreen(e.clientX, e.clientY);
      const far = Math.hypot(to.x - held.sx, to.y - held.sy) > DRAG_PX;
      if ((!held.moving && !far) || !canMove(held.seat)) return;
      setHeld({ ...held, moving: true, y: toScene(sceneRef.current, e.clientX, e.clientY).y });
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== held.pointerId) return;
      setHeld(null);
      if (held.moving) {
        setPicked(null);
        if (slotOf(held.y) !== at(held.seat)) onSwap(held.seat, slotOf(held.y));
        return;
      }
      // A tap: pick this row, or swap it with the one picked. Another player's is only ever the second.
      if (picked !== null && picked !== held.seat) {
        onSwap(picked, at(held.seat));
        setPicked(null);
      } else setPicked(picked === held.seat || !canMove(held.seat) ? null : held.seat);
    };
    const drop = (e: PointerEvent) => e.pointerId === held.pointerId && setHeld(null);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', drop);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', drop);
    };
  });

  // The keyboard: ↑ ↓ move the picked row (online, their own), Enter is Go.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (!waiting) onGo();
        return;
      }
      const by = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
      const seat = picked ?? mine;
      if (!by || seat === undefined) return;
      e.preventDefault();
      const to = at(seat) + by;
      if (to < 0 || to >= n) return;
      onSwap(seat, to);
      setPicked(seat);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const press = (seat: number, e: ReactPointerEvent) => {
    if (e.button > 0) return;
    const p = fromScreen(e.clientX, e.clientY);
    setHeld({ seat, pointerId: e.pointerId, sx: p.x, sy: p.y, y: 0, moving: false });
  };

  const dragged = held?.moving ? held : null;
  // While dragging, whoever's place it's over shows in the dragged row's.
  const over = dragged ? slotOf(dragged.y) : -1;
  const slotNow = (i: number, seat: number) =>
    !dragged || seat === dragged.seat ? i : i === over ? at(dragged.seat) : i;

  return (
    <PixelScreen ref={sceneRef}>
      <div className={`${ui.box} ${lineUp.title}`}>LINE UP</div>
      <p className={`${ui.text} ${styles.ask}`}>{JOBS_LINE}</p>
      {/* The jobs stay with their places; the hikers move over them. */}
      {places.map((_, i) => (
        <div
          key={i}
          className={styles.job}
          style={{ left: ROW.left, top: ROW.top + i * PITCH, width: ROW.w, height: ROW.h }}
        >
          <span className={`${ui.text} ${styles.number}`}>{i + 1}</span>
          <span className={`${ui.text} ${styles.does}`} data-job={i}>
            {jobs[i]}
          </span>
        </div>
      ))}
      {places.map((p, i) => {
        const isDragged = dragged?.seat === p.seat;
        const top = isDragged
          ? dragged.y - ROW.h / 2 + 2
          : ROW.top + slotNow(i, p.seat) * PITCH + 2;
        return (
          <div
            key={p.seat}
            className={styles.hiker}
            data-hiker-row={p.hiker.id}
            data-picked={(!dragged && picked === p.seat) || undefined}
            data-dragging={isDragged || undefined}
            data-theirs={!canMove(p.seat) || undefined}
            role="button"
            tabIndex={0}
            aria-label={`${i + 1}: ${p.hiker.name}, ${jobs[i]}`}
            style={{ left: ROW.left + 20, top, height: ROW.h - 4 }}
            onPointerDown={(e) => press(p.seat, e)}
          >
            <HikerToken hiker={p.hiker} size={22} />
            <span className={`${ui.text} ${styles.name}`}>{p.hiker.name}</span>
            <span className={styles.riders}>
              {p.riders.map((r) => (
                <HikerToken key={r.id} hiker={r} size={13} />
              ))}
            </span>
          </div>
        );
      })}
      <button
        type="button"
        className={`${ui.button} ${lineUp.go}`}
        data-waiting={!!waiting || undefined}
        aria-disabled={!!waiting || undefined}
        onClick={() => !waiting && onGo()}
      >
        {waiting ?? 'GO'}
      </button>
    </PixelScreen>
  );
}
