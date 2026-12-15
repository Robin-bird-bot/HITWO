/**
 * A drawer on the hike's phone layout (70-phone-hike.md, sections 5–7 and
 * 11): the bag, a hiker's details, the trail log and the menu.
 *
 * - A paper panel on the phone stage, at `box`. With `bleed`, its paper
 *   reaches the screen's edge on its side (and the top), so no map peeks past
 *   it; its contents stay on the stage.
 * - A header (60 tall) with ✕ (`Close`, 48 px), and a body that scrolls, with
 *   the fade and MORE BELOW ↓ while there's more below.
 * - It slides in and out by transform ([200] ms); under reduced motion it
 *   just appears and goes.
 * - A swipe of [60] px toward its own side closes it, from the header or the
 *   body, but not starting on a card (those drag).
 * - Closed, it renders nothing.
 */
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { BALANCE } from '../../config/balance';
import { fromScreen } from '../app/fromScreen';
import { useReducedMotion } from '../app/useReducedMotion';
import { Icon } from '../icons/Icon';
import { useStage, useWindowBox } from '../stage/StageContext';
import { swipeCloses } from './drawers';
import { useMoreBelow } from './useMoreBelow';
import styles from './Drawer.module.css';

const D = BALANCE.phone.hike.drawer;

/** A press on these doesn't start a swipe: cards and resources drag, previews hold. */
const NO_SWIPE = '[data-draggable], [data-previewable]';

export interface DrawerBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

export function Drawer({
  open,
  side,
  box,
  bleed = false,
  label,
  header,
  ribbon,
  dark = false,
  startAtEnd = false,
  onClose,
  children,
}: {
  open: boolean;
  /** Where it comes from: the screen's right, or out from behind the strip on the left. */
  side: 'left' | 'right';
  /** Its place on the stage (stage px). */
  box: DrawerBox;
  /** Its paper reaches the screen's edge on its side, and the top. */
  bleed?: boolean;
  /** Its name for screen readers. */
  label: string;
  /** What the header shows before ✕. */
  header: ReactNode;
  /** A party color: the header is a ribbon in it, with white words (the details drawer). */
  ribbon?: string | undefined;
  /**
   * Today's dark panel instead of paper (the menu drawer): what it holds, the in-hike
   * settings, is drawn for a dark panel, so its words stay readable as they are.
   */
  dark?: boolean;
  /** Opens scrolled to the bottom (the trail log: today's order, the newest last). */
  startAtEnd?: boolean;
  onClose(): void;
  children: ReactNode;
}) {
  const reduced = useReducedMotion();
  // Mounted while open, and through its slide out.
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);
  if (!open && mounted && reduced) setMounted(false);
  const closing = !open && mounted;
  useEffect(() => {
    if (!closing) return;
    const t = window.setTimeout(() => setMounted(false), D.slideMs);
    return () => window.clearTimeout(t);
  }, [closing]);

  const fit = useStage();
  const win = useWindowBox();
  const press = useRef<{ x: number; y: number } | null>(null);
  if (!mounted) return null;

  // The bleed: to the window's edge on its side, and its top.
  const right = bleed && side === 'right' ? Math.max(0, win.right - (box.left + box.width)) : 0;
  const left = bleed && side === 'left' ? Math.max(0, box.left - win.left) : 0;
  const top = bleed ? Math.max(0, box.top - win.top) : 0;
  const style = {
    left: box.left - left,
    top: box.top - top,
    width: box.width + left + right,
    height: box.height + top,
    paddingLeft: left,
    paddingRight: right,
    paddingTop: top,
    '--slide': `${D.slideMs}ms`,
    '--from': side === 'right' ? '100%' : `calc(-100% - ${box.left}px)`,
  } as CSSProperties;

  const k = fit.scale > 0 ? fit.scale : 1;
  return (
    <section
      className={styles.drawer}
      data-side={side}
      data-bleed={bleed || undefined}
      data-tone={dark ? 'dark' : undefined}
      data-state={closing ? 'closing' : 'open'}
      role="dialog"
      aria-label={label}
      style={style}
      onPointerDown={(e) => {
        press.current = null;
        if (e.button > 0 || closing) return;
        if (e.target instanceof Element && e.target.closest(NO_SWIPE)) return;
        press.current = fromScreen(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        const from = press.current;
        press.current = null;
        if (!from) return;
        const to = fromScreen(e.clientX, e.clientY);
        if (swipeCloses(side, (to.x - from.x) / k, (to.y - from.y) / k)) onClose();
      }}
      onPointerCancel={() => {
        press.current = null;
      }}
    >
      <header
        className={styles.head}
        data-ribbon={ribbon ? '' : undefined}
        style={ribbon ? ({ '--c': ribbon } as CSSProperties) : undefined}
      >
        {header}
        <button type="button" className={styles.close} aria-label="Close" onClick={onClose}>
          <Icon name="x" size={24} strokeWidth={2.6} />
        </button>
      </header>
      <DrawerBody startAtEnd={startAtEnd}>{children}</DrawerBody>
    </section>
  );
}

/** The body: it scrolls, and fades at the bottom with MORE BELOW ↓ while there's more. */
function DrawerBody({ children, startAtEnd }: { children: ReactNode; startAtEnd: boolean }) {
  const { ref, more, onScroll } = useMoreBelow<HTMLDivElement>();
  useLayoutEffect(() => {
    const el = ref.current;
    if (startAtEnd && el) el.scrollTop = el.scrollHeight;
  }, [ref, startAtEnd]);
  return (
    <div className={styles.bodyWrap}>
      <div ref={ref} className={styles.body} onScroll={onScroll}>
        <div className={styles.content} data-phone-drawer="">
          {children}
        </div>
      </div>
      {more && (
        <div className={styles.more} aria-hidden="true">
          MORE BELOW ↓
        </div>
      )}
    </div>
  );
}
