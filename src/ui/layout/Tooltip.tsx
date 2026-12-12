/**
 * Tooltips that are never cut off (Phase 10.6, part B). The tip renders in
 * the stage's top layer, so no parent window clips it. It's measured, then
 * placed on the side it prefers, flipped if there's no room, and nudged
 * inside the game screen with a margin (placePopup).
 *
 * Outside a Stage (mockup pages) it renders in place, as before.
 *
 * In Phone mode (60-phone-controls.md, section 9) nothing needs hover: a
 * long-press opens it, and a tap too where a tap does nothing else (`tap`).
 * A tap anywhere else closes it.
 */
import {
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefCallback,
} from 'react';
import { createPortal } from 'react-dom';
import { useIsPhone } from '../app/device';
import { STAGE_HEIGHT, STAGE_WIDTH } from '../stage/fitStage';
import { useStage, useTopLayer } from '../stage/StageContext';
import { useLongPress, useTapAway, type LongPressHandlers } from '../touch/useLongPress';
import { placePopup, type Side } from './placePopup';
import { fromScreenBox } from '../app/fromScreen';

export interface TooltipAnchor extends Partial<LongPressHandlers> {
  ref: RefCallback<HTMLElement>;
  onPointerEnter(): void;
  onPointerLeave(): void;
  onFocus(): void;
  onBlur(): void;
  /** Phone mode, where a tap does nothing else: a tap opens it (or closes it). */
  onClick?(): void;
  /** Phone mode: its own long-press, so a `title` around it doesn't show too (TitleTips). */
  'data-own-press'?: '';
}

/**
 * A tooltip for one anchor: spread `anchor` on the element it describes and
 * put `tip` anywhere in the tree. `inline` is the old in-place look, used
 * when there's no top layer.
 */
export function useTooltip(
  content: ReactNode,
  {
    prefer = 'above',
    className,
    style,
    tap = false,
  }: {
    prefer?: Side;
    className?: string;
    style?: CSSProperties;
    /** Phone mode: a tap opens it too (only where a tap on the anchor does nothing else). */
    tap?: boolean;
  } = {},
): { anchor: TooltipAnchor; tip: ReactNode; inline: boolean } {
  const layer = useTopLayer();
  const phone = useIsPhone();
  const fit = useStage();
  const [el, setEl] = useState<HTMLElement | null>(null);
  const [open, setOpen] = useState(false);
  const tipRef = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<{ left: number; top: number } | null>(null);

  useLayoutEffect(() => {
    if (!open || !el || !tipRef.current) {
      setPlace(null);
      return;
    }
    const r = fromScreenBox(el.getBoundingClientRect());
    const a = {
      left: (r.left - fit.left) / fit.scale,
      right: (r.right - fit.left) / fit.scale,
      top: (r.top - fit.top) / fit.scale,
      bottom: (r.bottom - fit.top) / fit.scale,
    };
    const size = { w: tipRef.current.offsetWidth, h: tipRef.current.offsetHeight };
    const p = placePopup(a, size, { w: STAGE_WIDTH, h: STAGE_HEIGHT }, prefer, 10);
    setPlace({ left: p.left, top: p.top });
  }, [open, el, fit, prefer]);

  const longPress = useLongPress(() => setOpen(true), { on: phone });
  useTapAway(
    open && phone,
    () => setOpen(false),
    () => el,
  );
  const noop = () => {};
  const anchor: TooltipAnchor = phone
    ? {
        ref: setEl,
        onPointerEnter: noop,
        onPointerLeave: noop,
        onFocus: noop,
        onBlur: noop,
        ...longPress,
        ...(tap ? { onClick: () => setOpen((o) => !o) } : {}),
        'data-own-press': '',
      }
    : {
        ref: setEl,
        onPointerEnter: () => setOpen(true),
        onPointerLeave: () => setOpen(false),
        onFocus: () => setOpen(true),
        onBlur: () => setOpen(false),
      };
  if (!layer) return { anchor, tip: null, inline: true };
  const tip =
    open &&
    createPortal(
      <div
        ref={tipRef}
        role="tooltip"
        className={className}
        style={{
          ...style,
          position: 'absolute',
          left: place?.left ?? 0,
          top: place?.top ?? 0,
          visibility: place ? 'visible' : 'hidden',
          pointerEvents: 'none',
        }}
      >
        {content}
      </div>,
      layer,
    );
  return { anchor, tip, inline: false };
}
