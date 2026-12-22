/**
 * What the booklet demos draw (78-the-booklet.md, section 6):
 *
 * - `Board`: a board drawn at its own size, scaled to fit the TRY IT box;
 * - `DemoButtons`, `DemoButton` and `DemoLine`: the row of buttons under
 *   it, and the line a tap writes;
 * - `DemoWindow`: a real window (Scavenge, Settings, a minigame) opened over
 *   the booklet, on the booklet's stage. The booklet leaves its keys alone
 *   while one is open.
 */
import {
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '../../icons/Icon';
import type { IconName } from '../../icons/paths';
import { DemoWindowLayer } from './kit';
import styles from './Demos.module.css';

/** A board's size in its own px. */
export interface BoardSize {
  w: number;
  h: number;
}

/**
 * A board drawn at `width` × `height` and scaled to fit the space it's given,
 * centered (section 6: "It scales its board to fit"). Never larger than
 * `maxScale`. With `fill`, the board grows one way to fill the space (a map
 * has no edges to show), and its children are told its size.
 */
export function Board({
  width,
  height,
  maxScale = 1,
  fill = false,
  children,
  className,
}: {
  width: number;
  height: number;
  maxScale?: number;
  fill?: boolean;
  children: ReactNode | ((size: BoardSize) => ReactNode);
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState<{ w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Layout size, not the screen's: inside the booklet's stage these are stage px.
    const measure = () => setRoom({ w: el.clientWidth, h: el.clientHeight });
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const scale = room ? Math.min(maxScale, room.w / width, room.h / height) : 0;
  const size =
    fill && room && scale
      ? { w: Math.round(room.w / scale), h: Math.round(room.h / scale) }
      : { w: width, h: height };
  return (
    <div ref={ref} className={`${styles.board} ${className ?? ''}`}>
      {room && (
        <div
          className={styles.boardInner}
          style={{
            width: size.w,
            height: size.h,
            left: fill ? 0 : (room.w - width * scale) / 2,
            top: fill ? 0 : (room.h - height * scale) / 2,
            transform: `scale(${scale})`,
          }}
        >
          {typeof children === 'function' ? children(size) : children}
        </div>
      )}
    </div>
  );
}

/** The demo's buttons, in a row under it (section 6: "its buttons in a row below it"). */
export function DemoButtons({ children }: { children: ReactNode }) {
  return <div className={styles.buttons}>{children}</div>;
}

export function DemoButton({
  children,
  onClick,
  main = false,
  on,
  disabled,
  label,
}: {
  children: ReactNode;
  onClick(): void;
  /** The filled one (the section's color). */
  main?: boolean;
  /** A switch that's on (NIGHT while it's night). */
  on?: boolean;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <button
      type="button"
      className={styles.button}
      data-main={main || undefined}
      data-on={on || undefined}
      aria-pressed={on === undefined ? undefined : on}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

/** The line a tap writes under the board (a tile's words, a class's line). */
export function DemoLine({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <p className={styles.line} style={style} aria-live="polite">
      {children}
    </p>
  );
}

/** The demos' column: the board on top, then the line, then the buttons. */
export function DemoColumn({
  children,
  phone,
  scroll = false,
  side = false,
  className,
  innerRef,
}: {
  children: ReactNode;
  phone?: boolean;
  /** Cards and words, not a board: on a phone it scrolls when it's taller than the box. */
  scroll?: boolean;
  /**
   * A phone's full screen (81, section 9): the board (or what has
   * `styles.sideMain`) on the left, at the full height, and the rest beside it.
   * `fit`: the left is as wide as what's in it.
   */
  side?: boolean | 'fit';
  className?: string | undefined;
  innerRef?: Ref<HTMLDivElement>;
}) {
  return (
    <div
      ref={innerRef}
      className={`${styles.column} ${className ?? ''}`}
      data-phone={phone || undefined}
      data-scroll={scroll || undefined}
      data-side={phone && side ? (side === 'fit' ? 'fit' : '') : undefined}
    >
      {children}
    </div>
  );
}

/**
 * A real piece of the game at its own size (`width` × `height`), drawn
 * smaller or larger in the page's flow. `still`: nothing in it can be
 * pressed, by the keyboard either (its buttons may change the app's own settings). `open`: it may grow past `height` (a frame that opens).
 */
export function Scaled({
  width,
  height,
  scale,
  still = false,
  open = false,
  className,
  children,
}: {
  width: number;
  height: number;
  scale: number;
  still?: boolean;
  open?: boolean;
  className?: string | undefined;
  children: ReactNode;
}) {
  const inner = useRef<HTMLDivElement>(null);
  const [tall, setTall] = useState(height);
  useLayoutEffect(() => {
    const el = inner.current;
    if (!open || !el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => setTall(Math.max(height, el.offsetHeight)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [open, height]);
  return (
    <div
      className={`${styles.scaled} ${className ?? ''}`}
      data-still={still || undefined}
      {...(still ? { inert: '' } : {})}
      style={{ width: width * scale, height: (open ? tall : height) * scale }}
    >
      <div ref={inner} style={{ width, transform: `scale(${scale})`, transformOrigin: '0 0' }}>
        {children}
      </div>
    </div>
  );
}

/** − and + for a bar, with its icon between them: one point a tap. */
export function Stepper({
  name,
  icon,
  color,
  onStep,
  canLess = true,
  canMore = true,
}: {
  /** What it changes ("Energy"), for the buttons' labels. */
  name: string;
  icon?: IconName;
  color?: string;
  onStep(delta: 1 | -1): void;
  canLess?: boolean;
  canMore?: boolean;
}) {
  return (
    <div className={styles.stepper} role="group" aria-label={name}>
      <button
        type="button"
        aria-label={`${name}: 1 less`}
        disabled={!canLess}
        onClick={() => onStep(-1)}
      >
        −
      </button>
      {icon && <Icon name={icon} size={18} strokeWidth={2.5} {...(color ? { color } : {})} />}
      <button
        type="button"
        aria-label={`${name}: 1 more`}
        disabled={!canMore}
        onClick={() => onStep(1)}
      >
        +
      </button>
    </div>
  );
}

/** A paper card with a line or two, its left edge in a color. */
export function DemoFact({
  head,
  color,
  children,
}: {
  head?: string;
  color?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={styles.fact}
      data-edge={color ? '' : undefined}
      style={color ? { borderLeftColor: color } : undefined}
      aria-live="polite"
    >
      {head && <span className={styles.factHead}>{head}</span>}
      {children}
    </div>
  );
}

/** Fact cards side by side. */
export function DemoFacts({ children }: { children: ReactNode }) {
  return <div className={styles.factRow}>{children}</div>;
}

/**
 * Something of the game's that plays over the whole booklet and takes no
 * clicks (the injury flash). The booklet keeps its keys.
 */
export function DemoOverlay({ children }: { children: ReactNode }) {
  const layer = useContext(DemoWindowLayer);
  return layer ? createPortal(<div className={styles.overlay}>{children}</div>, layer) : null;
}

/**
 * A real window over the booklet (section 6: "opens it over the booklet").
 * While one is open the booklet leaves its keys alone (`data-booklet-window`),
 * so Esc closes the window, not the booklet.
 */
export function DemoWindow({
  children,
  clear = false,
  dark = false,
  onBackdrop,
}: {
  children: ReactNode;
  /** The page behind nearly gone (a pack's opening, drawn over the dark). */
  dark?: boolean;
  /** No dim (a small pop-up that points at something on the page). */
  clear?: boolean;
  /** A tap on the backdrop itself, beside what's open. */
  onBackdrop?: () => void;
}) {
  const layer = useContext(DemoWindowLayer);
  if (!layer) return null;
  return createPortal(
    <div
      className={styles.window}
      data-booklet-window=""
      data-clear={clear || undefined}
      data-dark={dark || undefined}
      onClick={onBackdrop ? (e) => e.target === e.currentTarget && onBackdrop() : undefined}
    >
      {children}
    </div>,
    layer,
  );
}

/** ✕ on what a demo opened over the booklet, back to the page; Esc does the same. */
export function DemoClose({
  onClose,
  label = 'Back to the page',
}: {
  onClose(): void;
  label?: string;
}) {
  const close = useRef(onClose);
  const button = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.repeat) return;
      // Something else opened over this one (a full-screen demo's own window): it's first.
      if (button.current?.closest('[data-booklet-window]')?.nextElementSibling) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      close.current();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);
  return (
    <button
      ref={button}
      type="button"
      className={styles.closeRound}
      aria-label={label}
      onClick={onClose}
    >
      ✕
    </button>
  );
}
