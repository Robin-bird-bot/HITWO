import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { BALANCE } from '../../config/balance';
import { useFocusOnOpen } from '../app/useFocusOnOpen';
import { useDraggable } from '../windows/useDraggable';
import { usePhoneStage, useStageSize, useWindowBox } from '../stage/StageContext';
import styles from './ConfirmDialog.module.css';

interface ConfirmDialogProps {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  /** Start on the cancel button, so Enter keeps things as they are (abandoning a hiker). */
  focusCancel?: boolean;
  /** Something between the title and the message (the injury diamonds). */
  head?: ReactNode;
  /** A list under the message (who's about to lose Morale, and why). */
  lines?: readonly string[];
  /** Something under the buttons (a "Don't ask again" box). */
  extra?: ReactNode;
  /**
   * On the phone stage, `extra` goes in the buttons' row, at its left, where
   * the card has room (pass and play's Don't move: 74, section 1.2).
   */
  extraInRow?: boolean;
  /**
   * Pick one: a button each in place of the confirm button; picking one is
   * the yes (Rule Changer's 1 of 2 or 4).
   */
  options?: readonly { id: string; label: string }[];
  onOption?(id: string): void;
  onConfirm(): void;
  onCancel(): void;
  /** A click outside the box (the cancel by default). */
  onBackdrop?(): void;
}

/**
 * A small confirm box over the game, for anything that can't be undone. Esc
 * cancels; Enter presses whichever button has focus (confirm, unless
 * `focusCancel`).
 *
 * On the phone stage (70-phone-hike.md, section 9.1) it's a paper card [540]
 * wide, centred across at top 96, over a dim that covers the whole window:
 * the title 22 px, the message 17 px, `lines` 15 px, the buttons 56 tall
 * (cancel on the left, the confirm gold on the right), `options` as 56 px
 * rows and Don't ask again's box 36 px. The words and rules are the same.
 * Anywhere else (a computer, Phone layout OLD, or inside a ComputerBox) it's
 * as it always was.
 */
export function ConfirmDialog(props: ConfirmDialogProps) {
  const phone = usePhoneStage();
  return <ConfirmBox {...props} phone={phone} />;
}

const C = BALANCE.phone.hike.confirm;

/** The phone card's place in the dim (which covers the window: its left and top are the window's). */
function usePhonePlace(on: boolean): { dim: CSSProperties; card: CSSProperties } | null {
  const win = useWindowBox();
  const stage = useStageSize();
  if (!on) return null;
  const L = BALANCE.phone.layout;
  return {
    dim: {
      left: win.left,
      top: win.top,
      width: win.right - win.left,
      height: win.bottom - win.top,
    },
    card: {
      left: (stage.width - C.width) / 2 - win.left,
      top: C.top - win.top,
      width: C.width,
      maxHeight: stage.height - C.top - L.edgePx,
    },
  };
}

function ConfirmBox({
  title,
  message,
  confirmLabel,
  cancelLabel = 'Keep playing',
  focusCancel = false,
  head,
  lines,
  extra,
  extraInRow = false,
  options,
  onOption,
  onConfirm,
  onCancel,
  onBackdrop = onCancel,
  phone,
}: ConfirmDialogProps & { phone: boolean }) {
  const place = usePhonePlace(phone);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const { ref, windowProps, translate } = useDraggable<HTMLDivElement>('confirm');
  // Focus comes back when it closes (the buttons below take it first).
  const backdrop = useFocusOnOpen<HTMLDivElement>();
  useEffect(() => {
    (focusCancel ? cancelRef : confirmRef).current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel, focusCancel]);

  return (
    <div
      ref={backdrop}
      tabIndex={-1}
      className={styles.backdrop}
      onClick={onBackdrop}
      {...(place ? { 'data-phone': '', style: place.dim } : {})}
    >
      <div
        ref={ref}
        className={styles.dialog}
        // On the phone it stays put (no dragging).
        style={place ? place.card : { translate }}
        {...(place ? { 'data-phone': '' } : windowProps)}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-message"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="confirm-title" className={styles.title} data-drag-handle>
          {title}
        </h2>
        {head}
        <p id="confirm-message" className={styles.message}>
          {message}
        </p>
        {lines && lines.length > 0 && (
          <ul className={styles.lines}>
            {lines.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        )}
        {options && options.length > 0 && (
          <div className={styles.options}>
            {options.map((o) => (
              <button
                key={o.id}
                type="button"
                className={styles.confirm}
                data-sound="ui.confirm"
                onClick={() => onOption?.(o.id)}
              >
                {o.label}
              </button>
            ))}
          </div>
        )}
        <div className={styles.buttons}>
          {phone && extraInRow && extra}
          <button
            ref={cancelRef}
            type="button"
            className={styles.cancel}
            onClick={onCancel}
            data-sound="ui.cancel"
          >
            {cancelLabel}
          </button>
          {!options?.length && (
            <button
              ref={confirmRef}
              type="button"
              className={styles.confirm}
              onClick={onConfirm}
              data-sound="ui.confirm"
            >
              {confirmLabel}
            </button>
          )}
        </div>
        {!(phone && extraInRow) && extra}
      </div>
    </div>
  );
}

/** "Don't ask again this run", under a trait warning's check. */
export function DontAskAgain({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange(checked: boolean): void;
}) {
  return (
    <label className={styles.quiet}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      Don’t ask again this run
    </label>
  );
}
