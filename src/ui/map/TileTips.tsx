/**
 * The map's popups (39-phase-12c.md, #3): any element on the map with a
 * `data-tip` (and maybe a `data-tip2`) gets a small popup saying what it is,
 * on hover with a mouse and on tap on touch. One line, plus a second when the
 * tile has something known (a revealed challenge's name and tier).
 *
 * One listener on the map finds the nearest tip; the popup renders in the
 * stage's top layer, so windows and panels never cut it off.
 *
 * In Phone mode every pointer is a finger, and a long-press shows the tip
 * too (60-phone-controls.md, sections 9–10): it stays until the next press,
 * and the tap that ends it doesn't walk or pick anything.
 */
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { BALANCE } from '../../config/balance';
import { isPhone } from '../app/device';
import { placePopup } from '../layout/placePopup';
import { isTouch, stillHolding } from '../touch/touch';
import { STAGE_HEIGHT, STAGE_WIDTH } from '../stage/fitStage';
import { useStage, useTopLayer } from '../stage/StageContext';
import styles from './MapView.module.css';
import { fromScreen, fromScreenBox } from '../app/fromScreen';

interface Shown {
  el: HTMLElement;
  line: string;
  line2: string | undefined;
  line3?: string | undefined;
}

/** How long a hover waits: an icon's popup comes quickly, a whole tile's a little later. */
const ICON_DELAY = 120;
const TILE_DELAY = 550;
/** A tap's popup goes away by itself. */
const TAP_MS = 2600;

export function TileTips({ root }: { root: RefObject<HTMLElement | null> }) {
  const layer = useTopLayer();
  const fit = useStage();
  const [shown, setShown] = useState<Shown | null>(null);
  const [at, setAt] = useState<{ left: number; top: number } | null>(null);
  const tipRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let timer = 0;
    const tipOf = (target: EventTarget | null): HTMLElement | null =>
      target instanceof Element ? (target.closest('[data-tip]') as HTMLElement | null) : null;
    const show = (t: HTMLElement) =>
      setShown({
        el: t,
        line: t.dataset.tip ?? '',
        line2: t.dataset.tip2 || undefined,
        line3: t.dataset.tip3 || undefined,
      });
    const touchOf = (e: PointerEvent) => isTouch(e.pointerType, isPhone());
    const over = (e: PointerEvent) => {
      if (touchOf(e)) return;
      const t = tipOf(e.target);
      window.clearTimeout(timer);
      if (!t) {
        setShown(null);
        return;
      }
      setShown((s) => (s && s.el !== t ? null : s));
      const delay = t.dataset.tipKind === 'tile' ? TILE_DELAY : ICON_DELAY;
      timer = window.setTimeout(() => show(t), delay);
    };
    const leave = () => {
      window.clearTimeout(timer);
      setShown(null);
    };
    // A finger "leaves" as it lifts: its tip stays (it fades, or the next press closes it).
    const pleave = (e: PointerEvent) => {
      if (!touchOf(e)) leave();
    };
    // On touch, a tap shows it (a drag to pan doesn't), and it fades by itself.
    let down: { x: number; y: number } | null = null;
    // Phone mode: a long-press shows it until the next press (`long`).
    let hold = 0;
    let long = false;
    const pdown = (e: PointerEvent) => {
      window.clearTimeout(hold);
      // A second finger is a pinch, not a tap.
      if (!e.isPrimary) {
        down = null;
        return;
      }
      down = fromScreen(e.clientX, e.clientY);
      long = false;
      if (!touchOf(e)) {
        window.clearTimeout(timer);
        setShown(null);
        return;
      }
      const t = isPhone() ? tipOf(e.target) : null;
      if (!t) return;
      hold = window.setTimeout(() => {
        long = true;
        window.clearTimeout(timer);
        show(t);
      }, BALANCE.ui.longPressMs);
    };
    const pmove = (e: PointerEvent) => {
      if (down && !long && !stillHolding(down, fromScreen(e.clientX, e.clientY))) {
        window.clearTimeout(hold);
      }
    };
    // The next press anywhere closes a long-press's tip.
    const anyDown = () => {
      if (long) setShown(null);
    };
    // The tap that ends a long-press doesn't walk there or pick it.
    const eatClick = (e: MouseEvent) => {
      if (!long) return;
      e.preventDefault();
      e.stopPropagation();
    };
    const pup = (e: PointerEvent) => {
      window.clearTimeout(hold);
      if (long) {
        down = null;
        return;
      }
      if (!touchOf(e) || !down) return;
      const at = fromScreen(e.clientX, e.clientY);
      const moved = Math.hypot(at.x - down.x, at.y - down.y) > 8;
      down = null;
      const t = tipOf(e.target);
      window.clearTimeout(timer);
      if (moved || !t) {
        setShown(null);
        return;
      }
      show(t);
      timer = window.setTimeout(() => setShown(null), TAP_MS);
    };
    el.addEventListener('pointerover', over);
    el.addEventListener('pointerleave', pleave);
    el.addEventListener('pointerdown', pdown);
    el.addEventListener('pointerup', pup);
    el.addEventListener('pointermove', pmove);
    el.addEventListener('click', eatClick, true);
    window.addEventListener('pointerdown', anyDown, true);
    el.addEventListener('wheel', leave, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(hold);
      el.removeEventListener('pointermove', pmove);
      el.removeEventListener('click', eatClick, true);
      window.removeEventListener('pointerdown', anyDown, true);
      el.removeEventListener('pointerover', over);
      el.removeEventListener('pointerleave', pleave);
      el.removeEventListener('pointerdown', pdown);
      el.removeEventListener('pointerup', pup);
      el.removeEventListener('wheel', leave);
    };
  }, [root]);

  useLayoutEffect(() => {
    if (!shown || !tipRef.current || !shown.el.isConnected) {
      setAt(null);
      return;
    }
    const r = fromScreenBox(shown.el.getBoundingClientRect());
    const a = {
      left: (r.left - fit.left) / fit.scale,
      right: (r.right - fit.left) / fit.scale,
      top: (r.top - fit.top) / fit.scale,
      bottom: (r.bottom - fit.top) / fit.scale,
    };
    const size = { w: tipRef.current.offsetWidth, h: tipRef.current.offsetHeight };
    setAt(placePopup(a, size, { w: STAGE_WIDTH, h: STAGE_HEIGHT }, 'above', 8));
  }, [shown, fit]);

  if (!shown || !layer) return null;
  return createPortal(
    <div
      ref={tipRef}
      role="tooltip"
      className={styles.tileTip}
      style={{ left: at?.left ?? 0, top: at?.top ?? 0, visibility: at ? 'visible' : 'hidden' }}
    >
      <span className={styles.tileTipLine}>{shown.line}</span>
      {shown.line2 && <span className={styles.tileTipLine2}>{shown.line2}</span>}
      {shown.line3 && <span className={styles.tileTipLine3}>{shown.line3}</span>}
    </div>,
    layer,
  );
}
