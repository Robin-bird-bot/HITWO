/**
 * What hover shows, a long-press shows (60-phone-controls.md, section 9,
 * rule 3). Many of the game's small tips are a `title` that a mouse shows on
 * hover and a phone never does. In Phone mode, a long-press on anything with
 * a `title` shows its words in the stage's top layer, until the next press;
 * the tap that ends the long-press isn't a click.
 *
 * Cards with a preview, the map's own tips and anything marked
 * `data-own-press` have their own long-press, so they're left alone, and so
 * are the minigames on the phone layer. One listener for the whole stage.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BALANCE } from '../../config/balance';
import { useIsPhone } from '../app/device';
import { placePopup } from '../layout/placePopup';
import { STAGE_HEIGHT, STAGE_WIDTH } from '../stage/fitStage';
import { useStage, useTopLayer } from '../stage/StageContext';
import { stillHolding } from './touch';
import styles from './TitleTips.module.css';
import { fromScreen, fromScreenBox } from '../app/fromScreen';

/** Where a long-press already does something of its own. */
const OWN_PRESS = '[data-previewable], [data-tip], [data-own-press], [data-phone-layer]';

/** The element whose `title` a press on `target` would show, if any. */
function titled(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Element) || target.closest(OWN_PRESS)) return null;
  const el = target.closest<HTMLElement>('[title]');
  return el?.title.trim() ? el : null;
}

export function TitleTips() {
  const phone = useIsPhone();
  const layer = useTopLayer();
  const fit = useStage();
  const [shown, setShown] = useState<{ el: HTMLElement; text: string } | null>(null);
  const [at, setAt] = useState<{ left: number; top: number } | null>(null);
  const tipRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!phone) return;
    let timer = 0;
    let down: { x: number; y: number } | null = null;
    let long = false;
    const onDown = (e: PointerEvent) => {
      window.clearTimeout(timer);
      setShown(null);
      long = false;
      down = null;
      if (!e.isPrimary) return;
      const el = titled(e.target);
      if (!el) return;
      down = fromScreen(e.clientX, e.clientY);
      timer = window.setTimeout(() => {
        long = true;
        setShown({ el, text: el.title });
      }, BALANCE.ui.longPressMs);
    };
    const onMove = (e: PointerEvent) => {
      if (!down || stillHolding(down, fromScreen(e.clientX, e.clientY))) return;
      // Moving on: a drag or a scroll, not a long-press (and a tip already up goes).
      window.clearTimeout(timer);
      down = null;
      if (long) setShown(null);
    };
    const onUp = () => {
      window.clearTimeout(timer);
      down = null;
    };
    // The tap that ends a long-press isn't a click.
    const onClick = (e: MouseEvent) => {
      if (!long) return;
      long = false;
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('pointermove', onMove, true);
    window.addEventListener('pointerup', onUp, true);
    window.addEventListener('pointercancel', onUp, true);
    window.addEventListener('click', onClick, true);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('pointermove', onMove, true);
      window.removeEventListener('pointerup', onUp, true);
      window.removeEventListener('pointercancel', onUp, true);
      window.removeEventListener('click', onClick, true);
      setShown(null);
    };
  }, [phone]);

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
      className={styles.tip}
      style={{ left: at?.left ?? 0, top: at?.top ?? 0, visibility: at ? 'visible' : 'hidden' }}
    >
      {shown.text}
    </div>,
    layer,
  );
}
