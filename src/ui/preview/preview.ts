/**
 * Card previews (Nov 14 update, section 8): anywhere a card or item shows,
 * the full card opens large, with its text.
 * - On a desktop: hover for a moment (or reach it with the keyboard).
 * - On a phone: long-press. The tap that follows doesn't count as a click.
 *   In Phone mode every pointer is a finger, the mouse too (60, section 9).
 * - By clicking, where a click does nothing else (`clickOpens`). Where a
 *   click already acts (flipping or picking a card, a pack item's menu,
 *   buying), only hover and long-press open it. TODO(wyatt): first guess.
 * One provider (PreviewLayer) draws it; `usePreview` gives any element the
 * handlers to spread on it. Without a provider (galleries, mockups) it does
 * nothing.
 */
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  type FocusEvent,
  type MouseEvent,
  type PointerEvent,
} from 'react';
import { BALANCE } from '../../config/balance';
import { isPhone } from '../app/device';
import { mergeHandlers } from '../app/mergeHandlers';
import { isFinger } from '../touch/touch';
import type { EffectiveNumbers, ItemId, ItemInstance, ScavengeCard } from '../../engine';
import type { BadgeInfo } from '../traits/badges';
import { fromScreen } from '../app/fromScreen';

export type PreviewContent =
  | {
      kind: 'item';
      itemId: ItemId;
      /** The instance, when there is one: its Quality and what's left. */
      item?: Partial<ItemInstance>;
      /** Quality not rolled yet: ranges across Qualities 1–5. */
      unrolled?: boolean;
      /** A line under the card ("Sells for 3 caps"). */
      note?: string;
      /**
       * The numbers its holder would really get (59, section 16): changed
       * ones show colored on the card, and why under it.
       */
      numbers?: EffectiveNumbers;
    }
  | { kind: 'scavenge'; card: ScavengeCard }
  /** A trait badge's window: what it does and its status now. */
  | { kind: 'trait'; badge: BadgeInfo }
  /** A turned hiker card, lifted to the middle of the screen, larger. */
  | { kind: 'hiker'; hikerId: string };

export interface PreviewApi {
  /** Pinned previews stay until a tap anywhere or Esc; the rest close when the pointer leaves. */
  show(content: PreviewContent, anchor: Element, pinned: boolean): void;
  hide(anchor: Element): void;
}

export const PreviewContext = createContext<PreviewApi | null>(null);

export interface PreviewHandlers {
  onPointerEnter?(e: PointerEvent<Element>): void;
  onPointerLeave?(e: PointerEvent<Element>): void;
  onPointerDown?(e: PointerEvent<Element>): void;
  onPointerMove?(e: PointerEvent<Element>): void;
  onPointerUp?(e: PointerEvent<Element>): void;
  onPointerCancel?(e: PointerEvent<Element>): void;
  onClickCapture?(e: MouseEvent<Element>): void;
  onClick?(e: MouseEvent<Element>): void;
  onContextMenu?(e: MouseEvent<Element>): void;
  onFocus?(e: FocusEvent<Element>): void;
  onBlur?(e: FocusEvent<Element>): void;
  /** Marks it for the CSS that keeps a phone's long-press from selecting or saving it. */
  'data-previewable'?: true;
}

/** How far (stage-agnostic CSS pixels) a finger can drift and still be a long-press. */
const PRESS_SLOP = BALANCE.phone.trail.holdSlopPx;

/** Handlers that open `content`'s preview; spread them on the card or name. */
export function usePreview(
  content: PreviewContent | null | undefined,
  { clickOpens = false }: { clickOpens?: boolean } = {},
): PreviewHandlers {
  const api = useContext(PreviewContext);
  const timer = useRef<number | undefined>(undefined);
  const press = useRef<{ x: number; y: number; long: boolean } | null>(null);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  if (!api || !content) return {};
  const clear = () => window.clearTimeout(timer.current);
  return {
    'data-previewable': true,
    onPointerEnter: (e) => {
      // Nothing pops up over the spots while something is being dragged.
      if (isFinger(e.pointerType, isPhone()) || document.body.dataset.dragging) return;
      clear();
      const el = e.currentTarget;
      timer.current = window.setTimeout(
        () => api.show(content, el, false),
        BALANCE.ui.previewHoverMs,
      );
    },
    onPointerLeave: (e) => {
      clear();
      if (!isFinger(e.pointerType, isPhone())) api.hide(e.currentTarget);
    },
    onPointerDown: (e) => {
      clear();
      if (!isFinger(e.pointerType, isPhone())) {
        api.hide(e.currentTarget);
        return;
      }
      const el = e.currentTarget;
      press.current = { ...fromScreen(e.clientX, e.clientY), long: false };
      timer.current = window.setTimeout(() => {
        if (press.current) press.current.long = true;
        api.show(content, el, true);
      }, BALANCE.ui.longPressMs);
    },
    onPointerMove: (e) => {
      const p = press.current;
      if (!p) return;
      const at = fromScreen(e.clientX, e.clientY);
      if (Math.hypot(at.x - p.x, at.y - p.y) > PRESS_SLOP) clear();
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
    onFocus: (e) => {
      if (e.currentTarget.matches(':focus-visible')) api.show(content, e.currentTarget, false);
    },
    onBlur: (e) => api.hide(e.currentTarget),
    ...(clickOpens ? { onClick: (e) => api.show(content, e.currentTarget, true) } : {}),
  };
}

/**
 * An element's own handlers and the preview's, run one after the other
 * (the element's first). For cards that already react to clicks or presses.
 */
export function withPreview<T extends object>(own: T, preview: PreviewHandlers): T {
  return mergeHandlers<T>(own, preview);
}
