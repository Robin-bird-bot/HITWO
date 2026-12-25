/**
 * A parchment window over the screen (46-menu-and-trail-passes.md, section
 * 5): a dim layer, then the box with its kicker, title and ✕. Escape and ✕
 * close it, with `ui.windowOpen` and `ui.windowClose`. Stage pixels: `box`
 * places it.
 */
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { useOpenSound } from '../../audio/uiSounds';
import { useFocusOnOpen } from '../app/useFocusOnOpen';
import styles from './parchment.module.css';

interface ParchWindowProps {
  kicker: ReactNode;
  /** The kicker's color. */
  kickerColor?: string;
  title: string;
  /** Beside the title, on its line (the Daily Challenge's level chip). */
  titleAfter?: ReactNode;
  /** Where the box sits on the stage: left, top, width (and height when fixed). */
  box: CSSProperties;
  onClose(): void;
  /** Escape doesn't close it (a question is open over it). */
  holdEscape?: boolean;
  /** Escape does this instead of closing (the Gallery's: back to its chooser). */
  onEscape?(): void;
  /** A click on the dim layer closes it (not for a full-screen window, where it'd be a misclick). */
  dimCloses?: boolean;
  /**
   * No dim or blur: the screen behind shows as it is. For a window that is a
   * screen of its own (the Gallery's Who's Playing? over the swirl, 53-dec-7, section 6).
   */
  clear?: boolean;
  /** Over the trail's map: on a phone, the dim runs on to the screen's edges. */
  overMap?: boolean;
  className?: string;
  children: ReactNode;
}

export function ParchWindow({
  kicker,
  kickerColor,
  title,
  titleAfter,
  box,
  onClose,
  holdEscape = false,
  onEscape,
  dimCloses = true,
  clear = false,
  overMap = false,
  className,
  children,
}: ParchWindowProps) {
  const ref = useFocusOnOpen<HTMLDivElement>();
  const live = useRef({ onClose, holdEscape, onEscape });
  useEffect(() => {
    live.current = { onClose, holdEscape, onEscape };
  });
  useOpenSound();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || live.current.holdEscape) return;
      e.preventDefault();
      e.stopPropagation();
      (live.current.onEscape ?? live.current.onClose)();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);
  return (
    <div
      className={styles.dim}
      data-clear={clear || undefined}
      data-dim-on={overMap ? '' : undefined}
      onPointerDown={(e) => dimCloses && e.target === e.currentTarget && onClose()}
    >
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`${styles.parch} ${styles.window} ${className ?? ''}`}
        style={box}
      >
        <button
          type="button"
          className={styles.close}
          aria-label="Close"
          data-sound="none"
          onClick={onClose}
        >
          ✕
        </button>
        <span
          className={`${styles.pix} ${styles.kicker}`}
          style={kickerColor ? ({ '--k': kickerColor } as CSSProperties) : undefined}
        >
          {kicker}
        </span>
        <h2 className={styles.title}>
          {title}
          {titleAfter}
        </h2>
        {children}
      </div>
    </div>
  );
}

/** A question in the parchment style, for anything that can't be undone. */
export function ParchConfirm({
  title,
  message,
  confirmLabel,
  cancelLabel,
  more,
  confirmColor,
  onConfirm,
  onCancel,
}: {
  title: string;
  /** More words under the title, if any. */
  message?: string;
  confirmLabel: string;
  cancelLabel: string;
  /** Another answer between the two (Add as a new pass). */
  more?: { label: string; onPick(): void };
  /** The confirm button's color (DELETE is red). */
  confirmColor?: string;
  onConfirm(): void;
  onCancel(): void;
}) {
  const ref = useFocusOnOpen<HTMLDivElement>();
  const live = useRef(onCancel);
  useEffect(() => {
    live.current = onCancel;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      live.current();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);
  return (
    <div className={styles.dim} style={{ zIndex: 'var(--layer-overlays)' }}>
      <div
        ref={ref}
        tabIndex={-1}
        role="alertdialog"
        aria-modal="true"
        aria-label={title}
        className={`${styles.parch} ${styles.window} ${styles.confirm}`}
      >
        <h2 className={styles.title}>{title}</h2>
        {message && <p className={styles.body}>{message}</p>}
        <div className={styles.row}>
          <button
            type="button"
            className={`${styles.btn} ${styles.go}`}
            style={confirmColor ? ({ '--c': confirmColor } as CSSProperties) : undefined}
            data-sound="ui.confirm"
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
          {more && (
            <button type="button" className={styles.btn} onClick={more.onPick}>
              {more.label}
            </button>
          )}
          <button type="button" className={styles.btn} data-sound="ui.cancel" onClick={onCancel}>
            {cancelLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
