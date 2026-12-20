/**
 * Chosen's order screen (72-pass-and-play.md, section 5; mock-up
 * docs/mockups/dec19b/coop-order.png): each morning before anyone acts, a
 * card per hiker in today's order (starting from yesterday's). Drag a card,
 * or use ◂ ▸. START DAY sets the day's order. Out hikers are left off.
 */
import { useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { playerColor } from '../../content/playerColors';
import { ownerOf } from '../../engine/coop';
import type { GameState, HikerId } from '../../engine';
import { HikerPortrait } from '../hikers/HikerPortrait';
import { Tri } from '../icons/Tri';
import { sfx } from '../../audio/engine';
import { moveIn, startOrder } from './orderMoves';
import { boxOf, fromScreen, type Box } from '../app/fromScreen';
import styles from './coopTrail.module.css';

export function OrderScreen({
  state,
  phone = false,
  onStart,
}: {
  state: GameState;
  phone?: boolean;
  onStart(order: HikerId[]): void;
}) {
  const c = state.coop;
  const [order, setOrder] = useState<HikerId[]>(() => startOrder(state));
  const rowRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState<HikerId | null>(null);
  const rects = useRef<Box[]>([]);
  if (!c) return null;

  const onDown = (id: HikerId) => (e: PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    rects.current = [...(rowRef.current?.children ?? [])].flatMap((el) => boxOf(el) ?? []);
    setDragging(id);
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    // In the app's frame, so a phone turned sideways (63, section 16) drags the right way.
    const { x } = fromScreen(e.clientX, e.clientY);
    const to = rects.current.findIndex((r) => x >= r.left && x <= r.right);
    if (to < 0) return;
    setOrder((o) => {
      const at = o.indexOf(dragging);
      if (at === to) return o;
      const next = [...o];
      next.splice(at, 1);
      next.splice(to, 0, dragging);
      return next;
    });
  };
  const onUp = () => setDragging(null);

  return (
    <div className={styles.veil} data-order-screen="" data-phone={phone || undefined}>
      <div className={styles.order} data-phone={phone || undefined}>
        <h2 className={styles.orderTitle}>DAY {state.day} · WHO GOES WHEN?</h2>
        <p className={styles.orderLine}>The order holds all day: morning, afternoon and night.</p>
        <div ref={rowRef} className={styles.orderRow}>
          {order.map((id, i) => {
            const h = state.hikers.find((x) => x.id === id);
            if (!h) return null;
            const player = c.players[ownerOf(state, id)];
            const color = playerColor(player.colorId);
            return (
              <div
                key={id}
                className={styles.orderCard}
                data-order-card={id}
                data-dragging={dragging === id || undefined}
                style={
                  {
                    '--c': color.shade,
                    '--ink': color.light ? '#2b2520' : '#ffffff',
                  } as CSSProperties
                }
                onPointerDown={onDown(id)}
                onPointerMove={onMove}
                onPointerUp={onUp}
                onPointerCancel={onUp}
              >
                <span className={styles.orderNo}>{i + 1}</span>
                <span className={styles.orderBand}>{player.name.toUpperCase()}</span>
                <span className={styles.orderFace}>
                  <HikerPortrait hikerId={id} art="list" hats />
                </span>
                <span className={styles.orderName}>{h.name.toUpperCase()}</span>
                <span className={styles.orderArrows}>
                  <button
                    type="button"
                    aria-label={`Move ${h.name} earlier`}
                    disabled={i === 0}
                    onClick={() => setOrder((o) => moveIn(o, id, -1))}
                  >
                    <Tri dir="left" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${h.name} later`}
                    disabled={i === order.length - 1}
                    onClick={() => setOrder((o) => moveIn(o, id, 1))}
                  >
                    <Tri dir="right" />
                  </button>
                </span>
              </div>
            );
          })}
        </div>
        <div className={styles.orderFoot}>
          <p className={styles.orderHelp}>
            Drag a hiker, or use the arrows. Either player can change it.
          </p>
          <button
            type="button"
            className={styles.startDay}
            data-sound="none"
            onClick={() => {
              sfx('ui.confirm');
              onStart(order);
            }}
          >
            START DAY <Tri dir="right" />
          </button>
        </div>
      </div>
    </div>
  );
}
