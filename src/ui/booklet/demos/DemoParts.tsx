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
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { DemoWindowLayer } from './kit';
import styles from './Demos.module.css';

/**
 * A board drawn at `width` × `height` and scaled to fit the space it's given,
 * centered (section 6: "It scales its board to fit"). Never larger than
 * `maxScale`.
 */
export function Board({
  width,
  height,
  maxScale = 1,
  children,
  className,
}: {
  width: number;
  height: number;
  maxScale?: number;
  children: ReactNode;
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
  return (
    <div ref={ref} className={`${styles.board} ${className ?? ''}`}>
      {room && (
        <div
          className={styles.boardInner}
          style={{
            width,
            height,
            left: (room.w - width * scale) / 2,
            top: (room.h - height * scale) / 2,
            transform: `scale(${scale})`,
          }}
        >
          {children}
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
export function DemoColumn({ children, phone }: { children: ReactNode; phone?: boolean }) {
  return (
    <div className={styles.column} data-phone={phone || undefined}>
      {children}
    </div>
  );
}

/**
 * A real window over the booklet (section 6: "opens it over the booklet").
 * While one is open the booklet leaves its keys alone (`data-booklet-window`),
 * so Esc closes the window, not the booklet.
 */
export function DemoWindow({
  children,
  clear = false,
  onBackdrop,
}: {
  children: ReactNode;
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
      onClick={onBackdrop ? (e) => e.target === e.currentTarget && onBackdrop() : undefined}
    >
      {children}
    </div>,
    layer,
  );
}
