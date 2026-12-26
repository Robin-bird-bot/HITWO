/**
 * Line up (docs/design/11-minigames-puzzles.md, "Line up";
 * docs/mockups/minigames/puzzles/1-line-up.png): before a game with 2 or more
 * hikers, the player sets the order. Numbered cards, front to back:
 * - drag a card to a new place;
 * - or tap one card, then another, to swap them;
 * - or pick a card and move it with ← →.
 * Then Go (or Enter). The front of the line goes first and takes the most risk.
 *
 * In a game hikers can sit out of (Hiker Dice, 49-tutorial-gallery-and-rewards.md,
 * section 5.4), each card has a SIT OUT toggle under it: a hiker who sits out
 * doesn't play and can't lose anything. The players are numbered in the
 * order they play. With everyone sitting out, Go shakes and says
 * "Someone has to play!".
 *
 * Online, in a game everyone's in (88-minigames-online.md, section 1), the
 * line is shared: each player moves only their own hikers, everyone sees it,
 * and it starts once they've all pressed Go. Abandoned Ranger Station asks who
 * goes in too (`LineUpRoles`).
 */
import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { BALANCE } from '../../config/balance';
import { canGo, moveTo, playersOf, swap, toggleSitOut } from '../../minigames/lineup';
import type { MinigameHiker } from '../../minigames/types';
import { HikerToken } from './HikerToken';
import { LineUpRoles, type SharedRoles } from './LineUpRoles';
import { PixelScreen } from './PixelScreen';
import { toScene } from './sceneCoords';
import ui from './gpsUi.module.css';
import styles from './LineUp.module.css';
import { fromScreen } from '../app/fromScreen';
import { useFed } from './fed';

const CARD = { w: 47, h: 72, gap: 13, top: 78 };
const DRAG_PX = BALANCE.minigames.lineUp.dragStartPx;

/** A line several players share (88, section 1): the host keeps it. */
export interface SharedLine {
  /** The order everyone sees, front first. */
  order: readonly string[];
  /** This player's hikers: the only cards they can move. */
  mine: ReadonlySet<string>;
  onPlace(id: string, to: number): void;
  /** This player has pressed Go: what the button says while it waits for the others. */
  waiting: string | null;
  /** Who goes in, and who's on the cameras (96, section 3.1). */
  roles?: SharedRoles;
}

export function LineUp({
  hikers,
  initial,
  shared,
  why = 'The front of the line takes the most risk.',
  sitOut = false,
  onGo,
}: {
  hikers: readonly MinigameHiker[];
  /** The line under the title (an opportunity has no risk: 47, section 5.2). */
  why?: string;
  /** The order to start from (the last one, after Play again). */
  initial?: readonly string[];
  /** Online, in a game everyone's in: one line for all of them. */
  shared?: SharedLine;
  /** Each hiker can SIT OUT (Hiker Dice). */
  sitOut?: boolean;
  /** Go: the line, and who sits out. */
  onGo(order: string[], sitting: string[]): void;
}) {
  const sceneRef = useRef<HTMLDivElement>(null);
  const [own, setOrder] = useFed<string[]>('lineUp.own', () =>
    initial && initial.length === hikers.length ? [...initial] : hikers.map((h) => h.id),
  );
  const order = shared?.order ?? own;
  const [held, setDrag] = useFed<{
    id: string;
    pointerId: number;
    sx: number;
    sy: number;
    x: number;
    moving: boolean;
  } | null>('lineUp.held', null);
  /** A card to a new place: in this line, or asked of the shared one. */
  const place = (from: number, to: number) => {
    if (shared) shared.onPlace(order[from]!, to);
    else setOrder(moveTo(order, from, to));
  };
  // By hiker, not place: a shared line can move under it.
  const drag = held && { ...held, from: order.indexOf(held.id) };
  const canMove = (i: number) => !shared || shared.mine.has(order[i]!);
  const [picked, setPicked] = useFed<number | null>('lineUp.picked', null);
  // Who sits out, and how many times Go was pressed with nobody playing (it shakes each time).
  const [sitting, setSitting] = useFed<string[]>('lineUp.sitting', []);
  const [nobody, setNobody] = useFed('lineUp.nobody', 0);
  const go = () => {
    if (sitOut && !canGo(order, sitting)) {
      setNobody((k) => k + 1);
      return;
    }
    if (!shared?.waiting) onGo([...order], sitOut ? sitting : []);
  };
  const n = order.length;
  const pitch = CARD.w + CARD.gap;
  const left0 = (320 - (n * CARD.w + (n - 1) * CARD.gap)) / 2;
  const slotOf = (x: number) =>
    Math.max(0, Math.min(n - 1, Math.round((x - left0 - CARD.w / 2) / pitch)));
  const byId = (id: string) => hikers.find((h) => h.id === id)!;

  // While a card is pressed: drag it once it moves far enough, drop it in its new place.
  useEffect(() => {
    if (!drag) return;
    const move = (e: PointerEvent) => {
      if (e.pointerId !== drag.pointerId) return;
      const at = fromScreen(e.clientX, e.clientY);
      const far = Math.hypot(at.x - drag.sx, at.y - drag.sy) > DRAG_PX;
      if ((!drag.moving && !far) || !canMove(drag.from)) return;
      setDrag({ ...held!, moving: true, x: toScene(sceneRef.current, e.clientX, e.clientY).x });
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== drag.pointerId) return;
      setDrag(null);
      if (drag.moving) {
        place(drag.from, slotOf(drag.x));
        setPicked(null);
        return;
      }
      // A tap: pick this card, or swap it with the one picked.
      if (picked === null) setPicked(canMove(drag.from) ? drag.from : null);
      else if (picked === drag.from) setPicked(null);
      else {
        if (shared) place(picked, drag.from);
        else setOrder(swap(order, picked, drag.from));
        setPicked(null);
      }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  });

  // The keyboard: ← → move the picked card, Enter is Go.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        go();
      } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && picked !== null) {
        e.preventDefault();
        const to = Math.max(0, Math.min(n - 1, picked + (e.key === 'ArrowLeft' ? -1 : 1)));
        place(picked, to);
        setPicked(to);
      } else if (/^[1-4]$/.test(e.key) && Number(e.key) <= n && canMove(Number(e.key) - 1)) {
        setPicked(Number(e.key) - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const press = (i: number, e: ReactPointerEvent) => {
    if (e.button > 0) return;
    const at = fromScreen(e.clientX, e.clientY);
    setDrag({
      id: order[i]!,
      pointerId: e.pointerId,
      sx: at.x,
      sy: at.y,
      x: left0 + i * pitch + CARD.w / 2,
      moving: false,
    });
  };

  // While dragging, the others make room where the card would land.
  const dragging = drag?.moving ? drag : null;
  const shown = dragging ? moveTo(order, dragging.from, slotOf(dragging.x)) : [...order];
  // The players' numbers: their place among those who play.
  const players = playersOf(shown, sitting);

  return (
    <PixelScreen ref={sceneRef}>
      <div className={`${ui.box} ${styles.title}`}>LINE UP</div>
      <p className={`${ui.text} ${styles.ask}`}>Who goes first? Drag to reorder.</p>
      <p className={`${ui.muted} ${styles.why}`}>{why}</p>

      {shown.map((id, slot) => {
        const isDragged = dragging && order[dragging.from] === id;
        const x = isDragged ? dragging.x - CARD.w / 2 : left0 + slot * pitch;
        const i = order.indexOf(id);
        const out = sitOut && sitting.includes(id);
        const number = sitOut ? players.indexOf(id) + 1 : slot + 1;
        return (
          <div key={id}>
            <div
              className={styles.card}
              data-picked={(!dragging && picked === i) || undefined}
              data-dragging={isDragged || undefined}
              data-out={out || undefined}
              data-theirs={!canMove(i) || undefined}
              role="button"
              tabIndex={0}
              aria-label={out ? `${byId(id).name} sits out` : `${number}: ${byId(id).name}`}
              style={{ left: x, top: CARD.top, width: CARD.w, height: CARD.h }}
              onPointerDown={(e) => press(i, e)}
            >
              <span className={`${ui.text} ${styles.number}`}>{out ? '–' : number}</span>
              <HikerToken hiker={byId(id)} size={26} />
              <span className={`${ui.text} ${styles.name}`}>{byId(id).name}</span>
            </div>
            {sitOut && (
              <button
                type="button"
                className={`${ui.button} ${styles.sitOut}`}
                data-dragging={isDragged || undefined}
                aria-pressed={out}
                aria-label={`${byId(id).name}: sit out`}
                style={{ left: x, top: CARD.top + CARD.h + 3, width: CARD.w }}
                onClick={() => setSitting((now) => toggleSitOut(now, id))}
              >
                SIT OUT
              </button>
            )}
          </div>
        );
      })}
      {Array.from({ length: n - 1 }, (_, k) => (
        <span
          key={k}
          className={`${ui.muted} ${styles.chevron}`}
          style={{
            left: left0 + (k + 1) * pitch - CARD.gap / 2 - 2,
            top: CARD.top + CARD.h / 2 - 3,
          }}
          aria-hidden="true"
        >
          ›
        </span>
      ))}

      <span className={styles.rule} data-low={sitOut || undefined} aria-hidden="true" />
      <p className={`${ui.muted} ${styles.frontBack}`} data-low={sitOut || undefined}>
        Front &lt;----------- Back
      </p>

      {shared?.roles && <LineUpRoles {...shared.roles} />}

      {nobody > 0 && !canGo(order, sitting) && (
        <p className={`${ui.text} ${styles.nobody}`} role="alert">
          Someone has to play!
        </p>
      )}
      <button
        key={`go${nobody}`}
        type="button"
        className={`${ui.button} ${styles.go}`}
        data-shake={nobody > 0 || undefined}
        data-waiting={!!shared?.waiting || undefined}
        aria-disabled={!!shared?.waiting || undefined}
        onClick={go}
      >
        {shared?.waiting ?? 'GO'}
      </button>
    </PixelScreen>
  );
}
