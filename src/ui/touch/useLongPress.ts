/**
 * A long-press in Phone mode (60-phone-controls.md, section 9, rule 2):
 * held [0.45 s] without drifting, it opens the info, and the tap that ends
 * it isn't a click. `useTapAway` closes the info at a tap anywhere else.
 *
 * On a computer neither does anything: hover and the keyboard stay as they are.
 */
import { useEffect, useRef, type MouseEvent, type PointerEvent } from 'react';
import { BALANCE } from '../../config/balance';
import { isPhone } from '../app/device';
import { stillHolding, type Pt } from './touch';
import { fromScreen } from '../app/fromScreen';

export interface LongPressHandlers {
  onPointerDown(e: PointerEvent<HTMLElement>): void;
  onPointerMove(e: PointerEvent<HTMLElement>): void;
  onPointerUp(): void;
  onPointerCancel(): void;
  onClickCapture(e: MouseEvent<HTMLElement>): void;
  onContextMenu(e: MouseEvent<HTMLElement>): void;
}

/**
 * Handlers that call `onLong(el)` after a long-press in Phone mode. Spread
 * them (or merge them with `mergeHandlers`) on the element.
 */
export function useLongPress(
  onLong: (el: HTMLElement) => void,
  { on = true }: { on?: boolean } = {},
): LongPressHandlers {
  const timer = useRef<number | undefined>(undefined);
  const press = useRef<(Pt & { long: boolean }) | null>(null);
  const live = useRef(onLong);
  useEffect(() => {
    live.current = onLong;
  });
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const clear = () => window.clearTimeout(timer.current);
  return {
    onPointerDown: (e) => {
      clear();
      press.current = null;
      if (!on || !isPhone() || e.button > 0) return;
      const el = e.currentTarget;
      press.current = { ...fromScreen(e.clientX, e.clientY), long: false };
      timer.current = window.setTimeout(() => {
        if (press.current) press.current.long = true;
        live.current(el);
      }, BALANCE.ui.longPressMs);
    },
    onPointerMove: (e) => {
      const p = press.current;
      if (p && !p.long && !stillHolding(p, fromScreen(e.clientX, e.clientY))) {
        clear();
        press.current = null;
      }
    },
    onPointerUp: clear,
    onPointerCancel: clear,
    // The tap that ends a long-press isn't a click.
    onClickCapture: (e) => {
      if (press.current?.long) {
        e.preventDefault();
        e.stopPropagation();
      }
      press.current = null;
    },
    onContextMenu: (e) => {
      if (press.current) e.preventDefault();
    },
  };
}

/**
 * While `open` in Phone mode, a press anywhere outside `inside()` closes it.
 * Waits a tick, so the press that opened it doesn't close it.
 */
export function useTapAway(open: boolean, onClose: () => void, inside: () => Element | null) {
  const live = useRef({ onClose, inside });
  useEffect(() => {
    live.current = { onClose, inside };
  });
  useEffect(() => {
    if (!open || !isPhone()) return;
    const onDown = (e: globalThis.PointerEvent) => {
      const el = live.current.inside();
      if (el && e.target instanceof Node && el.contains(e.target)) return;
      live.current.onClose();
    };
    const id = window.setTimeout(() => window.addEventListener('pointerdown', onDown, true));
    return () => {
      window.clearTimeout(id);
      window.removeEventListener('pointerdown', onDown, true);
    };
  }, [open]);
}
